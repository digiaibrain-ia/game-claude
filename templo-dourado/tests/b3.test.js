'use strict';
/* tests/b3.test.js — MARCO B3: base da mesa, vasos com poderes, contra o jogo real. */
const assert = require('node:assert/strict');
const { openGame } = require('./helpers');

async function withGame(fn, opts = {}) {
  const s = await openGame(opts);
  try { await fn(s); } finally { await s.ctx.close(); }
}
const G = (page, fn, arg) => page.evaluate(fn, arg);

const kit = () => {
  window.__k = {
    start(n = 0) { const g = __game; g.loadLevel(n, 'aim'); g.fire(); return g.balls[0]; },
    put(b, x, y, vx, vy) { b.x = b.px = x; b.y = b.py = y; b.vx = vx; b.vy = vy; b.trail = []; },
    run(b, cond, max = 2400) { let n = 0; while (n < max && !cond()) { __game.stepBall(b, 1 / 240); n++; } return n; },
    pot(type) { return __game.pots.find(p => p.type === type); }
  };
};
const open = fn => withGame(async s => { await G(s.page, kit); await fn(s); });

test('[B3 vaso] cair num vaso (fora do balde) guarda o poder e não dá bola grátis', () => open(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game, b = __k.start(0), p = __k.pot('shield');
    const l0 = g.ballsLeft;
    __k.put(b, p.x, TABLE.H - 44, 0, 150);
    g.stepBall(b, 1 / 240);
    return { dead: b.dead, queued: g.queuedPower, gained: g.ballsLeft - l0, pots: g.stats.pots };
  });
  assert.deepEqual(r, { dead: true, queued: 'shield', gained: 0, pots: 1 });
}));

test('[B3] pegar outro vaso antes de atirar troca o poder guardado (não acumula)', () => open(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game, b = __k.start(0);
    g.catchPot(b, __k.pot('fire'));
    const b2 = __k.start(0);
    g.catchPot(b2, __k.pot('magnet'));
    return g.queuedPower;
  });
  assert.equal(r, 'magnet');
}));

test('[B3 poder: multibola] guardado faz o próximo disparo já sair com bola extra', () => open(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game; g.loadLevel(0, 'aim'); g.queuedPower = 'multiball';
    g.fire();
    return { balls: g.balls.length, queued: g.queuedPower };
  });
  assert.deepEqual(r, { balls: 3, queued: null });
}));

test('[B3 poder: bola de fogo] atravessa pino sem ricochetear, mas ainda pontua', () => open(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game; g.loadLevel(0, 'aim'); g.queuedPower = 'fire'; g.fire();
    const b = g.balls[0], p = g.pegs.find(q => q.type === 'blue' && !q.hit && !q.purple);
    __k.put(b, p.x - 15, p.y, 400, 0);
    const s0 = g.score;
    g.stepBall(b, 1 / 240);
    return { fireball: b.fireball, hit: p.hit, gained: g.score - s0, vxSign: Math.sign(b.vx) };
  });
  assert.equal(r.fireball, true);
  assert.equal(r.hit, true);
  assert.equal(r.gained, 10);
  assert.equal(r.vxSign, 1, 'a bola de fogo não deveria ricochetear: continua indo para a direita');
}));

test('[B3 poder: ímã] puxa a bola rumo ao laranja mais próximo', () => open(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game; g.loadLevel(0, 'aim'); g.queuedPower = 'magnet'; g.fire();
    const b = g.balls[0], p = g.pegs.find(q => q.type === 'orange' && !q.hit);
    g.pegs.forEach(q => { if (q !== p && q.type === 'orange') q.type = 'blue'; }); // isola o alvo: só um laranja na mesa
    __k.put(b, p.x - 60, p.y, 0, 0);
    const vx0 = b.vx;
    g.stepBall(b, 1 / 240);
    return { orangePull: b.orangePull, vxGrew: b.vx > vx0 };
  });
  assert.equal(r.orangePull, true);
  assert.ok(r.vxGrew, 'o ímã deveria acelerar a bola rumo ao laranja (para a direita)');
}));

