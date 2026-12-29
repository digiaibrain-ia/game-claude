'use strict';
/* loja.test.js — Loja VIP: simulação no navegador e, com uma ponte nativa de mentira, o
   caminho do aplicativo (RevenueCat). Não substitui o teste num aparelho com a loja de verdade. */
const assert = require('assert');
const { open } = require('./helpers');
const SEEN = { runs: 3, seen: { launch: 9, boost: 9, steer: 9, space: 9, drone: 9 } };
const data = g => g.page.evaluate(() => __ccr.store.data);
const buy = async (g, id, yes) => { await g.page.click(`.pacote[data-id=${id}]`); await g.page.click(yes === false ? '#b-desistir' : '#b-pagar'); await g.page.waitForFunction(() => !__ccr.iap.busy); };

test('loja: abre pelo menu e pela oficina, fecha e volta para onde estava', async () => {
  const g = await open({ save: JSON.stringify(SEEN) }), shown = () => g.page.evaluate(() => ['menu', 'oficina', 'loja'].filter(i => !document.getElementById(i).hidden));
  await g.page.click('#b-loja'); assert.deepStrictEqual(await shown(), ['loja']); await g.page.keyboard.press('Escape'); assert.deepStrictEqual(await shown(), ['menu']);
  await g.page.click('#b-oficina'); await g.page.click('#b-loja2'); assert.deepStrictEqual(await shown(), ['loja']); await g.page.click('#b-fecha-loja'); assert.deepStrictEqual(await shown(), ['oficina']);
  assert.strictEqual(await g.page.locator('.pacote').count(), 5); assert.deepStrictEqual(g.errors, []);
});
test('loja simulada: cancelar não entrega; o baú credita 1.000 a cada compra e fica salvo', async () => {
  const g = await open({ save: JSON.stringify(SEEN) }); await g.page.click('#b-loja');
  await buy(g, 'pack_stars_1000', false); assert.strictEqual((await data(g)).stars, 0);
  await buy(g, 'pack_stars_1000'); await buy(g, 'pack_stars_1000'); assert.strictEqual((await data(g)).stars, 2000);
  await g.page.reload(); await g.page.waitForFunction(() => window.__ccr && __ccr.state === 'MENU'); assert.strictEqual((await data(g)).stars, 2000);
});
test('loja simulada: Passe Livre liga isPremium; Drone Turbo dá 500 uma vez só', async () => {
  const g = await open({ save: JSON.stringify(SEEN) }); await g.page.click('#b-loja');
  await buy(g, 'remove_ads'); await buy(g, 'pack_drone_pro'); let d = await data(g); assert.deepStrictEqual([d.isPremium, d.dronePro, d.stars], [true, true, 500]);
  await g.page.click('.pacote[data-id=pack_drone_pro]'); d = await data(g); assert.strictEqual(d.stars, 500); assert(await g.page.evaluate(() => document.getElementById('l-sim').hidden), 'ofereceu de novo o que já é seu');
});
test('loja simulada: restaurar devolve os itens permanentes sem dar estrelas de novo', async () => {
  const g = await open({ save: JSON.stringify(SEEN) }); await g.page.click('#b-loja'); await buy(g, 'remove_ads'); await buy(g, 'pack_drone_pro');
  const r = await g.page.evaluate(async () => { Object.assign(__ccr.store.data, { isPremium: false, dronePro: false, stars: 0, purchases: [] }); const r = await __ccr.ui.restore(); return [r.status, r.restored.length, __ccr.store.data.isPremium, __ccr.store.data.dronePro, __ccr.store.data.stars, (await __ccr.ui.restore()).status]; });
  assert.deepStrictEqual(r, ['ok', 2, true, true, 0, 'none']);
});
test('drone turbo: passa mais vezes e dá um chamado grátis por corrida, sem gastar o guardado', async () => {
  const g = await open({ save: JSON.stringify(Object.assign({ calls: 1 }, SEEN)) }), run = pro => g.page.evaluate(pro => { const G = __ccr; G.quit(); G.store.data.dronePro = pro; G.store.data.calls = 1; G.play(); __until(x => x.state === 'FLYING'); const r = G.run; r.lifts = 0; G.run.world.airRnd = () => 0.5; const wait = r.droneWait(1), left = r.callsLeft; r.callDrone(); __ticks(2); G.bank(); return { wait, left, kept: G.store.data.calls }; }, pro);
  const no = await run(false), yes = await run(true); assert.strictEqual(no.left, 1); assert.strictEqual(yes.left, 2); assert.strictEqual(no.kept, 0); assert.strictEqual(yes.kept, 1); assert(Math.abs(yes.wait / no.wait - 0.65) < 1e-9, `${yes.wait} / ${no.wait}`);
});

