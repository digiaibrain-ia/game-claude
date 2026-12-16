'use strict';
/* tests/b1.test.js — MARCO B1: física de rampa e os novos elementos de pinball, contra o jogo real.
   Cada teste põe a bola numa situação exata e avança a física sub-passo a sub-passo (1/240 s). */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { ROOT, openGame } = require('./helpers');

async function withGame(fn, opts = {}) {
  const s = await openGame(opts);
  try { await fn(s); } finally { await s.ctx.close(); }
}
const G = (page, fn, arg) => page.evaluate(fn, arg);

/* Ferramentas dentro da página */
const kit = () => {
  window.__k = {
    start(n = 0) { const g = __game; g.loadLevel(n, 'aim'); g.fire(); return g.balls[0]; },
    put(b, x, y, vx, vy) { b.x = b.px = x; b.y = b.py = y; b.vx = vx; b.vy = vy; b.trail = []; },
    /* avança só esta bola até cond() ficar verdadeira (ou o limite); devolve quantos sub-passos deu */
    run(b, cond, max = 2400) { let n = 0; while (n < max && !cond()) { __game.stepBall(b, 1 / 240); n++; } return n; },
    angDiff(a, b) { return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))); }
  };
};
const open = fn => withGame(async s => { await G(s.page, kit); await fn(s); });

/* ---------- rampa: física 1D ---------- */
test('[B1 rampa] bola lenta entra pela porta lateral, sobe, para e desce de volta: sai embaixo da pista, sem pontos de rampa', () => open(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game, b = __k.start(0), s0 = g.score;
    __k.put(b, 484, 330, 400, 0);                       // indo para a direita, devagar, na altura da porta
    __k.run(b, () => b.track, 4);
    const entered = !!b.track, v0 = b.track && b.track.v;
    __k.run(b, () => !b.track);
    return { entered, v0, rollbacks: g.stats.rollbacks, ramps: g.stats.ramps, gained: g.score - s0, y: b.y, vy: b.vy, air: b.air };
  });
  assert.ok(r.entered, 'a bola deveria entrar pela porta');
  // o funil mede o alinhamento com a direção que a porta aceita (reta, para a direita), não com a subida
  // quase vertical do trilho; essa bola entra reta na porta, então guarda os 100% máximos do funil
  assert.ok(Math.abs(r.v0 - 1.0 * 399.2) < 3, 'entrando reta na porta o funil guarda 100% da velocidade: ' + r.v0);
  assert.equal(r.rollbacks, 1); assert.equal(r.ramps, 0);
  assert.equal(r.gained, 0, 'voltar pela rampa não paga');
  assert.ok(r.y >= 423 && r.vy > 0 && !r.air, 'sai embaixo da pista, descendo e no chão');
}));

test('[B1 rampa] a porta só aceita bola no chão indo para dentro (saindo da pista ou voando, não entra)', () => open(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game, b = __k.start(0);
    __k.put(b, 488, 330, -400, 0); __k.run(b, () => b.track, 4);
    const leaving = !!b.track;
    __k.put(b, 484, 330, 600, -300); b.air = true; b.z = 30; b.vz = 0; __k.run(b, () => b.track, 4);
    return { leaving, flying: !!b.track };
  });
  assert.deepEqual(r, { leaving: false, flying: false });
}));

test('[B1 rampa] bola rápida completa: +300 pelo trecho A e +500 pelo trecho B; o desvio alterna A e B e cada volta acende um canhão', () => open(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game, b = __k.start(0), out = [];
    g.cannons.forEach(c => { c.lit = false; });
    for (let k = 0; k < 2; k++) {
      const s0 = g.score; let route = null;
      b.trackCool = 0; __k.put(b, 484, 330, 700, -700);
      __k.run(b, () => b.track, 4);
      __k.run(b, () => { if (b.track && b.track.seg !== 'main') route = b.track.seg; return !b.track; });
      out.push({ route, gained: g.score - s0, end: [Math.round(b.x), Math.round(b.y)], lit: g.cannons.map(c => c.lit) });
    }
    return { out, ramps: g.stats.ramps, rollbacks: g.stats.rollbacks };
  });
  assert.deepEqual(r.out.map(o => o.route), ['A', 'B']);
  assert.deepEqual(r.out.map(o => o.gained), [300, 500]);
  assert.deepEqual(r.out[0].end, [430, 96], 'trecho A termina no alto, à direita');
  assert.deepEqual(r.out[1].end, [38, 150], 'trecho B leva à pista esquerda');
  assert.deepEqual(r.out.map(o => o.lit), [[true, false], [true, true]]);
  assert.equal(r.ramps, 2); assert.equal(r.rollbacks, 0);
}));

