'use strict';
/* fluxos.test.js — rede de segurança dos fluxos críticos, de ponta a ponta: tela, regras e save de verdade.
   A loja do celular é de mentira, mas falha como uma de verdade: cobra e cai a rede, aprova depois, responde fora
   de ordem. Trava: os testes nunca falam com a internet (helpers.js) nem rodam com uma chave de loja preenchida. */
const assert = require('assert'), fs = require('fs'), path = require('path');
const { open, ROOT } = require('./helpers');
const SEEN = { runs: 3, seen: { launch: 9, boost: 9, steer: 9, space: 9, drone: 9 } }, SAVE = JSON.stringify(SEEN);
const data = p => p.evaluate(() => __ccr.store.data);
const disk = p => p.evaluate(() => JSON.parse(localStorage.getItem('clown-chaos-rider:v1')));
const ready = p => p.waitForFunction(() => window.__ccr && __ccr.state === 'MENU');

/* shop.mode: 'ok', 'cai' (cobra e dá erro), 'nada' (erro sem cobrar), 'analise' (aprova depois), 'lenta' (só termina com shop.finish()).
   O número da compra no recibo da hora e no histórico são diferentes, como pode acontecer na loja de verdade. */
async function shopOpen() {
  const keys = fs.readFileSync(path.join(ROOT, 'www/js/store-config.js'), 'utf8'); assert(!/(goog|appl)_\w/.test(keys), 'chave de loja preenchida: não rode os testes assim');
  const g = await open({ save: SAVE });
  await g.page.evaluate(async () => {
    const S = window.shop = { mode: 'ok', history: [], charged: 0, late: null, finish: null }, info = () => ({ allPurchasedProductIdentifiers: S.history.map(t => t.productIdentifier), nonSubscriptionTransactions: S.history.map(t => Object.assign({}, t)) });
    S.pay = id => { const n = ++S.charged; S.history.push({ productIdentifier: id, transactionIdentifier: 'rc-' + n, purchaseDate: new Date(1e12 + n * 1000).toISOString() }); return { productIdentifier: id, transactionIdentifier: 'GPA-' + n, purchaseDate: new Date(1e12 + n * 1000).toISOString() }; };
    const fail = code => Object.assign(new Error('loja'), { code });
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', nativePromise: async (plugin, method, o) => {
      if (method === 'getProducts') return { products: o.productIdentifiers.map(id => ({ identifier: id, priceString: 'R$ 1' })) };
      if (method === 'getCustomerInfo' || method === 'restorePurchases') return { customerInfo: info() };
      if (method !== 'purchaseStoreProduct') return {};
      const id = o.product.identifier;
      if (S.mode === 'nada') throw fail('10');
      if (S.mode === 'cancela') throw fail('1');
      if (S.mode === 'analise') { S.late = () => S.pay(id); throw fail('20'); }
      const transaction = S.pay(id), result = () => ({ productIdentifier: id, transaction, customerInfo: info() });
      if (S.mode === 'cai') throw fail('10');
      if (S.mode === 'lenta') return new Promise(ok => { S.finish = () => ok(result()); });
      return result();
    } };
    CCR.STORE_KEYS = { android: 'goog_teste', ios: '' }; await __ccr.iap.init();
  });
  return g;
}
const wake = p => p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); return new Promise(r => setTimeout(r, 60)); });

