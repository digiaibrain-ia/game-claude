/* police.js — a polícia do picadeiro. Só regras (roda também no Node); o desenho está em police-art.js
   e os números em CCR.CFG.POLICE.

   Quando o assalto começa, a polícia confunde o palhaço com o ladrão e vem atrás:
   car   viatura, com o palhaço na pista
   heli  helicóptero, que assume quando ele fica no alto ou pega o drone e devolve para a viatura quando ele desce
   ship  nave, no espaço: uma vez por visita, ou continuando a perseguição que vinha de baixo; o raio puxa o palhaço
   Encostou e segurou por um instante: PRESO, e a corrida acaba. Quem aguenta até o fim despista e ganha
   estrelas; a cada vez que despista, a próxima perseguição vem mais rápida. */
(function (root) {
  'use strict';
  const CCR = root.CCR, P = CCR.CFG.POLICE;
  const { clamp, damp, lerp } = CCR.math, { FOOT } = CCR.physics;

  function start(run) { run.police = { s: 'off', k: 'car', x: 0, y: 0, vx: 0, vy: 0, t: 0, grab: 0, near: 0, swap: 0, wins: 0, flew: false, said: false }; run.cause = ''; }
  /* O assalto começou: a viatura sai daqui a pouco, uma vez por assalto. */
  function alarm(run) { const p = run.police, H = run.heist; if (p && p.s === 'off' && !(run.tw && run.tw.s !== 'wait') && run.wear < P.tired && !(H && H.cop)) { p.s = 'wait'; p.k = 'car'; p.t = 0; } }

  /* Não dá para prender quem está dentro de um brinquedo, no drone ou esperando socorro. */
  const free = run => !run.held && run.drone.mode !== 'lift' && !run.sos && !run.drone.rescue && !run.over;
  /* Quem estreia ganha folga; quem já despistou nesta corrida enfrenta uma polícia mais rápida. */
  const pace = (run, p) => (run.first ? 0.85 : 1) * Math.min(P.smart.max, 1 + P.smart.step * p.wins);
  const begin = p => { p.s = 'chase'; p.t = 0; p.grab = 0; p.dodges = 0; p.dodgeAt = 0; p.swap = 0; p.said = false; };
  /* Troca de piloto no meio da perseguição; sobram alguns segundos para ele aparecer na tela. */
  function swap(run, p, k, t) {
    if (p.k === 'car') { p.y -= 200; p.vy = -300; } p.k = k; p.t = Math.min(p.t, t); p.grab = p.swap = 0; if (k === 'ship') p.flew = true;
    run.emit('police-swap', k);
  }
  function leave(run, p, prize) {
    p.s = 'away'; p.t = 0; if (!prize) return;
    p.wins++; run.gain(P.prize, run.body.x, run.body.y - 70); run.emit('police-away', run.body.x, run.body.y, P.prize);
  }
  /* Encostado: conta o tempo da mão no ombro. Fugiu: a conta volta. */
  function grab(run, p, touching, need, dt) {
    if (run.first) need *= P.ease; p.near -= dt; p.need = need;
    if (!touching) { p.grab = Math.max(0, p.grab - dt); return; }
    if (p.near <= 0) { p.near = 1.6; run.emit('police-near', p.k); }
    p.grab += dt; if (p.grab < need) return;
    p.s = 'busted'; p.t = 0; run.cause = 'preso'; run.holdCancel(); run.held = { k: 'police', t: 0, x0: run.body.x, y0: run.body.y };
    run.emit('busted', run.body.x, run.body.y, p.k); run.finish();
  }

  function car(run, p, dt) {
    const b = run.body, T = run.terrain;
    const ok = free(run), up = T.base(b.x) - b.y - FOOT, q = clamp(p.t / P.time, 0, 1);
    p.vx = damp(p.vx, lerp(P.v[0], P.v[1], q) * pace(run, p), 3, dt); p.x += p.vx * dt;
    p.x = clamp(p.x, b.x - P.far * (run.first ? P.first : 1), b.x - (ok && up < P.up ? 0 : P.calm)); p.y = T.base(p.x) - T.leap(p.x);
    p.swap = ok && up > P.heli.up ? p.swap + dt : 0;
    if (p.swap > 0.8) { p.k = 'heli'; p.swap = 0; p.grab = 0; p.y -= 200; p.vy = -300; if (!p.said) { p.said = true; run.emit('police-swap', 'heli'); } return; }      // ficou no alto: o helicóptero assume
    grab(run, p, ok && up < P.up && b.x - p.x < P.reach, P.grab, dt);
  }

  /* Helicóptero e nave voam direto para o palhaço, acelerando aos poucos. */
  function fly(run, p, H, time, dt) {
    const b = run.body, q = clamp(p.t / time, 0, 1), dx = b.x - p.x, dy = b.y - 60 - p.y, d = Math.hypot(dx, dy) || 1, v = lerp(H.v[0], H.v[1], q) * pace(run, p), ok = free(run);
    const want = !ok ? v * 0.35 : H.dry && run.charges <= 0 ? v * H.dry : v;      // a nave alivia enquanto ele está sem buzina
    p.vx = damp(p.vx, dx / d * want, 2.4, dt); p.vy = damp(p.vy, dy / d * want, 2.4, dt); p.x += p.vx * dt; p.y += p.vy * dt;
    if (d > H.far) { p.x = b.x - dx / d * H.far; p.y = b.y - 60 - dy / d * H.far; }
    if (H.beam && ok && d < H.beam) { const f = H.pull * (1 - d / H.beam) * dt / d; b.vx -= dx * f; b.vy -= dy * f; }      // o raio puxa
    p.beam = !!H.beam && ok && d < H.beam;
    grab(run, p, ok && d < H.reach, H.grab, dt);
  }

  function step(run, dt) {
    const p = run.police; if (!p) return;
    p.t += dt;
    const b = run.body, T = run.terrain, S = P.ship, space = run.phase === 'SPACE_PINBALL' && !run.galaxy, ground = run.phase === 'FLYING' && !run.galaxy;
    if (run.phase === 'FLYING' || run.phase === 'DRONE_ASCENT') p.flew = false;
    if (p.s === 'busted') return;
    if (p.s === 'away') { if (p.k === 'car') { p.x += p.vx * 0.5 * dt; p.y = T.base(p.x) - T.leap(p.x); } else { p.x -= p.vx * 0.5 * dt; p.y -= 420 * dt; } if (p.t > 2.5) p.s = 'off'; return; }
    if (p.s === 'wait' && !space) {
      if (!ground) { p.t = 0; return; }                             // no drone: a viatura espera ele voltar
      if (p.t < P.delay * (run.first ? 2 : 1)) return;
      begin(p); p.x = b.x - P.back; p.vx = P.v[0]; if (run.heist) run.heist.cop = true; run.emit('police-start', 'car');
    }
    if (p.s === 'chase') {
      if (run.galaxy || run.phase === 'LAUNCH') { leave(run, p, p.t > P.escape); return; }
      // ele mudou de lugar: a perseguição vai junto, com outro piloto
      if (space && p.k !== 'ship') swap(run, p, 'ship', S.time - 7);
      else if (!space && (p.k === 'ship' || (!ground && p.k === 'car'))) swap(run, p, 'heli', P.time - 5);
      const ship = p.k === 'ship', time = ship ? S.time : P.time;
      if (run.over || run.wear > P.tired) { leave(run, p, false); return; }
      if (p.t > time && p.grab <= 0) { leave(run, p, true); return; }
      if (p.k === 'car') { car(run, p, dt); return; }
      fly(run, p, ship ? S : P.heli, time, dt);
      if (ship || !ground || p.s !== 'chase') return;
      p.y = Math.min(p.y, T.base(p.x) - 150); p.swap = T.base(b.x) - b.y - FOOT < P.up ? p.swap + dt : 0;
      if (p.swap > 1) { p.k = 'car'; p.swap = 0; p.grab = 0; p.x = b.x - P.far * 0.6; p.vx = P.v[0]; p.y = T.base(p.x); }      // voltou para a pista: a viatura assume
      return;
    }
    if (space && p.s !== 'chase' && !p.flew && !run.over && !run.held && run.wear < P.tired && run.spaceT > (run.first ? S.first : S.delay)) {
      p.flew = true; p.k = 'ship'; begin(p); p.x = b.x - S.from; p.y = b.y - S.from * 0.6; p.vx = p.vy = 0; run.emit('police-start', 'ship');
    }
  }

  /* Preso: vai em cima da viatura, no gancho do helicóptero ou no raio da nave. */
  function hold(run, h) {
    const H = run.held, b = run.body, p = run.police, q = Math.min(1, (H.t += h) / 0.25), c = p.k === 'car';
    if (c) { p.x += 60 * h; p.y = run.terrain.base(p.x); } else p.y -= 90 * h;
    b.vx = b.vy = b.w = 0; b.touchT = b.wheelT = 1; b.a = p.k === 'ship' ? Math.sin(H.t * 5) * 0.4 : 0;
    b.x = lerp(H.x0, c ? p.x - 46 : p.x, q); b.y = lerp(H.y0, c ? p.y - 118 : p.y + 128, q);
  }

  /* Toque na tela com a nave perto: um desvio curto para o lado do dedo, no máximo `max` por perseguição. */
  function dodge(run, dx, dy) {
    const p = run.police, b = run.body, D = P.ship.dodge, len = Math.hypot(dx, dy);
    if (!p || p.s !== 'chase' || p.k !== 'ship' || run.phase !== 'SPACE_PINBALL' || run.galaxy || run.held || run.over || !(len > 0)) return false;
    if (p.dodges >= D.max || run.t < p.dodgeAt || Math.hypot(p.x - b.x, p.y - b.y) > D.near) return false;
    p.dodges++; p.dodgeAt = run.t + D.cd; b.vx += dx / len * D.push; b.vy += dy / len * D.push; run.emit('dodge', b.x, b.y, p.dodges);
    return true;
  }
  CCR.police = { start, alarm, step, hold, dodge };
})(typeof globalThis !== 'undefined' ? globalThis : window);
