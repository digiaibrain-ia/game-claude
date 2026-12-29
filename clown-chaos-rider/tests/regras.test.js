'use strict';
/* regras.test.js — física e regras do jogo, sem navegador. */
const assert = require('assert');
const { CCR, play } = require('./robo');
const C = CCR.CFG, { Terrain, FOOT, gravityAt } = CCR.physics;
const LV = n => ({ wheels: n, horns: n, bounce: n, aero: n, drone: n }), only = (u, n) => Object.assign(LV(0), { [u]: n });
const DT = 1 / 60;

/* Corrida já no ar, com a pista vazia: cada teste põe só o que quer medir. */
function fly(o) {
  o = Object.assign({ seed: 5, x: 6000, alt: 1500, vx: 400, vy: 0 }, o);
  const ev = [], run = new CCR.Run((e, ...a) => ev.push([e, ...a])); run.start(o);
  run.phase = 'FLYING'; run.started = true; run.drone.wait = 1e9; run.world.airWait = 1e9;
  const w = run.world; while (w.items.length) w.drop(w.items.length - 1); w.cursor = 1e9; w.terrain.ramps.length = 0;
  run.body.place(o.x, -o.alt); run.body.vx = o.vx; run.body.vy = o.vy; ev.length = 0;
  return { run, ev, w, b: run.body, has: n => ev.some(e => e[0] === n) };
}
/* Corrida rolando no chão em direção a uma peça colocada 260 px à frente. */
function meet(piece, o) {
  o = Object.assign({ speed: 700, x: 6000 }, o); const f = fly(o), { run, b, w } = f, T = w.terrain;
  b.place(o.x, T.base(o.x) - FOOT); b.a = T.angle(o.x); b.vx = o.speed * Math.cos(b.a); b.vy = o.speed * Math.sin(b.a); f.piece = piece(w, o.x + 260); for (const i of w.items) i.t = 9;      // a peça já estava lá, pronta para agir
  let before = o.speed, top = b.y, fast = 0, slow = 1e9; for (let i = 0; i < 80; i++) { if (b.x < o.x + 170) before = b.speed; run.step(DT); top = Math.min(top, b.y - T.base(b.x)); if (b.x > o.x + 260) { fast = Math.max(fast, b.speed); slow = Math.min(slow, b.speed); } }
  return Object.assign(f, { before, fast, slow, height: -top });
}
const launch = (o, act) => { const run = new CCR.Run(); run.start(Object.assign({ seed: 3 }, o)); let n = 0; while (run.phase === 'LAUNCH' && n++ < 4000) { act(run, n); run.step(DT); } return run; };

/* ================= terreno ================= */
test('terreno: chão contínuo e suave por 40 km de corridas diferentes', () => {
  for (let s = 1; s <= 8; s++) {
    const T = new Terrain(); T.reset(s * 101); let y = T.base(-4600), k = T.baseSlope(-4600);
    for (let x = -4599; x < 45000; x += 1) {
      const y2 = T.base(x), k2 = T.baseSlope(x); assert(Number.isFinite(y2)); if (x === 0 || x === 1) { y = y2; k = k2; continue; }     // a ponta da mega-rampa é um degrau de propósito
      assert(Math.abs(y2 - y) < 1.2, `degrau de ${y2 - y} px em x=${x}, semente ${s}`); assert(Math.abs(k2 - k) < 0.03, `quina em x=${x}`); y = y2; k = k2;
    }
  }
});
test('mundo: a mesma semente repete a corrida; outra semente muda a pista', () => {
  const a = play({ seed: 77 }, 0.6).sum, b = play({ seed: 77 }, 0.6).sum, map = s => { const w = new CCR.World(); w.reset(s, false); return w.items.map(i => i.k + Math.round(i.x)).join(); };
  assert.deepStrictEqual(a, b); assert.notStrictEqual(map(1), map(2)); assert.strictEqual(map(9), map(9));
});
test('pista: todas as peças pedidas aparecem', () => {
  const seen = new Set(); for (let s = 1; s < 14; s++) { const w = new CCR.World(); w.reset(s * 7, false); w.extendRoad(20000); for (const i of w.items) seen.add(i.k); }
  for (const k of ['ramp', 'hydrant', 'tramp', 'barrel', 'cone', 'barricade', 'mud', 'star', 'horn']) assert(seen.has(k), 'faltou ' + k);
});

