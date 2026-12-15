'use strict';
/* tests/flows.test.js — FUNDAMENTO 5: testes de integração dos fluxos críticos, contra o jogo real. */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { ROOT, gameUrl, openGame, newContext, step, tapAt } = require('./helpers');
const { build, OUT } = require('../tools/build-single');

/* As fases são lidas do próprio LevelData.js para gerar um teste por fase. */
const LD = (() => {
  const c = { Math }; vm.createContext(c);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'LevelData.js'), 'utf8') + ';this.LevelData = LevelData;', c);
  return c.LevelData;
})();

async function withGame(opts, fn) {
  const s = await openGame(opts);
  try { await fn(s); } finally { await s.ctx.close(); }
}
const G = (page, fn, arg) => page.evaluate(fn, arg);

/* ---------- abrir e iniciar ---------- */
test('[fluxo] abre o jogo sem erros no console e mostra o menu', () => withGame({}, async ({ page, errors }) => {
  await page.waitForTimeout(150);                         // deixa o renderizador desenhar alguns quadros
  const s = await G(page, () => ({ state: __game.state, w: document.getElementById('c').width, title: document.title }));
  assert.equal(s.state, 'menu');
  assert.ok(s.w > 0, 'o canvas deve ter tamanho');
  assert.equal(s.title, 'Templo Dourado');
  assert.deepEqual(errors, []);
}));

test('[fluxo] toque no menu antes de 0,5 s é ignorado; depois inicia a fase 1 com 10 bolas', () => withGame({}, async ({ page }) => {
  await tapAt(page, 270, 500);
  assert.equal(await G(page, () => __game.state), 'menu', 'toque precoce não deve iniciar');
  await step(page, 0.6);
  await tapAt(page, 270, 500);
  const s = await G(page, () => ({ state: __game.state, lv: __game.levelIdx, balls: __game.ballsLeft, score: __game.score }));
  assert.deepEqual(s, { state: 'aim', lv: 0, balls: 10, score: 0 });
}));

/* ---------- disparo ---------- */
test('[fluxo] tocar e soltar na mira atira: gasta 1 bola, mira no ponto tocado e entra em jogo', () => withGame({}, async ({ page }) => {
  await G(page, () => __game.loadLevel(0, 'aim'));
  await tapAt(page, 200, 400);
  const s = await G(page, () => ({ state: __game.state, left: __game.ballsLeft, balls: __game.balls.length, aim: __game.aim }));
  assert.equal(s.state, 'play'); assert.equal(s.left, 9); assert.equal(s.balls, 1);
  const expected = Math.atan2(400 - 92, 200 - 270);
  assert.ok(Math.abs(s.aim - expected) < 0.05, 'mira ' + s.aim + ' ≠ ' + expected);
}));

test('[fluxo] não atira fora da mira nem sem bolas', () => withGame({}, async ({ page }) => {
  const s = await G(page, () => {
    const g = __game; g.loadLevel(0, 'aim'); g.fire();
    const during = { left: g.ballsLeft, balls: g.balls.length };
    g.fire();                                            // em jogo: deve ignorar
    const after = { left: g.ballsLeft, balls: g.balls.length };
    g.loadLevel(0, 'aim'); g.ballsLeft = 0; g.fire();    // sem bolas: deve ignorar
    return { during, after, empty: { state: g.state, balls: g.balls.length } };
  });
  assert.deepEqual(s.after, s.during);
  assert.deepEqual(s.empty, { state: 'aim', balls: 0 });
}));

test('[fluxo] a mira fica limitada a apontar para baixo', () => withGame({}, async ({ page }) => {
  const a = await G(page, () => { const g = __game, r = []; g.setAim(500, 10); r.push(g.aim); g.setAim(40, 10); r.push(g.aim); g.setAim(270, 500); r.push(g.aim); return r; });
  assert.ok(Math.abs(a[0] - 0.17) < 1e-9); assert.ok(Math.abs(a[1] - (Math.PI - 0.17)) < 1e-9); assert.ok(Math.abs(a[2] - Math.PI / 2) < 1e-9);
}));