test('[B1 rampa] energia: no trilho plano a bola só freia pelo atrito; numa subida ela para na altura certa e volta mais lenta', () => open(async ({ page }) => {
  const r = await G(page, () => {
    const b = __k.start(0);
    const flat = new Track({ id: 'plano', segs: { main: { pts: [[100, 300], [440, 300]], z: [0, 0] } } });
    flat.place(b, 'main', 0, 400);
    const vs = [];
    for (let i = 0; i < 120; i++) { flat.step(b, 1 / 240, null); vs.push(b.track.v); }
    const up = new Track({ id: 'subida', segs: { main: { pts: [[300, 600], [300, 200]], z: [0, 40] } } });
    up.place(b, 'main', 0, 500);
    let back = null, top = 0;
    for (let i = 0; i < 2400 && b.track; i++) {
      up.step(b, 1 / 240, ev => { if (ev.type === 'rollback') back = Math.hypot(b.vx, b.vy); });
      if (b.track) top = Math.max(top, b.track.s);
    }
    return { v05: vs[vs.length - 1], mono: vs.every((v, i) => i === 0 || v <= vs[i - 1]), back, top };
  });
  // plano: dv/dt = -(40 + 0,00015·v²) => de 400 px/s, em 0,5 s, cai para ~368 px/s
  assert.ok(r.mono, 'no plano a bola nunca acelera');
  assert.ok(r.v05 > 362 && r.v05 < 372, 'velocidade depois de 0,5 s: ' + r.v05);
  // subida: desacelera 470 (mesa) + 100 (z) + 40 (atrito) + arrasto => para em ~200 px e volta a ~458 px/s
  assert.ok(r.top > 190 && r.top < 210, 'altura máxima: ' + r.top);
  assert.ok(r.back > 420 && r.back < 500, 'volta mais devagar do que entrou: ' + r.back);
}));

test('[B1 rampa] loop (fase 2): devagar demais no alto a bola cai e pousa; rápida completa e paga +500 do loop', () => open(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game, b = __k.start(1), tr = g.tracks[0];
    let s0 = g.score;
    tr.place(b, 'loop', 0, 60);
    __k.run(b, () => !b.track);
    const slow = { air: b.air, z: b.z, falloffs: g.stats.falloffs, gained: g.score - s0 };
    __k.run(b, () => !b.air, 600);
    slow.landed = !b.air && b.z === 0;
    s0 = g.score;
    tr.place(b, 'loop', 0, 420);
    __k.run(b, () => !b.track);
    return { slow, fast: { gained: g.score - s0, loops: g.stats.loops, end: [Math.round(b.x), Math.round(b.y)] } };
  });
  assert.deepEqual([r.slow.air, r.slow.falloffs, r.slow.gained], [true, 1, 0]);
  assert.ok(r.slow.z > 10, 'cai do alto do loop: z=' + r.slow.z);
  assert.ok(r.slow.landed, 'pousa na mesa');
  assert.equal(r.fast.gained, 500 + 300, 'loop + rampa completa');
  assert.equal(r.fast.loops, 1);
  assert.deepEqual(r.fast.end, [38, 150]);
}));

test('[B1 rampa] voltar e passar de novo pelo fim do loop na mesma volta não paga o loop outra vez', () => open(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game, b = __k.start(1), tr = g.tracks[0], L = tr.segs.loop, s0 = g.score, segs = [];
    tr.place(b, 'loop', L.len - 0.5, 300);
    g.stepBall(b, 1 / 240); segs.push(b.track.seg);          // passa para "out": paga o loop
    b.track.v = -300; g.stepBall(b, 1 / 240); segs.push(b.track.seg);   // volta para o loop
    b.track.v = 300; g.stepBall(b, 1 / 240); segs.push(b.track.seg);    // passa de novo
    return { segs, gained: g.score - s0 };
  });
  assert.deepEqual(r.segs, ['out', 'loop', 'out']);
  assert.equal(r.gained, 500);
}));