/* ================= ladeira ================= */
test('ladeira: um único toque já basta para decolar', () => {
  const r = launch({}, (run, n) => { if (n === 1) run.tap(); }); assert.strictEqual(r.phase, 'FLYING'); assert(r.launchV > 600, 'saída ' + r.launchV); assert(r.t < 14, 'demorou ' + r.t);
});
test('ladeira: tocar mais, ou soltar no verde, sai mais rápido que não fazer nada', () => {
  const lazy = launch({}, (r, n) => { if (n === 1) r.tap(); }).launchV, taps = launch({}, (r, n) => { if (n % 9 === 0) r.tap(); }).launchV;
  const green = launch({}, r => { if (!r.holding) r.holdStart(); else if (r.meter > C.METER_LO + 0.02 && r.meter < C.METER_HI) r.holdEnd(); }).launchV;
  assert(taps > lazy + 40, `toques ${taps} x parado ${lazy}`); assert(green > lazy + 40, `verde ${green} x parado ${lazy}`);
});
test('ladeira: medidor premia a faixa verde e só ela', () => {
  const pushAt = m => { const f = new CCR.Run(); f.start({ seed: 3 }); f.holdStart(); f.meter = m; const v = f.body.vx, r = f.holdEnd(); return { r, dv: f.body.vx - v }; };
  const mid = (C.METER_LO + C.METER_HI) / 2, ok = pushAt(mid); assert.strictEqual(ok.r, 2);
  for (const m of [0.1, 0.5, C.METER_LO - 0.02, C.METER_HI + 0.01, 1]) { const x = pushAt(m); assert.strictEqual(x.r, 1); assert(ok.dv > x.dv * 1.5, `verde ${ok.dv} x ${x.dv} em ${m}`); }
});
test('ladeira: riscar para a frente empurra conforme a velocidade do dedo; para cima, pula', () => {
  const go = v => { const r = new CCR.Run(); r.start({ seed: 3 }); r.swipeHill(100, 4, v); return r.body.vx; }; assert(go(1900) > go(700) + 40); assert(go(300) > 60);
  const r = new CCR.Run(); r.start({ seed: 3 }); r.tap(); r.step(DT); const y = r.body.y; r.swipeHill(10, -90, 900); for (let i = 0; i < 12; i++) r.step(DT); assert(r.body.y < y - 25 && r.body.touchT > 0.05, 'não saiu do chão');
});

/* ================= Turbo Buzina ================= */
test('impulso: aponta exatamente para o risco, em qualquer ângulo e velocidade', () => {
  for (const [vx, vy] of [[0, 0], [900, 300], [-400, -700], [200, 1400]]) for (let d = 0; d < 360; d += 7) {
    const { run, b } = fly({ vx, vy }), a = d * Math.PI / 180; run.boost(Math.cos(a) * 83, Math.sin(a) * 83); const dx = b.vx - vx, dy = b.vy - vy, len = Math.hypot(dx, dy);
    assert(len >= C.BOOST - 1e-6, 'fraco: ' + len); assert(Math.abs(dx / len - Math.cos(a)) < 1e-9 && Math.abs(dy / len - Math.sin(a)) < 1e-9, `ângulo errado em ${d}°`);
  }
});
test('impulso: gasta 1 carga por risco e para quando acaba', () => {
  const { run, ev } = fly({ alt: 9000 }), n = run.charges; assert.strictEqual(n, 5);
  for (let i = 0; i < 6; i++) { run.boost(1, -1); for (let k = 0; k < 20; k++) run.step(DT); }
  assert.strictEqual(run.charges, 0); assert.strictEqual(ev.filter(e => e[0] === 'boost').length, 5); assert(ev.some(e => e[0] === 'empty'));
});
test('cargas: a reserva vai de 5 a 10', () => { for (let l = 0; l <= 5; l++) assert.strictEqual(fly({ levels: only('horns', l) }).run.maxCharges, 5 + l); assert.strictEqual(CCR.MAX_CHARGES, 10); });
test('recargas: buzina devolve 1, spray devolve 2, e tanque cheio vira estrela', () => {
  const take = (big, have) => { const f = fly({ vx: 0, vy: 0 }); f.run.charges = have; f.w.refill(f.b.x + 20, f.b.y, big).air = true; f.run.step(DT); return f.run; };
  assert.strictEqual(take(false, 0).charges, 1); assert.strictEqual(take(true, 0).charges, 2); assert.strictEqual(take(true, 2).charges, 4); const full = take(false, 5); assert.strictEqual(full.charges, 5); assert(full.stars >= 3);
});

