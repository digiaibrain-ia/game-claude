'use strict';
/* tests/feedback.test.js — correções pedidas pelo usuário depois do B4, contra o jogo real:
   bola presa num loop no magneto (anti-ressonância) e nova faixa central de palhetas. */
const assert = require('node:assert/strict');
const { openGame } = require('./helpers');

async function withGame(fn, opts = {}) {
  const s = await openGame(opts);
  try { await fn(s); } finally { await s.ctx.close(); }
}
const G = (page, fn, arg) => page.evaluate(fn, arg);
const pointerKit = () => {
  window.__ptr = (type, id, lx, ly) => {
    const v = window.__view, r = v.cv.getBoundingClientRect();
    const x = r.left + v.ox + (270 + (lx - 270) * v.s(ly)) * v.k, y = r.top + v.oy + ly * v.k;
    v.cv.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true }));
  };
};

test('[correção] magneto: 3 capturas seguidas sem acertar pino novo escapam do loop', () => withGame(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game; g.loadLevel(0, 'aim'); g.fire();
    const b = g.balls[0], m = g.magnets[0];
    const vels = [];
    for (let i = 0; i < 3; i++) {
      g.grab(b, 'magnet', m, 0);        // pega (sem nenhum pino novo acertado entre as vezes)
      g.releaseHold(b);                 // solta: lança de volta
      vels.push({ vx: b.vx, vy: b.vy });
      b.hold = null;                    // simula a bola "voltando" pro magneto sem progresso
    }
    return { streakAfterEscape: m.streak, escVx: vels[2].vx, escVy: vels[2].vy };
  });
  // a 3ª captura seguida sem progresso é a "escapatória": empurrão lateral fixo, não a mira normal
  assert.equal(r.streakAfterEscape, 0, 'o contador zera depois de escapar');
  assert.ok(Math.abs(r.escVx) > 300, 'a escapatória deveria ter um empurrão lateral forte pra quebrar o loop');
}));

test('[correção] faixa central das palhetas: um só toque no meio aciona as duas', () => withGame(async ({ page }) => {
  await G(page, pointerKit);
  const r = await G(page, () => {
    const g = __game; g.loadLevel(0, 'aim'); g.fire();
    __ptr('pointerdown', 1, 270, 600);        // bem no centro da mesa
    g.update(1 / 60);
    const both = g.flippers.map(f => f.pressed);
    __ptr('pointerup', 1, 270, 600);
    g.update(1 / 60);
    const after = g.flippers.map(f => f.pressed);
    return { both, after };
  });
  assert.deepEqual(r, { both: [true, true], after: [false, false] });
}));

test('[correção] faixa central das palhetas: lados continuam independentes', () => withGame(async ({ page }) => {
  await G(page, pointerKit);
  const r = await G(page, () => {
    const g = __game; g.loadLevel(0, 'aim'); g.fire();
    __ptr('pointerdown', 1, 60, 600);         // bem na lateral esquerda, fora da faixa central
    g.update(1 / 60);
    return g.flippers.map(f => f.pressed);
  });
  assert.deepEqual(r, [true, false]);
}));
