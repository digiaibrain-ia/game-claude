/* police.js — a polícia do picadeiro. Só regras (roda também no Node); o desenho está em perils-art.js
   e os números em CCR.CFG.POLICE.

   Quando o assalto começa, a viatura confunde o palhaço com o ladrão e vem atrás. No espaço quem persegue
   é um helicóptero, uma vez por visita. Encostou e segurou por um instante: PRESO, e a corrida acaba.
   Quem aguenta até o fim da perseguição despista e ganha estrelas. */
(function (root) {
  'use strict';
  const CCR = root.CCR, P = CCR.CFG.POLICE;
  const { clamp, damp, lerp } = CCR.math, { FOOT } = CCR.physics;

  function start(run) { run.police = { s: 'off', k: 'car', x: 0, y: 0, vx: 0, vy: 0, t: 0, grab: 0, near: 0, flew: false }; run.cause = ''; }
  /* O assalto começou: a viatura sai daqui a pouco. */
  function alarm(run) { const p = run.police; if (p && p.s === 'off' && run.wear < P.tired) { p.s = 'wait'; p.k = 'car'; p.t = 0; } }

  /* Não dá para prender quem está dentro de um brinquedo, no drone ou esperando socorro. */
  const free = run => !run.held && run.drone.mode !== 'lift' && !run.sos && !run.drone.rescue && !run.over;
  function leave(run, p, prize) {
    p.s = 'away'; p.t = 0; if (!prize) return;
    run.gain(P.prize, run.body.x, run.body.y - 70); run.emit('police-away', run.body.x, run.body.y, P.prize);
  }
  /* Encostado: conta o tempo da mão no ombro. Fugiu: a conta volta. */
  function grab(run, p, touching, need, dt) {
    p.near -= dt;
    if (!touching) { p.grab = Math.max(0, p.grab - dt); return; }
    if (p.near <= 0) { p.near = 1.6; run.emit('police-near', p.k); }
    p.grab += dt; if (p.grab < need) return;
    p.s = 'busted'; p.t = 0; run.cause = 'preso'; run.holdCancel(); run.held = { k: 'police', t: 0, x0: run.body.x, y0: run.body.y };
    run.emit('busted', run.body.x, run.body.y, p.k); run.finish();
  }

  function car(run, p, dt) {
    const b = run.body, T = run.terrain;
    if (p.s === 'wait') { if (run.phase !== 'FLYING') { p.s = 'off'; return; } if (p.t < P.delay * (run.first ? 2 : 1)) return; p.s = 'chase'; p.t = 0; p.grab = 0; p.x = b.x - P.back; p.vx = P.v[0]; run.emit('police-start', 'car'); }
    if (run.phase !== 'FLYING' || run.galaxy) { p.s = 'off'; return; }                // subiu para o espaço: a viatura fica
    const ok = free(run), up = T.base(b.x) - b.y - FOOT, q = clamp(p.t / P.time, 0, 1);
    p.vx = damp(p.vx, lerp(P.v[0], P.v[1], q) * (run.first ? 0.85 : 1), 3, dt); p.x += p.vx * dt;
    p.x = clamp(p.x, b.x - P.far, b.x - (ok && up < P.up ? 0 : P.calm)); p.y = T.base(p.x) - T.leap(p.x);
    if (run.wear > P.tired || run.over) { leave(run, p, false); return; }
    if (p.t > P.time && p.grab <= 0) { leave(run, p, true); return; }
    grab(run, p, ok && up < P.up && b.x - p.x < P.reach, P.grab, dt);
  }

  function heli(run, p, dt) {
    const b = run.body, H = P.heli;
    if (run.phase !== 'SPACE_PINBALL' || run.galaxy || run.over) { leave(run, p, false); return; }
    const q = clamp(p.t / H.time, 0, 1), dx = b.x - p.x, dy = b.y - 60 - p.y, d = Math.hypot(dx, dy) || 1, v = lerp(H.v[0], H.v[1], q) * (run.first ? 0.85 : 1), ok = free(run);
    const want = ok ? v : v * 0.35; p.vx = damp(p.vx, dx / d * want, 2.4, dt); p.vy = damp(p.vy, dy / d * want, 2.4, dt); p.x += p.vx * dt; p.y += p.vy * dt;
    if (d > H.far) { p.x = b.x - dx / d * H.far; p.y = b.y - 60 - dy / d * H.far; }
    if (p.t > H.time && p.grab <= 0) { leave(run, p, true); return; }
    grab(run, p, ok && d < H.reach, H.grab, dt);
  }

  function step(run, dt) {
    const p = run.police; if (!p) return;
    p.t += dt;
    const space = run.phase === 'SPACE_PINBALL', H = P.heli;
    if (run.phase === 'FLYING' || run.phase === 'DRONE_ASCENT') p.flew = false;
    if (p.s === 'busted') return;
    if (p.s === 'away') { p.x += p.vx * 0.5 * dt * (p.k === 'heli' ? -1 : 1); if (p.k === 'heli') p.y -= 420 * dt; else p.y = run.terrain.base(p.x) - run.terrain.leap(p.x); if (p.t > 2.5) p.s = 'off'; return; }
    if (p.k === 'car' && p.s !== 'off') { car(run, p, dt); return; }
    if (p.s === 'chase') { heli(run, p, dt); return; }
    if (space && !p.flew && !run.galaxy && !run.over && !run.held && run.wear < P.tired && run.spaceT > (run.first ? H.first : H.delay)) {
      p.flew = true; p.k = 'heli'; p.s = 'chase'; p.t = 0; p.grab = 0; p.x = run.body.x - H.from; p.y = run.body.y - H.from * 0.6; p.vx = p.vy = 0; run.emit('police-start', 'heli');
    }
  }

  /* Preso: vai junto com a viatura ou pendurado no gancho do helicóptero. */
  function hold(run, h) {
    const H = run.held, b = run.body, p = run.police, q = Math.min(1, (H.t += h) / 0.25), c = p.k === 'car';
    if (c) { p.x += 60 * h; p.y = run.terrain.base(p.x); } else p.y -= 90 * h;
    b.vx = b.vy = b.w = 0; b.touchT = b.wheelT = 1; b.a = 0;
    b.x = lerp(H.x0, c ? p.x - 46 : p.x, q); b.y = lerp(H.y0, c ? p.y - 118 : p.y + 128, q);
  }

  CCR.police = { start, alarm, step, hold };
})(typeof globalThis !== 'undefined' ? globalThis : window);