/* ---------- fases ---------- */
for (let i = 0; i < LD.count; i++) {
  const def = LD.levels[i];
  test(`[fase ${i + 1}] "${def.name}" carrega pinos válidos (contagem, cores, zona jogável, longe dos bumpers)`, () => withGame({}, async ({ page }) => {
    const r = await G(page, n => {
      const g = __game; g.loadLevel(n, 'aim');
      return {
        total: g.pegs.length, orange: g.orangeTotal, green: g.pegs.filter(p => p.type === 'green').length,
        purple: g.pegs.filter(p => p.purple).length,
        outside: g.pegs.filter(p => !p.motion && (p.x < 50 || p.x > 482 || p.y < 150 || p.y > 432)).length,
        bumperGap: Math.min(...g.pegs.flatMap(p => g.bumpers.map(b => Math.hypot(p.x - b.x, p.y - b.y) - b.r - p.r)))
      };
    }, i);
    assert.equal(r.orange, def.orange, 'laranjas');
    assert.equal(r.green, 2, 'verdes');
    assert.equal(r.purple, 1, 'um roxo por jogada');
    assert.ok(r.total >= r.orange + 3, 'pinos suficientes');
    assert.equal(r.outside, 0, 'pinos estáticos fora da zona jogável');
    assert.ok(r.bumperGap >= 18, 'pino colado num bumper (folga ' + r.bumperGap.toFixed(1) + ')');
  }));

  test(`[fase ${i + 1}] "${def.name}" é vencível pelo robô em até 3 tentativas`, () => withGame({ seed: 100 + i }, async ({ page }) => {
    const tries = await G(page, n => { const r = []; for (let k = 0; k < 3; k++) { const x = __bot.playLevel(n); r.push(x); if (x.state === 'win') break; } return r; }, i);
    const last = tries[tries.length - 1];
    assert.ok(tries.every(t => !t.nan && !t.unfinished), 'NaN ou jogada sem fim: ' + JSON.stringify(tries));
    assert.equal(last.state, 'win', 'não venceu: ' + JSON.stringify(tries));
  }), { timeout: 120000 });
}

/* ---------- vencer ---------- */
test('[fluxo] o último laranja ativa a Extreme Fever; ao fim da jogada vem a vitória com bônus de 5.000 por bola', () => withGame({}, async ({ page }) => {
  const s = await G(page, () => {
    const g = __game; g.loadLevel(0, 'aim'); g.fire();
    for (const p of g.pegs) if (p.type === 'orange') g.registerHit(p);
    const fever = g.fever, scoreBefore = g.score;
    for (let i = 0; i < 60 * 120 && g.state === 'play'; i++) g.update(1 / 60);
    return { fever, state: g.state, bonus: g.bonus, left: g.ballsLeft, gained: g.score - scoreBefore };
  });
  assert.equal(s.fever, true);
  assert.equal(s.state, 'win');
  assert.equal(s.bonus, s.left * 5000);
  assert.equal(s.left, 9);
  assert.ok(s.gained >= s.bonus, 'bônus somado à pontuação');
}));

test('[fluxo] na vitória, o toque leva à próxima fase; depois da última volta para a primeira', () => withGame({}, async ({ page }) => {
  const r = await G(page, count => {
    const g = __game, out = [];
    for (const lv of [0, count - 1]) {
      g.loadLevel(lv, 'aim'); g.setState('win'); g.stateT = 1; g.tap();
      out.push({ lv: g.levelIdx, state: g.state, balls: g.ballsLeft, score: g.score });
    }
    return out;
  }, LD.count);
  assert.deepEqual(r[0], { lv: 1, state: 'aim', balls: 10, score: 0 });
  assert.deepEqual(r[1], { lv: 0, state: 'aim', balls: 10, score: 0 });
}));

test('[fluxo] caldeirões da Fever pagam pelo lugar onde a bola cai (10K, 50K, 100K, 50K, 10K)', () => withGame({}, async ({ page }) => {
  const got = await G(page, () => {
    const g = __game, out = [];
    for (const x of [60, 160, 270, 380, 480]) {
      g.loadLevel(0, 'aim'); g.fire(); g.startFever();
      const b = g.balls[0]; b.x = x; b.y = TABLE.H - 44; b.vx = 0; b.vy = 120;
      const s0 = g.score; g.stepBall(b, 1 / 240);
      out.push({ pts: g.score - s0, dead: b.dead });
    }
    return out;
  });
  assert.deepEqual(got.map(x => x.pts), [10000, 50000, 100000, 50000, 10000]);
  assert.ok(got.every(x => x.dead));
}));

