/* telemetry.js — mede cada corrida e sugere onde pôr os brinquedos. Sem tela: também roda
   no Node (node tests/ajuste.js).

   Telemetria: por onde o piloto passou, onde perdeu velocidade, os picos de altura, o que
   foi pego ou perdido e a que distância passou do que perdeu.
   Trial:      joga corridas inteiras em pedacinhos, para comparar ajustes nas mesmas pistas
               sem travar a tela.

   O Índice de Diversão é uma fórmula, não a opinião de alguém: junta ritmo, caos no solo,
   variedade, habilidade e recompensa numa nota de 0 a 100 (o INDI). Serve para comparar um ajuste com outro. */
(function (root) {
  'use strict';
  const CCR = root.CCR;
  const { clamp } = CCR.math;
  const KEY = 'clown-chaos-rider:dev', KEEP = 16, POINTS = 360;
  const TOYS = ['cannon', 'trapeze', 'ring'], PICK = { horn: 1, spray: 1, gift: 1, star: 1 };
  /* Acontecimentos que contam como diversão, e o tipo de brinquedo de cada um. */
  const JOY = {
    'cannon-in': 'canhao', wind: 'vento', 'wind-pass': 'vento', 'gully-in': 'ribanceira', 'gully-over': 'ribanceira', 'twister-in': 'furacao', 'police-start': 'policia', 'police-swap': 'policia', 'weather-in': 'clima', 'hail-pop': 'clima', 'stream-hit': 'clima', 'stream-bonus': 'clima', surf: 'clima', dodge: 'policia', 'stream-trick': 'clima', 'police-away': 'policia', 'heist-booth': 'assalto', 'heist-hit': 'assalto', 'heist-win': 'assalto', 'heist-pin': 'atropelo', 'heist-boom': 'barril', 'heist-tent': 'tenda', 'trapeze-in': 'trapezio', ring: 'aro', tent: 'tenda', tramp: 'cama', barrel: 'barril', keg: 'barril', popcorn: 'pipoca', cow: 'atropelo', fence: 'atropelo', crates: 'atropelo', lona: 'lona', 'swirl-in': 'redemoinho', 'rock-top': 'pedra', rock: 'pedra', bonk: 'pedra', 'cart-in': 'carrinho', fan: 'ventilador', comet: 'cometa', 'hole-in': 'buraco', party: 'confete', dodge: 'salto', hoop: 'argola', ticket: 'ingresso', crest: 'colina', hydrant: 'hidrante', ramp: 'rampa',
    boost: 'buzina', refill: 'recarga', gift: 'presente', grab: 'drone', planet: 'planeta', rescue: 'socorro', galaxy: 'galaxia', gem: 'diamante', sat: 'satelite', junk: 'sucata', meteor: 'meteoro', link: 'constelacao', constel: 'constelacao', flip: 'mortal', launch: 'largada'
  };
  const QUIET = 4;                                            // segundos sem nada acontecer até contar como tempo morto
  /* O que cada parte do INDI olha: derrubadas no chão, proezas de habilidade e prêmios que aparecem. */
  const CRASH = { cow: 1, fence: 1, crates: 1, popcorn: 1, barrel: 1, keg: 1, rock: 1, 'heist-pin': 1, 'heist-boom': 1, 'heist-tent': 1 };
  const FEAT = { 'gully-over': 1, 'police-away': 1, 'close-call': 1, 'cannon-gold': 1, 'wind-pass': 1, dodge: 1, flip: 1, 'rock-top': 1 };
  const PRIZE = { gift: 1, ticket: 1, gem: 1, card: 1, 'heist-win': 1 };
  const SHORT = 0.9, LONG = 1.35, SPM = 700;                   // força do risco curto e do longo; estrelas por minuto que dão nota máxima
  const mean = a => (a.length ? a.reduce((p, q) => p + q, 0) / a.length : 0);
  const median = a => { if (!a.length) return 0; const s = a.slice().sort((p, q) => p - q); return s[s.length >> 1]; };

  /* Nota de 0 a 100 de uma corrida já medida (o INDI, ver docs/INDI.md). */
  const PARTS = [['ritmo', 25], ['caos no solo', 25], ['variedade', 20], ['habilidade', 15], ['recompensa', 15]];
  /* Quantos pontos cada parte somou, na ordem de PARTS. */
  function parts(r) {
    const g = r.ground || {}, k = r.skill || {}, has = r.has || {}, one = v => Math.min(1, v || 0);
    const flow = 1 - clamp(r.dead / 0.3, 0, 1);
    // caos no solo: só conta o que a corrida podia ter (a Monga pede dois veículos; a primeira não tem vento nem assalto)
    const chaos = [[has.wind, one(g.wind), 0.2], [has.heist, one(g.heist / 3), 0.35], [has.monga, one(g.monga), 0.15], [has.globe !== false, one(g.globe), 0.1], [true, one(g.crash / 10), 0.2]].filter(q => q[0]);
    const ground = chaos.reduce((a, q) => a + q[1] * q[2], 0) / chaos.reduce((a, q) => a + q[2], 0);
    const variety = one(r.kinds / 30);
    const hand = 0.4 * one(k.gold / 4) + 0.15 * one(k.short) + 0.15 * one(k.long) + 0.3 * one(k.feat / 12);
    const pick = 1 - Math.min(1, Math.abs(r.pick - 0.65) / 0.65);          // pegar tudo é fácil demais; pegar nada frustra
    const prize = 0.45 * one(r.s / Math.max(1, r.t / 60) / SPM) + 0.35 * pick + 0.2 * one(k.prize / 8);
    return [flow, ground, variety, hand, prize].map((v, i) => v * PARTS[i][1]);
  }
  function fun(r) { return parts(r).reduce((a, b) => a + b, 0); }

  class Telemetry {
    constructor() { this.on = false; }
    begin(run, bot) {
      this.run = run; this.on = true; this.bot = !!bot; run.world.probe = this;
      this.path = []; this.every = 0.12; this.loss = []; this.peak = []; this.t = 0; this.next = 0; this.gap = 0; this.dead = 0; this.kinds = {};
      this.old = [0, 0, 0, 0, 0, 0, 0, 0]; this.oldT = 0; this.k = 0; this.upY = 0; this.up = false; this.lossT = 0;
      this.seen = {}; this.got = {}; this.off = {}; this.space = [];
      this.ground = { wind: 0, heist: 0, monga: 0, globe: 0, crash: 0 }; this.skill = { gold: 0, short: 0, long: 0, feat: 0, prize: 0 };
    }
    event(e) {
      if (!this.on) return;
      const g = this.ground, k = this.skill;
      if (e === 'wind' || e === 'wind-pass') g.wind++; else if (e === 'heist-hit') g.heist++; else if (e === 'monga') g.monga++; else if (e === 'globe-in') g.globe++;
      if (CRASH[e]) g.crash++; if (FEAT[e]) k.feat++; if (PRIZE[e]) k.prize++;
      if (e === 'swipe-gold') k.gold++; else if (e === 'boost') { if (this.run.lastK <= SHORT) k.short++; else if (this.run.lastK >= LONG) k.long++; }
      const j = JOY[e]; if (!j) return;
      this.kinds[j] = (this.kinds[j] || 0) + 1;
      if (this.gap > QUIET) this.dead += this.gap - QUIET;
      this.gap = 0;
    }
    /* Chamado pelo mundo: guarda a menor distância entre o piloto e cada peça. */
    see(it, run) {
      if (!PICK[it.k] && !it.air) return; const dx = it.x - run.body.x, dy = it.y - run.body.y, d = Math.hypot(dx, dy);
      if (d < it.near) { it.near = d; it.ny = -dy; }
    }
    gone(it) { if (this.on) this.count(it, PICK[it.k] ? !it.on : !it.v); }
    count(it, got) {
      const k = it.k === 'spray' ? 'horn' : it.k; if (!PICK[it.k] && TOYS.indexOf(k) < 0) return;
      if (!got && it.near > 620) return;                      // nunca esteve ao alcance: não conta como perdida
      this.seen[k] = (this.seen[k] || 0) + 1; if (got) this.got[k] = (this.got[k] || 0) + 1;
      if (k !== 'star' && k !== 'gift') (this.off[k] = this.off[k] || []).push(got ? 0 : it.ny);
    }

    step(dt) {
      if (!this.on) return; const run = this.run, b = run.body, sp = b.speed; this.t += dt; this.gap += dt;
      if (run.phase === 'LAUNCH') this.gap = 0;
      if (this.t >= this.next) {
        this.next = this.t + this.every; this.path.push(Math.round(b.x / 10), Math.round(b.y / 10));
        if (this.path.length > POINTS * 2) { const p = []; for (let i = 0; i < this.path.length; i += 4) p.push(this.path[i], this.path[i + 1]); this.path = p; this.every *= 2; }
        if (run.phase === 'SPACE_PINBALL') this.space.push(-b.y);
      }
      // perda de velocidade: mais da metade em 0,4 s, com o piloto no chão
      this.oldT += dt; if (this.oldT >= 0.05) { this.oldT = 0; this.old[this.k] = sp; this.k = (this.k + 1) & 7; }
      const was = this.old[this.k]; this.lossT -= dt;
      if (run.phase === 'FLYING' && !run.held && b.touchT < 0.1 && was > 330 && sp < was * 0.5 && this.lossT <= 0) { this.lossT = 1.2; this.loss.push(Math.round(b.x / 10), Math.round(b.y / 10)); }
      // pico: parou de subir bem acima de onde começou a subir
      if (b.vy < 0) { if (!this.up) { this.up = true; this.upY = b.y; } }
      else if (this.up) { this.up = false; if (this.upY - b.y > 500 && !run.held) this.peak.push(Math.round(b.x / 10), Math.round(b.y / 10)); }
    }

    /* Fecha a corrida e devolve um registro pequeno, pronto para guardar. */
    end() {
      if (!this.on) return null; const run = this.run, s = run.summary(), b = run.body; this.on = false; run.world.probe = null;
      for (const it of run.world.items) if (it.on && it.near < 620 && it.x < b.x + 200) this.count(it, false); // o que ficou para trás
      if (this.gap > QUIET) this.dead += this.gap - QUIET;
      this.path.push(Math.round(b.x / 10), Math.round(b.y / 10)); this.loss.push(Math.round(b.x / 10), Math.round(b.y / 10));      // onde parou
      const top = []; for (let i = 0; i < this.peak.length; i += 2) top.push([this.peak[i], this.peak[i + 1]]); top.sort((p, q) => p[1] - q[1]);
      const seen = Object.assign({}, this.seen), got = Object.assign({}, this.got), sum = o => Object.keys(o).reduce((q, k) => q + o[k], 0), off = {};
      for (const k in this.off) off[k] = Math.round(median(this.off[k]));
      const has = { wind: !!run.wind, heist: !!run.heist, monga: run.world.swapOk, globe: CCR.phases.on(run, 'globe') };
      const r = { v: 2, has, ground: this.ground, skill: this.skill, bot: this.bot, d: s.distance, a: s.altitude, s: s.stars, t: Math.round(s.time), dead: clamp(this.dead / Math.max(1, s.time), 0, 1), kinds: Object.keys(this.kinds).length, pick: sum(seen) ? sum(got) / sum(seen) : 0, seen, got, off, sp: Math.round(median(this.space)), con: run.drawn, path: this.path, loss: this.loss, peak: [].concat(...top.slice(0, 3)) };
      r.fun = fun(r); return r;
    }
  }

  /* Médias de um conjunto de corridas. */
  function stats(runs) {
    const seen = {}, got = {}, off = {};
    for (const r of runs) { for (const k in r.seen) { seen[k] = (seen[k] || 0) + r.seen[k]; got[k] = (got[k] || 0) + (r.got[k] || 0); } for (const k in r.off) (off[k] = off[k] || []).push(r.off[k]); }
    const rate = {}, shift = {}; for (const k in seen) rate[k] = got[k] / seen[k]; for (const k in off) shift[k] = mean(off[k]);
    const split = runs.map(parts);
    return { parts: PARTS.map((p, i) => mean(split.map(q => q[i]))), n: runs.length, d: mean(runs.map(r => r.d)), a: mean(runs.map(r => r.a)), pick: mean(runs.map(r => r.pick)), fun: mean(runs.map(r => r.fun)), dead: mean(runs.map(r => r.dead)), t: mean(runs.map(r => r.t)), con: mean(runs.map(r => r.con)), sp: median(runs.map(r => r.sp).filter(v => v > 0)), rate, shift };
  }

  /* Compara duas listas de corridas nas mesmas pistas: ganho médio, quanto dele pode ser
     sorte (erro padrão) e em quantas pistas houve melhora. */
  function versus(a, b) {
    const diff = a.map((r, i) => b[i].fun - r.fun), m = mean(diff), sd = Math.sqrt(mean(diff.map(v => (v - m) * (v - m))));
    return { gain: m, noise: sd / Math.sqrt(Math.max(1, diff.length)), wins: diff.filter(v => v > 0).length, n: diff.length };
  }

  /* Trechos da pista (60 m cada) onde várias corridas perderam velocidade. */
  function deadZones(runs) {
    const bins = {}; for (const r of runs) { const mine = {}; for (let i = 0; i < r.loss.length; i += 2) mine[Math.floor(r.loss[i] / 60)] = 1; for (const k in mine) bins[k] = (bins[k] || 0) + 1; }
    const least = Math.max(2, Math.ceil(runs.length * 0.18)); return Object.keys(bins).filter(k => bins[k] >= least && k >= 0).map(k => ({ x0: k * 600, x1: k * 600 + 600, n: bins[k] })).sort((p, q) => p.x0 - q.x0);
  }

  /* ---------- otimizador ---------- */
  /* A partir das medidas, três propostas: só alturas, só frequências, e as duas juntas. */
  function propose(runs, tune) {
    const s = stats(runs), at = CCR.cleanTuning(tune), hi = CCR.cleanTuning(tune), of = CCR.cleanTuning(tune), L = CCR.TUNING_LIMITS;
    for (const k of ['horn'].concat(TOYS)) {
      const r = s.rate[k]; if (r === undefined) continue;
      hi[k].dy = clamp(at[k].dy + clamp((s.shift[k] || 0) * 0.7, -90, 90), L.dy[0], L.dy[1]);      // leva a peça para onde o voo passa de verdade
      // pouco alcançada aparece menos vezes; bem alcançada, mais, e mais ainda se sobra tempo morto
      of[k].freq = clamp(at[k].freq * (1 + clamp((r - 0.4) * 0.6 + (s.dead - 0.08) * 1.2, -0.25, 0.35)), L.freq[0], L.freq[1]);
    }
    if (s.sp) hi.constel.alt = clamp(at.constel.alt + (s.sp - at.constel.alt) * 0.7, L.alt[0], L.alt[1]);
    of.constel.freq = clamp(at.constel.freq * (1 + clamp(((s.rate.star || 0) - 0.5) * 0.5, -0.2, 0.25)), L.freq[0], L.freq[1]);
    const both = CCR.cleanTuning(hi); for (const k in both) both[k].freq = of[k].freq;
    return [both, hi, of];
  }

  /* Joga as mesmas pistas com cada ajuste. work(ms) avança um pouco e devolve de 0 a 1. */
  class Trial {
    constructor(tunes, seeds, opts) { this.tunes = tunes; this.seeds = seeds; this.opts = opts || {}; this.i = 0; this.res = tunes.map(() => []); this.run = null; this.total = tunes.length * seeds.length; this.done = false; this.tele = new Telemetry(); }
    work(ms) {
      const now = () => (root.performance ? root.performance.now() : Date.now()), end = now() + ms;
      while (!this.done && now() < end) {
        if (!this.run) this.next();
        for (let q = 0; q < 60 && !this.run.over; q++) { this.bot.step(1 / 60); this.run.step(1 / 60); this.tele.step(1 / 60); }
        if (this.run.over) { this.res[Math.floor(this.i / this.seeds.length)].push(this.tele.end()); this.run = null; if (++this.i >= this.total) this.done = true; }
      }
      return this.i / this.total;
    }
    next() {
      const n = this.i % this.seeds.length, seed = this.seeds[n], tune = this.tunes[Math.floor(this.i / this.seeds.length)];
      if (!this.sim) this.sim = new CCR.Run(e => this.tele.event(e));
      this.run = this.sim; this.run.start(Object.assign({}, this.opts, { seed, tune, first: false }));
      // metade das pistas com mão firme, metade com mão de gente comum
      this.bot = new CCR.AutoPlayer(this.run, seed, n % 2 ? 0.5 : 1); this.tele.begin(this.run, true);
    }
    stats() { return this.res.map(stats); }
  }

  /* ---------- memória no aparelho ---------- */
  const ints = (a, max) => (Array.isArray(a) ? a.slice(0, max).map(v => (isFinite(v) ? Math.round(v) : 0)) : []), even = a => (a.length & 1 ? a.slice(0, -1) : a);
  const nums = o => { const q = {}; if (o && typeof o === 'object') for (const k of ['star', 'horn', 'gift'].concat(TOYS)) if (isFinite(o[k])) q[k] = Number(o[k]); return q; };
  function cleanRun(r) {
    if (!r || typeof r !== 'object' || r.v !== 2) return null; const q = { v: 2, bot: r.bot === true };   // nota antiga não se compara: fica de fora
    const bag = (o, keys) => { const out = {}; for (const k of keys) out[k] = o && isFinite(o[k]) ? Number(o[k]) : 0; return out; };
    q.ground = bag(r.ground, ['wind', 'heist', 'monga', 'globe', 'crash']); q.skill = bag(r.skill, ['gold', 'short', 'long', 'feat', 'prize']); q.has = bag(r.has, ['wind', 'heist', 'monga']); for (const k of ['d', 'a', 's', 't', 'dead', 'kinds', 'pick', 'sp', 'con']) q[k] = isFinite(r[k]) ? Number(r[k]) : 0;
    q.seen = nums(r.seen); q.got = nums(r.got); q.off = nums(r.off); q.path = even(ints(r.path, POINTS * 2 + 8)); q.loss = even(ints(r.loss, 200)); q.peak = even(ints(r.peak, 6)); q.fun = fun(q); return q;
  }
  function load() {
    let raw = null; try { raw = JSON.parse(root.localStorage.getItem(KEY)); } catch (e) { raw = null; } raw = raw && typeof raw === 'object' ? raw : {};
    const m = raw.max || {}, top = v => (isFinite(v) && v > 0 ? Number(v) : 0);
    const at = p => (p && isFinite(p.x) && isFinite(p.y) ? { x: Number(p.x), y: Number(p.y) } : null), q = raw.pos || {};
    return { max: { n: top(m.n), d: top(m.d), a: top(m.a) }, test: raw.test === true, mode: raw.mode === 'tudo' || raw.mode === 'inicio' ? raw.mode : '', pos: { win: at(q.win), mini: at(q.mini) }, on: raw.on === true, lines: raw.lines === true, runs: (Array.isArray(raw.runs) ? raw.runs : []).slice(-KEEP).map(cleanRun).filter(Boolean), tune: raw.tune ? CCR.cleanTuning(raw.tune) : null };
  }
  function save(d) { const s = JSON.stringify(d); for (const box of ['localStorage', 'sessionStorage']) try { root[box].setItem(KEY, s); return true; } catch (e) { /* cheio ou bloqueado: tenta o outro */ } return false; }

  CCR.telemetry = { PARTS, parts, Telemetry, Trial, stats, versus, propose, deadZones, fun, load, save, KEY, KEEP, TOYS };
})(typeof globalThis !== 'undefined' ? globalThis : window);
