/* weather.js — o clima rente ao chão: um fenômeno por vez cruza a pista na horizontal. Só regras (roda
   também no Node); o desenho está em weather-art.js e os números em CCR.CFG.WEATHER.

   soda  enxurrada de refrigerante: onda que vem de trás e carrega o palhaço para a frente
   dust  tempestade de serragem: vem de frente, freia e tampa a visão (acelerando, dá para vencer)
   hail  granizo de pipoca: pipocas pulam na pista e fazem quicar, com estrelinhas
   fog   neblina de algodão-doce: esconde a pista e guarda estrelas lá dentro
   O fenômeno ocupa de `x` a `x + len`. */
(function (root) {
  'use strict';
  const CCR = root.CCR, K = CCR.CFG.WEATHER;
  const { rng } = CCR.math, { FOOT } = CCR.physics;
  const KINDS = ['soda', 'dust', 'hail', 'fog'];

  function start(run, seed) {
    const r = rng(seed ^ 0xC11A);
    run.sky = { s: 'wait', k: r.int(0, 3), x: 0, v: 0, len: 0, t: 0, in: false, live: true, pop: 0, next: r.range(K.first[0], K.first[1]), rnd: r };
  }
  function begin(run, w) {
    const b = run.body, D = K[KINDS[w.k]]; w.s = 'on'; w.t = 0; w.in = w.live = false; w.pop = 0; w.len = D.len; w.v = D.v; park(run, w);
  }
  /* Parado logo fora da tela, esperando o palhaço voltar para perto da pista. */
  function park(run, w) { const b = run.body, D = K[KINDS[w.k]]; w.x = D.v > 0 ? b.x - D.len - D.gap : b.x + D.gap; }      // a onda vem de trás; o resto, de frente
  function show(run, w) {
    const D = K[KINDS[w.k]]; w.live = true;
    if (KINDS[w.k] === 'fog') for (let i = 0; i < D.stars; i++) { const x = w.x + D.len * (i + 1) / (D.stars + 1); run.world.star(x, run.terrain.base(x) - 60 - (i % 3) * 46, i % 4 === 0); }
    run.emit('weather', KINDS[w.k]);
  }
  function finish(run, w) {
    w.s = 'wait'; if (!w.in) { w.next = run.body.x + K.retry; return; }      // não encostou nele: tenta de novo logo adiante
    w.in = false; w.k = (w.k + w.rnd.int(1, 3)) % 4; w.next = run.body.x + w.rnd.range(K.every[0], K.every[1]);
  }

  function step(run, dt) {
    const w = run.sky; if (!w) return;
    const b = run.body, T = run.terrain, up = T.base(b.x) - b.y - FOOT, fly = run.phase === 'FLYING' && !run.galaxy && !run.over && !run.held && run.drone.mode !== 'lift';
    if (w.s === 'wait') { if (fly && b.x > w.next && up < K.low) begin(run, w); return; }
    const k = KINDS[w.k], D = K[k];
    if (!w.in && (!fly || up > D.up + 260)) { if (!run.over) park(run, w); return; }
    if (!w.live) show(run, w);
    w.t += dt; w.x += w.v * dt;
    if (w.t > K.time || b.x > w.x + w.len + 1800 || b.x < w.x - 2600) { finish(run, w); return; }
    const inside = fly && b.x > w.x && b.x < w.x + w.len && up < D.up;
    if (!inside) return;
    if (!w.in) { w.in = true; run.emit('weather-in', k, b.x, b.y); }
    const fresh = 1 - run.wear;
    if (k === 'soda') { if (b.vx < D.to) b.vx += D.push * fresh * dt; }
    else if (k === 'dust') { if (b.vx > D.to) b.vx = Math.max(D.to, b.vx - D.push * dt); }
    else if (k === 'hail' && run.wear < 0.9 && up < 14 && w.t > w.pop) {
      w.pop = w.t + D.every; b.vy = Math.min(b.vy, -D.hop * (0.5 + 0.5 * fresh)); b.touchT = b.wheelT = 0.05;
      run.gain(D.stars * run.bonus, b.x, b.y - 50); run.emit('hail-pop', b.x, b.y + FOOT);
    }
  }
  CCR.weather = { KINDS, start, step };
})(typeof globalThis !== 'undefined' ? globalThis : window);