/* ================= compras ================= */
test('compra: cobrou e a rede caiu; tocar de novo entrega o que foi pago, sem cobrar outra vez', async () => {
  const g = await shopOpen(), r = await g.page.evaluate(async () => { shop.mode = 'cai'; const a = (await __ccr.iap.buy('pack_stars_1000')).status; shop.mode = 'ok'; const b = (await __ccr.iap.buy('pack_stars_1000')).status; await __ccr.iap.restore(); return [a, b, __ccr.store.data.stars, shop.charged]; });
  assert.deepStrictEqual(r, ['error', 'ok', 1000, 1]); assert.deepStrictEqual(g.errors, []);
});
test('compra: pagamento em análise não se perde quando a pessoa compra outra coisa antes de ele ser aprovado', async () => {
  const g = await shopOpen(); await g.page.evaluate(async () => { shop.mode = 'analise'; await __ccr.iap.buy('pack_stars_1000'); shop.mode = 'ok'; await __ccr.iap.buy('pack_gems_20'); });
  assert.strictEqual((await data(g.page)).stars, 0); await g.page.evaluate(() => { shop.late(); }); await wake(g.page);
  assert.strictEqual((await data(g.page)).stars, 1000, 'aprovado e não entregue ao voltar para o jogo'); await wake(g.page); await g.page.evaluate(() => __ccr.iap.restore()); assert.strictEqual((await disk(g.page)).stars, 1000);
});
test('compra: dois pagamentos em análise do mesmo pacote são entregues os dois, uma vez cada', async () => {
  const g = await shopOpen(); const n = await g.page.evaluate(async () => { shop.mode = 'analise'; await __ccr.iap.buy('pack_stars_1000'); const a = shop.late; await __ccr.iap.buy('pack_stars_1000'); a(); shop.late(); await __ccr.iap.restore(); await __ccr.iap.restore(); return __ccr.store.data.stars; }); assert.strictEqual(n, 2000);
});
test('compra: o jogo acorda e a pessoa toca em Restaurar enquanto a compra termina; entrega uma vez só', async () => {
  const g = await shopOpen(); await g.page.evaluate(() => { shop.mode = 'lenta'; window.first = __ccr.iap.buy('pack_stars_1000'); return new Promise(r => setTimeout(r, 40)); });
  await wake(g.page); const r = await g.page.evaluate(async () => { const other = __ccr.iap.restore(), twice = (await __ccr.iap.buy('pack_stars_1000')).status; await other; shop.finish(); const a = (await first).status; await __ccr.iap.restore(); return [twice, a, __ccr.store.data.stars, shop.charged]; });
  assert.deepStrictEqual(r, ['busy', 'ok', 1000, 1]);
});
test('compra: uma tentativa que falhou sem cobrar não vira estrela de graça na compra seguinte', async () => {
  const g = await shopOpen(); const n = await g.page.evaluate(async () => { shop.mode = 'nada'; await __ccr.iap.buy('pack_stars_1000'); shop.mode = 'ok'; await __ccr.iap.buy('pack_stars_1000'); await __ccr.iap.restore(); await __ccr.iap.restore(); return [__ccr.store.data.stars, shop.charged]; }); assert.deepStrictEqual(n, [1000, 1]);
});
test('compra: o app fecha com o pagamento no meio; a entrega acontece ao abrir de novo, mesmo num save da versão antiga', async () => {
  const g = await shopOpen(); const n = await g.page.evaluate(async () => { shop.pay('pack_stars_1000'); const G = __ccr; G.store.data = CCR.Store.clean({ runs: 3, evo: true, pending: { id: 'pack_stars_1000', had: [] } }); const iap = new CCR.IAP(G.store, window); await iap.init(); await iap.restore(); return G.store.data.stars; }); assert.strictEqual(n, 1000);
});

