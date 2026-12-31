/* heist-art.js — desenho do assalto: a bilheteria, o caminhão de sorvete blindado do Sr. Casquinha
   (personagem próprio do jogo) e as coisas que ele larga na pista. */
(function (root) {
  'use strict';
  const CCR = root.CCR, S = CCR.heist.SIZE;
  const { TAU, clamp } = CCR.math;
  const { INK, dot, oval, outline, line, rrect, starPath } = CCR.sprites;
  const { stamp } = CCR.props;
  const CREAM = '#fff1d0', RED = '#ff2338', YELLOW = '#ffc629', TEAL = '#17c3b2', PINK = '#ff4f9a', MINT = '#9ff0d8', PURPLE = '#7a3df0';

  function label(c, text, x, y, size, col) { c.font = `800 ${size}px Grandstander, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = INK; c.strokeText(text, x, y); c.fillStyle = col; c.fillText(text, x, y); }
  function bag(c, x, y, r, rot) { c.save(); c.translate(x, y); c.rotate(rot); oval(c, 0, 4, r + 2.5, r * 1.1 + 2.5, 0, INK); oval(c, 0, 4, r, r * 1.1, 0, '#d9a86c'); rrect(c, -r * 0.45, -r - 6, r * 0.9, 8, 3); c.fillStyle = '#b86a2b'; c.fill(); outline(c, 2.4); label(c, '$', 0, 6, r, YELLOW); c.restore(); }

  function booth(c, H) {
    oval(c, 0, -3, 78, 10, 0, 'rgba(43,16,54,.25)');
    rrect(c, -58, -150, 116, 150, 8); c.fillStyle = PURPLE; c.fill(); outline(c, 3.8);
    for (let i = 0; i < 5; i++) { const x0 = -70 + i * 28; c.beginPath(); c.moveTo(x0, -176); c.lineTo(x0 + 28, -176); c.lineTo(x0 + 28, -152); c.quadraticCurveTo(x0 + 14, -138, x0, -152); c.closePath(); c.fillStyle = i & 1 ? CREAM : RED; c.fill(); outline(c, 3); }
    rrect(c, -52, -212, 104, 30, 8); c.fillStyle = YELLOW; c.fill(); outline(c, 3.2); label(c, 'BILHETERIA', 0, -197, 15, CREAM);
    rrect(c, -34, -122, 68, 52, 6); c.fillStyle = H.s === 'wait' ? '#bfe9ff' : '#2b1036'; c.fill(); outline(c, 3.2);
    if (H.s !== 'wait') for (const l of [[-30, -116, -6, -96, -22, -78], [28, -118, 8, -100, 24, -82]]) { c.beginPath(); c.moveTo(l[0], l[1]); c.lineTo(l[2], l[3]); c.lineTo(l[4], l[5]); c.lineWidth = 3; c.strokeStyle = '#fff'; c.stroke(); }
    rrect(c, -44, -68, 88, 12, 4); c.fillStyle = CREAM; c.fill(); outline(c, 3);
    if (H.broke) { bag(c, -46, -20, 15, -0.3); bag(c, 40, -16, 13, 0.4); for (let i = 0; i < 6; i++) dot(c, -30 + i * 14, -6 - (i % 2) * 5, 5, YELLOW); }
  }

  /* O Sr. Casquinha: cartola listrada, máscara, monóculo e bigodinho. */
  function villain(c, t) {
    dot(c, 0, 0, 23, INK); dot(c, 0, 0, 20, '#ffe0c2'); rrect(c, -20, -11, 40, 13, 6); c.fillStyle = PURPLE; c.fill(); outline(c, 2.4);
    for (const x of [-8, 8]) { dot(c, x, -5, 4.6, '#fff'); dot(c, x + 1.4, -5, 2.2, INK); } c.beginPath(); c.arc(8, -5, 8, 0, TAU); c.lineWidth = 2.4; c.strokeStyle = YELLOW; c.stroke(); line(c, 16, -3, 19, 14, 1.6, YELLOW);
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0, 8); c.quadraticCurveTo(s * 10, 14, s * 17, 4); c.lineWidth = 3.6; c.strokeStyle = INK; c.stroke(); }
    const bob = Math.sin(t * 9) * 1.5; rrect(c, -16, -52 + bob, 32, 32, 4); c.fillStyle = CREAM; c.fill(); c.save(); c.clip(); c.fillStyle = TEAL; for (let i = 0; i < 4; i++) c.fillRect(-16 + i * 10, -54 + bob, 5, 36); c.restore(); rrect(c, -16, -52 + bob, 32, 32, 4); outline(c, 3); rrect(c, -25, -23 + bob, 50, 7, 3); c.fillStyle = INK; c.fill();
  }
  /* Um carrinho para cada doce: cor da lataria, da faixa e do letreiro. */
  const CART = { sorvete: ['#ff8a1f', CREAM, 'SORVETE', '#ff8a1f'], churros: [TEAL, YELLOW, 'CHURROS', '#c8752c'], algodao: ['#ff9ccb', PURPLE, 'ALGODÃO', PINK] };
  /* O doce gigante no teto. */
  function treat(c, k) {
    if (k === 'churros') {
      for (const [x, a] of [[-58, -0.35], [-35, 0], [-12, 0.35]]) { c.save(); c.translate(x, -140); c.rotate(a); rrect(c, -9, -74, 18, 78, 9); c.fillStyle = '#c8752c'; c.fill(); outline(c, 3.4); for (let i = 0; i < 4; i++) line(c, -7, -58 + i * 16, 7, -66 + i * 16, 2.6, '#8a4a16'); oval(c, 0, -72, 9, 8, 0, INK); oval(c, 0, -72, 6.5, 5.5, 0, '#5a2d12'); c.restore(); }
    } else if (k === 'algodao') {
      line(c, -35, -138, -35, -168, 9, INK); line(c, -35, -138, -35, -168, 4.4, CREAM); const puffs = [[-35, -190, 27], [-60, -178, 18], [-10, -178, 18], [-50, -206, 17], [-20, -206, 17]];
      for (const [x, y, r] of puffs) dot(c, x, y, r + 3.4, INK); for (const [x, y, r] of puffs) dot(c, x, y, r, '#ffd1e8'); dot(c, -43, -200, 7, '#fff');
    } else {
      c.beginPath(); c.moveTo(-52, -172); c.lineTo(-18, -172); c.lineTo(-35, -140); c.closePath(); c.fillStyle = '#d9a86c'; c.fill(); outline(c, 3);
      for (const [x, y, r, col] of [[-46, -180, 15, PINK], [-24, -180, 15, MINT], [-35, -198, 16, CREAM]]) { dot(c, x, y, r + 3, INK); dot(c, x, y, r, col); } dot(c, -35, -216, 7, INK); dot(c, -35, -216, 4.6, RED);
    }
  }
  function truck(c, H, t) {
    const kind = CCR.heist.CARTS[H.cart], [body, band, name, ink] = CART[kind];
    const hurt = H.cd > 0.5 ? Math.sin(t * 70) * 5 : 0, spin = H.tx / 17;
    oval(c, 0, -2, 118, 11, 0, 'rgba(43,16,54,.25)'); c.translate(hurt, Math.abs(Math.sin(t * 17)) * -3);
    c.beginPath(); c.moveTo(-108, -24); c.lineTo(-108, -128); c.quadraticCurveTo(-108, -140, -96, -140); c.lineTo(40, -140); c.lineTo(40, -112); c.lineTo(78, -112); c.quadraticCurveTo(108, -86, 110, -54); c.lineTo(110, -24); c.closePath();
    c.fillStyle = body; c.fill(); c.save(); c.clip(); c.fillStyle = band; c.fillRect(-112, -62, 228, 18); c.restore(); outline(c, 4);
    for (let i = 0; i < 8; i++) { dot(c, -98 + i * 19, -132, 3.2, INK); dot(c, -98 + i * 19, -34, 3.2, INK); }               // rebites da blindagem
    rrect(c, -90, -120, 96, 46, 8); c.fillStyle = CREAM; c.fill(); outline(c, 3); label(c, name, -42, -97, 17, ink);
    rrect(c, 46, -106, 42, 40, 8); c.fillStyle = '#bfe9ff'; c.fill(); outline(c, 3);
    c.save(); c.translate(66, -84); c.scale(0.78, 0.78); villain(c, t); c.restore();
    treat(c, kind);
    for (const x of [-72, 70]) { dot(c, x, -22, 24, INK); dot(c, x, -22, 17, '#4b2a66'); dot(c, x, -22, 7, YELLOW); for (let k = 0; k < 2; k++) { const a = spin + k * Math.PI / 2; line(c, x - Math.cos(a) * 14, -22 - Math.sin(a) * 14, x + Math.cos(a) * 14, -22 + Math.sin(a) * 14, 2.6, INK); } }
    for (let i = 0; i <= H.hits; i++) { const p = (t * 1.4 + i * 0.37) % 1; if (i < H.hits || i === 0) bag(c, -118 - p * 90, -70 + p * 62, 11, p * 7); }
    for (let i = 0; i < 3; i++) dot(c, -126 - i * 22 - (t * 90 % 22), -30 - i * 4, 8 + i * 3, 'rgba(255,241,208,.8)');
  }
  /* Vencido: o caminhão desmonta e chove dinheiro. */
  function wreck(c, H) {
    const a = H.t; if (a > 2.6) return;
    const [body, band] = CART[CCR.heist.CARTS[H.cart]], bits = [body, band, CREAM, '#4b2a66', YELLOW];
    for (let i = 0; i < 18; i++) { const d = (i - 8.5) / 8.5, f = Math.min(a, 1 + (i % 3) * 0.1), x = d * (60 + 300 * f), y = Math.min(-8, -80 - (380 + (i % 5) * 70) * f + 700 * f * f); c.save(); c.translate(x, y); c.rotate(i + f * 6 * d); if (i % 3 === 0) bag(c, 0, 0, 14, 0); else { rrect(c, -18, -9, 36, 18, 5); c.fillStyle = bits[i % 5]; c.fill(); outline(c, 3); } c.restore(); }
    for (let i = 0; i < 7; i++) { const q = clamp(a / 0.9 + i * 0.04, 0, 1); c.globalAlpha = (1 - q) * 0.9; dot(c, (i - 3) * 36 * (1 + q), -50 - q * 60, 22 + q * 30, i & 1 ? '#ffe9a8' : CREAM); } c.globalAlpha = 1;
  }
  function prop(c, p, run, t) {
    if (!p.on && p.t > 1.2) return;
    const a = p.on ? 0 : p.t; c.save(); c.translate(p.x + p.vx * a, run.terrain.base(p.x) + p.vy * a + 900 * a * a);
    c.translate(0, -S[p.k].h / 2); c.rotate(p.on ? (p.k === 'pin' ? Math.sin(t * 2 + p.x) * 0.04 : 0) : a * 9); c.translate(0, S[p.k].h / 2);
    if (p.k === 'pin') { oval(c, 0, -34, 24, 36, 0, INK); dot(c, 0, -84, 17, INK); oval(c, 0, -34, 20, 32, 0, CREAM); rrect(c, -9, -76, 18, 20, 4); c.fillStyle = CREAM; c.fill(); dot(c, 0, -84, 13, CREAM); line(c, -10, -66, 10, -66, 6, RED); line(c, -12, -56, 12, -56, 4, RED); }
    else if (p.k === 'barrel') { c.translate(0, -34); stamp(c, 'barrel', 0.5, 0.5, 1.05); starPath(c, 12, -40, 8 + Math.sin(t * 29) * 2, 0.42, t * 5, 6); c.fillStyle = '#ffe680'; c.fill(); }
    else { c.beginPath(); c.moveTo(-74, 0); c.lineTo(0, -92); c.lineTo(74, 0); c.closePath(); c.fillStyle = CREAM; c.fill(); c.save(); c.clip(); c.fillStyle = RED; for (let i = -3; i < 4; i += 2) { c.beginPath(); c.moveTo(0, -92); c.lineTo(i * 24 - 12, 0); c.lineTo(i * 24 + 12, 0); c.fill(); } c.restore(); c.beginPath(); c.moveTo(-74, 0); c.lineTo(0, -92); c.lineTo(74, 0); c.closePath(); outline(c, 3.6); line(c, 0, -92, 0, -116, 4, INK); c.beginPath(); c.moveTo(0, -116); c.lineTo(24, -108); c.lineTo(0, -102); c.closePath(); c.fillStyle = TEAL; c.fill(); outline(c, 2.4); }
    c.restore();
  }

  function draw(c, run, v, t) {
    const H = run.heist; if (!H) return;
    const seen = (x, m) => x > v.left - m && x < v.right + m;
    if (seen(H.x, 140)) { c.save(); c.translate(H.x, run.terrain.base(H.x)); booth(c, H); c.restore(); }
    for (const p of H.props) if (seen(p.x + (p.on ? 0 : p.vx * p.t), 120)) prop(c, p, run, t);
    if (H.s === 'wait') return;
    if (seen(H.tx, 420)) { c.save(); c.translate(H.tx, run.terrain.base(H.tx) - run.terrain.leap(H.tx)); if (H.s === 'won') wreck(c, H); else { c.rotate(Math.atan(run.terrain.baseSlope(H.tx))); truck(c, H, t); } c.restore(); }
    if (H.s === 'chase' && H.tx > v.right + 60) {                      // fora da tela: seta na beirada dizendo onde ele está
      const k = 1 / v.z, y = clamp(run.terrain.base(H.tx) - 90, v.top + 220 * k, v.bottom - 190 * k);
      c.save(); c.translate(v.right - 34 * k + Math.sin(t * 8) * 4 * k, y); c.scale(k, k);
      c.beginPath(); c.moveTo(22, 0); c.lineTo(0, -20); c.lineTo(0, -9); c.lineTo(-24, -9); c.lineTo(-24, 9); c.lineTo(0, 9); c.lineTo(0, 20); c.closePath(); c.fillStyle = YELLOW; c.fill(); outline(c, 3.4);
      label(c, `${H.hits}/${CCR.CFG.HEIST.hits}`, -44, 0, 18, CREAM); c.restore();
    }
  }
  CCR.heistArt = { draw };
})(typeof globalThis !== 'undefined' ? globalThis : window);