/* ---------- perder ---------- */
test('[fluxo] sem bolas e com laranjas restantes a jogada termina em derrota; o toque reinicia a mesma fase', () => withGame({}, async ({ page }) => {
  const s = await G(page, () => {
    const g = __game; g.loadLevel(2, 'aim'); g.ballsLeft = 1; g.score = 777; g.fire();
    g.saverT = 0; g.pots = [];                        // B2/B3: desliga salva-bola e vasos para testar a perda normal
    const b = g.balls[0]; b.x = g.bucket.x > 270 ? 60 : 480; b.y = TABLE.H + 50; g.update(1 / 60);   // longe do balde
    const lost = { state: g.state };
    g.stateT = 1; g.tap();
    return { lost, again: { state: g.state, lv: g.levelIdx, balls: g.ballsLeft, score: g.score } };
  });
  assert.equal(s.lost.state, 'lose');
  assert.deepEqual(s.again, { state: 'aim', lv: 2, balls: 10, score: 0 });
}));

test('[fluxo] perder a bola com bolas sobrando volta para a mira (não é derrota)', () => withGame({}, async ({ page }) => {
  const s = await G(page, () => {
    const g = __game; g.loadLevel(0, 'aim'); g.ballsLeft = 5; g.fire();
    g.saverT = 0; g.pots = [];                        // B2/B3: desliga salva-bola e vasos para testar a perda normal
    const b = g.balls[0]; b.x = g.bucket.x > 270 ? 60 : 480; b.y = TABLE.H + 50; g.update(1 / 60);   // longe do balde
    return { state: g.state, left: g.ballsLeft };
  });
  assert.deepEqual(s, { state: 'aim', left: 4 });
}));

/* ---------- pontuação ---------- */
test('[pontuação] azul vale 10, laranja 100 e roxo 500, vezes o multiplicador', () => withGame({}, async ({ page }) => {
  const r = await G(page, () => {
    const g = __game; g.loadLevel(0, 'aim'); g.fire();
    const val = p => { const s = g.score; g.registerHit(p); return g.score - s; };
    const blue = val(g.pegs.find(p => p.type === 'blue' && !p.purple));
    const purple = val(g.pegs.find(p => p.purple));
    const orange1 = val(g.pegs.find(p => p.type === 'orange' && !p.hit));
    for (let k = 0; k < 4; k++) val(g.pegs.find(p => p.type === 'orange' && !p.hit));   // 5 laranjas: sobe para 2x
    const mult = g.mult;
    const blue2 = val(g.pegs.find(p => p.type === 'blue' && !p.hit && !p.purple));
    const orange2 = val(g.pegs.find(p => p.type === 'orange' && !p.hit));
    return { blue, purple, orange1, mult, blue2, orange2 };
  });
  assert.deepEqual(r, { blue: 10, purple: 500, orange1: 100, mult: 2, blue2: 20, orange2: 200 });
}));

test('[pontuação] multiplicador segue a tabela 1x/2x/3x/5x/10x pelos laranjas restantes (22 laranjas)', () => withGame({}, async ({ page }) => {
  const got = await G(page, () => { const g = __game; g.loadLevel(0, 'aim'); const r = []; for (let d = 0; d <= 22; d++) { g.orangeDone = d; g.updateMult(); r.push(g.mult); } return r; });
  const exp = [1, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 3, 5, 5, 5, 5, 10, 10, 10, 10, 10];
  assert.deepEqual(got, exp);
}));

test('[pontuação] bumper devolve a bola a 650 px/s e dá 250 pontos', () => withGame({}, async ({ page }) => {
  const r = await G(page, () => {
    const g = __game; g.loadLevel(0, 'aim'); g.fire();
    const bp = g.bumpers[0], b = g.balls[0];
    b.x = bp.x; b.y = bp.y - bp.r - b.r + 2; b.vx = 0; b.vy = 200;
    const s0 = g.score; g.stepBall(b, 1 / 240);
    return { pts: g.score - s0, speed: Math.hypot(b.vx, b.vy), vy: b.vy };
  });
  assert.equal(r.pts, 250); assert.ok(Math.abs(r.speed - 650) < 1); assert.ok(r.vy < 0);
}));