test('[B1 rampa] espiral (fase 3): a bola desce girando, sai mais rápida do que entrou e paga +300 da espiral', () => open(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game, b = __k.start(2), tr = g.tracks[0], s0 = g.score;
    let vout = null;
    tr.place(b, 'spiral', 0, 200);
    __k.run(b, () => { if (vout === null && b.track && b.track.seg === 'out') vout = b.track.v; return !b.track; });
    return { vout, gained: g.score - s0, loops: g.stats.loops };
  });
  assert.ok(r.vout > 200, 'sai mais rápida: ' + r.vout);
  assert.equal(r.gained, 300 + 300, 'espiral + rampa completa');
  assert.equal(r.loops, 1);
}));

/* ---------- spinner ---------- */
test('[B1 spinner] a bola atravessa o spinner (perde só 4%); bola rápida faz girar mais e pagar mais, 25 por meia-volta', () => open(async ({ page }) => {
  const r = await G(page, () => {
    const out = [];
    for (const v of [150, 700]) {
      const g = __game, b = __k.start(0);
      __k.put(b, 42, 239.5, 0, v);
      g.stepBall(b, 1 / 240);
      const crossed = b.y > 240, ratio = b.vy / v;
      b.dead = true;                                      // a bola sai; o spinner continua girando
      const s0 = g.score;
      for (let i = 0; i < 240 * 6; i++) g.stepWorld(1 / 240);
      out.push({ crossed, ratio, pts: g.score - s0, spins: g.stats.spins });
    }
    return out;
  });
  assert.ok(r.every(x => x.crossed), 'atravessa');
  assert.ok(r.every(x => x.ratio > 0.95 && x.ratio < 0.98), 'perde ~4% da velocidade (a gravidade soma um pouco): ' + r.map(x => x.ratio));
  assert.ok(r[0].pts > 0 && r[1].pts > r[0].pts * 3, 'rápida paga bem mais: ' + r.map(x => x.pts));
  assert.ok(r.every(x => x.pts === x.spins * 25));
}));

/* ---------- magneto ---------- */
test('[B1 magneto] puxa a bola, segura 0,45 s (+150), lança a 560 px/s no laranja mais próximo e desliga por 1,8 s', () => open(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game, b = __k.start(0), m = g.magnets[0], s0 = g.score;
    __k.put(b, m.x, m.y - 14, 0, 0);
    const nPull = __k.run(b, () => b.hold, 240);
    const held = !!b.hold && b.hold.kind === 'magnet', gained = g.score - s0;
    const nHold = __k.run(b, () => !b.hold, 240);
    const sp = Math.hypot(b.vx, b.vy), dir = Math.atan2(b.vy, b.vx);
    let best = null, bd = 1e9;
    for (const p of g.pegs) if (p.type === 'orange' && !p.hit) { const d = Math.hypot(p.x - m.x, p.y - m.y); if (d < bd) { bd = d; best = p; } }
    const off = __k.angDiff(dir, Math.atan2(best.y - m.y, best.x - m.x));
    const cool = m.cool;
    __k.put(b, m.x, m.y, 0, 0); g.stepBall(b, 1 / 240);
    const heldInCool = !!b.hold;
    for (let i = 0; i < 240 * 1.85; i++) g.stepWorld(1 / 240);
    __k.put(b, m.x, m.y, 0, 0); g.stepBall(b, 1 / 240);
    return { nPull, held, gained, nHold, sp, off, cool, heldInCool, heldAfter: !!b.hold };
  });
  assert.ok(r.held && r.nPull < 120, 'puxou e segurou em menos de 0,5 s');
  assert.equal(r.gained, 150);
  assert.ok(Math.abs(r.nHold - 0.45 * 240) <= 2, 'segura 0,45 s: ' + r.nHold);
  assert.ok(Math.abs(r.sp - 560) < 1, 'lança a 560 px/s');
  assert.ok(r.off < 0.35, 'na direção do laranja (mirando um pouco acima pela gravidade): ' + r.off);
  assert.ok(Math.abs(r.cool - 1.8) < 0.01);
  assert.equal(r.heldInCool, false, 'desligado durante a recarga');
  assert.equal(r.heldAfter, true, 'volta a funcionar depois da recarga');
}));

