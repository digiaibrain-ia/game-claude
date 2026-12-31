/* wind-art.js — desenho do vento: a faixa colorida, os riscos e as coisas de circo arrastadas. */
(function (root) {
  'use strict';
  const CCR = root.CCR, W = CCR.CFG.WIND;
  const { TAU } = CCR.math;
  const { INK, dot, oval, outline, line, rrect, starPath } = CCR.sprites;
  const { stamp } = CCR.props;
  const CREAM = '#fff1d0', RED = '#ff2338', YELLOW = '#ffc629', TEAL = '#17c3b2', PINK = '#ff4f9a';

  const PAINT = {
    tent(c) { c.beginPath(); c.moveTo(-28, 20); c.lineTo(0, -24); c.lineTo(28, 20); c.closePath(); c.fillStyle = RED; c.fill(); outline(c, 3); c.beginPath(); c.moveTo(-9, 20); c.lineTo(0, -24); c.lineTo(9, 20); c.closePath(); c.fillStyle = CREAM; c.fill(); outline(c, 2); line(c, 0, -24, 0, -36, 3, INK); line(c, 0, -34, 12, -30, 5, YELLOW); },
    icecream(c) { c.beginPath(); c.moveTo(-14, 2); c.lineTo(14, 2); c.lineTo(0, 36); c.closePath(); c.fillStyle = '#d9a86c'; c.fill(); outline(c, 3); for (const [x, y, r, col] of [[-8, -4, 12, PINK], [9, -5, 12, TEAL], [0, -18, 13, CREAM]]) { dot(c, x, y, r + 2.5, INK); dot(c, x, y, r, col); } dot(c, 2, -32, 5, RED); },
    corn(c) { for (const [x, y, r] of [[0, 0, 13], [-11, 6, 9], [11, 5, 9], [1, -11, 9]]) { dot(c, x, y, r + 2.5, INK); dot(c, x, y, r, y < 0 ? YELLOW : CREAM); } },
    barrel(c) { stamp(c, 'barrel', 0.5, 0.5, 0.75); },
    ticket(c) { stamp(c, 'ticket', 0.5, 0.5, 1.1); },
    balloon(c) { line(c, 0, 14, 6, 44, 2.4, INK); oval(c, 0, -6, 19, 23, 0, INK); oval(c, 0, -6, 16, 20, 0, RED); oval(c, -6, -13, 4, 7, 0.4, 'rgba(255,255,255,.7)'); },
    pin(c) { oval(c, 0, 10, 15, 24, 0, INK); dot(c, 0, -20, 11.5, INK); oval(c, 0, 10, 12, 21, 0, CREAM); dot(c, 0, -20, 8.5, CREAM); line(c, -8, -9, 8, -9, 5, RED); },
    hat(c) { rrect(c, -16, -30, 32, 34, 4); c.fillStyle = '#4b2a66'; c.fill(); outline(c, 3); line(c, -15, -3, 15, -3, 7, RED); oval(c, 0, 6, 29, 8, 0, INK); oval(c, 0, 5, 25, 5, 0, '#4b2a66'); },
    hoop(c, t) { for (const [w, col] of [[11, INK], [6, YELLOW]]) { c.beginPath(); c.arc(0, 0, 24, 0, TAU); c.lineWidth = w; c.strokeStyle = col; c.stroke(); } for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + t; dot(c, Math.cos(a) * 24, Math.sin(a) * 24, 4, RED); } },
    cotton(c) { line(c, 0, 8, 0, 40, 7, INK); line(c, 0, 8, 0, 40, 3, CREAM); for (const [x, y, r] of [[0, -6, 18], [-14, 3, 12], [14, 2, 12], [0, -18, 12]]) { dot(c, x, y, r + 2.5, INK); } for (const [x, y, r] of [[0, -6, 18], [-14, 3, 12], [14, 2, 12], [0, -18, 12]]) dot(c, x, y, r, '#ff9ccb'); },
    popsicle(c) { line(c, 0, 16, 0, 38, 9, INK); line(c, 0, 16, 0, 38, 5, '#d9a86c'); rrect(c, -15, -28, 30, 47, 14); c.fillStyle = '#8fdcff'; c.fill(); outline(c, 3); line(c, -5, -18, -5, 6, 4, '#fff'); },
    float(c) { for (const [w, col] of [[22, INK], [15, YELLOW]]) { c.beginPath(); c.arc(0, 0, 19, 0, TAU); c.lineWidth = w; c.strokeStyle = col; c.stroke(); } dot(c, 18, -16, 11, INK); dot(c, 18, -16, 8, YELLOW); line(c, 25, -15, 34, -12, 6, '#ff8a1f'); dot(c, 20, -19, 2.2, INK); },
    bubble(c) { c.beginPath(); c.arc(0, 0, 22, 0, TAU); c.fillStyle = 'rgba(255,255,255,.3)'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#ffffff'; c.stroke(); oval(c, -8, -9, 4, 7, 0.6, '#fff'); },
    confetti(c, t) { [RED, YELLOW, TEAL, PINK, CREAM].forEach((col, i) => { c.save(); c.translate(Math.cos(i * 2.4) * 20, Math.sin(i * 2.4) * 16); c.rotate(t * 3 + i); rrect(c, -7, -3.5, 14, 7, 2); c.fillStyle = col; c.fill(); outline(c, 1.8); c.restore(); }); starPath(c, 0, 0, 10, 0.45, t, 5); c.fillStyle = YELLOW; c.fill(); }
  };

  /* Desenha só o que está à vista. `v` é o retângulo da câmera, em coordenadas do mundo. */
  function draw(c, run, v, t) {
    const k = run.wind; if (!k || v.left > W.end) return;
    const left = Math.max(v.left, 0), right = Math.min(v.right, W.end), top = -W.hi, bottom = -W.lo;
    if (right <= left || v.bottom < top || v.top > bottom) return;
    c.save();
    const g = c.createLinearGradient(0, bottom + 90, 0, bottom - 260);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.45, k.color); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.globalAlpha = 0.52; c.fillStyle = g; c.fillRect(left, Math.max(top, v.top - 20), right - left, bottom + 90 - Math.max(top, v.top - 20));
    // riscos de vento correndo para a frente
    c.lineCap = 'round'; c.lineWidth = 8; c.strokeStyle = '#ffffff';
    const SPAN = 420;
    for (let n = Math.floor((left - t * 620) / SPAN); n * SPAN + t * 620 < right; n++) {
      for (let row = 0; row < 5; row++) {
        const x = n * SPAN + t * 620 + (row * 137) % SPAN, y = bottom - 40 - row * 230 - Math.sin(n * 1.7 + row) * 60;
        if (y < v.top - 30 || y > v.bottom + 30 || x < left || x > right) continue;
        c.globalAlpha = 0.55; c.beginPath(); c.moveTo(x - 110, y); c.quadraticCurveTo(x - 40, y - 26, x + 30, y); c.stroke();
      }
    }
    c.globalAlpha = 1;
    // as coisas arrastadas, girando
    const GAP = 230;
    for (let n = Math.floor((left - t * 360) / GAP) - 1; n * GAP + t * 360 < right + 60; n++) {
      const m = ((n % 97) + 97) % 97, x = n * GAP + t * 360, y = bottom - 60 - (m * 263) % 620 + Math.sin(t * 2.3 + m) * 40;
      if (x < left - 60 || y < v.top - 70 || y > v.bottom + 70) continue;
      c.save(); c.translate(x, y); c.rotate(t * (1.2 + m % 3) + m); c.scale(2.1, 2.1); PAINT[k.things[m % k.things.length]](c, t); c.restore();
    }
    c.restore();
  }
  CCR.windArt = { draw, PAINT };
})(typeof globalThis !== 'undefined' ? globalThis : window);