/* ================= pista ================= */
test('barril: mega-impulso para cima e para a frente', () => { const r = meet((w, x) => w.barrel(x)); assert(r.has('barrel')); assert(r.fast > r.before + 350, `${r.before} -> ${r.fast}`); assert(r.height > 300); assert(!r.piece.on); });
test('cama elástica e hidrante: jogam para o alto', () => {
  const t = meet((w, x) => w.tramp(x)); assert(t.has('tramp')); assert(t.height > 330, 'cama ' + t.height);
  const h = meet((w, x) => w.hydrant(x), { speed: 420 }); assert(h.has('hydrant') && h.has('hydrant-out')); assert(h.height > 200, 'hidrante ' + h.height);
});
test('rampa e cama elástica: funcionam em qualquer subida ou descida da pista', () => {
  for (const speed of [500, 700, 1000, 1400]) for (let x = 3000; x < 24000; x += 1310) {
    const r = meet((w, k) => w.ramp(k - 150, 190, 84), { x, speed }); assert(r.has('ramp'), `rampa falhou a ${speed} px/s em x=${x}`);
    if (speed > 1000) continue;                              // mais rápido que isso, ele salta por cima da cama nas lombadas
    const t = meet((w, k) => w.tramp(k), { x, speed }); assert(t.has('tramp'), `cama falhou a ${speed} px/s em x=${x}`);
  }
});
test('rampa de madeira: decola na ponta', () => { const r = meet((w, x) => w.ramp(x, 190, 84), { speed: 900 }); assert(r.has('ramp')); assert(r.height > 150, 'altura ' + r.height); });
test('cone, barricada e lama: seguram, cada um na sua medida', () => {
  const c = meet((w, x) => w.cone(x)), b = meet((w, x) => w.barricade(x)), m = meet((w, x) => w.mud(x, 200)), n = meet(() => null), left = r => r.slow / r.before;
  assert(c.has('cone') && b.has('barricade') && m.has('mud')); assert(left(c) < left(n) - 0.05, `cone ${left(c)} x livre ${left(n)}`); assert(left(b) < left(c) - 0.1, `barricada ${left(b)}`); assert(left(m) < left(n) - 0.2, `lama ${left(m)}`);
});

