'use strict';
/* log.test.js — o caderno técnico: o coletor registra, o gerenciador recebe e exporta, sem erro. */
const assert = require('assert'), path = require('path'), { open, ROOT } = require('./helpers');
const MANAGER = 'file://' + path.join(ROOT, 'www/logs_v1.0.html');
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
test('LOG: o gerenciador em outra aba recebe pelo canal, abre o menu Exportar e gera JSON e Markdown', async () => {
  const g = await open({}); const p = await g.ctx.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message)); await p.goto(MANAGER);
  await p.evaluate(() => localStorage.removeItem('clown-chaos-rider:log-tec'));
  await g.page.evaluate(() => { CCR.LOG.reg('sistema', 'travada', 'Jogo parou por 2000 ms', 'falha', { ms: 2000 }); for (let i = 0; i < 4; i++) CCR.LOG.reg('controle', 'gas', 'Gás: dedo 1.0 s, acelerou 0.0 s', 'aviso'); });
  await p.waitForFunction(() => Array.from(__logs.todos.values()).some(e => e.tipo === 'travada') && /ligado/.test(document.querySelector('#c-ca').textContent), null, { timeout: 8000 });
  await p.waitForFunction(() => /Jogo parou/.test(document.querySelector('#tra').textContent));
  await p.click('#agr'); assert(/×4/.test(await p.evaluate(() => document.querySelector('#tb').textContent)), 'não agrupou');
  await p.click('#exp'); assert(await p.evaluate(() => document.querySelector('#menu').matches(':popover-open')), 'menu não abriu'); await p.keyboard.press('Escape'); assert(!(await p.evaluate(() => document.querySelector('#menu').matches(':popover-open'))), 'Esc não fechou');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#exp').then(() => p.click('[data-x=json]'))]); assert(/^clown-chaos-rider_logs_\d{8}_\d{6}\.json$/.test(dl.suggestedFilename()), dl.suggestedFilename());
  const out = await p.evaluate(() => [JSON.parse(__logs.comoJson()).formato, __logs.comoMd()]); assert.strictEqual(out[0], 'bt2-dev-obs/1'); assert(/## Travadas e falhas[^]*Jogo parou/.test(out[1]));
  assert.deepStrictEqual(errors.concat(g.errors), []); await g.ctx.close();
});
test('LOG: Copiar log no painel DEV dá um texto curto que o gerenciador abre', async () => {
  const g = await open({});
  const text = await g.page.evaluate(() => { for (let i = 0; i < 900; i++) CCR.LOG.reg('corrida', 'evento', 'evento de enchimento número ' + i, i === 100 ? 'falha' : 'info'); document.getElementById('b-dev').click(); document.querySelector('[data-d=mais]').click(); document.querySelector('[data-d=tec]').click(); return document.querySelector('.d-texto').value; });
  const o = JSON.parse(text); assert(text.length <= 62000 && o.eventos.some(e => e.res === 'falha') && o.eventos.length > 100, `${text.length} letras, ${o.eventos.length} eventos`);
  const p = await g.ctx.newPage(); await p.goto(MANAGER); await p.click('#lim'); await p.click('#b-colar'); await p.fill('#colar textarea', text); await p.click('#c-ok');
  assert(await p.evaluate(() => __logs.todos.size >= 100)); assert.deepStrictEqual(g.errors, []); await g.ctx.close();
});
