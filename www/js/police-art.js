/* police-art.js — desenho da polícia do picadeiro, toda de palhaço (personagens próprios do jogo): a viatura
   com peruca e nariz, o helicóptero de cata-vento e a nave com raio. As regras estão em police.js. */
(function (root) {
  'use strict';
  const CCR = root.CCR;
  const { TAU, clamp } = CCR.math;
  const { INK, dot, oval, outline, line, rrect } = CCR.sprites;
  const CREAM = '#fff1d0', RED = '#ff2338', YELLOW = '#ffc629', TEAL = '#17c3b2', PINK = '#ff4f9a', BLUE = '#2f6bff', PURPLE = '#7a3df0';
  const WIG = [RED, '#ff8a1f', YELLOW, TEAL, BLUE, PURPLE, PINK];

  function label(c, text, x, y, size, col) { c.font = `800 ${size}px Grandstander, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = INK; c.strokeText(text, x, y); c.fillStyle = col; c.fillText(text, x, y); }
  function nose(c, x, y, r) { dot(c, x, y, r + 3.4, INK); dot(c, x, y, r, RED); dot(c, x - r * 0.35, y - r * 0.4, r * 0.28, '#fff'); }
  function wig(c, x, y, w, r, t) { const n = WIG.length; for (const k of [0, 1]) for (let i = 0; i < n; i++) { const q = i / (n - 1), px = x + (q - 0.5) * w, py = y - Math.sin(q * Math.PI) * r * 0.9 + Math.sin(t * 9 + i) * 1.6; dot(c, px, py, k ? r : r + 3.4, k ? WIG[i] : INK); } }

  /* O guarda-palhaço: quepe, cachos dos lados, cara branca, nariz vermelho, bigodão e apito. */
  function guard(c, t) {
    for (const s of [-1, 1]) { dot(c, s * 20, -2, 10.5, INK); dot(c, s * 20, -2, 7.6, '#ff8a1f'); }
    dot(c, 0, 0, 21, INK); dot(c, 0, 0, 18, '#fff6ea');
    for (const x of [-7, 7]) { dot(c, x, -4, 4.6, '#8fd0ff'); dot(c, x + 1.5, -4, 2.2, INK); } line(c, -13, -12, -3, -8, 3.2, INK); line(c, 13, -12, 3, -8, 3.2, INK);
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0, 9); c.quadraticCurveTo(s * 8, 18, s * 17, 10); c.lineWidth = 6; c.strokeStyle = '#5a3216'; c.stroke(); }
    dot(c, 0, 4, 7.4, INK); dot(c, 0, 4, 5.4, RED);
    c.beginPath(); c.moveTo(-21, -13); c.quadraticCurveTo(-22, -32, 0, -33); c.quadraticCurveTo(22, -32, 21, -13); c.closePath(); c.fillStyle = BLUE; c.fill(); outline(c, 3); rrect(c, -23, -16, 50, 6, 3); c.fillStyle = INK; c.fill(); dot(c, 0, -23, 4.5, YELLOW);
    if (Math.sin(t * 14) > 0) for (let i = 0; i < 3; i++) line(c, 24, 8 - i * 7, 34, 10 - i * 11, 2.6, '#fff');
  }
  function lights(c, x, y, t) { const on = Math.sin(t * 18) > 0; for (const [s, col, lit] of [[-1, RED, on], [1, BLUE, !on]]) { if (lit) { c.save(); c.globalAlpha *= 0.35; dot(c, x + s * 14, y, 46, col); c.restore(); } rrect(c, x + (s < 0 ? -28 : 2), y - 9, 26, 18, 8); c.fillStyle = lit ? col : '#6d5a86'; c.fill(); outline(c, 3); } }
  /* Buzina de palhaço: corneta dourada com a bola de borracha. */
  function horn(c, x, y, t) { const q = 1 + 0.14 * Math.sin(t * 18); c.save(); c.translate(x, y); c.beginPath(); c.moveTo(0, -3); c.lineTo(22, -12); c.lineTo(22, 12); c.lineTo(0, 3); c.closePath(); c.fillStyle = YELLOW; c.fill(); outline(c, 3); dot(c, -8, 0, 11 * q + 3, INK); dot(c, -8, 0, 11 * q, RED); c.restore(); }

  function car(c, p, t) {
    const spin = p.x / 17; oval(c, 0, -2, 104, 10, 0, 'rgba(43,16,54,.25)'); c.translate(0, -Math.abs(Math.sin(t * 19)) * 3);
    c.beginPath(); c.moveTo(-98, -24); c.lineTo(-98, -66); c.quadraticCurveTo(-94, -78, -78, -78); c.lineTo(-58, -112); c.quadraticCurveTo(-54, -120, -42, -120); c.lineTo(24, -120); c.quadraticCurveTo(34, -120, 40, -110); c.lineTo(58, -78); c.lineTo(88, -72); c.quadraticCurveTo(100, -68, 100, -54); c.lineTo(100, -24); c.closePath();
    c.fillStyle = '#ffffff'; c.fill(); c.save(); c.clip(); c.fillStyle = BLUE; c.fillRect(-100, -56, 204, 34); for (let i = 0; i < 9; i++) dot(c, -92 + i * 24, -28, 5, WIG[i % 7]); c.restore(); outline(c, 4);
    for (const [x, w] of [[-50, 38], [-4, 40]]) { rrect(c, x, -110, w, 32, 6); c.fillStyle = '#bfe9ff'; c.fill(); outline(c, 3); }
    c.save(); c.translate(18, -90); c.scale(0.78, 0.78); guard(c, t); c.restore();
    label(c, 'POLÍCIA', -8, -44, 21, CREAM); wig(c, -14, -124, 66, 14, t); lights(c, -12, -150, t); horn(c, 36, -130, t);
    dot(c, 76, -60, 10, INK); dot(c, 76, -60, 7.4, '#fff'); dot(c, 79, -60, 3.2, INK); nose(c, 104, -50, 11);             // olho-farol e nariz
    for (const x of [-60, 62]) { dot(c, x, -22, 24, INK); dot(c, x, -22, 17, YELLOW); for (let k = 0; k < 4; k++) { const a = spin + k * Math.PI / 2; dot(c, x + Math.cos(a) * 9, -22 + Math.sin(a) * 9, 4.6, k & 1 ? RED : TEAL); } dot(c, x, -22, 4, INK); }
  }
  function hook(c) { line(c, 0, 40, 0, 104, 6, INK); line(c, 0, 40, 0, 104, 3, CREAM); c.beginPath(); c.arc(0, 104, 12, 0, Math.PI); c.lineWidth = 6; c.strokeStyle = YELLOW; c.stroke(); }
  function cone(c, a, L, w, from, to) { c.save(); c.rotate(a); const g = c.createLinearGradient(0, 0, L, 0); g.addColorStop(0, from); g.addColorStop(1, to); c.beginPath(); c.moveTo(20, -10); c.lineTo(L, -w); c.lineTo(L, w); c.lineTo(20, 10); c.closePath(); c.fillStyle = g; c.fill(); c.restore(); }

  function heli(c, p, b, t) {
    if (p.s === 'chase') cone(c, Math.atan2(b.y - p.y, b.x - p.x), Math.min(620, Math.hypot(b.x - p.x, b.y - p.y) + 40), 74, 'rgba(255,243,176,.6)', 'rgba(255,243,176,.08)');
    if (p.s === 'busted') hook(c);
    c.rotate(clamp(p.vx / 1400, -0.28, 0.28));
    line(c, -40, -6, -128, -22, 22, INK); line(c, -40, -6, -128, -22, 15, YELLOW);
    c.save(); c.translate(-130, -26); c.rotate(t * 16); for (let i = 0; i < 6; i++) { c.rotate(TAU / 6); c.beginPath(); c.moveTo(0, 0); c.lineTo(28, -9); c.lineTo(22, 9); c.closePath(); c.fillStyle = WIG[i]; c.fill(); outline(c, 2.4); } dot(c, 0, 0, 5, INK); c.restore();      // cata-vento na cauda
    oval(c, 0, 0, 70, 50, 0, INK); oval(c, 0, 0, 65.5, 45.5, 0, '#ffffff'); c.save(); c.beginPath(); c.ellipse(0, 0, 65.5, 45.5, 0, 0, TAU); c.clip(); c.fillStyle = BLUE; c.fillRect(-70, 12, 140, 40); for (let i = 0; i < 5; i++) dot(c, -52 + i * 15, -20 + (i % 2) * 12, 5, WIG[i]); c.restore();
    oval(c, 24, -8, 32, 29, 0, INK); oval(c, 24, -8, 28, 25, 0, '#bfe9ff'); c.save(); c.translate(24, -2); c.scale(0.7, 0.7); guard(c, t); c.restore(); nose(c, 70, 4, 11);
    label(c, 'POLÍCIA', -12, 28, 15, CREAM);
    for (const x of [-26, 26]) line(c, x, 42, x, 60, 6, INK); for (const s of [-1, 1]) { oval(c, s * 28 + 6, 64, 27, 9, 0, INK); oval(c, s * 28 + 6, 63, 23, 6, 0, RED); }      // sapatões no lugar dos esquis
    line(c, 0, -46, 0, -68, 8, INK); for (let i = 0; i < 4; i++) { const x = 124 * Math.cos(t * 26 + i * Math.PI / 2); line(c, 0, -70, x, -70, 11, INK); line(c, 0, -70, x, -70, 6, WIG[i]); } nose(c, 0, -72, 7); lights(c, -32, 50, t);
  }

  function ship(c, p, b, t) {
    const caught = p.s === 'busted'; c.scale(1.25, 1.25);
    if (caught || p.beam) { const a = caught ? Math.PI / 2 : Math.atan2(b.y - p.y, b.x - p.x), L = caught ? 160 : Math.hypot(b.x - p.x, b.y - p.y) / 1.25 + 40; cone(c, a, L, 84, 'rgba(255,122,208,.75)', 'rgba(141,255,240,.18)'); c.save(); c.rotate(a); for (let i = 0; i < 4; i++) { const q = 1 - ((t * 1.3 + i / 4) % 1); c.globalAlpha = 0.7 * q; c.beginPath(); c.ellipse(L * q, 0, 7, 10 + 72 * q, 0, 0, TAU); c.lineWidth = 5; c.strokeStyle = i & 1 ? YELLOW : '#fff'; c.stroke(); } c.restore(); }
    c.translate(0, Math.sin(t * 4) * 4); c.rotate(clamp(p.vx / 1600, -0.22, 0.22));
    c.save(); c.beginPath(); c.arc(0, -18, 46, Math.PI, 0); c.closePath(); c.fillStyle = 'rgba(191,233,255,.75)'; c.fill(); outline(c, 4); c.translate(0, -30); c.scale(0.86, 0.86); guard(c, t); c.restore();
    c.save(); c.globalAlpha *= 0.55; oval(c, -22, -46, 5, 11, 0.6, '#fff'); c.restore();
    oval(c, 0, 0, 104, 30, 0, INK); oval(c, 0, 0, 99, 25.5, 0, BLUE); c.save(); c.beginPath(); c.ellipse(0, 0, 99, 25.5, 0, 0, TAU); c.clip(); for (let i = -5; i < 6; i++) { c.beginPath(); c.moveTo(i * 24 - 6, -30); c.lineTo(i * 24 + 6, -30); c.lineTo(i * 30 + 10, 0); c.lineTo(i * 30 - 10, 0); c.closePath(); c.fillStyle = i & 1 ? RED : CREAM; c.fill(); } c.restore();      // lona de circo na borda
    label(c, 'POLÍCIA', 0, 9, 18, CREAM);
    for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 2, on = Math.floor(t * 9 + i) % 2; dot(c, a * 84, 20 - a * a * 14, 7, INK); dot(c, a * 84, 20 - a * a * 14, 4.8, on ? WIG[i] : '#6d5a86'); }
    for (const s of [-1, 1]) { line(c, s * 30, -60, s * 40, -84, 5, INK); nose(c, s * 41, -88, 7); } nose(c, 0, 32, 10);
  }

  /* Fora da tela: a sirene na beirada mostra de que lado ela vem. */
  function arrow(c, p, v, t) {
    if (p.s !== 'chase') return; const k = 1 / v.z, py = p.y - (p.k === 'car' ? 60 : 0), out = p.x < v.left - 50 || p.x > v.right + 50 || py < v.top - 40 || py > v.bottom + 40; if (!out) return;
    const x = clamp(p.x, v.left + 46 * k, v.right - 46 * k), y = clamp(py, v.top + 240 * k, v.bottom - 210 * k); c.save(); c.translate(x, y); c.scale(k * 0.95, k * 0.95); lights(c, 0, 0, t); c.restore();
  }
  function draw(c, run, v, t) {
    const p = run.police, b = run.body; if (!p || p.s === 'off' || p.s === 'wait') return;
    c.save(); c.translate(p.x, p.y); if (p.k === 'car') { c.rotate(Math.atan(run.terrain.baseSlope(p.x))); car(c, p, t); } else if (p.k === 'heli') heli(c, p, b, t); else ship(c, p, b, t); c.restore();
    arrow(c, p, v, t);
    if (p.s === 'chase' && p.grab > 0.05) {                           // quanto falta para prender
      const q = clamp(p.grab / (p.need || 1), 0, 1), k = 1 / v.z; c.save(); c.translate(b.x, b.y - 118); c.scale(k, k); rrect(c, -46, -9, 92, 18, 9); c.fillStyle = INK; c.fill(); rrect(c, -42, -5, 84 * q, 10, 5); c.fillStyle = RED; c.fill(); label(c, 'FUJA!', 0, -26, 20, CREAM); c.restore();
    }
  }
  CCR.policeArt = { draw };
})(typeof globalThis !== 'undefined' ? globalThis : window);
