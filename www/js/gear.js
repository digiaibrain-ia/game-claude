/* gear.js — peças que mudam de visual: cada melhoria da Oficina ganha uma peça nova nos níveis
   10, 20 e 30, e ela aparece no palhaço em qualquer veículo. É só visual: a força de cada nível
   continua no config.js. Desenho em volta do corpo do piloto (mesmas medidas do sprites.js). */
(function (root) {
  'use strict';
  const CCR = root.CCR;
  const { TAU, clamp } = CCR.math;
  const { INK, dot, line, outline, oval, starPath } = CCR.sprites;

  const PARTS = {
    wheels: ['Rodas Neon', 'Rodas de Fogo', 'Rodas de Plasma'],
    horns: ['Corneta de Bronze', 'Corneta de Ouro', 'Corneta Arco-Íris'],
    bounce: ['Molas de Cobre', 'Molas de Ouro', 'Molas Cósmicas'],
    aero: ['Capa de Lona', 'Capa Estrelada', 'Capa Cósmica'],
    drone: ['Antena Pisca-Pisca', 'Antena Radar', 'Antena com Hélice']
  };
  const CLASS = ['', 'Acrobático', 'Cósmico', 'Lendário'];
  const CYCLE = CCR.EVO.cycle;
  /* Níveis -> patamar visual de cada peça (0 a 3). */
  const tiers = levels => { const o = {}; for (const k in PARTS) o[k] = clamp(Math.floor((levels[k] || 0) / CYCLE), 0, 3); return o; };
  /* Classe do conjunto: sobe quando TODAS as peças chegam ao patamar. */
  const rank = t => CLASS[Math.min(...Object.keys(PARTS).map(k => t[k]))];

  const WHEELS = { skate: [[-20, 24, 7], [20, 24, 7]], bmx: [[-25, 16, 14], [25, 16, 14]], monociclo: [[0, 15, 16]], pogo: [[2, 29, 7]], snowboard: [[-26, 27, 5], [-2, 27, 5], [24, 27, 5]] };
  const GLOW = [null, ['#3fe0cf', '#d6fff8'], ['#ff7a1f', '#ffe45c'], ['#b06bff', '#7de9ff']];

  /* Brilho em volta de uma roda: anel neon, línguas de fogo ou faíscas de plasma. */
  function wheel(c, t, n, x, y, r) {
    if (!n) return; const [a, b] = GLOW[n];
    c.save(); c.translate(x, y);
    if (n === 1) { c.beginPath(); c.arc(0, 0, r + 0.8, 0, TAU); c.lineWidth = 4.4; c.strokeStyle = a; c.stroke(); c.lineWidth = 1.6; c.strokeStyle = b; c.stroke(); }
    else if (n === 2) {
      for (const [col, k] of [[a, 1], [b, 0.55]]) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 5; i++) { const q = 2.5 + i * 0.42, h = (6 + r * 0.5) * k * (0.8 + 0.35 * Math.sin(t * 19 + i * 2.1)), w = 0.24; c.moveTo(Math.cos(q - w) * r, Math.sin(q - w) * r); c.lineTo(Math.cos(q + 0.12) * (r + h), Math.sin(q + 0.12) * (r + h)); c.lineTo(Math.cos(q + w) * r, Math.sin(q + w) * r); } c.fill(); }
      c.beginPath(); c.arc(0, 0, r, 0, TAU); c.lineWidth = 2.6; c.strokeStyle = a; c.stroke();
    } else {
      c.rotate(t * 5); for (let i = 0; i < 3; i++) { c.rotate(TAU / 3); c.beginPath(); c.arc(0, 0, r + 1.6, 0, 1.5); c.lineWidth = 4.6; c.lineCap = 'round'; c.strokeStyle = i & 1 ? b : a; c.stroke(); dot(c, r + 4, 0, 1.9, '#fff'); }
    }
    c.restore();
  }
  function wheels(c, r) { const n = r.tiers && r.tiers.wheels, at = WHEELS[r.veh]; if (n && at) for (const [x, y, s] of at) wheel(c, r.t, n, x, y, s); }

  /* Capa presa no pescoço (x, y), soprada pelo vento (wx, wy de -1 a 1). */
  function cape(c, t, n, x, y, wx, wy) {
    const L = 34 + n * 5, ex = x - 9 + wx * L, ey = y + 24 + wy * L * 0.8 + Math.sin(t * 9) * 2, wob = Math.sin(t * 11) * 4;
    const shape = () => { c.beginPath(); c.moveTo(x + 4, y); c.quadraticCurveTo(x - 6 + wx * 8, y + 4, ex + 9, ey - 5 + wob * 0.5); c.quadraticCurveTo(ex + 2, ey + 2, ex - 2, ey + 9 - wob * 0.4); c.quadraticCurveTo(ex - 9, ey, ex - 12, ey - 9); c.quadraticCurveTo(x - 16 + wx * 12, y + 1, x - 4, y - 3); c.closePath(); };
    shape(); c.fillStyle = ['', '#ff4f5e', '#2f6bff', '#3a1a78'][n]; c.fill(); c.save(); c.clip();
    if (n === 1) for (let i = 0; i < 4; i++) line(c, x - 4 + (ex - x) * i / 4 - 8, y - 6 + (ey - y) * i / 4 + 8, x + 8 + (ex - x) * i / 4, y - 6 + (ey - y) * i / 4, 4, '#fff1d0');
    else for (let i = 0; i < 5; i++) { const k = (i + 0.7) / 5; starPath(c, x - 3 + (ex - x) * k + (i & 1 ? 4 : -4), y + 1 + (ey - y) * k, n === 3 ? 2.4 + Math.sin(t * 8 + i) : 3.2, 0.45, i, n === 3 ? 4 : 5); c.fillStyle = n === 3 ? (i & 1 ? '#7de9ff' : '#ff7ad0') : '#ffc629'; c.fill(); }
    c.restore(); shape(); outline(c, 2.5);
  }
  /* Corneta presa às costas. */
  function horn(c, t, n, x, y, a) {
    c.save(); c.translate(x, y); c.rotate(a); dot(c, 3, 0, 4.4, INK); dot(c, 3, 0, 3, '#ff2338');
    c.beginPath(); c.moveTo(0, -2); c.lineTo(-10, -2.8); c.quadraticCurveTo(-15, -4, -18, -9); c.lineTo(-18, 9); c.quadraticCurveTo(-15, 4, -10, 2.8); c.lineTo(0, 2); c.closePath(); c.fillStyle = ['', '#c9793a', '#ffc629', '#ff4f9a'][n]; c.fill();
    if (n === 3) { c.save(); c.clip(); ['#ffc629', '#3fe0cf', '#7a3df0'].forEach((k, i) => { c.fillStyle = k; c.fillRect(-7 - i * 4.4, -10, 4.4, 20); }); c.restore(); }
    outline(c, 2.3); oval(c, -18, 0, 2.9, 9, 0, INK); oval(c, -18, 0, 1.4, 7, 0, '#7a4a00');
    if (n > 1) { starPath(c, -22, -9, 3 + Math.sin(t * 7), 0.3, t, 4); c.fillStyle = '#fff'; c.fill(); } c.restore();
  }
  /* Mola atrás do quadril, que aperta quando ele agacha. */
  function spring(c, t, n, x, y, h) {
    c.beginPath(); c.moveTo(x, y); for (let i = 1; i <= 6; i++) c.lineTo(x + (i === 6 ? 0 : i & 1 ? 4.6 : -4.6), y + h * i / 6);
    c.lineJoin = c.lineCap = 'round'; c.lineWidth = 5.4; c.strokeStyle = INK; c.stroke(); c.lineWidth = 2.6; c.strokeStyle = ['', '#e08a4a', '#ffd94a', Math.sin(t * 6) > 0 ? '#7de9ff' : '#ff7ad0'][n]; c.stroke();
    dot(c, x, y + h, 3.4, INK); dot(c, x, y + h, 1.9, n === 3 ? '#fff' : '#ff2338');
  }
  /* Antena no alto da cabeça. */
  function antenna(c, t, n, x, y) {
    const on = Math.sin(t * 7) > 0; line(c, x, y + 12, x, y - 6, 4.6, INK); line(c, x, y + 12, x, y - 6, 1.9, '#c9b8dc');
    if (n === 2) { c.save(); c.translate(x, y - 6); c.scale(0.45 + 0.55 * Math.abs(Math.cos(t * 3)), 1); c.beginPath(); c.arc(0, -4, 9, 0.35, Math.PI - 0.35); c.closePath(); c.fillStyle = '#e6e9f5'; c.fill(); outline(c, 2.2); c.restore(); }
    if (n === 3) { const w = 15 * Math.cos(t * 26); line(c, x - w, y - 9, x + w, y - 9, 6, INK); line(c, x - w, y - 9, x + w, y - 9, 3, '#3fe0cf'); }
    dot(c, x, y - 9, 4.6, INK); dot(c, x, y - 9, 3, on ? '#ff2338' : '#ffb3ba'); if (on) { c.beginPath(); c.arc(x, y - 9, 7.6, 0, TAU); c.lineWidth = 1.6; c.strokeStyle = 'rgba(255,79,94,.6)'; c.stroke(); }
  }

  /* Peças que ficam atrás do corpo; nx, ny: pescoço; hx, hy: quadril. */
  function behind(c, r, nx, ny, hx, hy) {
    const g = r.tiers; if (!g) return; const k = Math.min(1, (r.sp || 0) / 900), n = Math.hypot(r.wx, r.wy) || 1;
    if (g.bounce) spring(c, r.t, g.bounce, hx - 13, hy + 3, 15 - clamp(r.squat, -4, 8) * 0.8);
    if (g.aero) cape(c, r.t, g.aero, nx - 5, ny + 2, -0.25 + r.wx / n * k * 0.75, 0.15 + r.wy / n * k * 0.8);
    if (g.horns) horn(c, r.t, g.horns, nx - 12, ny + 13, 0.5);
  }
  function head(c, r, x, y) { if (r.tiers && r.tiers.drone) antenna(c, r.t, r.tiers.drone, x + (r.ch === 'palhaca' ? 8 : 1), y - (r.ch === 'palhaca' ? 24 : 38)); }

  /* Uma peça sozinha, em caixa de 64 x 64 (Oficina). */
  function icon(c, id, n, t) {
    c.translate(32, 32); t = t || 0.2;
    if (id === 'wheels') { c.scale(1.35, 1.35); dot(c, 0, 0, 13, INK); dot(c, 0, 0, 10, '#fff1d0'); dot(c, 0, 0, 4, INK); wheel(c, t, n, 0, 0, 13); }
    else if (id === 'horns') { c.scale(1.9, 1.9); horn(c, 1.6, n, 8, 1, 0); }
    else if (id === 'bounce') { c.scale(1.9, 1.9); spring(c, t, n, 0, -13, 25); }
    else if (id === 'aero') { c.scale(1.15, 1.15); cape(c, t, n, 13, -18, -0.35, 0.2); }
    else { c.scale(1.7, 1.7); antenna(c, t, n, 0, 5); }
  }

  CCR.PARTS = PARTS; CCR.tiers = tiers;
  CCR.gear = { wheel, wheels, behind, head, icon, rank };
})(typeof globalThis !== 'undefined' ? globalThis : window);
