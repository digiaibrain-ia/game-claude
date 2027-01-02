/* gully.js — as ribanceiras: buracos largos no meio da pista. Só regras (roda também no Node);
   o desenho está em perils-art.js e os números em CCR.CFG.GULLY.

   Passar voando rente paga estrelas. Quem cai bate numa rede de circo lá no fundo, que o joga de volta
   para o outro lado: a corrida não acaba ali, e uma lona tampa o buraco
   (senão quem está subindo rolaria de volta para dentro). O buraco mora em terrain.gaps (ver physics.js). */
(function (root) {
  'use strict';
  const CCR = root.CCR, K = CCR.CFG.GULLY;
  const { clamp, lerp, smooth } = CCR.math, { FOOT } = CCR.physics;

  /* Sorteio à parte. Chamado ao gerar a pista: devolve quanto de pista o buraco ocupou (0 = nenhum agora). */
  function reset(w, rnd) { w.gapRnd = rnd; w.gapNext = K.first; }
  function extend(w, x) {
    if (x < w.gapNext || !CCR.phases.on(w, 'gully')) return 0;
    const r = w.gapRnd, len = r.range(K.w[0], K.w[1]), x0 = x + K.before;
    w.terrain.gaps.push({ x0, x1: x0 + len, depth: K.depth, paid: false, hit: 9 });
    w.gapNext = x + r.range(K.every[0], K.every[1]);
    return K.before + len + K.after;
  }

  /* A cada subpasso: caiu, ou passou por cima? */
  function step(run, h) {
    const T = run.terrain, b = run.body; if (!T.gaps.length || run.phase !== 'FLYING' || run.held) return;
    const g = T.gapAt(b.x);
    if (g) {
      run.gapNow = g;
      if (b.y > T.base(b.x) - FOOT + K.lip) {
        run.gapNow = null; g.paid = true;
        run.held = { k: 'gully', g, t: 0, x0: b.x, y0: b.y, vx: b.vx, a0: b.a, net: false };
        run.stopT = 0; run.spun = 0; run.ballT = 0; run.holdCancel(); run.emit('gully-in', b.x, b.y);
      }
    } else if (run.gapNow) {
      const q = run.gapNow, up = T.base(b.x) - b.y; run.gapNow = null;
      if (!q.paid && !run.over && b.x >= q.x1 && up < K.near) { q.paid = true; run.gain(K.prize * run.bonus, b.x, b.y - 60); run.emit('gully-over', b.x, b.y); }
    }
  }

  /* Cai até a rede, ela estica e devolve o palhaço à beirada de lá, já arremessado. */
  function hold(run, h) {
    const H = run.held, b = run.body, T = run.terrain, g = H.g; H.t += h;
    const q = H.t / K.time, mid = (g.x0 + g.x1) / 2, floor = T.base(mid) + K.depth - K.net, rim = T.base(g.x1) - FOOT - 60;
    b.touchT = b.wheelT = 1; b.w = 0; b.vx = b.vy = 0; b.a = H.a0 + H.t * 7;
    if (q < 0.4) { const u = q / 0.4; b.x = lerp(H.x0, mid, u); b.y = lerp(H.y0, floor, u * u); }
    else if (q < 0.6) { b.x = mid; b.y = floor + Math.sin((q - 0.4) / 0.2 * Math.PI) * 54; if (!H.net) { H.net = true; run.emit('gully-net', mid, floor + FOOT); } }
    else { const u = clamp((q - 0.6) / 0.4, 0, 1), o = 1 - (1 - u) * (1 - u); b.x = lerp(mid, g.x1 - 12, smooth(u)); b.y = lerp(floor, rim, o); }
    g.sag = q >= 0.4 && q < 0.6 ? b.y - floor : 0;
    if (q < 1) return;
    run.held = null; g.shut = true; g.sag = 0; const k = 1 - 0.5 * run.wear;
    b.vx = Math.max(K.out[0], H.vx * 0.75) * (1 - 0.3 * run.wear); b.vy = -K.out[1] * k; b.w = -4 * run.veh.spin; b.touchT = b.wheelT = 0.2; run.spun = 0;
    run.emit('gully-out', b.x, b.y);
  }

  CCR.gully = { reset, extend, step, hold };
})(typeof globalThis !== 'undefined' ? globalThis : window);
