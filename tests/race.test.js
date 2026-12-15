'use strict';
/* tests/race.test.js — FUNDAMENTO 1: dois eventos no MESMO quadro. Cada teste dispara os dois juntos
   (no mesmo bloco síncrono, sem avançar o tempo entre eles) e prova que só um tem efeito.
   O jogo é JavaScript de uma linha só: "mesmo quadro" = mesmo trecho síncrono antes do próximo update(). */
const assert = require('node:assert/strict');
const { openGame, newContext } = require('./helpers');

async function withGame(opts, fn) {
  const s = await openGame(opts);
  try { await fn(s); } finally { await s.ctx.close(); }
}
const G = (page, fn, arg) => page.evaluate(fn, arg);

/* Dispara eventos de ponteiro reais (os mesmos handlers do main.js) num ponto lógico da mesa. */
const pointerKit = () => {
  window.__ptr = (type, id, lx, ly) => {
    const v = window.__view, r = v.cv.getBoundingClientRect();
    const x = r.left + v.ox + (270 + (lx - 270) * v.s(ly)) * v.k, y = r.top + v.oy + ly * v.k;
    v.cv.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true }));
  };
};

test('[corrida] dois dedos soltos no mesmo quadro na mira disparam uma bola só', () => withGame({}, async ({ page }) => {
  await G(page, pointerKit);
  const r = await G(page, () => {
    const g = __game; g.loadLevel(0, 'aim');
    __ptr('pointerdown', 1, 200, 400); __ptr('pointerdown', 2, 340, 400);
    __ptr('pointerup', 1, 200, 400); __ptr('pointerup', 2, 340, 400);
    return { left: g.ballsLeft, balls: g.balls.length, state: g.state };
  });
  assert.deepEqual(r, { left: 9, balls: 1, state: 'play' });
}));

test('[corrida] fire() duas vezes no mesmo quadro gasta uma bola só', () => withGame({}, async ({ page }) => {
  const r = await G(page, () => { const g = __game; g.loadLevel(0, 'aim'); g.fire(); g.fire(); return { left: g.ballsLeft, balls: g.balls.length }; });
  assert.deepEqual(r, { left: 9, balls: 1 });
}));

test('[corrida] dois toques no mesmo quadro na tela de vitória avançam uma fase só', () => withGame({}, async ({ page }) => {
  const r = await G(page, () => { const g = __game; g.loadLevel(0, 'aim'); g.setState('win'); g.stateT = 1; g.tap(); g.tap(); return { lv: g.levelIdx, state: g.state }; });
  assert.deepEqual(r, { lv: 1, state: 'aim' });
}));

test('[corrida] dois toques no mesmo quadro na derrota reiniciam a fase uma vez só', () => withGame({}, async ({ page }) => {
  const r = await G(page, () => {
    const g = __game; g.loadLevel(3, 'aim'); g.setState('lose'); g.stateT = 1;
    let loads = 0; const orig = g.loadLevel.bind(g); g.loadLevel = (...a) => { loads++; return orig(...a); };
    g.tap(); g.tap(); g.loadLevel = orig;
    return { loads, lv: g.levelIdx, state: g.state };
  });
  assert.deepEqual(r, { loads: 1, lv: 3, state: 'aim' });
}));

test('[corrida] fim de jogada processado duas vezes no mesmo quadro paga o bônus de fase uma vez só', () => withGame({}, async ({ page }) => {
  const r = await G(page, () => {
    const g = __game; g.loadLevel(0, 'aim'); g.fire();
    for (const p of g.pegs) if (p.type === 'orange') g.registerHit(p);
    g.balls = [];                                     // a bola acabou de sair
    const s0 = g.score; g.endTurn(); g.endTurn();
    return { gained: g.score - s0, bonus: g.bonus, state: g.state };
  });
  assert.equal(r.state, 'win');
  assert.equal(r.gained, r.bonus, 'o bônus foi pago mais de uma vez');
}));

test('[corrida] derrota processada duas vezes no mesmo quadro toca o fim de jogo uma vez só', () => withGame({}, async ({ page }) => {
  const r = await G(page, () => {
    const g = __game; g.loadLevel(0, 'aim'); g.ballsLeft = 1; g.fire(); g.balls = [];
    let n = 0; const orig = g.audio.lose; g.audio.lose = () => { n++; };
    g.endTurn(); g.endTurn(); g.audio.lose = orig;
    return { n, state: g.state };
  });
  assert.deepEqual(r, { n: 1, state: 'lose' });
}));

