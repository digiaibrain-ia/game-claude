'use strict';
/* replay.test.js — "Ver replay": escolhe o melhor momento, reencena e devolve tudo ao lugar. */
const assert = require('assert'), { open } = require('./helpers');
const SAVE = JSON.stringify({ stars: 77, runs: 5, best: { distance: 100, altitude: 50, combo: 1, stars: 5 }, seen: { cannon: 9 } });
const race = g => g.page.evaluate(() => { __ccr.play(); __until(x => x.state === 'SHOP', 60000); });

test('replay: aparece depois da corrida, passa sozinho em volta do momento e não muda nada no fim', async () => {
  const g = await open({ save: SAVE }); assert.strictEqual(await g.page.evaluate(() => { __ccr.go('SHOP'); const h = document.getElementById('b-replay').hidden; __ccr.go('MENU'); return h; }), true, 'sem corrida, sem replay');
  await race(g); await g.page.waitForTimeout(420); const pic = () => g.page.evaluate(() => { const G = __ccr, r = G.run; return JSON.stringify([G.state, r.body.x, r.body.y, r.distance, r.stars, r.world.items.length, r.world.planets.length, r.terrain.ramps.length, r.over, r.veh.id, G.store.data, G.tally, G.last.s]); });
  await g.page.evaluate(() => { __ccr.ui.endCount(); __ticks(30); }); const before = await pic(), b = await g.page.locator('#b-replay').boundingBox(); await g.tap(b.x + b.width / 2, b.y + b.height / 2); await g.page.waitForTimeout(80);
  const s = await g.page.evaluate(() => { const G = __ccr, R = G.replay, xs = [], out = { on: R.on, shop: document.getElementById('oficina').hidden, len: R.clip.frames[R.clip.frames.length - 1].t - R.clip.frames[0].t }; let loops = 0, last = R.pos; for (let i = 0; i < 1100; i++) { G.tick(1 / 60); if (i % 40 === 0) { G.draw(); xs.push(G.run.body.x); } if (R.pos < last) loops++; last = R.pos; } out.moved = Math.max(...xs) - Math.min(...xs); out.loops = loops; return out; });
  assert(s.on && s.shop && s.len > 1.2 && s.len < 5.6, JSON.stringify(s)); assert(s.moved > 100, 'parado: ' + s.moved); assert(s.loops >= 1, 'não recomeçou');
  const f = await g.page.locator('#b-replay-fecha').boundingBox(); assert(f.height >= 44 && f.width >= 44); await g.tap(f.x + f.width / 2, f.y + f.height / 2); await g.page.waitForTimeout(80);
  assert.deepStrictEqual(JSON.parse(await pic()), JSON.parse(before)); assert(await g.page.locator('#oficina').isVisible()); assert.deepStrictEqual(g.errors, []);
});
test('replay: fica com o acontecimento mais raro, não com o último', async () => {
  const g = await open({ save: SAVE }), r = await g.page.evaluate(() => { const G = __ccr, R = G.replay; G.play(); __until(x => x.state === 'FLYING'); __ticks(150); G.run.emit('comet', G.run.body.x, G.run.body.y); const at = R.t; __ticks(300); G.run.emit('tramp', G.run.body.x, G.run.body.y, 1000); __until(x => x.state === 'SHOP', 60000); return { at, got: R.clip.at, w: R.best.w }; });
  assert(r.w >= 8 && r.got >= r.at - 0.01, JSON.stringify(r)); assert.deepStrictEqual(g.errors, []);
});
test('replay: Escape fecha, jogar de novo limpa e o robô não grava', async () => {
  const g = await open({ save: SAVE }); await race(g); await g.page.evaluate(() => { __ccr.replay.open(); __ticks(20); }); await g.page.keyboard.press('Escape'); assert.deepStrictEqual(await g.page.evaluate(() => [__ccr.replay.on, __ccr.state, __ccr.paused]), [false, 'SHOP', false]);
  await g.page.evaluate(() => { __ccr.replay.open(); __ticks(20); __ccr.play(); __ticks(90); }); assert.deepStrictEqual(await g.page.evaluate(() => [__ccr.replay.on, __ccr.state, __ccr.replay.clip === null, __ccr.run.over, document.getElementById('replay').hidden]), [false, 'LAUNCH', true, false, true]);
  assert.strictEqual(await g.page.evaluate(() => { __ccr.quit(); __ccr.play(true); __ticks(200); return __ccr.replay.frames.length; }), 0); assert.deepStrictEqual(g.errors, []);
});
test('replay: reencena corridas variadas (chão, brinquedos e espaço) sem erro', async () => {
  await Promise.all([3, 8, 21].map(async seed => { const g = await open({ save: SAVE, seed }); await g.page.evaluate(() => { const G = __ccr; G.play(); const bot = new CCR.AutoPlayer(G.run, 5, 1); let n = 0; while (G.state !== 'SHOP' && n++ < 40000) { if (!G.run.over) bot.step(1 / 60); G.tick(1 / 60); } G.replay.open(); for (let i = 0; i < 700; i++) { G.tick(1 / 60); if (i % 25 === 0) G.draw(); } G.replay.close(); G.tick(1 / 60); G.draw(); G.play(); __ticks(120); G.draw(); }); assert.deepStrictEqual(g.errors, [], 'semente ' + seed); await g.ctx.close(); }));
});
