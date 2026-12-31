'use strict';
/* log.test.js — o caderno técnico: o coletor registra e o menu Jogador mostra e copia tudo num lugar só. */
const assert = require('assert'), path = require('path'), { open, ROOT } = require('./helpers');
const SAVE = JSON.stringify({ stars: 77, runs: 5, tester: 'Lia', asked: true });
const click = (g, s) => g.page.evaluate(s => document.querySelector(s).click(), s);
const events = g => g.page.evaluate(() => CCR.LOG.eventos.slice());

test('LOG: registra abertura, telas, corrida, toque, erro e anota quando a sessão não fechou', async () => {
  const g = await open({});
  await g.page.evaluate(() => { __ccr.play(); __until((x, r) => r.stars > 3 || r.over); __ccr.quit(); }); await g.tap(200, 400); await g.page.waitForTimeout(100);
  await g.page.evaluate(() => { window.dispatchEvent(new ErrorEvent('error', { message: 'falha de teste', filename: 'x/y.js', lineno: 7 })); CCR.LOG.reg('sistema', 'rede', 'token=abc123 senha: "xyz"', 'info'); });
  const l = await events(g), has = (card, tipo) => l.some(e => e.card === card && e.tipo === tipo);
  for (const [c, t] of [['sessao', 'abertura'], ['menu', 'tela'], ['corrida', 'inicio'], ['corrida', 'fim'], ['controle', 'gesto'], ['sistema', 'erro']]) assert(has(c, t), 'faltou ' + c + '/' + t);
  assert(l.every(e => e.sessao && e.n && e.t && e.app === 'clown-chaos-rider' && e.v), 'formato'); assert(!/abc123|xyz/.test(JSON.stringify(l)), 'gravou segredo');
  await g.page.evaluate(() => { CCR.LOG.gravar(); localStorage.setItem('clown-chaos-rider:log-vivo', JSON.stringify({ sessao: 'velha', ts: Date.now(), limpo: false })); window.addEventListener('pagehide', e => e.stopImmediatePropagation(), true); });
  const p = await g.ctx.newPage(); await p.addInitScript(() => { window.__pauseLoop = true; }); await p.goto('file://' + path.join(ROOT, 'www/index.html')); await p.waitForFunction(() => window.CCR && CCR.LOG);
  assert(await p.evaluate(() => CCR.LOG.eventos.some(e => e.tipo === 'nao-fechou' && e.res === 'falha')), 'não anotou a sessão que não fechou');
  assert.deepStrictEqual(g.errors.filter(e => !/falha de teste/.test(e)), []); await g.ctx.close();
});
test('LOG: o menu Jogador mostra os problemas com o que veio antes e copia tudo num texto só', async () => {
  const g = await open({ save: SAVE }); await g.page.evaluate(() => { __ccr.play(); __until((x, r) => r.t > 5); __ccr.quit(); const L = CCR.LOG; L.reg('corrida', 'evento', 'Logo antes', 'info'); L.reg('sistema', 'travada', 'Jogo parou por 2000 ms', 'falha', { ms: 2000 }); for (let i = 0; i < 4; i++) L.reg('controle', 'gas', `Gás: dedo ${i + 1}.0 s, acelerou 0.0 s`, 'aviso'); for (let i = 0; i < 900; i++) L.reg('corrida', 'evento', 'Enchimento ' + 'abcdefghij'[i % 10], 'info'); });
  await click(g, '#b-testador'); await click(g, '#t-ver'); const list = await g.page.locator('#t-lista').textContent(); assert(/Jogo parou por 2000 ms/.test(list) && /Logo antes/.test(list) && /\(x4\)/.test(list), list);
  await g.page.locator('#t-nota').fill('Gás não pegou na subida'); await click(g, '#t-anota'); assert(/Gás não pegou na subida/.test(await g.page.locator('#t-lista').textContent()));
  await click(g, '#t-tudo'); assert(await g.page.locator('#t-lista > *').count() > 50);
  await click(g, '#t-log'); const text = await g.page.locator('#t-texto').inputValue();
  for (const s of ['ID: idJogadorLia', 'Partida a partida:', 'evoluções: nenhuma', '=== O que aconteceu por baixo ===', '[falha]', 'Jogo parou por 2000 ms', 'Logo antes', 'Gás não pegou na subida']) assert(text.includes(s), 'faltou ' + s); assert(text.length < 30000, text.length + ' letras');
  assert.deepStrictEqual(g.errors, []); await g.ctx.close();
});
test('LOG: desligar a gravação para tudo; apagar limpa tudo; não sobra botão de log no DEV', async () => {
  const g = await open({ save: SAVE }); await click(g, '#b-testador'); await click(g, '#t-grava'); const a = await g.page.evaluate(() => { const n = CCR.LOG.eventos.length; CCR.LOG.reg('menu', 'x', 'y'); return CCR.LOG.eventos.length - n; }); assert.strictEqual(a, 0);
  await click(g, '#t-apaga'); await click(g, '#t-apaga'); assert.deepStrictEqual(await g.page.evaluate(() => [CCR.LOG.eventos.length, localStorage.getItem('clown-chaos-rider:log-tec'), !!document.querySelector('[data-d=tec]')]), [0, '[]', false]); assert.deepStrictEqual(g.errors, []); await g.ctx.close();
});