test('[corrida] as duas palhetas no mesmo quadro sobem juntas; soltar um dedo não solta a outra', () => withGame({}, async ({ page }) => {
  await G(page, pointerKit);
  const r = await G(page, () => {
    const g = __game; g.loadLevel(0, 'aim'); g.fire();
    __ptr('pointerdown', 1, 100, 600); __ptr('pointerdown', 2, 440, 600);
    g.update(1 / 60);
    const both = g.flippers.map(f => f.pressed);
    __ptr('pointerup', 1, 100, 600);
    g.update(1 / 60);
    const after = g.flippers.map(f => f.pressed);
    __ptr('pointerup', 2, 440, 600);
    return { both, after };
  });
  assert.deepEqual(r, { both: [true, true], after: [false, true] });
}));

test('[corrida] duas bolas no mesmo pino no mesmo sub-passo pontuam uma vez só', () => withGame({}, async ({ page }) => {
  const r = await G(page, () => {
    const g = __game; g.loadLevel(0, 'aim'); g.fire(); g.multiball();
    const p = g.pegs.find(q => q.type === 'blue' && !q.purple && !q.motion);
    const [a, b] = g.balls;
    a.x = p.x - 12; a.y = p.y; a.vx = 50; a.vy = 0;
    b.x = p.x + 12; b.y = p.y; b.vx = -50; b.vy = 0;
    const s0 = g.score, h0 = g.shotHits;
    g.stepBall(a, 1 / 240); g.stepBall(b, 1 / 240);
    return { pts: g.score - s0, hits: g.shotHits - h0 };
  });
  assert.deepEqual(r, { pts: 10, hits: 1 });
}));

test('[corrida] duas bolas no último laranja no mesmo quadro ativam a Extreme Fever uma vez só', () => withGame({}, async ({ page }) => {
  const r = await G(page, () => {
    const g = __game; g.loadLevel(0, 'aim'); g.fire(); g.multiball();
    const oranges = g.pegs.filter(p => p.type === 'orange');
    oranges.slice(1).forEach(p => g.registerHit(p));
    const last = oranges[0];
    let n = 0; const orig = g.startFever.bind(g); g.startFever = () => { n++; orig(); };
    const [a, b] = g.balls;
    a.x = last.x - 12; a.y = last.y; a.vx = 50; a.vy = 0;
    b.x = last.x + 12; b.y = last.y; b.vx = -50; b.vy = 0;
    g.stepBall(a, 1 / 240); g.stepBall(b, 1 / 240);
    return { n, done: g.orangeDone, total: g.orangeTotal };
  });
  assert.equal(r.n, 1); assert.equal(r.done, r.total);
}));

/* ---------- marco B1: elementos que seguram a bola ou pagam prêmio ---------- */
/* Kit na página: fase 1 em jogo com duas bolas (a do disparo e uma da multibola) e "pôr bolas num ponto" */
const ballKit = () => {
  window.__two = () => { const g = __game; g.loadLevel(0, 'aim'); g.fire(); g.multiball(); return g.balls.slice(0, 2); };
  window.__put = (balls, x, y, vx, vy) => balls.forEach(q => { q.x = q.px = x; q.y = q.py = y; q.vx = vx; q.vy = vy; });
};
const withBalls = fn => withGame({}, async s => { await G(s.page, ballKit); await fn(s); });

test('[corrida] duas bolas no kicker no mesmo sub-passo: segura e paga uma só', () => withBalls(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game, [a, b] = __two(), k = g.kickers[0], s0 = g.score;
    __put([a, b], k.x, k.y - 2, 0, 30);
    g.stepBall(a, 1 / 240); g.stepBall(b, 1 / 240);
    return { held: [a, b].filter(q => q.hold).length, pts: g.score - s0, kicks: g.stats.kicks };
  });
  assert.deepEqual(r, { held: 1, pts: 200, kicks: 1 });
}));

test('[corrida] duas bolas no mesmo kicker de saída no mesmo sub-passo (B2): segura e paga uma só', () => withBalls(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game, [a, b] = __two(), k = g.exitKickers[0], s0 = g.score;
    g.cannons.find(c => c.side === k.side).lit = false;
    __put([a, b], k.x, k.y - 2, 0, 30);
    g.stepBall(a, 1 / 240); g.stepBall(b, 1 / 240);
    return { held: [a, b].filter(q => q.hold).length, pts: g.score - s0, exitkicks: g.stats.exitkicks };
  });
  assert.deepEqual(r, { held: 1, pts: 100, exitkicks: 1 });
}));