/* ---------- borracha ---------- */
test('[B1 borracha] a borracha rebate a bola com pelo menos 380 px/s (+10); bola encostada não ganha impulso nem pontos', () => open(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game, b = __k.start(0), rb = g.rubbers[0];
    const dx = rb.b[0] - rb.a[0], dy = rb.b[1] - rb.a[1], L = Math.hypot(dx, dy);
    let nx = -dy / L, ny = dx / L; if (ny > 0) { nx = -nx; ny = -ny; }          // normal para cima
    const mx = (rb.a[0] + rb.b[0]) / 2, my = (rb.a[1] + rb.b[1]) / 2;
    let s0 = g.score;
    __k.put(b, mx + nx * 13, my + ny * 13, 0, 200);
    g.stepBall(b, 1 / 240);
    const hit = { vn: b.vx * nx + b.vy * ny, gained: g.score - s0 };
    s0 = g.score;
    __k.put(b, mx + nx * 13.5, my + ny * 13.5, 0, 0);
    g.stepBall(b, 1 / 240);
    return { hit, rest: { vn: b.vx * nx + b.vy * ny, gained: g.score - s0 }, n: g.stats.rubbers };
  });
  assert.ok(r.hit.vn >= 379, 'rebate com pelo menos 380 px/s: ' + r.hit.vn);
  assert.equal(r.hit.gained, 10);
  assert.ok(r.rest.vn < 30, 'encostada não ganha impulso: ' + r.rest.vn);
  assert.equal(r.rest.gained, 0); assert.equal(r.n, 1);
}));

/* ---------- portal ---------- */
test('[B1 portal] entra no A e sai no B na direção marcada, com velocidade entre 300 e 620 (+100); sem reentrada logo em seguida', () => open(async ({ page }) => {
  const r = await G(page, () => {
    const out = [];
    for (const v of [100, 450, 1000]) {
      const g = __game, b = __k.start(0), p = g.portals[0], s0 = g.score;
      __k.put(b, p.a.x - 5, p.a.y, v, 0);
      g.stepBall(b, 1 / 240);
      const res = { at: [b.x, b.y], sp: Math.hypot(b.vx, b.vy), off: __k.angDiff(Math.atan2(b.vy, b.vx), p.b.angle), gained: g.score - s0, cool: b.portalCool };
      __k.put(b, p.a.x - 5, p.a.y, v, 0); g.stepBall(b, 1 / 240);
      res.again = Math.hypot(b.x - p.b.x, b.y - p.b.y) < 1;
      out.push(res);
    }
    return { out, b: [__game.portals[0].b.x, __game.portals[0].b.y] };
  });
  r.out.forEach(o => { assert.deepEqual(o.at, r.b); assert.ok(o.off < 1e-9); assert.equal(o.gained, 100); assert.equal(o.cool, 0.6); assert.equal(o.again, false); });
  const near = (a, b) => Math.abs(a - b) < 0.5;
  assert.ok(near(r.out[0].sp, 300) && near(r.out[1].sp, 449.55) && near(r.out[2].sp, 620), 'velocidades: ' + r.out.map(o => o.sp));
}));

/* ---------- alvos que caem ---------- */
test('[B1 alvos] cada alvo cai e paga 200×mult uma vez; os 4 caídos pagam 2.000×mult, acendem os 2 canhões e o banco volta a subir', () => open(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game, b = __k.start(0), bk = g.dropBanks[0], gains = [];
    g.cannons.forEach(c => { c.lit = false; });
    for (const t of bk.targets) {
      for (let k = 0; k < 2; k++) {                       // a 2ª batida no mesmo alvo (já caído) não paga
        const s0 = g.score;
        __k.put(b, t.x, t.y - 13, 0, 200); g.stepBall(b, 1 / 240);
        gains.push(g.score - s0);
      }
    }
    const lit = g.cannons.map(c => c.lit), done = bk.done;
    __k.put(b, 270, 300, 0, 0); b.dead = true;
    for (let i = 0; i < 240 * 1.3; i++) g.stepWorld(1 / 240);
    return { gains, lit, done, upAgain: bk.targets.every(t => t.up), doneAfter: bk.done, drops: g.stats.drops, banks: g.stats.banks };
  });
  assert.deepEqual(r.gains, [200, 0, 200, 0, 200, 0, 2200, 0]);
  assert.deepEqual(r.lit, [true, true]); assert.equal(r.done, true);
  assert.equal(r.upAgain, true); assert.equal(r.doneAfter, false);
  assert.equal(r.drops, 4); assert.equal(r.banks, 1);
}));

