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
  /* Canhão de circo na diagonal, maior que a cabeça dele: cano listrado, boca larga, roda e pavio aceso. */
  function mortar(c, back, armed, t) {
    const edge = w => { c.lineWidth = w; c.strokeStyle = INK; c.stroke(); };
    c.save(); c.rotate(-0.72); c.translate(-back, 0);
    c.beginPath(); c.arc(-26, 0, 18, 0, TAU); c.fillStyle = '#4b2a66'; c.fill(); edge(4);                                      // culatra redonda
    const tube = () => { c.beginPath(); c.moveTo(-26, -18); c.lineTo(62, -14); c.lineTo(62, 14); c.lineTo(-26, 18); c.closePath(); };
    tube(); c.fillStyle = '#ff2338'; c.fill(); c.save(); tube(); c.clip(); c.fillStyle = '#fff1d0'; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-18 + i * 22, -22); c.lineTo(-8 + i * 22, -22); c.lineTo(-16 + i * 22, 22); c.lineTo(-26 + i * 22, 22); c.fill(); } c.restore(); tube(); edge(4);
    c.beginPath(); c.moveTo(58, -15); c.lineTo(78, -22); c.lineTo(78, 22); c.lineTo(58, 15); c.closePath(); c.fillStyle = '#ffc629'; c.fill(); edge(4);
    c.beginPath(); c.ellipse(78, 0, 7, 21, 0, 0, TAU); c.fillStyle = INK; c.fill();
    c.beginPath(); c.moveTo(-30, -17); c.quadraticCurveTo(-34, -32, -46, -32); c.lineWidth = 5; c.strokeStyle = INK; c.stroke(); c.lineWidth = 2; c.strokeStyle = '#fff1d0'; c.stroke();
    if (armed) { const r = 7 + Math.sin(t * 34) * 2.5; c.beginPath(); c.arc(-47, -32, r + 2, 0, TAU); c.fillStyle = '#ff8a1f'; c.fill(); c.beginPath(); c.arc(-47, -32, r * 0.55, 0, TAU); c.fillStyle = '#fff3b0'; c.fill(); }
    c.restore();
    c.beginPath(); c.arc(-4, 14, 16, 0, TAU); c.fillStyle = '#ffc629'; c.fill(); edge(4); c.beginPath(); for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; c.moveTo(-4 - Math.cos(a) * 14, 14 - Math.sin(a) * 14); c.lineTo(-4 + Math.cos(a) * 14, 14 + Math.sin(a) * 14); } edge(3);
  }
  /* (b) corpo do piloto; chamado dentro do mundo, antes do piloto, para ficar atrás dele. */
  function draw(c, run, b) {
    if (!run.themes || run.held) return;
    c.save(); c.translate(b.x, b.y); c.rotate(b.a); c.lineCap = c.lineJoin = 'round';
    if (run.themes.springs && run.springT > 0) {                   // a mola abre no toque e recolhe
      const h = 16 + 30 * Math.sin(Math.min(1, run.springT / 0.45) * Math.PI);
      coil(c, -26, 26, h); coil(c, 26, 26, h);
    }
    if (run.themes.cannon && run.roofT > 0) {                      // só aparece no tiro: salta para fora, dá o coice e some
      const q = 1 - run.roofT / CCR.ROOF.show, size = q < 0.15 ? q / 0.15 * 1.2 : q > 0.75 ? (1 - q) / 0.25 : 1;
      c.translate(-44, -40); c.scale(size, size); mortar(c, q < 0.45 ? (1 - q / 0.45) * 12 : 0, false, run.t);
    }
    c.restore();
  }
  CCR.themeArt = { draw };
})(typeof globalThis !== 'undefined' ? globalThis : window);
