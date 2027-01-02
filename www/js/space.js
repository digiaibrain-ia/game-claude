/* space.js — tráfego do espaço: satélite, lixo espacial, meteoro, cometa, buraco de gravidade e a
   estrela-surpresa, que faz chover confete. Só regras, sem desenho. Nada disso nasce na Galáxia.
   Nasce nas células do campo de planetas, com sorteio próprio (os planetas não mudam de lugar),
   e some junto com a célula. */
(function (root) {
  'use strict';
  const CCR = root.CCR;
  const { TAU, clamp, lerp, rng, hash3 } = CCR.math;

  const KINDS = { sat: { r: 66 }, junk: { r: 46 }, meteor: { r: 58 }, comet: { r: 72 }, hole: { r: 96 }, party: { r: 72 }, gem: { r: 80 } };
  const HOLE = { pull: 340, force: 1100, time: 0.95, turns: 2.5, out: 1150 };      // alcance e força da atração; tempo girando; cuspida
  const TOP = 1450;                       // o mesmo teto de velocidade dos planetas

  /* Povoa uma célula (cx, cy = centro; w, h = tamanho), longe do planeta que houver nela. */
  function fill(world, key, seed, i, j, cx, cy, w, h, planet, avoid) {
    const r = rng(hash3(seed ^ 0x5A7E11, i, j));
    if (r() > 0.76) return;
    const roll = r(), k = roll < 0.24 ? 'sat' : roll < 0.56 ? 'junk' : roll < 0.73 ? 'meteor' : roll < 0.83 ? 'comet' : roll < 0.91 ? 'hole' : 'party';
    if (!CCR.phases.on(world, k)) return;
    for (let n = 0; n < 6; n++) {
      const x = cx + r.range(-0.42, 0.42) * w, y = cy + r.range(-0.4, 0.4) * h;
      if (x < CCR.CFG.WALL_X + 160) continue;
      if (planet && Math.hypot(planet.x - x, planet.y - y) < planet.r + KINDS[k].r + 70) continue;
      if (avoid && Math.hypot(avoid.x - x, avoid.y - y) < 260) continue;      // não nasce no piloto
      const it = world.add(k, x, y);
      it.air = true; it.cell = key; it.hx = x; it.hy = y; it.tint = Math.floor(r() * 4);
      it.w = k === 'meteor' || k === 'comet' ? (r() < 0.5 ? -1 : 1) : r.range(-1, 1);          // lado do meteoro / giro
      return;
    }
  }

  /* Vaivém em volta do ponto de nascimento; o meteoro risca em diagonal, para baixo, e volta. */
  function update(it, dt) {
    if (it.free) return;
    if (it.k === 'meteor') { const u = ((it.t * 0.45 + it.ph / TAU) % 1) - 0.5; it.x = it.hx + u * 520 * it.w; it.y = it.hy + u * 300; }
    else if (it.k === 'comet') { const u = ((it.t * 0.32 + it.ph / TAU) % 1) - 0.5; it.x = it.hx + u * 760 * it.w; it.y = it.hy - u * 420; }      // sobe riscando o céu
    else if (it.k === 'hole') { it.a += 1.6 * dt; }
    else { it.x = it.hx + Math.sin(it.t * 0.7 + it.ph) * 44; it.y = it.hy + Math.cos(it.t * 0.9 + it.ph) * 20; it.a = it.k === 'sat' ? Math.sin(it.t * 0.8 + it.ph) * 0.25 : it.a + it.w * 1.6 * dt; }
  }

  /* Joga a peça longe; ela sai girando e some. */
  function fling(it, vx, vy) { it.on = false; it.free = true; it.life = 1.3; it.vx = vx; it.vy = vy; it.va = (vx < 0 ? -1 : 1) * 7; }

  function touch(run, it, h) {
    const b = run.body, dx = b.x - it.x, dy = b.y - 18 - it.y, reach = KINDS[it.k].r;
    if (it.k === 'hole' && h) { const d = Math.hypot(dx, dy); if (it.v && d < HOLE.pull && d > 1) { const p = HOLE.force * (1 - d / HOLE.pull) * h / d; b.vx -= dx * p; b.vy -= dy * p; } }
    if (dx * dx + dy * dy > reach * reach) return false;
    const d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d;
    if (it.k === 'gem') {                                  // diamante da Galáxia: vale muitas estrelas
      it.on = false; it.life = 0;
      const n = CCR.galaxy.G.gem * run.points; run.stars += n; run.loot.gems++; if (run.galaxy) run.galaxy.gems++;
      run.emit('gem', it.x, it.y, n);
      return true;
    }
    if (it.k === 'junk') {
      fling(it, b.vx * 0.7 - nx * 260, b.vy * 0.7 - ny * 260);
      run.world.burst(it.x, it.y, nx, ny, 3);
    } else if (it.k === 'sat') {
      // rebate de leve; quicar muito seguido enfraquece, como nos planetas
      const kick = 420 * Math.max(0.35, 1 - 0.05 * run.combo);
      b.vx += nx * kick; b.vy += ny * kick; b.w += nx * 5;
      fling(it, -nx * 380, -ny * 380);
      if (run.charges < run.maxCharges && run.wear < 0.7) { run.charges++; run.emit('refill', 1, it.x, it.y, 'horn'); }
      run.world.burst(it.x, it.y, nx, ny, 4);
    } else if (it.k === 'comet') {
      // carona no cometa: sobe junto com ele; em combos longos, com menos força
      const kick = Math.max(0.35, 1 - 0.05 * run.combo); b.vx = b.vx * 0.4 + 430 * it.w; b.vy = Math.min(b.vy, 0) * 0.3 - 1020 * kick; b.w -= 5 * it.w;
      fling(it, 500 * it.w, -900); run.world.burst(it.x, it.y, 0, 1, 8);
    } else if (it.k === 'party') {
      it.on = false; it.life = 0; run.world.shower(b.x, b.y, 18);
    } else if (it.k === 'hole') {
      if (!it.v || run.held) return false;
      it.v = 0; run.held = { k: 'hole', it, t: 0, a0: Math.atan2(dy, dx), r0: d, w0: b.a }; run.holdCancel(); run.emit('hole-in', it.x, it.y); return true;
    } else {
      // caos: arrasta o piloto para o lado do meteoro e faz girar
      b.vx += 620 * it.w; b.vy += 260; b.w += 11 * it.w;
      fling(it, 700 * it.w, 420);
      run.world.burst(it.x, it.y, nx, ny, 6);
    }
    const v = b.speed;
    if (v > TOP) { b.vx *= TOP / v; b.vy *= TOP / v; }
    b.w = clamp(b.w, -14, 14);
    run.emit(it.k, it.x, it.y, nx, ny);
    return true;
  }

  /* Preso no buraco: gira cada vez mais perto do centro e é cuspido para cima. */
  function hold(run, h) {
    const H = run.held, b = run.body, it = H.it; H.t += h; const q = clamp(H.t / HOLE.time, 0, 1), a = H.a0 + q * q * HOLE.turns * TAU, r = lerp(H.r0, 10, q);
    b.touchT = b.wheelT = 1; b.w = 0; b.vx = b.vy = 0; b.x = it.x + Math.cos(a) * r; b.y = it.y + 18 + Math.sin(a) * r; b.a = H.w0 + q * q * 9;
    if (q < 1) return;
    const kick = HOLE.out * Math.max(0.4, 1 - 0.05 * run.combo), to = -Math.PI / 2 + (run.world.airRnd() - 0.5) * 1.1;
    run.held = null; it.on = false; it.life = 0; b.vx = Math.cos(to) * kick; b.vy = Math.sin(to) * kick; b.w = 7; run.world.burst(it.x, it.y, 0, -1, 9); run.emit('hole-out', it.x, it.y);
  }

  CCR.space = { KINDS, HOLE, fill, update, touch, hold };
})(typeof globalThis !== 'undefined' ? globalThis : window);
