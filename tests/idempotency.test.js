'use strict';
/* tests/idempotency.test.js — FUNDAMENTO 2: tudo que concede algo só vale uma vez.
   Cada concessão é pedida 2 vezes em sequência e 2 vezes AO MESMO TEMPO (duas chamadas concorrentes
   à página com Promise.all). Valores e regras de premiação não são alterados. */
const assert = require('node:assert/strict');
const { openGame } = require('./helpers');

async function withGame(fn) {
  const s = await openGame({});
  try { await fn(s); } finally { await s.ctx.close(); }
}
const G = (page, fn, arg) => page.evaluate(fn, arg);
const twiceTogether = (page, fn) => Promise.all([page.evaluate(fn), page.evaluate(fn)]);

/* Cada caso: prepara (setup), concede (grant) e mede (measure). */
const cases = [
  {
    name: 'bônus de fim de fase (5.000 por bola)',
    setup: () => { const g = __game; g.loadLevel(0, 'aim'); g.fire(); for (const p of g.pegs) if (p.type === 'orange') g.registerHit(p); g.state = 'play'; window.__s0 = g.score; },
    grant: () => __game.finishLevel(),
    measure: () => __game.score - window.__s0,
    expect: () => 9 * 5000
  },
  {
    name: 'pontos de um pino',
    setup: () => { const g = __game; g.loadLevel(0, 'aim'); g.fire(); window.__p = g.pegs.find(p => p.type === 'blue' && !p.purple); window.__s0 = g.score; },
    grant: () => __game.registerHit(window.__p),
    measure: () => __game.score - window.__s0,
    expect: () => 10
  },
  {
    name: 'multibola do pino verde',
    setup: () => { const g = __game; g.loadLevel(0, 'aim'); g.fire(); window.__p = g.pegs.find(p => p.type === 'green'); },
    grant: () => __game.registerHit(window.__p),
    measure: () => __game.balls.length,
    expect: () => 3
  },
  {
    name: 'bola grátis do balde (mesma bola)',
    setup: () => { const g = __game; g.loadLevel(0, 'aim'); g.fire(); const b = g.balls[0]; b.x = g.bucket.x; b.y = TABLE.H - 44; b.vx = 0; b.vy = 150; window.__b = b; window.__l0 = g.ballsLeft; },
    grant: () => __game.stepBall(window.__b, 1 / 240),
    measure: () => __game.ballsLeft - window.__l0,
    expect: () => 1
  },
  {
    name: 'prêmio do caldeirão da Fever (mesma bola)',
    setup: () => { const g = __game; g.loadLevel(0, 'aim'); g.fire(); g.startFever(); const b = g.balls[0]; b.x = 270; b.y = TABLE.H - 44; b.vx = 0; b.vy = 120; window.__b = b; window.__s0 = g.score; },
    grant: () => __game.stepBall(window.__b, 1 / 240),
    measure: () => __game.score - window.__s0,
    expect: () => 100000
  },
  {
    name: 'acender o mesmo sol do topo',
    setup: () => { const g = __game; g.loadLevel(0, 'aim'); g.fire(); const b = g.balls[0]; window.__b = b; window.__s0 = g.score; },
    grant: () => { const g = __game, b = window.__b, r = g.rollovers[0]; b.x = r.x; b.y = r.y; b.vx = 0; b.vy = 0; g.stepBall(b, 1 / 240); },
    measure: () => __game.score - window.__s0,
    expect: () => 50
  },
  {
    name: 'toque de "próxima fase" na vitória',
    setup: () => { const g = __game; g.loadLevel(0, 'aim'); g.setState('win'); g.stateT = 1; },
    grant: () => __game.tap(),
    measure: () => __game.levelIdx,
    expect: () => 1
  },
  {
    name: 'salvar o mesmo recorde',
    setup: () => { const g = __game; g.score = 4321; },
    grant: () => __game.saveBest(),
    measure: () => [__game.best, localStorage.getItem('templo-best')].join('|'),
    expect: () => '4321|4321'
  }
];

for (const c of cases) {
  test(`[idempotência] ${c.name}: pedir 2 vezes vale 1`, () => withGame(async ({ page }) => {
    await G(page, c.setup);
    await G(page, c.grant); await G(page, c.grant);
    assert.deepEqual(await G(page, c.measure), await G(page, c.expect));
  }));
  test(`[idempotência] ${c.name}: 2 vezes ao mesmo tempo vale 1`, () => withGame(async ({ page }) => {
    await G(page, c.setup);
    await twiceTogether(page, c.grant);
    assert.deepEqual(await G(page, c.measure), await G(page, c.expect));
  }));
}

test.todo('[idempotência] baú de presente: abrir o mesmo baú (mesmo ID) 2 vezes vale 1 — Fase B4');
test.todo('[idempotência] recompensa diária: resgatar 2 vezes no mesmo dia vale 1 — Fase B4');
test.todo('[idempotência] moedas de fim de fase: rejogar não paga de novo o prêmio de "primeira vitória" — Fase B4');
