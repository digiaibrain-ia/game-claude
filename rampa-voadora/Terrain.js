'use strict';
/* Terrain.js — gerador de terreno procedural determinístico.
   Semente própria (mulberry32), nunca usa Math.random() global: cada chamada com a
   mesma semente sempre devolve o mesmo caminho de pontos. */

/* PRNG determinístico simples (mesmo algoritmo usado nos testes do outro jogo). */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TERRAIN_SEG_LEN = 16;      // distância horizontal padrão entre pontos

/* Gera o caminho do terreno: rampa reta de descida, uma queda íngreme (penhasco de
   verdade, sem "buraco" na malha — senão a física trata a borda como chão sólido) e
   depois morros procedurais. Devolve uma lista de pontos {x,y}, y crescendo pra baixo.
   O x onde a rampa termina (início do penhasco) vem em `pts.cliffX` (propriedade extra
   no array; não afeta JSON.stringify nem o uso normal como lista de pontos). */
function genTerrain(seed, opts) {
  const o = opts || {};
  const segLen = o.segLen || TERRAIN_SEG_LEN;
  const totalLen = o.totalLen || 6000;     // comprimento gerado depois do penhasco
  const rampLen = o.rampLen || 180;        // comprimento horizontal da rampa inicial
  const rampDrop = o.rampDrop || 90;       // queda vertical da rampa inicial
  const cliffFaceLen = o.cliffFaceLen || 60;   // largura horizontal da face do penhasco
  const cliffDrop = o.cliffDrop || 300;        // altura da queda do penhasco

  const rng = mulberry32(seed >>> 0);
  const pts = [];
  pts.push({ x: 0, y: 0 });

  const rampSteps = Math.max(1, Math.round(rampLen / segLen));
  for (let i = 1; i <= rampSteps; i++) {
    pts.push({ x: (rampLen * i) / rampSteps, y: (rampDrop * i) / rampSteps });
  }
  const cliffX = pts[pts.length - 1].x;

  const faceSteps = Math.max(1, Math.round(cliffFaceLen / segLen));
  for (let i = 1; i <= faceSteps; i++) {
    pts.push({ x: cliffX + (cliffFaceLen * i) / faceSteps, y: rampDrop + (cliffDrop * i) / faceSteps });
  }

  const baseY = rampDrop + cliffDrop;       // nível médio do terreno de pouso
  const freqs = [0.0025 + rng() * 0.002, 0.008 + rng() * 0.004, 0.02 + rng() * 0.01];
  const amps = [70 + rng() * 40, 25 + rng() * 20, 8 + rng() * 6];
  const phase = [rng() * Math.PI * 2, rng() * Math.PI * 2, rng() * Math.PI * 2];

  const landStart = cliffX + cliffFaceLen;
  const fadeLen = o.fadeLen || 500;   // zona de pouso logo após o penhasco: começa quase plana
  let x = landStart + segLen;
  const endX = landStart + totalLen;
  while (x < endX) {
    const fade = Math.min(1, (x - landStart) / fadeLen);
    let y = baseY;
    for (let k = 0; k < freqs.length; k++) y += Math.sin(x * freqs[k] + phase[k]) * amps[k] * fade;
    pts.push({ x, y });
    x += segLen;
  }
  pts.cliffX = cliffX;
  pts.landStart = landStart;   // x a partir de onde a face do penhasco vira chão de verdade (colidível)
  return pts;
}

/* Altura interpolada do terreno num x qualquer (colisão). Além do fim, mantém o último nível. */
function heightAt(terrain, x) {
  if (x <= terrain[0].x) return terrain[0].y;
  const last = terrain[terrain.length - 1];
  if (x >= last.x) return last.y;
  let lo = 0, hi = terrain.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (terrain[mid].x <= x) lo = mid; else hi = mid;
  }
  const a = terrain[lo], b = terrain[hi];
  const t = (x - a.x) / (b.x - a.x);
  return a.y + (b.y - a.y) * t;
}