/* ================= progresso ================= */
test('duas abas: o que uma ganhou não é apagado pela outra', async () => {
  const g = await open({ save: SAVE }), b = await g.ctx.newPage(); await b.addInitScript(() => { window.__pauseLoop = true; window.__noAsk = window.__noGifts = true; }); await b.goto(g.page.url()); await ready(b);
  await g.page.evaluate(() => { __ccr.store.earn(500); __ccr.store.save(); }); await b.waitForTimeout(150);
  await b.evaluate(() => { __ccr.store.earn(30); __ccr.store.save(); }); await g.page.waitForTimeout(150);
  assert.strictEqual((await disk(b)).stars, 530); assert.strictEqual((await data(g.page)).stars, 530);
  assert.strictEqual(await b.evaluate(() => __ccr.store.buyVehicle('patins')), true); await g.page.waitForTimeout(150);          // já comprado na outra aba: não cobra de novo
  assert.strictEqual(await g.page.evaluate(() => __ccr.store.buyVehicle('patins')), false); assert.deepStrictEqual(g.errors, []);
});
test('fluxo principal: corre, o app fecha no meio, as estrelas ficam e só são gastas uma vez', async () => {
  const g = await open({ save: SAVE }), p = g.page, got = await p.evaluate(() => { __ccr.play(); __until((x, r) => r.stars >= 5 && r.phase === 'FLYING'); return __ccr.run.stars; });
  await p.reload(); await ready(p); assert.strictEqual((await data(p)).stars, got);
  const end = await p.evaluate(() => { __ccr.play(); __until(x => x.state === 'SHOP', 60000); const s = __ccr.last.s.stars, d = __ccr.store.data; __ccr.bank(); __ccr.bank(); return [d.stars, s, d.runs]; }); assert.deepStrictEqual([end[0], end[2]], [got + end[1], 4]);
  const buy = await p.evaluate(() => { const S = __ccr.store, d = S.data, u = CCR.UPGRADES[0].id; d.stars = S.upgradeCost(u); d.cards[u] = 99; d.gems = 99; S.save(); return [S.buyUpgrade(u), S.buyUpgrade(u), d.stars]; }); assert.deepStrictEqual(buy, [true, false, 0]);
  await p.reload(); await ready(p); assert.strictEqual((await disk(p)).stars, 0); assert.deepStrictEqual(g.errors, []);
});
test('save estragado: o jogo abre do zero e guarda uma cópia do que não conseguiu ler', async () => {
  const g = await open({ save: '{"stars":900,"runs":' }); assert.strictEqual((await data(g.page)).stars, 0); await g.page.evaluate(() => __ccr.store.save());
  assert.strictEqual(await g.page.evaluate(() => localStorage.getItem('clown-chaos-rider:v1:estragado')), '{"stars":900,"runs":'); assert.deepStrictEqual(g.errors, []);
});

/* ================= nunca confie no aparelho ================= */
test('cliente: nome, save e link com código de página não viram código nem quebram a tela', async () => {
  const evil = '<img src=x onerror=window.hack=1>', g = await open({ save: JSON.stringify(Object.assign({ tester: evil, stars: 1e99, gems: -5, vehicle: evil, purchases: [evil, 7], pending: { id: evil, had: 'x' } }, SEEN)) }), p = g.page;
  await p.evaluate(e => { __ccr.ui.askTester(); __ccr.ui.toast(e); location.hash = '#d=' + encodeURIComponent(e); __ccr.card.fromLink(); }, evil); await p.waitForTimeout(80);
  const r = await p.evaluate(() => [!!window.hack, document.querySelectorAll('img[src=x]').length, __ccr.store.data.stars <= 9999999, __ccr.store.data.gems, __ccr.store.data.vehicle, __ccr.challenge || null]); assert.deepStrictEqual(r, [false, 0, true, 0, 'skate', null]); assert.deepStrictEqual(g.errors, []);
});
test('versão da loja: com o DEV desligado o jogo abre, corre e termina sem o painel', async () => {
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'loja-')); fs.cpSync(path.join(ROOT, 'www'), tmp, { recursive: true }); const f = path.join(tmp, 'js/config.js'), src = fs.readFileSync(f, 'utf8'); assert(src.includes('CCR.DEV = true;')); fs.writeFileSync(f, src.replace('CCR.DEV = true;', 'CCR.DEV = false;'));
  const g = await open({ file: path.relative(ROOT, path.join(tmp, 'index.html')), save: SAVE });
  const r = await g.page.evaluate(() => { __ccr.play(); __ccr.draw(); const ok = __until(x => x.state === 'SHOP', 60000); __ccr.draw(); __ccr.go('MENU'); return [CCR.DEV, !!__ccr.dev, !!document.getElementById('b-dev'), document.getElementById('b-testador').hidden, ok]; });
  assert.deepStrictEqual(r, [false, false, false, true, true]); assert.deepStrictEqual(g.errors, []); fs.rmSync(tmp, { recursive: true });
});

