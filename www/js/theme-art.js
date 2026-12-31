/* theme-art.js — desenho das evoluções temáticas que aparecem no palhaço: as molas gigantes
   embaixo do veículo e o canhão de palhaço nas costas. Só desenha; as regras estão em run.js. */
(function (root) {
  'use strict';
  const CCR = root.CCR;
  const { TAU } = CCR.math;
  const INK = '#2b1036';

  function coil(c, x, top, h) {
    for (const [w, col] of [[9, INK], [4.5, '#ffc629']]) {
      c.beginPath(); c.moveTo(x, top);
      for (let i = 1; i <= 7; i++) c.lineTo(x + (i % 2 ? 13 : -13), top + h * i / 7.5);
      c.lineTo(x, top + h); c.lineWidth = w; c.strokeStyle = col; c.stroke();
    }
  }
  /* (b) corpo do piloto; chamado dentro do mundo, antes do piloto, para ficar atrás dele. */
  function draw(c, run, b) {
    if (!run.themes || run.held) return;
    c.save(); c.translate(b.x, b.y); c.rotate(b.a); c.lineCap = c.lineJoin = 'round';
    if (run.themes.springs && run.springT > 0) {                   // a mola abre no toque e recolhe
      const h = 16 + 30 * Math.sin(Math.min(1, run.springT / 0.45) * Math.PI);
      coil(c, -26, 26, h); coil(c, 26, 26, h);
    }
    if (run.themes.cannon) {                                       // apagado enquanto recarrega
      c.globalAlpha = run.roofArmed ? 1 : 0.45;
      c.translate(-52, -66); c.rotate(-0.6 - (run.roofT > 0 ? 0.25 : 0)); c.scale(1.45, 1.45);
      c.beginPath(); c.moveTo(-18, -9); c.lineTo(20, -13); c.lineTo(20, 13); c.lineTo(-18, 9); c.closePath(); c.fillStyle = '#ff2338'; c.fill(); c.lineWidth = 3.5; c.strokeStyle = INK; c.stroke();
      c.beginPath(); c.moveTo(20, -15); c.lineTo(20, 15); c.lineWidth = 8; c.stroke(); c.lineWidth = 4; c.strokeStyle = '#ffc629'; c.stroke();
      c.beginPath(); c.arc(-8, 10, 8, 0, TAU); c.fillStyle = '#fff1d0'; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
    }
    c.restore();
  }
  CCR.themeArt = { draw };
})(typeof globalThis !== 'undefined' ? globalThis : window);
