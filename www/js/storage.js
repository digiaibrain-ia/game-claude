/* storage.js — progresso salvo no aparelho (localStorage).
   Tudo o que vem do disco passa por um filtro: um save corrompido, de outra versão ou
   editado à mão nunca derruba o jogo. Sem localStorage (janela anônima, página dentro de
   outra), o progresso vale só enquanto a página estiver aberta. */
(function (root) {
  'use strict';
  const CCR = root.CCR;
  const KEY = 'clown-chaos-rider:v1';
  const int = (v, max) => { v = Math.floor(Number(v)); return v > 0 ? Math.min(v, max || 9999999) : 0; };   // NaN e negativo viram 0

  /* Devolve um progresso sempre completo e válido, a partir de qualquer coisa. */
  function clean(raw) {
    const r = raw && typeof raw === 'object' ? raw : {}, best = r.best && typeof r.best === 'object' ? r.best : {};
    const levels = r.levels && typeof r.levels === 'object' ? r.levels : {}, seen = r.seen && typeof r.seen === 'object' ? r.seen : {};
    const d = {
      stars: int(r.stars), total: int(r.total), runs: int(r.runs),
      best: { distance: int(best.distance), altitude: int(best.altitude), combo: int(best.combo), stars: int(best.stars) },
      char: r.char === 'palhaca' ? 'palhaca' : 'palhaco',
      owned: CCR.VEHICLES.filter(v => v.price === 0 || (Array.isArray(r.owned) && r.owned.indexOf(v.id) >= 0)).map(v => v.id),
      vehicle: 'skate', levels: {}, calls: int(r.calls, CCR.DRONE_CALL.max), mute: r.mute === true,
      seen: { launch: int(seen.launch, 9), boost: int(seen.boost, 9), steer: int(seen.steer, 9), space: int(seen.space, 9), drone: int(seen.drone, 9), gas: int(seen.gas, 9), cannon: int(seen.cannon, 9) }
    };
    if (d.owned.indexOf(r.vehicle) >= 0) d.vehicle = r.vehicle;
    // compras: itens permanentes, transações já entregues e a compra que ficou no meio do caminho
    const txs = a => (Array.isArray(a) ? a.filter(x => typeof x === 'string' && x.length < 200).slice(-200) : []);
    // nome ou apelido de quem testa o jogo (vai nos logs) e se a pergunta já foi feita
    d.tester = typeof r.tester === 'string' ? r.tester.replace(/\s+/g, ' ').trim().slice(0, 24) : ''; d.asked = r.asked === true;
    d.isPremium = r.isPremium === true; d.dronePro = r.dronePro === true; d.purchases = txs(r.purchases);
    // compras à espera do pagamento, da mais antiga para a mais nova (nas versões até 0.11 era uma só, solta); null se não há
    const wait = (Array.isArray(r.pending) ? r.pending : [r.pending]).filter(w => w && typeof w.id === 'string' && w.id.length < 60).slice(-20).map(w => ({ id: w.id, had: txs(w.had) }));
    d.pending = wait.length ? wait : null;
    // brindes: último baú aberto e degrau de cada missão
    const day = r.daily && typeof r.daily.day === 'string' && /^\d{4}-\d\d-\d\d$/.test(r.daily.day) ? r.daily.day : '';
    d.daily = { day, streak: day ? int(r.daily.streak, CCR.GIFTS.daily.length) : 0 };
    d.missions = {}; for (const m of CCR.MISSIONS) d.missions[m.id] = int(r.missions && r.missions[m.id], 999);
    // cartas e diamantes; save do sistema antigo (níveis 0 a 5) é convertido sem perder força
    const cards = r.cards && typeof r.cards === 'object' ? r.cards : null;
    d.evo = true; d.gems = r.gems === undefined ? CCR.EVO.startGems : int(r.gems, 1e6); d.cards = {};
    for (const u of CCR.UPGRADES) {
      d.levels[u.id] = r.evo === true ? int(levels[u.id], CCR.MAX_LEVEL) : CCR.migrateLevel(int(levels[u.id], 5));
      d.cards[u.id] = cards ? int(cards[u.id], 1e5) : CCR.EVO.cards;
    }
    return d;
  }

  class Store {
    constructor() { this.data = clean(null); this.persistent = true; }
    load() {
      let text = null, raw = null;
      try { text = root.localStorage.getItem(KEY); raw = JSON.parse(text); } catch (e) { raw = null; }
      if (text && !raw) try { root.localStorage.setItem(KEY + ':estragado', text); } catch (e) { /* sem espaço para a cópia */ }      // não deixa o próximo save apagar o que não deu para ler
      this.data = clean(raw);
      return this.data;
    }
    /* Outra aba gravou: adota o que está no disco antes de mexer, para uma não apagar o que a outra ganhou.
       O objeto continua o mesmo, porque outras partes do jogo guardam referência a ele. */
    sync() {
      let raw = null; if (!this.persistent) return false;                  // aqui há progresso que ainda não coube no disco
      try { raw = JSON.parse(root.localStorage.getItem(KEY)); } catch (e) { raw = null; }
      if (!raw || typeof raw !== 'object') return false;
      Object.assign(this.data, clean(raw)); return true;
    }
    save() {
      try { root.localStorage.setItem(KEY, JSON.stringify(this.data)); this.persistent = true; } catch (e) { this.persistent = false; }
      return this.persistent;
    }
    /* Usado para manter o progresso quando a página é trocada por uma versão nova. */
    adopt(raw) { if (raw && clean(raw).runs >= this.data.runs) this.data = clean(raw); }

    get stars() { return this.data.stars; }
    earn(n) { n = int(n); this.data.stars += n; this.data.total += n; }
    spend(n) { if (this.data.stars < n) return false; this.data.stars -= n; return true; }

    /* Compras: devolvem true se deu certo; quem não tem estrelas não perde nada. */
    buyVehicle(id) {
      const v = CCR.vehicle(id), d = this.data;
      if (v.id !== id || d.owned.indexOf(id) >= 0 || !this.spend(v.price)) return false;
      d.owned.push(id); d.vehicle = id; this.save(); return true;
    }
    equip(id) { if (this.data.owned.indexOf(id) < 0) return false; this.data.vehicle = id; this.save(); return true; }
    /* Estrelas do próximo nível (null se completa); o pedido inteiro sai em upgradeNeed. */
    upgradeNeed(id) { return CCR.need(id, this.data.levels[id]); }
    upgradeCost(id) { const n = this.upgradeNeed(id); return n ? n.stars : null; }
    /* O que ainda falta para comprar: 'cards', 'gems', 'stars' ou null. */
    missing(id) { const n = this.upgradeNeed(id), d = this.data; return !n ? null : d.cards[id] < n.cards ? 'cards' : d.gems < n.gems ? 'gems' : d.stars < n.stars ? 'stars' : null; }
    /* Guarda diamantes e cartas ganhos. */
    loot(x) { const d = this.data; d.gems += int(x && x.gems); for (const k in (x && x.cards) || {}) if (d.cards[k] !== undefined) d.cards[k] += int(x.cards[k]); }
    buyUpgrade(id) {
      const n = this.upgradeNeed(id);
      if (!n || this.missing(id) || !this.spend(n.stars)) return false;
      this.data.cards[id] -= n.cards; this.data.gems -= n.gems; this.data.levels[id]++; this.save(); return true;
    }
    buyCall() {
      if (this.data.calls >= CCR.DRONE_CALL.max || !this.spend(CCR.DRONE_CALL.price)) return false;
      this.data.calls++; this.save(); return true;
    }

    /* Fim de corrida: guarda estrelas e recordes. Devolve quais recordes caíram. */
    finishRun(s) {
      const b = this.data.best, rec = {};
      for (const k of ['distance', 'altitude', 'combo', 'stars']) { rec[k] = s[k] > b[k]; if (rec[k]) b[k] = int(s[k]); }
      rec.first = this.data.runs === 0;
      this.data.runs++;
      this.save();
      return rec;
    }
  }
  Store.KEY = KEY; Store.clean = clean;
  CCR.Store = Store;
})(typeof globalThis !== 'undefined' ? globalThis : window);
