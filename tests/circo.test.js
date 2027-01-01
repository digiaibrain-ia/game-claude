'use strict';
/* circo.test.js — brinquedos de circo, constelações, robô e otimizador, sem navegador. */
const assert = require('assert'), { CCR, play } = require('./robo');
const T = CCR.telemetry, K = CCR.CIRCUS, C = CCR.CFG, DT = 1 / 60, { FOOT } = CCR.physics;

/* Piloto no ar, com o mundo vazio. */
function fly(o) {
  o = Object.assign({ seed: 5, x: 6000, alt: 2500, vx: 700, vy: 0 }, o); const ev = [], run = new CCR.Run((e, ...a) => ev.push([e, ...a])); run.start(o);
  run.phase = 'FLYING'; run.started = true; run.drone.wait = 1e9;run.wind = null; run.heist = null; run.tw = null; run.police = null; run.sky = null; run.terrain.gaps.length = 0; const w = run.world; w.airWait = w.skyWait = 1e9; while (w.items.length) w.drop(w.items.length - 1); w.cursor = w.waveX = w.sosWait = w.ticketWait = 1e9; w.terrain.ramps.length = 0;
  run.body.place(o.x, -o.alt); run.body.vx = o.vx; run.body.vy = o.vy; ev.length = 0;
  return { run, ev, w, b: run.body, has: n => ev.some(e => e[0] === n), until: (f, max) => { let n = 0; while (!f() && n++ < (max || 600)) run.step(DT); return n * DT; } };
}

