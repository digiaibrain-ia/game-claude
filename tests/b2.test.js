'use strict';
/* tests/b2.test.js — MARCO B2: região abaixo das palhetas (mini-palhetas, kickers de saída, salva-bola e
   pista de retorno), contra o jogo real. Mesmo estilo do b1.test.js: bola numa situação exata, física
   sub-passo a sub-passo (1/240 s). */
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
    run(b, cond, max = 2400) { let n = 0; while (n < max && !cond()) { __game.stepBall(b, 1 / 240); n++; } return n; }
  };
};
const open = fn => withGame(async s => { await G(s.page, kit); await fn(s); });

/* ---------- mini-palhetas ---------- */
test('[B2 mini-palheta] bate na mini-palheta esquerda e é rebatida (não atravessa)', () => open(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game, b = __k.start(0), f = g.miniFlippers[0];
    const tip = f.pointAt(1, f.angle);
    __k.put(b, tip[0], tip[1], 0, 300);     // caindo bem em cima da ponta da mini-palheta
    g.stepBall(b, 1 / 240);
    return { vy: b.vy, dead: b.dead };
  });
  assert.ok(!r.dead);
  assert.ok(r.vy < 300, 'a velocidade vertical deveria cair ao bater na mini-palheta: ' + r.vy);
}));

test('[B2 mini-palheta] deixa uma fresta no centro (ainda dá para perder a bola por ali)', () => open(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game, [l, rr] = g.miniFlippers;
    const tl = l.pointAt(1, l.angle), tr = rr.pointAt(1, rr.angle);
    return { gap: tr[0] - tl[0] };
  });
  assert.ok(r.gap > 2 * 7 + 18, 'sem fresta nenhuma bola passaria entre as mini-palhetas: gap=' + r.gap);
}));

/* ---------- kicker de saída ---------- */
test('[B2 kicker de saída] só ativa com o canhão do lado apagado; segura, dá +100 e solta rumo ao centro', () => open(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game, b = __k.start(0), k = g.exitKickers[0], cn = g.cannons.find(c => c.side === k.side);
    cn.lit = true;                                   // canhão aceso: a bola é dele, não do kicker de saída
    __k.put(b, k.x, k.y, 0, 50);
    g.stepBall(b, 1 / 240);
    const blockedWhenLit = !b.hold;
    cn.lit = false;                                  // canhão apagado: agora o kicker de saída pega
    __k.put(b, k.x, k.y, 0, 50);
    const s0 = g.score;
    g.stepBall(b, 1 / 240);
    const caughtWhenUnlit = !!b.hold, gained = g.score - s0, exitkicks = g.stats.exitkicks;
    __k.run(b, () => !b.hold, 200);
    return { blockedWhenLit, caughtWhenUnlit, gained, exitkicks, vx: b.vx };
  });
  assert.ok(r.blockedWhenLit, 'com o canhão aceso o kicker de saída não deveria segurar a bola');
  assert.ok(r.caughtWhenUnlit, 'com o canhão apagado o kicker de saída deveria segurar a bola');
  assert.equal(r.gained, 100);
  assert.equal(r.exitkicks, 1);
  assert.ok(r.vx > 0, 'kicker de saída esquerdo solta a bola para o centro: vx=' + r.vx);
}));

/* ---------- salva-bola ---------- */
test('[B2 salva-bola] bola que cairia fora do balde é salva dentro dos 5 s, uma vez por jogada', () => open(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game, b = __k.start(0);
    __k.put(b, g.bucket.x > 270 ? 60 : 480, TABLE.H - 44, 0, 150);   // longe do balde
    g.stepBall(b, 1 / 240);
    return { dead: b.dead, lift: !!b.lift, saves: g.stats.saves, saverUsed: g.saverUsed };
  });
  assert.deepEqual(r, { dead: false, lift: true, saves: 1, saverUsed: true });
}));

test('[B2 salva-bola] já usado nesta jogada não salva de novo', () => open(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game; g.loadLevel(0, 'aim'); g.fire();
    g.saverUsed = true;                               // já gastou o salva-bola nesta jogada
    return g.trySave(g.balls[0]);
  });
  assert.equal(r, false);
}));

