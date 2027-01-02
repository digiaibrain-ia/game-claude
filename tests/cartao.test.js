'use strict';
/* cartao.test.js — cartão da corrida, desafio "mesma pista" e número da versão. */
const assert = require('assert'), fs = require('fs'), path = require('path');
const { CCR, play } = require('./robo'), { open, ROOT } = require('./helpers'), CH = CCR.challenge;
const SEEN = { launch: 9, boost: 9, steer: 9, space: 9, drone: 9, gas: 9, cannon: 9 }, SAVE = JSON.stringify({ runs: 3, stars: 50, best: { distance: 100 }, seen: SEEN });

test('desafio: o código volta igual, some erro de digitação e se acha no meio da mensagem', () => {
  const r = CCR.math.rng(9);
  for (let i = 0; i < 400; i++) {
    const q = { seed: Math.floor(r() * 4294967296) >>> 0, dist: Math.floor(r() * 60000), first: r() < 0.5, tier: Math.floor(r() * 4) }, code = CH.encode(q); assert(/^[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/.test(code)); assert.deepStrictEqual(CH.decode(code), q);
    assert.deepStrictEqual(CH.decode(`Fiz 3.200 m no Clown Chaos Rider! Sobreviveu a 2 vacas. Código: ${code.toLowerCase()} vem!`), q);
  }
  const good = CH.encode({ seed: 123456, dist: 4000, first: false }); let pass = 0; for (let i = 0; i < 14; i++) for (const x of '0123456789ABCDEFGHJKMNPQRSTVWXYZ') { if (good[i] === '-' || good[i] === x) continue; if (CH.decode(good.slice(0, i) + x + good.slice(i + 1))) pass++; } assert(pass < 20, 'letras trocadas aceitas: ' + pass + ' de 372');
  for (const bad of [null, '', 'oi', 'ABCD-EFGH', 'UUUU-UUUU-UUUU', '<img src=x>', '0000 0000 0000 0000']) CH.decode(bad); assert.strictEqual(CH.decode('Clown Chaos Rider'), null);
});
test('desafio: a mesma semente dá a mesma pista para jogadores diferentes', () => {
  const road = (skill, veh, lv) => { const got = []; const run = new CCR.Run(); run.start({ seed: 777, vehicle: veh, levels: { wheels: lv, horns: lv }, owned: [veh] }); run.world.extendRoad(30000); for (const it of run.world.items) if (/ramp|cannon|tent|cone|ferris|globe|hydrant/.test(it.k)) got.push(it.k + Math.round(it.x)); return got.join(); };
  const a = road(0, 'skate', 0); assert(a.length > 100); assert.strictEqual(a, road(1, 'bmx', 5));
});
test('selo: fala do que aconteceu, no singular e no plural', () => {
  assert.strictEqual(CH.seal({ hydrant: 1, cow: 2 }, 10), 'Sobreviveu a 2 vacas e 1 hidrante'); assert.strictEqual(CH.seal({ push: 9 }, 10), 'Caiu de nariz no chão'); assert.strictEqual(CH.seal({}, 0), 'Nem saiu do lugar');
});
test('versão: a mesma no jogo, no app e no histórico, e visível no menu e na pausa', async () => {
  const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8'), v = CCR.VERSION; assert(/^\d+\.\d+\.\d+$/.test(v)); assert.strictEqual(JSON.parse(read('package.json')).version, v);
  assert(read('CHANGELOG.md').includes(`## ${v} (${CCR.VERSION_DATE})`), 'falta anotar no CHANGELOG.md'); assert(read('clown-chaos-rider.html').includes(`<meta name="version" content="${v}">`)); assert.deepStrictEqual(Array.from(read('ios/App/App.xcodeproj/project.pbxproj').matchAll(/MARKETING_VERSION = ([^;]+);/g), m => m[1]), [v, v]);
  const g = await open({ save: SAVE }); assert(await g.page.locator('#menu .versao').isVisible()); assert.strictEqual(await g.page.locator('#menu .versao').textContent(), 'v' + v);
  await g.page.evaluate(() => { __ccr.play(); __ticks(5); __ccr.pause(true); }); assert(await g.page.locator('#pausa .versao').isVisible());
});
test('cartão: aparece no fim da corrida, com imagem, mensagem e código que abre a mesma pista', async () => {
  const g = await open({ save: SAVE }); assert.strictEqual(await g.page.evaluate(() => document.getElementById('b-cartao').hidden), true);
  const r = await g.page.evaluate(async () => { const G = __ccr; G.play(); const seed = G.seed; __until(x => x.state === 'SHOP', 60000); __ticks(200); await new Promise(ok => setTimeout(ok, 420)); document.getElementById('b-cartao').click(); const im = document.getElementById('k-img'); for (let i = 0; i < 100 && !im.naturalWidth; i++) await new Promise(ok => setTimeout(ok, 50)); return { seed, dist: G.last.s.distance, code: CCR.challenge.decode(G.last.code), size: [im.naturalWidth, im.naturalHeight], open: !document.getElementById('cartao').hidden, zap: document.getElementById('k-zap').href, msg: G.card.message(G.last), send: document.getElementById('k-envia').hidden, down: document.getElementById('k-baixa').hidden }; });
  assert.deepStrictEqual([r.size, r.open, r.code], [[1080, 1350], true, { seed: r.seed, dist: r.dist, first: false, tier: 3 }]); assert(r.zap.startsWith('https://wa.me/?text=') && decodeURIComponent(r.zap).includes(r.msg)); assert(!/#d=/.test(r.msg), 'arquivo solto não tem endereço para mandar'); assert(r.send !== r.down, 'um dos dois jeitos de guardar a imagem');
  await g.page.click('#k-fecha'); assert(await g.page.evaluate(() => document.getElementById('cartao').hidden)); assert.deepStrictEqual(g.errors, []); assert.deepStrictEqual(g.ctx.blocked, []);
});
test('desafio: aceitar joga a pista de quem mandou, mostra a bandeira e avisa quem venceu', async () => {
  const code = CH.encode({ seed: 4242, dist: 60, first: false }), g = await open({ save: SAVE });
  await g.page.click('#b-desafio'); await g.page.fill('#d-codigo', 'nada'); await g.page.click('#d-ok'); assert(/não encontrado/.test(await g.page.locator('#d-erro').textContent()));
  await g.page.fill('#d-codigo', 'Passe de mim! Código: ' + code); await g.page.click('#d-ok');
  const r = await g.page.evaluate(() => { const G = __ccr, out = { st: G.state, seed: G.seed, dist: G.challenge.dist }; __until(() => G.passed, 60000); G.draw(); out.passed = G.passed; __until(x => x.state === 'SHOP', 60000); out.duel = G.last.duel; out.left = G.challenge; out.say = document.getElementById('aviso').textContent; return out; });
  assert.deepStrictEqual([r.st, r.seed, r.dist, r.passed, r.duel, r.left], ['LAUNCH', 4242, 60, true, { goal: 60, won: true }, null]); assert(/vencido/.test(r.say));
  // não venceu: o desafio continua valendo no "jogar de novo", e dá para sair dele no menu
  const s = await g.page.evaluate(() => { const G = __ccr; G.challenge = { seed: 99, dist: 1000000, first: false }; G.play(); __until(x => x.state === 'SHOP', 60000); const a = [G.last.duel.won, !!G.challenge, document.getElementById('aviso').textContent]; G.play(); a.push(G.seed); G.quit(); const b = document.getElementById('b-desafio'); a.push(b.textContent); b.click(); a.push(G.challenge, b.textContent); return a; });
  assert.deepStrictEqual([s[0], s[1], s[3], s[5], s[6]], [false, true, 99, null, 'Desafio']); assert(/^Faltaram/.test(s[2]) && /1\.000\.000 m/.test(s[4]), JSON.stringify(s)); assert.deepStrictEqual(g.errors, []);
});
test('cabine de troca: a corrida de verdade recebe os veículos da pessoa', async () => {
  const g = await open({ save: JSON.stringify({ runs: 3, owned: ['bmx'], seen: SEEN }) }); assert.deepStrictEqual(await g.page.evaluate(() => { __ccr.play(); return [__ccr.run.owned, __ccr.run.world.swapOk]; }), [['skate', 'bmx'], true]);
});
test('telas pequenas: cartão, desafio e versão cabem', async () => {
  for (const [w, h] of [[320, 568], [390, 780], [568, 320], [844, 390]]) {
    const g = await open({ w, h, save: SAVE }); await g.page.waitForTimeout(450); const inside = id => g.page.evaluate(id => { const r = document.querySelector(id).getBoundingClientRect(); return r.width > 0 && r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= innerHeight + 1; }, id);
    for (const id of ['#b-desafio', '#menu .versao', '#b-oficina', '#b-jogar']) assert(await inside(id), `${id} em ${w}x${h}`);
    await g.page.evaluate(() => { __ccr.play(); __until(x => x.state === 'SHOP', 60000); __ccr.card.open(); }); assert(await inside('#cartao .caixa'), `cartão em ${w}x${h}`); await g.page.locator('#k-fecha').scrollIntoViewIfNeeded(); await g.page.click('#k-fecha');
    await g.page.evaluate(() => { __ccr.go('MENU'); __ccr.idle(); __ccr.card.ask(); }); assert(await inside('#desafio .caixa'), `desafio em ${w}x${h}`); assert.deepStrictEqual(g.errors, []); await g.ctx.close();
  }
});
test('cartão: dentro de outra página não oferece um download que não funciona', async () => {
  const g = await open({ save: SAVE }); await g.page.setContent('<iframe id="q" style="width:380px;height:700px"></iframe>'); await g.page.evaluate(h => { document.getElementById('q').srcdoc = h; }, '<script>window.__seed=11;window.__noAsk=true;window.__noGifts=true;</script>' + fs.readFileSync(path.join(ROOT, 'clown-chaos-rider.html'), 'utf8'));
  const f = await (await g.page.waitForSelector('#q')).contentFrame(); await f.waitForFunction(() => window.__ccr && __ccr.state === 'MENU', null, { timeout: 25000 });
  const r = await f.evaluate(() => { __ccr.play(); __until(x => x.state === 'SHOP', 60000); __ccr.card.open(); return [document.getElementById('k-baixa').hidden, document.getElementById('k-nota').textContent]; }); assert.strictEqual(r[0], true); assert(/print/.test(r[1]));
});
