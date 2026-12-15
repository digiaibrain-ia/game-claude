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
  },
  /* marco B1: a concessão é pedida pela mesma bola, recolocada no mesmo ponto a cada pedido */
  {
    name: 'alvo que cai (mesma bola no mesmo alvo)',
    setup: () => { const g = __game; g.loadLevel(0, 'aim'); g.fire(); window.__b = g.balls[0]; window.__t = g.dropBanks[0].targets[0]; window.__s0 = g.score; },
    grant: () => { const b = window.__b, t = window.__t; b.x = b.px = t.x; b.y = b.py = t.y - 13; b.vx = 0; b.vy = 200; __game.stepBall(b, 1 / 240); },
    measure: () => __game.score - window.__s0,
    expect: () => 200
  },
  {
    name: 'bônus do banco de alvos (último alvo)',
    setup: () => { const g = __game; g.loadLevel(0, 'aim'); g.fire(); const T = g.dropBanks[0].targets; T.slice(0, 3).forEach(t => { t.up = false; }); window.__b = g.balls[0]; window.__t = T[3]; window.__s0 = g.score; },
    grant: () => { const b = window.__b, t = window.__t; b.x = b.px = t.x; b.y = b.py = t.y - 13; b.vx = 0; b.vy = 200; __game.stepBall(b, 1 / 240); },
    measure: () => [__game.score - window.__s0, __game.stats.banks].join('|'),
    expect: () => '2200|1'
  },
  {
    name: 'carga do canhão (mesma bola)',
    setup: () => { const g = __game; g.loadLevel(0, 'aim'); g.fire(); window.__b = g.balls[0]; window.__s0 = g.score; },
    grant: () => { const b = window.__b; b.x = b.px = 66; b.y = b.py = 650; b.vx = 0; b.vy = 100; __game.stepBall(b, 1 / 240); },
    measure: () => [__game.score - window.__s0, __game.cannons[0].lit, __game.stats.cannons].join('|'),
    expect: () => '500|false|1'
  },
  /* marco B2: kicker de saída e salva-bola */
  {
    name: 'kicker de saída (mesma bola)',
    setup: () => {
      const g = __game; g.loadLevel(0, 'aim'); g.fire();
      const k = g.exitKickers[0]; g.cannons.find(c => c.side === k.side).lit = false;
      window.__b = g.balls[0]; window.__s0 = g.score;
    },
    grant: () => { const b = window.__b, k = __game.exitKickers[0]; b.x = b.px = k.x; b.y = b.py = k.y; b.vx = 0; b.vy = 50; __game.stepBall(b, 1 / 240); },
    measure: () => [__game.score - window.__s0, __game.stats.exitkicks].join('|'),
    expect: () => '100|1'
  },
  {
    name: 'salva-bola (mesma bola, mesma jogada)',
    setup: () => { const g = __game; g.loadLevel(0, 'aim'); g.fire(); window.__b = g.balls[0]; },
    grant: () => { const b = window.__b; b.x = b.px = (145); b.y = b.py = TABLE.H - 44; b.vx = 0; b.vy = 150; __game.stepBall(b, 1 / 240); },
    measure: () => __game.stats.saves,
    expect: () => 1
  },
  {
    name: 'vaso com poder (mesma bola, marco B3)',
    setup: () => { const g = __game; g.loadLevel(0, 'aim'); g.fire(); window.__b = g.balls[0]; window.__p = g.pots.find(p => p.type === 'bomb'); },
    grant: () => { const b = window.__b, p = window.__p; b.x = b.px = p.x; b.y = b.py = TABLE.H - 44; b.vx = 0; b.vy = 150; __game.stepBall(b, 1 / 240); },
    measure: () => [__game.stats.pots, __game.queuedPower].join('|'),
    expect: () => '1|bomb'
  },
  {
    name: 'captura do magneto (mesma bola)',
    setup: () => { const g = __game; g.loadLevel(0, 'aim'); g.fire(); window.__b = g.balls[0]; window.__s0 = g.score; },
    grant: () => { const b = window.__b, m = __game.magnets[0]; b.x = b.px = m.x; b.y = b.py = m.y; b.vx = 0; b.vy = 0; __game.stepBall(b, 1 / 240); },
    measure: () => __game.score - window.__s0,
    expect: () => 150
  },
  {
    name: 'portal (mesma bola)',
    setup: () => { const g = __game; g.loadLevel(0, 'aim'); g.fire(); window.__b = g.balls[0]; window.__s0 = g.score; },
    grant: () => { const b = window.__b, p = __game.portals[0]; b.x = b.px = p.a.x; b.y = b.py = p.a.y; b.vx = 400; b.vy = 0; __game.stepBall(b, 1 / 240); },
    measure: () => __game.score - window.__s0,
    expect: () => 100
  },
  {
    name: 'rampa completa (mesma bola no fim do trecho A)',
    setup: () => { const g = __game; g.loadLevel(0, 'aim'); g.fire(); const b = g.balls[0], tr = g.tracks[0]; tr.place(b, 'A', tr.segs.A.len - 0.5, 300); window.__b = b; window.__s0 = g.score; },
    grant: () => __game.stepBall(window.__b, 1 / 240),
    measure: () => [__game.score - window.__s0, __game.stats.ramps].join('|'),
    expect: () => '300|1'
  },
  {
    // marco B4: baú de presente — mesmo ID de ação (claim), gravado junto com o efeito
    name: 'baú de presente (mesmo ID)',
    setup: () => { const g = __game; g.loadLevel(0, 'aim'); window.__s0 = g.coins; },
    grant: () => __game.claim('fase:0', 200),
    measure: () => __game.coins - window.__s0,
    expect: () => 200
  },
  {
    // marco B4: recompensa diária — uma vez por dia civil do aparelho
    name: 'recompensa diária (mesmo dia)',
    setup: () => { const g = __game; g.loadLevel(0, 'aim'); g.dailyDate = null; window.__s0 = g.coins; },
    grant: () => __game.claimDaily(),
    measure: () => __game.coins - window.__s0,
    expect: () => 15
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

/* marco B4: moedas de fim de fase repetem a cada vitória (não são "de uma vez só"), mas o bônus de
   "primeira vitória" (baú de fase) é pago uma única vez — rejogar a fase não paga esse bônus de novo. */
test('[idempotência] moedas de fim de fase: rejogar não paga de novo o prêmio de "primeira vitória"', () => withGame(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game; g.loadLevel(0, 'aim');
    g.grantPhaseRewards();
    const first = { coinsGain: g.coinsGain, chests: g.chestsGain.slice() };
    g.grantPhaseRewards();                 // "rejogou" a mesma fase e venceu de novo
    const second = { coinsGain: g.coinsGain, chests: g.chestsGain.slice() };
    return { first, second };
  });
  assert.deepEqual(r.first, { coinsGain: 350, chests: ['fase', 'desafio'] });
  assert.deepEqual(r.second, { coinsGain: 50, chests: [] });
}));