test('página recarregada no meio da corrida: nada se perde, entra no log e dá para continuar', async () => {
  const g = await open({ save: JSON.stringify({ stars: 100, runs: 5, asked: true, tester: 'Lobo' }) }), p = g.page;
  const before = await p.evaluate(() => { __ccr.play(); __until((G, r) => r.phase === 'FLYING' && r.distance > 60); __ticks(330); const r = __ccr.run; r.gain(50, 0, 0); window.dispatchEvent(new Event('pagehide')); return { d: r.distance, s: r.stars, over: r.over, purse: __ccr.store.data.stars }; });
  assert(!before.over && before.purse === 100 + before.s); await p.reload(); await p.waitForFunction(() => window.__ccr && window.__ccr.state === 'MENU');
  const menu = await p.evaluate(() => ({ text: document.getElementById('b-meio').textContent, shown: !document.getElementById('b-meio').hidden, runs: __ccr.dev.log.runs.map(r => [r.fim, r.d]), purse: __ccr.store.data.stars, log: CCR.LOG.texto() }));
  assert(menu.shown && /Continuar corrida/.test(menu.text)); assert.deepStrictEqual(menu.runs, [['interrompida', before.d]]); assert.strictEqual(menu.purse, before.purse); assert(/Corrida interrompida/.test(menu.log));
  await p.click('#b-meio'); const back = await p.evaluate(() => { __ticks(30); const r = __ccr.run; return { st: __ccr.state, d: r.distance, s: r.stars, runs: __ccr.dev.log.runs.length }; }); assert(back.st === 'FLYING' && back.d >= before.d && back.s >= before.s && back.runs === 0, JSON.stringify(back));
  const end = await p.evaluate(() => { __until((G, r) => G.state === 'SHOP'); return { purse: __ccr.store.data.stars, s: __ccr.last.s.stars, runs: __ccr.dev.log.runs.map(r => r.fim), left: localStorage.getItem('clown-chaos-rider:meio') }; });
  assert(end.runs.length === 1 && end.runs[0] !== 'interrompida' && end.left === null, JSON.stringify(end)); assert(end.purse >= 100 + end.s, 'estrelas perdidas ou contadas duas vezes: ' + JSON.stringify(end)); assert.deepStrictEqual(g.errors, []);
});
test('guarda da corrida estragada ou velha é ignorada; começar outra apaga a guardada', async () => {
  const g = await open({ save: JSON.stringify({ runs: 5 }) }), p = g.page; await p.evaluate(() => localStorage.setItem('clown-chaos-rider:meio', '{"v":1,"when":1,"run":{}}')); await p.reload(); await p.waitForFunction(() => window.__ccr && window.__ccr.state === 'MENU');
  const r = await p.evaluate(() => { const hid = document.getElementById('b-meio').hidden; __ccr.play(); __until((G, x) => x.phase === 'FLYING'); __ticks(330); const kept = !!localStorage.getItem('clown-chaos-rider:meio'); __ccr.quit(); return { hid, kept, after: localStorage.getItem('clown-chaos-rider:meio'), again: document.getElementById('b-meio').hidden }; });
  assert.deepStrictEqual(r, { hid: true, kept: true, after: null, again: true }); assert.deepStrictEqual(g.errors, []);
});

test('menu com corrida guardada cabe nas telas pequenas, em pé e deitadas', async () => {
  const g = await open({ save: JSON.stringify({ runs: 5, asked: true, tester: 'Lobo' }) }), p = g.page; await p.evaluate(() => { __ccr.play(); __until((G, r) => r.phase === 'FLYING'); __ccr.meio.take(); }); await p.reload(); await p.waitForFunction(() => window.__ccr && window.__ccr.state === 'MENU');
  for (const [w, h] of [[320, 568], [360, 640], [390, 844], [568, 320], [667, 375], [844, 390]]) {
    await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(700);
    const bad = await p.evaluate(() => { const R = [...document.querySelectorAll('#menu button')].filter(e => e.offsetParent && e.id !== 'b-nariz').map(e => { const r = e.getBoundingClientRect(); return { id: e.id || e.className, l: r.left, t: r.top, r: r.right, b: r.bottom, over: e.scrollWidth > e.clientWidth + 1 }; }), out = [];
      R.forEach((a, i) => { if (a.l < -1 || a.t < -1 || a.r > innerWidth + 1 || a.b > innerHeight + 1 || a.over) out.push(a); for (const c of R.slice(i + 1)) if (Math.min(a.r, c.r) - Math.max(a.l, c.l) > 1 && Math.min(a.b, c.b) - Math.max(a.t, c.t) > 1) out.push([a.id, c.id]); }); return out; });
    assert.deepStrictEqual(bad, [], w + 'x' + h);
  }
});
