/* perils-art.js — desenho dos perigos da pista: a ribanceira com a rede de circo, o furacão, a viatura e
   o helicóptero da polícia (personagens próprios do jogo). As regras estão em gully.js, twister.js e police.js. */
(function (root) {
  'use strict';
  const CCR = root.CCR, K = CCR.CFG.GULLY, W = CCR.CFG.TWISTER, P = CCR.CFG.POLICE;
  const { TAU, clamp } = CCR.math;
  const { INK, dot, oval, outline, line, rrect } = CCR.sprites;
  const CREAM = '#fff1d0', RED = '#ff2338', YELLOW = '#ffc629', BLUE = '#2f6bff';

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
    const g0 = run.terrain.base(w.x), wide = 1 + (1 - fade) * 0.8, col = w.kind.color, N = 30, { radius, lean } = CCR.twister;
    if (w.x < v.left - 460 || w.x > v.right + 460) return;
    c.save(); c.globalAlpha = fade * (front ? 0.6 : 0.95);
    if (!front) {
      c.beginPath(); for (let i = 0; i <= N; i++) { const alt = W.h * i / N; c.lineTo(w.x + lean(w, alt) - radius(alt) * wide, g0 - alt); } for (let i = N; i >= 0; i--) { const alt = W.h * i / N; c.lineTo(w.x + lean(w, alt) + radius(alt) * wide, g0 - alt); } c.closePath();
      c.save(); c.globalAlpha = fade * 0.8; c.fillStyle = col; c.fill(); c.globalAlpha = fade * 0.75; outline(c, 7); c.restore();
      for (let i = 0; i < 9; i++) { const q = (i / 9 + t * 0.8) % 1, s = i & 1 ? 1 : -1; dot(c, w.x + s * (30 + q * 130), g0 - 8 - q * 60, 22 * (1 - q) + 6, 'rgba(255,241,208,.75)'); }      // poeira no pé
    }
    c.lineCap = 'round';
    for (let i = 0; i < N; i++) {
      const alt = W.h * (i + 0.5) / N, y = g0 - alt; if (y < v.top - 60 || y > v.bottom + 60) continue;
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

  /* ---------- polícia ---------- */
  /* O guarda: quepe, bigodão, apito e cara de bravo. */
  function guard(c, t) {
    dot(c, 0, 0, 21, INK); dot(c, 0, 0, 18, '#ffcf9f'); dot(c, 0, 4, 6.5, '#ff9a7a');
    for (const x of [-7, 7]) { dot(c, x, -4, 4, '#fff'); dot(c, x + 1.5, -4, 2, INK); } line(c, -13, -12, -3, -8, 3.2, INK); line(c, 13, -12, 3, -8, 3.2, INK);
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0, 8); c.quadraticCurveTo(s * 8, 18, s * 17, 9); c.lineWidth = 6; c.strokeStyle = '#5a3216'; c.stroke(); }
    c.beginPath(); c.moveTo(-21, -13); c.quadraticCurveTo(-22, -32, 0, -33); c.quadraticCurveTo(22, -32, 21, -13); c.closePath(); c.fillStyle = BLUE; c.fill(); outline(c, 3); rrect(c, -23, -16, 50, 6, 3); c.fillStyle = INK; c.fill(); dot(c, 0, -23, 4.5, YELLOW);
    if (Math.sin(t * 14) > 0) for (let i = 0; i < 3; i++) line(c, 24, 8 - i * 7, 34, 10 - i * 11, 2.6, '#fff');
  }
  function lights(c, x, y, t) { const on = Math.sin(t * 18) > 0; for (const [s, col, lit] of [[-1, RED, on], [1, BLUE, !on]]) { if (lit) { c.save(); c.globalAlpha *= 0.35; dot(c, x + s * 14, y, 46, col); c.restore(); } rrect(c, x + (s < 0 ? -28 : 2), y - 9, 26, 18, 8); c.fillStyle = lit ? col : '#6d5a86'; c.fill(); outline(c, 3); } }
  function wagon(c, p, t) {
    const spin = p.x / 17; oval(c, 0, -2, 104, 10, 0, 'rgba(43,16,54,.25)'); c.translate(0, -Math.abs(Math.sin(t * 19)) * 3);
    c.beginPath(); c.moveTo(-98, -24); c.lineTo(-98, -66); c.quadraticCurveTo(-94, -78, -78, -78); c.lineTo(-58, -112); c.quadraticCurveTo(-54, -120, -42, -120); c.lineTo(24, -120); c.quadraticCurveTo(34, -120, 40, -110); c.lineTo(58, -78); c.lineTo(88, -72); c.quadraticCurveTo(100, -68, 100, -54); c.lineTo(100, -24); c.closePath();
    c.fillStyle = '#ffffff'; c.fill(); c.save(); c.clip(); c.fillStyle = BLUE; c.fillRect(-100, -56, 204, 34); c.restore(); outline(c, 4);
    for (const [x, w] of [[-50, 38], [-4, 40]]) { rrect(c, x, -110, w, 32, 6); c.fillStyle = '#bfe9ff'; c.fill(); outline(c, 3); }
    c.save(); c.translate(18, -92); c.scale(0.82, 0.82); guard(c, t); c.restore();
    label(c, 'POLÍCIA', -8, -42, 21, CREAM); lights(c, -8, -130, t); dot(c, 97, -58, 7, INK); dot(c, 97, -58, 4.5, YELLOW);
    for (const x of [-60, 62]) { dot(c, x, -22, 24, INK); dot(c, x, -22, 17, '#4b2a66'); dot(c, x, -22, 7, CREAM); for (let k = 0; k < 2; k++) { const a = spin + k * Math.PI / 2; line(c, x - Math.cos(a) * 14, -22 - Math.sin(a) * 14, x + Math.cos(a) * 14, -22 + Math.sin(a) * 14, 2.6, INK); } }
  }
  function heli(c, p, run, t) {
    const b = run.body, held = p.s === 'busted', tilt = clamp(p.vx / 1400, -0.28, 0.28);
    if (!held && p.s === 'chase') {                                   // holofote procurando o palhaço
      const a = Math.atan2(b.y - p.y, b.x - p.x), L = Math.min(620, Math.hypot(b.x - p.x, b.y - p.y) + 40); c.save(); c.rotate(a); const g = c.createLinearGradient(0, 0, L, 0); g.addColorStop(0, 'rgba(255,243,176,.6)'); g.addColorStop(1, 'rgba(255,243,176,.08)'); c.beginPath(); c.moveTo(20, -8); c.lineTo(L, -74); c.lineTo(L, 74); c.lineTo(20, 8); c.closePath(); c.fillStyle = g; c.fill(); c.restore();
    }
    if (held) { line(c, 0, 40, 0, 104, 6, INK); line(c, 0, 40, 0, 104, 3, CREAM); c.beginPath(); c.arc(0, 104, 12, 0, Math.PI); c.lineWidth = 6; c.strokeStyle = YELLOW; c.stroke(); }
    c.rotate(tilt);
    line(c, -40, -6, -128, -22, 22, INK); line(c, -40, -6, -128, -22, 15, BLUE); c.save(); c.translate(-128, -24); c.rotate(t * 30); line(c, -24, 0, 24, 0, 7, INK); line(c, -22, 0, 22, 0, 3.4, YELLOW); c.restore();
    oval(c, 0, 0, 70, 50, 0, INK); oval(c, 0, 0, 65.5, 45.5, 0, '#ffffff'); c.save(); c.beginPath(); c.ellipse(0, 0, 65.5, 45.5, 0, 0, TAU); c.clip(); c.fillStyle = BLUE; c.fillRect(-70, 12, 140, 40); c.restore();
    oval(c, 26, -8, 34, 29, 0, INK); oval(c, 26, -8, 30, 25, 0, '#bfe9ff'); c.save(); c.translate(26, -2); c.scale(0.72, 0.72); guard(c, t); c.restore(); c.save(); c.globalAlpha *= 0.4; oval(c, 38, -20, 8, 5, 0.6, '#fff'); c.restore();
    label(c, 'POLÍCIA', -14, 27, 15, CREAM);
    for (const x of [-26, 26]) line(c, x, 42, x, 60, 6, INK); line(c, -48, 61, 50, 61, 8, INK); line(c, -46, 61, 48, 61, 3.4, YELLOW);
    line(c, 0, -46, 0, -66, 8, INK); const R = 118 * Math.cos(t * 34); line(c, -R, -68, R, -68, 9, INK); line(c, -R, -68, R, -68, 4.4, CREAM); dot(c, 0, -68, 8, INK); dot(c, 0, -68, 5, RED); lights(c, -30, 52, t);
  }
  /* Fora da tela: a sirene na beirada mostra de que lado ela vem. */
  function arrow(c, p, v, t) {
    if (p.s !== 'chase') return; const k = 1 / v.z, py = p.y - (p.k === 'car' ? 60 : 0), out = p.x < v.left - 50 || p.x > v.right + 50 || py < v.top - 40 || py > v.bottom + 40; if (!out) return;
    const x = clamp(p.x, v.left + 46 * k, v.right - 46 * k), y = clamp(py, v.top + 240 * k, v.bottom - 210 * k); c.save(); c.translate(x, y); c.scale(k * 0.95, k * 0.95); lights(c, 0, 0, t); c.restore();
  }
  function police(c, run, v, t) {
    const p = run.police; if (!p || p.s === 'off' || p.s === 'wait') return;
    c.save(); c.translate(p.x, p.y); if (p.k === 'car') { c.rotate(Math.atan(run.terrain.baseSlope(p.x))); wagon(c, p, t); } else heli(c, p, run, t); c.restore();
    arrow(c, p, v, t);
    if (p.s === 'chase' && p.grab > 0.05) {                           // quanto falta para prender
      const b = run.body, q = clamp(p.grab / (p.k === 'car' ? P.grab : P.heli.grab), 0, 1), k = 1 / v.z; c.save(); c.translate(b.x, b.y - 118); c.scale(k, k); rrect(c, -46, -9, 92, 18, 9); c.fillStyle = INK; c.fill(); rrect(c, -42, -5, 84 * q, 10, 5); c.fillStyle = RED; c.fill(); label(c, 'FUJA!', 0, -26, 20, CREAM); c.restore();
    }
  }

  CCR.perilsArt = {
    gullies(c, T, v, t) { for (const g of T.gaps) if (g.x1 > v.left - 60 && g.x0 < v.right + 260 && v.bottom > T.base(g.x0) - 200) gully(c, g, T, v, t); },
    twister(c, run, v, t, front) { if (run.tw) funnel(c, run, run.tw, v, t, front); }, police
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
