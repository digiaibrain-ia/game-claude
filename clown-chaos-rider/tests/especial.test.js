'use strict';
/* especial.test.js — socorro do drone, canhão dourado, Galáxia e caderno do jogador. */
const assert = require('assert'), { CCR, play } = require('./robo'), { open } = require('./helpers');
const DT = 1 / 60, { FOOT } = CCR.physics;

/* Uma corrida já no asfalto, parada, pronta para acabar. */
function stalled(t) {
  const ev = [], run = new CCR.Run((e, ...a) => ev.push(e)); run.start({ seed: 9 }); const w = run.world; run.phase = 'FLYING'; run.started = true; run.t = t; run.goldDone = true; run.drone.wait = 1e9; w.airWait = w.skyWait = 1e9; while (w.items.length) w.drop(w.items.length - 1); w.cursor = w.waveX = w.sosWait = w.ticketWait = 1e9; w.terrain.ramps.length = 0; run.charges = 0;
  run.body.place(6000, w.terrain.base(6000) - FOOT); ev.length = 0;
  return { run, ev, until: (f, max) => { let n = 0; while (!f() && n++ < (max || 1200)) { run.body.vx = run.over || run.sos > 0 || !run.drone.rescue ? 0 : run.body.vx; run.step(DT); } return f(); } };
}

