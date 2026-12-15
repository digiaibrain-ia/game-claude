'use strict';
/* tests/dev.test.js — painel DEV (pedido do usuário): avançar/voltar fase, vencer na hora, moedas e bolas
   infinitas, sem precisar jogar. Testa a lógica (Game) e o botão/painel na tela (hit-test do Renderer). */
const assert = require('node:assert/strict');
const { openGame } = require('./helpers');

async function withGame(fn, opts = {}) {
  const s = await openGame(opts);
  try { await fn(s); } finally { await s.ctx.close(); }
}
const G = (page, fn, arg) => page.evaluate(fn, arg);

test('[DEV] avançar e voltar de fase sem jogar', () => withGame(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game;
    g.devGoToLevel(0);
    const start = g.levelIdx;
    g.devGoToLevel(g.levelIdx + 1);
    const next = { idx: g.levelIdx, state: g.state, balls: g.ballsLeft };
    g.devGoToLevel(g.levelIdx - 1);
    const back = g.levelIdx;
    g.devGoToLevel(-1);                 // antes da 1ª: dá a volta pra última (painel de atalho, não precisa travar)
    const wrapped = g.levelIdx;
    return { start, next, back, wrapped, count: LevelData.count };
  });
  assert.equal(r.start, 0);
  assert.deepEqual(r.next, { idx: 1, state: 'aim', balls: 10 }, 'troca de fase direto pra mira, com bolas cheias');
  assert.equal(r.back, 0);
  assert.equal(r.wrapped, r.count - 1, 'volta antes da 1ª dá a volta pra última');
}));

test('[DEV] vencer a fase na hora paga as recompensas normais (uma vez só)', () => withGame(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game;
    g.devGoToLevel(0);
    const before = g.coins;
    g.devWinLevel();
    const first = { state: g.state, coinsGain: g.coinsGain, chests: g.chestsGain.slice() };
    const coinsAfterFirst = g.coins;
    g.devWinLevel();                    // de novo: idempotente, como o fim de fase normal
    const second = { state: g.state, coins: g.coins };
    return { before, first, coinsAfterFirst, second };
  });
  assert.equal(r.first.state, 'win');
  assert.ok(r.coinsAfterFirst > r.before, 'ganhou moedas de fim de fase');
  assert.deepEqual(r.second, { state: 'win', coins: r.coinsAfterFirst }, 'pedir de novo não paga de novo');
}));

test('[DEV] +1000 moedas soma e salva', () => withGame(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game, before = g.coins;
    g.devAddCoins(1000);
    return { before, after: g.coins };
  });
  assert.equal(r.after, r.before + 1000);
}));

test('[DEV] bolas infinitas: atirar não gasta bola enquanto ligado', () => withGame(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game;
    g.devGoToLevel(0);
    g.devToggleInfiniteBalls();
    const b0 = g.ballsLeft;
    g.fire();
    const afterOn = g.ballsLeft;
    g.devToggleInfiniteBalls();         // desliga nessa jogada em andamento; a próxima gasta bola de novo
    g.loadLevel(0, 'aim');
    const b1 = g.ballsLeft;
    g.fire();
    const afterOff = g.ballsLeft;
    return { b0, afterOn, b1, afterOff };
  });
  assert.equal(r.afterOn, r.b0, 'com bolas infinitas, atirar não desconta');
  assert.equal(r.afterOff, r.b1 - 1, 'desligado, volta a descontar normalmente');
}));

test('[DEV] botão/painel na tela: tocar fora de qualquer botão fecha sem agir', () => withGame(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game, v = __view;
    const t = v.devToggleRect();
    const openAction = v.devHitTest(t.x + t.w / 2, t.y + t.h / 2);
    g.devOpen = true;
    const outsideAction = v.devHitTest(10, 900);             // bem fora de qualquer botão do painel
    const closeBtn = v.devPanelLayout().find(b => b.action === 'close');
    const closeAction = v.devHitTest(closeBtn.x + 1, closeBtn.y + 1);
    return { openAction, outsideAction, closeAction };
  });
  assert.equal(r.openAction, 'toggle');
  assert.equal(r.outsideAction, 'outside');
  assert.equal(r.closeAction, 'close');
}));
