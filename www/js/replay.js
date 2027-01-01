/* replay.js — "Ver replay": guarda os últimos segundos da corrida, escolhe o momento mais maluco e o
   reencena na tela final, com câmera lenta na hora certa. Não é vídeo: são posições anotadas, que o
   próprio jogo desenha de novo. Fica só na memória e some na corrida seguinte. */
(function (root) {
  'use strict';
  const CCR = root.CCR, doc = root.document;
  const { lerp, wrap, clamp } = CCR.math;
  const EVERY = 1 / 20, BACK = 3.2, AFTER = 1.7, KEEP = BACK + AFTER + 0.4, LEAST = 1.2;      // anotações por segundo; segundos antes e depois do momento
  /* Quanto cada acontecimento vale na escolha do melhor momento. */
  const WORTH = { boom: 9, busted: 9, 'twister-out': 9, 'gully-out': 8, 'gully-over': 5, 'heist-win': 9, 'heist-hit': 7, 'hole-out': 9, 'cannon-gold': 8, comet: 8, 'cart-out': 8, 'booth-swap': 7, party: 7, bonk: 6, 'globe-out': 6, 'swirl-out': 6, constel: 6, 'hydrant-out': 5, ring: 5, keg: 5, barrel: 5, 'rock-top': 5, 'ferris-out': 4, fan: 4, planet: 3, cow: 3, popcorn: 3, lona: 2, tramp: 1, launch: 1 };
  /* Reações repetidas no replay além das de cima (só efeito: nada aqui mexe em estrelas ou no cofre). */
  const ALSO = { 'twister-in': 1, 'gully-in': 1, 'gully-net': 1, 'cannon-in': 1, 'cannon-out': 1, 'cart-in': 1, 'cart-pop': 1, 'hydrant-in': 1, 'hydrant-burst': 1, 'ferris-in': 1, 'globe-in': 1, 'swirl-in': 1, 'hole-in': 1, 'booth-in': 1, 'booth-out': 1, 'trapeze-in': 1, 'trapeze-out': 1, ouch: 1, snap: 1, fence: 1, crates: 1, nails: 1, trap: 1, rock: 1, cone: 1, barricade: 1, smash: 1, sat: 1, junk: 1, meteor: 1, break: 1, land: 1, boost: 1, flip: 1, tent: 1 };
  const BODY = ['x', 'y', 'a', 'vx', 'vy', 'w', 'touchT', 'wheelT'];

  class Replay {
    constructor(game) {
      this.g = game; this.on = false; this.clip = null; this.reset();
      this.box = doc.getElementById('replay'); doc.getElementById('b-replay-fecha').onclick = () => { game.sound.back(); this.close(); };
    }
    reset() { this.frames = []; this.events = []; this.t = 0; this.wait = 0; this.best = null; this.clip = null; }

    /* ---------- anotar (durante a corrida) ---------- */
    event(e, a, b, c, d) {
      if (this.on || this.g.robot || !(WORTH[e] || ALSO[e])) return;
      if (a && typeof a === 'object' && e !== 'planet') a = Object.assign({}, a);
      this.events.push({ t: this.t, e, args: [a, b, c, d] });
      const w = WORTH[e] ? WORTH[e] + (e === 'planet' ? Math.min(6, this.g.run.combo * 0.6) : 0) : 0;
      if (w && (!this.best || w > this.best.w)) this.best = { w, t: this.t, done: false };
    }
    record(dt) {
      this.t += dt; this.wait -= dt; if (this.wait > 0) return; this.wait += EVERY; if (this.wait < -EVERY) this.wait = 0;
      const F = this.frames; F.push(this.shot());
      while (F.length && F[0].t < this.t - KEEP) F.shift(); while (this.events.length && this.events[0].t < this.t - KEEP) this.events.shift();
      if (this.best && !this.best.done && this.t > this.best.t + AFTER) this.cut();
    }
    shot() {
      const g = this.g, r = g.run, v = g.view, W = r.world, items = [], pad = 420, H = r.held; let held = null;
      for (const it of W.items) { if (H && H.it === it) { held = Object.assign({}, H); held.i = items.length; } else if ((!it.on && !it.free) || it.x < v.left - pad - (it.w || 0) || it.x > v.right + pad || it.y < v.top - pad || it.y > v.bottom + pad) continue; const q = Object.assign({}, it); q.src = it; q.x0 = it.x; q.y0 = it.y; items.push(q); }
      const b = {}; for (const k of BODY) b[k] = r.body[k];
      return { t: this.t, clock: g.t, state: g.state, b, items, held: held || (H ? Object.assign({}, H) : null), veh: r.veh.id, tw: r.tw && Object.assign({}, r.tw), sky: r.sky && Object.assign({}, r.sky, { things: r.sky.things.map(o => Object.assign({}, o)) }), police: r.police && Object.assign({}, r.police), gaps: r.terrain.gaps.map(g => Object.assign({}, g)), x: v.x, y: v.y, z: v.z, hot: g.hot || 0, pose: g.pose, drone: Object.assign({}, r.drone), galaxy: r.galaxy, planets: W.planets.slice(), consts: W.consts.slice(), ramps: r.terrain.ramps.slice(), gf: r.gf };
    }
    /* Separa o trecho do melhor momento. */
    cut() {
      const at = this.best ? this.best.t : this.t, from = at - BACK, frames = this.frames.filter(f => f.t >= from); if (this.best) this.best.done = true;
      if (frames.length < 3 || frames[frames.length - 1].t - frames[0].t < LEAST) return;
      this.clip = { frames, events: this.events.filter(e => e.t >= frames[0].t), at: this.best ? at : null };
    }
    /* Fim da corrida: fecha o trecho pendente ou, se nada aconteceu, fica com os últimos segundos. */
    end() { if (this.best && !this.best.done) this.cut(); if (!this.clip) { this.best = null; this.cut(); } this.frames = []; this.events = []; }

    /* ---------- reencenar ---------- */
    open() {
      const g = this.g, r = g.run, W = r.world; if (this.on || !this.clip || g.inRun) return;
      const b = {}; for (const k of BODY) b[k] = r.body[k];
      this.keep = { b, state: g.state, held: r.held, items: W.items, planets: W.planets, consts: W.consts, ramps: r.terrain.ramps, gaps: r.terrain.gaps, tw: r.tw, sky: r.sky, police: r.police, galaxy: r.galaxy, drone: r.drone, over: r.over, gf: r.gf, veh: r.veh, t: g.t, hot: g.hot, tally: Object.assign({}, g.tally) };
      this.on = true; r.over = true; this.box.hidden = false; g.ui.el.oficina.hidden = true; g.clearStage(); this.rewind(); this.tick(1e-4);
    }
    rewind() { const g = this.g, f = this.clip.frames[0]; this.pos = f.t; this.i = 0; this.e = 0; this.rest = 0; this.veh = ''; g.parts.clear(); g.queue.length = 0; g.trail.n = 0; g.flash = 0; g.t = f.clock; }
    tick(dt) {
      const g = this.g, c = this.clip, F = c.frames, end = F[F.length - 1].t; if (!(dt > 0)) return;
      const near = c.at === null ? 9 : this.pos - c.at, rate = near > -0.18 && near < 0.5 ? 0.35 : 0.9;
      if (this.pos >= end) { this.rest += dt; if (this.rest > 0.7) this.rewind(); } else this.pos = Math.min(end, this.pos + dt * rate);
      while (this.i < F.length - 2 && F[this.i + 1].t <= this.pos) this.i++;
      const before = g.t; this.apply(F[this.i], F[this.i + 1], clamp((this.pos - F[this.i].t) / (F[this.i + 1].t - F[this.i].t || 1), 0, 1));
      const sim = clamp(g.t - before, 0, 0.1);
      while (this.e < c.events.length && c.events[this.e].t <= this.pos) { const q = c.events[this.e++]; if (g.juice[q.e]) g.juice[q.e](...q.args); }
      g.frozen = g.slow = 0; g.cam.shake = g.cam.punch = 0;
      for (let k = g.queue.length - 1; k >= 0; k--) { const q = g.queue[k]; q.t -= sim; if (q.t <= 0) { g.queue.splice(k, 1); q.fn(); } }
      if (F[this.i].pose) g.rider.update(sim, F[this.i].pose);
      g.trace(); g.parts.update(sim); g.flash = Math.max(0, g.flash - dt * 2.6); g.clock += dt;
    }
    /* Põe o mundo como estava entre as anotações f e n (q de 0 a 1). */
    apply(f, n, q) {
      const g = this.g, r = g.run, W = r.world, b = r.body, v = g.view, same = f.state === n.state && Math.hypot(n.b.x - f.b.x, n.b.y - f.b.y) < 600, k = same ? q : 0;
      for (const key of BODY) b[key] = lerp(f.b[key], n.b[key], k); b.a = f.b.a + wrap(n.b.a - f.b.a) * k;
      if (!n.map) { n.map = new Map(); for (const it of n.items) n.map.set(it.src, it); }
      for (const it of f.items) { const to = n.map.get(it.src), ok = to && to.k === it.k && Math.hypot(to.x0 - it.x0, to.y0 - it.y0) < 300; it.x = ok ? lerp(it.x0, to.x0, k) : it.x0; it.y = ok ? lerp(it.y0, to.y0, k) : it.y0; }
      g.state = f.state; W.items = f.items; W.planets = f.planets; W.consts = f.consts; r.terrain.ramps = f.ramps; r.terrain.gaps = f.gaps; r.tw = f.tw; r.sky = f.sky; r.police = f.police; r.galaxy = f.galaxy; r.drone = f.drone; r.gf = f.gf; g.hot = f.hot; g.t = lerp(f.clock, n.clock, q);
      r.held = f.held; if (f.held && f.held.i !== undefined) f.held.it = f.items[f.held.i];
      if (this.veh !== f.veh) { this.veh = f.veh; r.veh = CCR.vehicle(f.veh); g.rider.set(g.store.data.char, f.veh); }
      v.x = lerp(f.x, n.x, k); v.y = lerp(f.y, n.y, k); v.z = lerp(f.z, n.z, k); g.bounds();
    }
    close() {
      if (!this.on) return; const g = this.g, r = g.run, K = this.keep, W = r.world; this.on = false; this.box.hidden = true;
      for (const k of BODY) r.body[k] = K.b[k];
      g.state = K.state; r.held = K.held; W.items = K.items; W.planets = K.planets; W.consts = K.consts; r.terrain.ramps = K.ramps; r.terrain.gaps = K.gaps; r.tw = K.tw; r.sky = K.sky; r.police = K.police; r.galaxy = K.galaxy; r.drone = K.drone; r.over = K.over; r.gf = K.gf; r.veh = K.veh; g.t = K.t; g.hot = K.hot; g.tally = K.tally; this.keep = null;
      g.clearStage(); g.rider.set(g.store.data.char, g.store.data.vehicle); g.rider.reset(); g.cam.snap = true; g.sound.hush();
      if (g.state === 'SHOP') g.ui.el.oficina.hidden = false; g.ui.measure(); g.camera(1e-6, 1e-6);
    }
  }
  CCR.Replay = Replay;
})(typeof globalThis !== 'undefined' ? globalThis : window);
