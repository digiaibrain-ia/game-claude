/* weather-art.js — desenho do clima rente ao chão (regras em weather.js). Nada aqui usa sorteio: tudo sai
   da posição e do tempo, então o replay repete igual. */
(function (root) {
  'use strict';
  const CCR = root.CCR, K = CCR.CFG.WEATHER;
  const { clamp } = CCR.math;
  const { INK, dot, line } = CCR.sprites;
  const CREAM = '#fff1d0', YELLOW = '#ffc629';
  const mod = (a, n) => ((a % n) + n) % n;

  /* Contorno que acompanha a pista, `top(x)` px acima dela. */
  function band(c, T, a, b, top, under) { const S = 26; c.beginPath(); for (let x = a; x <= b; x += S) c.lineTo(x, T.base(x) - top(x)); c.lineTo(b, T.base(b) - top(b)); for (let x = b; x >= a; x -= S) c.lineTo(x, T.base(x) + under); c.closePath(); }

  /* Bolas de nuvem somadas ao contorno da faixa: pintam junto, de uma vez, sem emenda. */
  function puffs(c, T, a, b, top, t) { for (let n = Math.floor(a / 78) - 1; n * 78 < b + 78; n++) { const x = n * 78 + Math.sin(n * 1.7 + t) * 16, h = top(x), r = Math.min(h, 46 + mod(n * 31, 34)); if (r < 4) continue; c.moveTo(x + r, T.base(x) - h); c.arc(x, T.base(x) - h, r, 0, Math.PI * 2); } }

  const PAINT = {
    soda(c, w, T, a, b, t, front) {
      const end = w.x + w.len, h = x => { const d = (end - x) / w.len, q = (x - w.x) / w.len; return (34 + 76 * Math.exp(-d * 9)) * clamp(q * 5, 0, 1) * clamp(d * 26, 0, 1) + Math.sin(x / 46 - t * 7) * 7; };
      if (!front) { band(c, T, a, b, h, 8); c.fillStyle = '#8a3a22'; c.fill(); c.lineWidth = 5; c.strokeStyle = INK; c.stroke(); return; }
      c.globalAlpha = 0.55; band(c, T, a, b, x => h(x) * 0.55, 8); c.fillStyle = '#b4532f'; c.fill(); c.globalAlpha = 1;
      for (let n = Math.floor(a / 34); n * 34 < b; n++) { const x = n * 34 + Math.sin(n) * 9, y = T.base(x) - h(x), r = 9 + mod(n * 7, 8); dot(c, x, y, r, CREAM); dot(c, x, T.base(x) - mod(t * 60 + n * 23, Math.max(12, h(x))), 3.4, '#ffd9a0'); }
      for (let i = 0; i < 9; i++) { const q = mod(t * 1.6 + i / 9, 1), x = end - 20 + q * 90; if (x > a - 90 && x < b + 90) dot(c, x, T.base(x) - 96 * (1 - q) - Math.sin(q * Math.PI) * 44, 9 * (1 - q) + 3, CREAM); }      // espuma saltando da crista
    },
    dust(c, w, T, a, b, t, front) {
      const H = K.dust.up, edge = x => clamp(Math.min(x - w.x, w.x + w.len - x) / 260, 0, 1);
      const roll = k => x => H * k * edge(x) * (0.9 + 0.1 * Math.sin(x / 130 + t * 2));
      if (!front) { c.globalAlpha = 0.6; band(c, T, a, b, roll(0.85), 6); puffs(c, T, a, b, roll(0.85), t); c.fillStyle = '#e0a458'; c.fill(); return; }
      c.globalAlpha = 0.3; band(c, T, a, b, roll(0.5), 6); puffs(c, T, a, b, roll(0.5), -t); c.fillStyle = '#c9853f'; c.fill();
      c.lineCap = 'round';
      for (let n = Math.floor((a + t * 900) / 120); n * 120 - t * 900 < b; n++) { const x = n * 120 - t * 900, y = T.base(clamp(x, a, b)) - 20 - mod(n * 97, H * 0.85) * edge(x); if (x < a) continue; c.globalAlpha = 0.75 * edge(x); line(c, x, y, x + 74, y - 7, 5, n % 3 ? '#fff1d0' : '#8a5a24'); if (n % 2) { c.save(); c.translate(x + 30, y + 26); c.rotate(t * 9 + n); c.fillStyle = '#f6cf8c'; c.fillRect(-8, -3, 16, 6); c.restore(); } }
    },
    hail(c, w, T, a, b, t, front) {
      if (!front) { c.globalAlpha = 0.9; for (let n = Math.floor(a / 64); n * 64 < b; n++) { const x = n * 64, y = T.base(x) - K.hail.up - 60 + Math.sin(n * 2.1 + t) * 10; dot(c, x, y, 46, '#8f7bb5'); } for (let n = Math.floor(a / 64); n * 64 < b; n++) { const x = n * 64, y = T.base(x) - K.hail.up - 74 + Math.sin(n * 2.1 + t) * 10; dot(c, x, y, 34, '#cbbce2'); } return; }
      const H = K.hail.up + 20;
      for (let n = Math.floor(a / 27); n * 27 < b; n++) {
        const q = mod(t * 1.5 + mod(n * 0.37, 1), 1.25), x = n * 27 + mod(n * 13, 17), g = T.base(x), y = q < 1 ? g - H * (1 - q * q) - 8 : g - 8 - Math.sin((q - 1) * 4 * Math.PI) * 34;      // cai e dá um pulinho
        for (const [ox, oy, r] of [[0, 0, 8], [-6, 4, 6], [6, 3, 6]]) dot(c, x + ox, y + oy, r + 2, INK); for (const [ox, oy, r] of [[0, 0, 8], [-6, 4, 6], [6, 3, 6]]) dot(c, x + ox, y + oy, r, oy ? CREAM : YELLOW);
      }
    },
    fog(c, w, T, a, b, t, front) {
      const edge = x => clamp(Math.min(x - w.x, w.x + w.len - x) / 300, 0, 1), rows = front ? 3 : 2;
      for (let row = 0; row < rows; row++) for (let n = Math.floor(a / 92) - 1; n * 92 < b + 60; n++) {
        const e = edge(n * 92); if (e <= 0) continue; const x = n * 92 + row * 37 + Math.sin(t * 0.8 + n + row) * 22, r = (52 + mod(n * 29 + row * 17, 26)) * (0.6 + 0.4 * e);
        c.globalAlpha = (front ? 0.5 : 0.75) * e; dot(c, x, T.base(x) - 26 - row * 66 - (front ? 0 : 34), r, (n + row) % 2 ? '#ffb9dc' : '#ffe0f0');
      }
    }
  };

  /* Camada de trás (antes do piloto) ou da frente. */
  function draw(c, run, v, t, front) {
    const w = run.sky; if (!w || w.s !== 'on' || v.bottom < run.terrain.base(run.body.x) - 900) return;
    const a = Math.max(w.x, v.left - 60), b = Math.min(w.x + w.len, v.right + 60); if (b - a < 4) return;
    c.save(); PAINT[CCR.weather.KINDS[w.k]](c, w, run.terrain, a, b, t, front); c.restore();
  }
  CCR.weatherArt = { draw };
})(typeof globalThis !== 'undefined' ? globalThis : window);