test('socorro: no fim aparece a chance; sem toque acaba em 3 s', () => {
  const f = stalled(30); assert(f.until(() => f.run.sos > 0), 'não ofereceu'); const t = f.run.t; assert(!f.run.over); assert(f.until(() => f.run.over)); assert(Math.abs(f.run.t - t - 3) < 0.1, 'durou ' + (f.run.t - t)); assert(!f.run.rescue(), 'tarde demais');
  const early = stalled(2); assert(early.until(() => early.run.over)); assert(!early.ev.includes('sos'), 'corrida curtíssima não tem socorro');
});
test('socorro: tocando, o drone leva de volta ao ar com buzinas; só uma vez', () => {
  for (const how of ['rescue', 'boost', 'callDrone']) {
    const f = stalled(30), { run } = f; f.until(() => run.sos > 0); assert(how === 'boost' ? run.boost(1, -1) : run[how](), how);
    let top = 0, n = 0; while (!(f.ev.includes('boom')) && n++ < 900) { run.step(DT); top = Math.max(top, run.altitude); assert(!run.over, 'acabou no meio do socorro'); }
    assert(f.ev.includes('grab') && f.ev.includes('boom'), how); assert.strictEqual(run.phase, 'FLYING'); assert(run.charges >= 3 && run.body.vx > 500 && top > 150 && top < 900, `${run.charges} ${run.body.vx | 0} ${top | 0}`);
    run.body.place(run.body.x, run.terrain.base(run.body.x) - FOOT); run.charges = 0; f.until(() => run.over); assert.strictEqual(f.ev.filter(e => e === 'sos').length, 1);
  }
});
test('Galáxia: canhão dourado é raro, leva lá, dura 18 s, paga e devolve ao jogo', () => {
  let saw = 0, went = 0; const K = CCR.galaxy.G;
  for (let s = 1; s <= 60; s++) {
    const run = new CCR.Run(); const ev = []; let inT = 0, gems = 0, stars = 0, used = 0; run.emit = (e, a, b) => { ev.push(e); if (e === 'galaxy') inT = run.t; if (e === 'galaxy-end') { used = run.t - inT; stars = a; gems = b; } };
    run.start({ seed: s * 131, levels: { wheels: 3, horns: 3, bounce: 3, aero: 3, drone: 3 } }); const bot = new CCR.AutoPlayer(run, s, 1); let n = 0, charges = null;
    while (!run.over && n++ < 40000) { bot.step(DT); run.step(DT); if (run.galaxy) { assert.strictEqual(run.points % K.mult, 0); if (charges === null) charges = run.charges; assert(run.charges >= charges, 'gastou buzina na Galáxia'); assert(Math.abs(run.body.y - K.y) < K.half + 500, 'fugiu da faixa: ' + run.body.y); assert(!run.over); } }
    assert(run.over, 'não terminou ' + s); assert(ev.filter(e => e === 'galaxy').length <= 1); if (ev.includes('gold')) saw++;
    if (ev.includes('galaxy')) { went++; assert(Math.abs(used - K.time) < 0.3, 'durou ' + used); assert(stars > 30, 'rendeu pouco: ' + stars); assert(!run.galaxy && !run.world.items.some(i => i.k === 'gem'), 'sobrou diamante'); }
  }
  assert(saw > 15 && saw < 40 && went > saw * 0.6, `viu ${saw}, entrou ${went} de 60`);
});
test('Galáxia: a primeira corrida da vida não tem canhão dourado', () => { for (let s = 1; s <= 8; s++) { const r = play({ seed: s * 5, first: true }, 0.6); assert(!r.ev.gold); } });
test('caderno: conta a partida, mede quanto demorou para jogar de novo e não cresce sem limite', () => {
  const L = new CCR.PlayLog(); L.on = true; L.save = () => {}; const run = { veh: { id: 'skate' }, levels: { wheels: 2 }, t: 30, distance: 500, maxAlt: 90, stars: 12 };
  for (let i = 0; i < 40; i++) { L.start(run, i * 40000); for (const e of ['boost', 'boost', 'ring', 'nada']) L.event(e); for (let k = 0; k < 60; k++) L.frame(k ? 1 / 60 : 0.1); L.end('parou', i * 40000 + 30000); }
  assert.strictEqual(L.runs.length, CCR.PlayLog.KEEP); const r = L.runs[0]; assert.deepStrictEqual([r.c, r.fim, r.nivel, r.volta, r.lentos], [{ riscos: 2, 'aro de fogo': 1 }, 'parou', 2, 10, 1]);
  const text = L.report('390x844'); for (const w of ['log do jogador', 'Partidas: 30', 'Quis jogar de novo', 'riscos 2', 'voltou em 10 s']) assert(text.includes(w), w + '\n' + text);
});
test('jogo: botão de socorro na tela, um toque salva; gravação do jogador de ponta a ponta', async () => {
  const g = await open({ save: JSON.stringify({ runs: 5, stars: 10 }) }), p = g.page, q = s => p.evaluate(s => document.querySelector(s).click(), s);
  await q('#b-dev'); await q('[data-d=grava]'); await q('[data-d=fecha]'); assert.strictEqual(await p.evaluate(() => document.querySelector('#b-dev span').textContent), 'REC');
  await p.evaluate(() => { __ccr.play(); __until((x, r) => r.phase === 'FLYING'); const r = __ccr.run; r.goldDone = true; r.t = 30; r.charges = 0; r.drone.wait = 1e9; r.world.airWait = r.world.skyWait = 1e9; __until((x, r) => { if (!(r.sos > 0)) { r.body.vx = 0; if (r.body.y < r.terrain.base(r.body.x) - 40) r.body.place(r.body.x, r.terrain.base(r.body.x) - 30); } return r.sos > 0; }); __ticks(2); });
  const b = await p.locator('#b-sos').boundingBox(); assert(b && b.height >= 60 && Math.abs(b.x + b.width / 2 - 195) < 12, 'botão ausente ou fora do centro: ' + JSON.stringify(b)); await g.tap(b.x + b.width / 2, b.y + b.height / 2);
  assert.deepStrictEqual(await p.evaluate(() => { __ticks(5); return [__ccr.run.sos, __ccr.run.drone.rescue, document.getElementById('b-sos').hidden, __ccr.run.over]; }), [0, true, true, false]);
  await p.evaluate(() => { __until(x => x.state === 'SHOP', 60000); __ccr.play(); __ticks(200); __ccr.quit(); });
  await q('#b-dev'); await q('[data-d=log]'); const text = await p.evaluate(() => document.querySelector('.d-texto').value); for (const w of ['Partidas: 2', 'socorro aceito 1', 'fim: parou', 'fim: saiu', 'Quis jogar de novo: 1 vezes', 'voltou em']) assert(text.includes(w), w + '\n' + text); assert.deepStrictEqual(g.errors, []);
});
test('jogo: a Galáxia desenha sem erro, com contagem, e volta', async () => {
  const g = await open({ save: JSON.stringify({ runs: 5 }) });
  const r = await g.page.evaluate(() => { const G = __ccr; G.play(); __until((x, r) => r.phase === 'FLYING'); CCR.galaxy.enter(G.run); __ticks(120); G.draw(); const a = [G.state, !!G.run.galaxy, G.run.points]; __until((x, r) => !r.galaxy, 2000); __ticks(30); G.draw(); return a.concat([G.state, !!G.run.world.field]); });
  assert.deepStrictEqual(r, ['SPACE_PINBALL', true, 3, 'SPACE_PINBALL', true]); assert.deepStrictEqual(g.errors, []);
});