test('canhão: sem toque, dispara sozinho a 45° com força normal, no céu e na pista', () => {
  for (const speed of [120, 700, 2000]) for (const road of [false, true]) {
    const f = fly(road ? { vx: speed, alt: 0 } : { vx: speed }), { run, b, w } = f; let it;
    if (road) { b.place(6000, w.terrain.base(6000) - FOOT); b.vx = speed; it = CCR.circus.add.roadCannon(w, 6200); } else it = CCR.circus.add.cannon(w, 6000 + 110 + speed * 0.12, -2470);
    f.until(() => run.held); assert(run.held, `não entrou a ${speed}`); const t0 = run.t; f.until(() => { assert(b.x === b.x && !run.over); return !run.held; }); assert(Math.abs(run.t - t0 - K.cannon.fuse) < 0.04, 'segurou ' + (run.t - t0));
    const a = Math.atan2(-b.vy, b.vx) * 180 / Math.PI; assert(Math.abs(a - 45) < 4, 'ângulo ' + a); assert(b.speed > Math.max(1500, speed), 'fraco: ' + b.speed); assert(!it.v && f.has('cannon-in') && f.has('cannon-out'));
    for (let i = 0; i < 40; i++) run.step(DT); assert.strictEqual(f.ev.filter(e => e[0] === 'cannon-in').length, 1, 'entrou de novo'); assert.strictEqual(run.sank, 0);
  }
});
test('canhão: o toque na faixa dourada sai mais forte, devolve buzina e soma em sequência; fora dela a força é a normal', () => {
  const shot = (when, opts) => {
    const f = fly(Object.assign({ vx: 700 }, opts)), { run, b, w } = f; CCR.circus.add.cannon(w, 6000 + 110 + 700 * 0.12, -2470); run.charges = 2; run.chain = (opts && opts.chain) || 0;
    f.until(() => run.held); assert.strictEqual(CCR.circus.fire(run), false, 'disparou ao entrar'); const z = CCR.circus.goldZone(run);
    f.until(() => run.held && run.held.t > 0.55 && when(run.held.a, z)); assert.strictEqual(run.boost(1, 0), true); return { v: b.speed, a: Math.atan2(-b.vy, b.vx), z, run, f };
  };
  const inn = shot((a, z) => a > z[0] + 0.05 && a < z[1] - 0.05), out = shot((a, z) => a > z[1] + 0.1);
  assert(inn.v > out.v * 1.2, `${inn.v} x ${out.v}`); assert(inn.f.has('cannon-gold') && !out.f.has('cannon-gold')); assert.deepStrictEqual([inn.run.charges, out.run.charges, inn.run.golds, out.run.golds, out.run.chain], [3, 2, 1, 0, 0]);
  const seq = shot((a, z) => a > z[0] + 0.05 && a < z[1] - 0.05, { chain: 1 }); assert(seq.v > inn.v + 40, 'a sequência não somou'); assert.strictEqual(seq.run.chain, 2);
  // a faixa dura 0,22 s por passagem e chega a 0,30 s com a Reserva de Buzinas completa
  const time = z => (z[1] - z[0]) / ((K.cannon.hi - K.cannon.lo) * Math.PI / 180 / K.cannon.sweep); assert(Math.abs(time(inn.z) - 0.22) < 0.002, time(inn.z)); const big = shot((a, z) => a > z[0] && a < z[1], { levels: { horns: 5 } }); assert(Math.abs(time(big.z) - 0.30) < 0.002, time(big.z));
});
test('canhão: na primeira corrida há um garantido na ladeira', () => {
  for (let s = 1; s <= 30; s++) { const ev = [], run = new CCR.Run(e => ev.push(e)); run.start({ seed: s * 37, first: true }); let n = 0; while (!ev.includes('cannon-in') && run.phase === 'LAUNCH' && n++ < 1800) { if (n % 12 === 0) run.tap(); run.step(DT); } assert(ev.includes('cannon-in'), 'semente ' + s * 37); assert(run.t < 15, 'demorou ' + run.t); }
});
test('trapézio: balança como um pêndulo por meio ciclo e arremessa para a frente e para cima', () => {
  for (const speed of [150, 700, 2400]) {
    const f = fly({ vx: speed }), { run, b, w } = f, it = CCR.circus.add.trapeze(w, 6000 + 110 + speed * 0.12, -2470); f.until(() => run.held); assert(run.held, 'não pegou a ' + speed); const p = CCR.circus.pivot(it), ang = []; let low = -1e9;
    f.until(() => { if (!run.held) return true; if (run.held.t > 0.15) { assert(Math.abs(Math.hypot(b.x - p.x, b.y - p.y) - CCR.circus.REACH) < 1, 'corda esticou'); ang.push(run.held.th); low = Math.max(low, b.y); } return false; });
    assert(ang[0] < 0 || speed > 2000, 'não começou atrás'); assert(ang[ang.length - 1] > 0.75, 'soltou cedo: ' + ang[ang.length - 1]); for (let i = 1; i < ang.length; i++) assert(ang[i] >= ang[i - 1], 'voltou no meio do caminho'); assert(low > p.y + CCR.circus.REACH * 0.97, 'não passou pelo ponto baixo');
    assert(b.vx > 600 && b.vy < -700, `arremesso ${b.vx | 0},${b.vy | 0}`); assert(f.has('trapeze-out'));
  }
  // energia: sem empurrão, a velocidade no ponto baixo é a que a queda dá
  const f = fly({ vx: 0 }), it = CCR.circus.add.trapeze(f.w, 6000 - 20, -2500); f.until(() => f.run.held); assert(it.a < 0); let top = 0; f.until(() => { if (!f.run.held) return true; if (f.run.held.t > 0.15) top = Math.max(top, f.b.speed); return false; });
  const R = CCR.circus.REACH, fall = Math.sqrt(2 * C.G * R * (1 - Math.cos(K.trapeze.start)) + Math.pow(0.5 * R, 2)); assert(Math.abs(top / fall - 1) < 0.08, `${top} x ${fall}`);
});
test('trapézio: riscar a tela solta antes e já impulsiona', () => {
  const f = fly({}), { run } = f; CCR.circus.add.trapeze(f.w, 6260, -2470); f.until(() => run.held); for (let i = 0; i < 14; i++) run.step(DT); const n = run.charges; run.boostCd = 0; assert(run.boost(1, -1)); assert(!run.held); assert.strictEqual(run.charges, n - 1); assert(f.has('trapeze-out') && f.has('boost'));
});
test('canhão e trapézio: o drone não arranca o piloto no meio, e a corrida não acaba ali', () => {
  for (const k of ['cannon', 'trapeze']) { const f = fly({ calls: 1 }), { run } = f; CCR.circus.add[k](f.w, 6260, -2480); run.callDrone(); f.until(() => run.held || run.phase !== 'FLYING'); if (!run.held) continue; f.until(() => { assert(!(run.held && run.drone.mode === 'lift')); return !run.held; }); assert(!run.over); }
});
test('aro de fogo: só o centro vale; acelera e dobra as estrelas por 5 s', () => {
  const f = fly({ vy: -200 }), { run, b, w } = f; CCR.circus.add.ring(w, 6200, -2520, 0); let before = 0; f.until(() => { if (!run.fireT) before = b.speed; return run.fireT > 0; }); assert(b.speed > before + 150, `${before} -> ${b.speed}`); assert.strictEqual(run.points, 2);
  const n = run.stars; w.star(b.x, b.y, false).air = true; run.step(DT); assert.strictEqual(run.stars, n + 2); const t = f.until(() => f.has('ring-end')); assert(Math.abs(t - 5) < 0.1, 'durou ' + t); assert.strictEqual(run.points, 1);
  const g = fly({}); CCR.circus.add.ring(g.w, 6200, -2500 - 85, 0); for (let i = 0; i < 60; i++) g.run.step(DT); assert(!g.has('ring'), 'passou por fora e valeu');
});
test('tenda: joga mais alto que a cama elástica, na pista e na ladeira', () => {
  const up = (kind, veh) => { const f = fly({ vehicle: veh }), { b, w } = f; b.place(6000, w.terrain.base(6000) - FOOT); b.vx = 700; f.run.veh = Object.assign({}, f.run.veh, { pogo: false }); const it = kind === 'tent' ? CCR.circus.add.tent(w, 6240) : w.tramp(6240); it.t = 9; let top = 0; for (let i = 0; i < 150; i++) { f.run.step(DT); top = Math.max(top, w.terrain.base(b.x) - b.y); } assert(f.has(kind === 'tent' ? 'tent' : 'tramp')); return top; };
  for (const v of CCR.VEHICLES) assert(up('tent', v.id) > up('tramp', v.id) * 1.5, v.id); assert(up('tent') > 1200, 'não chegou às nuvens');
  let n = 0; for (let s = 1; s < 120 && n < 6; s++) { const run = new CCR.Run(); let hit = 0; run.emit = e => { if (e === 'tent' || e === 'cannon-out') hit++; }; run.start({ seed: s }); if (!run.world.items.some(i => (i.k === 'tent' || i.k === 'cannon') && i.x < 0)) continue; let q = 0; while (run.phase === 'LAUNCH' && q++ < 4000) { if (q % 9 === 0) run.tap(); run.step(DT); } assert.strictEqual(run.phase, 'FLYING', 'ficou preso na ladeira, semente ' + s); if (hit) { n++; assert(run.launchV > 600, 'saída ' + run.launchV); } } assert(n >= 5, 'poucas tendas e canhões na ladeira: ' + n);
});

