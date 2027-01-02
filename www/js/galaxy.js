/* galaxy.js — o canhão dourado e a Galáxia, a fase especial além dos planetas. Só regras.
   O canhão aparece em menos da metade das corridas, no máximo uma vez. Quem entra voa 18 s sem gastar buzina, com as
   estrelas valendo o triplo, e depois cai de volta no espaço. */
(function (root) {
  'use strict';
  const CCR = root.CCR;
  const { clamp, damp, wrap, rng } = CCR.math;
  const C = CCR.CFG;

  const G = { time: 18, mult: 3, y: -36000, half: 760, cruise: 560, step: 950, gem: 15, back: -17500, chance: 0.45 };

  function reset(run, seed) {
    run.galaxy = null; run.gold = null;
    run.goldRnd = rng((seed >>> 0) ^ 0x601D); run.goldDone = run.goldRnd() >= G.chance; run.goldAt = run.goldRnd.range(18, 30);
  }

  /* Põe o canhão dourado no caminho e, de perto, ele vem ao encontro do piloto. */
  function offer(run, dt) {
    if (run.goldDone || run.galaxy || run.over || run.first || run.held) return;
    const b = run.body, w = run.world, it = run.gold;
    if (it) {
      if (!it.on || it.k !== 'cannon' || !it.gold || b.x - it.x > 1400 || Math.abs(it.y - b.y) > 4000) { run.gold = null; run.goldAt = run.t + 12; return; }
      const dx = b.x - it.x, dy = b.y - it.y;
      if (it.v && Math.hypot(dx, dy) < 560) { const k = 1 - Math.exp(-3.2 * dt); it.x += dx * k; it.y += dy * k; }
      return;
    }
    const space = run.phase === 'SPACE_PINBALL';
    if (run.t < run.goldAt || !(space || (run.phase === 'FLYING' && b.touchT > 0.3 && run.wear < 0.8 && CCR.phases.calm(run)))) return;
    const x = b.x + clamp(b.vx, 300, 1200) * 1.15;
    let y = b.y + clamp(b.vy * 0.6, -300, 300) + run.goldRnd.range(-120, 80);
    if (!space) y = Math.min(y, w.terrain.base(x) - 320);
    run.gold = CCR.circus.add.cannon(w, x, y); run.gold.gold = true;
    run.emit('gold', run.gold);
  }

  function enter(run) {
    const b = run.body, w = run.world;
    run.goldDone = true; run.gold = null;
    if (run.drone.mode !== 'off') { run.drone.mode = 'off'; run.drone.sure = false; }
    w.clearField();
    b.y = G.y; b.vx = 700; b.vy = -240; b.w = -5;
    run.galaxy = { t: G.time, next: b.x + 500, n: 0, items: [], from: run.stars, gems: 0 };
    run.setPhase('SPACE_PINBALL');
    run.emit('galaxy', G.time);
    populate(run);
  }

  /* Voo na Galáxia: quase sem peso, sempre andando para a frente, preso numa faixa do céu. */
  function fly(run, h) {
    const b = run.body;
    b.vx = damp(b.vx, G.cruise, 0.9, h); b.vy = damp(b.vy, 0, 1.3, h);
    const off = b.y - G.y;
    if (Math.abs(off) > G.half) b.vy -= (off - Math.sign(off) * G.half) * 14 * h;
    const v = b.speed; if (v > 1600) { b.vx *= 1600 / v; b.vy *= 1600 / v; }
    b.x = Math.max(C.WALL_X + 120, b.x + b.vx * h); b.y += b.vy * h;
    b.a = damp(wrap(b.a), clamp(b.vy / 1600, -0.5, 0.5), 3, h) + b.w * h; b.w = damp(b.w, 0, 2.4, h);
    b.touchT = 1; b.wheelT = 1; run.gf = 0.15;
  }

  /* Enche o caminho à frente, um trecho de cada vez, sempre na mesma ordem de atrações. */
  function populate(run) {
    const g = run.galaxy, b = run.body, w = run.world, r = run.goldRnd;
    const star = (x, y) => { const s = w.star(x, y, true); s.air = true; s.v = 1; g.items.push(s); };
    const gem = (x, y) => { const it = w.add('gem', x, y); it.air = true; it.hx = x; it.hy = y; it.w = 0; g.items.push(it); };
    while (g.next < b.x + 2400) {
      const x = g.next, y = G.y + r.range(-300, 300), kind = g.n++ % 4;
      if (kind === 0) for (let i = 0; i < 16; i++) star(x + i * 56, y + Math.sin(i * 0.55) * 190);
      else if (kind === 1) for (let i = 0; i < 5; i++) gem(x + i * 170, y + (i % 2 ? -150 : 150));
      else if (kind === 2) { const k = w.constel(['WOW', 'VIP', 'estrela', 'CIRCUS'][(g.n >> 2) % 4], x + 560, y, 'galaxia', r.int(0, 4)); g.next += Math.max(0, k.w - 500); }
      else { const ring = CCR.circus.add.ring(w, x + 300, y, 0); g.items.push(ring); for (let i = 1; i <= 9; i++) star(x + 300 + i * 70, y - Math.sin(i / 9 * Math.PI) * 220); }
      g.next += G.step;
    }
  }

  /* Ímã da Galáxia: estrelas e diamantes por perto vêm até o piloto. */
  function pull(run, dt) {
    const b = run.body, k = 1 - Math.exp(-7 * dt);
    for (const it of run.galaxy.items) {
      if (!it.on || it.home || (it.k !== 'star' && it.k !== 'gem')) continue;
      const dx = b.x - it.x, dy = b.y - it.y;
      if (dx * dx + dy * dy < 250 * 250) { it.x += dx * k; it.y += dy * k; }
    }
  }

  /* Uma vez por quadro. */
  function step(run, dt) {
    const g = run.galaxy;
    if (!g) { offer(run, dt); return; }
    g.t -= dt;
    if (g.t > 0 && !run.over) { populate(run); pull(run, dt); return; }
    leave(run);
  }
  function leave(run) {
    const g = run.galaxy, b = run.body, w = run.world;
    run.galaxy = null;
    for (const it of g.items) { const i = w.items.indexOf(it); if (i >= 0 && !it.home) w.drop(i); }
    w.clearField();
    b.y = G.back; b.vx = 620; b.vy = 260; b.w = 4;
    w.lightField(b.x, b.y); run.spaceT = 0;
    run.emit('galaxy-end', run.stars - g.from, g.gems);
  }

  CCR.galaxy = { G, reset, step, enter, fly };
})(typeof globalThis !== 'undefined' ? globalThis : window);