/* ================= veículos e upgrades ================= */
test('BMX: atravessa cone e barricada sem perder velocidade e voa mais na cama elástica', () => {
  for (const p of [(w, x) => w.cone(x), (w, x) => w.barricade(x)]) { const r = meet(p, { vehicle: 'bmx' }), n = meet(() => null, { vehicle: 'bmx' }); assert(r.has('smash')); assert(r.slow > n.slow - 2, `perdeu velocidade: ${r.slow} x ${n.slow}`); }
  assert(meet((w, x) => w.tramp(x), { vehicle: 'bmx' }).height > meet((w, x) => w.tramp(x)).height * 1.3);
});
test('patins: arrancam mais, impulso mais forte e quicam menos', () => {
  const v = id => { const r = new CCR.Run(); r.start({ seed: 3, vehicle: id }); r.tap(); return r.body.vx; }, k = id => { const { run, b } = fly({ vehicle: id, vx: 0 }); run.boost(1, 0); return b.vx; }; assert(v('patins') > v('skate') * 1.3); assert(k('patins') > k('skate') * 1.15);
  assert(fly({ vehicle: 'patins' }).run.rest < fly({}).run.rest * 0.75);
});
test('skate: é o que gira mais rápido no ar', () => { const w = id => { const { run, b } = fly({ vehicle: id }); run.boost(1, -1); return Math.abs(b.w); }; for (const id of ['patins', 'bmx', 'snowboard']) assert(w('skate') > w(id) * 1.2, id); });
test('snowboard: plana mais longe e sobe mais que os outros, até a estratosfera', () => {
  const glide = id => { const { run, b } = fly({ vehicle: id, alt: 3000, vx: 900 }); let n = 0; while (b.touchT > 0.02 && n++ < 1500) run.step(DT); return b.x - 6000; }; for (const id of ['skate', 'patins', 'bmx']) assert(glide('snowboard') > glide(id) * 1.3, `planeio ${glide('snowboard') | 0} x ${id} ${glide(id) | 0}`);
  const up = id => { let best = 0; for (let s = 1; s <= 6; s++) { const r = launch({ seed: s * 31, vehicle: id, levels: LV(5) }, (x, n) => { if (n % 9 === 0) x.tap(); }); let n = 0; while (n++ < 1500 && r.phase === 'FLYING') { r.drone.wait = 1e9; if (r.body.vy > -900) r.boost(0.05, -1); r.step(DT); if (r.body.vy > 0 && !r.charges) break; } best = Math.max(best, r.maxAlt); } return best; };
  const strato = C.STRATO / C.PX_M; const top = up('snowboard'); assert(top > strato, 'snowboard ' + top); for (const id of ['skate', 'patins', 'monociclo', 'bmx']) assert(up(id) < top, id + ' ' + up(id));
});
test('upgrades: cada linha melhora o que promete, nível a nível', () => {
  const exit = l => launch({ levels: only('wheels', l) }, (r, n) => { if (n % 9 === 0) r.tap(); }).launchV; assert(exit(5) > exit(2) && exit(2) > exit(0) + 50);
  const reach = l => { const { run, b } = fly({ levels: only('aero', l), alt: 2500, vx: 1500 }); while (b.touchT > 0.02) run.step(DT); return b.x; }; assert(reach(5) > reach(2) && reach(2) > reach(0));
  const bounce = l => { const { run, b } = fly({ levels: only('bounce', l), alt: 900, vx: 300 }); while (b.touchT > 0.02) run.step(DT); let top = 0; for (let i = 0; i < 90; i++) { run.step(DT); top = Math.max(top, run.terrain.height(b.x) - b.y); } return top; }; assert(bounce(5) > bounce(0) * 1.5, `${bounce(0)} -> ${bounce(5)}`);
  for (let l = 1; l <= 5; l++) { assert(CCR.droneEvery(l) < CCR.droneEvery(l - 1)); assert(CCR.droneTop(l) > CCR.droneTop(l - 1)); }
  const kick = l => { const { run, b, w } = fly({ levels: only('bounce', l), alt: 16000, vx: 0, vy: 600 }); run.phase = 'SPACE_PINBALL'; w.field = true; w.cellAt = Math.floor(b.x / 760) * 4096 + Math.floor(-b.y / 700); w.planets.push({ type: 'lua', x: b.x, y: b.y + 180, r: 110, key: 0, hits: 0, born: 1, squash: 0, sv: 0, nx: 0, ny: 0, mood: 0, glow: 0 }); let v = 0; for (let i = 0; i < 20; i++) { run.step(DT); v = Math.min(v, b.vy); } return -v; }; assert(kick(5) > kick(0) * 1.05);
});
test('garagem: preços do pedido, com o pula-pula em sexto', () => assert.deepStrictEqual(CCR.VEHICLES.map(v => [v.id, v.price]), [['skate', 0], ['patins', 150], ['monociclo', 250], ['bmx', 400], ['snowboard', 900], ['pogo', 600]]));

