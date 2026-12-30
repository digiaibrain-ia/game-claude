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

    /* Entrega um pacote. Cada transação dá estrelas uma vez só. */
    grant(p, tx) {
      const d = this.store.data;
      if (d.purchases.indexOf(tx) < 0) { if (p.stars) this.store.earn(p.stars); if (p.gems || p.cards) { const cards = {}; if (p.cards) for (const u of CCR.UPGRADES) cards[u.id] = p.cards; this.store.loot({ gems: p.gems, cards }); } d.purchases.push(tx); if (d.purchases.length > 200) d.purchases.shift(); }
      if (p.flag) d[p.flag] = true;
      if (d.pending && d.pending.id === p.id) d.pending = null;
      this.store.save();
    }
    /* Itens permanentes voltam pelo histórico da conta; compra paga e não entregue (o app fechou
       no meio) é entregue agora. */
    apply(info) {
      const d = this.store.data, restored = [];
      if (!info) return restored;
      for (const p of PRODUCTS) if (p.flag && (info.allPurchasedProductIdentifiers || []).indexOf(p.id) >= 0) { if (!d[p.flag]) restored.push(p); d[p.flag] = true; }
      const w = d.pending, p = w && this.product(w.id);
      if (p) {
        const t = (info.nonSubscriptionTransactions || []).find(x => x.productIdentifier === w.id && w.had.indexOf(x.transactionIdentifier) < 0 && d.purchases.indexOf(x.transactionIdentifier) < 0);
        if (t) this.grant(p, t.transactionIdentifier);
      }
      this.store.save();
      return restored;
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
      const d = this.store.data, clear = () => { d.pending = null; this.store.save(); };
      return this.init().then(ok => {
        if (!ok || !this.skus[p.id]) return 'off';
        // anota o que já existia: se o app morrer durante a compra, a transação nova é reconhecida
        return this.call('getCustomerInfo').then(r => {
          d.pending = { id: p.id, had: (r.customerInfo.nonSubscriptionTransactions || []).filter(x => x.productIdentifier === p.id).map(x => x.transactionIdentifier) }; this.store.save();
          return this.call('purchaseStoreProduct', { product: this.skus[p.id] }).then(res => {
            this.grant(p, res.transaction.transactionIdentifier); return 'ok';
          }, e => {
            const code = String((e && e.code) || ''), cancelled = code === CANCELLED || !!(e && e.data && e.data.userCancelled);
            if (cancelled) { clear(); return 'cancel'; }
            if (code === PENDING) return 'pending';
            if (code === ALREADY) { clear(); return this.restore().then(() => (this.owns(p.id) ? 'owned' : 'error')); }
            return 'error';
          });
        });
      });
    }

    /* Obrigatório na App Store. Devolve { status: 'ok' | 'none' | 'off' | 'error', restored }.
       Devolve os itens permanentes; estrelas já entregues não voltam. */
    restore() {
      const result = list => ({ status: list.length ? 'ok' : 'none', restored: list });
      if (this.mode === 'off') return Promise.resolve({ status: 'off', restored: [] });
      if (this.mode === 'sandbox') return Promise.resolve(result(this.apply({ allPurchasedProductIdentifiers: this.receipt() })));
      return this.init().then(() => this.call('restorePurchases')).then(r => result(this.apply(r.customerInfo))).catch(() => ({ status: 'error', restored: [] }));
    }
  }
  IAP.PRODUCTS = PRODUCTS; IAP.SANDBOX_KEY = SANDBOX_KEY;
  CCR.IAP = IAP;
})(typeof globalThis !== 'undefined' ? globalThis : window);
