/* props.js — objetos de cena: obstáculos, estrelas, recargas, Super Drone e planetas.
   O que não muda de forma é desenhado uma vez num canvas escondido (bake) e depois só
   carimbado, o que mantém o jogo leve com muitos objetos na tela. */
(function (root) {
  'use strict';
  const CCR = root.CCR;
  const { TAU, clamp, smooth } = CCR.math;
  const { INK, limb, dot, oval, ring, outline, line, rrect, starPath } = CCR.sprites;

  /* ---------- figurinhas pré-desenhadas ---------- */
  const cache = {};
  let scale = 2;                       // pixels de canvas por unidade de mundo
  function bake(name, w, h, draw, k) {
    const s = scale * (k || 1), cv = document.createElement('canvas');
    cv.width = Math.ceil(w * s); cv.height = Math.ceil(h * s);
    const c = cv.getContext('2d'); c.scale(s, s); draw(c, w, h);
    return cache[name] = { cv, w, h };
  }
  /* Carimba com o ponto (ax, ay) da figura — em fração da largura e altura — na origem. */
  function stamp(c, name, ax, ay, k) {
    const b = cache[name]; k = k || 1;
    c.drawImage(b.cv, -b.w * ax * k, -b.h * ay * k, b.w * k, b.h * k);
  }

  function starShape(c, x, y, r, gold) {
    starPath(c, x, y, r, 0.54); c.lineJoin = 'round';
    c.lineWidth = r * 0.52; c.strokeStyle = INK; c.stroke();
    c.lineWidth = r * 0.2; c.strokeStyle = gold ? '#ff9d00' : '#ffb000'; c.stroke();
    c.fillStyle = gold ? '#ffd21f' : '#ffd94a'; c.fill();
    c.save(); starPath(c, x, y, r, 0.54); c.clip(); c.fillStyle = gold ? '#ff9d00' : '#ffb31a';
    c.beginPath(); c.arc(x - r * 0.42, y - r * 0.5, r * 1.18, 0, TAU); c.rect(x + r * 2, y - r * 2, -r * 4, r * 4); c.fill('evenodd'); c.restore();
    oval(c, x - r * 0.24, y - r * 0.34, r * 0.2, r * 0.13, -0.6, '#fffbe0');
  }
  function glow(c, x, y, r, col) {
    const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)'));
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  }

  /* ---------- planetas ---------- */
  function sphere(c, R, base, dark, light, paint) {
    dot(c, 0, 0, R, base); c.save(); c.beginPath(); c.arc(0, 0, R, 0, TAU); c.clip();
    paint(R);
    c.fillStyle = dark; c.globalAlpha = 0.5; c.beginPath(); c.arc(-R * 0.3, -R * 0.32, R * 1.12, 0, TAU); c.rect(R * 2, -R * 2, -R * 4, R * 4); c.fill('evenodd');
    c.globalAlpha = 0.55; c.lineWidth = R * 0.075; c.strokeStyle = light; c.beginPath(); c.arc(0, 0, R * 0.9, Math.PI * 1.06, Math.PI * 1.55); c.lineCap = 'round'; c.stroke();
    c.globalAlpha = 1; c.restore();
    c.beginPath(); c.arc(0, 0, R, 0, TAU); outline(c, 6);
  }
  const PAINT = {
    lua: c => sphere(c, 100, '#dfe6f7', '#7f86b8', '#ffffff', R => {
      for (const [x, y, r] of [[-46, -52, 17], [58, -46, 13], [-66, 22, 12], [48, 56, 20], [-20, 74, 14], [78, 14, 8], [6, -80, 9]]) { dot(c, x, y, r, '#b9c2e2'); c.beginPath(); c.arc(x, y, r - 2, 0.3, 2.6); c.lineWidth = 3; c.strokeStyle = '#f7faff'; c.stroke(); }
    }),
    marte: c => sphere(c, 100, '#ff6b3d', '#a3213f', '#ffc2a1', R => {
      c.fillStyle = '#e24a2d'; c.beginPath(); c.moveTo(-110, -40); c.quadraticCurveTo(-40, -70, 10, -46); c.quadraticCurveTo(60, -22, 110, -56); c.lineTo(110, -26); c.quadraticCurveTo(50, 4, 0, -20); c.quadraticCurveTo(-50, -44, -110, -8); c.fill();
      c.beginPath(); c.moveTo(-110, 44); c.quadraticCurveTo(-30, 26, 30, 50); c.quadraticCurveTo(70, 66, 110, 40); c.lineTo(110, 64); c.quadraticCurveTo(60, 92, 10, 74); c.quadraticCurveTo(-40, 56, -110, 74); c.fill();
      oval(c, 0, -96, 44, 14, 0, '#fff0e2'); dot(c, 64, 4, 10, '#d23c2a'); dot(c, -70, 14, 8, '#d23c2a');
    }),
    saturno: c => sphere(c, 100, '#ffd36b', '#b8622a', '#fff6cf', R => {
      for (const [y, h, col] of [[-74, 18, '#ffb347'], [-34, 12, '#ffe7a3'], [22, 16, '#ffb347'], [56, 12, '#f39a3a'], [80, 16, '#ffe7a3']]) { c.fillStyle = col; c.beginPath(); c.moveTo(-110, y); c.quadraticCurveTo(0, y + 20, 110, y); c.lineTo(110, y + h); c.quadraticCurveTo(0, y + h + 20, -110, y + h); c.fill(); }
    }),
    jupiter: c => sphere(c, 100, '#ffb48a', '#8c2f6b', '#fff0dc', R => {
      for (const [y, h, col] of [[-88, 20, '#ff8a6b'], [-52, 13, '#fff0dc'], [-26, 20, '#e8604f'], [12, 10, '#fff0dc'], [44, 22, '#ff8a6b'], [78, 20, '#e8604f']]) {
        c.fillStyle = col; c.beginPath(); c.moveTo(-110, y); c.bezierCurveTo(-50, y - 10, -10, y + 16, 40, y + 4); c.quadraticCurveTo(80, y - 4, 110, y + 6); c.lineTo(110, y + h); c.bezierCurveTo(60, y + h + 8, 0, y + h - 10, -40, y + h + 4); c.quadraticCurveTo(-80, y + h + 8, -110, y + h); c.fill();
      }
    })
  };

  /* ---------- Super Drone ---------- */
  function droneBody(c) {
    // braços
    for (const s of [-1, 1]) { limb(c, s * 40, -6, s * 74, -26, s * 104, -34, 10, '#5b3a8c', 3); limb(c, s * 36, 10, s * 80, 18, s * 111, 8, 11, '#7a52b8', 3); }
    // toldo de circo
    c.beginPath(); c.moveTo(-52, -16); c.quadraticCurveTo(-34, -52, 0, -58); c.quadraticCurveTo(34, -52, 52, -16); c.closePath(); c.fillStyle = '#fff1d0'; c.fill(); c.save(); c.clip();
    c.fillStyle = '#e8263a'; for (const k of [-2, 0, 2]) { c.beginPath(); c.moveTo(0, -58); c.quadraticCurveTo((k - 0.5) * 12, -44, (k - 0.5) * 21, -14); c.lineTo((k + 0.5) * 21, -14); c.quadraticCurveTo((k + 0.5) * 12, -44, 0, -58); c.fill(); }
    c.fillStyle = 'rgba(43,16,54,.16)'; c.fillRect(24, -60, 40, 50); c.restore();
    c.beginPath(); c.moveTo(-52, -16); c.quadraticCurveTo(-34, -52, 0, -58); c.quadraticCurveTo(34, -52, 52, -16); outline(c, 4);
    dot(c, 0, -62, 7, INK); dot(c, 0, -62, 4.4, '#ffc629');
    // casco
    rrect(c, -62, -22, 124, 52, 25); c.fillStyle = '#4a2a80'; c.fill(); c.save(); c.clip(); c.fillStyle = '#341a60'; c.fillRect(-70, 10, 140, 30); c.fillStyle = '#6d47ae'; c.fillRect(-70, -24, 140, 9); c.restore();
    rrect(c, -62, -22, 124, 52, 25); outline(c, 4);
    // visor
    rrect(c, -44, -12, 88, 27, 13); c.fillStyle = '#150a28'; c.fill(); outline(c, 3);
    for (const s of [-1, 1]) { line(c, s * 18, 30, s * 14, 38, 5, INK); }
    for (let i = 0; i < 5; i++) { dot(c, -40 + i * 20, 22.5, 3.6, INK); dot(c, -40 + i * 20, 22.5, 2.2, i & 1 ? '#ffc629' : '#ff4f9a'); }
  }

  /* Prepara todas as figurinhas para a resolução da tela. */
  function prepare(s) {
    s = clamp(s, 1, 3);
    if (Math.abs(s - scale) < 0.12 && cache.star) return;
    scale = s;
    bake('star', 44, 44, c => starShape(c, 22, 22.5, 14.5, false), 1.3);
    bake('gold', 96, 96, c => { glow(c, 48, 48, 46, 'rgba(255,205,60,.55)'); starShape(c, 48, 48.5, 19, true); }, 1.2);
    bake('cone', 44, 54, c => {
      c.beginPath(); c.moveTo(18, 8); c.quadraticCurveTo(22, 3, 26, 8); c.lineTo(34, 44); c.lineTo(10, 44); c.closePath(); c.fillStyle = '#ff7a1f'; c.fill(); c.save(); c.clip();
      c.fillStyle = '#fff4e6'; c.fillRect(0, 17, 44, 7); c.fillRect(0, 31, 44, 7); c.fillStyle = 'rgba(160,30,20,.28)'; c.beginPath(); c.moveTo(24, 0); c.lineTo(44, 0); c.lineTo(44, 50); c.lineTo(28, 50); c.fill(); c.restore();
      c.beginPath(); c.moveTo(18, 8); c.quadraticCurveTo(22, 3, 26, 8); c.lineTo(34, 44); c.lineTo(10, 44); c.closePath(); outline(c, 3);
      rrect(c, 3, 42, 38, 9, 3.5); c.fillStyle = '#ff7a1f'; c.fill(); outline(c, 3);
    });
    bake('barricade', 84, 72, c => {
      line(c, 20, 30, 12, 68, 9, INK); line(c, 64, 30, 72, 68, 9, INK); line(c, 20, 30, 12, 68, 4, '#ffc629'); line(c, 64, 30, 72, 68, 4, '#ffc629');
      for (const y of [18, 40]) { rrect(c, 6, y, 72, 16, 4); c.fillStyle = '#fff4e6'; c.fill(); c.save(); c.clip(); c.fillStyle = '#e8263a'; for (let k = -1; k < 5; k++) { c.beginPath(); c.moveTo(k * 22, y + 16); c.lineTo(k * 22 + 12, y); c.lineTo(k * 22 + 23, y); c.lineTo(k * 22 + 11, y + 16); c.fill(); } c.restore(); rrect(c, 6, y, 72, 16, 4); outline(c, 3.2); }
      for (const x of [18, 66]) { dot(c, x, 12, 8, INK); dot(c, x, 12, 5.4, '#ffc629'); dot(c, x - 1.6, 10.4, 1.8, '#fff'); }
    });
    bake('barrel', 64, 78, c => {
      const body = () => { c.beginPath(); c.moveTo(13, 18); c.quadraticCurveTo(5, 45, 13, 72); c.quadraticCurveTo(32, 78, 51, 72); c.quadraticCurveTo(59, 45, 51, 18); c.quadraticCurveTo(32, 12, 13, 18); c.closePath(); };
      // listras de circo, acompanhando a barriga do barril
      body(); c.fillStyle = '#fff1d0'; c.fill(); c.save(); c.clip(); c.fillStyle = '#e8263a';
      for (const [x0, x1, m] of [[13, 21, -5], [28, 36, 0], [43, 51, 5]]) { c.beginPath(); c.moveTo(x0, 8); c.quadraticCurveTo(x0 + m * 1.7, 45, x0, 80); c.lineTo(x1, 80); c.quadraticCurveTo(x1 + m * 1.7, 45, x1, 8); c.fill(); }
      c.fillStyle = 'rgba(43,16,54,.18)'; c.beginPath(); c.moveTo(42, 0); c.quadraticCurveTo(50, 45, 42, 80); c.lineTo(70, 80); c.lineTo(70, 0); c.fill();
      c.fillStyle = '#ffc629'; c.fillRect(0, 26, 64, 5); c.fillRect(0, 60, 64, 5); c.restore(); body(); outline(c, 3.6);
      c.beginPath(); c.moveTo(32, 32); c.quadraticCurveTo(44, 43, 40, 51); c.quadraticCurveTo(37, 58, 31, 58); c.quadraticCurveTo(22, 57, 22, 48); c.quadraticCurveTo(24, 44, 27, 45); c.quadraticCurveTo(26, 38, 32, 32); c.closePath(); c.fillStyle = '#fff1d0'; c.fill(); outline(c, 2.4);
      limb(c, 32, 15, 33, 6, 42, 5, 2.6, '#fff1d0', 1.8); oval(c, 18, 38, 2.4, 8, 0.12, 'rgba(255,255,255,.5)');
    });
    ['#ff7a1f', '#ff2338', '#17c3b2', '#2f8fe8', '#7a3df0'].forEach((col, i) => bake('card' + i, 62, 74, c => {
      glow(c, 31, 37, 30, 'rgba(255,255,255,.65)'); c.translate(31, 37); c.rotate(-0.16); rrect(c, -17, -23, 34, 46, 6); c.fillStyle = '#fff1d0'; c.fill(); outline(c, 3.4); rrect(c, -12, -18, 24, 36, 3); c.fillStyle = col; c.fill(); starShape(c, 0, 1, 10, false);
    }));
    bake('cow', 104, 78, c => {
      for (const x of [30, 42, 66, 78]) { line(c, x, 52, x, 73, 10, INK); line(c, x, 52, x, 70, 4.6, '#fff4e6'); }
      c.beginPath(); c.moveTo(22, 34); c.quadraticCurveTo(6, 40, 10, 58); c.lineWidth = 4; c.lineCap = 'round'; c.strokeStyle = INK; c.stroke(); dot(c, 10, 59, 4.6, INK);
      oval(c, 52, 42, 34, 21, 0, INK); oval(c, 52, 42, 30.6, 17.8, 0, '#fff4e6'); oval(c, 40, 36, 10, 8, 0.4, '#4a2a55'); oval(c, 63, 49, 9, 7, -0.3, '#4a2a55');
      oval(c, 56, 60, 10, 6, 0, INK); oval(c, 56, 59, 7.4, 4, 0, '#ff9ec4');
      // cabeça baixa, pastando
      for (const s of [-1, 1]) { line(c, 84 + s * 9, 38, 84 + s * 15, 28, 6, INK); line(c, 84 + s * 9, 38, 84 + s * 14, 30, 2.6, '#ffd94a'); }
      oval(c, 84, 49, 16, 17, -0.25, INK); oval(c, 84, 49, 12.8, 13.8, -0.25, '#fff4e6'); oval(c, 88, 59, 12, 8.6, -0.2, INK); oval(c, 88, 59, 9, 6, -0.2, '#ff9ec4'); dot(c, 84, 58, 1.7, INK); dot(c, 92, 57, 1.7, INK); dot(c, 80, 44, 3, INK); dot(c, 81, 43, 1, '#fff'); dot(c, 91, 42, 3, INK); dot(c, 92, 41, 1, '#fff');
      for (const x of [8, 16, 96]) line(c, x, 73, x + 3, 66, 3, '#3fae4a');
    });
    bake('popcorn', 80, 104, c => {
      for (const x of [14, 66]) line(c, x, 40, x, 90, 6, INK);
      rrect(c, 8, 52, 64, 38, 5); c.fillStyle = '#e8263a'; c.fill(); c.save(); c.clip(); c.fillStyle = '#fff4e6'; for (let i = 0; i < 4; i++) c.fillRect(16 + i * 17, 50, 8, 44); c.restore(); rrect(c, 8, 52, 64, 38, 5); outline(c, 3.2);
      for (const [x, y, r] of [[24, 48, 8], [36, 43, 9], [50, 46, 9], [60, 50, 7], [42, 50, 8]]) { dot(c, x, y, r, INK); dot(c, x, y, r - 2.4, '#ffe9a0'); }
      c.beginPath(); c.moveTo(4, 30); c.lineTo(40, 6); c.lineTo(76, 30); c.closePath(); c.fillStyle = '#ffc629'; c.fill(); outline(c, 3.2); for (let i = 0; i < 6; i++) oval(c, 10 + i * 12, 31, 7, 5, 0, i & 1 ? '#fff4e6' : '#e8263a');
      for (const x of [22, 58]) { dot(c, x, 93, 9, INK); dot(c, x, 93, 5.6, '#ffc629'); dot(c, x, 93, 2, INK); }
    });
    bake('fence', 100, 62, c => {
      for (const y of [24, 40]) { rrect(c, 2, y, 96, 10, 3); c.fillStyle = '#d98a45'; c.fill(); outline(c, 3); }
      for (let i = 0; i < 4; i++) { const x = 8 + i * 24; c.beginPath(); c.moveTo(x, 60); c.lineTo(x, 14); c.lineTo(x + 7, 5); c.lineTo(x + 14, 14); c.lineTo(x + 14, 60); c.closePath(); c.fillStyle = '#f0a357'; c.fill(); outline(c, 3.2); line(c, x + 7, 20, x + 7, 52, 1.6, '#c97b3d'); }
    });
    bake('crates', 80, 82, c => {
      for (const [x, y, s] of [[3, 45, 35], [41, 43, 37], [21, 6, 36]]) { rrect(c, x, y, s, s, 4); c.fillStyle = '#f0a357'; c.fill(); outline(c, 3.2); line(c, x + 6, y + 6, x + s - 6, y + s - 6, 4.6, '#c97b3d'); line(c, x + s - 6, y + 6, x + 6, y + s - 6, 4.6, '#c97b3d'); rrect(c, x + 4, y + 4, s - 8, s - 8, 3); outline(c, 1.8); }
    });
    bake('hydrant', 60, 62, c => {
      rrect(c, 8, 22, 44, 14, 6); c.fillStyle = '#c91f34'; c.fill(); outline(c, 3.2);
      rrect(c, 16, 14, 28, 42, 7); c.fillStyle = '#ff3b4e'; c.fill(); c.save(); c.clip(); c.fillStyle = '#c91f34'; c.fillRect(33, 0, 20, 60); c.restore(); rrect(c, 16, 14, 28, 42, 7); outline(c, 3.4);
      rrect(c, 11, 51, 38, 9, 3); c.fillStyle = '#c91f34'; c.fill(); outline(c, 3.2); dot(c, 30, 29, 7.6, INK); dot(c, 30, 29, 5, '#ffc629'); dot(c, 30, 29, 1.8, INK);
      line(c, 21, 20, 21, 44, 2.6, '#ff9aa4');
    });
    bake('ramp', 220, 128, c => {
      // rampa de 190 x 80 com base em y = 118; o perfil é o mesmo da física (expoente 1,9)
      const y = t => 118 - 80 * Math.pow(t, 1.9), x = t => 12 + 190 * t;
      for (const t of [0.45, 0.68, 0.9]) { line(c, x(t), y(t) + 4, x(t), 118, 9, INK); line(c, x(t), y(t) + 4, x(t), 118, 4, '#c97b3d'); }
      line(c, x(0.45), 116, x(0.68), y(0.68) + 8, 7, INK); line(c, x(0.45), 116, x(0.68), y(0.68) + 8, 2.8, '#a85f2c'); line(c, x(0.68), 116, x(0.9), y(0.9) + 8, 7, INK); line(c, x(0.68), 116, x(0.9), y(0.9) + 8, 2.8, '#a85f2c');
      const top = () => { c.beginPath(); for (let i = 0; i <= 20; i++) c.lineTo(x(i / 20), y(i / 20)); for (let i = 20; i >= 0; i--) c.lineTo(x(i / 20) + (i === 20 ? 3 : 0), Math.min(119, y(i / 20) + 13)); c.closePath(); };
      top(); c.fillStyle = '#f0a357'; c.fill(); c.save(); c.clip(); c.strokeStyle = '#c97b3d'; c.lineWidth = 2.4; for (let i = 1; i < 12; i++) { c.beginPath(); c.moveTo(x(i / 12), y(i / 12) - 4); c.lineTo(x(i / 12) + 3, y(i / 12) + 18); c.stroke(); } c.restore();
      top(); outline(c, 3.6);
      for (const t of [0.5, 0.72]) { c.save(); c.translate(x(t), y(t) - 1); c.rotate(-Math.atan(80 * 1.9 / 190 * Math.pow(t, 0.9))); c.beginPath(); c.moveTo(-9, 2.5); c.lineTo(2, 2.5); c.lineTo(-3, -5); c.lineTo(5, -5); c.lineTo(14, 2.5); c.lineTo(5, 9.6); c.lineTo(-3, 9.6); c.lineTo(2, 2.5); c.fillStyle = '#e8263a'; c.fill(); c.restore(); }
    });
    // 'horn' flutua no céu; 'hornIcon' vai nos botões; 'hud0'..'hud4' são as cores do medidor de cargas
    for (const [name, halo, bulb] of [['horn', true, '#ff2338'], ['hornIcon', false, '#ff2338'], ...['#ff2338', '#ff4f9a', '#1fd6ff', '#63d62f', '#a860ff'].map((col, i) => ['hud' + i, false, col])]) bake(name, 84, 84, c => {
      if (halo) glow(c, 42, 42, 41, 'rgba(255,79,154,.5)'); c.save(); c.translate(42, 44); c.rotate(-0.6);
      dot(c, -19, 0, 14, INK); dot(c, -19, 0, 11, bulb); oval(c, -23, -4, 3.6, 2.6, -0.6, 'rgba(255,255,255,.75)');
      c.beginPath(); c.moveTo(-8, -4); c.lineTo(10, -5); c.quadraticCurveTo(19, -7, 23, -17); c.lineTo(23, 17); c.quadraticCurveTo(19, 7, 10, 5); c.lineTo(-8, 4); c.closePath(); c.fillStyle = '#ffc629'; c.fill(); outline(c, 3.4);
      line(c, -4, -1.6, 9, -2.2, 2, '#fff3b8'); oval(c, 23, 0, 6, 17, 0, INK); oval(c, 23, 0, 3.2, 13.4, 0, '#a86a00'); c.restore();
    });
    bake('gift', 96, 120, c => {
      glow(c, 48, 56, 48, 'rgba(255,198,41,.6)');
      line(c, 48, 62, 48, 86, 2.6, INK);
      oval(c, 48, 36, 30, 32, 0, INK); oval(c, 48, 36, 26.4, 28.4, 0, '#ff2f86'); oval(c, 38, 25, 6, 10, 0.6, 'rgba(255,255,255,.7)');
      rrect(c, 31, 84, 34, 28, 5); c.fillStyle = '#ffc629'; c.fill(); outline(c, 3.4);
      c.fillStyle = '#17c3b2'; c.fillRect(44, 85.5, 8, 25); rrect(c, 28, 80, 40, 10, 3); c.fillStyle = '#ffd95e'; c.fill(); outline(c, 3);
      for (const s of [-1, 1]) { oval(c, 48 + s * 8, 77, 8, 5, s * 0.5, INK); oval(c, 48 + s * 8, 77, 5, 2.6, s * 0.5, '#17c3b2'); }
    });
    bake('spray', 84, 84, c => {
      glow(c, 42, 42, 41, 'rgba(31,196,224,.55)'); c.save(); c.translate(42, 44); c.rotate(0.22);
      rrect(c, -13, -14, 26, 40, 6); c.fillStyle = '#1fc4e0'; c.fill(); c.save(); c.clip(); c.fillStyle = '#1296b5'; c.fillRect(4, -20, 12, 50); c.fillStyle = '#fff4e6'; c.fillRect(-14, -2, 28, 15); c.restore(); rrect(c, -13, -14, 26, 40, 6); outline(c, 3.4);
      c.beginPath(); c.moveTo(-12, -14); c.quadraticCurveTo(-9, -23, 0, -23); c.quadraticCurveTo(9, -23, 12, -14); c.closePath(); c.fillStyle = '#c9b8dc'; c.fill(); outline(c, 3);
      rrect(c, -5, -31, 11, 9, 2.4); c.fillStyle = '#ff4f9a'; c.fill(); outline(c, 2.8); starPath(c, 0, 5.6, 6.4, 0.46); c.fillStyle = '#ff4f9a'; c.fill(); line(c, -8.6, -9, -8.6, 20, 2.4, '#a9f1ff'); c.restore();
    });
    bake('trampBase', 150, 44, c => {
      for (const x of [18, 50, 100, 132]) { line(c, x, 12, x + (x < 75 ? -5 : 5), 40, 8, INK); line(c, x, 12, x + (x < 75 ? -5 : 5), 40, 3.4, '#c9b8dc'); }
    });
    for (const k in PAINT) bake(k, 212, 212, c => { c.translate(106, 106); PAINT[k](c); }, 1.05);
    bake('drone', 260, 120, c => { c.translate(130, 72); droneBody(c); }, 1.3);
    bake('neonA', 150, 60, c => neonRing(c, '#29e6ff')); bake('neonB', 150, 60, c => neonRing(c, '#ff4fb0'));
    bake('puff', 64, 64, c => { const g = c.createRadialGradient(32, 32, 4, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.6, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }, 0.6);
  }
  function neonRing(c, col) {
    c.translate(75, 30);
    for (const [w, a] of [[17, 0.10], [12, 0.18], [8, 0.35], [4, 1]]) { c.globalAlpha = a; c.beginPath(); c.ellipse(0, 0, 58, 17, 0, 0, TAU); c.lineWidth = w; c.strokeStyle = col; c.stroke(); }
    c.globalAlpha = 0.95; c.lineWidth = 1.6; c.strokeStyle = '#fff'; c.beginPath(); c.ellipse(0, 0, 58, 17, 0, 0, TAU); c.stroke(); c.globalAlpha = 1;
  }

  /* ---------- objetos da pista e do ar ---------- */
  function item(c, it, t) {
    c.save(); c.translate(it.x, it.y);
    switch (it.k) {
      case 'star': {
        const spin = Math.cos(t * (it.gold ? 4.6 : 3.4) + it.ph), bob = it.free || it.orb ? 0 : Math.sin(t * 2.6 + it.ph) * 4;
        c.translate(0, bob); c.scale(0.25 + 0.75 * Math.abs(spin), 1); stamp(c, it.gold ? 'gold' : 'star', 0.5, 0.5);
        break;
      }
      case 'gift': c.translate(Math.sin(t * 1.7 + it.ph) * 6, Math.sin(t * 2.3 + it.ph) * 8); c.rotate(Math.sin(t * 1.7 + it.ph) * 0.09); stamp(c, 'gift', 0.5, 0.5, 1.15); break;
      case 'horn': case 'spray': {
        const q = Math.sin(t * 3 + it.ph); c.translate(0, q * 7); c.rotate(q * 0.12); stamp(c, it.k, 0.5, 0.5, 1.12);
        c.globalAlpha = 0.75; c.lineWidth = 2.6; c.strokeStyle = it.k === 'horn' ? '#ff9ccb' : '#9cf0ff'; c.setLineDash([9, 9]); c.lineDashOffset = -t * 26; c.beginPath(); c.arc(0, 0, 45, 0, TAU); c.stroke();
        break;
      }
      case 'cone': c.rotate(it.a); if (it.free) stamp(c, 'cone', 0.5, 0.5); else stamp(c, 'cone', 0.5, 0.955); break;
      case 'barricade': c.rotate(it.a); if (it.free) stamp(c, 'barricade', 0.5, 0.5); else { stamp(c, 'barricade', 0.5, 0.95); if (Math.sin(t * 9 + it.ph) > 0) for (const x of [-24, 24]) dot(c, x, -56.4, 9, 'rgba(255,230,120,.45)'); } break;
      case 'barrel': {
        c.rotate(it.a + Math.sin(t * 13 + it.ph) * 0.02); stamp(c, 'barrel', 0.5, 0.955);
        const f = 0.7 + 0.3 * Math.sin(t * 31 + it.ph); starPath(c, 11, -70, 7.5 * f, 0.42, t * 5, 6); c.fillStyle = '#ffe680'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#ff7a1f'; c.stroke();
        break;
      }
      case 'mud': {
        c.rotate(it.a); const w = it.w;
        c.beginPath(); c.moveTo(-w - 8, 1); c.quadraticCurveTo(-w * 0.8, -8, -w * 0.45, -5); c.quadraticCurveTo(0, -11, w * 0.4, -5); c.quadraticCurveTo(w * 0.85, -9, w + 8, 1); c.quadraticCurveTo(w * 0.6, 15, 0, 14); c.quadraticCurveTo(-w * 0.7, 15, -w - 8, 1); c.closePath();
        c.fillStyle = '#7a4a2b'; c.fill(); outline(c, 3.2);
        oval(c, -w * 0.3, 0, w * 0.32, 2.6, 0, '#a86c42'); oval(c, w * 0.45, 1, w * 0.2, 2, 0, '#a86c42');
        for (let i = 0; i < 3; i++) { const q = (t * 0.7 + i * 0.37 + it.ph) % 1; if (q < 0.8) { ring(c, (i - 1) * w * 0.5, -5 - q * 3, 2 + q * 5, 2, '#5a3018'); } }
        break;
      }
      case 'cow': case 'popcorn': case 'fence': case 'crates': c.rotate(it.free ? it.a : it.a * 0.6); if (it.free) stamp(c, it.k, 0.5, 0.55); else { if (it.k === 'cow') c.scale(1, 1 + Math.sin(t * 2 + it.ph) * 0.015); stamp(c, it.k, 0.5, 0.94); } break;
      case 'card': c.translate(0, Math.sin(t * 3 + it.ph) * 6); stamp(c, 'card' + it.tint, 0.5, 0.5); break;
      case 'hydrant': jet(c, it, t); c.rotate(it.a * 0.6); stamp(c, 'hydrant', 0.5, 0.97); break;
      case 'tramp': {
        c.rotate(it.a); const q = it.va ? Math.sin(Math.min(1, it.t * 3.2) * Math.PI * 3) * (1 - Math.min(1, it.t * 3.2)) * 20 : 0;
        stamp(c, 'trampBase', 0.5, 0.94);
        c.beginPath(); c.moveTo(-64, -30); c.quadraticCurveTo(0, -30 + 9 + q, 64, -30); c.lineTo(64, -22); c.quadraticCurveTo(0, -20 + 9 + q, -64, -22); c.closePath(); c.fillStyle = '#17c3b2'; c.fill(); outline(c, 3.4);
        c.beginPath(); c.moveTo(-50, -29.4); c.quadraticCurveTo(0, -29 + 8 + q, 50, -29.4); c.lineWidth = 3; c.strokeStyle = '#a5fff2'; c.stroke();
        for (const x of [-66, 66]) { rrect(c, x - 9, -35, 18, 17, 5); c.fillStyle = '#ff4f9a'; c.fill(); outline(c, 3); }
        const up = (t * 1.4 + it.ph) % 1; c.globalAlpha = (1 - up) * 0.9; c.translate(0, -48 - up * 26); c.beginPath(); c.moveTo(-13, 6); c.lineTo(0, -7); c.lineTo(13, 6); c.lineWidth = 7; c.strokeStyle = INK; c.lineJoin = c.lineCap = 'round'; c.stroke(); c.lineWidth = 3.4; c.strokeStyle = '#fff4e6'; c.stroke();
        break;
      }
      case 'ramp': {
        const r = it.ramp; if (!r) break;
        c.rotate(Math.atan(r.s0)); const k = 1 / Math.cos(Math.atan(r.s0)); c.scale(r.len / 190 * k, r.h / 80 / k);
        c.translate(-12, -118); c.drawImage(cache.ramp.cv, 0, 0, 220, 128);
        break;
      }
    }
    c.restore();
  }
  /* Jato do hidrante: coluna de água com bordas ondulando e espuma no topo. */
  /* Jato do hidrante: coluna de água do bico (44 px do chão) até `it.va`, que é a altura dos pés
     de quem está em cima; sem ninguém é só um esguicho. A espuma nunca passa dessa altura. */
  function jet(c, it, t) {
    const h = Math.max(8, it.va - 44), n = 10, top = -44 - h;
    const edge = (s, q) => s * (13 + q * 15 + Math.sin(q * 13 - t * 21 + s) * (3 + q * 4));
    c.beginPath(); for (let i = 0; i <= n; i++) c.lineTo(edge(-1, i / n), -44 - h * i / n); for (let i = n; i >= 0; i--) c.lineTo(edge(1, i / n), -44 - h * i / n); c.closePath();
    c.fillStyle = 'rgba(46,190,255,.82)'; c.fill(); c.lineWidth = 3; c.strokeStyle = 'rgba(20,104,190,.7)'; c.stroke();
    c.beginPath(); for (let k = -1; k <= 1; k++) for (let i = 0; i < 3; i++) { const q = (t * 2.2 + i * 0.33 + k * 0.13 + 9) % 1, y = -44 - h * q; c.moveTo(k * (5 + q * 9), y); c.lineTo(k * (6 + q * 10), Math.max(top + 6, y - 24)); }
    c.lineWidth = 5; c.lineCap = 'round'; c.strokeStyle = 'rgba(255,255,255,.85)'; c.stroke();
    for (let i = 0; i < 5; i++) dot(c, (i - 2) * 11 + Math.sin(t * 9 + i * 2) * 4, top + 13 + Math.cos(t * 11 + i) * 3, 9 + (i % 2) * 3, i & 1 ? '#ffffff' : '#c9f1ff');
    for (let i = 0; i < 6; i++) { const q = (t * 1.4 + i / 6) % 1, s = i & 1 ? 1 : -1; dot(c, s * (20 + q * 38), top + 16 + q * q * h * 0.7, 3.6 * (1 - q * 0.5), '#9fe3ff'); }
  }

  /* ---------- planeta: corpo pronto, rosto vivo ---------- */
  function planet(c, p, t) {
    const pop = p.born <= 0 ? 0 : p.born < 0.5 ? smooth(p.born / 0.5) * (1 + Math.sin(p.born / 0.5 * Math.PI) * 0.18) : 1;
    if (pop <= 0.01) return;
    const k = p.r / 100 * pop, info = CCR.PLANETS[p.type], sq = clamp(p.squash, -0.3, 0.3), na = Math.atan2(p.ny, p.nx);
    c.save(); c.translate(p.x, p.y);
    if (p.glow > 0) {
      const q = 1 - p.glow; c.strokeStyle = info.neon; c.beginPath(); c.arc(0, 0, p.r + 14 + q * 74, 0, TAU);
      c.globalAlpha = p.glow * 0.35; c.lineWidth = 34; c.stroke(); c.globalAlpha = p.glow; c.lineWidth = 7 * p.glow + 1; c.stroke(); c.globalAlpha = 1;
    }
    c.rotate(na); c.scale(1 + sq, 1 - sq * 0.7); c.rotate(-na); c.scale(k, k);
    if (p.type === 'saturno') halo(c, p, t, true);
    c.save(); c.rotate(p.tilt * 0.6); stamp(c, p.type, 0.5, 0.5); c.restore();
    visage(c, p, t);
    if (p.type === 'saturno') halo(c, p, t, false);
    c.restore();
  }
  function halo(c, p, t, back) {
    c.save(); c.rotate(-0.32 + Math.sin(t * 1.3 + p.ph) * 0.05); c.beginPath();
    const a0 = back ? Math.PI : 0, a1 = back ? TAU : Math.PI;
    for (const [rx, w, col] of [[158, 25, INK], [158, 17, '#ff9ac4'], [165, 4, '#fff1d0'], [150, 4, '#e0559a']]) { c.beginPath(); c.ellipse(0, 6, rx, rx * 0.27, 0, a0, a1); c.lineWidth = w; c.lineCap = 'butt'; c.strokeStyle = back && col !== INK ? CCR.sprites.shade(col) : col; c.stroke(); }
    c.restore();
  }
  function visage(c, p, t) {
    const hit = p.mood > 0, blink = Math.sin(t * 0.9 + p.ph * 3) > 0.985, x = Math.sin(t * 0.6 + p.ph) * 5;
    c.save(); c.translate(x, p.type === 'saturno' ? -22 : 4); c.lineCap = 'round';
    const eye = (ex, ey, r) => {
      if (hit) { line(c, ex - r * 0.8, ey - r * 0.7, ex + r * 0.5, ey, 6, INK); line(c, ex + r * 0.5, ey, ex - r * 0.8, ey + r * 0.7, 6, INK); return; }
      if (blink || p.type === 'lua') { c.beginPath(); c.arc(ex, ey - 2, r * 0.8, 0.25, Math.PI - 0.25); c.lineWidth = 5.5; c.strokeStyle = INK; c.stroke(); return; }
      oval(c, ex, ey, r * 0.92, r * 1.12, 0, '#fff'); c.beginPath(); c.ellipse(ex, ey, r * 0.92, r * 1.12, 0, 0, TAU); outline(c, 3.6); dot(c, ex + 2, ey + 2, r * 0.5, INK); dot(c, ex, ey - 1, r * 0.17, '#fff');
    };
    if (hit) { c.scale(-1, 1); eye(26, -12, 15); c.scale(-1, 1); eye(26, -12, 15); } else { eye(-26, -12, 15); eye(26, -12, 15); }
    const mouth = (y, w, o) => { c.beginPath(); c.moveTo(-w, y); c.quadraticCurveTo(0, y + 6, w, y); c.quadraticCurveTo(w * 0.7, y + o * 1.5, 0, y + o * 1.5); c.quadraticCurveTo(-w * 0.7, y + o * 1.5, -w, y); c.closePath(); c.fillStyle = '#6a0f2c'; c.fill(); outline(c, 4); };
    if (hit) { oval(c, 0, 36, 13, 17, 0, INK); oval(c, 0, 38, 8.6, 12, 0, '#8e1c40'); }
    if (p.type === 'lua') {
      if (!hit) { c.beginPath(); c.arc(0, 16, 15, 0.35, Math.PI - 0.35); c.lineWidth = 5; c.strokeStyle = INK; c.stroke(); }
      oval(c, -44, 10, 10, 6, 0, '#ffb3c9'); oval(c, 44, 10, 10, 6, 0, '#ffb3c9');
      // touca de dormir
      c.beginPath(); c.moveTo(-58, -66); c.quadraticCurveTo(-8, -138, 66, -104); c.quadraticCurveTo(96, -92, 94, -62); c.quadraticCurveTo(70, -82, 52, -64); c.quadraticCurveTo(0, -92, -58, -66); c.closePath(); c.fillStyle = '#7a3df0'; c.fill(); outline(c, 5);
      limb(c, -60, -64, 0, -92, 56, -62, 12, '#fff4e6', 4); dot(c, 94, -58, 14, INK); dot(c, 94, -58, 10, '#ffd94a');
    } else if (p.type === 'marte') {
      line(c, -44, -38, -14, -27, 8, INK); line(c, 44, -38, 14, -27, 8, INK); dot(c, 0, 10, 13, INK); dot(c, 0, 10, 9.4, '#ffc629');
      if (!hit) { c.beginPath(); c.arc(0, 52, 20, Math.PI + 0.5, TAU - 0.5); c.lineWidth = 6; c.strokeStyle = INK; c.stroke(); }
    } else if (p.type === 'saturno') { if (!hit) mouth(10, 22, 15); }
    else {                                    // Júpiter: a grande mancha vermelha é o nariz
      if (!hit) mouth(30, 40, 26);
      oval(c, 0, 12, 25, 21, 0, INK); oval(c, 0, 12, 20.6, 16.8, 0, '#ff2338'); oval(c, -7, 5, 6, 4, -0.5, '#ffc2c8');
    }
    c.restore();
  }

  /* ---------- Super Drone: casco pronto, hélices e trapézio vivos ---------- */
  const SIZE = 1.36, SIZE_DY = -26;           // gigante, com o trapézio sempre na mesma altura
  function drone(c, d, t, holding) {
    const spin = t * (18 + d.power * 46), hum = d.power * 1.6;
    c.save(); c.translate(d.x + Math.sin(t * 61) * hum, d.y + Math.cos(t * 53) * hum); c.rotate(d.tilt);
    c.translate(0, SIZE_DY); c.scale(SIZE, SIZE);
    const rotor = (x, y, k, name, ph) => {
      c.save(); c.translate(x, y); c.scale(k, k);
      line(c, 0, 0, 0, 15, 9, INK); line(c, 0, 0, 0, 14, 4, '#c9b8dc');
      c.globalAlpha = 0.28; oval(c, 0, -2, 54, 14, 0, '#dff6ff'); c.globalAlpha = 0.9;
      for (let i = 0; i < 2; i++) { const a = spin + ph + i * Math.PI / 2, ca = Math.cos(a) * 52, sa = Math.sin(a) * 13; line(c, -ca, -2 - sa, ca, -2 + sa, 5, i ? '#fff' : '#cfe9ff'); }
      c.globalAlpha = 1; stamp(c, name, 0.5, 0.5); dot(c, 0, -3, 6, INK); dot(c, 0, -3, 3.4, '#ffc629'); c.restore();
    };
    rotor(-104, -48, 0.72, 'neonB', 0.4); rotor(104, -48, 0.72, 'neonA', 1.1);
    stamp(c, 'drone', 0.5, 0.6);
    // olhos de LED: felizes, ou arregalados na subida
    const wide = d.mode === 'lift', bl = Math.sin(t * 1.7) > 0.97;
    for (const s of [-1, 1]) {
      const x = s * 18 + 4;
      if (wide) { oval(c, x, 1, 7.4, 9.4, 0, '#29e6ff'); oval(c, x + 1, 0, 3, 4.4, 0, '#fff'); }
      else { c.beginPath(); c.arc(x, bl ? 1 : 5, 7.4, Math.PI * 1.08, TAU - 0.25); c.lineWidth = 5; c.lineCap = 'round'; c.strokeStyle = '#29e6ff'; c.stroke(); }
    }
    rotor(-112, -4, 1, 'neonA', 0); rotor(112, -4, 1, 'neonB', 0.8);
    // trapézio
    const by = (CCR.Run.HANG - 92 - SIZE_DY) / SIZE, sw = holding ? 0 : Math.sin(t * 2.6) * 6;
    for (const s of [-1, 1]) { line(c, s * 14, 36, s * 23 + sw, by, 4.6, INK); line(c, s * 14, 36, s * 23 + sw, by, 1.8, '#fff1d0'); }
    line(c, -29 + sw, by, 29 + sw, by, 10, INK); line(c, -28 + sw, by, 28 + sw, by, 5, '#ffc629');
    c.restore();
  }

  CCR.props = { bake, stamp, prepare, item, planet, drone, starShape, glow, cache, get scale() { return scale; } };
})(typeof globalThis !== 'undefined' ? globalThis : window);