/* ================= Super Drone ================= */
test('drone: cruza o céu sozinho, com frequência que cresce com o sinalizador', () => {
  const first = l => { let sum = 0; for (let s = 1; s <= 12; s++) { const r = new CCR.Run(); r.start({ seed: s * 13, levels: only('drone', l) }); sum += r.drone.wait; } return sum / 12; }; assert(first(5) < first(0) * 0.5, `${first(0)} -> ${first(5)}`);
  const { run, ev, b } = fly({ alt: 1500 }); run.drone.wait = 0.05; for (let i = 0; i < 30; i++) run.step(DT); assert(ev.some(e => e[0] === 'drone-spawn')); assert.strictEqual(run.drone.mode, 'cross'); assert(run.drone.x > b.x, 'aparece à frente');
});
test('drone: riscar na direção dele faz ele vir buscar; riscar para longe, não', () => {
  const go = away => { let got = 0; for (let s = 1; s <= 10; s++) { const { run, b } = fly({ seed: s, alt: 1400, vx: 500 }); run.drone.wait = 0; run.step(DT); for (let i = 0; i < 20; i++) run.step(DT); const d = run.drone, k = away ? -1 : 1; run.boost((d.x - b.x) * k, (d.y + CCR.Run.HANG - b.y) * k); for (let i = 0; i < 300 && !run.lifts; i++) run.step(DT); got += run.lifts; } return got; };
  assert.strictEqual(go(false), 10); assert(go(true) <= 3, 'veio mesmo riscando para longe: ' + go(true));
});
test('drone: carona sobe até o espaço, solta o piloto e troca as fases na ordem', () => {
  const { run, ev, b } = fly({ alt: 900, calls: 1 }); assert(run.callDrone()); assert.strictEqual(run.calls, 0); assert(!run.callDrone(), 'um só por vez');
  let top = 0, n = 0; while (!ev.some(e => e[0] === 'boom') && n++ < 1200) { run.step(DT); top = Math.max(top, run.altitude); } assert(n < 1200, 'não chegou'); assert(top > 1700, 'topo ' + top); assert(b.speed < 900);
  assert.deepStrictEqual(ev.filter(e => e[0] === 'phase').map(e => e[1]), ['DRONE_ASCENT', 'SPACE_PINBALL']); assert(run.world.field && run.world.planets.length > 3);
});
test('drone: arrastar para os lados pilota a subida', () => { const x = s => { const { run, b } = fly({ alt: 900, calls: 1 }); run.callDrone(); let n = 0; while (run.phase !== 'DRONE_ASCENT' && n++ < 400) run.step(DT); const x0 = b.x; run.steer(s); for (let i = 0; i < 90; i++) run.step(DT); return b.x - x0; }; assert(x(1) > 120 && x(-1) < -120, `${x(1)} ${x(-1)}`); });