test('[corrida] duas bolas no magneto no mesmo sub-passo: segura e paga uma só', () => withBalls(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game, [a, b] = __two(), m = g.magnets[0], s0 = g.score;
    __put([a, b], m.x, m.y, 0, 0);
    g.stepBall(a, 1 / 240); g.stepBall(b, 1 / 240);
    return { held: [a, b].filter(q => q.hold).length, pts: g.score - s0, magnets: g.stats.magnets };
  });
  assert.deepEqual(r, { held: 1, pts: 150, magnets: 1 });
}));

test('[corrida] duas bolas no mesmo canhão aceso no mesmo sub-passo: gasta uma carga e lança uma só', () => withBalls(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game, [a, b] = __two(), c = g.cannons[0], s0 = g.score;
    __put([a, b], 66, 650, 0, 100);
    g.stepBall(a, 1 / 240); g.stepBall(b, 1 / 240);
    return { held: [a, b].filter(q => q.hold).length, pts: g.score - s0, lit: c.lit, cannons: g.stats.cannons };
  });
  assert.deepEqual(r, { held: 1, pts: 500, lit: false, cannons: 1 });
}));

test('[corrida] duas bolas no mesmo alvo no mesmo sub-passo: o alvo cai e paga uma vez', () => withBalls(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game, [a, b] = __two(), t = g.dropBanks[0].targets[0], s0 = g.score;
    __put([a], t.x - 3, t.y - 13, 0, 200); __put([b], t.x + 3, t.y - 13, 0, 200);
    g.stepBall(a, 1 / 240); g.stepBall(b, 1 / 240);
    return { pts: g.score - s0, drops: g.stats.drops };
  });
  assert.deepEqual(r, { pts: 200, drops: 1 });
}));

test('[corrida] duas bolas derrubando os 2 últimos alvos no mesmo sub-passo: o bônus do banco sai uma vez', () => withBalls(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game, [a, b] = __two(), T = g.dropBanks[0].targets, s0 = g.score;
    T[0].up = false; T[1].up = false;
    __put([a], T[2].x, T[2].y - 13, 0, 200); __put([b], T[3].x, T[3].y - 13, 0, 200);
    g.stepBall(a, 1 / 240); g.stepBall(b, 1 / 240);
    return { pts: g.score - s0, banks: g.stats.banks };
  });
  assert.deepEqual(r, { pts: 200 + 200 + 2000, banks: 1 });
}));

test('[corrida] duas bolas completando a rampa no mesmo sub-passo: cada uma paga a sua volta e acende um canhão diferente', () => withBalls(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game, [a, b] = __two(), tr = g.tracks[0], s0 = g.score;
    g.cannons.forEach(c => { c.lit = false; });
    for (const q of [a, b]) tr.place(q, 'A', tr.segs.A.len - 0.5, 300);
    g.stepBall(a, 1 / 240); g.stepBall(b, 1 / 240);
    return { pts: g.score - s0, ramps: g.stats.ramps, lit: g.cannons.map(c => c.lit) };
  });
  assert.deepEqual(r, { pts: 600, ramps: 2, lit: [true, true] });
}));

test('[corrida] spinner paga por meia-volta da placa, não por bola: com 3 bolas em jogo paga o mesmo que com 1', () => withGame({}, async ({ page }) => {
  const r = await G(page, () => {
    const g = __game, out = [];
    for (const n of [1, 3]) {
      g.loadLevel(0, 'aim'); g.fire(); if (n === 3) g.multiball();
      g.balls.forEach(q => { q.hold = { kind: 'kicker', el: { busy: true }, t: 99 }; });   // bolas paradas, fora do caminho
      g.spinners[0].omega = 30;
      const s0 = g.score;
      for (let i = 0; i < 480; i++) g.substep(1 / 240);
      out.push({ balls: g.balls.length, pts: g.score - s0 });
    }
    return out;
  });
  assert.deepEqual(r.map(x => x.balls), [1, 3]);
  assert.ok(r[0].pts > 0); assert.equal(r[1].pts, r[0].pts);
}));

test('[corrida] duas abas salvando o recorde: o maior valor vence', async () => {
  const ctx = await newContext();                     // mesmo contexto = mesmo localStorage (duas abas)
  try {
    const A = await openGame({ ctx }), B = await openGame({ ctx });   // as duas leram recorde 0
    await G(A.page, () => { __game.score = 1000; __game.saveBest(); });
    await G(B.page, () => { __game.score = 500; __game.saveBest(); });
    const raw = await G(A.page, () => localStorage.getItem('templo-best'));
    assert.equal(raw, '1000', 'a aba B sobrescreveu o recorde maior da aba A');
  } finally { await ctx.close(); }
});