/* ================= constelações ================= */
test('constelações: todos os desenhos pedidos existem, sem estrela repetida nem solta', () => {
  const S = CCR.constellations; assert.deepStrictEqual(S.SHAPES, ['triangulo', 'losango', 'espiral', 'onda', 'estrela']); assert.deepStrictEqual(S.LETTERS, ['C', 'H', 'A', 'O', 'S']); for (const w of ['VIP', 'WOW', 'CHAOS', 'CIRCUS']) assert(S.WORDS.includes(w));
  for (const n of [...S.SHAPES, ...S.LETTERS, ...S.WORDS]) {
    const k = S.make(n, 100, -15000); assert(k.pts.length >= 7 && k.pts.length < 60, n + ' ' + k.pts.length); assert(k.w < 1400 && k.h < 560, `${n} não cabe: ${k.w | 0}x${k.h | 0}`); assert(Math.abs(k.x - 100) < 1);
    k.pts.forEach((p, i) => { assert(k.links.some(l => l[0] === i || l[1] === i), `${n}: estrela ${i} sem linha`); k.pts.forEach((q, j) => { if (j > i) assert(Math.hypot(p.x - q.x, p.y - q.y) > 26, `${n}: ${i} e ${j} coladas`); }); });
  }
});
test('constelações: aparecem no espaço, sem planeta por cima, e uma já na chegada', () => {
  let all = 0; const names = new Set(); for (let s = 1; s <= 40; s++) { const { run, w, b } = fly({ seed: s * 31, alt: 18700, vx: 240 }); run.enterSpace(); assert(w.consts.some(k => Math.abs(k.x - b.x) < 1300 && k.y > b.y && k.y - b.y < 1500), 'sem desenho na chegada, semente ' + s); for (const k of w.consts) { all++; names.add(k.name); for (const p of w.planets) for (const q of k.pts) assert(Math.hypot(p.x - q.x, p.y - q.y) > p.r + 30, `${k.name} dentro de um planeta`); assert.strictEqual(w.items.filter(i => i.con === k).length, k.pts.length); } } assert(all > 80 && names.size > 9, `${all} desenhos, ${names.size} tipos`);
});
test('constelação: cada estrela acende uma vez e completar paga o bônus', () => {
  const f = fly({ alt: 15000, vx: 0 }), { run, w, ev } = f; run.phase = 'SPACE_PINBALL'; w.field = true; w.cellAt = NaN; w.fillField = () => {}; const k = w.constel('triangulo', 6000, -15000, 0, 0), n = k.pts.length; run.charges = 0;
  w.items.filter(i => i.con).forEach((it, i) => { it.on = false; it.life = 0; run.pickStar(it); run.pickStar(it); assert.strictEqual(k.got, i + 1); assert.strictEqual(k.done, i === n - 1); });
  assert.strictEqual(ev.filter(e => e[0] === 'link').length, n); assert.strictEqual(ev.filter(e => e[0] === 'constel').length, 1); assert.strictEqual(run.stars, n * 2 + k.bonus); assert.strictEqual(run.drawn, 1); assert.strictEqual(run.charges, 1, 'metade do desenho devolve uma buzina');
  w.clearField(); assert.strictEqual(w.consts.length, 0); assert(!w.items.some(i => i.con)); assert(!w.pool.some(i => i.con));
});

