'use strict';
/* pecas.test.js — peças que mudam de visual nos níveis 10, 20 e 30 e o próximo passo no menu. */
const assert = require('assert'), { open } = require('./helpers');
const SEEN = { launch: 9, boost: 9, steer: 9, space: 9, drone: 9, gas: 9, cannon: 9 };
const save = (lv, o) => JSON.stringify(Object.assign({ evo: true, runs: 3, stars: 99999, gems: 50, cards: { wheels: 50, horns: 50, bounce: 50, aero: 50, drone: 50 }, levels: { wheels: lv, horns: lv, bounce: lv, aero: lv, drone: lv }, best: { distance: 100 }, owned: ['patins', 'monociclo', 'bmx', 'snowboard', 'pogo'], seen: SEEN }, o));

test('peças: o patamar muda só nos níveis 10, 20 e 30, e a classe só com todas', async () => {
  const g = await open({ save: save(0) }), r = await g.page.evaluate(() => { const L = n => ({ wheels: n, horns: n, bounce: n, aero: n, drone: n }), t = n => CCR.tiers(L(n)).wheels; return { t: [0, 9, 10, 19, 20, 29, 30].map(t), rank: [CCR.gear.rank(CCR.tiers(L(9))), CCR.gear.rank(CCR.tiers(L(10))), CCR.gear.rank(CCR.tiers(Object.assign(L(30), { aero: 9 }))), CCR.gear.rank(CCR.tiers(L(30)))], names: Object.values(CCR.PARTS).every(p => p.length === 3), same: Object.keys(CCR.PARTS).join() === CCR.UPGRADES.map(u => u.id).join() }; });
  assert.deepStrictEqual(r, { t: [0, 0, 1, 1, 2, 2, 3], rank: ['', 'Acrobático', '', 'Lendário'], names: true, same: true });
});
test('peças: cada patamar muda o desenho em todos os veículos e personagens, sem erro', async () => {
  const g = await open({ save: save(0) }), r = await g.page.evaluate(() => {
    const out = []; const cv = document.createElement('canvas'); cv.width = cv.height = 240; const c = cv.getContext('2d', { willReadFrequently: true });
    for (const ch of ['palhaco', 'palhaca']) for (const v of CCR.VEHICLES) { const seen = new Set(); for (let n = 0; n < 4; n++) { const R = new CCR.sprites.Rider(ch, v.id); R.t = 1; R.tiers = { wheels: n, horns: n, bounce: n, aero: n, drone: n }; R.update(1 / 60, { vx: 500, vy: 0, a: 0, w: 0, ground: true, mode: 'ride' }); R.t = 1; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 240, 240); c.translate(120, 130); c.scale(2, 2); R.draw(c); let h = 0; const d = c.getImageData(0, 0, 240, 240).data; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] + d[i + 1] * 3 + d[i + 3]) >>> 0; seen.add(h); } out.push(seen.size); } return out; });
  assert(r.length === 12 && r.every(n => n === 4), r.join()); assert.deepStrictEqual(g.errors, []);
});
test('peças: chegar ao nível 10 avisa, muda o palhaço na hora e atualiza a vitrine', async () => {
  const g = await open({ save: save(9) }), r = await g.page.evaluate(() => { const G = __ccr; G.go('SHOP'); const before = G.rider.tiers.wheels, box = () => document.querySelector('#o-pecas .fila small').textContent, a = box(), tip = document.querySelector('#o-pecas p').textContent; G.ui.buy('wheels'); return { before, after: G.rider.tiers.wheels, a, b: box(), tip, say: document.getElementById('aviso').textContent }; });
  assert.deepStrictEqual(r, { before: 0, after: 1, a: '9/10', b: '10/20', tip: 'Rodas Neon: falta 1 nível', say: 'Peça nova: Rodas Neon!' }); assert.deepStrictEqual(g.errors, []);
});
test('próximo passo: o menu diz o que já dá para melhorar ou exatamente quanto falta', async () => {
  const goal = async s => { const g = await open({ save: s }), t = await g.page.locator('#m-meta').textContent(); await g.ctx.close(); return t; };
  const c = n => ({ wheels: n, horns: 0, bounce: 0, aero: 0, drone: 0 });
  assert.strictEqual(await goal(save(0, { runs: 0 })), ''); assert.strictEqual(await goal(save(0)), 'Já dá para melhorar: Rodinhas'); assert.strictEqual(await goal(save(9)), 'Peça nova pronta: Rodas Neon'); assert.strictEqual(await goal(save(1, { cards: c(1) })), 'Falta 1 carta: Rodinhas'); assert.strictEqual(await goal(save(30)), 'Tudo no máximo!'); assert(/^Faltam \d+ estrelas: /.test(await goal(save(1, { stars: 0 }))));
});
