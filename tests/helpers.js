'use strict';
/* helpers.js — abre o jogo de verdade no Chromium (Playwright do ambiente, sem dependência
   nova). O laço de quadros fica parado: o teste avança o tempo à mão com __ccr.tick(), então
   o resultado se repete. Trava de segurança: a página só pode falar com arquivos locais. */
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const WWW = path.join(ROOT, 'www');
const LOCAL = /^(file:|data:|blob:)/;

let browser = null;
async function closeBrowser() { if (browser) { const b = await browser; browser = null; await b.close(); } }
const getBrowser = () => browser || (browser = require('playwright').chromium.launch());

/* opts: file, w, h, seed, save (texto cru do localStorage), live (deixa o laço rodar), ctx */
async function open(opts) {
  const o = Object.assign({ file: 'www/index.html', w: 390, h: 780, seed: 11 }, opts), b = await getBrowser();
  const ctx = o.ctx || await b.newContext({ viewport: { width: o.w, height: o.h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  if (!o.ctx) {
    ctx.blocked = [];
    await ctx.route('**/*', r => { const u = r.request().url(); if (LOCAL.test(u)) return r.continue(); ctx.blocked.push(u); return r.abort(); });
  }
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(s => {
    window.__pauseLoop = !s.live; if (s.seed !== null) window.__seed = s.seed;
    // __allOn: as mecânicas desligadas continuam testadas; só os testes da evolução pedem phases
    window.__noAsk = !s.ask; window.__allOn = !s.phases; window.__noGifts = !s.gifts;      // brindes só nos testes deles: assim as contas de estrelas dos outros ficam exatas
    // robô simples para atravessar as fases dentro da página
    window.__until = (f, max) => { const g = window.__ccr, r = g.run; let n = 0; while (!f(g, r) && n++ < (max || 20000)) { if (r.phase === 'LAUNCH' && n % 9 === 0) r.tap(); g.tick(1 / 60); } return n < (max || 20000); };
    window.__ticks = (n, dt) => { for (let i = 0; i < n; i++) window.__ccr.tick(dt || 1 / 60); };
  }, { live: !!o.live, seed: o.seed, gifts: !!o.gifts, ask: !!o.ask, phases: !!o.phases });
  await page.goto('file://' + path.join(ROOT, o.file));
  // o save inicial entra com a página já aberta: em file://, o Chromium às vezes perde ao recarregar o que foi gravado no instante da abertura
  if (o.save !== undefined) { await page.evaluate(s => localStorage.setItem('clown-chaos-rider:v1', s), o.save); await page.reload(); }
  await page.waitForFunction(() => window.__ccr && window.__ccr.state === 'MENU');
  const cdp = await ctx.newCDPSession(page);
  /* Dedo de verdade: manda os mesmos eventos de toque que a tela de um celular manda. */
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p[0], y: p[1], id: p[2] === undefined ? i : p[2] })) });
  const swipe = async (x0, y0, x1, y1, steps) => { const n = steps || 6; await touch('touchStart', [[x0, y0]]); for (let i = 1; i <= n; i++) await touch('touchMove', [[x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n]]); await touch('touchEnd', []); };
  const tap = async (x, y) => { await touch('touchStart', [[x, y]]); await touch('touchEnd', []); };
  return { page, ctx, errors, cdp, touch, swipe, tap };
}
module.exports = { ROOT, WWW, open, closeBrowser, getBrowser };
