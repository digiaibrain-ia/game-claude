/* scenery.js — tudo o que fica atrás e embaixo do piloto: céu que muda com a altitude,
   montanhas e bairros em camadas (parallax), nuvens, estrelas, a Terra vista de cima,
   a pista e a mega-rampa.

   Cada camada distante anda uma fração do que a câmera anda. Quanto mais longe, mais
   pálida e mais lenta: é isso que dá profundidade sem nenhum desenho 3D. */
(function (root) {
  'use strict';
  const CCR = root.CCR;
  const { TAU, clamp, lerp, ease, rng, hash3 } = CCR.math;
  const { INK, limb, dot, oval, outline, line, rrect, starPath } = CCR.sprites;
  const { bake, stamp, cache } = CCR.props;
  const C = CCR.CFG;

  /* ---------- cores ---------- */
  const hex = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const css = (c, a) => a === undefined ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

  /* Céu: dia azul -> pôr do sol laranja -> estratosfera roxa -> espaço profundo. */
  const SKY = [
    [-500, '#e6f8ff'], [250, '#c4edff'], [1000, '#86d3ff'], [1900, '#57b7fb'], [2600, '#7fb0f5'], [3200, '#f9bb95'], [3900, '#ff9d58'],
    [4700, '#ff6f50'], [5600, '#e2487a'], [6700, '#a43398'], [8000, '#6d2cb0'], [9300, '#43208c'], [10700, '#26125c'], [12000, '#140937'], [14000, '#0b0522'], [60000, '#080318']
  ].map(s => [s[0], hex(s[1])]);
  function skyAt(alt) {
    for (let i = 1; i < SKY.length; i++) if (alt < SKY[i][0]) return mix(SKY[i - 1][1], SKY[i][1], clamp((alt - SKY[i - 1][0]) / (SKY[i][0] - SKY[i - 1][0]), 0, 1));
    return SKY[SKY.length - 1][1];
  }

  /* ---------- peças do bairro (desenhadas uma vez, com um véu de ar por cima) ---------- */
  function haze(c, w, h, col) { c.save(); c.globalCompositeOperation = 'source-atop'; c.fillStyle = col; c.fillRect(0, 0, w, h); c.restore(); }
  function windowAt(c, x, y, w, h, r) {
    c.fillStyle = '#fff3dc'; c.fillRect(x - 2.5, y - 2.5, w + 5, h + 5); c.fillStyle = r < 0.25 ? '#ffd97a' : '#4a6aa8'; c.fillRect(x, y, w, h);
    c.fillStyle = r < 0.25 ? '#fff0b8' : '#7fa3dc'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + w * 0.6, y); c.lineTo(x, y + h * 0.7); c.fill();
    c.fillStyle = '#fff3dc'; c.fillRect(x + w / 2 - 1, y, 2, h);
    if (r > 0.72) { c.fillStyle = '#c4633f'; c.fillRect(x - 4, y + h + 2, w + 8, 5); for (let k = 0; k < 4; k++) dot(c, x + k * w / 3, y + h + 1, 3.4, k & 1 ? '#ff5f8f' : '#57b86b'); }
  }
  function tank(c, x, y) { c.fillStyle = '#3f8fe0'; c.beginPath(); c.moveTo(x - 15, y - 22); c.lineTo(x + 15, y - 22); c.lineTo(x + 12, y); c.lineTo(x - 12, y); c.fill(); c.fillStyle = '#2b6fc0'; c.fillRect(x + 4, y - 22, 8, 22); oval(c, x, y - 23, 16, 4.5, 0, '#74b4f5'); }
  function antenna(c, x, y) { line(c, x, y, x, y - 34, 2.4, '#7a6a90'); for (const [k, w] of [[-34, 11], [-27, 9], [-20, 7]]) line(c, x - w, y + k, x + w, y + k, 2, '#7a6a90'); }
  function laundry(c, x0, x1, y) { c.beginPath(); c.moveTo(x0, y); c.quadraticCurveTo((x0 + x1) / 2, y + 10, x1, y); c.lineWidth = 1.6; c.strokeStyle = '#7a6a90'; c.stroke(); const cols = ['#ff5f8f', '#fff', '#ffc629', '#17c3b2']; for (let k = 0; k < 4; k++) { const x = x0 + (x1 - x0) * (k + 0.7) / 4.6; c.fillStyle = cols[k]; c.fillRect(x - 5, y + 5, 11, k & 1 ? 17 : 12); } }

  const WALLS = [['#ff9f7a', '#e67f63', '#ffc3a6'], ['#ffd070', '#e8ae4c', '#ffe5a6'], ['#7fd6c2', '#58b3a2', '#b3ece0'], ['#f58fb0', '#d86f94', '#ffbdd1'], ['#8fb8f0', '#6b94d2', '#bdd7ff'], ['#c7a2ee', '#a37dcf', '#e0c8fb']];
  const HAZE = 'rgba(176,224,250,.20)';
  function buildHouses() {
    const H = 330, W = 190;
    const wall = (c, x, w, h, col) => { c.fillStyle = col[0]; c.fillRect(x, H - h, w, h); c.fillStyle = col[1]; c.fillRect(x + w * 0.76, H - h, w * 0.24, h); c.fillStyle = col[2]; c.fillRect(x - 4, H - h - 8, w + 8, 9); };
    const door = (c, x, col) => { c.fillStyle = '#5a3a78'; c.fillRect(x, H - 58, 30, 58); c.fillStyle = col; c.fillRect(x + 3, H - 55, 24, 55); dot(c, x + 22, H - 26, 2.4, '#fff3dc'); };
    bake('casa0', W, H, c => { const k = WALLS[0]; wall(c, 20, 146, 172, k); const r = rng(3); for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) if (!(j && i === 1)) windowAt(c, 36 + i * 46, H - 152 + j * 74, 22, 32, r()); door(c, 78, '#17c3b2'); tank(c, 54, H - 180); laundry(c, 82, 160, H - 204); line(c, 82, H - 180, 82, H - 208, 3, '#7a6a90'); line(c, 160, H - 180, 160, H - 208, 3, '#7a6a90'); haze(c, W, H, HAZE); });
    bake('casa1', W, H, c => { const k = WALLS[1]; wall(c, 34, 116, 262, k); const r = rng(8); for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) windowAt(c, 52 + i * 48, H - 244 + j * 52, 26, 28, r()); door(c, 76, '#e8604f'); antenna(c, 122, H - 268); tank(c, 66, H - 270); for (let j = 1; j < 4; j++) { c.fillStyle = k[1]; c.fillRect(34, H - 254 + j * 52 - 6, 116, 3); } haze(c, W, H, HAZE); });
    bake('casa2', W, H, c => { const k = WALLS[2]; wall(c, 14, 160, 132, k); c.fillStyle = '#fff3dc'; c.fillRect(24, H - 122, 140, 26); c.fillStyle = '#e8263a'; c.font = '800 19px Grandstander, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('PADARIA', 94, H - 108);
      for (let i = 0; i < 7; i++) { c.fillStyle = i & 1 ? '#fff3dc' : '#e8604f'; c.beginPath(); c.moveTo(18 + i * 22, H - 92); c.lineTo(40 + i * 22, H - 92); c.lineTo(40 + i * 22, H - 72); c.arc(29 + i * 22, H - 72, 11, 0, Math.PI); c.fill(); }
      c.fillStyle = '#4a6aa8'; c.fillRect(28, H - 58, 74, 40); c.fillStyle = '#7fa3dc'; c.beginPath(); c.moveTo(28, H - 58); c.lineTo(70, H - 58); c.lineTo(28, H - 26); c.fill(); for (let i = 0; i < 4; i++) oval(c, 40 + i * 17, H - 22, 7, 5, 0, '#f0a357'); door(c, 122, '#ffc629'); antenna(c, 150, H - 138); haze(c, W, H, HAZE); });
    bake('casa3', W, H, c => { const k = WALLS[3]; wall(c, 28, 128, 138, k); c.fillStyle = '#c4633f'; c.beginPath(); c.moveTo(12, H - 136); c.lineTo(92, H - 206); c.lineTo(172, H - 136); c.fill(); c.fillStyle = '#a34c30'; c.beginPath(); c.moveTo(92, H - 206); c.lineTo(172, H - 136); c.lineTo(120, H - 136); c.fill(); c.lineWidth = 2; c.strokeStyle = '#e08560'; for (let i = 1; i < 5; i++) { c.beginPath(); c.moveTo(92 - i * 16, H - 206 + i * 14); c.lineTo(92 + i * 9, H - 206 + i * 14); c.stroke(); } windowAt(c, 80, H - 178, 20, 22, 0.1); windowAt(c, 42, H - 108, 28, 34, 0.8); windowAt(c, 116, H - 108, 28, 34, 0.5); door(c, 78, '#8fb8f0'); haze(c, W, H, HAZE); });
    bake('casa4', W, H, c => { const k = WALLS[4]; wall(c, 24, 140, 214, k); c.save(); c.beginPath(); c.rect(24, H - 214, 140, 214); c.clip(); dot(c, 84, H - 116, 46, '#fff3dc'); c.fillStyle = '#ff7a1f'; for (let i = 0; i < 7; i++) { const a = -Math.PI + i * Math.PI / 6; c.beginPath(); c.moveTo(84 + Math.cos(a - 0.2) * 42, H - 116 + Math.sin(a - 0.2) * 42); c.lineTo(84 + Math.cos(a) * 66, H - 116 + Math.sin(a) * 66); c.lineTo(84 + Math.cos(a + 0.2) * 42, H - 116 + Math.sin(a + 0.2) * 42); c.fill(); } dot(c, 84, H - 110, 13, '#ff2338'); for (const s of [-1, 1]) { oval(c, 84 + s * 17, H - 132, 6, 9, 0, '#2f8fe8'); dot(c, 84 + s * 17, H - 130, 3.4, INK); } c.beginPath(); c.arc(84, H - 104, 25, 0.35, Math.PI - 0.35); c.lineWidth = 6; c.lineCap = 'round'; c.strokeStyle = '#e8263a'; c.stroke(); c.restore(); tank(c, 60, H - 222); tank(c, 98, H - 222); door(c, 126, '#c7a2ee'); haze(c, W, H, HAZE); });
    bake('casa5', W, H, c => { const k = WALLS[5]; wall(c, 40, 106, 196, k); const r = rng(21); for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) { windowAt(c, 56 + i * 44, H - 178 + j * 56, 24, 28, r()); if (j < 2) { c.fillStyle = '#fff3dc'; c.fillRect(49 + i * 44, H - 146 + j * 56, 38, 4); for (let q = 0; q < 5; q++) c.fillRect(50 + i * 44 + q * 8.6, H - 146 + j * 56, 2, 12); } } wall(c, 8, 60, 92, WALLS[1]); windowAt(c, 24, H - 74, 24, 28, 0.9); laundry(c, 52, 138, H - 222); line(c, 52, H - 204, 52, H - 226, 3, '#7a6a90'); line(c, 138, H - 204, 138, H - 226, 3, '#7a6a90'); haze(c, W, H, HAZE); });
    bake('arvore', W, H, c => { line(c, 95, H, 92, H - 82, 15, '#8a5f4a'); line(c, 92, H - 70, 120, H - 112, 8, '#8a5f4a'); for (const [x, y, r] of [[60, 118, 34], [96, 96, 42], [132, 122, 34], [84, 146, 34], [116, 150, 32]]) dot(c, x, H - 250 + y, r, '#4fa56a'); for (const [x, y, r] of [[56, 108, 24], [90, 84, 32], [126, 112, 24]]) dot(c, x, H - 250 + y, r, '#74c783'); for (const [x, y] of [[70, 130], [108, 104], [130, 138], [88, 158], [52, 116]]) dot(c, x, H - 250 + y, 5, '#ffc629'); haze(c, W, H, HAZE); });
  }
  function buildOther() {
    const H = 330, W = 210;
    const palm = (c, x, h, lean) => { limb(c, x, H, x + lean * 0.3, H - h * 0.5, x + lean, H - h, 11, '#a9744f', 0); for (let k = 1; k < 9; k++) line(c, x + lean * k * k / 90 - 5, H - h * k / 9, x + lean * k * k / 90 + 5, H - h * k / 9 - 2, 2, '#8a5a3c'); for (const a of [-2.9, -2.3, -1.7, -1.1, -0.5, 0.1, 3.35]) { const X = x + lean, Y = H - h, ex = X + Math.cos(a) * 74, ey = Y + Math.sin(a) * 46 + 26; c.beginPath(); c.moveTo(X, Y); c.quadraticCurveTo(X + Math.cos(a) * 46, Y + Math.sin(a) * 62 - 10, ex, ey); c.quadraticCurveTo(X + Math.cos(a) * 34, Y + Math.sin(a) * 34 + 6, X, Y); c.fillStyle = Math.cos(a) > 0 ? '#3f9d78' : '#56bd8b'; c.fill(); } dot(c, x + lean - 6, H - h + 6, 6, '#8a5a3c'); dot(c, x + lean + 6, H - h + 7, 6, '#a9744f'); };
    bake('palmeira', W, H, c => { palm(c, 88, 232, 34); haze(c, W, H, HAZE); });
    bake('palmeiras', W, H, c => { palm(c, 60, 176, -14); palm(c, 124, 218, 26); haze(c, W, H, HAZE); });
    bake('quiosque', W, H, c => { c.fillStyle = '#ffe9c4'; c.fillRect(40, H - 92, 130, 92); c.fillStyle = '#17c3b2'; c.fillRect(34, H - 52, 142, 12); c.fillStyle = '#4a6aa8'; c.fillRect(52, H - 86, 106, 32); for (const x of [40, 162]) { c.fillStyle = '#a9744f'; c.fillRect(x, H - 116, 8, 116); } c.beginPath(); c.moveTo(12, H - 98); c.quadraticCurveTo(60, H - 128, 105, H - 176); c.quadraticCurveTo(150, H - 128, 198, H - 98); c.closePath(); c.fillStyle = '#d9a45c'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#b98442'; for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(105 + (i - 4) * 5, H - 164 + Math.abs(i - 4) * 5); c.lineTo(105 + (i - 4) * 21, H - 100); c.stroke(); } c.font = '800 17px Grandstander, sans-serif'; c.textAlign = 'center'; c.fillStyle = '#e8263a'; c.fillText('ÁGUA DE COCO', 105, H - 18); haze(c, W, H, HAZE); });
    bake('guardasol', W, H, c => { const sol = (x, h, r, a) => { line(c, x, H, x + 6, H - h, 5, '#c9b8dc'); c.save(); c.translate(x + 6, H - h); c.rotate(0.12); for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(0, -r * 0.62); c.quadraticCurveTo((i - 3) * r * 0.24, -r * 0.5, (i - 3) * r * 0.34, 4); c.lineTo((i - 2) * r * 0.34, 4); c.quadraticCurveTo((i - 2) * r * 0.24, -r * 0.5, 0, -r * 0.62); c.fillStyle = i & 1 ? '#fff3dc' : a; c.fill(); } c.restore(); }; sol(64, 104, 62, '#ff5f8f'); sol(154, 86, 54, '#ffc629'); c.fillStyle = '#2f8fe8'; c.beginPath(); c.moveTo(84, H - 14); c.lineTo(126, H - 22); c.lineTo(134, H - 48); c.lineTo(141, H - 46); c.lineTo(133, H - 14); c.fill(); dot(c, 34, H - 12, 12, '#fff'); c.beginPath(); c.arc(34, H - 12, 12, 0, 1.6); c.lineTo(34, H - 12); c.fillStyle = '#e8604f'; c.fill(); haze(c, W, H, HAZE); });
    bake('guarita', W, H, c => { for (const [a, b] of [[70, 58], [140, 152]]) line(c, a, H - 84, b, H, 7, '#c97b3d'); line(c, 66, H - 40, 146, H - 78, 4, '#c97b3d'); c.fillStyle = '#ff7a5f'; c.fillRect(60, H - 142, 90, 58); c.fillStyle = '#fff3dc'; c.fillRect(74, H - 130, 62, 24); c.fillStyle = '#e8263a'; c.fillRect(98, H - 128, 14, 20); c.fillRect(94, H - 122, 22, 8); c.fillStyle = '#ffd070'; c.beginPath(); c.moveTo(48, H - 142); c.lineTo(105, H - 178); c.lineTo(162, H - 142); c.fill(); line(c, 105, H - 176, 105, H - 212, 3.4, '#7a6a90'); c.fillStyle = '#e8263a'; c.beginPath(); c.moveTo(106, H - 212); c.lineTo(136, H - 203); c.lineTo(106, H - 192); c.fill(); haze(c, W, H, HAZE); });
    // parque de diversões
    const tent = (c, x, w, h, a, b) => { c.save(); c.beginPath(); c.moveTo(x - w * 0.42, H); c.lineTo(x - w * 0.42, H - h * 0.5); c.lineTo(x - w * 0.5, H - h * 0.5); c.quadraticCurveTo(x - w * 0.12, H - h * 0.66, x, H - h); c.quadraticCurveTo(x + w * 0.12, H - h * 0.66, x + w * 0.5, H - h * 0.5); c.lineTo(x + w * 0.42, H - h * 0.5); c.lineTo(x + w * 0.42, H); c.closePath(); c.fillStyle = b; c.fill(); c.clip(); c.fillStyle = a; for (let i = -3; i <= 3; i += 2) { c.beginPath(); c.moveTo(x, H - h); c.quadraticCurveTo(x + (i - 0.5) * w * 0.05, H - h * 0.66, x + (i - 0.5) * w * 0.145, H - h * 0.5); c.lineTo(x + (i - 0.5) * w * 0.145, H); c.lineTo(x + (i + 0.5) * w * 0.145, H); c.lineTo(x + (i + 0.5) * w * 0.145, H - h * 0.5); c.quadraticCurveTo(x + (i + 0.5) * w * 0.05, H - h * 0.66, x, H - h); c.fill(); } c.fillStyle = 'rgba(43,16,54,.16)'; c.fillRect(x + w * 0.16, H - h, w, h); c.fillStyle = 'rgba(43,16,54,.45)'; c.beginPath(); c.moveTo(x, H - h * 0.42); c.lineTo(x - w * 0.12, H); c.lineTo(x + w * 0.12, H); c.fill(); c.restore();
      const n = Math.round(w / 22); for (let i = 0; i < n; i++) { const X = x - w * 0.5 + (i + 0.5) * w / n; c.beginPath(); c.arc(X, H - h * 0.5, w / n / 2, 0, Math.PI); c.fillStyle = i & 1 ? a : '#ffc629'; c.fill(); } line(c, x, H - h, x, H - h - 26, 4, '#7a6a90'); c.fillStyle = '#ffc629'; c.beginPath(); c.moveTo(x + 1, H - h - 27); c.lineTo(x + 28, H - h - 18); c.lineTo(x + 1, H - h - 9); c.fill(); };
    bake('tenda', W, H, c => { tent(c, 105, 176, 176, '#e8263a', '#fff1d0'); haze(c, W, H, HAZE); });
    bake('tenda2', W, H, c => { tent(c, 100, 140, 142, '#17a3a0', '#fff1d0'); haze(c, W, H, HAZE); });
    bake('pipoca', W, H, c => { for (const x of [72, 138]) { dot(c, x, H - 14, 14, '#5a3a78'); dot(c, x, H - 14, 6, '#ffc629'); } c.fillStyle = '#e8263a'; c.fillRect(52, H - 72, 106, 50); c.fillStyle = '#bfe6ff'; c.fillRect(58, H - 128, 94, 56); for (let i = 0; i < 22; i++) dot(c, 64 + (i * 37 % 84), H - 78 - (i * 13 % 28), 6, i % 3 ? '#fff6d8' : '#ffe08a'); c.fillStyle = '#ffc629'; c.fillRect(50, H - 140, 110, 13); for (let i = 0; i < 5; i++) { c.fillStyle = i & 1 ? '#fff1d0' : '#e8263a'; c.beginPath(); c.moveTo(105, H - 178); c.lineTo(48 + i * 23, H - 140); c.lineTo(71 + i * 23, H - 140); c.fill(); } c.font = '800 21px Grandstander, sans-serif'; c.textAlign = 'center'; c.fillStyle = '#fff1d0'; c.fillText('PIPOCA', 105, H - 40); haze(c, W, H, HAZE); });
    bake('torre', W, H, c => { for (const s of [-1, 1]) line(c, 105 + s * 20, H, 105 + s * 14, H - 290, 6, '#c9b8dc'); for (let i = 0; i < 9; i++) { line(c, 86, H - i * 32, 122, H - i * 32 - 30, 3, '#a892c4'); line(c, 124, H - i * 32, 88, H - i * 32 - 30, 3, '#a892c4'); } c.fillStyle = '#ff5f8f'; c.fillRect(66, H - 200, 78, 26); for (let i = 0; i < 4; i++) { dot(c, 76 + i * 19, H - 206, 7, '#fff1d0'); dot(c, 76 + i * 19, H - 172, 4, '#ffc629'); } starPath(c, 105, H - 300, 24, 0.46); c.fillStyle = '#ffc629'; c.fill(); haze(c, W, H, HAZE); });
    // serra
    bake('araucaria', W, H, c => { line(c, 105, H, 105, H - 236, 12, '#7a5648'); for (const [y, w] of [[236, 34], [212, 62], [184, 82], [152, 92]]) for (const s of [-1, 1]) { c.beginPath(); c.moveTo(105, H - y + 16); c.quadraticCurveTo(105 + s * w * 0.6, H - y + 24, 105 + s * w, H - y - 12); c.lineWidth = 5; c.strokeStyle = '#7a5648'; c.stroke(); oval(c, 105 + s * w * 0.92, H - y - 14, 27, 13, s * -0.2, s < 0 ? '#3f8f66' : '#2f7655'); oval(c, 105 + s * w * 0.5, H - y + 6, 20, 9, 0, s < 0 ? '#3f8f66' : '#2f7655'); } oval(c, 105, H - 244, 32, 13, 0, '#4da377'); haze(c, W, H, HAZE); });
    bake('pinheiro', W, H, c => { for (const [x, k] of [[70, 0.8], [140, 1]]) { line(c, x, H, x, H - 40, 12, '#7a5648'); for (let i = 0; i < 4; i++) { const w = (62 - i * 13) * k, y = H - 26 - i * 42 * k; c.beginPath(); c.moveTo(x - w, y); c.lineTo(x, y - 70 * k); c.lineTo(x + w, y); c.quadraticCurveTo(x, y + 13, x - w, y); c.fillStyle = '#3f8f66'; c.fill(); c.beginPath(); c.moveTo(x, y - 70 * k); c.lineTo(x + w, y); c.quadraticCurveTo(x + w * 0.4, y + 7, x + w * 0.1, y + 5); c.fillStyle = '#2f7655'; c.fill(); } } haze(c, W, H, HAZE); });
    bake('celeiro', W, H, c => { c.fillStyle = '#d9524a'; c.beginPath(); c.moveTo(34, H); c.lineTo(34, H - 92); c.lineTo(62, H - 138); c.lineTo(105, H - 160); c.lineTo(148, H - 138); c.lineTo(176, H - 92); c.lineTo(176, H); c.fill(); c.fillStyle = '#b03c3c'; c.beginPath(); c.moveTo(148, H - 138); c.lineTo(176, H - 92); c.lineTo(176, H); c.lineTo(142, H); c.fill(); c.lineWidth = 8; c.strokeStyle = '#fff3dc'; c.beginPath(); c.moveTo(28, H - 90); c.lineTo(60, H - 141); c.lineTo(105, H - 164); c.lineTo(150, H - 141); c.lineTo(182, H - 90); c.stroke(); c.strokeRect(76, H - 66, 58, 70); line(c, 76, H - 66, 134, H, 6, '#fff3dc'); line(c, 134, H - 66, 76, H, 6, '#fff3dc'); dot(c, 105, H - 112, 13, '#fff3dc'); dot(c, 105, H - 112, 8, '#5a3a78'); haze(c, W, H, HAZE); });
    bake('vaca', W, H, c => { c.save(); c.translate(0, 0); for (const x of [66, 84, 122, 140]) line(c, x, H - 34, x, H - 3, 9, '#fff6ea'); oval(c, 104, H - 52, 52, 27, 0, '#fff6ea'); for (const [x, y, a, b] of [[90, 60, 17, 11], [128, 48, 13, 12], [70, 44, 8, 7]]) oval(c, x, H - y, a, b, 0.3, '#5a4a6e'); oval(c, 48, H - 74, 19, 15, 0.35, '#fff6ea'); oval(c, 37, H - 66, 10, 8, 0.3, '#ffb3c0'); dot(c, 47, H - 80, 3, INK); line(c, 60, H - 87, 66, H - 96, 4, '#d9a45c'); oval(c, 64, H - 80, 8, 4, 0.5, '#5a4a6e'); line(c, 154, H - 62, 166, H - 34, 3.4, '#5a4a6e'); c.restore(); for (let i = 0; i < 4; i++) { line(c, 10 + i * 62, H, 10 + i * 62, H - 32, 6, '#b98a62'); } line(c, 0, H - 24, 210, H - 24, 4, '#b98a62'); haze(c, W, H, HAZE); });
    // chegada do circo, ao lado da mega-rampa
    bake('lona', 480, 460, c => {
      const w = 440, h = 400, x = 240, b = 460;
      const shape = () => { c.beginPath(); c.moveTo(x - w * 0.43, b); c.lineTo(x - w * 0.43, b - h * 0.42); c.lineTo(x - w * 0.5, b - h * 0.42); c.quadraticCurveTo(x - w * 0.16, b - h * 0.56, x - w * 0.09, b - h * 0.9); c.quadraticCurveTo(x, b - h * 0.8, x + w * 0.09, b - h * 0.9); c.quadraticCurveTo(x + w * 0.16, b - h * 0.56, x + w * 0.5, b - h * 0.42); c.lineTo(x + w * 0.43, b - h * 0.42); c.lineTo(x + w * 0.43, b); c.closePath(); };
      shape(); c.fillStyle = '#fff1d0'; c.fill(); c.save(); c.clip(); c.fillStyle = '#e8263a';
      for (let i = -4; i <= 4; i += 2) { const q = i / 9; c.beginPath(); c.moveTo(x + (q - 0.055) * w * 0.22, b - h); c.quadraticCurveTo(x + (q - 0.055) * w * 0.4, b - h * 0.6, x + (q - 0.055) * w, b - h * 0.42); c.lineTo(x + (q - 0.055) * w, b); c.lineTo(x + (q + 0.055) * w, b); c.lineTo(x + (q + 0.055) * w, b - h * 0.42); c.quadraticCurveTo(x + (q + 0.055) * w * 0.4, b - h * 0.6, x + (q + 0.055) * w * 0.22, b - h); c.fill(); }
      c.fillStyle = 'rgba(43,16,54,.17)'; c.fillRect(x + w * 0.2, 0, w, 480); c.fillStyle = '#5a1f4a'; c.beginPath(); c.moveTo(x, b - h * 0.36); c.quadraticCurveTo(x - 20, b - 60, x - 56, b); c.lineTo(x + 56, b); c.quadraticCurveTo(x + 20, b - 60, x, b - h * 0.36); c.fill(); c.restore();
      const n = 18; for (let i = 0; i < n; i++) { const X = x - w * 0.5 + (i + 0.5) * w / n; c.beginPath(); c.arc(X, b - h * 0.42, w / n / 2, 0, Math.PI); c.fillStyle = i & 1 ? '#17a3a0' : '#ffc629'; c.fill(); }
      for (const s of [-1, 1]) { const X = x + s * w * 0.09, Y = b - h * 0.9; line(c, X, Y, X, Y - 44, 5, '#7a6a90'); c.fillStyle = s < 0 ? '#ffc629' : '#17c3b2'; c.beginPath(); c.moveTo(X + 1, Y - 45); c.lineTo(X + 40, Y - 32); c.lineTo(X + 1, Y - 18); c.fill(); }
      haze(c, 480, 460, 'rgba(176,224,250,.14)');
    }, 0.8);
  }

  /* Faixas distantes: blocos largos, repetidos lado a lado. */
  function buildStrips() {
    const skyline = (name, seed, W, H, cols, lit) => bake(name, W, H, c => {
      const r = rng(seed); let x = -20;
      while (x < W) {
        const w = r.range(44, 88), h = r.range(H * 0.35, H * 0.92), col = cols[r.int(0, cols.length - 1)];
        c.fillStyle = col[0]; c.fillRect(x, H - h, w, h); c.fillStyle = col[1]; c.fillRect(x + w * 0.72, H - h, w * 0.28 + 0.5, h);
        if (r() < 0.4) { c.fillStyle = col[0]; c.fillRect(x + w * 0.3, H - h - 16, w * 0.3, 17); } if (r() < 0.35) line(c, x + w * 0.5, H - h, x + w * 0.5, H - h - 34, 2.4, col[1]);
        c.fillStyle = lit; for (let j = 0; j < h / 21 - 1; j++) for (let i = 0; i < 3; i++) if (r() < 0.62) c.fillRect(x + 7 + i * (w - 12) / 3, H - h + 10 + j * 21, w / 6, 9);
        x += w + (r() < 0.25 ? r.range(4, 26) : -2);
      }
    }, 0.6);
    skyline('longe0', 11, 720, 230, [['#9db7e6', '#8ba6da'], ['#a9c1ec', '#95afe0']], 'rgba(226,240,255,.55)');
    skyline('longe1', 29, 720, 230, [['#9db7e6', '#8ba6da'], ['#a4bbe8', '#90abdd']], 'rgba(226,240,255,.55)');
    const mid = [['#f2b8a4', '#dd9c8d'], ['#f6d69c', '#e2bd82'], ['#a8dccf', '#8cc5ba'], ['#b9c8f2', '#9fb0e0'], ['#e6b9dc', '#cf9fc7']];
    skyline('meio0', 41, 760, 250, mid, 'rgba(94,120,184,.5)'); skyline('meio1', 57, 760, 250, mid, 'rgba(94,120,184,.5)');
    bake('meioOrla', 760, 250, c => { const r = rng(5); for (let i = 0; i < 7; i++) { const x = r.range(20, 740), h = r.range(90, 160); limb(c, x, 250, x + 4, 250 - h * 0.5, x + 14, 250 - h, 6, '#a58a7f', 0); for (const a of [-2.8, -2.1, -1.4, -0.7, 0, 3.3]) { c.beginPath(); c.moveTo(x + 14, 250 - h); c.quadraticCurveTo(x + 14 + Math.cos(a) * 26, 250 - h + Math.sin(a) * 32 - 5, x + 14 + Math.cos(a) * 42, 250 - h + Math.sin(a) * 24 + 15); c.lineWidth = 7; c.strokeStyle = '#7cbfa3'; c.stroke(); } } c.beginPath(); c.moveTo(0, 250); for (let x = 0; x <= 760; x += 40) c.lineTo(x, 226 + Math.sin(x * 0.0165) * 9); c.lineTo(760, 250); c.fillStyle = '#f5dcae'; c.fill(); }, 0.6);
    bake('meioParque', 760, 300, c => { const x = 210, y = 128; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; line(c, x, y, x + Math.cos(a) * 104, y + Math.sin(a) * 104, 3, '#d9b6e0'); dot(c, x + Math.cos(a) * 110, y + Math.sin(a) * 110, 12, ['#f2a0b8', '#f6d69c', '#a8dccf'][i % 3]); } c.beginPath(); c.arc(x, y, 100, 0, TAU); c.lineWidth = 7; c.strokeStyle = '#e6b9dc'; c.stroke(); line(c, x, y, x - 56, 300, 9, '#c9a4d6'); line(c, x, y, x + 56, 300, 9, '#c9a4d6'); dot(c, x, y, 14, '#f6d69c');
      c.beginPath(); c.moveTo(380, 300); c.bezierCurveTo(430, 300, 440, 90, 500, 90); c.bezierCurveTo(560, 90, 560, 250, 610, 250); c.bezierCurveTo(650, 250, 650, 150, 690, 150); c.bezierCurveTo(730, 150, 730, 300, 760, 300); c.lineWidth = 9; c.strokeStyle = '#f2a0a8'; c.stroke(); for (let i = 0; i < 16; i++) line(c, 420 + i * 21, 300, 420 + i * 21, 300 - [60, 130, 180, 206, 205, 190, 150, 90, 60, 52, 80, 130, 150, 146, 110, 40][i], 3, '#d9b6cf'); }, 0.6);
    const hills = (name, seed, a, b) => bake(name, 760, 250, c => { const r = rng(seed); c.beginPath(); c.moveTo(0, 250); for (let x = 0; x <= 760; x += 20) c.lineTo(x, 150 - Math.sin(x / 760 * TAU + seed) * 34 - Math.sin(x / 760 * TAU * 2 + seed * 2) * 20); c.lineTo(760, 250); c.fillStyle = a; c.fill(); for (let i = 0; i < 16; i++) { const x = r.range(10, 750), y = 160 - Math.sin(x / 760 * TAU + seed) * 34 - Math.sin(x / 760 * TAU * 2 + seed * 2) * 20, k = r.range(0.6, 1.2); c.beginPath(); c.moveTo(x - 15 * k, y + 8); c.lineTo(x, y - 40 * k); c.lineTo(x + 15 * k, y + 8); c.fillStyle = b; c.fill(); } }, 0.6);
    hills('meioSerra0', 1, '#a9d8a4', '#7fbf93'); hills('meioSerra1', 2.4, '#b4dda6', '#7fbf93');
  }

  const DUST = 512, dust = [];
  function buildSky() {
    const tint = { dia: ['#ffffff', '#cfe6fa'], tarde: ['#ffdcbc', '#f3938c'], roxo: ['#cfaef5', '#8159c4'] };
    const forms = [[[52, 74, 32], [94, 52, 42], [146, 60, 38], [190, 78, 27], [122, 80, 34]], [[44, 78, 25], [82, 62, 33], [128, 48, 40], [172, 66, 32], [208, 80, 23]], [[60, 70, 36], [112, 62, 40], [160, 74, 32]]];
    for (const k in tint) forms.forEach((f, i) => bake('nuvem_' + k + i, 250, 120, c => {
      const draw = (dy, g, col) => { c.fillStyle = col; for (const [x, y, r] of f) { c.beginPath(); c.arc(x, y + dy, r - g, 0, TAU); c.fill(); } };
      c.save(); c.beginPath(); c.rect(0, 0, 250, 102); c.clip(); draw(0, 0, tint[k][1]); draw(-9, 2, tint[k][0]); c.restore();
    }, 0.7));
    // estrelinhas: 8 grupos (cor e brilho) de pontos que se repetem a cada DUST px
    const r = rng(77), tone = ['255,255,255', '207,224,255', '255,227,194', '255,208,236'];
    for (let i = 0; i < 8; i++) { const g = { col: `rgba(${tone[i % 4]},${i < 4 ? 0.85 : 0.45})`, x: [], y: [], s: [] }; for (let k = 0; k < 24; k++) { g.x.push(r() * DUST); g.y.push(r() * DUST); g.s.push(i < 4 && k < 7 ? 2.6 : 1.5); } dust.push(g); }
    bake('nebulosa', 512, 512, c => { const r = rng(9); c.globalCompositeOperation = 'lighter'; const cols = ['90,40,190', '220,50,140', '30,110,210', '255,120,80', '40,190,190']; for (let i = 0; i < 26; i++) { const a = i * 0.5, d = 40 + i * 6.6, x = 256 + Math.cos(a) * d * 0.95 + r.range(-34, 34), y = 256 + Math.sin(a * 1.3) * d * 0.7 + r.range(-34, 34), R = r.range(60, 130), g = c.createRadialGradient(x, y, 0, x, y, R); const k = cols[i % 5]; g.addColorStop(0, `rgba(${k},${r.range(0.16, 0.30)})`); g.addColorStop(1, `rgba(${k},0)`); c.fillStyle = g; c.fillRect(x - R, y - R, R * 2, R * 2); } }, 0.35);
  }
  /* Achados enterrados sob a pista. */
  function buildSoil() {
    const col = 'rgba(255,240,214,.34)', dk = 'rgba(43,16,54,.26)';
    bake('solo0', 90, 44, c => { line(c, 18, 22, 72, 22, 9, col); for (const [x, y] of [[14, 15], [14, 29], [76, 15], [76, 29]]) dot(c, x, y, 8, col); });
    bake('solo1', 90, 60, c => { rrect(c, 14, 20, 62, 34, 5); c.fillStyle = col; c.fill(); c.beginPath(); c.moveTo(14, 26); c.quadraticCurveTo(14, 6, 45, 6); c.quadraticCurveTo(76, 6, 76, 26); c.closePath(); c.fill(); c.fillStyle = dk; c.fillRect(14, 24, 62, 5); c.fillRect(39, 20, 12, 14); });
    bake('solo2', 110, 56, c => { c.beginPath(); c.moveTo(14, 10); c.lineTo(40, 10); c.quadraticCurveTo(44, 26, 66, 24); c.quadraticCurveTo(100, 24, 98, 46); c.lineTo(14, 46); c.closePath(); c.fillStyle = col; c.fill(); c.fillStyle = dk; c.fillRect(14, 41, 84, 6); dot(c, 84, 34, 7, dk); });
    bake('solo3', 80, 80, c => { dot(c, 40, 40, 27, col); dot(c, 31, 34, 5, dk); dot(c, 49, 34, 5, dk); dot(c, 40, 43, 7, dk); c.beginPath(); c.arc(40, 42, 15, 0.4, Math.PI - 0.4); c.lineWidth = 4; c.lineCap = 'round'; c.strokeStyle = dk; c.stroke(); });
    bake('solo4', 90, 60, c => { for (const [x, y, r] of [[24, 32, 13], [52, 20, 9], [62, 42, 11], [38, 50, 6]]) dot(c, x, y, r, dk); });
  }

  const NEAR = [
    ['casa0', 'casa1', 'casa2', 'casa3', 'casa4', 'casa5', 'arvore'],
    ['palmeira', 'quiosque', 'guardasol', 'palmeiras', 'guarita', 'guardasol', 'palmeira'],
    ['tenda', 'pipoca', 'tenda2', 'torre', 'tenda', 'arvore', 'tenda2'],
    ['araucaria', 'pinheiro', 'celeiro', 'araucaria', 'vaca', 'pinheiro', 'arvore']
  ];
  const SOIL = [['#7d4a86', '#45235f', '#2b1036'], ['#e7b777', '#b57a4d', '#6b3f35'], ['#a24a7c', '#5c2a62', '#2b1036'], ['#8a5a3c', '#5b3a30', '#33201f']];
  const VERGE = ['#b48ad0', '#ffe2a8', '#ff9ac4', '#7cc46a'];

  class Scenery {
    prepare() {
      buildHouses(); buildOther(); buildStrips(); buildSky(); buildSoil();
      this.ready = true;
    }

    /* v é a visão da câmera: x, y, z (zoom), w, h (tela), z0 (zoom normal) */
    sky(c, v, t) {
      const alt = -v.y, span = v.h / v.z * 1.25, g = c.createLinearGradient(0, 0, 0, v.h);
      for (let i = 0; i <= 4; i++) g.addColorStop(i / 4, css(skyAt(alt + span * (0.5 - i / 4))));
      c.fillStyle = g; c.fillRect(0, 0, v.w, v.h);
      this.sun(c, v, alt);
      const night = ease(7200, 11600, alt);
      if (night > 0.01) this.space(c, v, t, alt, night);
    }
    sun(c, v, alt) {
      const s = (alt - 3900) / 2700; if (Math.abs(s) > 1.25) return;
      const x = v.w * 0.7, y = v.h * (0.46 + s * 0.62), R = Math.min(v.w, v.h) * 0.17;
      c.fillStyle = 'rgba(255,238,190,.16)'; c.beginPath(); c.arc(x, y, R * 1.9, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,238,190,.24)'; c.beginPath(); c.arc(x, y, R * 1.42, 0, TAU); c.fill();
      dot(c, x, y, R, '#fff0c4');
    }
    space(c, v, t, alt, night) {
      const S = Math.max(v.w, v.h) * 1.35, nx = -((v.x * 0.012) % (S * 0.1));
      c.globalAlpha = night * 0.95; c.drawImage(cache.nebulosa.cv, (v.w - S) / 2 + nx, (v.h - S) / 2 - (alt - 12000) * 0.012, S, S);
      dust.forEach((g, n) => {                          // metade dos grupos fica mais longe e anda mais devagar
        const p = n & 1 ? 0.07 : 0.025, X = v.x * p, Y = v.y * p; c.globalAlpha = night * (n & 1 ? 1 : 0.8); c.fillStyle = g.col;
        for (let k = 0; k < g.x.length; k++) for (let x = (((g.x[k] - X) % DUST) + DUST) % DUST; x < v.w; x += DUST) for (let y = (((g.y[k] - Y) % DUST) + DUST) % DUST; y < v.h; y += DUST) c.fillRect(x, y, g.s[k], g.s[k]);
      });
      for (let i = 0; i < 16; i++) {                    // algumas estrelas grandes que cintilam
        const hx = hash3(i, 7, 1) % 1000 / 1000, hy = hash3(i, 3, 2) % 1000 / 1000, X = ((hx * v.w * 1.2 - v.x * 0.05) % (v.w * 1.2) + v.w * 1.2) % (v.w * 1.2), Y = ((hy * v.h * 1.2 - v.y * 0.05) % (v.h * 1.2) + v.h * 1.2) % (v.h * 1.2);
        c.globalAlpha = night * (0.35 + 0.65 * Math.abs(Math.sin(t * (1 + hx) + i))); starPath(c, X, Y, 5 + hy * 4, 0.2, 0, 4); c.fillStyle = i % 3 ? '#fff' : '#ffe3a8'; c.fill();
      }
      c.globalAlpha = 1;
      this.earth(c, v, alt);
    }
    /* A Terra encolhendo lá embaixo. */
    earth(c, v, alt) {
      const f = ease(7600, 11800, alt), far = ease(12000, 23000, alt); if (f <= 0) return;
      const R = Math.max(v.w, v.h) * (1.9 - far * 0.85), y = v.h * (1.08 - 0.27 * f + far * 0.13) + R, x = v.w * 0.42 - v.x * 0.004 % (v.w * 0.2);
      const g = c.createRadialGradient(x, y, R * 0.96, x, y, R * 1.13); g.addColorStop(0, `rgba(120,205,255,${0.75 * f})`); g.addColorStop(0.35, `rgba(120,205,255,${0.55 * f})`); g.addColorStop(1, 'rgba(120,205,255,0)');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, R * 1.13, 0, TAU); c.fill();
      c.save(); c.globalAlpha = f; c.beginPath(); c.arc(x, y, R, 0, TAU); c.fillStyle = '#2f8be6'; c.fill(); c.clip();
      const roll = v.x * 0.00002;
      for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * 0.17 + ((roll % 0.17)), d = R - 46 - (i * 53 % 90), s = R * 0.05 + (i * 31 % 40); c.save(); c.translate(x + Math.cos(a) * d, y + Math.sin(a) * d); c.rotate(a + Math.PI / 2); oval(c, 0, 0, s * 1.5, s * 0.42, 0.1, i % 3 === 1 ? '#8fd07a' : '#5cbf73'); oval(c, s * 0.7, s * 0.3, s * 0.9, s * 0.35, -0.2, '#5cbf73'); oval(c, -s, -s * 0.3, s * 1.3, s * 0.13, 0, 'rgba(255,255,255,.75)'); c.restore(); }
      c.lineWidth = 9; c.strokeStyle = 'rgba(190,235,255,.8)'; c.beginPath(); c.arc(x, y, R - 3, 0, TAU); c.stroke(); c.restore();
    }

    /* Montanhas, mar e bairros distantes. */
    far(c, v, T, t) {
      const gx = clamp(v.x, C.WALL_X, C.RAMP_X), hill = -T.base(gx), above = -v.y - (v.x < C.RAMP_X ? hill : 0) + hill * 0.10;
      const zl = v.z0 * 0.62 + v.z * 0.42, base = v.h * 0.72;
      const at = p => base + (above - 300) * v.z * p, W = v.w;
      if (at(0.16) - 330 * zl > v.h) return;
      const haze0 = skyAt(-v.y - v.h * 0.2 / v.z);
      const seaF = ease(C0(1) - 2300, C0(1) + 200, v.x) * (1 - ease(C0(2) - 1500, C0(2) + 700, v.x)), green = ease(C0(3) - 1800, C0(3) + 600, v.x);
      // duas cadeias de morros arredondados, de pedra
      for (const [p, py, k, hh, seed, amt] of [[0.045, 0.16, 460, 250, 5, 0.30], [0.085, 0.22, 390, 175, 12, 0.46]]) {
        const y = at(py), s = zl, x0 = v.x * p; if (y - hh * s > v.h) continue;
        c.beginPath(); c.moveTo(-10, v.h + 10); c.lineTo(-10, y);
        const first = Math.floor((x0 - W / 2 / s) / k) - 1, last = Math.ceil((x0 + W / 2 / s) / k) + 1;
        for (let i = first; i <= last; i++) {
          const h = hash3(i, seed, 4), hg = (0.45 + (h % 100) / 180) * hh, w = k * (0.62 + (h >>> 8) % 100 / 260), X = W / 2 + (i * k - x0) * s, tall = (h >>> 16) % 4 === 0;
          c.lineTo(X - w * s * 0.6, y); c.bezierCurveTo(X - w * s * (tall ? 0.34 : 0.42), y - hg * s * (tall ? 1.25 : 0.75), X - w * s * 0.18, y - hg * s * (tall ? 1.42 : 1), X, y - hg * s * (tall ? 1.36 : 1)); c.bezierCurveTo(X + w * s * 0.22, y - hg * s * (tall ? 1.28 : 0.98), X + w * s * 0.32, y - hg * s * 0.5, X + w * s * 0.62, y);
        }
        c.lineTo(W + 10, y); c.lineTo(W + 10, v.h + 10); c.closePath(); c.fillStyle = css(mix(haze0, mix(hex('#5d86cc'), hex('#5aa88a'), green), amt)); c.fill();
      }
      if (seaF > 0.01) {                                  // baía com barquinhos
        const y = at(0.26) + (1 - seaF) * 90; c.fillStyle = '#4fb8dd'; c.fillRect(0, y, W, v.h - y); c.fillStyle = '#8fdcf0'; for (let i = 0; i < 14; i++) { const X = ((i * 137 - v.x * 0.1 + Math.sin(t + i) * 10) % (W + 100) + W + 100) % (W + 100) - 50; c.fillRect(X, y + 8 + (i * 29 % 60), 30, 2.4); }
        for (let i = 0; i < 3; i++) { const X = ((i * 330 - v.x * 0.12 + t * 5) % (W + 240) + W + 240) % (W + 240) - 120, Y = y + 9 + i * 11, k = zl * (0.8 + i * 0.25); c.save(); c.translate(X, Y + Math.sin(t * 1.3 + i) * 2); c.scale(k, k); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, -4); c.lineTo(0, -54); c.lineTo(28, -8); c.fill(); c.fillStyle = ['#ff7a5f', '#ffc629', '#ff5f8f'][i]; c.beginPath(); c.moveTo(-3, -4); c.lineTo(-3, -44); c.lineTo(-22, -8); c.fill(); c.fillStyle = '#5a3a78'; c.beginPath(); c.moveTo(-26, -3); c.lineTo(32, -3); c.lineTo(22, 9); c.lineTo(-17, 9); c.fill(); c.restore(); }
      }
      this.strips(c, v, 0.17, at(0.34), zl * 0.86, 720, 230, (i, z) => z === 1 ? null : z === 3 ? 'meioSerra' + (i & 1) : 'longe' + (i & 1), 0.8);
      this.strips(c, v, 0.36, at(0.52) + 20 * zl, zl, 760, 250, (i, z) => z === 1 ? 'meioOrla' : z === 2 ? (i & 1 ? 'meioParque' : 'meio0') : z === 3 ? 'meioSerra' + (i & 1) : 'meio' + (i & 1), 1);
      // terra entre a paisagem distante e a pista, vista de cima quando se sobe
      const y = at(0.52) + 18 * zl; if (y < v.h) { const g = c.createLinearGradient(0, y, 0, y + 260); const near = mix(hex(['#c9b3dc', '#f5dcae', '#e2b4d2', '#a5d59b'][CCR.zoneAt(v.x)]), haze0, 0.25); g.addColorStop(0, css(near)); g.addColorStop(1, css(mix(near, hex('#ffffff'), 0.25))); c.fillStyle = g; c.fillRect(0, y, W, v.h - y + 2); }
    }
    strips(c, v, p, y, s, w, h, name, alpha) {
      if (y - h * s > v.h || y < 0) return;
      const x0 = v.x * p, first = Math.floor((x0 - v.w / 2 / s) / w), last = Math.floor((x0 + v.w / 2 / s) / w);
      c.globalAlpha = alpha;
      for (let i = first; i <= last; i++) { const n = name(i, CCR.zoneAt((i + 0.5) * w / p)); if (!n) continue; const b = cache[n]; c.drawImage(b.cv, v.w / 2 + (i * w - x0) * s, y - b.h * s, b.w * s + 1, b.h * s); }
      c.globalAlpha = 1;
    }

    clouds(c, v, t, front) {
      const p = front ? 1.22 : 0.5, W = 540, H = 320, x0 = v.x * p + t * (front ? 0 : 9), y0 = v.y * p, hw = v.w / 2 / v.z, hh = v.h / 2 / v.z;
      if (-v.y > 13000 || (front && -v.y < 1300)) return;
      for (let j = Math.floor((y0 - hh) / H) - 1; j <= Math.floor((y0 + hh) / H) + 1; j++) for (let i = Math.floor((x0 - hw) / W) - 1; i <= Math.floor((x0 + hw) / W) + 1; i++) {
        const h = hash3(i, j, front ? 91 : 17), alt = -(j + 0.5) * H / p; if (alt < 520 || alt > 10400) continue;
        // três andares densos de nuvem: é neles que o drone "fura" o céu
        const deck = Math.max(0, 1 - Math.abs(alt - 2300) / 520, 1 - Math.abs(alt - 5400) / 620, 1 - Math.abs(alt - 8900) / 620);
        if ((h % 1000) / 1000 > (front ? 0.05 : 0.30) + deck * (front ? 0.5 : 0.75)) continue;
        const k = (front ? 1.5 : 1.0) + deck * 0.9 + (h >>> 10) % 100 / 180, name = 'nuvem_' + (alt < 2600 ? 'dia' : alt < 6000 ? 'tarde' : 'roxo') + (h >>> 5) % 3;
        const X = (i + 0.5) * W + ((h >>> 12) % 300 - 150) - x0, Y = (j + 0.5) * H + ((h >>> 18) % 160 - 80) - y0;
        c.globalAlpha = front ? 0.62 : 0.9; c.save(); c.translate(v.w / 2 + X * v.z, v.h / 2 + Y * v.z); c.scale(v.z, v.z); stamp(c, name, 0.5, 0.6, k); c.restore();
      }
      c.globalAlpha = 1;
    }

    /* ---------- daqui em diante, em coordenadas de mundo ---------- */
    /* Casas, árvores e postes à beira da pista. */
    near(c, v, T, t) {
      const L = v.left - 160, R = v.right + 160, S = 152, lean = v.tilt || 0;
      if (v.bottom < -1700 && v.x > -300) return;
      if (R > -640 && L < 260) { c.save(); c.translate(-452, 6); stamp(c, 'lona', 0.5, 1, 1.12); c.restore(); }
      for (let i = Math.floor(L / S); i <= Math.floor(R / S); i++) {
        const x = (i + 0.5) * S; if (x > -760 && x < 520) continue;
        const z = CCR.zoneAt(x), h = hash3(i, 31, z), set = NEAR[z];
        if (z === 1 && h % 5 === 0 || T.gapAt(x, 90)) continue;
        const name = set[(i * 3 + (h >>> 7) % 2 + 7000) % set.length], y = Math.max(T.base(x - 44), T.base(x + 44)) + 12;
        c.save(); c.translate(x + ((h >>> 4) % 30 - 15), y); if (lean) { c.rotate(-lean); c.translate(0, 95 * Math.sin(lean)); }      // no morro, as casas continuam em pé
        if (h & 4) c.scale(name === 'casa2' || name === 'quiosque' || name === 'pipoca' ? 1 : -1, 1); stamp(c, name, 0.5, 1, 0.92 + (h % 30) / 100); c.restore();
      }
      this.bunting(c, v, T, t, L, R, lean);
    }
    /* Postes com varais de bandeirinhas e lâmpadas. */
    bunting(c, v, T, t, L, R, lean) {
      const S = 600, H = 246;
      const lx = -H * Math.sin(lean || 0), ly = H * (1 - Math.cos(lean || 0));      // no morro, o topo do poste fica em cima da base na tela
      for (let i = Math.floor(L / S) - 1; i <= Math.floor(R / S) + 1; i++) {
        const x = i * S + 90, z = CCR.zoneAt(x); if ((x > -900 && x < 640) || z === 3) continue;
        const y = T.base(x), x1 = x + S, y1 = T.base(x1), last = (x1 > -900 && x1 < 640) || CCR.zoneAt(x1) === 3;
        if (!last) {
          c.save(); c.translate(lx, ly);
          const my = (y + y1) / 2 - H + 74 + Math.sin(t * 1.4 + i) * 5; c.beginPath(); c.moveTo(x, y - H); c.quadraticCurveTo((x + x1) / 2, my, x1, y1 - H); c.lineWidth = 2.6; c.strokeStyle = 'rgba(70,40,100,.75)'; c.stroke();
          for (let k = 1; k < 13; k++) {
            const q = k / 13, u = 1 - q, X = u * u * x + 2 * u * q * (x + x1) / 2 + q * q * x1, Y = u * u * (y - H) + 2 * u * q * my + q * q * (y1 - H), f = Math.sin(t * 5 + k * 1.3 + i) * 3;
            c.fillStyle = CCR.PARTY[(k + i + 70) % 6]; c.beginPath(); c.moveTo(X - 13, Y); c.lineTo(X + 13, Y); c.lineTo(X + f, Y + 27); c.closePath(); c.fill();
          }
          c.restore();
        }
        if (T.gapAt(x, 12)) continue;                       // poste não fica no ar
        c.save(); c.translate(x, y); c.rotate(-(lean || 0)); c.translate(-x, -y);
        line(c, x, y + 4, x, y - H - 6, 9, '#5a3a78'); line(c, x - 1.6, y, x - 1.6, y - H, 2.6, '#8a6bb0'); limb(c, x, y - H, x + 6, y - H - 26, x + 34, y - H - 22, 6, '#5a3a78', 0); dot(c, x + 38, y - H - 15, 10, '#fff0b8'); oval(c, x + 38, y - H - 23, 14, 5.5, 0, '#5a3a78');
        c.restore();
      }
    }

    /* Terreno: corte de terra com achados enterrados, asfalto e meio-fio de circo. */
    ground(c, v, T, t) {
      if (v.bottom < Math.min(T.base(v.left), T.base(v.right), -140) - 10 && v.x > 0) return;
      const step = Math.max(8, 13 / v.z), L = v.left - 30, R = v.right + 30, y0 = x => x > C.RAMP_X && x <= 0 ? 0 : T.base(x);
      const Z = CCR.ZONES, bottom = v.bottom + 40;
      for (let i = 0; i < Z.length; i++) {
        // a divisa entre dois solos desce ondulada e inclinada, como camadas de terra; o solo seguinte cobre o anterior
        const from = Z[i].from, seam = i && from > L - 900, a = seam ? from : Math.max(L, i ? from : L), b = i < Z.length - 1 ? Math.min(R, Z[i + 1].from + 900) : R; if (a >= b) continue;
        c.beginPath(); if (seam) { const k = y0(from); for (let y = Math.max(bottom, k); y > k; y -= 12) c.lineTo(from + (y - k) * 0.34 + Math.sin((y - k) / 38) * Math.min(20, (y - k) * 0.3), y); } else c.moveTo(a, bottom);
        for (let x = a; x < b; x += step) c.lineTo(x, y0(x)); c.lineTo(b, y0(b)); c.lineTo(b, bottom); c.closePath();
        const m = y0(clamp(v.x, a, b)), g = c.createLinearGradient(0, m - 120, 0, m + 420); g.addColorStop(0, SOIL[i][0]); g.addColorStop(0.45, SOIL[i][1]); g.addColorStop(1, SOIL[i][2]); c.fillStyle = g; c.fill();
      }
      for (let i = Math.floor(L / 270); i <= Math.floor(R / 270); i++) { const h = hash3(i, 88, 2), x = i * 270 + h % 160, y = y0(x) + 96 + (h >>> 8) % 150; c.save(); c.translate(x, y); c.rotate((h >>> 4) % 100 / 60 - 0.8); stamp(c, 'solo' + (h >>> 12) % 5, 0.5, 0.5); c.restore(); }
      // asfalto, faixa e meio-fio
      const path = dy => { c.beginPath(); let pen = false; for (let x = L; x <= R + step; x += step) { if (x > C.RAMP_X - 2 && x < 0) { pen = false; continue; } if (pen) c.lineTo(x, y0(x) + dy); else { c.moveTo(x < 0 || x - step > 0 ? x : 0, y0(Math.max(x, x < 0 ? x : 0)) + dy); pen = true; } } };
      c.lineJoin = 'round'; c.lineCap = 'butt';
      path(19); c.lineWidth = 42; c.strokeStyle = INK; c.stroke(); path(19); c.lineWidth = 35; c.strokeStyle = '#5b4680'; c.stroke();
      path(26); c.lineWidth = 4; c.strokeStyle = '#8a74b4'; c.setLineDash([34, 30]); c.lineDashOffset = L; c.stroke(); c.setLineDash([]);
      path(3.4); c.lineWidth = 11; c.strokeStyle = INK; c.stroke();
      for (let k = Math.floor(L / 88); k <= Math.floor(R / 88); k++) for (const [off, col] of [[0, '#ff3b4e'], [44, '#fff1d0']]) {
        const a = k * 88 + off, b = a + 44; if (b > C.RAMP_X && a < 0) continue;
        c.beginPath(); c.moveTo(a, y0(a) + 3.4); c.lineTo(a + 22, y0(a + 22) + 3.4); c.lineTo(b, y0(b) + 3.4); c.lineWidth = 6.4; c.strokeStyle = col; c.stroke();
      }
      // beirada: capim, areia ou confete conforme o cenário
      for (let k = Math.floor(L / 74); k <= Math.floor(R / 74); k++) { const h = hash3(k, 5, 9), x = k * 74 + h % 60; if (x > C.RAMP_X - 30 && x < 20) continue; const y = y0(x) + 52 + h % 9; oval(c, x, y, 12 + h % 12, 4, 0, VERGE[CCR.zoneAt(x)]); }
      if (R > C.RAMP_X - 40 && L < 80) this.megaRamp(c, T, t);
    }
    megaRamp(c, T, t) {
      const X0 = C.RAMP_X, H = C.RAMP_H, y = x => T.base(x);
      const side = () => { c.beginPath(); c.moveTo(X0, 2); for (let x = X0; x < 0; x += 20) c.lineTo(x, y(x)); c.lineTo(0, -H); c.lineTo(0, 4); c.closePath(); };
      side(); c.fillStyle = '#fff1d0'; c.fill(); c.save(); c.clip();
      c.fillStyle = '#e8263a'; for (let x = X0 + 20; x < 0; x += 84) c.fillRect(x, -H - 10, 42, H + 20);
      c.fillStyle = 'rgba(43,16,54,.20)'; c.beginPath(); c.moveTo(X0, 10); for (let x = X0; x < 0; x += 20) c.lineTo(x, y(x) + 46); c.lineTo(0, -H + 46); c.lineTo(0, -H - 20); c.lineTo(X0, -H - 20); c.closePath(); c.fill();
      c.restore(); side(); outline(c, 6);
      // estrela e placa na lateral
      starPath(c, -86, -84, 46, 0.48, 0.1); c.fillStyle = '#ffc629'; c.fill(); outline(c, 5);
      // deck com setas correndo e lâmpadas piscando
      const deck = dy => { c.beginPath(); for (let x = X0 - 14; x < 0; x += 18) c.lineTo(x, y(Math.max(x, X0)) + dy); c.lineTo(3, -H + dy); };
      c.lineCap = 'round'; deck(8); c.lineWidth = 23; c.strokeStyle = INK; c.stroke(); deck(8); c.lineWidth = 16; c.strokeStyle = '#ffc629'; c.stroke();
      for (let i = 0; i < 9; i++) { const q = (i / 9 + t * 0.55) % 1, x = X0 + 30 + q * (-X0 - 50), a = Math.atan(T.baseSlope(x)); c.save(); c.translate(x, y(x) + 8); c.rotate(a); c.beginPath(); c.moveTo(-8, -6); c.lineTo(2, 0); c.lineTo(-8, 6); c.lineWidth = 5; c.lineJoin = 'round'; c.strokeStyle = '#e8263a'; c.stroke(); c.restore(); }
      for (let i = 0; i < 11; i++) { const x = X0 + 60 + i * 54, on = (Math.floor(t * 6) + i) % 3 === 0; dot(c, x, y(x) + 28, 8, INK); dot(c, x, y(x) + 28, 5.4, on ? '#fffbe0' : '#ffb02b'); }
      // placa na ponta
      line(c, -6, -H - 4, -6, -H - 118, 9, INK); line(c, -6, -H - 6, -6, -H - 116, 4, '#c9b8dc');
      c.save(); c.translate(-6, -H - 134); c.rotate(-0.10 + Math.sin(t * 2.2) * 0.03); c.beginPath(); c.moveTo(-62, -25); c.lineTo(40, -25); c.lineTo(68, 0); c.lineTo(40, 25); c.lineTo(-62, 25); c.closePath(); c.fillStyle = '#17a3a0'; c.fill(); outline(c, 5); c.font = '30px Chango, "Arial Black", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff1d0'; c.fillText('VOA!', -4, 2); c.restore();
    }

    /* Placas de distância a cada 100 m e a bandeira do recorde. */
    marks(c, v, T, best, t, rival) {
      if (v.bottom < -900) return;
      for (let k = Math.max(1, Math.floor(v.left / 1000)); k <= Math.floor((v.right + 60) / 1000); k++) {
        if (T.gapAt(k * 1000, 40)) continue;
        const x = k * 1000, y = T.base(x), big = k % 5 === 0; c.save(); c.translate(x, y);
        line(c, 0, 0, 0, big ? -92 : -62, 9, INK); line(c, 0, 0, 0, big ? -90 : -60, 4, '#c9b8dc');
        const s = String(k * 100), w = s.length * (big ? 19 : 14) + 26, h = big ? 38 : 29; rrect(c, -w / 2, (big ? -122 : -86), w, h, 8); c.fillStyle = big ? '#ffc629' : '#fff1d0'; c.fill(); outline(c, 4);
        c.font = `${big ? 25 : 18}px Chango, "Arial Black", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = INK; c.fillText(s, 0, (big ? -102 : -71)); c.restore();
      }
      const flag = (at, word, col) => {
        const x = at * 10, y = T.base(x); if (!(at > 0) || x < v.left - 80 || x > v.right + 200) return;
        c.save(); c.translate(x, y); line(c, 0, 0, 0, -190, 11, INK); line(c, 0, 0, 0, -188, 5, '#ffc629'); dot(c, 0, -194, 9, INK); dot(c, 0, -194, 6, '#ffc629');
        c.beginPath(); c.moveTo(3, -184); for (let i = 0; i <= 8; i++) c.lineTo(3 + i * 17, -184 + Math.sin(t * 6 - i * 0.8) * i * 0.9); for (let i = 8; i >= 0; i--) c.lineTo(3 + i * 17, -140 + Math.sin(t * 6 - i * 0.8) * i * 0.9); c.closePath(); c.fillStyle = col; c.fill(); outline(c, 4.4);
        c.font = '21px Chango, "Arial Black", sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = '#fff1d0'; c.fillText(word, 16, -161 + Math.sin(t * 6 - 3) * 3); c.restore();
      };
      flag(best, 'Recorde', '#e8263a'); flag(rival || 0, 'Desafio', '#7a3df0');
    }
  }
  const C0 = i => CCR.ZONES[i].from;
  Scenery.skyAt = skyAt;

  CCR.Scenery = Scenery;
  CCR.color = { hex, mix, css };
  void lerp;
})(typeof globalThis !== 'undefined' ? globalThis : window);