/* ================= espaço ================= */
test('gravidade: cheia no chão, menos da metade no espaço, sem salto no caminho', () => { assert.strictEqual(gravityAt(0), 1); assert(gravityAt(15000) < 0.5); for (let a = 0, g = 1; a < 16000; a += 50) { const q = gravityAt(a); assert(q <= g + 1e-9 && g - q < 0.02); g = q; } });
test('pinball: cada planeta rebate, solta estrelas e soma no combo 2x, 3x e 5x', () => {
  assert.deepStrictEqual([1, 2, 3, 4, 6, 7, 20].map(CCR.comboMult), [1, 2, 2, 3, 3, 5, 5]);
  for (const type of Object.keys(CCR.PLANETS)) {
    const { run, b, w, ev } = fly({ alt: 16000, vx: 0, vy: 600 }); run.phase = 'SPACE_PINBALL'; w.field = true; w.cellAt = Math.floor(b.x / 760) * 4096 + Math.floor(-b.y / 700);
    w.planets.push({ type, x: b.x, y: b.y + 240, r: 120, key: 0, hits: 0, born: 1, squash: 0, sv: 0, nx: 0, ny: 0, mood: 0, glow: 0 }); for (let i = 0; i < 40 && !run.combo; i++) run.step(DT);
    assert.strictEqual(run.combo, 1, type); assert(b.vy < -500, `${type} rebateu fraco: ${b.vy}`); assert(ev.some(e => e[0] === 'planet')); assert(w.items.some(i => i.k === 'star' && i.gold));
  }
});
test('reentrada: devolve o embalo, premia o combo e zera o multiplicador', () => {
  const back = n => { const { run, b } = fly({ alt: 11190, vx: 50, vy: 300 }); run.phase = 'SPACE_PINBALL'; run.keepV = 800; run.visit = n; run.combo = n; run.mult = 5; run.charges = 0; run.step(DT); return { v: b.vx, c: run.charges, m: run.mult, p: run.phase }; };
  const a = back(0), z = back(14); assert.strictEqual(a.p, 'FLYING'); assert.strictEqual(a.m, 1); assert(a.v >= 700); assert(z.v > a.v + 150); assert(z.c > a.c && a.c >= 1);
});

/* ================= quadros e memória ================= */
test('taxa de quadros: 30, 60 e 120 quadros por segundo dão o mesmo voo', () => {
  const far = dt => { const { run, b } = fly({ alt: 2500, vx: 1100, vy: -300 }); let t = 0; while (b.touchT > 0.02) { run.step(dt); t += dt; } return b.x; }, a = far(1 / 60); for (const f of [30, 120, 144]) assert(Math.abs(far(1 / f) - a) < 60, `${f} qps: ${far(1 / f)} x ${a}`);
});
test('túnel: a 3200 px/s contra o chão ou um planeta, não atravessa nem com quadro lento', () => {
  for (const dt of [1 / 60, 1 / 20]) { const { run, b } = fly({ alt: 900, vx: 2260, vy: 2260 }); for (let i = 0; i < 40; i++) { run.step(dt); assert(b.y <= run.terrain.height(b.x) - 9, 'afundou'); } assert.strictEqual(run.sank, 0); }
});
test('memória: objetos vivos não crescem com a distância', () => {
  let peak = 0, pool = 0, ramps = 0, far = 0; const r = play({ seed: 4, levels: LV(5), vehicle: 'snowboard', calls: 3 }, 1, DT, run => { peak = Math.max(peak, run.world.items.length); pool = Math.max(pool, run.world.pool.length); ramps = Math.max(ramps, run.terrain.ramps.length); far = Math.max(far, run.world.planets.length); });
  assert(r.sum.distance > 3000, 'corrida curta demais: ' + r.sum.distance); assert(peak < 420 && pool <= 400 && ramps < 12 && far < 60, JSON.stringify({ peak, pool, ramps, far }));
});

test('risco: quanto mais longo, mais forte, e o empurrão continua um instante', () => {
  const go = k => { const { run, b } = fly({ vx: 0, alt: 3000 }); run.boost(1, 0, k); const hit = b.vx; for (let i = 0; i < 12; i++) run.step(DT); return [hit, b.vx]; };
  const [fraco, normal, forte] = [0.7, 1, 1.5].map(go);
  assert(fraco[0] < normal[0] && normal[0] < forte[0] && forte[0] > fraco[0] * 1.9, `${fraco[0]} ${normal[0]} ${forte[0]}`);
  assert(forte[1] > forte[0] + 80, 'não continuou empurrando: ' + forte);
});

