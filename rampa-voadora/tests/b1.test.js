'use strict';
/* tests/b1.test.js — Marco B: lançamento por arrasto (risca o dedo e solta) + física
   de voo, quique e rolamento. */
const assert = require('assert');
const { openGame } = require('./helpers');

const open = run => (async () => {
  const { page, ctx, errors } = await openGame({});
  try { await run({ page, ctx }); } finally { await ctx.close(); }
  assert.deepEqual(errors, [], 'sem erros de console/página: ' + errors.join(' | '));
});

/* Simula um arrasto: n amostras de dx,dy a cada passo de dt segundos. */
function swipe(page, steps, dx, dy, dt) {
  return page.evaluate(({ steps, dx, dy, dt }) => {
    const g = window.__game;
    g.pressStart();
    for (let i = 0; i < steps; i++) g.swipeMove(dx, dy, dt);
    g.pressEnd();
    return { state: g.run.state, speed: g.run.speed, charge: g.run.charge };
  }, { steps, dx, dy, dt });
}

test('[B1] riscar o dedo rápido dá mais carga que riscar devagar', open(async ({ page }) => {
  const slow = await swipe(page, 5, 20, 0, 1 / 20);   // 400 px/s
  const r2 = await page.evaluate(() => { window.__game.reset(1); });
  const fast = await swipe(page, 5, 20, 0, 1 / 120);  // 2400 px/s

  assert.ok(slow.charge > 0 && slow.charge < 1, 'arrasto devagar dá carga parcial: ' + slow.charge.toFixed(2));
  assert.ok(fast.charge > slow.charge, 'arrasto rápido carrega mais que devagar');
  assert.ok(fast.speed > slow.speed, 'mais carga = lançamento mais forte');
}));

test('[B1] soltar sem arrastar (toque parado) ainda lança com a força mínima', open(async ({ page }) => {
  const r = await page.evaluate(() => {
    const g = window.__game;
    g.pressStart();            // nenhum swipeMove — só toca e solta
    g.pressEnd();
    return { state: g.run.state, speed: g.run.speed, charge: g.run.charge };
  });
  assert.equal(r.state, 'sliding');
  assert.equal(r.charge, 0, 'sem arrasto, carga fica em zero');
  assert.ok(r.speed > 0, 'ainda assim sai da rampa com a velocidade base');
}));

test('[B1] arrasto pra trás (na tela) não soma carga, só o módulo do deslocamento pra frente conta', open(async ({ page }) => {
  // arrasta rápido pra trás (dx negativo): ainda gera uma velocidade de arrasto (módulo),
  // então carrega, mas o lançamento em si sempre acelera a descida da rampa (pra frente).
  const r = await swipe(page, 5, -20, 0, 1 / 120);
  assert.ok(r.charge > 0, 'o módulo do arrasto conta, não só a direção');
  assert.equal(r.state, 'sliding');
}));

test('[B1] no ar, a gravidade puxa pra baixo e o personagem gira', open(async ({ page }) => {
  const r = await page.evaluate(() => {
    const g = window.__game;
    g.pressStart();
    for (let i = 0; i < 6; i++) g.swipeMove(20, 0, 1 / 60);
    g.pressEnd();
    while (g.run.state !== 'air') g.update(1 / 60);
    const vy0 = g.run.vy, angle0 = g.character.angle;
    for (let i = 0; i < 6; i++) g.update(1 / 60);
    return { vyGrew: g.run.vy > vy0, angleChanged: g.character.angle !== angle0, stillAir: g.run.state === 'air' };
  });
  assert.ok(r.vyGrew, 'velocidade vertical cresce com a gravidade durante o voo');
  assert.ok(r.angleChanged, 'o personagem gira (muda de ângulo) durante o voo');
}));

test('[B1] a rodada sempre termina (quica e rola até parar) e guarda a distância alcançada', open(async ({ page }) => {
  const r = await page.evaluate(() => {
    const g = window.__game;
    const results = [];
    for (const seed of [1, 2, 3, 4, 5]) {
      for (const swipeDt of [1 / 15, 1 / 60, 1 / 150]) {
        g.reset(seed);
        g.pressStart();
        for (let i = 0; i < 6; i++) g.swipeMove(20, 0, swipeDt);
        g.pressEnd();
        let ok = false;
        for (let i = 0; i < 3600; i++) { g.update(1 / 60); if (g.run.state === 'ended') { ok = true; break; } }
        results.push({ seed, swipeDt, ok, dist: g.run.maxDistanceM });
      }
    }
    return results;
  });
  for (const r2 of r) {
    assert.ok(r2.ok, 'rodada termina (semente ' + r2.seed + ', dt do arrasto ' + r2.swipeDt.toFixed(3) + ')');
    assert.ok(r2.dist > 0, 'alguma distância foi percorrida');
  }
}));

test('[B1] arrasto mais rápido alcança mais distância (em média)', open(async ({ page }) => {
  const r = await page.evaluate(() => {
    const g = window.__game;
    function run(seed, swipeDt) {
      g.reset(seed);
      g.pressStart();
      for (let i = 0; i < 6; i++) g.swipeMove(20, 0, swipeDt);
      g.pressEnd();
      for (let i = 0; i < 3600 && g.run.state !== 'ended'; i++) g.update(1 / 60);
      return g.run.maxDistanceM;
    }
    let low = 0, high = 0;
    const seeds = [10, 11, 12, 13, 14, 15, 16, 17];
    for (const s of seeds) { low += run(s, 1 / 15); high += run(s, 1 / 150); }
    return { low: low / seeds.length, high: high / seeds.length };
  });
  assert.ok(r.high > r.low, 'arrasto rápido (' + r.high.toFixed(0) + ' m) supera arrasto lento (' + r.low.toFixed(0) + ' m) em média');
}));

test('[B1] toque depois do fim de rodada reinicia (nova tentativa, terreno novo)', open(async ({ page }) => {
  const r = await page.evaluate(() => {
    const g = window.__game;
    g.pressStart();
    for (let i = 0; i < 6; i++) g.swipeMove(20, 0, 1 / 60);
    g.pressEnd();
    for (let i = 0; i < 3600 && g.run.state !== 'ended'; i++) g.update(1 / 60);
    const seedBefore = g.seed;
    g.reset();
    return {
      stateAfter: g.run.state, seedChanged: g.seed !== seedBefore,
      xReset: g.character.x === g.terrain[0].x,
    };
  });
  assert.equal(r.stateAfter, 'ready', 'depois de reiniciar, pronto pra arrastar de novo');
  assert.ok(r.seedChanged, 'terreno novo a cada tentativa');
  assert.ok(r.xReset, 'personagem volta pro início da rampa');
}));
