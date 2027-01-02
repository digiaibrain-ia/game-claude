'use strict';
/* evolucao.test.js — o que entra em cada partida, o que está desligado, o respiro e os botões de teste do painel DEV. */
const assert = require('assert'), { CCR, play } = require('./robo'), { open } = require('./helpers');
const P = CCR.PHASES, F = CCR.phases, L3 = { wheels: 3, horns: 3, bounce: 3, aero: 3, drone: 3 };
const OFF = /^(wind|wind-pass|twister-|heist-|police-|busted|sos|rescue|trapeze-in|ferris-in|gully-|sat|junk|meteor|comet|party|constel)/;
const go = (phase, k, extra) => play(Object.assign({ seed: k * 131, vehicle: 'skate', owned: ['skate', 'pogo'], levels: L3, phase, gifts: true }, extra), 0.8);

test('evolução: cada etapa entra na partida certa', () => {
  const at = (runs, best) => F.of({ runs, best });
  assert.deepStrictEqual([0, 3, 4, 8, 9, 18, 19, 500].map(r => at(r).tier), [0, 0, 1, 1, 2, 2, 3, 3]);
  const a = at(0), b = at(4), c = at(9), d = at(19, 9999); assert(a.ring && !a.cannon && !a.space && !a.weather); assert(b.cannon && b.globe && b.cart && b.space && !b.weather); assert(c.weather && !c.booth); assert(d.booth && d.hole && !d.galaxy);
  assert(at(19, 10000).galaxy && !at(5, 20000).galaxy); assert(F.of({ runs: 0, mode: 'tudo' }).galaxy && F.of({ runs: 0, mode: 'tudo' }).booth); assert.strictEqual(F.of({ runs: 90, best: 90000, mode: 'inicio' }).tier, 0);
  assert.deepStrictEqual([1, 4, 5, 6, 10, 20].map(n => !!F.news(n)), [false, false, true, false, true, true]);
  for (const k of P.off) assert(!F.of({ mode: 'tudo' })[k], k); assert(F.on({}, 'police'), 'sem lista, tudo ligado');
});
test('evolução: nada desligado aparece, nem na fase completa; e cada etapa só mostra o que é dela', () => {
  for (const [n, no] of [[0, /^(cannon-in|globe-in|cart-in|booth-in|weather|drone-spawn|gold)$/], [5, /^(booth-in|weather|gold)$/], [12, /^(booth-in|gold)$/], [19, null]]) for (let k = 1; k <= 8; k++) {
    const r = go(n === 19 ? F.of({ mode: 'tudo' }) : F.of({ runs: n }), k, { first: n === 0 }); assert(r.ended);
    for (const e in r.ev) { if (e === 'constel' && r.ev.galaxy) continue; assert(!OFF.test(e), `partida ${n + 1}: ${e}`); assert(!no || !no.test(e), `partida ${n + 1}: ${e}`); }
  }
});
test('evolução: tudo que foi liberado aparece de verdade', () => {
  const c = {}; for (let k = 1; k <= 40; k++) { const r = play({ seed: k * 131, vehicle: 'skate', owned: ['skate', 'pogo'], levels: L3, phase: F.of({ mode: 'tudo' }) }, 0.5 + k % 5 / 10); for (const e in r.ev) c[e] = (c[e] || 0) + r.ev[e]; }
  for (const e of ['cannon-in', 'globe-in', 'booth-in', 'weather', 'drone-spawn', 'ring', 'gold']) assert(c[e] > 0, `${e}: ${JSON.stringify(c)}`);
});
test('morro: a pista inclina depois da largada e o espaço fica de pé; a descida embala; a corrida acaba', () => {
  const t = (x, alt) => CCR.tilt(x, -alt) * 180 / Math.PI; assert.strictEqual(t(-2000, 100), 0); assert(Math.abs(t(5000, 100) - CCR.TILT.deg) < 0.01 && CCR.TILT.deg >= 18); assert.strictEqual(t(5000, 9000), 0);
  let max = 0; for (let k = 1; k <= 25; k++) { const r = go(F.of({ mode: 'tudo' }), k); assert(r.ended && r.run.sank === 0); max = Math.max(max, r.run.t); } assert(max < 240, 'corrida de ' + max.toFixed(0) + ' s');
});
test('respiro: 2 a 3 grandes momentos por minuto, quase sempre com 12 s entre eles', () => {
  const BIG = { 'cannon-in': 1, 'globe-in': 1, 'cart-in': 1, 'booth-in': 1, weather: 1, lift: 1 }; let n = 0, t = 0, pairs = 0, soon = 0;
  for (let k = 1; k <= 30; k++) {
    let R = null, last = -99; const r = play({ seed: k * 131, vehicle: 'skate', owned: ['skate', 'pogo'], levels: L3, phase: F.of({ runs: 30 }), onEvent: (e, a) => { if (e === 'phase' && a === 'DRONE_ASCENT') e = 'lift'; if (!BIG[e] || !R) return; n++; if (last > -99) { pairs++; if (R.t - last < 11.9) soon++; } last = R.t; } }, 0.8, 1 / 60, x => { R = x; }); t += r.run.t;
  }
  const m = n / (t / 60); assert(m > 1.5 && m < 3.2, `${m.toFixed(1)} por minuto`); assert(soon / pairs < 0.15, `${soon} de ${pairs} cedo demais`);
});
test('painel DEV: Fase completa libera tudo, Partida 1 volta ao começo, sem botão vale a evolução', async () => {
  const save = JSON.stringify({ v: 1, runs: 6 }), g = await open({ phases: true, save });
  const r = await g.page.evaluate(() => {
    const G = __ccr, q = s => document.querySelector(s), o = {}, see = () => [G.run.feat.tier, G.run.feat.galaxy, G.run.first, q('[data-d=tudo]').getAttribute('aria-pressed'), q('[data-d=inicio]').getAttribute('aria-pressed')];
    G.dev.toggle(true); o.runs = G.store.data.runs; o.evo = see(); o.diz = q('.d-fase').textContent; const top = q('[data-d=tudo]').getBoundingClientRect(); o.alto = top.height; o.linhas = q('[data-d=tudo]').scrollWidth <= q('[data-d=tudo]').clientWidth;
    q('[data-d=tudo]').click(); o.tudo = see(); G.play(); o.jogo = see(); G.quit(); q('#b-dev').click(); if (q('#dev').hidden) q('#b-dev').click();
    q('[data-d=inicio]').click(); o.um = see(); o.guardado = JSON.parse(localStorage.getItem(CCR.telemetry.KEY)).mode; q('[data-d=inicio]').click(); o.volta = see(); return o;
  });
  assert.deepStrictEqual(r.evo, [1, false, false, 'false', 'false'], JSON.stringify(r)); assert(/partida 7/.test(r.diz) && /Na 10: correntes/.test(r.diz), r.diz); assert(r.alto >= 44 && r.linhas);
  assert.deepStrictEqual(r.tudo, [3, true, false, 'true', 'false']); assert.deepStrictEqual(r.jogo.slice(0, 3), [3, true, false]); assert.deepStrictEqual(r.um, [0, false, true, 'false', 'true']); assert.strictEqual(r.guardado, 'inicio'); assert.deepStrictEqual(r.volta, r.evo);
  assert.deepStrictEqual(g.errors, []); await g.ctx.close();
});
test('evolução: avisa a novidade, o desafio usa a etapa de quem desafiou e a corrida continuada guarda a dela', async () => {
  const g = await open({ phases: true, save: JSON.stringify({ v: 1, runs: 3 }) });
  const r = await g.page.evaluate(() => {
    const G = __ccr, o = {}; G.play(); o.antes = G.run.feat.tier; G.run.over = true; G.finish(); o.aviso = document.getElementById('aviso').textContent; o.cod = CCR.challenge.decode(G.last.code).tier;
    G.challenge = { seed: 99, dist: 500, first: false, tier: 2 }; G.play(); o.duelo = [G.run.feat.tier, !!G.run.sky]; __until((x, q) => q.phase === 'FLYING' && q.t > 6); G.meio.take(); o.guardou = G.meio.data && G.meio.data.phase.tier;
    G.inRunTest = 0; const d = JSON.parse(JSON.stringify(G.meio.data)); G.quit(); G.meio.data = d; G.resume(); o.continua = G.run.feat.tier; return o;
  });
  assert.strictEqual(r.antes, 0); assert(/Próxima partida libera: canhões/.test(r.aviso), r.aviso); assert.strictEqual(r.cod, 0); assert.deepStrictEqual(r.duelo, [2, true]); assert.strictEqual(r.guardou, 2); assert.strictEqual(r.continua, 2);
  assert.deepStrictEqual(g.errors, []); await g.ctx.close();
});