/* ================= aplicativo (ponte nativa de mentira) ================= */
const native = (g, opts) => g.page.evaluate(async opts => {
  const calls = [], shop = { history: [], owned: [], next: opts.next || 'ok', n: 0 }, info = () => ({ customerInfo: { allPurchasedProductIdentifiers: shop.owned.slice(), nonSubscriptionTransactions: shop.history.slice() } });
  const pay = id => { shop.history.push({ productIdentifier: id, transactionIdentifier: 'tx' + (++shop.n), purchaseDate: new Date().toISOString() }); shop.owned.push(id); };
  window.shop = shop; window.calls = calls; window.pay = pay;
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', nativePromise: async (plugin, method, o) => {
    calls.push(method);
    if (method === 'getProducts') return { products: o.productIdentifiers.map(id => ({ identifier: id, priceString: 'US$ 1.00', productCategory: 'NON_SUBSCRIPTION' })) };
    if (method === 'purchaseStoreProduct') { const id = o.product.identifier; if (shop.next === 'cancel') throw Object.assign(new Error('x'), { code: '1' }); if (shop.next === 'morre') { pay(id); throw Object.assign(new Error('rede'), { code: '10' }); } pay(id); return { transaction: shop.history[shop.history.length - 1] }; }
    if (method === 'getCustomerInfo' || method === 'restorePurchases') return info();
    return {};
  } };
  CCR.STORE_KEYS = { android: opts.key === undefined ? 'goog_teste' : opts.key, ios: '' };
  __ccr.ui.openStore(); await __ccr.iap.init(); __ccr.ui.refreshStore();
}, opts || {});

test('aplicativo sem chave: a loja fecha e nunca simula', async () => {
  const g = await open({ save: JSON.stringify(SEEN) }); await native(g, { key: '' });
  const r = await g.page.evaluate(async () => [__ccr.iap.mode, (await __ccr.ui.purchase('pack_stars_1000')).status, __ccr.store.data.stars, document.getElementById('l-sim').hidden, window.calls.length]); assert.deepStrictEqual(r, ['off', 'off', 0, true, 0]);
});
test('aplicativo: usa o preço da loja, entrega o que foi pago e nada quando cancela', async () => {
  const g = await open({ save: JSON.stringify(SEEN) }); await native(g);
  assert.strictEqual(await g.page.locator('.pacote .tk-b').first().textContent(), 'US$ 1.00');
  const r = await g.page.evaluate(async () => { const out = []; for (const next of ['cancel', 'ok', 'ok']) { shop.next = next; out.push((await __ccr.iap.buy('pack_stars_1000')).status, __ccr.store.data.stars, __ccr.store.data.pending); } return out; });
  assert.deepStrictEqual(r, ['cancel', 0, null, 'ok', 1000, null, 'ok', 2000, null]);
});
test('aplicativo: compra paga mas interrompida é entregue depois, uma vez só', async () => {
  const g = await open({ save: JSON.stringify(SEEN) }); await native(g, { next: 'morre' });
  const r = await g.page.evaluate(async () => { pay('pack_stars_1000'); const first = (await __ccr.iap.buy('pack_stars_1000')).status, before = __ccr.store.data.stars; await __ccr.iap.restore(); const after = __ccr.store.data.stars; await __ccr.iap.restore(); return [first, before, after, __ccr.store.data.stars, __ccr.store.data.pending]; });
  assert.deepStrictEqual(r, ['error', 0, 1000, 1000, null]);
});
test('aplicativo: aparelho novo restaura os permanentes e não recredita estrelas', async () => {
  const g = await open({ save: JSON.stringify(SEEN) }); await native(g);
  const r = await g.page.evaluate(async () => { pay('pack_stars_1000'); pay('pack_drone_pro'); const r = await __ccr.iap.restore(); return [r.status, __ccr.store.data.dronePro, __ccr.store.data.isPremium, __ccr.store.data.stars, window.calls.includes('restorePurchases')]; });
  assert.deepStrictEqual(r, ['ok', true, false, 0, true]);
});

test('loja simulada: diamantes e baú de cartas entram no saldo a cada compra', async () => {
  const g = await open({ save: JSON.stringify(SEEN) }); await g.page.click('#b-loja'); const before = await data(g);
  await buy(g, 'pack_gems_20'); await buy(g, 'pack_cards'); await buy(g, 'pack_gems_20'); const d = await data(g);
  assert.strictEqual(d.gems, before.gems + 40); for (const k in d.cards) assert.strictEqual(d.cards[k], before.cards[k] + 10, k); assert.deepStrictEqual(g.errors, []);
});
