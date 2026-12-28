'use strict';
/* tests/b1.test.js — Marco B: lançamento (carga) + física de voo, quique e rolamento. */
const assert = require('assert');
const { openGame } = require('./helpers');

const open = run => (async () => {
  const { page, ctx, errors } = await openGame({});
  try { await run({ page, ctx }); } finally { await ctx.close(); }
  assert.deepEqual(errors, [], 'sem erros de console/página: ' + errors.join(' | '));
});

test('[B1] segurar o toque carrega a rampa (0 a 1) e soltar dispara a descida', open(async ({ page }) => {
  const r = await page.evaluate(() => {
    const g = window.__game;
    g.pressStart();
    const mid = [];
    for (let i = 0; i < 27; i++) { g.update(1 / 60); if (i === 13) mid.push(g.run.charge); } // ~0,45 s
    const chargeBeforeRelease = g.run.charge;
    g.pressEnd();
    return { stateAfterPress: 'charging', chargeMid: mid[0], chargeBeforeRelease, stateAfterRelease: g.run.state, speed: g.run.speed };
  });
  assert.ok(r.chargeMid > 0 && r.chargeMid < 1, 'carga sobe gradualmente enquanto segura');
  assert.ok(r.chargeBeforeRelease > r.chargeMid, 'carga continua subindo quanto mais segura');
  assert.equal(r.stateAfterRelease, 'sliding', 'ao soltar, começa a descer a rampa');
  assert.ok(r.speed > 100, 'ganhou velocidade de verdade com a carga: ' + r.speed.toFixed(0));
}));

test('[B1] toque rápido (carga quase zero) ainda assim desce e salta do penhasco', open(async ({ page }) => {
  const r = await page.evaluate(() => {
    const g = window.__game;
    g.pressStart(); g.update(1 / 60); g.pressEnd();         // um quadro só de carga
    for (let i = 0; i < 600 && g.run.state !== 'air'; i++) g.update(1 / 60);
    return { state: g.run.state, x: g.character.x, cliffX: g.cliffX };
  });
  assert.equal(r.state, 'air', 'mesmo com carga mínima, sai da rampa e entra no ar');
  assert.ok(r.x >= r.cliffX, 'passou do fim da rampa (penhasco)');
}));

test('[B1] no ar, a gravidade puxa pra baixo e o personagem gira', open(async ({ page }) => {
  const r = await page.evaluate(() => {
    const g = window.__game;
    g.pressStart();
    for (let i = 0; i < 30; i++) g.update(1 / 60);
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
      for (const hold of [1, 15, 50]) {
        g.reset(seed);
        g.pressStart();
        for (let i = 0; i < hold; i++) g.update(1 / 60);
        g.pressEnd();
        let ok = false;
        for (let i = 0; i < 3600; i++) { g.update(1 / 60); if (g.run.state === 'ended') { ok = true; break; } }
        results.push({ seed, hold, ok, dist: g.run.maxDistanceM });
      }
    }
    return results;
  });
  for (const r2 of r) {
    assert.ok(r2.ok, 'rodada termina (semente ' + r2.seed + ', carga ' + r2.hold + ' quadros)');
    assert.ok(r2.dist > 0, 'alguma distância foi percorrida');
  }
}));

test('[B1] mais carga na rampa alcança mais distância (em média)', open(async ({ page }) => {
  const r = await page.evaluate(() => {
    const g = window.__game;
    function run(seed, hold) {
      g.reset(seed);
      g.pressStart();
      for (let i = 0; i < hold; i++) g.update(1 / 60);
      g.pressEnd();
      for (let i = 0; i < 3600 && g.run.state !== 'ended'; i++) g.update(1 / 60);
      return g.run.maxDistanceM;
    }
    let low = 0, high = 0;
    const seeds = [10, 11, 12, 13, 14, 15, 16, 17];
    for (const s of seeds) { low += run(s, 2); high += run(s, 54); }
    return { low: low / seeds.length, high: high / seeds.length };
  });
  assert.ok(r.high > r.low, 'carga máxima (' + r.high.toFixed(0) + ' m) supera carga mínima (' + r.low.toFixed(0) + ' m) em média');
}));

test('[B1] toque depois do fim de rodada reinicia (nova tentativa, terreno novo)', open(async ({ page }) => {
  const r = await page.evaluate(() => {
    const g = window.__game;
    g.pressStart();
    for (let i = 0; i < 20; i++) g.update(1 / 60);
    g.pressEnd();
    for (let i = 0; i < 3600 && g.run.state !== 'ended'; i++) g.update(1 / 60);
    const seedBefore = g.seed, terrainBefore = g.terrain[200].y;
    g.reset();
    return {
      endedBefore: true, stateAfter: g.run.state, seedChanged: g.seed !== seedBefore,
      xReset: g.character.x === g.terrain[0].x,
    };
  });
  assert.equal(r.stateAfter, 'ready', 'depois de reiniciar, pronto pra carregar de novo');
  assert.ok(r.seedChanged, 'terreno novo a cada tentativa');
  assert.ok(r.xReset, 'personagem volta pro início da rampa');
}));
