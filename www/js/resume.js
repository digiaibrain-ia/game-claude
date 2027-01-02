/* resume.js — a corrida interrompida. O celular pode recarregar a página quando o jogo sai da tela; por isso a
   corrida em andamento fica guardada (a cada `EVERY` s e ao sair da tela). Ao abrir de novo:
   - as estrelas, diamantes e cartas que faltavam vão para o cofre;
   - a partida entra no log como "interrompida", com todos os números;
   - o menu oferece "Continuar corrida", que recomeça no ar, no mesmo ponto da mesma pista. */
(function (root) {
  'use strict';
  const CCR = root.CCR, { FOOT } = CCR.physics;
  const KEY = 'clown-chaos-rider:meio', EVERY = 5, HOURS = 48, ALT = 520;
  const NUM = ['t', 'healed', 'maxX', 'maxAlt', 'launchV', 'fuel', 'spring', 'ticket'];
  const INT = ['stars', 'charges', 'flips', 'boosts', 'hits', 'comboBest', 'lifts', 'golds', 'calls', 'free', 'drawn', 'wrecks', 'swaps'];

  CCR.Run.part(class {
    snapshot() { const o = { x: this.body.x, y: this.body.y, vx: this.body.vx, sos: this.sosUsed, galaxy: !!this.galaxy, started: this.started }; for (const k of NUM.concat(INT)) o[k] = this[k]; return o; }
    /* Depois de start(): põe o piloto no ar, no ponto em que parou. */
    restore(o) {
      const b = this.body; for (const k of NUM.concat(INT)) if (isFinite(o[k])) this[k] = o[k];
      this.sosUsed = !!o.sos; this.started = true; this.world.extendRoad(o.x);
      b.place(o.x, Math.min(o.y, this.terrain.base(o.x) - FOOT - ALT)); b.vx = Math.max(520, Math.min(1000, o.vx || 0)); b.vy = -260; b.touchT = b.wheelT = 1;
      this.drone.wait = Math.max(this.drone.wait, 5); this.setPhase('FLYING');
    }
  });

  const ok = d => !!d && d.v === 1 && Date.now() - d.when < HOURS * 36e5 && !!d.run && isFinite(d.seed) && !!CCR.VEHICLES.find(v => v.id === d.veh) && !!d.levels
    && NUM.concat(INT, ['x', 'y']).every(k => typeof d.run[k] === 'number' && isFinite(d.run[k])) && d.run.x > 0;

  class Resume {
    constructor(game, kept) {
      this.g = game; this.wait = EVERY; this.data = null; let d = null;
      try { d = JSON.parse(root.localStorage.getItem(KEY)); } catch (e) { d = null; }
      if (!ok(d)) d = kept; if (ok(d)) this.data = d; else this.clear();
    }
    get meters() { return this.data ? Math.max(0, Math.floor(this.data.run.maxX / CCR.CFG.PX_M)) : 0; }
    write() { try { root.localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) { /* sem disco: só não dá para continuar */ } }
    clear() { this.data = null; this.wait = EVERY; try { root.localStorage.removeItem(KEY); } catch (e) { /* sem disco */ } }
    /* Guarda a corrida de agora. Na ladeira ainda não há o que perder; a do robô não conta. */
    take() {
      const g = this.g, r = g.run; this.wait = EVERY; if (!g.counting || !g.inRun || r.over || r.phase === 'LAUNCH') return;
      this.data = { v: 1, when: Date.now(), seed: g.seed, veh: r.veh.id, levels: r.levels, first: r.first, phase: r.feat, pro: r.pro, gifts: r.world.gifts, owned: r.owned, banked: g.banked, loot: r.loot, tally: g.tally, done: g.done, run: r.snapshot(), log: g.dev ? g.dev.log.snapshot() : null };
      this.write();
    }
    tick(dt) { if ((this.wait -= dt) <= 0) this.take(); }
    /* Ao abrir o jogo: acerta o cofre e põe a partida no log. */
    settle() {
      const d = this.data, g = this.g; if (!d) return;
      const extra = Math.floor(d.run.stars - (d.banked || 0)); if (extra > 0) g.store.earn(extra); g.store.loot(d.loot); g.store.data.calls = Math.min(g.store.data.calls, d.run.calls); g.store.save();
      d.banked = d.run.stars; d.loot = { gems: 0, cards: {} };
      if (!d.told) { d.told = true; if (g.dev) g.dev.log.broken(d.log); if (CCR.LOG) CCR.LOG.reg('corrida', 'interrompida', `Corrida interrompida: a página recarregou aos ${this.meters} m`, 'aviso', { m: this.meters, t: Math.round(d.run.t) }); }
      this.write();
    }
  }
  Resume.KEY = KEY;
  CCR.Resume = Resume;
})(typeof globalThis !== 'undefined' ? globalThis : window);
