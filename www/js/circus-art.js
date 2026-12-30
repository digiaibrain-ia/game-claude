/* circus-art.js — desenho dos brinquedos de circo e das constelações.
   As partes pesadas são figurinhas prontas (props.bake); aqui só se junta o que se mexe. */
(function (root) {
  'use strict';
  const CCR = root.CCR;
  const { TAU, clamp } = CCR.math;
  const { INK, dot, oval, outline, line, rrect, starPath } = CCR.sprites;
  const { props, circus } = CCR, K = CCR.CIRCUS;
  const { bake, stamp } = props;
  const RED = '#ff2338', YELLOW = '#ffc629', CREAM = '#fff1d0', TEAL = '#17c3b2', PINK = '#ff4f9a', PURPLE = '#7a3df0';

  /* Balão listrado de circo, com o nó embaixo no ponto (x, y + 1,2 r). */
  function balloon(c, x, y, r, a, b) {
    const body = () => { c.beginPath(); c.moveTo(x, y + r * 1.16); c.bezierCurveTo(x - r * 1.36, y + r * 0.35, x - r * 1.05, y - r, x, y - r); c.bezierCurveTo(x + r * 1.05, y - r, x + r * 1.36, y + r * 0.35, x, y + r * 1.16); c.closePath(); };
    body(); c.fillStyle = a; c.fill(); c.save(); c.clip(); c.fillStyle = b;
    for (const k of [-1, 1]) { c.beginPath(); c.moveTo(x, y - r); c.bezierCurveTo(x + k * r * 0.95, y - r * 0.4, x + k * r * 0.8, y + r * 0.6, x, y + r * 1.16); c.bezierCurveTo(x + k * r * 0.34, y + r * 0.5, x + k * r * 0.4, y - r * 0.4, x, y - r); c.fill(); }
    c.fillStyle = 'rgba(43,16,54,.16)'; c.beginPath(); c.arc(x - r * 0.32, y - r * 0.2, r * 1.35, 0, TAU); c.rect(x + r * 3, y - r * 3, -r * 6, r * 6); c.fill('evenodd'); c.restore();
    body(); outline(c, 4); oval(c, x - r * 0.42, y - r * 0.42, r * 0.16, r * 0.28, 0.5, 'rgba(255,255,255,.75)');
    c.beginPath(); c.moveTo(x, y + r * 1.12); c.lineTo(x - 6, y + r * 1.12 + 9); c.lineTo(x + 6, y + r * 1.12 + 9); c.closePath(); c.fillStyle = a; c.fill(); outline(c, 3);
  }

  function prepare() {
    bake('balloons', 210, 150, c => { balloon(c, 48, 62, 38, TEAL, CREAM); balloon(c, 162, 62, 38, YELLOW, '#fff'); balloon(c, 105, 58, 50, RED, CREAM); });
    // cano deitado, apontando para a direita; o eixo fica em (44, 45)
    for (const [name, main, dark, light, band] of [['barrelTube', PURPLE, '#5b27c4', '#9d6bff', YELLOW], ['barrelGold', YELLOW, '#e08a00', '#fff1a8', RED]]) bake(name, 176, 90, c => {
      const tube = () => { c.beginPath(); c.moveTo(34, 11); c.quadraticCurveTo(6, 14, 6, 45); c.quadraticCurveTo(6, 76, 34, 79); c.lineTo(148, 72); c.lineTo(148, 18); c.closePath(); };
      tube(); c.fillStyle = main; c.fill(); c.save(); c.clip(); c.fillStyle = dark; c.fillRect(0, 54, 180, 40); c.fillStyle = light; c.fillRect(0, 17, 180, 8);
      for (const x of [52, 100]) { c.fillStyle = band; c.fillRect(x, 0, 15, 90); c.fillStyle = 'rgba(43,16,54,.2)'; c.fillRect(x, 54, 15, 40); } c.restore(); tube(); outline(c, 4);
      starPath(c, 84, 44, 13, 0.5); c.fillStyle = CREAM; c.fill(); outline(c, 3);
      rrect(c, 142, 8, 24, 74, 9); c.fillStyle = RED; c.fill(); c.fillStyle = 'rgba(43,16,54,.2)'; c.fillRect(143, 54, 22, 26); rrect(c, 142, 8, 24, 74, 9); outline(c, 4);
    });
    bake('wheel', 72, 72, c => { dot(c, 36, 36, 32, INK); dot(c, 36, 36, 28, YELLOW); dot(c, 36, 36, 20, INK); dot(c, 36, 36, 17, '#ffe9a8'); for (let i = 0; i < 4; i++) { const a = i * TAU / 8; line(c, 36 - Math.cos(a) * 18, 36 - Math.sin(a) * 18, 36 + Math.cos(a) * 18, 36 + Math.sin(a) * 18, 5, INK); } dot(c, 36, 36, 8, INK); dot(c, 36, 36, 5, RED); });
    // satélite: corpo dourado, dois painéis solares e uma antena
    bake('sat', 190, 110, c => {
      for (const x of [4, 126]) { rrect(c, x, 36, 60, 40, 5); c.fillStyle = '#2f6bd8'; c.fill(); outline(c, 4); for (let k = 1; k < 4; k++) line(c, x + k * 15, 38, x + k * 15, 74, 2, '#9fd0ff'); line(c, x + 2, 56, x + 58, 56, 2, '#9fd0ff'); }
      line(c, 62, 56, 128, 56, 8, INK); line(c, 95, 38, 95, 14, 4, INK); dot(c, 95, 12, 8, INK); dot(c, 95, 12, 5, RED);
      rrect(c, 72, 34, 46, 46, 12); c.fillStyle = YELLOW; c.fill(); outline(c, 4); dot(c, 95, 57, 12, INK); dot(c, 95, 57, 8, TEAL); dot(c, 92, 54, 3, '#fff');
    });
    // lixo espacial: pneu, lata, parafuso e bota de palhaço
    bake('junk0', 90, 90, c => { dot(c, 45, 45, 34, INK); dot(c, 45, 45, 29, '#4a3a5c'); dot(c, 45, 45, 16, INK); dot(c, 45, 45, 12, '#cbb8dd'); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; dot(c, 45 + Math.cos(a) * 23, 45 + Math.sin(a) * 23, 3, '#8a6fa8'); } });
    bake('junk1', 90, 90, c => { rrect(c, 25, 16, 40, 58, 9); c.fillStyle = '#c7d0e0'; c.fill(); outline(c, 4); c.fillStyle = RED; c.fillRect(27, 30, 36, 28); line(c, 33, 44, 57, 44, 6, CREAM); line(c, 30, 22, 60, 22, 3, INK); });
    bake('junk2', 90, 90, c => { rrect(c, 37, 34, 16, 42, 5); c.fillStyle = '#c7d0e0'; c.fill(); outline(c, 4); for (let y = 44; y < 72; y += 8) line(c, 39, y, 51, y + 5, 2.5, INK); rrect(c, 22, 16, 46, 22, 7); c.fillStyle = '#e4e9f2'; c.fill(); outline(c, 4); line(c, 33, 27, 57, 27, 5, INK); });
    bake('junk3', 90, 90, c => { c.beginPath(); c.moveTo(26, 14); c.lineTo(48, 14); c.lineTo(48, 42); c.quadraticCurveTo(84, 44, 80, 68); c.quadraticCurveTo(78, 76, 68, 76); c.lineTo(26, 76); c.closePath(); c.fillStyle = RED; c.fill(); outline(c, 4); dot(c, 66, 56, 7, YELLOW); line(c, 28, 68, 74, 68, 6, CREAM); line(c, 28, 22, 46, 22, 5, YELLOW); });
    // meteoro: cauda de fogo atrás de uma pedra
    bake('meteor', 190, 100, c => {
      c.beginPath(); c.moveTo(140, 20); c.quadraticCurveTo(70, 24, 6, 50); c.quadraticCurveTo(70, 76, 140, 80); c.closePath(); c.fillStyle = '#ff6a2b'; c.fill();
      c.beginPath(); c.moveTo(140, 32); c.quadraticCurveTo(90, 36, 46, 50); c.quadraticCurveTo(90, 64, 140, 68); c.closePath(); c.fillStyle = '#ffe680'; c.fill();
      dot(c, 145, 50, 36, INK); dot(c, 145, 50, 32, '#8a5a6e'); for (const [x, y, r] of [[136, 40, 8], [158, 56, 10], [140, 66, 5]]) dot(c, x, y, r, '#5e3b4e'); dot(c, 156, 32, 4, '#e2b8c8');
    });
    bake('comet', 220, 110, c => {
      for (const [col, h, x0] of [['#7a3df0', 40, 6], ['#3fa8ff', 29, 36], ['#d6fff8', 17, 74]]) { c.beginPath(); c.moveTo(170, 55 - h); c.quadraticCurveTo(90, 55 - h * 0.8, x0, 55); c.quadraticCurveTo(90, 55 + h * 0.8, 170, 55 + h); c.closePath(); c.fillStyle = col; c.fill(); }
      dot(c, 170, 55, 42, INK); dot(c, 170, 55, 37.5, '#7de9ff'); oval(c, 160, 44, 15, 10, -0.5, '#e6fdff'); dot(c, 184, 70, 7, '#46b9e8'); dot(c, 158, 74, 4.6, '#46b9e8'); dot(c, 178, 48, 5, INK); dot(c, 192, 52, 5, INK); c.beginPath(); c.arc(184, 60, 8, 0.1, 2.6); c.lineWidth = 3.4; c.lineCap = 'round'; c.strokeStyle = INK; c.stroke();
    });
    bake('party', 150, 150, c => {
      starPath(c, 75, 78, 62, 0.56); outline(c, 9); c.fillStyle = '#ffc629'; c.fill(); c.save(); c.clip(); ['#ff4f9a', '#3fe0cf', '#ffc629', '#ff2338', '#7a3df0'].forEach((k, i) => { c.fillStyle = k; c.fillRect(0, 16 + i * 25, 150, 13); }); c.restore();
      dot(c, 75, 80, 22, INK); dot(c, 75, 80, 17.6, '#fff1d0'); c.fillStyle = INK; c.font = '26px Chango, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', 75, 82);
    });
    bake('tent', 220, 176, c => {
      const roof = () => { c.beginPath(); c.moveTo(110, 20); c.quadraticCurveTo(76, 62, 10, 84); c.lineTo(210, 84); c.quadraticCurveTo(144, 62, 110, 20); c.closePath(); };
      const wall = () => { c.beginPath(); c.moveTo(24, 84); c.lineTo(16, 168); c.lineTo(204, 168); c.lineTo(196, 84); c.closePath(); };
      wall(); c.fillStyle = CREAM; c.fill(); c.save(); c.clip(); c.fillStyle = TEAL; for (let i = 0; i < 4; i++) c.fillRect(22 + i * 50, 80, 25, 92); c.fillStyle = 'rgba(43,16,54,.15)'; c.fillRect(140, 80, 80, 92); c.restore(); wall(); outline(c, 4);
      c.beginPath(); c.moveTo(110, 92); c.quadraticCurveTo(82, 122, 80, 168); c.lineTo(140, 168); c.quadraticCurveTo(138, 122, 110, 92); c.closePath(); c.fillStyle = '#3b1450'; c.fill(); outline(c, 3.6);
      roof(); c.fillStyle = RED; c.fill(); c.save(); c.clip(); c.fillStyle = CREAM; for (const k of [-2, 0, 2]) { c.beginPath(); c.moveTo(110, 18); c.quadraticCurveTo(110 + (k - 0.5) * 18, 56, 110 + (k - 0.5) * 42, 88); c.lineTo(110 + (k + 0.5) * 42, 88); c.quadraticCurveTo(110 + (k + 0.5) * 18, 56, 110, 18); c.fill(); } c.restore(); roof(); outline(c, 4);
      for (let i = 0; i < 8; i++) { c.beginPath(); c.arc(22.5 + i * 25, 84, 12.5, 0, Math.PI); c.closePath(); c.fillStyle = i & 1 ? YELLOW : PINK; c.fill(); outline(c, 3); }
      line(c, 110, 22, 110, 3, 5, INK);
    });
    bake('ringBody', 200, 200, c => {
      c.beginPath(); c.arc(100, 100, 78, 0, TAU); c.lineWidth = 21; c.strokeStyle = INK; c.stroke(); c.lineWidth = 14; c.strokeStyle = YELLOW; c.stroke();
      for (let i = 0; i < 12; i++) { c.beginPath(); c.arc(100, 100, 78, i / 12 * TAU, (i + 0.5) / 12 * TAU); c.lineWidth = 14; c.strokeStyle = RED; c.stroke(); }
    });
  }

  /* ---------- peças ---------- */
  const spent = it => (it.v ? 1 : clamp(1.4 - it.t * 0.5, 0.35, 1));

  function cannon(c, it, t, held) {
    const y = it.air ? 0 : -46, A = it.v ? K.cannon.angle : it.aim, lit = held ? clamp(held.t / K.cannon.fuse, 0, 1) : 0, fired = !it.v && !held, back = fired ? Math.exp(-it.t * 7) * Math.min(1, it.t * 30) : 0;
    if (it.gold) {                                              // brilho que gira: não dá para confundir
      c.save(); c.translate(0, y); c.rotate(t * 0.8); c.globalAlpha *= 0.55; c.fillStyle = '#ffe680';
      for (let i = 0; i < 10; i++) { c.rotate(TAU / 10); c.beginPath(); c.moveTo(0, 0); c.lineTo(150, -17); c.lineTo(150, 17); c.closePath(); c.fill(); }
      c.restore();
    }
    if (held) c.translate(Math.sin(t * 83) * 3.5 * lit, Math.cos(t * 97) * 3 * lit);
    if (it.air) {
      const sw = Math.sin(t * 1.6 + it.ph) * 4; for (const s of [-1, 1]) line(c, s * 26, 6, sw + s * 34, -128, 4.4, INK);
      c.save(); c.translate(sw, -176); stamp(c, 'balloons', 0.5, 0.5); c.restore();
    }
    c.save(); c.translate(-Math.cos(A) * back * 26, y + Math.sin(A) * back * 26); c.rotate(-A); const fat = 1 + lit * 0.1 * Math.sin(t * 60) + back * 0.12; c.scale(1 / fat, fat);
    if (it.v) { const q = (t * 1.1 + it.ph) % 1; c.globalAlpha = 1 - q; c.beginPath(); for (const s of [0, 20]) { c.moveTo(140 + s + q * 26, -13); c.lineTo(153 + s + q * 26, 0); c.lineTo(140 + s + q * 26, 13); } c.lineWidth = 9; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = INK; c.stroke(); c.lineWidth = 5; c.strokeStyle = CREAM; c.stroke(); c.globalAlpha = 1; }
    stamp(c, it.gold ? 'barrelGold' : 'barrelTube', 44 / 176, 0.5);
    // pavio: encurta até o disparo
    if (it.v || held) { const L = 26 * (1 - lit), fx = -34 - L * 0.7, fy = -22 - L * 0.5; c.beginPath(); c.moveTo(-26, -20); c.quadraticCurveTo(-34, -34, fx, fy); c.lineWidth = 5; c.lineCap = 'round'; c.strokeStyle = INK; c.stroke(); if (held) { starPath(c, fx, fy, 15 + 5 * Math.sin(t * 70), 0.42, t * 9, 7); c.fillStyle = '#fff6c9'; c.fill(); c.lineWidth = 4; c.strokeStyle = '#ff7a1f'; c.stroke(); } }
    c.restore();
    c.save(); c.translate(0, it.air ? 4 : -34); c.rotate(-back * 0.5); stamp(c, 'wheel', 0.5, 0.5, it.air ? 0.8 : 1); c.restore();
  }

  /* Arco da mira: trilho claro, faixa dourada e ponteiro na boca do cano. zone em radianos. */
  function aim(c, it, held, zone, t) {
    c.save(); c.translate(it.x, it.y); aimArc(c, it, held, zone, t); c.restore();
  }
  function aimArc(c, it, held, zone, t) {
    const y = it.air ? 0 : -46, R = 186, lo = K.cannon.lo * Math.PI / 180, hi = K.cannon.hi * Math.PI / 180, on = held.a >= zone[0] && held.a <= zone[1], q = clamp(held.t / 0.15, 0, 1);
    const arc = (a, b, w, col) => { c.beginPath(); c.arc(0, y, R, -b, -a); c.lineWidth = w; c.strokeStyle = col; c.stroke(); };
    c.save(); c.globalAlpha *= q; c.lineCap = 'round'; arc(lo, hi, 30, INK); arc(lo, hi, 21, CREAM); c.lineCap = 'butt';
    arc(zone[0], zone[1], 21, on ? '#ffe45c' : YELLOW); for (const a of zone) line(c, Math.cos(a) * (R - 13), y - Math.sin(a) * (R - 13), Math.cos(a) * (R + 13), y - Math.sin(a) * (R + 13), 4, INK);
    if (on) { c.globalAlpha *= 0.5 + 0.3 * Math.sin(t * 40); arc(zone[0], zone[1], 42, '#fff3b0'); c.globalAlpha = q; }
    const m = (zone[0] + zone[1]) / 2; c.save(); c.translate(Math.cos(m) * R, y - Math.sin(m) * R); starPath(c, 0, 0, 15 + (on ? 6 : 0), 0.45, 0, 5); c.fillStyle = '#fff'; c.fill(); outline(c, 4); c.restore();
    c.translate(0, y); c.rotate(-held.a); c.beginPath(); c.moveTo(R + 13, 0); c.lineTo(R + 42, -17); c.lineTo(R + 42, 17); c.closePath(); c.fillStyle = on ? '#fff' : RED; c.fill(); outline(c, 5); c.restore();
  }

  function trapeze(c, it, t) {
    const p = circus.pivot(it), R = K.trapeze.rope, x = p.x - it.x, y = p.y - it.y, bx = x + Math.sin(it.a) * R, by = y + Math.cos(it.a) * R, s = Math.sin(t * 1.4 + it.ph) * 3;
    for (const k of [-1, 1]) line(c, x + k * 30, y - 2, bx + k * Math.cos(it.a) * 30, by - k * Math.sin(it.a) * 30, 4.6, INK);
    for (const k of [-1, 1]) line(c, x + k * 30, y - 2, bx + k * Math.cos(it.a) * 30, by - k * Math.sin(it.a) * 30, 2, '#ffe9a8');
    c.save(); c.translate(x + s, y - 66); c.scale(1.12, 1.12); stamp(c, 'balloons', 0.5, 0.5); c.restore();
    rrect(c, x - 42, y - 9, 84, 14, 7); c.fillStyle = PURPLE; c.fill(); outline(c, 3.6);
    c.save(); c.translate(bx, by); c.rotate(-it.a); if (it.v) { c.globalAlpha = 0.5 + 0.3 * Math.sin(t * 6); c.beginPath(); c.arc(0, 0, 50, 0, TAU); c.lineWidth = 3; c.setLineDash([9, 9]); c.lineDashOffset = -t * 26; c.strokeStyle = '#fff6c9'; c.stroke(); c.setLineDash([]); c.globalAlpha = 1; }
    line(c, -44, 0, 44, 0, 14, INK); line(c, -43, 0, 43, 0, 8, YELLOW); line(c, -12, 0, 12, 0, 8, RED); dot(c, -44, 0, 7, INK); dot(c, 44, 0, 7, INK); c.restore();
  }

  /* Aro visto quase de lado, de frente para o voo. front: metade da frente, por cima do piloto. */
  function ring(c, it, t) {
    c.rotate(it.a); c.scale(0.46, 1); stamp(c, 'ringBody', 0.5, 0.5);
    const n = 14; for (const pass of [['#ff7a1f', 25], [YELLOW, 15]]) {
      c.fillStyle = pass[0]; c.beginPath();
      for (let i = 0; i < n; i++) { const a = i / n * TAU + 0.1, h = pass[1] * (0.75 + 0.45 * Math.sin(t * 17 + i * 2.4 + it.ph)) * (it.v ? 1 : 0.6), ca = Math.cos(a), sa = Math.sin(a), w = 0.12; c.moveTo(Math.cos(a - w) * 84, Math.sin(a - w) * 84); c.lineTo(ca * (88 + h * 1.5), sa * (88 + h * 1.5)); c.lineTo(Math.cos(a + w) * 84, Math.sin(a + w) * 84); }
      c.fill();
    }
  }

  function tent(c, it, t) {
    c.rotate(it.a); const q = it.va ? Math.exp(-it.t * 5) * Math.sin(it.t * 26) * 0.34 : 0; c.scale(1 + q * 0.4, 1 - q); stamp(c, 'tent', 0.5, 168 / 176);
    const wave = Math.sin(t * 7 + it.ph) * 5; c.beginPath(); c.moveTo(0, -166); c.quadraticCurveTo(18, -172 + wave, 36, -158 + wave * 0.6); c.lineTo(0, -148); c.closePath(); c.fillStyle = YELLOW; c.fill(); outline(c, 3);
    const up = (t * 1.3 + it.ph) % 1; c.globalAlpha = 1 - up; c.translate(0, -188 - up * 34); c.beginPath(); for (const k of [0, 17]) { c.moveTo(-17, 8 + k); c.lineTo(0, -8 + k); c.lineTo(17, 8 + k); } c.lineCap = c.lineJoin = 'round'; c.lineWidth = 9; c.strokeStyle = INK; c.stroke(); c.lineWidth = 5; c.strokeStyle = CREAM; c.stroke();
  }

  /* Fundo da Galáxia: véu roxo, um redemoinho e estrelas que piscam, presos à tela. */
  function galaxy(c, v, t) {
    c.save(); c.fillStyle = 'rgba(58,8,96,.72)'; c.fillRect(0, 0, v.w, v.h);
    c.translate(v.w * 0.62, v.h * 0.36); c.rotate(t * 0.12); c.lineCap = 'round';
    ['rgba(255,79,154,.28)', 'rgba(23,195,178,.26)', 'rgba(255,198,41,.22)'].forEach((col, k) => {
      c.rotate(TAU / 3); c.beginPath();
      for (let i = 0; i <= 40; i++) { const a = i * 0.17, d = 8 + i * Math.max(v.w, v.h) / 70; if (i) c.lineTo(Math.cos(a) * d, Math.sin(a) * d * 0.62); else c.moveTo(d, 0); }
      c.strokeStyle = col; c.lineWidth = 46 - k * 8; c.stroke();
    });
    c.restore(); c.save(); c.fillStyle = '#fff';
    for (let i = 0; i < 46; i++) { c.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * 2 + i)); c.fillRect((i * 97.3) % v.w, (i * 53.7) % v.h, 2.4, 2.4); }
    c.restore();
  }

  /* Satélite, sucata e meteoro; o meteoro aponta para onde está indo. */
  function traffic(c, it, t) {
    if (it.k === 'gem') {
      const q = 1 + 0.1 * Math.sin(t * 5 + it.ph); c.scale(q, q); c.lineJoin = 'round';
      c.beginPath(); c.moveTo(0, 30); c.lineTo(-30, -4); c.lineTo(-17, -24); c.lineTo(17, -24); c.lineTo(30, -4); c.closePath(); c.fillStyle = TEAL; c.fill(); outline(c, 4.5);
      line(c, -28, -4, 28, -4, 2.5, CREAM); line(c, -13, -22, 0, 26, 2.5, CREAM); line(c, 13, -22, 0, 26, 2.5, CREAM); dot(c, -10, -15, 3.5, '#fff');
      return;
    }
    if (it.k === 'comet') { c.rotate(it.free ? Math.atan2(it.vy, it.vx) : Math.atan2(-420, 760 * it.w)); stamp(c, 'comet', 168 / 220, 0.5); for (let i = 0; i < 4; i++) { const p = (t * 1.4 + i / 4) % 1; starPath(c, -30 - p * 130, Math.sin(i * 2.4 + t * 3) * 22, 7 * (1 - p), 0.35, t * 3, 4); c.fillStyle = '#ffffff'; c.fill(); } return; }
    if (it.k === 'party') {                // estrela-surpresa: cheia de tiras coloridas, balançando
      c.rotate(Math.sin(t * 3 + it.ph) * 0.22); const q = 1 + 0.06 * Math.sin(t * 6); c.scale(q, q); stamp(c, 'party', 0.5, 0.5);
      for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * TAU / 5, x = Math.cos(a) * 50, y = Math.sin(a) * 50, w = Math.sin(t * 9 + i) * 7; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x * 1.2 + w, y * 1.2 + 10, x * 1.24 - w, y * 1.24 + 24); c.lineCap = 'round'; c.lineWidth = 7; c.strokeStyle = INK; c.stroke(); c.lineWidth = 3.4; c.strokeStyle = ['#ff4f9a', '#ffc629', '#3fe0cf', '#ff2338', '#b48bff'][i]; c.stroke(); }
      return;
    }
    if (it.k === 'hole') {                 // buraco de gravidade: espirais de circo sumindo num olho escuro
      const R = CCR.space.KINDS.hole.r; c.globalAlpha *= 0.3; for (let i = 0; i < 3; i++) { const p = 1 - (t * 0.55 + i / 3) % 1; c.beginPath(); c.arc(0, 0, R + p * (CCR.space.HOLE.pull - R), 0, TAU); c.lineWidth = 3 + 3 * p; c.strokeStyle = '#b48bff'; c.stroke(); } c.globalAlpha /= 0.3;
      c.rotate(it.a * 2.2); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(Math.cos(a - 0.5) * R * 0.7, Math.sin(a - 0.5) * R * 0.7, Math.cos(a) * R, Math.sin(a) * R); c.arc(0, 0, R, a, a + TAU / 10); c.quadraticCurveTo(Math.cos(a + TAU / 10 - 0.5) * R * 0.7, Math.sin(a + TAU / 10 - 0.5) * R * 0.7, 0, 0); c.fillStyle = i & 1 ? '#ff4f9a' : '#7a3df0'; c.fill(); }
      c.beginPath(); c.arc(0, 0, R, 0, TAU); outline(c, 5); dot(c, 0, 0, R * 0.42, INK); c.beginPath(); c.arc(0, 0, R * 0.5, 0.4, 2.2); c.lineWidth = 5; c.strokeStyle = '#ffc629'; c.stroke(); return;
    }
    if (it.k === 'meteor') { c.rotate(it.free ? Math.atan2(it.vy, it.vx) : Math.atan2(300, 520 * it.w)); stamp(c, 'meteor', 145 / 190, 0.5); return; }
    c.rotate(it.a);
    if (it.k === 'sat') { stamp(c, 'sat', 0.5, 57 / 110); if (Math.sin(t * 6 + it.ph) > 0.4) dot(c, 0, -45, 4, '#fff'); }
    else stamp(c, 'junk' + it.tint, 0.5, 0.5);
  }

  /* held: dados do piloto que está dentro (só do canhão ou trapézio em uso). */
  /* Cabine da roda-gigante, com o centro dela no ponto (0, 0). */
  function cabin(c, col, front) {
    if (!front) { line(c, 0, -26, -24, -4, 4, INK); line(c, 0, -26, 24, -4, 4, INK); c.beginPath(); c.arc(0, -16, 30, Math.PI, 0); c.closePath(); c.fillStyle = col; c.fill(); outline(c, 3); }
    rrect(c, -28, 4, 56, 30, 10); c.fillStyle = col; c.fill(); outline(c, 3.4); line(c, -20, 13, 20, 13, 4, CREAM); dot(c, 0, -26, 5, INK);
  }
  const CABINS = [RED, YELLOW, TEAL, PURPLE];
  /* Roda-gigante, desenhada a partir do chão (0, 0). */
  function ferris(c, it, t, held) {
    const F = K.ferris, cy = -F.r - F.lift;
    if (held) { const th = held.th; c.translate(Math.cos(th) * F.r, cy + Math.sin(th) * F.r); cabin(c, CABINS[0], true); return; }
    for (const s of [-1, 1]) { line(c, 0, cy, s * 120, 2, 18, INK); line(c, 0, cy, s * 120, 0, 9, '#c9b8dc'); }
    for (let i = 0; i < 8; i++) { const a = it.a + i * TAU / 8; line(c, 0, cy, Math.cos(a) * F.r, cy + Math.sin(a) * F.r, 6, INK); line(c, 0, cy, Math.cos(a) * F.r, cy + Math.sin(a) * F.r, 2.4, '#fff1d0'); }
    c.beginPath(); c.arc(0, cy, F.r, 0, TAU); c.lineWidth = 14; c.strokeStyle = INK; c.stroke(); c.lineWidth = 8; c.strokeStyle = '#ff4f9a'; c.stroke();
    for (let i = 0; i < 24; i++) { const a = it.a + i * TAU / 24; dot(c, Math.cos(a) * F.r, cy + Math.sin(a) * F.r, 3.6, (i + Math.floor(t * 4)) % 2 ? YELLOW : CREAM); }
    dot(c, 0, cy, 24, INK); dot(c, 0, cy, 18, YELLOW); dot(c, 0, cy, 6, INK);
    for (let i = 0; i < 8; i++) { const a = it.a + i * TAU / 8; c.save(); c.translate(Math.cos(a) * F.r, cy + Math.sin(a) * F.r); if (i === 0) c.rotate(0); cabin(c, CABINS[i % 4], false); c.restore(); }
  }
  /* Globo da morte, apoiado no chão (0, 0). Com o piloto dentro, só a grade da frente vai por cima. */
  function globe(c, it, t, held) {
    const R = K.globe.r, cy = -R - 4;
    const bars = (w, col, alpha) => {
      c.globalAlpha = alpha; c.lineWidth = w; c.strokeStyle = col;
      for (const q of [0.28, 0.68]) { c.beginPath(); c.ellipse(0, cy, R * q, R, 0, 0, TAU); c.stroke(); }
      for (const q of [-0.5, 0, 0.5]) { const half = R * Math.sqrt(1 - q * q); c.beginPath(); c.ellipse(0, cy + q * R, half, half * 0.16, 0, 0, TAU); c.stroke(); }
      c.globalAlpha = 1;
    };
    if (!held) { c.beginPath(); c.arc(0, cy, R, 0, TAU); c.fillStyle = 'rgba(43,16,54,.28)'; c.fill(); bars(5, '#8a93ad', 0.75); }
    else bars(3.6, '#e6e9f5', 0.6);
    c.beginPath(); c.arc(0, cy, R, 0, TAU); c.lineWidth = 12; c.strokeStyle = INK; c.stroke(); c.lineWidth = 6; c.strokeStyle = '#c7d0e0'; c.stroke();
    if (!held) { rrect(c, -R * 0.62, -10, R * 1.24, 16, 7); c.fillStyle = RED; c.fill(); outline(c, 3.4); for (let i = -2; i <= 2; i++) dot(c, i * R * 0.24, -2, 4, (i + Math.floor(t * 5) + 4) % 2 ? YELLOW : CREAM); }
  }

  function draw(c, it, t, held) {
    c.save(); c.translate(it.x, it.y); if (CCR.space.KINDS[it.k]) { if (it.free) c.globalAlpha = clamp(it.life, 0, 1); traffic(c, it, t); c.restore(); return; }
    if (it.k === 'ferris') { ferris(c, it, t, held); c.restore(); return; }
    if (it.k === 'globe') { globe(c, it, t, held); c.restore(); return; }
    if (!held) c.globalAlpha = spent(it);
    if (it.k === 'cannon') { if (!it.air) c.rotate(0); cannon(c, it, t, held); } else if (it.k === 'trapeze') trapeze(c, it, t); else if (it.k === 'ring') ring(c, it, t); else tent(c, it, t);
    c.restore();
  }

  /* ---------- constelações ---------- */
  /* Pontilhado fraco do desenho inteiro e linha neon entre as estrelas já pegas. Sem sombra
     borrada (cara no celular): o brilho é um traço largo e transparente por baixo do fino. */
  function constel(c, k, v) {
    if (k.x + k.w / 2 + 80 < v.left || k.x - k.w / 2 - 80 > v.right || k.y + k.h / 2 + 80 < v.top || k.y - k.h / 2 - 80 > v.bottom) return;
    const P = k.pts, fat = clamp(0.62 / v.z, 1, 1.8); c.save(); c.lineCap = c.lineJoin = 'round';
    if (!k.done) { c.beginPath(); for (const l of k.links) { c.moveTo(P[l[0]].x, P[l[0]].y); c.lineTo(P[l[1]].x, P[l[1]].y); } c.globalAlpha = 0.34; c.lineWidth = 2.6 * fat; c.setLineDash([3, 13]); c.strokeStyle = '#fff'; c.stroke(); c.setLineDash([]); }
    if (k.got) {
      c.beginPath();
      for (const l of k.links) { const a = P[l[0]], b = P[l[1]]; if (!a.lit || !b.lit) continue; const q = clamp(Math.min(a.t, b.t) * 6, 0, 1), f = a.t > b.t ? a : b, g = f === a ? b : a; c.moveTo(f.x, f.y); c.lineTo(f.x + (g.x - f.x) * q, f.y + (g.y - f.y) * q); }      // a linha cresce da mais antiga para a nova
      const beat = k.done ? 1 + Math.max(0, 1 - k.t) * 1.6 : 1; c.strokeStyle = k.col;
      c.globalAlpha = 0.22; c.lineWidth = 26 * fat * beat; c.stroke(); c.globalAlpha = 0.5; c.lineWidth = 12 * fat * beat; c.stroke(); c.globalAlpha = 1; c.lineWidth = 4.6 * fat * beat; c.strokeStyle = '#fff'; c.stroke();
      c.fillStyle = k.col; c.globalAlpha = 0.9; c.beginPath(); for (const p of P) if (p.lit) { const r = (7 + 9 * Math.max(0, 1 - p.t * 3)) * fat; c.moveTo(p.x + r, p.y); c.arc(p.x, p.y, r, 0, TAU); } c.fill();
    }
    if (k.done && k.t < 1.3) {                                 // onda de luz
      const R0 = Math.hypot(k.w, k.h) / 2; c.strokeStyle = k.col;
      for (const d of [0, 0.16, 0.32]) { const q = clamp((k.t - d) / 0.95, 0, 1); if (q <= 0 || q >= 1) continue; c.globalAlpha = (1 - q) * 0.8; c.lineWidth = 34 * (1 - q) + 3; c.beginPath(); c.arc(k.x, k.y, 40 + q * (R0 + 420), 0, TAU); c.stroke(); }
    }
    c.restore();
  }

  /* Folga ao redor de cada peça para decidir se ela aparece na tela (px). */
  const MARGIN = { ferris: 560, globe: 300, cannon: 280, trapeze: 380, ring: 150, tent: 260, sat: 120, junk: 60, meteor: 190, comet: 220, hole: 360, party: 110, gem: 60 };
  CCR.circusArt = { prepare, draw, galaxy, constel, balloon, aim, MARGIN };
})(typeof globalThis !== 'undefined' ? globalThis : window);
