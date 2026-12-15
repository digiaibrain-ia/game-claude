'use strict';
/* tests/feedback.test.js — correções pedidas pelo usuário depois do B4, contra o jogo real:
   bola presa num loop no magneto (anti-ressonância), nova faixa central de palhetas,
   palhetas laterais verticais e mira automática do canhão. */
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

/* ---------- palhetas laterais verticais ---------- */
test('[correção] palheta lateral: ativa com o mesmo botão da palheta grande e rebate a bola', () => withGame(async ({ page }) => {
  await G(page, kit);
  const r = await G(page, () => {
    const g = __game, b = __k.start(0), f = g.sideFlippers[0];
    g.flippers[0].pressed = true;
    for (let i = 0; i < 10; i++) { g.flippers[0].update(1 / 240); f.pressed = g.flippers[0].pressed; f.update(1 / 240); }
    const pressed = f.pressed;
    const tip = f.pointAt(1, f.angle);
    __k.put(b, tip[0], tip[1], -200, 0);                // vindo na direção da ponta ativa
    g.stepBall(b, 1 / 240);
    return { pressed, vx: b.vx, dead: b.dead };
  });
  assert.equal(r.pressed, true, 'a palheta lateral segue o mesmo botão da palheta grande');
  assert.ok(!r.dead);
  assert.ok(r.vx > -200, 'a batida na palheta lateral ativa deveria desviar a bola: ' + r.vx);
}));

test('[correção] palheta lateral: fica quase vertical em repouso (perto da parede)', () => withGame(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game, [l, rr] = g.sideFlippers;
    const tl = l.pointAt(1, l.angle), tr = rr.pointAt(1, rr.angle);
    return { dxl: Math.abs(tl[0] - l.px), dyl: Math.abs(tl[1] - l.py), dxr: Math.abs(tr[0] - rr.px), dyr: Math.abs(tr[1] - rr.py) };
  });
  assert.ok(r.dyl > r.dxl, 'palheta esquerda em repouso aponta mais na vertical: ' + JSON.stringify(r));
  assert.ok(r.dyr > r.dxr, 'palheta direita em repouso aponta mais na vertical: ' + JSON.stringify(r));
}));

/* ---------- mira automática do canhão ---------- */
test('[correção] canhão: a mira varia a cada disparo e repete depois de 5 (determinístico)', () => withGame(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game;
    g.loadLevel(0, 'aim');
    const c = g.cannons[0];
    const offsets = [];
    for (let i = 0; i < 10; i++) { c.launch({}); offsets.push(c.aimOffset); }
    return offsets;
  });
  assert.equal(r[0], 0, 'o primeiro disparo mira exatamente no ponto marcado (sem desvio)');
  assert.ok(r.some(o => o !== 0), 'os disparos seguintes variam a mira');
  for (let i = 0; i < 5; i++) assert.equal(r[i], r[i + 5], 'o padrão se repete a cada 5 disparos');
}));

test('[correção] canhão: a bola sempre pousa dentro da mesa, mesmo com a mira variando', () => withGame(async ({ page }) => {
  await G(page, kit);
  const r = await G(page, async () => {
    const g = __game;
    const landings = [];
    for (const c of g.cannons) {
      for (let i = 0; i < 5; i++) {
        g.loadLevel(0, 'aim'); g.fire();
        const b = g.balls[0];
        __k.put(b, c.x, c.y, 0, 0);
        c.launch(b);
        __k.run(b, () => !b.air, 600);
        landings.push(b.x);
      }
    }
    return { landings, L: TABLE.L, R: TABLE.R };
  });
  for (const x of r.landings) assert.ok(x >= r.L && x <= r.R, 'pouso fora da mesa: ' + x);
}));

/* ---------- "loop de bola": bumpers perto um do outro trocando a bola sempre com a mesma força ---------- */
test('[correção] bumper: quiques seguidos (menos de 0,6 s, sem tocar em mais nada) perdem força até sair do loop', () => withGame(async ({ page }) => {
  await G(page, kit);
  const r = await G(page, () => {
    const g = __game, b = __k.start(0), bp = g.bumpers[0];
    const speeds = [];
    for (let i = 0; i < 6; i++) {
      __k.put(b, bp.x, bp.y - bp.r - 1, 0, 50);   // sempre "cai" igual: sem o freio, quicaria pra sempre a 650
      bp.collide(b, g.time + i * 0.1);            // menos de 0,6 s entre uma e outra: conta como loop
      speeds.push(Math.hypot(b.vx, b.vy));
    }
    return speeds;
  });
  assert.equal(r[0], 650, 'o primeiro quique é o normal, sem freio');
  assert.ok(r[4] < 650 && r[5] < r[4], 'depois de alguns quiques seguidos a força vai caindo: ' + JSON.stringify(r));
}));

test('[correção] bumper: um quique isolado (mais de 0,6 s depois do outro) não conta como loop', () => withGame(async ({ page }) => {
  await G(page, kit);
  const r = await G(page, () => {
    const g = __game, b = __k.start(0), bp = g.bumpers[0];
    __k.put(b, bp.x, bp.y - bp.r - 1, 0, 50); bp.collide(b, 10);
    __k.put(b, bp.x, bp.y - bp.r - 1, 0, 50); bp.collide(b, 11);   // 1 s depois: não é loop
    return Math.hypot(b.vx, b.vy);
  });
  assert.equal(r, 650, 'quique isolado continua com a força cheia');
}));