test('[B2 salva-bola] fora da janela de 5 s não salva', () => open(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game; g.loadLevel(0, 'aim'); g.fire();
    g.saverT = 0;                                     // os 5 s já passaram
    return g.trySave(g.balls[0]);
  });
  assert.equal(r, false);
}));

test('[B2 salva-bola] desligado durante a Extreme Fever', () => open(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game; g.loadLevel(0, 'aim'); g.fire(); g.startFever();
    return g.trySave(g.balls[0]);
  });
  assert.equal(r, false);
}));

test('[B2 salva-bola] o Bônus dos Sóis reacende o salva-bola, mesmo já tendo sido usado', () => open(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game, b = __k.start(0);
    g.saverT = 0; g.saverUsed = true;                 // já gasto e fora da janela
    for (const ro of g.rollovers) { __k.put(b, ro.x, ro.y, 0, 0); g.stepBall(b, 1 / 240); }
    return { saverT: g.saverT, saverUsed: g.saverUsed, lit: g.rollovers.filter(q => q.lit).length };
  });
  assert.ok(r.saverT > 0, 'o salva-bola deveria estar de novo disponível: saverT=' + r.saverT);
  assert.equal(r.saverUsed, false);
  assert.equal(r.lit, 0);
}));

/* ---------- pista de retorno ---------- */
test('[B2 pista de retorno] sobe em tempo real (não é teletransporte) e chega "parked" no fim do caminho', () => open(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game, b = __k.start(0);
    __k.put(b, g.bucket.x > 270 ? 60 : 480, TABLE.H - 44, 0, 150);
    g.stepBall(b, 1 / 240);                           // entra na pista de retorno (lift)
    const s0 = b.lift.s, y0 = b.y;
    g.stepBall(b, 1 / 240);                           // mais um passo pequeno
    const movedButNotDone = b.lift && b.lift.s > s0 && b.lift.s < g.returnLane.path.len && Math.abs(b.y - y0) > 0.01;
    const n = __k.run(b, () => b.parked, 3000);
    return { movedButNotDone, parkedAfter: b.parked, lift: b.lift, steps: n };
  });
  assert.ok(r.movedButNotDone, 'a bola deveria se mover aos poucos pela pista, não pular direto ao fim');
  assert.ok(r.parkedAfter, 'a bola deveria chegar "parked" ao fim da pista');
  assert.equal(r.lift, null);
  assert.ok(r.steps > 10, 'a subida deveria levar vários sub-passos: ' + r.steps);
}));

/* ---------- tiro grátis ---------- */
test('[B2 tiro grátis] fire() não gasta bola quando há um tiro grátis pendente', () => open(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game; g.loadLevel(0, 'aim'); g.freeShotPending = true;
    const l0 = g.ballsLeft; g.fire();
    return { left: g.ballsLeft, pending: g.freeShotPending, balls: g.balls.length, state: g.state, delta: g.ballsLeft - l0 };
  });
  assert.deepEqual(r, { left: 10, pending: false, balls: 1, state: 'play', delta: 0 });
}));

test('[B2 multibola] a bola salva espera "parked" até as outras baterem; só então vira tiro grátis', () => open(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game; g.loadLevel(0, 'aim'); g.fire();
    const live = g.balls[0];
    const parked = new Ball(241, 94, 0, 0); parked.parked = true;
    g.balls = [live, parked];
    g.update(1 / 60);                                 // uma bola ainda viva: a jogada continua
    const stillPlaying = g.state === 'play', pendingEarly = g.freeShotPending;
    live.dead = true;                                 // agora a bola viva "bateu"
    g.update(1 / 60);
    return { stillPlaying, pendingEarly, state: g.state, pending: g.freeShotPending, balls: g.balls.length };
  });
  assert.equal(r.stillPlaying, true);
  assert.equal(r.pendingEarly, false);
  assert.deepEqual({ state: r.state, pending: r.pending, balls: r.balls }, { state: 'aim', pending: true, balls: 0 });
}));