/* ================= modo DEV ================= */
test('robô: joga até o fim, vai mais longe que o robô comum e não fica preso', () => {
  const far = smart => { let d = 0, jam = 0; for (let s = 1; s <= 24; s++) { const run = new CCR.Run(); run.start({ seed: s * 401 }); if (!smart) { d += play({ seed: s * 401 }, 0.6).sum.distance; continue; } const bot = new CCR.AutoPlayer(run, s, 1); let n = 0, still = 0; while (!run.over && n++ < 26000) { bot.step(DT); run.step(DT); still = run.body.speed < 40 && !run.held && run.charges > 0 ? still + DT : 0; if (still > 1.5) jam++; } assert(run.over, 'não terminou'); d += run.distance; } assert.strictEqual(jam, 0, 'ficou parado com buzina sobrando'); return d / 24; };
  const a = far(true), z = far(false); assert(a > z * 1.25, `robô ${a | 0} x comum ${z | 0}`);
});
test('robô: larga no verde do medidor', () => { let ok = 0, miss = 0; const run = new CCR.Run(e => { if (e === 'perfect') ok++; if (e === 'push') miss++; }); run.start({ seed: 8 }); const bot = new CCR.AutoPlayer(run, 8, 1); let n = 0; while (run.phase === 'LAUNCH' && n++ < 3000) { bot.step(DT); run.step(DT); } assert(ok >= 3 && miss <= 1, `${ok} no verde, ${miss} fora`); });
test('telemetria: registro pequeno, completo e válido', () => {
  const t = new T.Trial([CCR.tuning], [11, 22, 33], { gifts: true }); while (!t.done) t.work(50); const s = t.stats()[0]; assert.strictEqual(s.n, 3); assert(s.d > 300 && s.fun > 20 && s.fun <= 100 && s.pick > 0.1 && s.pick < 1, JSON.stringify(s));
  for (const r of t.res[0]) { assert(r.path.length > 60 && r.path.length <= 724 && r.path.every(Number.isInteger)); assert(r.loss.length >= 2); assert(r.peak.length >= 2); assert(JSON.stringify(r).length < 9000, 'registro grande'); }
  assert.strictEqual(t.sim.world.probe, null); const near = T.deadZones([1, 2, 3, 4].map(() => ({ loss: [130, 0, 900, 0] }))); assert.deepStrictEqual(near.map(z => [z.x0, z.n]), [[1200, 4], [9000, 4]]);
});
test('ajuste: valores estragados voltam ao padrão ou aos limites, e mudam o mundo de verdade', () => {
  for (const bad of [null, 5, 'x', { horn: 3 }, { cannon: { freq: NaN, dy: 'a' } }]) assert.deepStrictEqual(CCR.cleanTuning(bad), CCR.cleanTuning(null)); const w = CCR.cleanTuning({ ring: { freq: 99, dy: -9999 }, constel: { alt: 1 } }); assert.deepStrictEqual([w.ring.freq, w.ring.dy, w.constel.alt], [1.8, -220, 13400]);
  const cannons = f => { let n = 0; for (let s = 1; s < 30; s++) { const run = new CCR.Run(); run.start({ seed: s, tune: CCR.cleanTuning({ cannon: { freq: f } }) }); run.world.extendRoad(20000); n += run.world.items.filter(i => i.k === 'cannon').length; } return n; }; assert(cannons(1.8) > cannons(0.5) * 1.8);
});
test('ajuste: leva a peça para onde o voo passa e mexe pouco de cada vez', () => {
  const run = (off, got) => ({ seen: { ring: 10, star: 100 }, got: { ring: got, star: 50 }, off: { ring: off }, sp: 17000, d: 1, a: 1, pick: 0.5, fun: 50, dead: 0.2, t: 60, con: 0 }), base = CCR.cleanTuning(null), p = T.propose([run(80, 2), run(120, 2)], base); assert(p[0].ring.dy > base.ring.dy + 40 && p[0].ring.dy <= base.ring.dy + 90, 'altura ' + p[0].ring.dy); assert(Math.abs(p[0].ring.freq / base.ring.freq - 1) <= 0.36); assert.deepStrictEqual(CCR.cleanTuning(p[0]), p[0]);
  const a = [{ fun: 50 }, { fun: 60 }], b = [{ fun: 54 }, { fun: 66 }]; const v = T.versus(a, b); assert.deepStrictEqual([v.gain, v.wins, v.n], [5, 2, 2]);
});

