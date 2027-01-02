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
  run.phase = 'FLYING'; run.started = true; run.drone.wait = 1e9; run.wind = null; run.heist = null; run.tw = null; run.police = null; run.sky = null; run.terrain.gaps.length = 0;   // o vento tem teste próprio run.world.airWait = 1e9;
  const w = run.world; w.terrain.long = 0; while (w.items.length) w.drop(w.items.length - 1);   // peças medidas no terreno de sempre; as ladeiras têm teste próprio
   w.cursor = w.waveX = w.sosWait = w.ticketWait = 1e9; w.terrain.ramps.length = 0;
  run.body.place(o.x, -o.alt); run.body.vx = o.vx; run.body.vy = o.vy; ev.length = 0;
  return { run, ev, w, b: run.body, has: n => ev.some(e => e[0] === n) };
}
/* Corrida rolando no chão em direção a uma peça colocada 260 px à frente. */
function meet(piece, o) {
  o = Object.assign({ speed: 700, x: 6000, n: 80 }, o); const f = fly(o), { run, b, w } = f, T = w.terrain;
  b.place(o.x, T.base(o.x) - FOOT); b.a = T.angle(o.x); b.vx = o.speed * Math.cos(b.a); b.vy = o.speed * Math.sin(b.a); f.piece = piece(w, o.x + 260); for (const i of w.items) i.t = 9;      // a peça já estava lá, pronta para agir
  let before = o.speed, top = b.y, fast = 0, slow = 1e9; for (let i = 0; i < o.n; i++) { if (b.x < o.x + 170) before = b.speed; run.step(DT); top = Math.min(top, b.y - T.base(b.x)); if (b.x > o.x + 260) { fast = Math.max(fast, b.speed); slow = Math.min(slow, b.speed); } }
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
  const pass = (C.METER_HI - C.METER_LO) * C.METER_T / 2; assert(Math.abs(pass - 0.22) < 0.01, 'a faixa dura ' + pass);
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
  const h = meet((w, x) => w.hydrant(x), { speed: 420, n: 190 }); assert(h.has('hydrant') && h.has('hydrant-out')); assert(h.height > 200, 'hidrante ' + h.height);
});
test('rampa e cama elástica: funcionam em qualquer subida ou descida da pista', () => {
  for (const speed of [500, 700, 1000, 1400]) for (let x = 3000; x < 24000; x += 1310) {
    if (speed < 700 && fly({}).w.terrain.baseSlope(x) < -0.4) continue;      // devagar não se vence uma subida tão íngreme
    const r = meet((w, k) => w.ramp(k - 150, 190, 84), { x, speed }); assert(r.has('ramp'), `rampa falhou a ${speed} px/s em x=${x}`);
    if (speed >= 1000) continue;                             // mais rápido que isso, ele salta por cima da cama nas lombadas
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
  const up = id => { let best = 0; for (let s = 1; s <= 6; s++) { const r = launch({ seed: s * 31, vehicle: id, levels: LV(5) }, (x, n) => { if (n % 9 === 0) x.tap(); }); let n = 0; while (n++ < 1500 && r.phase === 'FLYING') { r.drone.wait = 1e9; if (r.body.vy > -900 && !r.held) r.boost(0.05, -1);      /* compara veículos, não a pontaria no canhão */
       r.step(DT); if (r.body.vy > 0 && !r.charges) break; } best = Math.max(best, r.maxAlt); } return best; };
  const strato = C.STRATO / C.PX_M; const top = up('snowboard'); assert(top > strato, 'snowboard ' + top); for (const id of ['skate', 'patins', 'monociclo', 'bmx']) assert(up(id) < top, id + ' ' + up(id));
});
test('upgrades: cada linha melhora o que promete, nível a nível', () => {
  const exit = l => launch({ levels: only('wheels', l) }, (r, n) => { if (n % 9 === 0) r.tap(); }).launchV; assert(exit(5) > exit(2) && exit(2) > exit(0) + 50);
  const reach = l => { const { run, b } = fly({ levels: only('aero', l), alt: 2500, vx: 1500 }); while (b.y < -260) run.step(DT); return b.x; }; assert(reach(5) > reach(2) && reach(2) > reach(0), [0, 2, 5].map(reach).join());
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
  const far = dt => { const { run, b } = fly({ alt: 2500, vx: 1100, vy: -300 }); for (let i = Math.round(2.5 / dt); i > 0; i--) run.step(dt); return b.x; }, a = far(1 / 60); for (const f of [30, 120, 144]) assert(Math.abs(far(1 / f) - a) < 60, `${f} qps: ${far(1 / f)} x ${a}`);
});
test('túnel: a 3200 px/s contra o chão ou um planeta, não atravessa nem com quadro lento', () => {
  for (const dt of [1 / 60, 1 / 20]) { const { run, b } = fly({ alt: 900, vx: 2260, vy: 2260 }); for (let i = 0; i < 40; i++) { run.step(dt); assert(b.y <= run.terrain.height(b.x) - 9, 'afundou'); } assert.strictEqual(run.sank, 0); }
});
test('risco dourado: menos força e cerca do dobro da distância do vermelho', () => {
  const go = (k, gold) => { const { run, b } = fly({ alt: 200, vx: 500 }); run.boost(0, -1, k, gold); const hit = -b.vy; let n = 0; while (++n < 3000 && !(n > 10 && b.y > run.terrain.base(b.x) - 45)) run.step(DT); return [hit, b.x - 6000]; };
  for (const k of [0.5, 1, 1.8]) { const red = go(k, false), gold = go(k, true); assert(gold[0] < red[0] && gold[1] > red[1] * 1.7 && gold[1] < red[1] * 2.4, `força ${k}: ${red} ${gold}`); }
  assert(go(1.8, false)[1] > go(0.5, false)[1] * 2 && go(1.8, true)[1] > go(0.5, true)[1] * 2, 'risco longo não foi mais longe');
});

/* Voo dentro do vento: igual ao fly, mas com o fenômeno ligado. */
const windy = o => { const f = fly(o); CCR.wind.start(f.run, 5); return f; };
test('vento: nos primeiros 2 km empurra para baixo e para a frente; fora da faixa e depois dos 2 km, nada', () => {
  const go = (x, alt, on) => { const { run, b } = (on ? windy : fly)({ x, alt, vx: 500 }); for (let i = 0; i < 60; i++) run.step(DT); return [b.vx, b.vy]; };
  const calm = go(6000, 2400, false), blown = go(6000, 2400, true); assert(blown[0] > calm[0] + 50 && blown[1] > calm[1] + 300, `${calm} ${blown}`);
  for (const [x, alt] of [[6000, 700], [6000, 4000], [26000, 2000]]) { const a = go(x, alt, false), c = go(x, alt, true); assert(Math.abs(a[1] - c[1]) < 1, `vento em x=${x} alt=${alt}`); }
});
test('vento: fura com risco dourado e longo, com canhão, globo ou Monga, e vindo muito rápido', () => {
  const up = f => { f.run.step(DT); const vy = f.b.vy; for (let i = 0; i < 30; i++) f.run.step(DT); return f; };
  const go = (k, gold) => { const f = windy({ alt: 1500, vx: 300 }); f.run.boost(0, -1, k, gold); return up(f); };
  assert(go(1.8, true).has('wind-pass'), 'dourado longo não furou'); for (const [k, gold] of [[0.6, true], [1.8, false]]) { const f = go(k, gold); assert(f.has('wind') && !f.has('wind-pass'), `furou com ${k} ${gold}`); }
  for (const kind of ['cannon', 'globe', 'booth']) { const f = windy({ alt: 1500 }); f.run.held = { k: kind }; CCR.wind.held(f.run); assert(f.run.passT > 3, kind); }
  const fast = windy({ alt: 1500, vx: 600, vy: -2600 }); up(fast); assert(fast.has('wind-pass') && !fast.has('wind'), 'rápido não passou');
});
test('vento: vale desde a primeira corrida; no trecho dele o drone automático espera; cada corrida tem um fenômeno de circo', () => {
  const first = new CCR.Run(); first.start({ seed: 3, vehicle: 'skate', first: true }); assert(first.wind && !CCR.wind.holds(first), 'na estreia o drone vem mesmo com vento');
  const names = new Set(); for (let s = 1; s <= 40; s++) { const r = new CCR.Run(); r.start({ seed: s, vehicle: 'skate' }); names.add(r.wind.name); } assert.strictEqual(names.size, CCR.wind.KINDS.length, [...names].join());
  const near = windy({ x: 6000, alt: 600 }), far = windy({ x: 26000, alt: 600 }); for (const f of [near, far]) { f.run.drone.wait = 0; f.run.step(DT); } assert(!near.has('drone-spawn') && far.has('drone-spawn'), 'drone');
});

/* Perto da bilheteria, no chão, com o assalto ligado. */
const robbery = (o = {}) => { const f = fly({ alt: 0, x: 3000, vx: 400 }); CCR.heist.start(f.run, o.seed || 5); const H = f.run.heist; const at = x => { f.b.place(x, f.w.terrain.base(x) - FOOT); f.b.vx = 400; f.b.vy = 0; }; at(H.x - 600); return Object.assign(f, { H, at }); };
test('assalto: entre 360 e 560 m, desde a primeira corrida, com três carrinhos', () => {
  const first = new CCR.Run(); first.start({ seed: 3, vehicle: 'skate', first: true }); assert(first.heist);
  const carts = new Set();
  for (let s = 1; s <= 30; s++) { const r = new CCR.Run(); r.start({ seed: s, vehicle: 'skate' }); carts.add(r.heist.cart); assert(r.heist.x >= C.HEIST.from && r.heist.x <= C.HEIST.to, 'bilheteria em ' + r.heist.x); }
  assert.strictEqual(carts.size, 3);
});
test('assalto: passar rente abre o cofre, o caminhão foge, três batidas recuperam o dinheiro', () => {
  const f = robbery(), { run, b, H, at } = f; run.step(DT); assert(H.s === 'chase' && f.has('heist-start') && H.tx > b.x);
  H.props.length = 0; const s0 = run.stars; at(H.x); run.step(DT); assert(H.broke && f.has('heist-booth') && run.stars >= s0 + C.HEIST.safe);
  for (let n = 1; n <= 3; n++) { at(H.tx - 40); H.cd = 0; run.step(DT); assert.strictEqual(H.hits, n); assert(b.vy < -500, 'não jogou para cima ' + b.vy); }
  assert(H.s === 'won' && f.has('heist-win') && run.stars >= s0 + C.HEIST.safe + 3 * C.HEIST.hit + C.HEIST.win && run.loot.gems === 1);
  for (let i = 0; i < 200; i++) run.step(DT); assert.strictEqual(H.hits, 3, 'bateu depois de vencer');
});
test('assalto: passar voando por cima não perde o caminhão; sem bater, ele foge no fim', () => {
  const f = robbery(), { run, b, H } = f; run.step(DT); H.props.length = 0;
  b.place(H.tx + 300, f.w.terrain.base(H.tx + 300) - 900); b.vx = 900; for (let i = 0; i < 200; i++) { b.y = f.w.terrain.base(b.x) - 900; b.vy = 0; run.step(DT); }
  assert(H.tx > b.x, 'o caminhão ficou para trás: ' + (H.tx - b.x)); H.t = C.HEIST.time + 1; run.step(DT); assert(H.s === 'lost' && f.has('heist-lost') && !H.hits);
});
test('assalto: quem está alto demais não perde a vez; depois de resolvido vem outro carrinho', () => {
  const f = robbery(), { run, b, H } = f, keep = (alt, n) => { for (let i = 0; i < n; i++) { b.y = f.w.terrain.base(b.x) - alt; b.vy = 0; run.step(DT); } };
  b.place(9000, -5000); b.vx = 500; keep(5000, 60); assert.strictEqual(H.s, 'wait'); keep(400, 400); assert.strictEqual(H.s, 'chase', 'não começou na volta');
  keep(5000, 5); assert.strictEqual(H.s, 'wait', 'subiu e perdeu'); const cart = H.cart; H.s = 'won'; H.t = 6; run.step(DT); assert(H.s === 'wait' && H.hits === 0 && H.cart !== cart && H.x > b.x + 10000);
});

/* ================= ribanceira, furacão e polícia ================= */
const hole = o => { const f = fly(Object.assign({ x: 5600, alt: 0, vx: 500 }, o)), g = { x0: 6000, x1: 6500, depth: C.GULLY.depth, paid: false }; f.w.terrain.gaps.push(g); const y = f.w.terrain.base(f.b.x) - FOOT; if (!o || !o.alt) f.b.place(f.b.x, y), f.b.vx = 500; return Object.assign(f, { g }); };
test('ribanceira: aparece em toda corrida, longe da bilheteria, e nunca embaixo de uma peça', () => {
  for (let s = 1; s <= 25; s++) { const r = new CCR.Run(); r.start({ seed: s, vehicle: 'skate', first: s % 2 === 0 }); const T = r.terrain; r.world.extendRoad(30000); assert(T.gaps.length >= 3, 'poucas: ' + T.gaps.length); assert(T.gaps[0].x0 < 4600, 'demora');
    for (const it of r.world.items) if (!it.air && it.k !== 'star' && it.x > 0) assert(!T.gapAt(it.x, 20), `${it.k} no buraco, seed ${s}`); }
});
test('ribanceira: quem cai é devolvido pela rede do outro lado e ela fica tampada; quem voa por cima ganha', () => {
  const f = hole(), { run, b, g } = f; let low = -1e9; for (let i = 0; i < 400 && !f.has('gully-out'); i++) { run.step(DT); low = Math.max(low, b.y - f.w.terrain.base(b.x)); }
  assert(f.has('gully-in') && f.has('gully-net') && f.has('gully-out') && low > 150, 'fundo ' + low); for (let i = 0; i < 30; i++) run.step(DT); assert(b.x > g.x1 && !run.over && g.shut && !f.w.terrain.gapAt(6250), 'x ' + b.x);
  const h = hole({ alt: 500, vx: 1200 }), s0 = h.run.stars; for (let i = 0; i < 60; i++) h.run.step(DT); assert(h.has('gully-over') && !h.has('gully-in') && h.run.stars >= s0 + C.GULLY.prize);
});
/* Anda com o piloto a `v` px/s, sempre `alt` acima da pista. */
const ride = (f, s, v, alt = 300) => { for (let i = 0; i < s / DT; i++) { if (!f.run.held && f.run.phase === 'FLYING' && !f.has('twister-out')) { const x = f.b.x + v * DT; f.b.place(x, f.w.terrain.base(x) - FOOT - alt); f.b.vx = v; } f.run.step(DT); } };
test('furacão: persegue, alcança até quem vai muito rápido e joga nos planetas', () => {
  for (const v of [100, 2000]) { const f = fly({ alt: 300 }), { run } = f; CCR.twister.start(run, 5); run.tw.next = 0; ride(f, 0.1, v); assert(run.tw.s === 'chase' && f.has('twister-see') && run.tw.x < f.b.x - 700); assert.strictEqual(run.callDrone(), false);
    ride(f, C.TWISTER.chase + 0.2, v); assert(run.held && run.held.k === 'twister', 'escapou a ' + v); ride(f, C.TWISTER.time + 0.3, v); assert(f.has('twister-out') && run.phase === 'SPACE_PINBALL' && run.altitude > 900, run.phase); assert(run.tw.s === 'wait' && run.tw.next > run.t + 90); }
});
test('furacão: nunca junto com a corrente de vento nem com a polícia; e a corrente espera por ele', () => {
  const a = fly({ alt: 300 }); CCR.twister.start(a.run, 5); CCR.weather.start(a.run, 5); a.run.tw.next = 0; a.run.sky.next = 0; for (let i = 0; i < 3; i++) { a.run.step(DT); assert(!(a.run.tw.s === 'chase' && a.run.sky.s === 'on'), 'juntos'); }
  const b = fly({ alt: 300 }); CCR.twister.start(b.run, 5); b.run.tw.next = 0; b.run.tw.calm = 0; b.run.sky = { s: 'on', live: true, next: 0 }; CCR.twister.step(b.run, DT); assert.strictEqual(b.run.tw.s, 'wait');
  const c = fly({ alt: 300 }); CCR.twister.start(c.run, 5); CCR.police.start(c.run); c.run.police.s = 'chase'; c.run.tw.next = 0; CCR.twister.step(c.run, DT); assert.strictEqual(c.run.tw.s, 'wait');
  const d = fly({ alt: 300 }); CCR.twister.start(d.run, 5); CCR.weather.start(d.run, 5); CCR.police.start(d.run); d.run.tw.next = 0; CCR.twister.step(d.run, DT); d.run.sky.next = 0; CCR.weather.step(d.run, DT); assert.strictEqual(d.run.sky.s, 'wait'); CCR.police.alarm(d.run); assert.strictEqual(d.run.police.s, 'off');
});
test('corrente: o palhaço dá show lá dentro, só no desenho', () => {
  const f = inside('fog', 500), s0 = f.run.stars, turns = new Set(); let max = 0; for (let i = 0; i < 400; i++) { CCR.weather.step(f.run, DT); f.b.y = f.s.y; f.b.x = f.s.x + 800; turns.add(f.s.trickN); max = Math.max(max, Math.abs(CCR.weather.spin(f.run))); } assert(f.has('stream-trick') && turns.size === 3 && max > 3 && f.run.stars > s0, `${turns.size} ${max}`);
});
const chased = (o, speed) => { const f = fly(Object.assign({ alt: 0, x: 6000 }, o)), { run, b, w } = f; CCR.police.start(run); CCR.police.alarm(run); f.up = (s, alt, v) => { for (let i = 0; i < s / DT && !run.over; i++) { const x = b.x + v * DT; b.place(x, w.terrain.base(x) - FOOT - alt); b.vx = v; run.step(DT); } }; f.go = s => { for (let i = 0; i < s / DT && !run.over; i++) { const x = b.x + speed * DT; b.place(x, w.terrain.base(x) - FOOT); b.vx = speed; run.step(DT); } }; return f; };
test('polícia: parado vai preso e a corrida acaba; correndo despista e ganha; num brinquedo ninguém prende', () => {
  const slow = chased({}, 60); slow.go(12); assert(slow.has('police-start') && slow.has('busted') && slow.run.over && slow.run.cause === 'preso', 'escapou devagar'); for (let i = 0; i < 60; i++) slow.run.step(DT); assert(isFinite(slow.b.x) && slow.run.held.k === 'police');
  const fast = chased({}, 700), s0 = fast.run.stars; fast.go(18); assert(fast.has('police-away') && !fast.has('busted') && fast.run.stars >= s0 + C.POLICE.prize);
  const toy = chased({}, 60); toy.go(3); toy.run.held = { k: 'nada' }; toy.run.police.x = toy.b.x; for (let i = 0; i < 90; i++) CCR.police.step(toy.run, DT); assert(!toy.has('busted'));
});
test('polícia: no espaço vem a nave, uma vez por visita; parado ele prende, longe não', () => {
  const go = move => { const f = fly({ alt: 14000 }), { run, b } = f; CCR.police.start(run); run.phase = 'SPACE_PINBALL'; run.spaceT = 0; for (let i = 0; i < 25 / DT && !run.over; i++) { b.place(move ? 6000 + i * 11 : 6000, -14000); b.vx = move ? 660 : 0; run.phase = 'SPACE_PINBALL'; run.spaceT += DT; run.t += DT; CCR.police.step(run, DT); } return f; };
  const still = go(false); assert(still.has('police-start') && still.has('busted') && still.run.over); const away = go(true); assert(away.has('police-away') && !away.has('busted')); assert.strictEqual(away.ev.filter(e => e[0] === 'police-start').length, 1);
});
test('polícia: no alto o helicóptero assume, na pista volta a viatura; quem despista enfrenta uma mais rápida', () => {
  const f = chased({}, 500), { run } = f; f.go(4); assert.strictEqual(run.police.k, 'car'); f.up(2, 900, 500); assert.strictEqual(run.police.k, 'heli'); f.go(2); assert.strictEqual(run.police.k, 'car'); assert(f.has('police-swap')); assert.strictEqual(f.ev.filter(e => e[0] === 'police-start').length, 1);
  const speed = wins => { const q = chased({}, 900); q.run.police.wins = wins; q.go(5); return q.run.police.vx; }; assert(speed(2) > speed(0) * 1.2, 'não ficou mais rápida');
});
test('assalto: subir muito e voltar não anuncia outro assalto nem chama outra viatura', () => {
  const f = robbery(), { run, b, H } = f; CCR.police.start(run); const keep = (alt, n) => { for (let i = 0; i < n; i++) { const x = b.x + 8; b.place(x, f.w.terrain.base(x) - alt); b.vx = 480; run.step(DT); } };
  keep(600, 200); keep(5000, 30); keep(600, 300); assert(f.has('heist-back'), 'não voltou'); assert.strictEqual(f.ev.filter(e => e[0] === 'heist-start').length, 1); assert.strictEqual(f.ev.filter(e => e[0] === 'police-start' && e[1] === 'car').length, 1);
});
/* Voando no meio de uma corrente já montada. */
const inside = (k, vx, tune) => { const f = fly({ alt: 500, x: 6000 }), { run, b, w } = f; CCR.weather.start(run, 5); const s = run.sky; s.k = CCR.weather.KINDS.indexOf(k); s.next = 0; s.s = 'wait'; b.place(6000, w.terrain.base(6000) - 300); CCR.weather.step(run, DT); CCR.weather.step(run, DT); s.things = []; if (tune) tune(s); b.place(s.x + 600, s.y); b.vx = vx; f.s = s; f.sec = n => { for (let i = 0; i < n * 60; i++) { CCR.weather.step(run, DT); b.x += b.vx * DT; b.vy += C.G * run.gf * DT; b.y += b.vy * DT; } }; return f; };
test('corrente: carrega e segura no alto; serragem sacode; pipoca paga', () => {
  const a = inside('soda', 300); a.sec(1); assert(a.b.vx > 400 && Math.abs(a.b.y - a.s.y) < 90, `soda ${a.b.vx | 0} ${(a.b.y - a.s.y) | 0}`); assert(a.has('weather') && a.has('weather-in') && a.run.sky.cap);
  const h = inside('hail', 600), s0 = h.run.stars; h.sec(1.5); assert(h.has('hail-pop') && h.run.stars > s0);
});
test('corrente: preso lá dentro, toque e risco viram manobra sem gastar buzina; no fim é expulso para a frente', () => {
  const go = n => { const f = inside('fog', 500), { run, b } = f; f.sec(0.3); run.charges = 5;
    for (let i = 0; i < n; i++) { if (i % 2) assert(run.boost(0, -1)); else assert(CCR.weather.trick(run, 0, 0)); f.sec(0.3); }
    assert.strictEqual(run.charges, 5, 'gastou buzina'); assert(Math.abs(b.y - f.s.y) < C.WEATHER.half, 'saiu da faixa'); f.sec(C.WEATHER.stay); assert(!f.s.cap && f.has('surf'), 'não expulsou'); return f; };
  const poucas = go(1), muitas = go(8), vx = f => f.ev.filter(e => e[0] === 'surf')[0][3];
  assert(vx(muitas) > vx(poucas), 'prêmio não cresceu'); assert.strictEqual(muitas.ev.filter(e => e[0] === 'stream-trick' && e[4] > 0).length, 8);
  assert.strictEqual(CCR.weather.trick(muitas.run, 0, 0), false, 'manobra fora da corrente');
});
test('corrente: a subida leva da pista até a faixa e prende', () => {
  const f = inside('soda', 800), { run, b, w, s } = f; const x = s.x - 100; b.place(x, w.terrain.base(x) - FOOT); b.vx = 800; s.in = s.cap = false; s.hold = 0;
  for (let i = 0; i < 90; i++) { CCR.weather.step(run, DT); b.x += b.vx * DT; b.vy += C.G * DT; b.y = Math.min(b.y + b.vy * DT, w.terrain.base(b.x) - FOOT); } assert(s.cap && Math.abs(b.y - s.y) < 160, `não subiu: ${(b.y - s.y) | 0}`);
  const s0 = run.stars; f.sec(C.WEATHER.stay + 1); assert(f.has('surf') && run.stars >= s0 + C.WEATHER.surf, 'sem prêmio');
});
test('corrente: as coisas absurdas batem sem acabar a corrida; o ímã puxa as estrelas; tem estrelas e buzina', () => {
  for (const k of CCR.weather.ODD.concat('ima')) { const f = inside('fog', 500, s => s.things.push({ k, x: 0, y: 0, on: true, t: 0, vx: 0, vy: 0, ph: 0 })), o = f.s.things[0]; o.x = f.b.x + 40; o.y = f.b.y - 18; f.sec(0.3); assert(!o.on && !f.run.over && f.has(k === 'ima' ? 'stream-bonus' : 'stream-hit'), k); }
  const m = inside('fog', 500); m.s.mag = 2; const it = m.w.star(m.b.x + 300, m.b.y); m.sec(0.05); assert(it.home);
  const n = fly({ alt: 300, x: 6000 }); CCR.weather.start(n.run, 5); n.run.sky.next = 0; n.b.place(6000, n.w.terrain.base(6000) - 300); CCR.weather.step(n.run, DT); CCR.weather.step(n.run, DT); assert(n.w.items.some(i => i.k === 'horn') && n.w.items.filter(i => i.k === 'star').length >= C.WEATHER.stars && n.run.sky.things.length === C.WEATHER.things + 1);
});
test('corrente: espera quem está num brinquedo, no drone ou no espaço, e volta logo para quem não entrou', () => {
  const f = fly({ alt: 200, x: 6000 }), { run, b } = f; CCR.weather.start(run, 5); const s = run.sky; s.next = 0; CCR.weather.step(run, DT); assert.strictEqual(s.s, 'on');
  run.held = { k: 'nada' }; for (let i = 0; i < 40 / DT; i++) CCR.weather.step(run, DT); assert(s.s === 'on' && !f.has('weather') && s.x > b.x); run.held = null; run.phase = 'SPACE_PINBALL'; CCR.weather.step(run, DT); assert(s.s === 'on' && !f.has('weather'));
  run.phase = 'FLYING'; CCR.weather.step(run, DT); assert(f.has('weather')); s.x = b.x - 9000; CCR.weather.step(run, DT); assert(s.s === 'wait' && s.next - b.x <= C.WEATHER.retry);
});
test('sem buzina: com a polícia atrás uma volta sozinha perto do chão; sem ela, não', () => {
  const go = chase => { const f = fly({ alt: 600 }), { run, b, w } = f; CCR.police.start(run); run.charges = 0; if (chase) Object.assign(run.police, { s: 'chase', k: 'heli', x: b.x - 900, y: b.y }); for (let i = 0; i < (C.CHASE_HORN + 0.3) / DT; i++) { b.place(6000, w.terrain.base(6000) - 600); run.step(DT); run.police.grab = 0; if (chase) { run.police.x = b.x - 900; run.police.y = b.y; } } return run.charges; };
  assert.strictEqual(go(true), 1); assert.strictEqual(go(false), 0);
});
test('sem buzina: o risco dá um sopro fraco só no ar, sem virar voo sem fim', () => {
  const f = fly({ alt: 600, vx: 300 }), { run, b, w } = f; run.charges = 0; b.vx = 300; b.vy = 0; b.touchT = 1; run.boost(1, 0); assert.strictEqual(Math.round(b.vx), 300 + C.PUFF); assert(f.has('empty')); run.boostCd = 0; run.boost(1, 0); assert.strictEqual(Math.round(b.vx), 300 + C.PUFF);
  run.puffCd = run.boostCd = 0; b.place(3000, w.terrain.base(3000) - FOOT); b.vx = 300; b.touchT = 0; run.boost(1, 0); assert.strictEqual(b.vx, 300);
});
test('nave: tocar desvia um pouco para o lado do dedo, com limite, e só com ela por perto', () => {
  const f = fly({ alt: 14000 }), { run, b } = f, D = C.POLICE.ship.dodge; CCR.police.start(run); run.phase = 'SPACE_PINBALL'; assert.strictEqual(CCR.police.dodge(run, 1, 0), false);
  Object.assign(run.police, { s: 'chase', k: 'ship', x: b.x - 200, y: b.y, dodges: 0, dodgeAt: 0 }); const vx = b.vx; assert(CCR.police.dodge(run, 5, 0) && Math.abs(b.vx - vx - D.push) < 1e-6 && f.has('dodge')); assert.strictEqual(CCR.police.dodge(run, 1, 0), false, 'sem pausa');
  let n = 1; for (let i = 0; i < 40; i++) { run.t += 1; if (CCR.police.dodge(run, 0, -1)) n++; } assert.strictEqual(n, D.max); run.police.dodges = 0; run.police.x = b.x - D.near - 50; run.t += 1; assert.strictEqual(CCR.police.dodge(run, 1, 0), false, 'de longe');
});
test('nave: sem buzina ela alivia e a buzina volta antes', () => {
  const back = chase => { const f = fly({ alt: 14000 }), { run } = f; CCR.police.start(run); run.phase = 'SPACE_PINBALL'; run.charges = 0; if (chase) Object.assign(run.police, { s: 'chase', k: 'ship', x: f.b.x - 300, y: f.b.y }); let t = 0; while (!run.charges && t < 4) { run.step(DT); run.police.grab = 0; if (chase) run.police.x = f.b.x - 300; t += DT; } return t; };
  assert(back(true) < 1.35 && back(false) > 1.4, back(true) + ' ' + back(false));
});
test('polícia: fica à vista na pista e segue o palhaço no drone e no espaço', () => {
  const f = chased({}, 1100), { run, b } = f; f.go(4); assert(run.police.s === 'chase' && b.x - run.police.x <= C.POLICE.far + 40, 'ficou longe: ' + (b.x - run.police.x));
  run.phase = 'DRONE_ASCENT'; CCR.police.step(run, DT); assert.strictEqual(run.police.k, 'heli'); run.phase = 'SPACE_PINBALL'; CCR.police.step(run, DT); assert(run.police.k === 'ship' && run.police.s === 'chase'); run.phase = 'FLYING'; CCR.police.step(run, DT); assert.strictEqual(run.police.k, 'heli');
});
test('corrida interrompida: volta no ar, no mesmo ponto da mesma pista, com os mesmos números', () => {
  const mk = () => { const r = new CCR.Run(() => {}); r.start({ seed: 77, vehicle: 'bmx', levels: LV(3), calls: 2 }); return r; }, a = mk(); let n = 0; while (!(a.phase === 'FLYING' && a.body.x > 9000) && n++ < 60000 && !a.over) { if (a.phase === 'LAUNCH' && n % 9 === 0) a.tap(); if (n % 90 === 0) a.boost(1, -0.7); a.step(DT); }
  const s = JSON.parse(JSON.stringify(a.snapshot())), b = mk(); b.restore(s); for (const k of ['stars', 'charges', 'distance', 't', 'comboBest', 'calls']) assert.strictEqual(b[k], a[k], k); assert(Math.abs(b.body.x - a.body.x) < 1 && b.phase === 'FLYING' && b.terrain.base(9500) === a.terrain.base(9500));
  for (let i = 0; i < 60000 && !b.over; i++) b.step(DT); assert(b.over && b.distance >= a.distance && b.sank === 0);
});
test('corrente: um tipo de cada vez e todos aparecem ao longo das corridas', () => {
  const seen = new Set(); let into = 0, shown = 0; for (let s = 1; s <= 12; s++) play({ seed: s * 31, vehicle: 'skate', levels: LV(2), onEvent: (e, k) => { if (e === 'weather') { seen.add(k); shown++; } if (e === 'weather-in') into++; } }, 0.6); assert.strictEqual(seen.size, 4, [...seen].join()); assert(into > shown * 0.6, `entrou em ${into} de ${shown}`);
});
test('assalto: pinos caem em cadeia, barril explode e lança, tenda joga para cima', () => {
  const f = robbery(), { run, b, H, at } = f; run.step(DT); H.tx = 20000; H.cd = 1e9;
  const one = k => H.props.find(p => p.k === k && p.on); const pin = one('pin'), s0 = run.stars; at(pin.x); run.step(DT); assert(H.props.filter(p => p.k === 'pin' && !p.on).length >= 3 && run.stars > s0 + 6, 'sem cadeia');
  at(one('barrel').x); run.step(DT); assert(f.has('heist-boom') && b.vy < -700 && b.vx > 700); at(one('tent').x); run.step(DT); assert(f.has('heist-tent') && b.vy < -600);
});

/* Uma corrida medida de faz de conta, para conferir a nota. */
const measured = o => Object.assign({ v: 2, dead: 0, kinds: 0, pick: 0, s: 0, t: 60, has: { wind: true, heist: true, monga: true }, ground: {}, skill: {} }, o);
test('INDI: cinco partes que somam 100; cada uma sobe com o que mede', () => {
  const T = CCR.telemetry; assert.deepStrictEqual(T.PARTS.map(p => p[1]), [25, 25, 20, 15, 15]);
  const top = measured({ kinds: 40, pick: 0.65, s: 900, ground: { wind: 1, heist: 3, monga: 1, globe: 1, crash: 10 }, skill: { gold: 4, short: 1, long: 1, feat: 12, prize: 8 } }); assert(Math.abs(T.fun(top) - 100) < 1e-6, 'máximo ' + T.fun(top));
  const zero = measured({ dead: 0.5 }); assert(T.fun(zero) < 1e-6, 'mínimo ' + T.fun(zero));
  for (const [i, o] of [[1, { ground: { heist: 3 } }], [2, { kinds: 15 }], [3, { skill: { gold: 2 } }], [3, { skill: { short: 1 } }], [4, { pick: 0.65 }]]) assert(T.fun(measured(o)) > T.fun(measured({})) && T.parts(measured(o))[i] > T.parts(measured({}))[i], JSON.stringify(o));
});
test('INDI: quem não tinha como ver vento, assalto ou Monga não perde ponto no chão', () => {
  const T = CCR.telemetry, ground = { globe: 1, crash: 10 };
  assert.strictEqual(Math.round(T.parts(measured({ has: {}, ground }))[1]), 25); assert(T.parts(measured({ ground }))[1] < 10);
});
test('INDI: a corrida anota batidas no caminhão, risco curto e longo e a faixa dourada', () => {
  const tele = new CCR.telemetry.Telemetry(), f = fly({ alt: 1500 }); const run = f.run; tele.begin(run, false);
  run.boost(1, 0, 0.6); tele.event('boost'); run.boostCd = 0; run.boost(1, 0, 1.6); tele.event('boost'); for (const e of ['swipe-gold', 'heist-hit', 'heist-hit', 'globe-in', 'cow']) tele.event(e);
  const r = tele.end(); assert.deepStrictEqual([r.v, r.skill.short, r.skill.long, r.skill.gold, r.ground.heist, r.ground.globe, r.ground.crash], [2, 1, 1, 1, 2, 1, 1]); assert(r.fun > 0 && r.fun <= 100);
});
test('INDI: o log do jogador mostra a nota de cada partida e a média', () => {
  const log = new CCR.PlayLog(); log.on = true; const { run } = fly({ alt: 0 }); log.start(run, 0, CCR.playerId('Lia')); run.t = 30; log.end('parou', 1000, 72.4);
  const text = log.report('406x784', 'Lia'); assert(/INDI \(diversão, 0 a 100\): média 72 em 1 partidas/.test(text) && /INDI 72, 30 s/.test(text), text);
});

test('Gás no alto: segurar mergulha até a pista e lá acelera; toque curto não muda o voo', () => {
  const fall = hold => { const { run, b } = fly({ alt: 900, vx: 500 }); b.vy = -200; for (let i = 0; i < hold; i++) { run.gas = true; run.step(DT); } return { run, b }; };
  const free = fly({ alt: 900, vx: 500 }); free.b.vy = -200; for (let i = 0; i < 9; i++) free.run.step(DT); assert(Math.abs(fall(9).b.vy - free.b.vy) < 1, 'toque de 0,15 s já mexeu no voo');
  const { run, b } = fall(40); assert(run.diving && b.vy > 500, 'não mergulhou: ' + b.vy); let used = 0; for (let i = 0; i < 240; i++) { run.gas = true; run.step(DT); if (run.gassing) used++; } assert(used > 30, 'chegou ao chão e não acelerou: ' + used);
});
test('buzina no espaço: sem nenhuma, volta uma a cada 4 s; com as rodinhas fervendo, não', () => {
  const { run, b, w } = fly({ alt: 20000 }); const C2 = C.SPACE_HORN, wait = s => { for (let i = 0; i < s / DT; i++) { run.phase = 'SPACE_PINBALL'; b.y = w.terrain.base(b.x) - 20000; b.vy = 0; run.step(DT); } };      // lá em cima, para não voltar ao voo e encher as buzinas
  wait(0.1); run.charges = 0; wait(C2 - 0.5); assert.strictEqual(run.charges, 0); wait(1); assert.strictEqual(run.charges, 1); run.charges = 0; run.healed = run.t - 1000; wait(C2 + 1); assert.strictEqual(run.charges, 0);
});

/* Segura o Gás no chão por `s` segundos. */
const hold = (f, s) => { for (let i = 0; i < s / DT; i++) { f.run.gas = true; f.run.step(DT); } };
const onGround = levels => { const f = fly({ alt: 0, vx: 400 }); const lv = CCR.powers(levels || {}); f.run.themes = CCR.themes(lv); f.b.place(3000, f.w.terrain.base(3000) - FOOT); f.b.vx = 400; f.b.vy = 0; return f; };
test('evoluções temáticas: cada uma liga no nível certo da sua melhoria', () => {
  const t = l => CCR.themes(CCR.powers(l)); assert.deepStrictEqual(t({ wheels: 2, bounce: 2, aero: 2 }), { popcorn: false, mentos: false, springs: false, cannon: false });
  assert.deepStrictEqual(t({ wheels: 3, bounce: 3, aero: 3 }), { popcorn: true, mentos: false, springs: true, cannon: true }); assert(t({ wheels: 10 }).mentos);
  const a = new CCR.Run(), b = new CCR.Run(); a.start({ seed: 1, vehicle: 'skate', levels: CCR.powers({ wheels: 0, horns: 0, bounce: 2, aero: 0, drone: 0 }) }); b.start({ seed: 1, vehicle: 'skate', levels: CCR.powers({ wheels: 0, horns: 0, bounce: 3, aero: 0, drone: 0 }) }); assert(b.rest > a.rest * 1.1, 'mola gigante não mudou o quique');
});
test('canhão no teto: um tiro depois de 4 s acelerando no mesmo aperto; soltar rearma', () => {
  const f = onGround({ aero: 3 }), { run, b, w } = f; const shots = () => f.ev.filter(e => e[0] === 'roof-cannon').length;
  const press = s => { for (let i = 0; i < s / DT; i++) { b.place(3000, w.terrain.base(3000) - FOOT); b.vx = 400; b.vy = 0; run.gas = true; run.step(DT); } };
  press(CCR.ROOF.after - 0.5); assert.strictEqual(shots(), 0, 'cedo demais'); press(1); assert.strictEqual(shots(), 1); press(6); assert.strictEqual(shots(), 1, 'dois tiros no mesmo aperto');
  run.gas = false; run.step(DT); press(CCR.ROOF.after + 0.5); assert.strictEqual(shots(), 2);
});
test('Quase Deu Ruim: lançar do Gás com as rodinhas quase fervendo paga, uma vez a cada 10 s; frias, não', () => {
  const go = heat => { const f = onGround(), { run } = f; run.wear = heat; run.healed = run.t - (heat ? C.WEAR_LO + (C.WEAR_HI - C.WEAR_LO) * 0.9 : 0); run.gasT = 1; const s = run.stars; assert(run.gasLaunch(), 'não lançou'); return { f, got: run.stars - s }; };
  const cold = go(0); assert(!cold.f.has('close-call') && cold.got === 0); const hot = go(0.9); assert(hot.f.has('close-call') && hot.got >= CCR.CLOSE.stars, 'pagou ' + hot.got);
  const r = hot.f.run, s = r.stars; r.launchCd = 0; r.gasT = 1; hot.f.b.place(3000, hot.f.w.terrain.base(3000) - FOOT); r.gasLaunch(); assert.strictEqual(r.stars, s, 'pagou duas vezes');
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

test('pula-pula: quica sozinho enquanto anda, para quando o embalo acaba e rende parecido com a bicicleta (até 15% a mais)', () => {
  const go = vehicle => { let d = 0, boings = 0; for (let k = 1; k <= 160; k++) { const r = play({ seed: k * 97, vehicle, levels: LV(0) }, 0.6); assert(r.ended, 'não terminou ' + k); d += r.sum.distance; boings += r.ev.boing || 0; } return { d: d / 160, boings: boings / 160 }; };
  const pogo = go('pogo'), bmx = go('bmx'); assert(pogo.boings >= 3, 'quicou ' + pogo.boings); assert.strictEqual(bmx.boings, 0); assert(pogo.d < bmx.d * 1.15, `pula-pula ${pogo.d | 0} m x bmx ${bmx.d | 0} m`);
});

test('hidrante: treme entupido, roda uma volta no jato, engasga e joga mais alto que meio canhão, mas menos que um inteiro', () => {
  const Y = CCR.CIRCUS.hydrant, { run, b, w, ev } = fly({ vx: 500, alt: 0 }); b.place(6000, w.terrain.base(6000) - 30); b.vx = 500; b.touchT = 0; const it = w.hydrant(6030), g = () => w.terrain.base(it.x) - b.y - 30, hs = []; let turn = 0, last = 0;
  for (let i = 0; i < 200 && !ev.some(e => e[0] === 'hydrant-out'); i++) { run.step(DT); if (!run.held) continue; const h = g(); hs.push(h); if (run.held.t > Y.plug + 0.02) { assert(Math.abs(it.va - h) < 1, 'jato passou dos pés'); if (last) turn += Math.atan2(Math.sin(b.a - last), Math.cos(b.a - last)); last = b.a; } }
  const held = hs.length * DT; assert(Math.abs(held - Y.time) < 0.06, 'segurou ' + held); assert(hs[15] < 70, 'subiu antes de estourar: ' + hs[15]); assert(Math.max(...hs) > Y.h); assert(hs[hs.length - 1] < Y.h - 30, 'não engasgou'); assert(turn > 5, 'não rodou: ' + turn);
  assert.strictEqual(ev.filter(e => /hydrant-(burst|choke)/.test(e[0])).length, 2); const up = -b.vy, cannon = CCR.CIRCUS.cannon.speed; assert(up > 0.55 * cannon && up < 0.65 * cannon, 'força ' + up); assert(b.vx >= 400);
});

test('atropelar: só em velocidade; a peça voa, dá pontos em sequência e devolve fôlego', () => {
  const pull = CCR.TILT.pull; CCR.TILT.pull = 0;      // sem o empurrão do morro, que aceleraria quem vem devagar
  for (const k of ['cow', 'fence', 'crates']) {
    const slow = meet((w, x) => w[k](x), { speed: 250 }); assert(!slow.has(k) && slow.piece.on, k + ' caiu devagar');
    const f = meet((w, x) => w[k](x), { speed: 800 }); assert(f.has(k), k); assert(!f.piece.on && f.piece.free); assert(f.run.stars >= 3 && f.run.wrecks === 1 && f.run.fast !== 0);
  }
  const { run } = fly({ alt: 0 }); run.fuel = 1; for (let i = 0; i < 3; i++) run.crash(run.world.cow(run.body.x)); assert.strictEqual(run.stars, 3 + 6 + 9); assert.strictEqual(run.fuel, Math.min(C.FUEL, 1 + 3 * C.FUEL_BACK));
  CCR.TILT.pull = pull;
});
test('pista: o mundo gera bichos e barracas para atropelar', () => { const w = new CCR.World(); const seen = new Set(); for (const s of [7, 8, 9]) { w.reset(s, false); for (let x = 0; x < 60000; x += 2000) { w.extendRoad(x); for (const i of w.items) seen.add(i.k); } } for (const k of ['cow', 'popcorn', 'fence', 'crates']) assert(seen.has(k), 'faltou ' + k); });

test('evolução: a força vai de 0 a 5 sem cair, o patamar rende o triplo e o caminho inteiro tem custo', () => {
  let last = -1, stars = 0; for (let l = 0; l <= 30; l++) { const p = CCR.power(l); assert(p > last); last = p; const n = CCR.need('wheels', l); if (n) stars += n.stars; else assert.strictEqual(l, 30); }
  assert.strictEqual(CCR.power(30), 5); assert(Math.abs((CCR.power(10) - CCR.power(9)) - 3 * (CCR.power(9) - CCR.power(8))) < 1e-9); assert(stars > 1000 && stars < 2600, 'estrelas ' + stars);
  for (let old = 0; old <= 5; old++) assert(CCR.power(CCR.migrateLevel(old)) >= old - 1e-9);
});

/* ================= caos da ladeira ================= */
const until = (f, ok, n = 400) => { while (n-- && !ok()) f.run.step(DT); };
/* piloto rolando ou voando perto de uma peça, num trecho sem mais nada */
const near = (k, o) => { const f = fly({ vx: 700, alt: 0 }), { run, b, w } = f, T = w.terrain; o = Object.assign({ x: 6000, up: 0, vx: 700, vy: 0 }, o); b.place(o.x, T.base(o.x) - FOOT - o.up); b.a = T.angle(o.x); b.vx = o.vx; b.vy = o.up ? o.vy : o.vx * T.baseSlope(o.x); b.touchT = o.up ? 1 : 0; f.it = k === 'keg' ? CCR.chaos.add.keg(w, o.x + 150, b.y) : k === 'popcorn' ? w.popcorn(o.x + 150) : CCR.chaos.add[k](w, o.x + 150); f.it.t = 9; return f; };
test('ondas: colinas largas, com subida e descida de verdade e larguras diferentes', () => {
  for (let s = 1; s <= 6; s++) {
    const T = new Terrain(); T.reset(s * 77); T.long = 0; const tops = []; let lo = 1e9, hi = -1e9; for (let x = 2400; x < 40000; x += 10) { if (T.baseSlope(x) < 0 && T.baseSlope(x + 10) >= 0) tops.push(x); lo = Math.min(lo, T.base(x)); hi = Math.max(hi, T.base(x)); }
    const gaps = tops.slice(1).map((x, i) => x - tops[i]); assert(gaps.length >= 12 && gaps.length <= 22, 'colinas ' + gaps.length); assert(Math.max(...gaps) - Math.min(...gaps) > 250, 'todas iguais'); assert(hi - lo > 330 && hi - lo < 460, 'altura ' + (hi - lo)); const amp = (a, b) => { let m = 1e9, M = -1e9; for (let x = a; x < b; x += 10) { m = Math.min(m, T.base(x)); M = Math.max(M, T.base(x)); } return M - m; }; assert(amp(26000, 34000) > amp(2400, 6000) * 1.35, 'as colinas não crescem');
  }
});
test('ladeiras: nos primeiros 2 km a pista sobe e desce mais, sem virar parede; depois volta ao normal', () => {
  for (let s = 1; s <= 6; s++) {
    const on = new Terrain(), off = new Terrain(); on.reset(s * 77); off.reset(s * 77); off.long = 0; let extra = 0, steep = 0, was = 0;
    for (let x = 3600; x < 18000; x += 10) { extra = Math.max(extra, Math.abs(on.base(x) - off.base(x))); steep = Math.max(steep, Math.abs(on.baseSlope(x))); was = Math.max(was, Math.abs(off.baseSlope(x))); }
    assert(extra > 90, 'ladeira fraca ' + extra); assert(steep < was + 0.14, `íngreme demais: ${was} -> ${steep}`); for (const x of [500, 1900, 20000, 30000]) assert.strictEqual(on.base(x), off.base(x));
  }
});
test('ladeiras: a rampa e a cama elástica funcionam também nelas, em quem vem embalado', () => {
  for (let x = 3600; x < 18000; x += 1310) { const hilly = fn => { const f = fly({ alt: 0, x, vx: 900 }); f.w.terrain.long = 1; f.b.place(x, f.w.terrain.base(x) - FOOT); f.b.vx = 900; f.b.vy = 900 * f.w.terrain.baseSlope(x); f.b.a = f.w.terrain.angle(x); f.b.touchT = 0; fn(f.w, x + 420); for (let i = 0; i < 240; i++) f.run.step(DT); return f; };
    assert(hilly((w, k) => w.ramp(k - 150, 190, 84)).has('ramp'), 'rampa na ladeira em x=' + x); }
});
test('ondas: a descida embala e quem chega rápido decola no topo da subida', () => {
  const T0 = fly({}).w.terrain; let d = 5000; while (T0.baseSlope(d) < 0.27) d += 10; const f = fly({ alt: 0 }); f.b.place(d, T0.base(d) - FOOT); f.b.a = T0.angle(d); f.b.vx = 400; f.b.vy = 400 * T0.baseSlope(d); f.b.touchT = 0; for (let i = 0; i < 30; i++) f.run.step(DT); assert(f.b.speed > 500, 'não embalou ' + f.b.speed);
  let u = 5000; while (T0.baseSlope(u) > -0.27) u += 10; const g = fly({ alt: 0 }); g.b.place(u, T0.base(u) - FOOT); g.b.a = T0.angle(u); g.b.vx = 800; g.b.vy = 800 * T0.baseSlope(u); g.b.touchT = 0; until(g, () => g.ev.some(e => e[0] === 'crest'), 90); let top = 0; for (let i = 0; i < 50; i++) { g.run.step(DT); top = Math.max(top, T0.base(g.b.x) - g.b.y - FOOT); } assert(g.ev.some(e => e[0] === 'crest'), 'não decolou'); assert(top > 45, 'altura ' + top);
});
test('pipoca e barril no balão: encostou, explode e joga para o alto mesmo caindo devagar', () => {
  for (const [k, o] of [['popcorn', { vx: 260 }], ['popcorn', { vx: 500, up: 50, vy: 200 }], ['keg', { vx: 600, up: 300, vy: 40 }]]) { const f = near(k, o); until(f, () => !f.it.on); assert(!f.it.on && !f.it.free, k + ' não explodiu'); assert(f.b.vy < -750, `${k}: ${f.b.vy}`); assert(f.ev.some(e => e[0] === k)); }
});
test('lona inclinada: catapulta para a frente num arco baixo', () => { const f = near('lona', { vx: 500 }); until(f, () => f.ev.some(e => e[0] === 'lona')); assert(f.b.vx > 800 && f.b.vy < -400 && f.b.vx > -f.b.vy * 1.5, `${f.b.vx} ${f.b.vy}`); });
test('pregos e armadilha: machucam quem rola, premiam quem salta e são esmagados por quem acelera', () => {
  for (const [k, e] of [['nails', 'ouch'], ['trap', 'snap']]) {
    const hit = near(k); until(hit, () => hit.ev.some(q => q[0] === e), 60); assert(hit.ev.some(q => q[0] === e), k); assert(hit.b.vx < 520);
    const gas = near(k); gas.run.gas = true; until(gas, () => !gas.it.on, 60); assert(gas.it.free && gas.run.wrecks === 1, k + ' não foi esmagado');
    const over = near(k, { up: k === 'nails' ? 120 : 40, vy: k === 'nails' ? -150 : 0 }); over.run.charges = 2; over.run.boosts = 1; over.run.boostCd = -0.5; if (k === 'trap') over.b.y = over.w.terrain.base(6150) - 112; until(over, () => !over.it.v, 60); assert(over.ev.some(q => q[0] === 'dodge'), k + ' sem prêmio'); assert.strictEqual(over.run.charges, 3); assert.strictEqual(over.run.stars, CCR.CHAOS.prize);
  }
  const f = near('trap', { up: 1 }); f.b.y = f.it.y - CCR.CHAOS.trap.ring - 20; until(f, () => !f.it.v, 60); assert(f.ev.some(q => q[0] === 'hoop')); assert.strictEqual(f.run.stars, 2 * CCR.CHAOS.prize);
});
test('desmontagem: só em pancada forte, quica alto e nunca no pula-pula', () => {
  const drop = (vehicle, alt) => { const f = fly({ vehicle, vx: 500, alt }); f.b.vy = 0; until(f, () => f.b.touchT === 0 || f.ev.some(e => e[0] === 'break' || e[0] === 'boing'), 400); return f; };
  const low = drop('skate', 60), high = drop('skate', 700), pogo = drop('pogo', 700); assert(!low.ev.some(e => e[0] === 'break')); assert(high.ev.some(e => e[0] === 'break')); assert(high.b.vy < -300, 'quique ' + high.b.vy); assert(!pogo.ev.some(e => e[0] === 'break'));
});
test('ingresso dourado: raro, no máximo um por corrida, dobra o que já tinha e o que vem', () => {
  let n = 0; for (let s = 1; s <= 200; s++) { const w = new CCR.World(); w.reset(s * 31, false); if (w.ticketWait < Infinity) n++; } assert(n > 55 && n < 105, 'corridas com ingresso ' + n);
  const f = fly({ alt: 900 }), { run, b, w } = f; run.stars = 50; w.add('ticket', b.x + 20, b.y); run.step(DT); assert.strictEqual(run.stars, 100); assert.strictEqual(run.points, 2); run.gain(5, 0, 0); assert.strictEqual(run.stars, 110); run.crash(w.cow(b.x)); assert.strictEqual(run.stars, 116);
  for (let s = 1; s <= 40; s++) { const r = play({ seed: s * 13 }, 0.6); assert(r.ended && r.run.t < 400); assert((r.ev.ticket || 0) <= 1); }
});
test('caos: o mundo espalha todas as peças pelas colinas, sem encavalar', () => {
  const w = new CCR.World(), seen = {}; w.reset(11, false); for (let x = 0; x < 90000; x += 1500) { w.extendRoad(x); for (const i of w.items) if (!i.seen) { i.seen = true; seen[i.k] = (seen[i.k] || 0) + 1; } for (let i = w.items.length - 1; i >= 0; i--) if (w.items[i].x < x - 2600) { w.items[i].seen = false; w.drop(i); } }
  for (const k of ['swirl', 'keg', 'lona', 'nails', 'trap', 'popcorn', 'barrel', 'rock', 'cart', 'fan']) assert(seen[k] >= 5, `${k}: ${seen[k]}`);
  const road = w.items.filter(i => /lona|nails|trap|rock|cart|fan/.test(i.k)); for (const a of road) for (const b of w.items) if (a !== b && !b.air && b.k !== 'star' && b.k !== 'ramp') assert(Math.abs(a.x - b.x) > a.w + b.w, `${a.k} em cima de ${b.k}`);
});
test('redemoinho: passeia pela pista, pega o palhaço, gira cerca de um segundo e cospe para a frente e para o alto', () => {
  const f = fly({ vx: 700, alt: 0 }), { run, b, w, ev } = f, T = w.terrain; b.place(6000, T.base(6000) - FOOT); b.a = T.angle(6000); b.vx = 700; b.vy = 700 * T.baseSlope(6000); b.touchT = 0;
  const it = CCR.chaos.add.swirl(w, 6200), xs = []; for (let i = 0; i < 240; i++) { run.world.update(DT, run); xs.push(it.x); } assert(Math.max(...xs) - Math.min(...xs) > 30, 'parado'); assert(Math.abs(it.y - T.base(it.x)) < 1);
  b.place(it.x - 30, it.y - FOOT); b.vx = 700; b.touchT = 0; until(f, () => run.held, 30); assert(run.held && run.held.k === 'swirl'); let n = 0; while (run.held && n++ < 300) run.step(DT);
  assert(Math.abs(n * DT - CCR.CHAOS.swirl.time) < 0.08, 'segurou ' + n * DT); assert(b.vx >= 750 && b.vy < -800, `${b.vx} ${b.vy}`); assert(!it.v); assert(ev.some(e => e[0] === 'swirl-in') && ev.some(e => e[0] === 'swirl-out'));
});
test('palhaço-bola: depois da pancada rola com menos atrito; a buzina desfaz a bola', () => {
  const roll = ball => { const f = fly({ vx: 500, alt: 0 }), { run, b, w } = f; b.place(10, w.terrain.base(10) - FOOT); b.a = 0; b.vx = 500; b.vy = 0; b.touchT = 0; for (let i = 0; i < 40; i++) { run.ballT = ball ? 1 : 0; run.step(DT); } return b.speed; };
  assert(roll(true) > roll(false) + 10, `${roll(true)} x ${roll(false)}`);
  const g = fly({ vx: 500, alt: 700 }); g.b.vy = 0; until(g, () => g.ev.some(e => e[0] === 'break')); assert(g.run.ballT > 0.7); g.run.boost(1, -0.5); assert.strictEqual(g.run.ballT, 0);
  const p = fly({ vehicle: 'pogo', vx: 500, alt: 700 }); p.b.vy = 0; for (let i = 0; i < 200; i++) p.run.step(DT); assert.strictEqual(p.run.ballT, 0);
});


test('acelerar no chão: pega rápido, passa de 1100 px/s e soltar o dedo lança sozinho sem gastar buzina', () => {
  const f = fly({ alt: 0, x: 8000, vx: 200 }), { run, b } = f; b.place(8000, run.terrain.base(8000) - 31); b.vy = 0; for (let i = 0; i < 20; i++) run.step(DT);
  const c0 = run.charges, v0 = b.vx; run.gas = true; for (let i = 0; i < 18; i++) run.step(DT);        // 0,3 s
  assert(run.gassing && b.vx > v0 + 350, `acelerou pouco em 0,3 s: ${v0} -> ${b.vx}`);
  for (let i = 0; i < 60; i++) run.step(DT); assert(b.vx > 1100, 'não chegou a 1100 px/s: ' + b.vx);
  assert(run.grounded, 'tem de estar no chão para lançar'); const vy = b.vy; assert(run.gasLaunch(), 'não lançou'); run.gas = false;
  assert(f.has('gas-launch') && b.vy < vy - 500, `subida ${b.vy}`); assert.strictEqual(run.charges, c0, 'gastou buzina'); assert.strictEqual(run.boosts, 0);
  assert(!run.gasLaunch(), 'espera entre lançamentos');
  const g2 = fly({ alt: 0, x: 8000, vx: 200 }); g2.b.place(8000, g2.run.terrain.base(8000) - 31); g2.run.gas = true; for (let i = 0; i < 10; i++) g2.run.step(DT); assert(!g2.run.gasLaunch(), 'um toque curto não lança');
});

test('fôlego: volta aos poucos quando o dedo está solto e não passa do máximo', () => {
  const { run } = fly({ alt: 0 }); run.fuel = 1; for (let i = 0; i < 120; i++) run.step(DT); assert(Math.abs(run.fuel - (1 + 2 * CCR.CFG.FUEL_REGEN)) < 0.3, 'fôlego ' + run.fuel);
  for (let i = 0; i < 60 * 30; i++) run.step(DT); assert(run.fuel <= CCR.CFG.FUEL + 1e-9);
  run.fuel = 0; run.gas = true; for (let i = 0; i < 120; i++) run.step(DT); assert.strictEqual(run.fuel, 0, 'com o dedo segurado e vazio não volta');
});

test('cabine de troca: entra, some, troca para outro veículo que a pessoa tem e sai com impulso; sem outro veículo, nem aparece', () => {
  const f = fly({ alt: 0, x: 6000, vx: 600, vehicle: 'skate', owned: ['skate', 'bmx', 'pogo'] }), { run, b, w } = f; b.place(6000, run.terrain.base(6000) - 31); b.vx = 600; 
  const it = CCR.chaos.add.booth(w, 6300); let swapped = null, inside = 0; for (let i = 0; i < 900 && !(f.has('booth-out')); i++) { run.step(DT); if (run.held && run.held.k === 'booth') inside++; if (f.has('booth-swap') && !swapped) swapped = run.veh.id; }
  assert(f.has('booth-in') && f.has('booth-swap') && f.has('booth-out'), 'faltou evento'); assert(['bmx', 'pogo'].includes(swapped), 'trocou para ' + swapped); assert.strictEqual(run.veh.id, swapped); assert.strictEqual(run.swaps, 1);
  assert(Math.abs(inside * DT - CCR.CHAOS.booth.time) < 0.1, 'ficou dentro ' + inside * DT); assert(b.vx > 250 && b.vy < -350, `saída ${b.vx} ${b.vy}`); assert(!run.held && it.v === 0, 'a cabine só vale uma vez'); assert(f.has('monga') && it.broke, 'a Monga não destruiu a cabine');
  const only = new CCR.World(); only.reset(9, false); only.swapOk = false; assert.strictEqual(only.items.filter(i => i.k === 'booth').length, 0);
});
test('Monga: cada cabine arremessa numa direção sorteada, sempre para a frente e para cima', () => {
  const angles = [];
  for (let s = 1; s <= 12; s++) { const f = fly({ seed: s * 97, alt: 0, x: 6000, vx: 600, owned: ['skate', 'bmx'] }), { run, b, w } = f; b.place(6000, run.terrain.base(6000) - 31); b.vx = 600; CCR.chaos.add.booth(w, 6300);
    for (let i = 0; i < 900 && !f.has('booth-out'); i++) run.step(DT); assert(b.vx > 0 && b.vy < 0, 'para trás: ' + b.vx + ' ' + b.vy); angles.push(Math.round(Math.atan2(-b.vy, b.vx) * 180 / Math.PI)); }
  assert(Math.max(...angles) - Math.min(...angles) > 20 && angles.every(a => a > 30 && a < 75), 'ângulos ' + angles);
});

test('cabine de troca: com vários veículos, aparece em quase toda corrida longa e nunca perto de outros brinquedos', () => {
  let withBooth = 0, n = 0; for (let s = 1; s <= 12; s++) { const run = new CCR.Run(); run.start({ seed: s * 211, vehicle: 'skate', owned: ['skate', 'bmx'] }); const w = run.world; n++;
    for (let x = 0; x < 30000; x += 400) w.extendRoad(x); if (w.items.some(i => i.k === 'booth')) withBooth++; }
  assert(withBooth >= 8, 'só ' + withBooth + ' de ' + n);
});
test('pedra rolante: vem de encontro ao piloto; de frente vira bola, por cima impulsiona, acelerando é esmagada', () => {
  const f = near('rock', { vx: 0 }); f.b.place(5000, -4000); const x0 = f.it.x; f.w.update(0.5, f.run); assert(f.it.x < x0 - 60, 'não rolou');
  const a = near('rock', { vx: 700 }); until(a, () => a.has('bonk')); assert(a.has('bonk') && a.run.ballT > 0 && a.b.vy < -200 && a.b.vx > 200, 'frente');
  const c = near('rock', { vx: 0, vy: 500, up: 330 }); c.it.x = c.b.x + 90; until(c, () => c.has('rock-top')); assert(c.has('rock-top') && c.b.vy < -700, 'por cima ' + c.b.vy);
  const e = near('rock', { vx: 900 }); e.run.gas = true; until(e, () => e.has('rock')); assert(e.has('rock') && !e.has('bonk') && e.it.free, 'esmagar');
});
test('carrinho desgovernado: leva o piloto cada vez mais rápido, explode e solta no alto', () => {
  const f = near('cart', { vx: 600 }); until(f, () => f.run.held); assert.strictEqual(f.run.held.k, 'cart'); const x0 = f.b.x, v0 = f.b.vx; let n = 0, top = 0; while (f.run.held && n++ < 600) { f.run.step(DT); if (f.run.held) top = Math.max(top, f.b.vx); assert(f.b.y < f.w.terrain.height(f.b.x) - FOOT + 1, 'afundou'); }
  assert(n * DT <= CCR.CHAOS.cart.time + 0.1 && f.b.x - x0 > 700 && top > v0, `${n * DT} s, ${f.b.x - x0} px`); assert(f.has('cart-pop') && f.has('cart-out') && f.b.vy < -400 && !f.it.on);
});
test('ventilador: sopra para cima quem cai na coluna de ar, uma vez só, e não pega quem passa longe', () => {
  const f = near('fan', { vx: 0, vy: 300, up: 380 }); f.b.x = f.it.x; until(f, () => f.has('fan'), 30); assert(f.has('fan') && f.b.vy < -500, 'vy ' + f.b.vy); const n = f.ev.filter(e => e[0] === 'fan' || e === 'fan').length; f.b.place(f.it.x, f.it.y - 200); f.b.vy = 200; f.run.step(DT); assert(f.b.vy > 0, 'soprou duas vezes');
  const far = near('fan', { vx: 0, vy: 0, up: 900 }); far.b.x = far.it.x; far.run.step(DT); assert(!far.has('fan'));
});
test('socorro: se o drone some no meio do caminho, a corrida ainda termina', () => {
  const f = fly({ vx: 0, alt: 0 }), r = f.run; r.t = 60; r.sos = 2; r.sosUsed = true; assert(r.rescue()); r.drone.mode = 'off'; r.drone.wait = 1e9; r.charges = 0; let n = 0; while (!r.over && n++ < 20000) { r.charges = 0; r.step(1 / 60); } assert(r.over, 'não terminou');
});
test('gás: rodinhas quentes não matam a aceleração enquanto há fôlego', () => {
  for (const wear of [0, 1]) { const r = fly({ vx: 0, alt: 0 }).run; r.wear = wear; r.fuel = 8; assert(r.gasK > 0.8, `calor ${wear}: ${r.gasK}`); }
  const r = fly({ vx: 0, alt: 0 }).run; r.wear = 1; r.fuel = 0; assert(r.gasK < 0.01, 'quente e sem fôlego não acelera'); r.wear = 0; assert(r.gasK > 0.3);
});

test('drone a caminho: a corrida não acaba; sem fôlego, ele não é mais chamado', () => {
  const f = fly({ alt: 0, vx: 0 }), { run, b, w } = f; b.place(6000, w.terrain.base(6000) - FOOT); b.vx = b.vy = 0; run.charges = 0; run.calls = 2; run.free = 0; run.sosUsed = true;
  assert(run.callDrone()); for (let i = 0; i < 600 && run.drone.mode === 'call'; i++) { b.vx = 0; run.step(DT); } assert(!run.over && run.drone.mode === 'lift', run.drone.mode);
  const t = fly({ alt: 300 }); t.run.calls = 2; t.run.tired = true; t.run.t = C.TIRED_HI + 1; assert.strictEqual(t.run.callDrone(), false);
});

test('último fôlego: o risco ainda sobe, as buzinas só diminuem e a corrida não corta a jogada', () => {
  const go = swipe => { const f = fly({ alt: 300, vx: 300 }), { run, b } = f; run.feat = run.feat || new Set(); run.t = C.TIRED_HI + 5; run.tired = true; run.charges = 3; run.step(DT); if (swipe) assert(run.boost(0, -1)); const y = b.y; for (let i = 0; i < 40; i++) run.step(DT); return { up: y - b.y, run }; };
  const com = go(true), sem = go(false); assert(com.up > sem.up + 100, `${com.up} x ${sem.up}`); assert(!com.run.over && com.run.stopT === 0);
  com.run.charges = 9; com.run.step(DT); assert(com.run.charges <= 2, 'buzina voltou: ' + com.run.charges);
});
