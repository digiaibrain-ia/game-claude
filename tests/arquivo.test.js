'use strict';
/* arquivo.test.js — o arquivo único e as regras gerais do código entregue. */
const assert = require('assert'), fs = require('fs'), path = require('path');
const { open, ROOT, getBrowser, WWW } = require('./helpers'), { build, OUT } = require('../tools/build-single');
const files = fs.readdirSync(path.join(WWW, 'js'));

test('arquivo único: está em dia com o código', () => { assert(fs.existsSync(OUT), 'rode: node tools/build-single.js'); assert(fs.readFileSync(OUT, 'utf8') === build(), 'desatualizado: rode node tools/build-single.js'); });
test('arquivo único: abre, joga até o fim e salva, sem rede e sem erro', async () => {
  const g = await open({ file: 'clown-chaos-rider.html' }), s = await g.page.evaluate(async () => { await document.fonts.ready; const G = __ccr; G.play(); __until(x => x.state === 'SPACE_PINBALL'); G.draw(); __until(x => x.state === 'SHOP', 60000); G.draw(); return { st: G.state, runs: G.store.data.runs, f: [document.fonts.check('30px Chango'), document.fonts.check('800 20px Grandstander')], saved: !!localStorage.getItem('clown-chaos-rider:v1') }; });
  assert.deepStrictEqual(s, { st: 'SHOP', runs: 1, f: [true, true], saved: true }); assert.deepStrictEqual(g.errors, []); assert.deepStrictEqual(g.ctx.blocked, []);
});
test('jogo parado: sem JavaScript ou com o código quebrado aparece um aviso, e com o jogo rodando não', async () => {
  const b = await getBrowser(), seen = p => p.locator('#parado').evaluate(n => { const r = n.getBoundingClientRect(), q = Array.from(n.children).map(c => c.getBoundingClientRect()); return getComputedStyle(n).visibility === 'visible' && r.width > 0 && q.every(c => c.left >= 0 && c.right <= innerWidth && c.top >= 0 && c.bottom <= innerHeight); });
  for (const [w, h] of [[320, 568], [390, 844], [568, 320]]) { const c = await b.newContext({ viewport: { width: w, height: h }, javaScriptEnabled: false }), p = await c.newPage(); await p.goto('file://' + OUT); await p.waitForTimeout(150); assert(await seen(p), `sem JavaScript em ${w}x${h}`); await c.close(); }
  const c = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await c.newPage(); await p.route('**/js/run.js', r => r.abort()); await p.goto('file://' + path.join(WWW, 'index.html')); assert(!await seen(p), 'cedo demais'); await p.addStyleTag({ content: '#parado { animation-delay: 0s !important; }' }); await p.waitForTimeout(150); assert(await seen(p), 'código quebrado'); await c.close();
  const g = await open(); await g.page.addStyleTag({ content: '#parado { animation-delay: 0s !important; }' }); assert(!await seen(g.page), 'aviso por cima do jogo');
});
test('hospedagem muda: se a página de fora nunca responder, o jogo começa sozinho', async () => {
  const c = await (await getBrowser()).newContext({ viewport: { width: 390, height: 844 } }), p = await c.newPage(); await p.addInitScript(() => { window.claude = { hot: { snapshot() {}, ready() {} } }; }); await p.goto('file://' + OUT);
  assert.notStrictEqual(await p.evaluate(() => __ccr.state), 'MENU'); await p.waitForFunction(() => __ccr.state === 'MENU', null, { timeout: 25000 }); await c.close();
});
test('fontes: todo caractere usado nos textos existe nas fontes embutidas', async () => {
  let t = fs.readFileSync(path.join(WWW, 'index.html'), 'utf8').replace(/<!--[^]*?-->|<svg[^]*?<\/svg>|<script[^]*?<\/script>/g, '').replace(/<[^>]+>/g, '');
  for (const f of files) for (const m of fs.readFileSync(path.join(WWW, 'js', f), 'utf8').replace(/\/\*[^]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '').matchAll(/'([^'\n]*)'|"([^"\n]*)"|`([^`]*)`/g)) t += (m[1] || '') + (m[2] || '') + (m[3] || '');
  // um caractere que falta na fonte muda de largura conforme a fonte reserva
  const used = Array.from(new Set(t)).filter(c => c > ' ').join(''), g = await open(); assert(used.length > 80);
  assert.deepStrictEqual(await g.page.evaluate(async used => { await document.fonts.ready; const c = document.createElement('canvas').getContext('2d'); let miss = ''; for (const f of ['400 100px Chango', '800 100px Grandstander']) for (const ch of used) { c.font = f + ', serif'; const a = c.measureText(ch).width; c.font = f + ', monospace'; if (Math.abs(a - c.measureText(ch).width) > 0.01) miss += ch; } return miss; }, used), '');
});
test('primeira corrida: todo mundo chega ao espaço, até sem saber jogar', async () => {
  const { play } = require('./robo'); for (let s = 1; s <= 20; s++) for (const skill of [0, 0.4]) { const r = play({ seed: s * 91, first: true }, skill); assert(r.run.lifts >= 1 && r.sum.altitude > 1200, `semente ${s}, habilidade ${skill}: altitude ${r.sum.altitude}`); }
});
test('código: sem dependência, sem alert/confirm/prompt e sem recurso que celular antigo não tem', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));      // só o empacotamento tem dependência; o jogo, nenhuma
  assert(Object.keys(Object.assign({}, pkg.dependencies, pkg.devDependencies)).every(k => /^@(capacitor|capacitor-community|revenuecat)\//.test(k)), 'dependência que não é do empacotamento');
  for (const f of files) { const s = fs.readFileSync(path.join(WWW, 'js', f), 'utf8').split("'https://wa.me/?text='").join("''" /* único endereço: o atalho que a pessoa toca para mandar o log */); for (const bad of [/\b(alert|confirm|prompt)\(/, /\broundRect\b/, /structuredClone/, /\(\?<[=!]/, /https?:\/\//, /\beval\(/, /\.replaceAll\(/, /\.at\(-/, /\?\?=|\|\|=|&&=/]) assert(!bad.test(s), `${f}: ${bad}`); }
});
test('código: os arquivos pedidos existem e a página carrega todos', () => { const html = fs.readFileSync(path.join(WWW, 'index.html'), 'utf8'); for (const f of ['audio.js', 'sprites.js', 'physics.js', 'particles.js', 'main.js']) assert(files.includes(f), f); for (const f of files) assert(html.includes(`js/${f}`), 'não carregado: ' + f); });
