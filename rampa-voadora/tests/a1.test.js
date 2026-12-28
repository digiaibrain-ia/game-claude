'use strict';
/* tests/a1.test.js — Marco A: esqueleto (tela, terreno procedural, personagem parado). */
const assert = require('assert');
const { openGame } = require('./helpers');

const open = run => (async () => {
  const { page, ctx, errors } = await openGame({});
  try { await run({ page, ctx }); } finally { await ctx.close(); }
  assert.deepEqual(errors, [], 'sem erros de console/página: ' + errors.join(' | '));
});

test('[A1] carrega sem erro de console e o canvas ocupa a tela cheia do celular', open(async ({ page }) => {
  const r = await page.evaluate(() => {
    const cv = document.getElementById('cv');
    const rect = cv.getBoundingClientRect();
    return {
      vw: window.innerWidth, vh: window.innerHeight,
      cw: Math.round(rect.width), ch: Math.round(rect.height),
      hasScroll: document.documentElement.scrollWidth > window.innerWidth + 1
        || document.documentElement.scrollHeight > window.innerHeight + 1,
    };
  });
  assert.equal(r.cw, r.vw, 'canvas tem a largura da tela');
  assert.equal(r.ch, r.vh, 'canvas tem a altura da tela');
  assert.equal(r.hasScroll, false, 'não sobra barra de rolagem');
}));

test('[A1] genTerrain é determinístico: mesma semente sempre gera o mesmo terreno', open(async ({ page }) => {
  const r = await page.evaluate(() => {
    const a = genTerrain(42), b = genTerrain(42), c = genTerrain(99);
    return {
      igual: JSON.stringify(a.slice(0, 50)) === JSON.stringify(b.slice(0, 50)),
      diferente: JSON.stringify(a.slice(0, 50)) !== JSON.stringify(c.slice(0, 50)),
      tamanho: a.length > 100,
    };
  });
  assert.ok(r.igual, 'mesma semente => mesmo terreno');
  assert.ok(r.diferente, 'semente diferente => terreno diferente');
  assert.ok(r.tamanho, 'terreno tem pontos suficientes pra cobrir o percurso');
}));

test('[A1] personagem começa no primeiro ponto do terreno, no ângulo da rampa', open(async ({ page }) => {
  const r = await page.evaluate(() => {
    const g = window.__game;
    const start = g.terrain[0];
    return {
      dx: Math.abs(g.character.x - start.x),
      dy: Math.abs(g.character.y - start.y),
      angle: g.character.angle,
      rampAngle: g.rampAngle(),
    };
  });
  assert.ok(r.dx < 0.01 && r.dy < 0.01, 'personagem parado no início da rampa');
  assert.ok(Math.abs(r.angle - r.rampAngle) < 1e-9, 'ângulo do personagem acompanha a rampa');
  assert.ok(r.rampAngle > 0, 'rampa desce (ângulo positivo, y cresce pra baixo)');
}));

test('[A1] redimensionar a janela atualiza o tamanho do canvas', open(async ({ page, ctx }) => {
  await page.setViewportSize({ width: 800, height: 400 });
  await page.waitForTimeout(50);
  const r = await page.evaluate(() => {
    const cv = document.getElementById('cv');
    return { w: cv.getBoundingClientRect().width, h: cv.getBoundingClientRect().height };
  });
  assert.equal(Math.round(r.w), 800);
  assert.equal(Math.round(r.h), 400);
}));