test('pula-pula: quica sozinho enquanto anda, para quando o embalo acaba e rende menos distância que a bicicleta', () => {
  const go = vehicle => { let d = 0, boings = 0; for (let k = 1; k <= 40; k++) { const r = play({ seed: k * 97, vehicle, levels: LV(0) }, 0.6); assert(r.ended, 'não terminou ' + k); d += r.sum.distance; boings += r.ev.boing || 0; } return { d: d / 40, boings: boings / 40 }; };
  const pogo = go('pogo'), bmx = go('bmx'); assert(pogo.boings >= 3, 'quicou ' + pogo.boings); assert.strictEqual(bmx.boings, 0); assert(pogo.d < bmx.d, `pula-pula ${pogo.d | 0} m x bmx ${bmx.d | 0} m`);
});

test('hidrante: boia 0,6 s no topo do jato, sobe-desce-sobe, e sai com metade da força do canhão', () => {
  const { run, b, w, ev } = fly({ vx: 500, alt: 0 }); b.place(6000, w.terrain.base(6000) - 30); b.vx = 500; b.touchT = 0; const it = w.hydrant(6030), ys = [], t0 = [];
  for (let i = 0; i < 90 && !ev.some(e => e[0] === 'hydrant-out'); i++) { run.step(DT); if (run.held) { ys.push(b.y); t0.push(run.held && run.held.t); assert(Math.abs(it.va - (w.terrain.base(it.x) - b.y - 30)) < 1, 'jato passou dos pés'); } }
  const held = ys.length * DT; assert(held > 0.5 && held < 0.66, 'segurou ' + held); let turns = 0; for (let i = 11; i < ys.length - 1; i++) if ((ys[i] - ys[i - 1]) * (ys[i + 1] - ys[i]) < 0) turns++;
  assert(turns >= 2, 'não balançou: ' + turns); assert(Math.abs(-b.vy - 0.5 * CCR.CIRCUS.cannon.speed) < 60, 'força ' + -b.vy); assert(b.vx >= 400);
});

test('atropelar: só em velocidade; a peça voa, dá pontos em sequência e devolve fôlego', () => {
  for (const k of ['cow', 'popcorn', 'fence', 'crates']) {
    const slow = meet((w, x) => w[k](x), { speed: 250 }); assert(!slow.has(k) && slow.piece.on, k + ' caiu devagar');
    const f = meet((w, x) => w[k](x), { speed: 800 }); assert(f.has(k), k); assert(!f.piece.on && f.piece.free); assert(f.run.stars >= 3 && f.run.wrecks === 1 && f.run.fast !== 0);
  }
  const { run } = fly({ alt: 0 }); run.fuel = 1; for (let i = 0; i < 3; i++) run.crash(run.world.cow(run.body.x)); assert.strictEqual(run.stars, 3 + 6 + 9); assert.strictEqual(run.fuel, Math.min(C.FUEL, 1 + 3 * C.FUEL_BACK));
});
test('pista: o mundo gera bichos e barracas para atropelar', () => { const w = new CCR.World(); const seen = new Set(); w.reset(7, false); for (let x = 0; x < 60000; x += 2000) { w.extendRoad(x); for (const i of w.items) seen.add(i.k); } for (const k of ['cow', 'popcorn', 'fence', 'crates']) assert(seen.has(k), 'faltou ' + k); });

test('evolução: a força vai de 0 a 5 sem cair, o patamar rende o triplo e o caminho inteiro tem custo', () => {
  let last = -1, stars = 0; for (let l = 0; l <= 30; l++) { const p = CCR.power(l); assert(p > last); last = p; const n = CCR.need('wheels', l); if (n) stars += n.stars; else assert.strictEqual(l, 30); }
  assert.strictEqual(CCR.power(30), 5); assert(Math.abs((CCR.power(10) - CCR.power(9)) - 3 * (CCR.power(9) - CCR.power(8))) < 1e-9); assert(stars > 1000 && stars < 2600, 'estrelas ' + stars);
  for (let old = 0; old <= 5; old++) assert(CCR.power(CCR.migrateLevel(old)) >= old - 1e-9);
});
