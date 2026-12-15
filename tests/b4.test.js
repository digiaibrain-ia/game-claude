'use strict';
/* tests/b4.test.js — MARCO B4: recompensas (moedas, estrelas, baús, diária, roleta), contra o jogo real. */
const assert = require('node:assert/strict');
const { openGame } = require('./helpers');

async function withGame(fn, opts = {}) {
  const s = await openGame(opts);
  try { await fn(s); } finally { await s.ctx.close(); }
}
const G = (page, fn, arg) => page.evaluate(fn, arg);

test('[B4] estrelas: 1 ao vencer, 2 com metade das bolas, 3 com a meta de pontuação', () => withGame(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game;
    g.loadLevel(0, 'aim'); g.ballsLeft = 3; g.score = 0; g.finishLevel();
    const s1 = g.starsNow;
    g.loadLevel(0, 'aim'); g.ballsLeft = 7; g.score = 0; g.finishLevel();
    const s2 = g.starsNow;
    g.loadLevel(0, 'aim'); g.ballsLeft = 7; g.score = 100000; g.finishLevel();
    const s3 = g.starsNow;
    return { s1, s2, s3, best: g.starsBy[0] };
  });
  assert.deepEqual(r, { s1: 1, s2: 2, s3: 3, best: 3 });
}));

test('[B4] estrelas: o melhor resultado persiste (nunca desce)', () => withGame(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game;
    g.loadLevel(0, 'aim'); g.ballsLeft = 7; g.score = 100000; g.finishLevel();   // 3 estrelas
    g.loadLevel(0, 'aim'); g.ballsLeft = 0; g.score = 0; g.finishLevel();      // de novo, pior: 1 estrela
    return g.starsBy[0];
  });
  assert.equal(r, 3);
}));

test('[B4] baú de combo: 10 acertos seguidos no mesmo disparo dão moedas, só uma vez para sempre', () => withGame(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game; g.loadLevel(0, 'aim'); g.fire();
    const c0 = g.coins;
    for (let i = 0; i < 10; i++) g.registerHit({ x: 0, y: 0, hit: false, type: 'blue', purple: false });
    const after1 = g.coins - c0;
    g.state = 'aim'; g.fire();                      // novo disparo: zera shotHits
    const c1 = g.coins;
    for (let i = 0; i < 10; i++) g.registerHit({ x: 0, y: 0, hit: false, type: 'blue', purple: false });
    const after2 = g.coins - c1;
    return { after1, after2 };
  });
  assert.equal(r.after1, 40, 'moedas só do baú de combo (os pinos dão pontuação, não moeda)');
  assert.equal(r.after2, 0, 'baú de combo já foi aberto antes: não paga de novo');
}));

test('[B4] roleta de prêmios: mesmo dia, mesmo prêmio (determinístico pela data, não por Math.random)', () => withGame(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game;
    g.wheelDate = null; const p1 = g.spinWheel();
    g.wheelDate = null; const p2 = g.spinWheel();
    return { p1, p2, sameDayTwice: g.spinWheel() };
  });
  assert.ok(r.p1 > 0 && r.p1 === r.p2, 'o mesmo dia sempre sorteia o mesmo prêmio');
  assert.equal(r.sameDayTwice, null, 'já girou hoje: não gira de novo');
}));

test('[B4] "suco": bomba e baú de combo deixam a tela tremer e pausam por um instante (hitstop)', () => withGame(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game; g.loadLevel(0, 'aim');
    g.pegs = g.pegs.filter(p => Math.hypot(p.x - g.launcher.x, p.y - g.launcher.y) >= 95);
    g.pegs.push({ x: g.launcher.x, y: g.launcher.y + 60, x0: 0, y0: 0, r: 11, type: 'blue', hit: false, cleared: false, glow: 0, purple: false, motion: null, spin: 0, rot: 0 });
    g.bombBlast();
    return { shakeT: g.shakeT, hitstopT: g.hitstopT };
  });
  assert.ok(r.shakeT > 0 && r.hitstopT > 0);
}));
