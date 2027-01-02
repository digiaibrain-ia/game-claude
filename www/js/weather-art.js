/* weather-art.js — desenho das correntes de vento (regras em weather.js). Nada aqui usa sorteio: tudo sai da
   posição e do tempo, então o replay repete igual. */
(function (root) {
  'use strict';
  const CCR = root.CCR, K = CCR.CFG.WEATHER;
  const { TAU, clamp } = CCR.math;
  const { INK, dot, oval, outline, line, rrect } = CCR.sprites;
  const path = (c, pts) => { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.closePath(); };
  const CREAM = '#fff1d0', YELLOW = '#ffc629', RED = '#ff2338', TEAL = '#17c3b2', PINK = '#ff4f9a';
  const mod = (a, n) => ((a % n) + n) % n;
  /* cor da faixa, cor das linhas, sentido (1: a favor; -1: contra) */
  const LOOK = { soda: ['#b4532f', CREAM, 1], dust: ['#e0a458', '#8a5a24', -1], hail: ['#b48bff', '#fff6a8', 1], fog: ['#ff9ccb', '#ffffff', 1] };

  /* Contorno ondulado da faixa entre a e b; as pontas afinam. */
  function band(c, w, a, b, half, t) {
    const edge = x => clamp(Math.min(x - w.x, w.x + w.len - x) / 260, 0.12, 1), S = 30, h = x => half * edge(x) + Math.sin(x / 90 - t * 6) * 10;
    c.beginPath(); for (let x = a; x < b; x += S) c.lineTo(x, w.y - h(x)); c.lineTo(b, w.y - h(b));
    for (let x = b; x > a; x -= S) c.lineTo(x, w.y + h(x + 40)); c.lineTo(a, w.y + h(a + 40)); c.closePath();
  }
  function stream(c, w, k, a, b, t) {
    const [col, ink, dir] = LOOK[k], H = K.half;
    c.save(); c.globalAlpha = 0.3; band(c, w, a, b, H + 22, t); c.fillStyle = col; c.fill(); c.globalAlpha = 0.34; band(c, w, a, b, H * 0.62, -t); c.fill(); c.globalAlpha = 0.8; band(c, w, a, b, H + 22, t); c.lineWidth = 6; c.strokeStyle = '#fff'; c.stroke(); c.restore();
    // linhas correndo, com ponta de seta
    const speed = t * 620 * dir; c.save(); c.lineCap = c.lineJoin = 'round';
    for (let row = -2; row <= 2; row++) for (let n = Math.floor((a - speed - row * 97) / 270); n * 270 + speed + row * 97 < b; n++) {
      const x = n * 270 + speed + row * 97; if (x < w.x + 60 || x > w.x + w.len - 120) continue;
      const y = w.y + row * H * 0.38 + Math.sin(x / 130 + row) * 16, L = 80 + mod(n * 37, 60);
      line(c, x, y, x + L, y, 7, ink); const tip = dir > 0 ? x + L : x; line(c, tip, y, tip - 18 * dir, y - 12, 6, ink); line(c, tip, y, tip - 18 * dir, y + 12, 6, ink);
    }
    c.restore();
    // o nome do fenômeno, escrito ao longo da faixa
    c.save(); c.font = '800 40px Grandstander, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 7; c.strokeStyle = INK; c.fillStyle = CREAM;
    for (let x = w.x + 300; x < w.x + w.len - 200; x += 760) if (x > a - 120 && x < b + 120) { c.strokeText(K[k].name, x, w.y + H - 34); c.fillText(K[k].name, x, w.y + H - 34); }
    c.restore();
    // o tempero de cada uma
    for (let n = Math.floor((a - speed * 0.7) / 90); n * 90 + speed * 0.7 < b; n++) {
      const x = n * 90 + speed * 0.7, y = w.y + (mod(n * 61, 200) - 100) / 100 * (H - 10); if (x < w.x || x > w.x + w.len) continue;
      if (k === 'soda') { dot(c, x, y, 5 + mod(n, 4) * 2, 'rgba(255,241,208,.85)'); }
      else if (k === 'hail') { for (const [ox, oy, r] of [[0, 0, 7], [-6, 4, 5], [6, 3, 5]]) dot(c, x + ox, y + oy, r + 2, INK); for (const [ox, oy, r] of [[0, 0, 7], [-6, 4, 5], [6, 3, 5]]) dot(c, x + ox, y + oy, r, oy ? CREAM : YELLOW); }
      else if (k === 'fog') { c.globalAlpha = 0.6; dot(c, x, y, 18 + mod(n, 3) * 6, n % 2 ? '#ffb9dc' : '#ffe0f0'); c.globalAlpha = 1; }
      else { c.save(); c.translate(x, y); c.rotate(t * 7 + n); c.fillStyle = '#f6cf8c'; c.fillRect(-10, -3.5, 20, 7); c.restore(); }
    }
  }
  /* A subida de vento na entrada: setas saindo da pista até a faixa. */
  function mouth(c, w, T, k, t) {
    const col = LOOK[k][0], x0 = w.x - 60, x1 = w.x + K.mouth, g = T.base((x0 + x1) / 2), top = w.y + K.half * 0.5; if (g - top < 40) return;
    c.save(); c.globalAlpha = 0.24; c.fillStyle = col; path(c, [[x0 + 40, g], [x1 - 40, g], [x1 + 30, top], [x0 - 30, top]]); c.fill(); c.globalAlpha = 0.9; c.lineCap = c.lineJoin = 'round';
    for (let i = 0; i < 5; i++) { const q = mod(t * 1.1 + i / 5, 1), y = g - (g - top) * q, x = (x0 + x1) / 2 + Math.sin(i * 2.4) * 90; line(c, x - 34, y + 30, x, y, 12, INK); line(c, x + 34, y + 30, x, y, 12, INK); line(c, x - 34, y + 30, x, y, 6, '#fff'); line(c, x + 34, y + 30, x, y, 6, '#fff'); }
    c.restore();
  }

  /* As coisas absurdas, desenhadas em torno de (0, 0), com uns 90 px. */
  const THING = {
    vaca(c) {
      oval(c, 0, 18, 58, 24, 0, INK); oval(c, 0, 18, 53, 19, 0, RED); for (const x of [-30, 0, 30]) oval(c, x, 18, 7, 18, 0.2, CREAM);      // boia
      oval(c, -4, -8, 36, 28, 0, INK); oval(c, -4, -8, 32, 24, 0, '#fff'); dot(c, -16, -16, 9, INK); dot(c, 2, -2, 7, INK);
      dot(c, 30, -22, 22, INK); dot(c, 30, -22, 18, '#fff'); line(c, 20, -40, 14, -52, 6, INK); line(c, 40, -40, 46, -52, 6, INK); oval(c, 34, -13, 15, 10, 0, INK); oval(c, 34, -13, 12, 7.5, 0, '#ffb3c7'); dot(c, 24, -28, 3.6, INK); dot(c, 37, -28, 3.6, INK);
    },
    piano(c) {
      c.beginPath(); c.moveTo(-52, -34); c.lineTo(20, -34); c.quadraticCurveTo(56, -30, 50, 2); c.lineTo(50, 18); c.lineTo(-52, 18); c.closePath(); c.fillStyle = '#3a1552'; c.fill(); outline(c, 5);
      rrect(c, -48, 0, 94, 16, 3); c.fillStyle = CREAM; c.fill(); outline(c, 3); for (let i = 0; i < 8; i++) { c.fillStyle = INK; c.fillRect(-40 + i * 11, 0, 5, 9); }
      for (const x of [-44, 40]) line(c, x, 20, x, 42, 7, INK); line(c, -50, -36, 22, -52, 7, INK);
      for (const [x, y] of [[-20, -54], [36, -46]]) { dot(c, x, y, 7, YELLOW); line(c, x + 6, y, x + 6, y - 18, 3.4, YELLOW); }
    },
    privada(c) {
      rrect(c, -40, -44, 26, 44, 5); c.fillStyle = '#fff'; c.fill(); outline(c, 4);                 // caixa d'água
      path(c, [[-22, -2], [40, -2], [30, 24], [6, 30], [8, 44], [-22, 44], [-18, 24]]); c.fillStyle = '#fff'; c.fill(); outline(c, 4); oval(c, 10, -4, 36, 9, 0, INK); oval(c, 10, -4, 31, 5.5, 0, '#8fd0ff');
      for (const [x, y, r] of [[10, -22, 8], [22, -34, 6], [0, -36, 5]]) { dot(c, x, y, r + 2, INK); dot(c, x, y, r, '#8fd0ff'); }
    },
    galinha(c) {
      oval(c, -4, 8, 34, 28, 0, INK); oval(c, -4, 8, 30, 24, 0, '#fff'); oval(c, -14, 8, 15, 11, -0.4, INK); oval(c, -14, 8, 12, 8, -0.4, CREAM);
      dot(c, 20, -18, 19, INK); dot(c, 20, -18, 15.5, '#fff'); path(c, [[32, -20], [50, -14], [32, -8]]); c.fillStyle = YELLOW; c.fill(); outline(c, 3); dot(c, 25, -20, 3.4, INK);
      c.beginPath(); c.arc(18, -25, 19, Math.PI, 0); c.closePath(); c.fillStyle = TEAL; c.fill(); outline(c, 4); line(c, -2, -24, 40, -24, 5, INK); dot(c, 18, -40, 4, YELLOW);      // capacete
      for (const x of [-12, 6]) line(c, x, 34, x, 46, 5, '#ff8a1f');
    },
    cama(c) {
      rrect(c, -58, -2, 116, 22, 6); c.fillStyle = '#fff'; c.fill(); outline(c, 4); rrect(c, -20, -12, 78, 20, 8); c.fillStyle = PINK; c.fill(); outline(c, 4);
      for (const x of [-56, 56]) line(c, x, -28, x, 36, 9, '#7a4a23'); dot(c, -36, -14, 15, INK); dot(c, -36, -14, 12, '#ffd9b3'); path(c, [[-50, -24], [-24, -24], [-56, -46]]); c.fillStyle = '#2f6bff'; c.fill(); outline(c, 3); line(c, -43, -15, -36, -14, 3, INK); line(c, -30, -15, -25, -15, 3, INK);
      c.font = '800 20px Grandstander, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 4; c.strokeStyle = INK; c.fillStyle = CREAM; for (const [x, y] of [[2, -34], [20, -48]]) { c.strokeText('Z', x, y); c.fillText('Z', x, y); }
    },
    dentadura(c, t) {
      const open = 8 + Math.abs(Math.sin(t * 9)) * 16;
      for (const s of [-1, 1]) { c.save(); c.translate(0, s * open); c.beginPath(); c.moveTo(-46, 0); c.quadraticCurveTo(-40, s * 36, 0, s * 36); c.quadraticCurveTo(40, s * 36, 46, 0); c.closePath(); c.fillStyle = '#ff7a8a'; c.fill(); outline(c, 4); for (let i = 0; i < 5; i++) { rrect(c, -40 + i * 17, s < 0 ? -2 : -13, 13, 15, 4); c.fillStyle = '#fff'; c.fill(); outline(c, 2.6); } c.restore(); }
    },
    ima(c, t) {
      c.beginPath(); c.arc(0, -4, 30 + Math.sin(t * 8) * 4 + 12, 0, TAU); c.lineWidth = 4; c.strokeStyle = 'rgba(255,198,41,.8)'; c.stroke();
      c.beginPath(); c.arc(0, -4, 22, Math.PI, 0); c.lineTo(22, 24); c.moveTo(-22, -4); c.lineTo(-22, 24); c.lineCap = 'butt'; c.lineWidth = 22; c.strokeStyle = INK; c.stroke(); c.lineWidth = 14; c.strokeStyle = RED; c.stroke();
      for (const x of [-22, 22]) { c.fillStyle = '#fff'; c.fillRect(x - 7, 14, 14, 11); }
    }
  };
  function things(c, w, v, t) {
    for (const o of w.things) {
      if (o.x < v.left - 100 || o.x > v.right + 100 || o.t > 60) continue; if (!o.on && o.t > 1.4) continue;
      c.save(); c.translate(o.x, o.y + (o.on ? Math.sin(t * 2.4 + o.ph) * 14 : 0)); c.rotate(o.on ? Math.sin(t * 1.7 + o.ph) * 0.22 : o.t * 9); c.lineCap = c.lineJoin = 'round'; THING[o.k](c, t + o.ph); c.restore();
    }
  }

  /* Camada de trás (antes do piloto) ou da frente. */
  function draw(c, run, v, t, front) {
    const w = run.sky; if (!w || w.s !== 'on' || !w.live) return;
    const b = run.body;
    if (front) {
      const inside = w.in && b.x > w.x && b.x < w.x + w.len && Math.abs(b.y - w.y) < K.half + 30, col = LOOK[CCR.weather.KINDS[w.k]][0];
      if (inside) {                                              // rastro na cor do fenômeno e estrelas em volta
        c.save(); c.lineCap = 'round'; for (let i = -2; i <= 2; i++) { const y = b.y - 20 + i * 17, x = b.x - 48 - mod(t * 300 + i * 47, 60); line(c, x, y, x - 90 + Math.abs(i) * 14, y, 9, INK); line(c, x, y, x - 90 + Math.abs(i) * 14, y, 5, i % 2 ? '#fff' : col); }
        if (w.trickT > 0) for (let i = 0; i < 6; i++) { const a = t * 7 + i * TAU / 6, x = b.x + Math.cos(a) * 74, y = b.y - 22 + Math.sin(a) * 62; dot(c, x, y, 9, INK); dot(c, x, y, 6, i % 2 ? YELLOW : '#fff'); }
        c.restore();
      }
      if (w.hen > 0) { c.save(); c.translate(b.x - 6, b.y - 96 + Math.sin(t * 16) * 5); c.scale(0.75, 0.75); c.lineCap = c.lineJoin = 'round'; THING.galinha(c); c.restore(); }
      if (w.mag > 0) { c.save(); c.translate(b.x, b.y - 20); c.globalAlpha = 0.6; for (let i = 0; i < 2; i++) { const q = 1 - mod(t * 1.5 + i / 2, 1); c.beginPath(); c.arc(0, 0, 40 + q * 130, 0, TAU); c.lineWidth = 5; c.strokeStyle = YELLOW; c.stroke(); } c.restore(); }
      return;
    }
    if (w.x > v.right + 60 || w.x + w.len < v.left - 60) return;
    const k = CCR.weather.KINDS[w.k], a = Math.max(w.x, v.left - 60), z = Math.min(w.x + w.len, v.right + 60);
    c.save(); mouth(c, w, run.terrain, k, t); if (z - a > 4 && v.top < w.y + K.half + 60 && v.bottom > w.y - K.half - 60) { stream(c, w, k, a, z, t); things(c, w, v, t); } c.restore();
  }
  CCR.weatherArt = { draw, THING };
})(typeof globalThis !== 'undefined' ? globalThis : window);
