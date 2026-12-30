'use strict';
/* brindes.test.js — baú diário, balão-presente, missões e presente de recorde. */
const assert = require('assert');
const { open } = require('./helpers');
const SEEN = { runs: 3, seen: { launch: 9, boost: 9, steer: 9, space: 9, drone: 9 } };
const start = (more, opts) => open(Object.assign({ gifts: true, save: JSON.stringify(Object.assign({}, SEEN, more)) }, opts));
const day = shift => { const d = new Date(); d.setDate(d.getDate() + shift); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const hidden = g => g.page.evaluate(() => document.getElementById('bau').hidden);
const data = g => g.page.evaluate(() => __ccr.store.data);

test('baú diário: abre uma vez por dia e credita as estrelas', async () => {
  const g = await start({}); assert.strictEqual(await hidden(g), false); await g.page.click('#b-bau'); let d = await data(g);
  assert.deepStrictEqual([d.stars, d.daily.streak, d.daily.day, await hidden(g)], [20, 1, day(0), true]);
  await g.page.reload(); await g.page.waitForFunction(() => window.__ccr && __ccr.state === 'MENU'); assert.strictEqual(await hidden(g), true); assert.deepStrictEqual(g.errors, []);
});
test('baú diário: dia seguido aumenta, falta recomeça, relógio voltado não paga e estreante não vê', async () => {
  for (const [daily, want] of [[{ day: day(-1), streak: 2 }, 40], [{ day: day(-1), streak: 7 }, 150], [{ day: day(-3), streak: 5 }, 20], [{ day: day(2), streak: 3 }, null]]) {
    const g = await start({ daily }); assert.strictEqual(await hidden(g), want === null); if (want !== null) { await g.page.click('#b-bau'); assert.strictEqual((await data(g)).stars, want); } await g.ctx.close();
  }
  const g = await start({ runs: 0 }); assert.strictEqual(await hidden(g), true);
});
test('missão: paga na hora, uma vez por corrida, e a próxima vale na seguinte', async () => {
  const g = await start({ daily: { day: day(0), streak: 1 } });
  const r = await g.page.evaluate(() => { const G = __ccr; G.play(); __until(x => x.state === 'FLYING'); G.run.comboBest = 30; __ticks(3); const a = [G.store.data.missions.combo, G.done.combo.reward]; __ticks(30); a.push(G.store.data.missions.combo); G.play(); G.run.comboBest = 30; __ticks(3); a.push(G.store.data.missions.combo, G.done.combo.goal); return a; });
  assert.deepStrictEqual(r, [1, 30, 1, 2, 8]);
});
test('balão-presente: aparece no voo, no máximo 4 por corrida, e cada prêmio entra na conta', async () => {
  const g = await start({ daily: { day: day(0), streak: 1 } });
  const r = await g.page.evaluate(() => {
    const G = __ccr; G.play(); __until(x => x.state === 'FLYING'); const run = G.run, w = run.world; w.giftWait = 0; let n = 0; while (!w.items.some(i => i.k === 'gift') && n++ < 600) G.tick(1 / 60);
    const seen = w.items.some(i => i.k === 'gift'), got = [], take = roll => { w.giftRnd = () => roll; const before = [run.charges, run.calls, run.stars]; run.openGift({ x: run.body.x, y: run.body.y }); got.push([run.charges - before[0], run.calls - before[1], run.stars - before[2]]); };
    run.charges = 1; run.wear = 0; take(0.1); run.charges = run.maxCharges; run.calls = 3; take(0.1); run.calls = 0; take(0.5); run.calls = 3; take(0.5); take(0.9);
    w.giftsMade = CCR.GIFTS.balloon.max; w.giftWait = 0; const count = w.items.filter(i => i.k === 'gift').length; __ticks(30);
    return { seen, got, extra: w.items.filter(i => i.k === 'gift').length - count };
  });
  assert(r.seen); assert(r.extra <= 0); assert.deepStrictEqual(r.got, [[3, 0, 0], [0, 0, 25], [0, 1, 0], [0, 0, 25], [0, 0, 25]]); assert.deepStrictEqual(g.errors, []);
});
test('recorde: bater a distância dá 60 estrelas; sem marca anterior batida, nada', async () => {
  for (const [best, want] of [[1, 60], [999999, 0]]) {
    const g = await start({ daily: { day: day(0), streak: 1 }, best: { distance: best } });
    const r = await g.page.evaluate(() => { const G = __ccr; G.play(); __until((x, r) => r.over, 60000); const s = G.run.summary(); __ticks(600); return { gift: G.last.gift, extra: G.store.data.stars - s.stars - Object.values(G.done).reduce((a, m) => a + m.reward, 0) }; });
    assert.deepStrictEqual(r, { gift: want, extra: want }); await g.ctx.close();
  }
});
for (const [w, h] of [[320, 568], [390, 844], [568, 320], [844, 390]]) test(`layout ${w}x${h}: baú diário cabe na tela e o botão tem 44 px`, async () => {
  const g = await start({}, { w, h }), r = await g.page.evaluate(() => { for (const a of document.getAnimations()) try { a.finish(); } catch (e) { /* infinita */ } const b = document.getElementById('b-bau').getBoundingClientRect(), c = document.querySelector('#bau .caixa').getBoundingClientRect(); return [c.left >= 0 && c.right <= innerWidth && c.top >= 0 && c.bottom <= innerHeight, b.height >= 43.5 && b.top >= 0 && b.bottom <= innerHeight]; });
  assert.deepStrictEqual(r, [true, true]);
});
