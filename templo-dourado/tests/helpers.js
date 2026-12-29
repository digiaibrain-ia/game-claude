'use strict';
/* tests/helpers.js — abre o jogo de verdade no Chromium (Playwright do ambiente, sem dependência nova).
   - Semente fixa em Math.random e laço pausado: o teste avança o tempo com step() => resultado repetível.
   - Trava de segurança: só roda em file:// ou localhost; qualquer outra requisição é abortada. */
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const LOCAL = /^(file:\/\/|https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$))/;
const DT = 1 / 60;

/* URL do jogo. Recusa qualquer endereço que não seja local (ex.: produção). */
function gameUrl(file = 'index.html', override = process.env.GAME_URL) {
  const u = override || 'file://' + path.join(ROOT, file);
  if (!LOCAL.test(u)) throw new Error('Trava de segurança: testes só rodam em file:// ou localhost. URL recusada: ' + u);
  return u;
}

let browser = null;
async function getBrowser() { return browser || (browser = await chromium.launch()); }
async function closeBrowser() { if (browser) await browser.close(); browser = null; }

/* Contexto isolado (storage próprio) com trava de rede. */
async function newContext() {
  const b = await getBrowser();
  const ctx = await b.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true });
  ctx.blocked = [];
  await ctx.route('**/*', route => {
    const u = route.request().url();
    if (LOCAL.test(u) || u.startsWith('data:') || u.startsWith('blob:')) return route.continue();
    ctx.blocked.push(u);
    return route.abort();
  });
  return ctx;
}

/* Abre o jogo. init: função extra que roda antes dos scripts do jogo (ex.: quebrar o localStorage). */
async function openGame({ seed = 1, file = 'index.html', ctx = null, init = null } = {}) {
  const context = ctx || await newContext();
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(s => {
    let a = s >>> 0;
    Math.random = function () {        // mulberry32: aleatório com semente
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
    window.__pauseLoop = true;
  }, seed);
  if (init) await page.addInitScript(init);
  await page.goto(gameUrl(file));
  await page.waitForFunction(() => window.__game && window.__view);
  await page.addScriptTag({ path: path.join(__dirname, 'bot.js') });
  return { page, ctx: context, errors };
}

/* Avança o jogo N segundos (passos de 1/60 s). */
function step(page, seconds) {
  return page.evaluate(n => { for (let i = 0; i < n; i++) window.__game.update(1 / 60); }, Math.round(seconds / DT));
}

/* Coordenada lógica da mesa -> pixel na tela (aplica a projeção 2.5D). */
function toScreen(page, lx, ly) {
  return page.evaluate(([x, y]) => {
    const v = window.__view, r = v.cv.getBoundingClientRect();
    return [r.left + v.ox + (270 + (x - 270) * v.s(y)) * v.k, r.top + v.oy + y * v.k];
  }, [lx, ly]);
}

/* Toque real (pointerdown + pointerup) num ponto lógico da mesa. */
async function tapAt(page, lx, ly) {
  const [x, y] = await toScreen(page, lx, ly);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.up();
}

module.exports = { ROOT, gameUrl, getBrowser, closeBrowser, newContext, openGame, step, toScreen, tapAt, DT };