test('[B1 alvos] o alvo paga vezes o multiplicador e a linha de mira para num alvo em pé', () => open(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game, b = __k.start(0), t = g.dropBanks[0].targets[2];
    g.orangeDone = 10; g.updateMult();
    const s0 = g.score; __k.put(b, t.x, t.y - 13, 0, 200); g.stepBall(b, 1 / 240);
    const pts = g.score - s0;
    g.loadLevel(0, 'aim'); g.setAim(380, 128);
    const last = g.predict().slice(-1)[0];
    return { mult: 3, pts, last };
  });
  assert.equal(r.pts, 200 * 3);
  assert.ok(r.last[1] < 128 && r.last[0] > 300, 'a mira termina antes do alvo: ' + r.last);
}));

/* ---------- canhões ---------- */
test('[B1 canhão] aceso no início; pega a bola da lateral (+500), segura 0,5 s e a lança pelo ar até o laranja restante mais perto, acertando-o ao pousar', () => open(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game, b = __k.start(0), c = g.cannons[0], startLit = g.cannons.map(q => q.lit), s0 = g.score;
    __k.put(b, 66, 640, 0, 250);
    __k.run(b, () => b.hold, 60);
    const held = !!b.hold && b.hold.kind === 'cannon', gained = g.score - s0, lit = c.lit, target = c.land.slice();
    const nHold = __k.run(b, () => !b.hold, 240);
    const hits0 = g.pegs.filter(p => p.hit).length;
    let air = 0, maxZ = 0;
    __k.run(b, () => { if (b.air) { air++; maxZ = Math.max(maxZ, b.z); } return !b.air && air > 0; }, 1200);
    const hitPeg = g.pegs.find(p => p.hit);
    return { startLit, held, gained, lit, nHold, hits: g.pegs.filter(p => p.hit).length - hits0, air: air / 240, maxZ, land: [b.x, b.y], target, hitPeg: hitPeg && [hitPeg.x, hitPeg.y] };
  });
  assert.deepEqual(r.startLit, [true, true]);
  assert.ok(r.held); assert.equal(r.gained, 500); assert.equal(r.lit, false, 'gasta a carga');
  assert.ok(Math.abs(r.nHold - 120) <= 2, 'segura 0,5 s');
  assert.ok(r.air > 0.8, 'voo de verdade: ' + r.air.toFixed(2) + ' s, z máx ' + r.maxZ.toFixed(0));
  assert.ok(r.maxZ > 50, 'voo de verdade: z máx ' + r.maxZ.toFixed(0));
  // depois de pousar em cima do laranja, o próprio quique do pino empurra a bola pra longe do ponto exato;
  // por isso a prova de mira certa é o laranja acertado, não a posição final da bola
  assert.equal(r.hits, 1, 'acerta exatamente o laranja mirado ao pousar');
  assert.ok(r.hitPeg && Math.hypot(r.hitPeg[0] - r.target[0], r.hitPeg[1] - r.target[1]) < 1, 'o pino acertado é o alvo escolhido');
}));

test('[B1 canhão] apagado, deixa a bola passar; a borracha de baixo a joga para o centro e para cima', () => open(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game, b = __k.start(0);
    g.cannons[0].lit = false;
    __k.put(b, 66, 640, 0, 250);
    let held = false, after = null;
    __k.run(b, () => { if (b.hold) held = true; if (g.stats.rubbers > 0) { after = { vx: b.vx, vy: b.vy }; return true; } return false; }, 600);
    return { held, after };
  });
  assert.equal(r.held, false);
  assert.ok(r.after && r.after.vx > 0 && r.after.vy < 0, 'a borracha joga para o centro: ' + JSON.stringify(r.after));
}));

