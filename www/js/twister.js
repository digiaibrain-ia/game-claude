/* twister.js — o furacão de circo: um funil do chão até o alto, que passeia pela pista. Só regras (roda
   também no Node); o desenho está em perils-art.js e os números em CCR.CFG.TWISTER.

   Pega quem encosta, em qualquer altura do funil, gira subindo e arremessa numa direção sorteada, sempre
   para a frente. Depois some, e outro nasce adiante. */
(function (root) {
  'use strict';
  const CCR = root.CCR, K = CCR.CFG.TWISTER;
  const { rng, clamp, lerp, smooth, wrap, TAU } = CCR.math;

  function start(run, seed) {
    const r = rng(seed ^ 0x7A1F);
    run.tw = { home: r.range(K.first[0], K.first[1]), x: 0, on: true, t: r() * 9, gone: 9, said: false, rnd: r, kind: run.wind || r.pick(CCR.wind.KINDS) };
    run.tw.x = run.tw.home;
  }
  function again(run, w) {
    w.home = w.x = run.body.x + w.rnd.range(K.every[0], K.every[1]); w.on = true; w.said = false; w.gone = 9; w.kind = w.rnd.pick(CCR.wind.KINDS);
  }
  /* Meia largura do funil e quanto ele entorta, na altura `alt`. */
  const radius = alt => lerp(K.r[0], K.r[1], clamp(alt / K.h, 0, 1));
  const lean = (w, alt) => Math.sin(w.t * 1.6 - alt / 700) * 70 * clamp(alt / K.h, 0, 1);

  function step(run, dt) {
    const w = run.tw; if (!w) return;
    const b = run.body; w.t += dt;
    if (!w.on) { w.gone += dt; if (w.gone > 2.5 && !run.held) again(run, w); return; }
    w.x = w.home + Math.sin(w.t * K.speed) * K.roam;
    if (b.x > w.x + K.miss) { again(run, w); return; }
    if (run.phase !== 'FLYING' || run.over || run.held || run.galaxy || run.drone.mode === 'lift') return;
    const alt = run.terrain.base(w.x) - b.y, gap = w.x - b.x;
    if (alt > K.h + 100) return;
    if (!w.said && gap < K.see && gap > 0) { w.said = true; run.emit('twister-see', w.kind); }
    if (Math.abs(b.x - w.x - lean(w, alt)) > radius(alt)) return;
    run.held = { k: 'twister', w, t: 0, x0: b.x, y0: b.y, a0: b.a };
    run.stopT = 0; run.spun = 0; run.ballT = 0; run.holdCancel(); run.emit('twister-in', w.kind);
  }

  function hold(run, h) {
    const H = run.held, b = run.body, w = H.w; H.t += h;
    const q = clamp(H.t / K.time, 0, 1), y = H.y0 - K.rise * smooth(q), alt = run.terrain.base(w.x) - y, turn = q * q * K.turns * TAU, in0 = smooth(Math.min(1, H.t / 0.15));
    H.turn = turn; b.touchT = b.wheelT = 1; b.w = 0; b.vx = b.vy = 0;
    b.x = lerp(H.x0, w.x + lean(w, alt) + Math.sin(turn) * radius(alt) * 0.9, in0); b.y = Math.min(y, run.terrain.height(b.x) - CCR.physics.FOOT);      // a volta passa por cima das rampas
    b.a = wrap(H.a0 + turn * 1.3);
    if (q < 1) return;
    const k = 1 - 0.5 * run.wear, v = w.rnd.range(K.v[0], K.v[1]) * k, a = w.rnd.range(K.a[0], K.a[1]) * Math.PI / 180;
    run.held = null; w.on = false; w.gone = 0;
    b.vx = Math.cos(a) * v; b.vy = -Math.sin(a) * v; b.w = -6 * run.veh.spin; b.touchT = b.wheelT = 0.2; run.spun = 0;
    run.emit('twister-out', b.x, b.y);
  }

  CCR.twister = { start, step, hold, radius, lean };
})(typeof globalThis !== 'undefined' ? globalThis : window);
