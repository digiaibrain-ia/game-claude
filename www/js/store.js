/* store.js — Loja VIP: os três pacotes e a compra.
   No aplicativo (Capacitor) a compra passa pelo RevenueCat, chamado pela ponte nativa, sem
   empacotador. No navegador tudo é simulado, para testar a loja sem cobrar ninguém.
   Regra de segurança: dentro do aplicativo NUNCA se simula; sem chave a loja fica fechada.
   (O progresso salvo em si é o storage.js.) */
(function (root) {
  'use strict';
  const CCR = root.CCR;

  /* Preço daqui só vale na simulação: no aparelho aparece o preço cadastrado na loja. */
  const PRODUCTS = [
    { id: 'pack_stars_1000', icon: 'star', name: 'Baú de 1.000 Estrelas', desc: '1.000 estrelas na hora', price: 'R$ 4,90', stars: 1000, flag: null },
    { id: 'pack_drone_pro', icon: 'drone', name: 'Super Drone Turbo + 500 Estrelas', desc: 'Drone mais vezes e 1 chamado grátis por corrida', price: 'R$ 9,90', stars: 500, flag: 'dronePro' },
    { id: 'pack_gems_20', icon: 'gem', name: 'Saco de 20 Diamantes', desc: 'Para as evoluções de patamar', price: 'R$ 7,90', stars: 0, gems: 20, flag: null },
    { id: 'pack_cards', icon: 'card', name: 'Baú de Cartas', desc: '10 cartas de cada melhoria', price: 'R$ 5,90', stars: 0, cards: 10, flag: null },
    { id: 'remove_ads', icon: 'vip', name: 'Passe Livre (Sem Anúncios)', desc: 'Premium para sempre: nenhum anúncio', price: 'R$ 14,90', stars: 0, flag: 'isPremium' }
  ];
  const CANCELLED = '1', ALREADY = '6', PENDING = '20';          // códigos de erro do RevenueCat
  const SANDBOX_KEY = 'clown-chaos-rider:sandbox';               // o "recibo da loja" da simulação

  class IAP {
    /* store: o progresso salvo; ask(produto): janela de confirmação da simulação (Promise de sim/não). */
    constructor(store, env) {
      this.store = store; this.env = env || root;
      this.ask = () => Promise.resolve(false); this.busy = false; this.ready = false; this.skus = {};
    }
    get native() { const c = this.env.Capacitor; return !!(c && c.isNativePlatform && c.isNativePlatform()); }
    get key() { const c = this.env.Capacitor, keys = CCR.STORE_KEYS || {}; return this.native ? keys[c.getPlatform()] || '' : ''; }
    /* 'sandbox' no navegador, 'native' no aplicativo com chave, 'off' no aplicativo sem chave. */
    get mode() { return !this.native ? 'sandbox' : this.key ? 'native' : 'off'; }
    product(id) { return PRODUCTS.find(p => p.id === id); }
    owns(id) { const p = this.product(id); return !!(p && p.flag && this.store.data[p.flag]); }
    price(p) { const s = this.skus[p.id]; return (s && s.priceString) || (this.mode === 'sandbox' ? p.price : '—'); }
    call(method, options) { return this.env.Capacitor.nativePromise('Purchases', method, options || {}); }

    /* Liga o RevenueCat, busca os preços e acerta o que ficou pelo caminho. Pode ser chamada de novo. */
    init() {
      if (this.mode !== 'native' || this.ready) return Promise.resolve(this.ready);
      if (this.starting) return this.starting;
      const done = ok => { this.starting = null; return ok; };
      this.starting = (this.configured ? Promise.resolve() : this.call('configure', { apiKey: this.key }).then(() => { this.configured = true; }))
        .then(() => this.call('getProducts', { productIdentifiers: PRODUCTS.map(p => p.id), type: 'NON_SUBSCRIPTION' }))
        .then(r => { for (const s of r.products || []) this.skus[s.identifier] = s; this.ready = Object.keys(this.skus).length > 0; return this.call('getCustomerInfo'); })
        .then(r => { this.apply(r.customerInfo); return done(this.ready); })
        .catch(() => done(false));
      return this.starting;
    }

    /* Compras anotadas à espera do pagamento (a lista vazia é guardada como null). */
    get waiting() { return this.store.data.pending || []; }
    set waiting(list) { this.store.data.pending = list.length ? list.slice(-20) : null; }
    /* Tira uma anotação só, comparando o conteúdo (a sincronia entre abas recria os objetos); das iguais, a mais nova. */
    forget(entry) { const text = JSON.stringify(entry), list = this.waiting.slice(), i = list.map(w => JSON.stringify(w)).lastIndexOf(text); if (i >= 0) list.splice(i, 1); this.waiting = list; }
    /* Transações deste pacote no histórico que a anotação não conhecia e que ainda não foram entregues. */
    unseen(info, entry) {
      const done = this.store.data.purchases;
      return ((info && info.nonSubscriptionTransactions) || []).filter(x => x.productIdentifier === entry.id && entry.had.indexOf(x.transactionIdentifier) < 0 && done.indexOf(x.transactionIdentifier) < 0);
    }
    seen(tx) { const list = this.store.data.purchases; if (list.indexOf(tx) < 0) { list.push(tx); if (list.length > 200) list.shift(); } }

    /* Entrega um pacote. Cada transação dá estrelas uma vez só. */
    grant(p, tx, entry) {
      const d = this.store.data;
      if (d.purchases.indexOf(tx) < 0) {
        if (p.stars) this.store.earn(p.stars);
        if (p.gems || p.cards) { const cards = {}; if (p.cards) for (const u of CCR.UPGRADES) cards[u.id] = p.cards; this.store.loot({ gems: p.gems, cards }); }
        this.seen(tx);
      }
      if (p.flag) d[p.flag] = true;
      if (entry) this.forget(entry);
      this.store.save();
    }
    /* Itens permanentes voltam pelo histórico da conta; compra paga e não entregue (o app fechou
       no meio, a rede caiu, o pagamento foi aprovado depois) é entregue agora. */
    apply(info) {
      const d = this.store.data, restored = [];
      if (!info) return restored;
      for (const p of PRODUCTS) if (p.flag && (info.allPurchasedProductIdentifiers || []).indexOf(p.id) >= 0) { if (!d[p.flag]) restored.push(p); d[p.flag] = true; }
      for (const w of this.waiting.slice()) { const p = this.product(w.id), t = p && this.unseen(info, w)[0]; if (t) this.grant(p, t.transactionIdentifier, w); }
      this.store.save();
      return restored;
    }
    /* O jogo voltou para a frente: confere se algum pagamento em espera foi aprovado. Devolve quantos chegaram.
       Durante uma compra não entrega nada: quem entrega é a própria compra, senão sairia em dobro. */
    sync() {
      if (this.mode !== 'native' || this.busy || !this.waiting.length) return Promise.resolve(0);
      const before = this.waiting.length, count = () => before - this.waiting.length;
      if (!this.ready) return this.init().then(count);
      return this.call('getCustomerInfo').then(r => { if (this.busy) return 0; this.apply(r.customerInfo); return Math.max(0, count()); }).catch(() => 0);
    }

    /* Devolve { status }: 'ok', 'cancel', 'owned', 'pending', 'off', 'busy' ou 'error'. */
    buy(id) {
      const p = this.product(id);
      if (!p) return Promise.resolve({ status: 'error' });
      if (this.busy) return Promise.resolve({ status: 'busy' });
      if (this.owns(id)) return Promise.resolve({ status: 'owned', product: p });
      if (this.mode === 'off') return Promise.resolve({ status: 'off' });
      this.busy = true;
      const done = status => { this.busy = false; return { status, product: p }; };
      return (this.mode === 'sandbox' ? this.buySandbox(p) : this.buyNative(p)).then(done, () => done('error'));
    }
    buySandbox(p) {
      return this.ask(p).then(yes => {
        if (!yes) return 'cancel';
        const receipt = this.receipt();
        if (p.flag && receipt.indexOf(p.id) < 0) { receipt.push(p.id); try { this.env.localStorage.setItem(SANDBOX_KEY, JSON.stringify(receipt)); } catch (e) { /* sem disco */ } }
        this.grant(p, 'sim-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 1e9).toString(36));
        return 'ok';
      });
    }
    receipt() { try { const r = JSON.parse(this.env.localStorage.getItem(SANDBOX_KEY)); return Array.isArray(r) ? r : []; } catch (e) { return []; } }
    buyNative(p) {
      return this.init().then(ok => {
        if (!ok || !this.skus[p.id]) return 'off';
        return this.call('getCustomerInfo').then(r => {
          // uma tentativa anterior deste pacote já tinha sido paga: entrega e não cobra de novo
          const owed = this.waiting.filter(w => w.id === p.id).length; this.apply(r.customerInfo);
          if (this.waiting.filter(w => w.id === p.id).length < owed) return 'ok';
          // anota o que já existia: se o app morrer durante a compra, a transação nova é reconhecida
          const entry = { id: p.id, had: (r.customerInfo.nonSubscriptionTransactions || []).filter(x => x.productIdentifier === p.id).map(x => x.transactionIdentifier) };
          this.waiting = this.waiting.concat(entry); this.store.save();
          const drop = () => { this.forget(entry); this.store.save(); };
          return this.call('purchaseStoreProduct', { product: this.skus[p.id] }).then(res => {
            // o número no recibo da hora pode ser outro no histórico: marca os dois, para uma anotação velha não entregar de novo
            const tx = res.transaction.transactionIdentifier, fresh = this.unseen(res.customerInfo, entry);
            const same = fresh.find(x => x.transactionIdentifier === tx) || fresh.sort((a, b) => (Date.parse(b.purchaseDate) || 0) - (Date.parse(a.purchaseDate) || 0))[0];
            if (same && same.transactionIdentifier !== tx) this.seen(same.transactionIdentifier);
            this.grant(p, tx, entry); return 'ok';
          }, e => {
            const code = String((e && e.code) || ''), cancelled = code === CANCELLED || !!(e && e.data && e.data.userCancelled);
            if (cancelled) { drop(); return 'cancel'; }
            if (code === PENDING) return 'pending';
            if (code === ALREADY) { drop(); return this.call('restorePurchases').then(r => { this.apply(r.customerInfo); return this.owns(p.id) ? 'owned' : 'error'; }); }
            return 'error';
          });
        });
      });
    }

    /* Obrigatório na App Store. Devolve { status: 'ok' | 'none' | 'off' | 'busy' | 'error', restored }.
       Devolve os itens permanentes; estrelas já entregues não voltam. */
    restore() {
      const result = list => ({ status: list.length ? 'ok' : 'none', restored: list }), busy = { status: 'busy', restored: [] };
      if (this.busy) return Promise.resolve(busy);
      if (this.mode === 'off') return Promise.resolve({ status: 'off', restored: [] });
      if (this.mode === 'sandbox') return Promise.resolve(result(this.apply({ allPurchasedProductIdentifiers: this.receipt() })));
      const before = this.waiting.map(w => this.product(w.id));
      return this.init().then(() => this.call('restorePurchases')).then(r => {
        if (this.busy) return busy;                                    // uma compra começou no meio: ela mesma entrega
        const list = this.apply(r.customerInfo), left = this.waiting.map(w => w.id);
        for (const p of before) { const i = p ? left.indexOf(p.id) : 0; if (p && i >= 0) left.splice(i, 1); else if (p && list.indexOf(p) < 0) list.push(p); }      // avisa também o que estava à espera e chegou
        return result(list);
      }).catch(() => ({ status: 'error', restored: [] }));
    }
  }
  IAP.PRODUCTS = PRODUCTS; IAP.SANDBOX_KEY = SANDBOX_KEY;
  CCR.IAP = IAP;
})(typeof globalThis !== 'undefined' ? globalThis : window);
