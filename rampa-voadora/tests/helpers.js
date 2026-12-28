'use strict';
/* tests/helpers.js — abre o jogo de verdade no Chromium (Playwright do ambiente, sem
   dependência nova). Laço pausado: o teste avança o tempo chamando game.update() à
   mão => resultado repetível. Trava de segurança: só roda em file:// ou localhost. */
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const LOCAL = /^(file:\/\/|https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$))/;

function gameUrl(file = 'index.html', override = process.env.GAME_URL) {
  const u = override || 'file://' + path.join(ROOT, file);
  if (!LOCAL.test(u)) throw new Error('Trava de segurança: testes só rodam em file:// ou localhost. URL recusada: ' + u);
  return u;
}

let browser = null;
async function getBrowser() { return browser || (browser = await chromium.launch()); }
async function closeBrowser() { if (browser) await browser.close(); browser = null; }

async function newContext(viewport) {
  const b = await getBrowser();
  const ctx = await b.newContext({ viewport: viewport || { width: 390, height: 780 }, hasTouch: true });
  ctx.blocked = [];
  await ctx.route('**/*', route => {
    const u = route.request().url();
    if (LOCAL.test(u) || u.startsWith('data:') || u.startsWith('blob:')) return route.continue();
    ctx.blocked.push(u);
    return route.abort();
  });
  return ctx;
}

async function openGame({ seed = 1, file = 'index.html', ctx = null, viewport = null } = {}) {
  const context = ctx || await newContext(viewport);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(s => { window.__pauseLoop = true; window.__seed = s; }, seed);
  await page.goto(gameUrl(file));
  await page.waitForFunction(() => window.__game && window.__renderer);
  return { page, ctx: context, errors };
}

module.exports = { ROOT, gameUrl, getBrowser, closeBrowser, newContext, openGame };