/* ================= tráfego espacial e monociclo ================= */
test('espaço: satélite rebate e devolve buzina, sucata vira estrelas, meteoro empurra de lado', () => {
  const hit = (k, o) => { const f = fly(Object.assign({ alt: 15000, vx: 200 }, o)), { run, w, b } = f; run.phase = 'SPACE_PINBALL'; w.field = true; w.fillField = () => {}; run.charges = 1; const it = w.add(k, b.x + 20, b.y - 18); it.cell = 0; it.hx = it.x; it.hy = it.y; it.w = 1; it.ph = Math.PI; const before = { vx: b.vx, n: run.charges }; CCR.space.touch(run, it); assert(f.has(k), 'sem aviso: ' + k); assert(!it.on && it.free, k + ' continua no lugar'); assert(!CCR.space.touch(run, { k, x: b.x + 900, y: b.y, w: 1 }), 'acertou de longe'); return { f, run, b, before, it }; };
  const s = hit('sat'); assert.strictEqual(s.run.charges, 2); assert(s.b.vx < s.before.vx - 150, 'não rebateu');
  const j = hit('junk'); assert.strictEqual(j.b.vx, j.before.vx, 'sucata não freia'); assert(j.run.world.items.filter(i => i.k === 'star').length >= 3);
  const m = hit('meteor'); assert(m.b.vx > m.before.vx + 400 && m.b.w > 5); const x = m.it.x; for (let i = 0; i < 100; i++) m.run.step(DT); assert(!m.run.world.items.includes(m.it) && m.it.x > x, 'não sumiu');
});
test('espaço: o tráfego nasce fora dos planetas, some com o campo e não muda os planetas de lugar', () => {
  const n = { sat: 0, junk: 0, meteor: 0, comet: 0, hole: 0, party: 0 };
  for (let s = 1; s <= 30; s++) { const { run, w } = fly({ seed: s * 77, alt: 18700, vx: 240 }); run.enterSpace(); const mine = w.items.filter(i => CCR.space.KINDS[i.k]); for (const it of mine) { n[it.k]++; for (const p of w.planets) assert(Math.hypot(p.x - it.x, p.y - it.y) > p.r + 60, `${it.k} dentro de ${p.type}`); }
    const at = () => w.planets.map(p => `${p.x | 0},${p.y | 0}`).sort().join(); const with_ = at(), fill = CCR.space.fill; CCR.space.fill = () => {}; const g = fly({ seed: s * 77, alt: 18700, vx: 240 }); g.run.enterSpace(); CCR.space.fill = fill; assert.strictEqual(g.w.planets.map(p => `${p.x | 0},${p.y | 0}`).sort().join(), with_);
    w.clearField(); assert(!w.items.some(i => CCR.space.KINDS[i.k]), 'sobrou tráfego'); }
  assert(n.sat > 20 && n.junk > 30 && n.meteor > 15 && n.comet > 7 && n.hole > 5 && n.party > 5, JSON.stringify(n));
});
test('monociclo: quica e salta mais que o skate, e é o quarto da garagem em preço', () => {
  const v = CCR.vehicle('monociclo'), s = CCR.vehicle('skate'); assert(v.price === 250 && v.bounce > s.bounce * 1.15 && v.rampPop > s.rampPop && !v.smash);
  let ended = 0; for (let k = 1; k <= 30; k++) { const r = play({ seed: k * 19, vehicle: 'monociclo' }, 0.6); if (r.run.over) ended++; assert.strictEqual(r.run.sank, 0); } assert.strictEqual(ended, 30);
});