/* ---------- recompensas que já existem ---------- */
test('[recompensa] o balde pega a bola e dá +1 bola', () => withGame({}, async ({ page }) => {
  const r = await G(page, () => {
    const g = __game; g.loadLevel(0, 'aim'); g.fire();
    const b = g.balls[0]; b.x = g.bucket.x; b.y = TABLE.H - 44; b.vx = 0; b.vy = 150;
    const l0 = g.ballsLeft; g.stepBall(b, 1 / 240);
    return { gained: g.ballsLeft - l0, dead: b.dead };
  });
  assert.deepEqual(r, { gained: 1, dead: true });
}));

test('[recompensa] bola fora do balde é perdida sem bola grátis', () => withGame({}, async ({ page }) => {
  const r = await G(page, () => {
    const g = __game; g.loadLevel(0, 'aim'); g.fire();
    g.saverT = 0; g.pots = [];                        // B2/B3: desliga salva-bola e vasos para testar a perda normal
    const b = g.balls[0]; b.x = g.bucket.x > 270 ? 60 : 480; b.y = TABLE.H - 44; b.vx = 0; b.vy = 150;
    const l0 = g.ballsLeft;
    for (let i = 0; i < 120 && g.state === 'play'; i++) g.update(1 / 60);
    return { gained: g.ballsLeft - l0, state: g.state };
  });
  assert.deepEqual(r, { gained: 0, state: 'aim' });
}));

test('[recompensa] acender os 3 sóis do topo dá 1.000 × multiplicador e apaga os sóis', () => withGame({}, async ({ page }) => {
  const r = await G(page, () => {
    const g = __game; g.loadLevel(0, 'aim'); g.fire();
    const b = g.balls[0], s0 = g.score;
    for (const ro of g.rollovers) { b.x = ro.x; b.y = ro.y; b.vx = 0; b.vy = 0; g.stepBall(b, 1 / 240); }
    return { gained: g.score - s0, lit: g.rollovers.filter(q => q.lit).length };
  });
  assert.equal(r.gained, 3 * 50 + 1000); assert.equal(r.lit, 0);
}));

/* ---------- salvar progresso ---------- */
test('[progresso] o recorde é salvo e relido depois de recarregar a página', async () => {
  const ctx = await newContext();
  try {
    const { page } = await openGame({ ctx });
    await G(page, () => { __game.score = 12345; __game.saveBest(); });
    await page.reload(); await page.waitForFunction(() => window.__game);
    const r = await G(page, () => ({ best: __game.best, raw: localStorage.getItem('templo-best') }));
    assert.deepEqual(r, { best: 12345, raw: '12345' });
  } finally { await ctx.close(); }
});

test('[progresso] pontuação menor não sobrescreve o recorde', () => withGame({}, async ({ page }) => {
  const r = await G(page, () => { const g = __game; g.score = 5000; g.saveBest(); g.score = 100; g.saveBest(); return [g.best, localStorage.getItem('templo-best')]; });
  assert.deepEqual(r, [5000, '5000']);
}));

test('[progresso] localStorage indisponível não quebra o jogo (abre, joga e salva sem erro)', () => withGame({
  init: () => Object.defineProperty(window, 'localStorage', { get() { throw new Error('storage bloqueado'); } })
}, async ({ page, errors }) => {
  const r = await G(page, () => { const g = __game; g.loadLevel(0, 'aim'); g.fire(); const t = __bot.playTurn(); g.score = 999; g.saveBest(); return { ended: t.ended, best: g.best }; });
  await page.waitForTimeout(100);
  assert.deepEqual(r, { ended: true, best: 999 });
  assert.deepEqual(errors, []);
}));