/* ---------- pinos que giram ---------- */
test('[B1 pinos que giram] verdes giram em todas as fases (e o anel interno da fase 2); o giro desvia a bola para o seu lado', () => open(async ({ page }) => {
  const r = await G(page, () => {
    const g = __game, spinning = [];
    for (let n = 0; n < 5; n++) { g.loadLevel(n, 'aim'); spinning.push(g.pegs.filter(p => p.spin).length); }
    const vx = [];
    for (const spin of [0, 240, -240]) {
      const b = __k.start(0), p = g.pegs.find(q => q.type === 'blue' && !q.motion);
      p.spin = spin;
      __k.put(b, p.x, p.y - 21, 0, 300);
      __k.run(b, () => p.hit, 10);
      vx.push(b.vx);
    }
    return { spinning, vx };
  });
  assert.deepEqual(r.spinning, [2, 9, 2, 2, 2]);
  assert.ok(Math.abs(r.vx[0]) < 1, 'pino parado devolve a bola reta');
  assert.ok(r.vx[1] > 80 && r.vx[2] < -80, 'o giro joga a bola para o lado: ' + r.vx);
}));

/* ---------- layout ---------- */
test('[B1 layout] nenhum elemento novo encosta em pinos (parados ou em movimento) nem em bumpers, em nenhuma fase', () => {
  const c = { Math, JSON }; vm.createContext(c);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'LevelData.js'), 'utf8') + ';this.LevelData = LevelData;', c);
  const LD = c.LevelData, T = LD.BASE_TABLE, GAP = 2;
  const segD = (px, py, ax, ay, bx, by) => {
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    const t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
    return Math.hypot(px - ax - dx * t, py - ay - dy * t);
  };
  // formas: [nome, ax, ay, bx, by, meia-largura] (círculo = segmento de comprimento zero), com o tamanho desenhado
  const shapes = [];
  T.rollovers.forEach(([x, y]) => shapes.push(['sol', x, y, x, y, 9]));
  T.kickers.forEach(k => shapes.push(['kicker', k.x, k.y, k.x, k.y, 16]));
  T.magnets.forEach(m => shapes.push(['magneto', m.x, m.y, m.x, m.y, 16]));
  T.portals.forEach(p => { shapes.push(['portal A', p.a.x, p.a.y, p.a.x, p.a.y, p.a.r + 3]); shapes.push(['portal B', p.b.x, p.b.y, p.b.x, p.b.y, 19]); });
  T.cannons.forEach(q => shapes.push(['canhão', q.x, q.y, q.x, q.y, 30]));
  T.spinners.forEach(s => shapes.push(['spinner', s.a[0], s.a[1], s.b[0], s.b[1], 7]));
  T.dropBanks.forEach(bk => bk.targets.forEach(([x, y]) => shapes.push(['alvo', x - 11, y, x + 11, y, 5])));
  T.rubbers.forEach(r => shapes.push(['borracha', r.a[0], r.a[1], r.b[0], r.b[1], 6]));
  const problems = [];
  for (let i = 0; i < LD.count; i++) {
    const d = LD.build(i), all = shapes.slice();
    d.table.tracks.forEach(tr => Object.keys(tr.segs).forEach(k => {
      const p = tr.segs[k].pts;
      for (let j = 0; j < p.length - 1; j++) all.push(['rampa ' + k, p[j][0], p[j][1], p[j + 1][0], p[j + 1][1], 8]);
    }));
    const pegs = [];
    for (const p of d.pegs) {
      const m = p.motion;
      if (!m) { pegs.push([p.x, p.y]); continue; }
      for (let t = 0; t < 60; t += 0.05) {
        if (m.type === 'orbit') { const a = m.a + m.w * t; pegs.push([m.cx + Math.cos(a) * m.R, m.cy + Math.sin(a) * m.R]); }
        else pegs.push([m.x0 + Math.sin(t * Math.abs(m.w) * 2 * Math.sign(m.w) + m.ph) * m.amp, p.y]);
      }
    }
    for (const [name, ax, ay, bx, by, w] of all) {
      let gap = Infinity;
      for (const [px, py] of pegs) gap = Math.min(gap, segD(px, py, ax, ay, bx, by) - w - 11);
      for (const b of d.bumpers) gap = Math.min(gap, segD(b.x, b.y, ax, ay, bx, by) - w - b.r);
      if (gap < GAP) problems.push(`fase ${i + 1}: ${name} (${ax},${ay}) folga ${gap.toFixed(1)} px`);
    }
  }
  assert.deepEqual(problems, []);
});