test('[B3 poder: multiplicador x2] dobra os pontos dos pinos nesse disparo, sem mudar a tabela', () => open(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game; g.loadLevel(0, 'aim'); g.queuedPower = 'mult2'; g.fire();
    const p = g.pegs.find(q => q.type === 'blue' && !q.purple);
    const s0 = g.score; g.registerHit(p);
    return { gained: g.score - s0, mult: g.mult, powerX2: g.powerX2 };
  });
  assert.deepEqual(r, { gained: 20, mult: 1, powerX2: true });
}));

test('[B3 poder: escudo] salva-bola garantido nesse disparo (sem o limite de 5 s)', () => open(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game; g.loadLevel(0, 'aim'); g.queuedPower = 'shield'; g.fire();
    g.saverT -= 50000;                                // bem além dos 5 s normais
    return { saverT: g.saverT, saved: g.trySave(g.balls[0]) };
  });
  assert.ok(r.saverT > 0, 'o escudo deveria durar muito mais que os 5 s normais: ' + r.saverT);
  assert.equal(r.saved, true);
}));

test('[B3 poder: bomba] explode os pinos próximos do lançador ao disparar', () => open(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game; g.loadLevel(0, 'aim');
    g.pegs = g.pegs.filter(p => Math.hypot(p.x - g.launcher.x, p.y - g.launcher.y) >= 95); // limpa a área do lançador
    g.pegs.push({ x: g.launcher.x, y: g.launcher.y + 60, x0: 0, y0: 0, r: PHYS.pegR, type: 'blue', hit: false, cleared: false, glow: 0, purple: false, motion: null, spin: 0, rot: 0 });
    const n0 = g.pegs.length, s0 = g.score;
    g.queuedPower = 'bomb'; g.fire();
    return { gained: g.score - s0, removed: n0 - g.pegs.length };
  });
  assert.equal(r.gained, 10);
  assert.equal(r.removed, 1);
}));

test('[B3 poder: chuva de ouro] dá pontos na hora, não fica guardado', () => open(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game; g.loadLevel(0, 'aim');
    const s0 = g.score;
    g.catchPot({ dead: false }, __k.pot('gold'));
    return { gained: g.score - s0, queued: g.queuedPower };
  });
  assert.deepEqual(r, { gained: 3000, queued: null });
}));

test('[B3 poder: roda da sorte] sorteia um dos outros poderes (determinístico com Math.random travado)', () => open(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game; g.loadLevel(0, 'aim');
    const orig = Math.random; Math.random = () => 0;    // sempre a primeira opção da lista
    g.catchPot({ dead: false }, __k.pot('wheel'));
    Math.random = orig;
    return g.queuedPower;
  });
  assert.equal(r, 'shield');
}));

/* ---------- corrida e idempotência ---------- */
test('[B3 corrida] duas bolas no mesmo vaso no mesmo sub-passo: entrega o poder uma vez só', () => open(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game; g.loadLevel(0, 'aim'); g.fire(); g.multiball();
    const [a, b] = g.balls, p = __k.pot('fire');
    __k.put(a, p.x, TABLE.H - 44, 0, 150); __k.put(b, p.x, TABLE.H - 44, 0, 150);
    g.stepBall(a, 1 / 240); g.stepBall(b, 1 / 240);
    return { pots: g.stats.pots, queued: g.queuedPower };
  });
  assert.deepEqual(r, { pots: 1, queued: 'fire' });
}));

test('[B3 idempotência] vaso (mesma bola): pedir 2 vezes vale 1', () => open(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game; g.loadLevel(0, 'aim'); g.fire();
    const b = g.balls[0], p = __k.pot('bomb');
    __k.put(b, p.x, TABLE.H - 44, 0, 150);
    g.stepBall(b, 1 / 240);
    const after1 = g.stats.pots;
    g.stepBall(b, 1 / 240);                             // a bola já está morta: stepBall sai logo no início
    return { after1, after2: g.stats.pots };
  });
  assert.deepEqual(r, { after1: 1, after2: 1 });
}));
