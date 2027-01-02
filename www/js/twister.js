/* twister.js — o furacão Catarina: aparece atrás do palhaço, persegue e não tem como escapar. Quando alcança,
   gira o coitado para cima e o joga nos planetas. Só regras (roda também no Node); o desenho está em
   perils-art.js e os números em CCR.CFG.TWISTER.

   Vem poucas vezes por corrida e nunca junto com a corrente de vento, a polícia ou o assalto. */
(function (root) {
  'use strict';
  const CCR = root.CCR, K = CCR.CFG.TWISTER;
  const { rng, clamp, lerp, smooth, wrap, TAU } = CCR.math;

  function start(run, seed) {
    const r = rng(seed ^ 0x7A1F);
    run.tw = { s: 'wait', next: r.range(K.first[0], K.first[1]), x: 0, on: false, t: r() * 9, gone: 9, age: 0, calm: K.rest, top: 0, rnd: r, kind: run.wind || r.pick(CCR.wind.KINDS) };
  }
  /* Desiste desta vez (o palhaço já foi para os planetas por outro caminho) ou acabou o serviço. */
  function rest(run, w) { w.s = 'wait'; w.on = false; w.gone = 0; w.next = run.t + w.rnd.range(K.every[0], K.every[1]); }
  /* Meia largura do funil e quanto ele entorta, na altura `alt`. */
  const radius = alt => lerp(K.r[0], K.r[1], clamp(alt / K.h, 0, 1));
  const lean = (w, alt) => Math.sin(w.t * 1.6 - alt / 700) * 70 * clamp(alt / K.h, 0, 1);
  /* Tem outra coisa grande na tela? */
  const crowded = run => (!!run.police && run.police.s !== 'off') || (!!run.heist && run.heist.s === 'chase');

  function step(run, dt) {
    const w = run.tw; if (!w) return;
    const b = run.body; w.t += dt; if (!w.on) w.gone += dt;
    w.calm = run.sky && run.sky.s === 'on' && run.sky.live ? 0 : w.calm + dt;
    if (w.s === 'grab') return;
    if (w.s === 'wait') {
      if (run.t < w.next || run.first || run.over || run.held || run.galaxy || run.phase !== 'FLYING' || run.drone.mode === 'lift' || run.wear >= K.wear || w.calm < K.rest || crowded(run)) return;
      w.s = 'chase'; w.on = true; w.age = 0; w.top = 0; w.gone = 9; w.kind = w.rnd.pick(CCR.wind.KINDS); w.x = b.x - K.back; run.emit('twister-see', w.kind); return;
    }
    if (run.over || run.galaxy || run.phase === 'SPACE_PINBALL') { rest(run, w); return; }
    w.age += dt; run.drone.wait = Math.max(run.drone.wait, 2);                          // o drone não vem salvar
    const busy = !!run.held || run.drone.mode === 'lift' || run.sos > 0 || run.phase !== 'FLYING';
    const gap = Math.max(busy ? 240 : 0, K.back * (1 - w.age / K.chase)); w.x = b.x - gap;          // chega sempre, por mais rápido que ele vá
    if (busy || gap > 0) return;
    w.s = 'grab'; run.held = { k: 'twister', w, t: 0, x0: b.x, y0: b.y, a0: b.a };
    run.stopT = 0; run.spun = 0; run.ballT = 0; run.holdCancel(); run.emit('twister-in', w.kind);
  }

  function hold(run, h) {
    const H = run.held, b = run.body, w = H.w; H.t += h;
    const q = clamp(H.t / K.time, 0, 1), turn = q * q * K.turns * TAU, in0 = smooth(Math.min(1, H.t / 0.2));
    w.x += K.drift * h; const base = run.terrain.base(w.x), end = base - (CCR.CFG.SPACE_ENTER + K.top), y = lerp(H.y0, end, q * q * (3 - 2 * q)), alt = base - y;
    w.top = alt; H.turn = turn; b.touchT = b.wheelT = 1; b.w = 0; b.vx = b.vy = 0;
    b.x = lerp(H.x0, w.x + lean(w, alt) + Math.sin(turn) * radius(alt) * 0.9, in0); b.y = Math.min(y, run.terrain.height(b.x) - CCR.physics.FOOT);
    b.a = wrap(H.a0 + turn * 1.3);
    if (q < 1) return;
    const v = w.rnd.range(K.v[0], K.v[1]), a = w.rnd.range(K.a[0], K.a[1]) * Math.PI / 180;
    run.held = null; rest(run, w);
    b.vx = Math.cos(a) * v; b.vy = -Math.sin(a) * v; b.w = -6 * run.veh.spin; b.touchT = b.wheelT = 0.2; run.spun = 0;
    if (run.sky) run.sky.next = Math.max(run.sky.next, b.x + 3000);
    run.emit('twister-out', b.x, b.y);
  }

  CCR.twister = { start, step, hold, radius, lean };
})(typeof globalThis !== 'undefined' ? globalThis : window);