/* ---------- robustez ---------- */
test('[robustez] 12 jogadas aleatórias por fase: sem NaN, sem bola travada e sem jogada infinita', () => withGame({ seed: 7 }, async ({ page }) => {
  const r = await G(page, count => { const out = []; for (let i = 0; i < count; i++) out.push(__bot.randomTurns(i, 12)); return out; }, LD.count);
  r.forEach((turns, i) => turns.forEach((t, k) => {
    assert.ok(!t.nan, `fase ${i + 1}, jogada ${k + 1}: NaN`);
    assert.ok(t.ended, `fase ${i + 1}, jogada ${k + 1}: não terminou em ${t.sec.toFixed(0)} s`);
  }));
}), { timeout: 180000 });

/* ---------- arquivo único e trava de segurança ---------- */
test('[build] templo-dourado.html está em dia com os módulos', () => {
  const now = fs.readFileSync(OUT, 'utf8');
  assert.ok(now === build(), 'arquivo único desatualizado: rode `npm run build`');
});

test('[build] o arquivo único abre e joga uma rodada sem erros', () => withGame({ file: 'templo-dourado.html' }, async ({ page, errors }) => {
  const t = await G(page, () => { __game.loadLevel(0, 'aim'); __game.fire(); return __bot.playTurn(); });
  await page.waitForTimeout(100);
  assert.ok(t.ended); assert.deepEqual(errors, []);
}));

test('[segurança] a trava de rede aborta requisição externa', () => withGame({}, async ({ page, ctx }) => {
  const r = await G(page, () => fetch('https://example.com/ranking').then(() => 'passou', () => 'bloqueado'));
  assert.equal(r, 'bloqueado');
  assert.ok(ctx.blocked.some(u => u.startsWith('https://example.com')));
}));

test('[segurança] os testes recusam rodar contra URL que não seja local (produção)', () => {
  assert.throws(() => gameUrl('index.html', 'https://meu-jogo.com/index.html'), /Trava de segurança/);
  assert.doesNotThrow(() => gameUrl('index.html', 'http://localhost:8080/index.html'));
});

/* ---------- marco B4: recompensas ---------- */
test('[fluxo] moedas: ganhar, somar e salvar', async () => {
  const ctx = await newContext();
  try {
    const { page } = await openGame({ ctx });
    const r1 = await G(page, () => {
      const g = __game, c0 = g.coins;
      g.loadLevel(0, 'aim'); g.finishLevel();
      return { gained: g.coins - c0, total: g.coins };
    });
    assert.equal(r1.gained, 350, '50 (vitória) + 200 (1ª vitória) + 100 (fase perfeita)');
    await page.reload(); await page.waitForFunction(() => window.__game);
    const r2 = await G(page, () => ({ coins: __game.coins, raw: JSON.parse(localStorage.getItem('templo-progress')).coins }));
    assert.deepEqual(r2, { coins: r1.total, raw: r1.total });
  } finally { await ctx.close(); }
});

test('[fluxo] baús de presente: abrir uma vez por ID', async () => {
  const ctx = await newContext();
  try {
    const { page } = await openGame({ ctx });
    const r1 = await G(page, () => { const g = __game; g.loadLevel(0, 'aim'); g.finishLevel(); return g.chestsGain.slice(); });
    assert.deepEqual(r1, ['fase', 'desafio']);
    await page.reload(); await page.waitForFunction(() => window.__game);
    const r2 = await G(page, () => { const g = __game; g.loadLevel(0, 'aim'); g.finishLevel(); return g.chestsGain.slice(); });
    assert.deepEqual(r2, [], 'mesma fase, mesmo ID: já foi aberto antes, não abre de novo');
  } finally { await ctx.close(); }
});

test('[fluxo] recompensa diária: uma vez por dia', async () => {
  const ctx = await newContext();
  try {
    const { page } = await openGame({ ctx });
    const r1 = await G(page, () => ({ gain: __game.dailyGain, streak: __game.dailyStreak }));
    assert.ok(r1.gain > 0, 'deveria ganhar a recompensa diária no primeiro boot');
    assert.equal(r1.streak, 1);
    await page.reload(); await page.waitForFunction(() => window.__game);
    const r2 = await G(page, () => __game.dailyGain);
    assert.equal(r2, 0, 'mesmo dia: a tela de menu não resgata de novo');
  } finally { await ctx.close(); }
});

/* ---------- ainda não existem (Fase B5) ---------- */
test.todo('[pendente] desbloqueio de fases e estrelas no mapa');
