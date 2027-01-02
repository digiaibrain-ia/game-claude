/* perils-art.js — desenho da ribanceira com a rede de circo e do furacão (regras em gully.js e twister.js). */
(function (root) {
  'use strict';
  const CCR = root.CCR, K = CCR.CFG.GULLY, W = CCR.CFG.TWISTER;
  const { TAU, clamp } = CCR.math;
  const { INK, dot, oval, outline, line, rrect } = CCR.sprites;
  const CREAM = '#fff1d0', RED = '#ff2338', YELLOW = '#ffc629';

  function label(c, text, x, y, size, col) { c.font = `800 ${size}px Grandstander, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = INK; c.strokeText(text, x, y); c.fillStyle = col; c.fillText(text, x, y); }

  /* ---------- ribanceira ---------- */
  function sign(c, x, y) {
    line(c, x, y, x, y - 70, 8, INK); line(c, x, y, x, y - 70, 4, CREAM);
    c.save(); c.translate(x, y - 96); c.rotate(Math.PI / 4); rrect(c, -27, -27, 54, 54, 8); c.fillStyle = YELLOW; c.fill(); outline(c, 4); c.restore();
    label(c, '!', x, y - 94, 38, RED);
  }
  function gully(c, g, T, v, t) {
    const y = x => T.base(x);
    if (g.shut) {                                                    // já engoliu alguém: lona listrada tampando
      const n = 12, w = (g.x1 - g.x0) / n;
      for (let i = 0; i < n; i++) { const a = g.x0 + i * w, b = a + w; c.beginPath(); c.moveTo(a, y(a) - 3); c.lineTo(b + 0.5, y(b) - 3); c.lineTo(b + 0.5, y(b) + 24); c.lineTo(a, y(a) + 24); c.closePath(); c.fillStyle = i & 1 ? CREAM : RED; c.fill(); }
      for (const x of [g.x0, g.x1]) { dot(c, x, y(x) + 8, 11, INK); dot(c, x, y(x) + 8, 7, YELLOW); }
      return;
    }
    const mid = (g.x0 + g.x1) / 2, floor = y(mid) + K.depth, steps = 14;
    const hole = inset => {                                          // boca acompanha a pista; paredes em degraus de terra
      c.beginPath(); for (let i = 0; i <= steps; i++) { const x = g.x0 + inset + (g.x1 - g.x0 - inset * 2) * i / steps; c.lineTo(x, y(x) - 7); }
      const right = y(g.x1), left = y(g.x0); for (let i = 1; i <= 6; i++) c.lineTo(g.x1 - inset - (i % 2 ? 14 : -4) - i * 4, right + (floor - right) * i / 6);
      for (let i = 6; i >= 1; i--) c.lineTo(g.x0 + inset + (i % 2 ? 14 : -4) + i * 4, left + (floor - left) * i / 6); c.closePath();
    };
    hole(0); c.fillStyle = '#c98a5a'; c.fill(); outline(c, 6);
    hole(26); const shade = c.createLinearGradient(0, y(mid), 0, floor); shade.addColorStop(0, '#ffd9a0'); shade.addColorStop(0.35, '#f08a6a'); shade.addColorStop(1, '#8a2f5e'); c.fillStyle = shade; c.fill();
    // rede de circo no fundo: estica quando alguém cai
    const ny = floor - K.net + 58, sag = 26 + (g.sag || 0), a = g.x0 + 44, b = g.x1 - 44;
    for (const x of [a, b]) { line(c, x, ny - 26, x, floor - 4, 11, INK); line(c, x, ny - 26, x, floor - 4, 6, RED); dot(c, x, ny - 28, 9, INK); dot(c, x, ny - 28, 6, YELLOW); }
    c.lineWidth = 3.4; c.strokeStyle = CREAM; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(a, ny - 18 + k * 14); c.quadraticCurveTo(mid, ny - 18 + k * 14 + sag * 2, b, ny - 18 + k * 14); c.stroke(); }
    for (let i = 1; i < 12; i++) { const q = i / 12, dip = 4 * q * (1 - q) * sag, x = a + (b - a) * q; line(c, x - 7, ny - 18 + dip, x + 7, ny + 10 + dip, 2.6, CREAM); }
    for (const x of [g.x0, g.x1]) { const s = x === g.x0 ? -1 : 1; for (let i = 0; i < 3; i++) dot(c, x + s * (4 - i * 9), y(x) + 6 + i * 11, 9 - i * 2, '#5b4680'); }
    sign(c, g.x0 - 190, y(g.x0 - 190)); sign(c, g.x0 - 70, y(g.x0 - 70));
  }

  /* ---------- furacão ---------- */
  /* Metade de trás ou da frente das voltas, para o palhaço girar no meio delas. */
  function funnel(c, run, w, v, t, front) {
    const fade = w.on ? 1 : clamp(1 - w.gone / 0.7, 0, 1); if (fade <= 0) return;
    const g0 = run.terrain.base(w.x), wide = 1 + (1 - fade) * 0.8, col = w.kind.color, H = Math.max(W.h, (w.top || 0) + 400), N = Math.ceil(H / 90), { radius, lean } = CCR.twister;
    if (w.x < v.left - 460 || w.x > v.right + 460) return;
    c.save(); c.globalAlpha = fade * (front ? 0.6 : 0.95);
    if (!front) {
      c.beginPath(); for (let i = 0; i <= N; i++) { const alt = H * i / N; c.lineTo(w.x + lean(w, alt) - radius(alt) * wide, g0 - alt); } for (let i = N; i >= 0; i--) { const alt = H * i / N; c.lineTo(w.x + lean(w, alt) + radius(alt) * wide, g0 - alt); } c.closePath();
      c.save(); c.globalAlpha = fade * 0.8; c.fillStyle = col; c.fill(); c.globalAlpha = fade * 0.75; outline(c, 7); c.restore();
      for (let i = 0; i < 9; i++) { const q = (i / 9 + t * 0.8) % 1, s = i & 1 ? 1 : -1; dot(c, w.x + s * (30 + q * 130), g0 - 8 - q * 60, 22 * (1 - q) + 6, 'rgba(255,241,208,.75)'); }      // poeira no pé
    }
    c.lineCap = 'round';
    for (let i = 0; i < N; i++) {
      const alt = H * (i + 0.5) / N, y = g0 - alt; if (y < v.top - 60 || y > v.bottom + 60) continue;
      const r = radius(alt) * wide, x = w.x + lean(w, alt), a0 = t * 6 + i * 0.9, from = front ? 0 : Math.PI;
      if (!front && i & 1) { c.beginPath(); c.ellipse(x, y, r * 0.96, r * 0.24 + 14, 0, 0, TAU); c.fillStyle = 'rgba(255,241,208,.8)'; c.fill(); }
      c.beginPath(); c.ellipse(x, y, r, r * 0.24 + 6, 0, from, from + Math.PI); c.lineWidth = 12; c.strokeStyle = i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#7a3df0' : '#4b2a66'; c.setLineDash([r * 0.9, r * 0.35]); c.lineDashOffset = (front ? -1 : 1) * a0 * r; c.stroke();
    }
    c.setLineDash([]); c.globalAlpha = fade;
    const paint = CCR.windArt.PAINT, things = w.kind.things;
    for (let i = 0; i < 14; i++) {                                    // coisas de circo girando em volta
      const alt = 120 + (W.h - 200) * i / 14, a = t * (4.2 - i * 0.09) + i * 2.1, y = g0 - alt + Math.sin(a) * 18; if ((Math.sin(a) > 0) !== front || y < v.top - 60 || y > v.bottom + 60) continue;
      c.save(); c.translate(w.x + lean(w, alt) + Math.cos(a) * radius(alt) * wide * 1.05, y); c.rotate(a * 1.3); c.scale(1.5, 1.5); paint[things[i % things.length]](c, t); c.restore();
    }
    c.restore();
  }

  CCR.perilsArt = {
    gullies(c, T, v, t) { for (const g of T.gaps) if (g.x1 > v.left - 60 && g.x0 < v.right + 260 && v.bottom > T.base(g.x0) - 200) gully(c, g, T, v, t); },
    twister(c, run, v, t, front) { if (run.tw) funnel(c, run, run.tw, v, t, front); }
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