test('roda-gigante: a cabine leva até o topo e arremessa para cima e para a frente', () => {
  const f = fly({ alt: 0 }), { run, b, w } = f; b.place(6000, w.terrain.base(6000) - FOOT); b.vx = 600; b.touchT = 0; const it = CCR.circus.add.ferris(w, 6400), hub = CCR.circus.hub(it);
  f.until(() => run.held, 900); assert(run.held && run.held.k === 'ferris', 'não embarcou'); let top = 1e9; f.until(() => { if (run.held) top = Math.min(top, b.y); return !run.held; }, 900);
  assert(f.has('ferris-out')); assert(top < hub.y - CCR.CIRCUS.ferris.r + 40, 'não chegou ao topo'); assert(b.vy < -900 && b.vx >= CCR.CIRCUS.ferris.min - 5, `saída ${b.vx} ${b.vy} wear ${run.wear}`); assert.strictEqual(it.v, 0, 'uma volta por roda');
});
test('globo da morte: encostou, dá duas voltas por dentro e sai na diagonal, rápido ou devagar', () => {
  const go = vx => { const f = fly({ alt: 0 }), { run, b, w } = f; b.place(6000, w.terrain.base(6000) - FOOT); b.vx = vx; b.touchT = 0; const it = CCR.circus.add.globe(w, 6200); return Object.assign(f, { it }); };
  const slow = go(300); slow.until(() => slow.run.held, 900); assert(slow.has('globe-in'), 'devagar, não pegou');
  const hot = go(300); hot.run.wear = 1; hot.until(() => hot.run.held, 900); assert(hot.has('globe-in'), 'com rodinhas quentes, não pegou');
  const top = go(0); top.b.place(6200, top.it.y - 2 * CCR.CIRCUS.globe.r - 4); top.b.vx = 0; top.run.step(DT); top.run.step(DT); assert(top.has('globe-in'), 'vindo de cima, não pegou');
  const f = go(800), { run, b, it } = f, c = CCR.circus.orb(it); f.until(() => run.held, 900); assert(f.has('globe-in')); let turned = 0, last = null;
  f.until(() => { if (run.held) { const a = Math.atan2(b.y - c.y, b.x - c.x); if (last !== null && run.held.t > 0.12) turned += CCR.math.wrap(a - last); last = a; assert(Math.hypot(b.x - c.x, b.y - c.y) < CCR.CIRCUS.globe.r || run.held.t < 0.12, 'saiu da grade'); } return !run.held; }, 900);
  assert(f.has('globe-out')); assert(Math.abs(turned) > Math.PI * 3.4, 'voltas ' + turned / 6.28); assert(b.vx > 700 && b.vy < -700 && Math.abs(b.vx + b.vy) < 80, `saída ${b.vx} ${b.vy}`);
});
test('pista: o mundo também monta roda-gigante e globo da morte', () => { const seen = new Set(); for (let s = 1; s < 6; s++) { const w = new CCR.World(); w.reset(s, false); for (let x = 0; x < 60000; x += 2000) { w.extendRoad(x); for (const i of w.items) seen.add(i.k); } } assert(seen.has('ferris') && seen.has('globe')); });
test('espaço: cometa leva para cima, estrela-surpresa chove estrelas, buraco puxa, gira e cospe para o alto', () => {
  const put = (k, dx, dy) => { const f = fly({ alt: 15000, vx: 0 }), { run, w, b } = f; run.phase = 'SPACE_PINBALL'; w.field = true; w.fillField = () => {}; w.planets.length = 0; for (let i = w.items.length - 1; i >= 0; i--) w.drop(i); const it = w.add(k, b.x + dx, b.y - 18 + dy); it.cell = 0; w.cells.set(0, true); it.hx = it.x; it.hy = it.y; it.w = 1; f.it = it; return f; };
  const c = put('comet', 20, 0); CCR.space.touch(c.run, c.it, DT); assert(c.has('comet') && c.b.vy < -800 && !c.it.on); const t = put('comet', 20, 0); t.run.combo = 30; CCR.space.touch(t.run, t.it, DT); assert(t.b.vy > c.b.vy * 0.5, 'combo longo tem de enfraquecer');
  const p = put('party', 20, 0); CCR.space.touch(p.run, p.it, DT); assert(p.has('party') && p.w.items.filter(i => i.k === 'star').length >= 15);
  const h = put('hole', 250, 0); h.b.vy = -200; let n = 0; while (!h.run.held && n++ < 300) h.run.step(DT); assert(h.run.held && h.run.held.k === 'hole', 'não puxou'); n = 0; while (h.run.held && n++ < 300) h.run.step(DT); assert(n * DT < 1.1 && h.has('hole-out') && h.b.vy < -500, `${n} ${h.b.vy}`);
});
test('Galáxia: não recebe cometa, buraco nem estrela-surpresa', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '../www/js/galaxy.js'), 'utf8'); assert(!/comet|hole|party/.test(src));
  const f = fly({ alt: 18700, vx: 240 }); f.run.enterSpace(); f.w.clearField(); assert(!f.w.items.some(i => /comet|hole|party/.test(i.k)));
});
