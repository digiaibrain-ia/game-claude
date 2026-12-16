'use strict';
/* Renderer25D.js — desenho com profundidade 2.5D. A física é 2D; aqui aplicamos:
   - projeção trapezoidal (topo 86% da largura, base 100%) simulando mesa inclinada;
   - sombras projetadas (+6px X, +10px Y); a altura z (rampa, voo do canhão) afasta a sombra e aumenta a bola;
   - rampas desenhadas como aqueduto dourado sobre colunas, com canal de lápis-lazúli;
   - gradientes radiais, brilho especular e glow nos itens ativados. */

const TAU = Math.PI * 2;
const PEG_PAL = {
  blue:   ['#3f7dff', '#cfe4ff', '#081e6e'],
  orange: ['#ff8a12', '#ffe3b0', '#6e2500'],
  green:  ['#23d16a', '#d8ffe6', '#043c18'],
  purple: ['#c15bff', '#f6e6ff', '#330a66']
};
/* redesenho visual: elementos maiores na tela (sem mexer no raio de colisão/física, só no desenho) */
const VSCALE = 1.32;
/* um acento de cor por fase, pra cada mesa ter sua própria cara (sem trocar a moldura do templo) */
const PHASE_ACCENT = [
  '#e3ab57', '#ffb347', '#2e8b8b', '#b5651d', '#c9a227',
  '#36c7c7', '#2fae60', '#7b4fa0', '#4a6fa5', '#2d7dd2',
  '#1f9d6e', '#3b2e7a', '#d6579b', '#d4af37', '#1f8a8c',
  '#4a3267', '#3aa6a6', '#a67c3d', '#5b6b7a', '#a6321f'
];
function hexToRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function mixRgba(h1, h2, t, a) {
  const c1 = hexToRgb(h1), c2 = hexToRgb(h2);
  const r = c1.map((v, i) => Math.round(v + (c2[i] - v) * t));
  return `rgba(${r[0]},${r[1]},${r[2]},${a})`;
}

function makeSprite(size, fn) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  fn(c.getContext('2d'), size);
  return c;
}

class Renderer25D {
  constructor(canvas, game) {
    this.cv = canvas; this.c = canvas.getContext('2d'); this.game = game;
    this.bg = document.createElement('canvas');
    this.buildSprites();
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  /* ---------- geometria ---------- */
  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 3);
    const w = window.innerWidth, h = window.innerHeight;
    this.cv.style.width = w + 'px'; this.cv.style.height = h + 'px';
    this.cv.width = Math.round(w * this.dpr); this.cv.height = Math.round(h * this.dpr);
    this.k = Math.min(w / TABLE.W, h / TABLE.H);
    this.ox = (w - TABLE.W * this.k) / 2; this.oy = (h - TABLE.H * this.k) / 2;
    this.buildBackground();
  }
  setLogical(c) {                      // marco B4: "suco" — tremor de tela leve enquanto g.shakeT > 0
    const m = (this.game && this.game.shakeT) || 0;
    const jx = m ? (Math.random() - 0.5) * 2 * m : 0, jy = m ? (Math.random() - 0.5) * 2 * m : 0;
    c.setTransform(this.dpr * this.k, 0, 0, this.dpr * this.k, this.dpr * (this.ox + jx), this.dpr * (this.oy + jy));
  }
  s(y) { const t = Math.max(0, Math.min(1, (y - TABLE.T) / (TABLE.H - TABLE.T))); return 0.86 + 0.14 * t; }
  P(x, y) { return [270 + (x - 270) * this.s(y), y]; }
  /* tela -> coordenadas da física (inverso da projeção) */
  toLogical(clientX, clientY) {
    const r = this.cv.getBoundingClientRect();
    const sx = (clientX - r.left - this.ox) / this.k, sy = (clientY - r.top - this.oy) / this.k;
    return [270 + (sx - 270) / this.s(sy), sy];
  }
  /* tela -> espaço "achatado" da mesa (sem a distorção trapezoidal): usado pela UI (HUD, telas, DEV) */
  toRaw(clientX, clientY) {
    const r = this.cv.getBoundingClientRect();
    return [(clientX - r.left - this.ox) / this.k, (clientY - r.top - this.oy) / this.k];
  }
  poly(c, pts) { c.beginPath(); pts.forEach((p, i) => { const q = this.P(p[0], p[1]); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }); c.closePath(); }

  /* ---------- sprites pré-renderizados (pinos e bola) ---------- */
  buildSprites() {
    const sp = { peg: {}, pegHit: {} };
    for (const t in PEG_PAL) {
      for (const hit of [false, true]) {
        const pal = PEG_PAL[t];
        (hit ? sp.pegHit : sp.peg)[t] = makeSprite(64, (c, S) => {
          const m = S / 2;
          let g = c.createRadialGradient(m - 8, m - 9, 2, m, m, m);       // aro dourado facetado
          g.addColorStop(0, '#fff6c9'); g.addColorStop(0.55, '#e0ab35'); g.addColorStop(1, '#4a2f00');
          c.fillStyle = g; c.beginPath(); c.arc(m, m, m - 1, 0, TAU); c.fill();
          c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 1.2;     // aro interno (bisel)
          c.beginPath(); c.arc(m, m, m - 4, 0, TAU); c.stroke();
          g = c.createRadialGradient(m - 9, m - 10, 2, m, m, 26);          // miolo colorido (gema)
          g.addColorStop(0, pal[1]); g.addColorStop(0.4, pal[0]); g.addColorStop(0.8, pal[2]); g.addColorStop(1, pal[2]);
          c.fillStyle = g; c.beginPath(); c.arc(m, m, 25, 0, TAU); c.fill();
          if (hit) { c.fillStyle = 'rgba(255,255,255,0.55)'; c.beginPath(); c.arc(m, m, 25, 0, TAU); c.fill(); }
          // facetas: linhas sutis cruzando a gema, como um corte lapidado
          c.strokeStyle = 'rgba(255,255,255,0.18)'; c.lineWidth = 1;
          for (const a of [0.5, 2.0, 3.6]) { c.beginPath(); c.moveTo(m, m); c.lineTo(m + Math.cos(a) * 24, m + Math.sin(a) * 24); c.stroke(); }
          c.fillStyle = 'rgba(255,255,255,0.9)';                          // brilho especular principal
          c.beginPath(); c.ellipse(m - 9, m - 11, 7, 4, -0.7, 0, TAU); c.fill();
          c.fillStyle = 'rgba(255,255,255,0.6)';                          // brilho secundário (faceta)
          c.beginPath(); c.arc(m + 7, m + 9, 2.4, 0, TAU); c.fill();
        });
      }
    }
    sp.ball = makeSprite(64, (c, S) => {
      const m = S / 2, g = c.createRadialGradient(m - 10, m - 11, 2, m, m, m);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#d8e0ee'); g.addColorStop(0.8, '#5f6f8c'); g.addColorStop(1, '#2a3550');
      c.fillStyle = g; c.beginPath(); c.arc(m, m, m - 1, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.9)'; c.beginPath(); c.ellipse(m - 10, m - 12, 8, 5, -0.7, 0, TAU); c.fill();
    });
    sp.glow = makeSprite(64, (c, S) => {
      const g = c.createRadialGradient(S / 2, S / 2, 2, S / 2, S / 2, S / 2);
      g.addColorStop(0, 'rgba(255,240,170,0.95)'); g.addColorStop(1, 'rgba(255,200,60,0)');
      c.fillStyle = g; c.fillRect(0, 0, S, S);
    });
    this.sp = sp;
  }

  /* ---------- fundo estático (templo de arenito) ---------- */
  ankh(c, x, y, sz) {
    const p = this.P(x, y), k = this.s(y);
    c.save(); c.translate(p[0], p[1]); c.scale(k, k);
    c.beginPath(); c.ellipse(0, -sz * 0.6, sz * 0.35, sz * 0.45, 0, 0, TAU);
    c.moveTo(0, -sz * 0.15); c.lineTo(0, sz * 0.9); c.moveTo(-sz * 0.5, sz * 0.15); c.lineTo(sz * 0.5, sz * 0.15);
    c.stroke(); c.restore();
  }

  buildBackground(accent) {
    this._accent = accent = accent || this._accent || PHASE_ACCENT[0];
    const bg = this.bg; bg.width = this.cv.width; bg.height = this.cv.height;
    const c = bg.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    const out = c.createLinearGradient(0, 0, 0, bg.height);
    out.addColorStop(0, '#3a1f06'); out.addColorStop(1, '#170d03');
    c.fillStyle = out; c.fillRect(0, 0, bg.width, bg.height);
    this.setLogical(c);
    const { L, R, T, H } = TABLE;

    // piso de arenito (paleta mais quente e saturada), com um acento de cor próprio de cada fase
    const g = c.createLinearGradient(0, T, 0, H);
    g.addColorStop(0, mixRgba('#c2893a', accent, 0.35, 1)); g.addColorStop(0.55, mixRgba('#e3ab57', accent, 0.4, 1));
    g.addColorStop(1, mixRgba('#f2c478', accent, 0.3, 1));
    this.poly(c, [[L, T], [R, T], [R, H], [L, H]]);
    c.fillStyle = g; c.fill();
    c.save(); c.clip();

    // blocos de pedra (linhas em perspectiva)
    c.strokeStyle = 'rgba(70,45,15,0.28)'; c.lineWidth = 2;
    for (let y = T + 24; y < H; y += 48) { const a = this.P(L, y), b = this.P(R, y); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
    for (let x = L; x <= R; x += 60) { const a = this.P(x, T), b = this.P(x, H); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }

    // disco solar e pirâmides ao fundo
    const sp = this.P(270, 300);
    const sg = c.createRadialGradient(sp[0], sp[1], 10, sp[0], sp[1], 170);
    sg.addColorStop(0, mixRgba('#ffe18c', accent, 0.35, 0.35)); sg.addColorStop(1, mixRgba('#ffe18c', accent, 0.35, 0));
    c.fillStyle = sg; c.beginPath(); c.arc(sp[0], sp[1], 170, 0, TAU); c.fill();
    c.fillStyle = 'rgba(80,50,10,0.10)';
    this.poly(c, [[60, 940], [150, 790], [240, 940]]); c.fill();
    this.poly(c, [[300, 940], [400, 760], [500, 940]]); c.fill();

    // hieróglifos (ankhs) e ondas do Nilo
    c.strokeStyle = 'rgba(80,50,10,0.22)'; c.lineWidth = 5; c.lineCap = 'round';
    [[70, 620], [470, 620], [70, 700], [470, 700], [270, 640]].forEach(p => this.ankh(c, p[0], p[1], 22));
    c.lineWidth = 3;
    for (let y = 760; y < 900; y += 26) {
      c.beginPath();
      for (let x = L; x <= R; x += 12) { const q = this.P(x, y + Math.sin(x / 22) * 5); x === L ? c.moveTo(q[0], q[1]) : c.lineTo(q[0], q[1]); }
      c.stroke();
    }
    // vinheta
    const vg = c.createLinearGradient(0, T, 0, H);
    vg.addColorStop(0, 'rgba(0,0,0,0.35)'); vg.addColorStop(0.25, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.12)');
    c.fillStyle = vg; c.fillRect(0, T, TABLE.W, H - T);
    c.restore();

    // moldura dourada
    this.poly(c, [[L, T], [R, T], [R, H + 20], [L, H + 20]]);
    c.lineJoin = 'round';
    c.strokeStyle = '#3a2400'; c.lineWidth = 17; c.stroke();
    c.strokeStyle = '#d9a62f'; c.lineWidth = 12; c.stroke();
    c.strokeStyle = '#ffe9a0'; c.lineWidth = 3; c.stroke();

    // relevo esculpido: pequenos hieróglifos entalhados correndo pela moldura lateral
    c.save(); c.lineCap = 'round';
    for (const x of [L, R]) {
      for (let y = T + 30; y < H; y += 26) {
        const a = this.P(x, y), k = this.s(y);
        c.strokeStyle = 'rgba(70,45,10,0.55)'; c.lineWidth = 2.4 * k;
        c.beginPath(); c.moveTo(a[0], a[1] - 7 * k); c.lineTo(a[0], a[1] + 7 * k); c.stroke();
        c.strokeStyle = 'rgba(255,233,160,0.3)'; c.lineWidth = 1 * k;
        c.beginPath(); c.moveTo(a[0] - 1, a[1] - 6 * k); c.lineTo(a[0] - 1, a[1] + 6 * k); c.stroke();
      }
    }
    c.restore();
  }

  /* ---------- frame ---------- */
  render() {
    const c = this.c, g = this.game;
    if (this._bgPhase !== g.levelIdx) {                 // cada fase com seu próprio acento de cor no fundo
      this._bgPhase = g.levelIdx;
      this.buildBackground(PHASE_ACCENT[g.levelIdx % PHASE_ACCENT.length]);
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(this.bg, 0, 0);
    this.setLogical(c);

    this.drawTable(c, g);
    this.drawLauncher(c, g);
    this.drawPegs(c, g);
    this.drawFlippers(c, g);
    this.drawPots(c, g);
    this.drawBottom(c, g);
    this.drawBalls(c, g, false);          // bolas na mesa passam por baixo da rampa
    this.drawTracks(c, g);
    this.drawBalls(c, g, true);           // bolas na rampa ou voando
    this.drawEffects(c, g);
    this.drawHUD(c, g);
    this.drawOverlay(c, g);
    this.drawTiltUI(c, g);
    this.drawDevUI(c, g);
  }

  circ(c, x, y, r) { const p = this.P(x, y); c.arc(p[0], p[1], r * this.s(y), 0, TAU); }
  /* retângulo de cantos redondos (sem depender de ctx.roundRect, que celulares antigos não têm) */
  rr(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  glowAt(c, x, y, size, alpha) {
    if (alpha <= 0) return;
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, alpha);
    c.drawImage(this.sp.glow, x - size / 2, y - size / 2, size, size);
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }
  /* Altura z (px) -> deslocamento da sombra, escala e opacidade da sombra (efeito limitado a 120 px) */
  elev(z) {
    const q = Math.min(Math.max(z || 0, 0), 120);
    return { dx: 6 + q / 3, dy: 10 + q * 0.58, k: 1 + q / 200, a: Math.max(0.2, 0.3 * (1 - q / 240)) };
  }

  /* bumpers, slingshots, kickers, rollovers e os elementos do marco B1 que ficam no nível da mesa */
  drawTable(c, g) {
    // sombras
    c.fillStyle = 'rgba(0,0,0,0.28)';
    for (const b of g.bumpers) { c.beginPath(); this.circ(c, b.x + 6, b.y + 10, b.r * VSCALE); c.fill(); }
    for (const s of g.slings) { this.poly(c, [s.a, s.c, s.b].map(p => [p[0] + 6, p[1] + 10])); c.fill(); }

    // kickers (cavernas) e os kickers de saída abaixo das palhetas (marco B2)
    for (const k of g.kickers.concat(g.exitKickers)) {
      const p = this.P(k.x, k.y), r = k.r * this.s(k.y);
      c.fillStyle = '#2b1a05'; c.beginPath(); c.arc(p[0], p[1], r, 0, TAU); c.fill();
      c.lineWidth = 4; c.strokeStyle = k.glow > 0 ? '#fff1a8' : '#c99a2e'; c.stroke();
      if (k.glow > 0) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = k.glow; c.drawImage(this.sp.glow, p[0] - r * 2.2, p[1] - r * 2.2, r * 4.4, r * 4.4); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
    }
    // slingshots
    for (const s of g.slings) {
      this.poly(c, [s.a, s.c, s.b]);
      const gr = c.createLinearGradient(s.a[0], s.a[1], s.c[0], s.c[1]);
      gr.addColorStop(0, '#7a5314'); gr.addColorStop(1, '#3d2704');
      c.fillStyle = gr; c.fill();
      const a = this.P(s.a[0], s.a[1]), d = this.P(s.c[0], s.c[1]);
      c.lineCap = 'round'; c.lineWidth = 8; c.strokeStyle = '#8a5f12'; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(d[0], d[1]); c.stroke();
      c.lineWidth = 5; c.strokeStyle = s.flash > 0 ? '#fffbe0' : '#f1c453'; c.stroke();
    }
    // bumpers (cogumelos)
    for (const b of g.bumpers) {
      const p = this.P(b.x, b.y), sc = this.s(b.y), r = b.r * sc * VSCALE * (1 + 0.25 * b.pulse);
      let gr = c.createRadialGradient(p[0] - r * 0.35, p[1] - r * 0.4, 2, p[0], p[1], r);
      gr.addColorStop(0, '#fff3b8'); gr.addColorStop(0.55, '#d9a62f'); gr.addColorStop(1, '#6a4500');
      c.fillStyle = gr; c.beginPath(); c.arc(p[0], p[1], r, 0, TAU); c.fill();
      gr = c.createRadialGradient(p[0] - r * 0.25, p[1] - r * 0.3, 1, p[0], p[1], r * 0.65);
      gr.addColorStop(0, b.pulse > 0 ? '#ffffff' : '#ff9d5c'); gr.addColorStop(1, b.pulse > 0 ? '#ffd86b' : '#b02a0a');
      c.fillStyle = gr; c.beginPath(); c.arc(p[0], p[1], r * 0.65, 0, TAU); c.fill();
      if (b.pulse > 0) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = b.pulse; c.drawImage(this.sp.glow, p[0] - r * 2, p[1] - r * 2, r * 4, r * 4); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
    }
    // rollovers (sóis do topo)
    for (const r of g.rollovers) {
      const p = this.P(r.x, r.y), rr = 9 * this.s(r.y);
      c.fillStyle = r.lit ? '#ffe36b' : '#3a2606'; c.strokeStyle = '#c99a2e'; c.lineWidth = 3;
      c.beginPath(); c.arc(p[0], p[1], rr, 0, TAU); c.fill(); c.stroke();
      if (r.lit || r.flash > 0) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = r.lit ? 0.8 : r.flash; c.drawImage(this.sp.glow, p[0] - rr * 3, p[1] - rr * 3, rr * 6, rr * 6); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
    }
    this.drawReturnLane(c, g);
    for (const sp of g.spinners) this.drawSpinner(c, sp);
    for (const r of g.rubbers) this.drawRubber(c, r);
    for (const pt of g.portals) this.drawPortal(c, g, pt);
    for (const m of g.magnets) this.drawMagnet(c, g, m);
    for (const bk of g.dropBanks) this.drawDropBank(c, bk);
    for (const cn of g.cannons) this.drawCannon(c, g, cn);
  }

  /* Pista de retorno do salva-bola (B2): canaleta estreita na moldura esquerda; brilha enquanto uma bola sobe. */
  drawReturnLane(c, g) {
    const pts = g.returnLane.path.pts, busy = g.balls.some(b => b.lift || b.parked);
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); pts.forEach((p, i) => { const q = this.P(p[0], p[1]); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); });
    c.strokeStyle = '#2b1a05'; c.lineWidth = 9; c.stroke();
    c.strokeStyle = busy ? '#ffd86b' : '#8a5f12'; c.lineWidth = 5; c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.3)'; c.lineWidth = 1.4; c.stroke();
  }

  /* Spinner: placa dourada num eixo atravessando a pista; a largura aparente muda com o giro */
  drawSpinner(c, sp) {
    const a = this.P(sp.a[0], sp.a[1]), b = this.P(sp.b[0], sp.b[1]);
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    const cs = Math.cos(sp.angle), w = 1 + 6 * Math.abs(cs);
    const p0 = [a[0] + dx * 0.12, a[1] + dy * 0.12], p1 = [a[0] + dx * 0.88, a[1] + dy * 0.88];
    c.lineCap = 'round'; c.strokeStyle = '#4a2f00'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
    c.beginPath();
    c.moveTo(p0[0] + nx * w, p0[1] + ny * w); c.lineTo(p1[0] + nx * w, p1[1] + ny * w);
    c.lineTo(p1[0] - nx * w, p1[1] - ny * w); c.lineTo(p0[0] - nx * w, p0[1] - ny * w); c.closePath();
    c.fillStyle = cs > 0 ? '#f1c453' : '#8a5f12'; c.fill();
    c.strokeStyle = '#4a2f00'; c.lineWidth = 1.5; c.stroke();
    for (const q of [a, b]) { c.fillStyle = '#4a2f00'; c.beginPath(); c.arc(q[0], q[1], 4, 0, TAU); c.fill(); }
  }

  /* Borracha: faixa preta entre dois postes dourados; pisca ao rebater */
  drawRubber(c, r) {
    const a = this.P(r.a[0], r.a[1]), b = this.P(r.b[0], r.b[1]), k = this.s((r.a[1] + r.b[1]) / 2);
    c.lineCap = 'round';
    c.strokeStyle = 'rgba(0,0,0,0.28)'; c.lineWidth = 10 * k;
    c.beginPath(); c.moveTo(a[0] + 5, a[1] + 8); c.lineTo(b[0] + 5, b[1] + 8); c.stroke();
    c.strokeStyle = r.flash > 0 ? '#fffbe0' : '#1a120a'; c.lineWidth = 9 * k;
    c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.2)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(a[0], a[1] - 2.5 * k); c.lineTo(b[0], b[1] - 2.5 * k); c.stroke();
    for (const q of [a, b]) {
      c.fillStyle = '#d9a62f'; c.beginPath(); c.arc(q[0], q[1], 6 * k, 0, TAU); c.fill();
      c.strokeStyle = '#4a2f00'; c.lineWidth = 2; c.stroke();
    }
  }

  /* Portal: poço de lápis-lazúli com ondas (entrada) e anel com seta (saída) */
  drawPortal(c, g, pt) {
    const A = this.P(pt.a.x, pt.a.y), r = pt.a.r * this.s(pt.a.y);
    const gr = c.createRadialGradient(A[0], A[1], 1, A[0], A[1], r + 3);
    gr.addColorStop(0, '#050d1f'); gr.addColorStop(0.62, '#1f4fa8'); gr.addColorStop(1, '#9fe8ff');
    c.fillStyle = gr; c.beginPath(); c.arc(A[0], A[1], r + 3, 0, TAU); c.fill();
    c.lineWidth = 3; c.strokeStyle = '#c99a2e'; c.stroke();
    c.strokeStyle = 'rgba(159,232,255,0.75)'; c.lineWidth = 1.6; c.lineCap = 'round';
    for (let i = 0; i < 2; i++) {
      const a0 = g.time * 2.2 + i * Math.PI;
      c.beginPath(); c.arc(A[0], A[1], r * (0.42 + 0.26 * i), a0, a0 + 2.1); c.stroke();
    }
    const B = this.P(pt.b.x, pt.b.y), rb = 11 * this.s(pt.b.y);
    c.fillStyle = 'rgba(31,79,168,0.35)'; c.beginPath(); c.arc(B[0], B[1], rb, 0, TAU); c.fill();
    c.lineWidth = 2.5; c.strokeStyle = '#c99a2e'; c.stroke();
    c.save(); c.translate(B[0], B[1]); c.rotate(pt.b.angle);
    c.fillStyle = '#9fe8ff'; c.beginPath(); c.moveTo(rb + 8, 0); c.lineTo(rb, -5); c.lineTo(rb, 5); c.closePath(); c.fill();
    c.restore();
    if (pt.flash > 0) { this.glowAt(c, A[0], A[1], r * 5, pt.flash); this.glowAt(c, B[0], B[1], rb * 5, pt.flash); }
  }

  /* Magneto "Olho de Hórus": disco de faiança turquesa; o campo pontilhado gira só quando está pronto */
  drawMagnet(c, g, m) {
    const p = this.P(m.x, m.y), k = this.s(m.y), ready = m.cool <= 0 && !m.busy;
    if (ready) {
      c.strokeStyle = 'rgba(56,182,168,' + (0.22 + 0.12 * Math.sin(g.time * 3)) + ')';
      c.lineWidth = 2; c.setLineDash([4, 6]); c.lineDashOffset = -g.time * 14;
      c.beginPath(); c.arc(p[0], p[1], m.R * k, 0, TAU); c.stroke();
      c.setLineDash([]); c.lineDashOffset = 0;
    }
    c.save(); c.translate(p[0], p[1]); c.scale(k, k);
    c.fillStyle = 'rgba(0,0,0,0.28)'; c.beginPath(); c.arc(5, 8, 16, 0, TAU); c.fill();
    c.globalAlpha = ready ? 1 : 0.6;
    const gr = c.createRadialGradient(-5, -6, 2, 0, 0, 16);
    gr.addColorStop(0, '#7fe0d0'); gr.addColorStop(0.55, '#1f8a8c'); gr.addColorStop(1, '#0b3d4a');
    c.fillStyle = gr; c.beginPath(); c.arc(0, 0, 15, 0, TAU); c.fill();
    c.lineWidth = 3; c.strokeStyle = '#c99a2e'; c.stroke();
    c.fillStyle = '#fff3d6'; c.beginPath();                                   // olho (amêndoa)
    c.moveTo(-10, 0); c.quadraticCurveTo(0, -8, 10, 0); c.quadraticCurveTo(0, 6, -10, 0); c.fill();
    c.strokeStyle = '#1a1206'; c.lineWidth = 1.6; c.stroke();
    c.fillStyle = '#1f4fa8'; c.beginPath(); c.arc(0, -0.6, 3.4, 0, TAU); c.fill();
    c.fillStyle = '#0b1530'; c.beginPath(); c.arc(0, -0.6, 1.5, 0, TAU); c.fill();
    c.lineWidth = 2; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-11, -6); c.quadraticCurveTo(0, -13, 11, -6); c.stroke();   // sobrancelha
    c.beginPath(); c.moveTo(-3, 4); c.lineTo(-4.5, 11); c.stroke();                      // lágrima
    c.beginPath(); c.moveTo(4, 3.5); c.quadraticCurveTo(10, 9, 4.5, 12); c.stroke();     // espiral
    c.restore();
    if (m.glow > 0) this.glowAt(c, p[0], p[1], 70 * k, m.glow);
  }

  /* Banco de alvos: tabuletas de cornalina em pé; caídas viram uma fenda escura */
  drawDropBank(c, bk) {
    for (const t of bk.targets) {
      const a = this.P(t.x - t.w / 2, t.y), b = this.P(t.x + t.w / 2, t.y), k = this.s(t.y), w = b[0] - a[0];
      if (t.up) {
        const h = 10 * k;
        c.fillStyle = 'rgba(0,0,0,0.28)'; this.rr(c, a[0] + 4, a[1] - h / 2 + 6, w, h, 3); c.fill();
        const gr = c.createLinearGradient(0, a[1] - h / 2, 0, a[1] + h / 2);
        gr.addColorStop(0, '#ff9a6c'); gr.addColorStop(1, '#a3260f');
        c.fillStyle = gr; this.rr(c, a[0], a[1] - h / 2, w, h, 3); c.fill();
        c.strokeStyle = t.flash > 0 ? '#fffbe0' : '#c99a2e'; c.lineWidth = 2; c.stroke();
        c.fillStyle = 'rgba(255,255,255,0.45)'; c.fillRect(a[0] + 4, a[1] - h / 2 + 2, w - 8, 1.6);
      } else {
        c.fillStyle = '#3a2606'; c.fillRect(a[0] + 1, a[1] - 1.5, w - 2, 3);
        if (t.flash > 0) this.glowAt(c, (a[0] + b[0]) / 2, a[1], 40, t.flash);
      }
    }
  }

  /* Canhão lateral: cano de basalto apontado para o pouso; lâmpada de cornalina acesa = carregado */
  /* Ângulo e elevação do cano: ocioso ele varre buscando alvo e sobe/desce devagar; com a bola presa,
     o giro e a subida travam na mira de verdade (calculada em cima do laranja escolhido) enquanto carrega,
     como um canhão de verdade apontando antes de disparar. Puramente visual — não muda `cn.aimAngle`, que é
     a mira real usada no disparo (Cannon.launch, em PinballElements.js). */
  cannonPose(g, cn) {
    const heldBall = cn.busy && g.balls.find(b => b.hold && b.hold.el === cn);
    let targetAngle, targetLift;
    if (heldBall) {
      const prog = Math.min(1, 1 - heldBall.hold.t / cn.hold);
      targetAngle = cn.aimAngle;
      targetLift = 7 * Math.sin(prog * Math.PI);                       // sobe durante a mira, desce ao disparar
    } else if (cn.lit) {
      targetAngle = cn.aimAngle + Math.sin(g.time * 0.8 + cn.x) * 0.45; // varredura ociosa buscando alvo
      targetLift = 2 + 2.5 * Math.sin(g.time * 1.3 + cn.x);
    } else {
      targetAngle = cn.aimAngle; targetLift = 0;
    }
    if (cn._drawAngle === undefined) cn._drawAngle = targetAngle;
    let d = targetAngle - cn._drawAngle;
    while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;       // caminho mais curto do giro
    cn._drawAngle += d * (heldBall ? 0.25 : 0.08);
    cn._drawLift = (cn._drawLift === undefined ? targetLift : cn._drawLift + (targetLift - cn._drawLift) * 0.15);
    return { angle: cn._drawAngle, lift: cn._drawLift };
  }

  drawCannon(c, g, cn) {
    const p = this.P(cn.x, cn.y), k = this.s(cn.y);
    const pose = this.cannonPose(g, cn);
    if (cn.lit) {                                   // seta na pista avisando que o canhão pega a bola
      const z = cn.zone, m = this.P((z[0] + z[1]) / 2, (z[2] + z[3]) / 2);
      c.strokeStyle = 'rgba(255,106,61,' + (0.45 + 0.35 * Math.sin(g.time * 5)) + ')'; c.lineWidth = 3.5; c.lineCap = 'round';
      c.beginPath(); c.moveTo(m[0] - 8, m[1] - 5); c.lineTo(m[0], m[1] + 3); c.lineTo(m[0] + 8, m[1] - 5); c.stroke();
    }
    c.save(); c.translate(p[0], p[1] - pose.lift); c.scale(k, k);
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.arc(6, 10 + pose.lift, 16, 0, TAU); c.fill();
    c.save(); c.rotate(pose.angle);
    c.fillStyle = '#2b1d12'; this.rr(c, 0, -7, 30, 14, 4); c.fill();
    c.fillStyle = '#c99a2e'; c.fillRect(22, -7, 4, 14);
    c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(3, -5, 24, 2.5);
    c.restore();
    const gr = c.createRadialGradient(-4, -5, 2, 0, 0, 15);
    gr.addColorStop(0, '#6a5444'); gr.addColorStop(1, '#1e140c');
    c.fillStyle = gr; c.beginPath(); c.arc(0, 0, 14, 0, TAU); c.fill();
    c.lineWidth = 3; c.strokeStyle = '#c99a2e'; c.stroke();
    c.fillStyle = cn.lit ? '#ff6a3d' : '#3a2606'; c.beginPath(); c.arc(0, 0, 5, 0, TAU); c.fill();
    c.restore();
    if (cn.lit) this.glowAt(c, p[0], p[1] - pose.lift, 46 * k, 0.35 + 0.2 * Math.sin(g.time * 4));
    if (cn.glow > 0) this.glowAt(c, p[0], p[1], 90 * k, cn.glow);
  }

  drawLauncher(c, g) {
    const L = g.launcher, p = this.P(L.x, L.y), k = this.s(L.y);
    c.save(); c.translate(p[0] + 5, p[1] + 9); c.scale(k, k); c.fillStyle = 'rgba(0,0,0,0.28)'; c.beginPath(); c.arc(0, 0, 22, 0, TAU); c.fill(); c.restore();
    c.save(); c.translate(p[0], p[1]); c.scale(k, k);
    // asas do escaravelho
    c.fillStyle = '#1f7a8c'; c.strokeStyle = '#0b3d4a'; c.lineWidth = 3;
    for (const sd of [-1, 1]) { c.beginPath(); c.ellipse(sd * 22, 4, 17, 8, sd * 0.4, 0, TAU); c.fill(); c.stroke(); }
    // cano
    c.save(); c.rotate(g.aim - Math.PI / 2);
    c.fillStyle = '#7a5314'; c.fillRect(-6, 4, 12, 30);
    c.fillStyle = '#f1c453'; c.fillRect(-4, 4, 5, 30);
    c.restore();
    // corpo
    const gr = c.createRadialGradient(-6, -7, 2, 0, 0, 22);
    gr.addColorStop(0, '#fff3b8'); gr.addColorStop(0.5, '#d9a62f'); gr.addColorStop(1, '#6a4500');
    c.fillStyle = gr; c.beginPath(); c.arc(0, 0, 20, 0, TAU); c.fill();
    c.strokeStyle = '#4a2f00'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -18); c.lineTo(0, 18); c.stroke();
    c.restore();
    // linha pontilhada de mira
    if (g.state === 'aim' && g.ballsLeft > 0) {
      for (const q of g.predict()) {
        const pp = this.P(q[0], q[1]);
        c.fillStyle = 'rgba(255,255,255,0.85)'; c.beginPath(); c.arc(pp[0], pp[1], 2.6 * this.s(q[1]), 0, TAU); c.fill();
      }
    }
  }

  drawPegs(c, g) {
    // sombras num único caminho
    c.fillStyle = 'rgba(0,0,0,0.28)'; c.beginPath();
    for (const p of g.pegs) { const q = this.P(p.x + 6, p.y + 10), sr = p.r * this.s(p.y) * VSCALE; c.moveTo(q[0] + sr, q[1]); c.arc(q[0], q[1], sr, 0, TAU); }
    c.fill();
    for (const p of g.pegs) {
      const q = this.P(p.x, p.y), r = p.r * this.s(p.y) * 1.08 * VSCALE, t = p.purple ? 'purple' : p.type;
      c.drawImage((p.hit ? this.sp.pegHit : this.sp.peg)[t], q[0] - r, q[1] - r, r * 2, r * 2);
      if (p.glow > 0.01 || p.hit) {
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, p.hit ? 0.55 + p.glow * 0.4 : p.glow);
        c.drawImage(this.sp.glow, q[0] - r * 2.2, q[1] - r * 2.2, r * 4.4, r * 4.4);
        c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
      } else if (p.purple) {                                  // pino roxo pulsa
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.25 + 0.2 * Math.sin(g.time * 6);
        c.drawImage(this.sp.glow, q[0] - r * 2, q[1] - r * 2, r * 4, r * 4);
        c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
      }
      if (p.spin) {                                           // pino que gira: listras em cruz girando
        c.save(); c.translate(q[0], q[1]); c.rotate(p.rot);
        c.strokeStyle = 'rgba(255,255,255,0.65)'; c.lineWidth = 2; c.lineCap = 'round';
        c.beginPath(); c.moveTo(-r * 0.55, 0); c.lineTo(r * 0.55, 0); c.moveTo(0, -r * 0.55); c.lineTo(0, r * 0.55); c.stroke();
        c.restore();
      }
    }
  }

  drawFlippers(c, g) {
    for (const gd of g.guides) {
      const a = this.P(gd.a[0], gd.a[1]), z = this.P(gd.b[0], gd.b[1]);
      c.lineCap = 'round';
      c.strokeStyle = 'rgba(0,0,0,0.28)'; c.lineWidth = 12; c.beginPath(); c.moveTo(a[0] + 5, a[1] + 9); c.lineTo(z[0] + 5, z[1] + 9); c.stroke();
      c.strokeStyle = '#4a2f00'; c.lineWidth = 12; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(z[0], z[1]); c.stroke();
      c.strokeStyle = '#d9a62f'; c.lineWidth = 7; c.stroke();
    }
    for (const f of g.flippers.concat(g.miniFlippers).concat(g.sideFlippers)) {   // + palhetas laterais verticais
      const a = this.P(f.px, f.py), t = f.pointAt(1, f.angle), z = this.P(t[0], t[1]), k = this.s(f.py);
      const rad = f.rad * VSCALE;      // mais grossa na tela, sem mudar o raio de colisão real (f.rad)
      // sombra
      const sa = this.P(f.px + 6, f.py + 10), sz = this.P(t[0] + 6, t[1] + 10);
      c.lineCap = 'round'; c.strokeStyle = 'rgba(0,0,0,0.28)'; c.lineWidth = rad * 2 * k;
      c.beginPath(); c.moveTo(sa[0], sa[1]); c.lineTo(sz[0], sz[1]); c.stroke();
      // corpo dourado em camadas
      c.strokeStyle = '#4a2f00'; c.lineWidth = (rad * 2 + 5) * k; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(z[0], z[1]); c.stroke();
      c.strokeStyle = f.pressed ? '#ffd86b' : '#d9a62f'; c.lineWidth = rad * 2 * k; c.stroke();
      c.strokeStyle = '#fff3b8'; c.lineWidth = rad * 0.7 * k;
      c.beginPath(); c.moveTo(a[0], a[1] - 3); c.lineTo(z[0], z[1] - 3); c.stroke();
      // pivô
      c.fillStyle = '#4a2f00'; c.beginPath(); c.arc(a[0], a[1], 9 * k * VSCALE, 0, TAU); c.fill();
      c.fillStyle = '#ffe9a0'; c.beginPath(); c.arc(a[0], a[1], 4 * k * VSCALE, 0, TAU); c.fill();
    }
  }

  /* balde de bola grátis ou caldeirões da Extreme Fever */
  /* marco B3: vasos fixos na base, um por poder (o balde desliza por cima/entre eles) */
  drawPots(c, g) {
    const yTop = TABLE.H - 45, colors = {
      shield: '#9fe8ff', magnet: '#1f8a8c', fire: '#ff6a3d', multiball: '#7dffb0',
      wheel: '#e9c4ff', bomb: '#ff8a5c', mult2: '#ffd86b', gold: '#ffcf43'
    };
    for (const p of g.pots) {
      const hw = p.w / 2;
      const a = this.P(p.x - hw, yTop), b = this.P(p.x + hw, yTop), d = this.P(p.x + hw - 8, TABLE.H - 10), e = this.P(p.x - hw + 8, TABLE.H - 10);
      const col = colors[p.type] || '#d9a62f';
      const gr = c.createLinearGradient(0, yTop, 0, TABLE.H);
      gr.addColorStop(0, p.flash > 0 ? '#fffbe0' : col); gr.addColorStop(1, '#2b1a05');
      c.fillStyle = gr; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(d[0], d[1]); c.lineTo(e[0], e[1]); c.closePath(); c.fill();
      c.strokeStyle = '#4a2f00'; c.lineWidth = 2; c.stroke();
      const m = this.P(p.x, yTop + 12);
      c.fillStyle = '#2a1800'; c.font = 'bold 13px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(POT_ICON[p.type], m[0], m[1]);
      c.textBaseline = 'alphabetic';
      if (p.flash > 0) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = p.flash; c.drawImage(this.sp.glow, m[0] - 36, m[1] - 36, 72, 72); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
    }
  }

  drawBottom(c, g) {
    const yTop = TABLE.H - 45;
    if (g.fever) {
      for (let i = 0; i < 5; i++) {
        const x0 = TABLE.L + i * 100, x1 = x0 + 100;
        const a = this.P(x0 + 6, yTop), b = this.P(x1 - 6, yTop), d = this.P(x1 - 16, TABLE.H - 4), e = this.P(x0 + 16, TABLE.H - 4);
        const gr = c.createLinearGradient(0, yTop, 0, TABLE.H);
        gr.addColorStop(0, '#ffcf63'); gr.addColorStop(0.5, '#e08a1f'); gr.addColorStop(1, '#5c3200');
        c.fillStyle = gr; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(d[0], d[1]); c.lineTo(e[0], e[1]); c.closePath(); c.fill();
        c.strokeStyle = '#4a2f00'; c.lineWidth = 3; c.stroke();
        const m = this.P((x0 + x1) / 2, yTop + 22);
        c.fillStyle = '#3a2200'; c.font = 'bold 15px Georgia, serif'; c.textAlign = 'center';
        c.fillText(FEVER_POINTS[i] >= 100000 ? '100K' : (FEVER_POINTS[i] / 1000) + 'K', m[0], m[1]);
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.25 + 0.2 * Math.sin(g.time * 8 + i);
        c.drawImage(this.sp.glow, m[0] - 60, yTop - 30, 120, 90); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
      }
    } else if (g.bucket.visible) {
      const bk = g.bucket, hw = bk.w / 2;
      const a = this.P(bk.x - hw, yTop), b = this.P(bk.x + hw, yTop), d = this.P(bk.x + hw - 14, TABLE.H - 8), e = this.P(bk.x - hw + 14, TABLE.H - 8);
      const gr = c.createLinearGradient(0, yTop, 0, TABLE.H);
      gr.addColorStop(0, bk.flash > 0 ? '#fffbe0' : '#ffb86b'); gr.addColorStop(0.45, '#d9801f'); gr.addColorStop(1, '#5c3200');
      c.fillStyle = gr; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(d[0], d[1]); c.lineTo(e[0], e[1]); c.closePath(); c.fill();
      c.strokeStyle = '#4a2f00'; c.lineWidth = 3; c.stroke();
      c.strokeStyle = 'rgba(70,40,5,0.4)'; c.lineWidth = 1.4;              // relevo entalhado (linhas de pedra)
      c.beginPath(); c.moveTo(a[0] + 6, a[1] + (d[1] - a[1]) * 0.4); c.lineTo(d[0] - 6, d[1] - (d[1] - a[1]) * 0.05);
      c.moveTo(a[0] + 10, a[1] + (d[1] - a[1]) * 0.7); c.lineTo(d[0] - 10, d[1] - (d[1] - a[1]) * 0.02); c.stroke();
      c.fillStyle = '#2a1800'; c.fillRect(a[0] + 8, a[1] + 1, b[0] - a[0] - 16, 5);
      if (bk.flash > 0) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = bk.flash; c.drawImage(this.sp.glow, a[0] - 20, yTop - 40, bk.w + 40, 120); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
    }
  }

  /* up=false: bolas na mesa (antes da rampa); up=true: bolas na rampa ou voando (por cima de tudo).
     A altura aparece na sombra (mais longe e mais clara) e num leve aumento da bola. */
  drawBalls(c, g, up) {
    for (const b of g.balls) {
      if (!!(b.track || b.air) !== up) continue;
      const e = this.elev(b.z), sc = this.s(b.y) * e.k, r = b.r * sc * VSCALE;
      for (let i = 0; i < b.trail.length; i++) {                     // rastro
        const t = b.trail[i], q = this.P(t[0], t[1]), a = (i + 1) / b.trail.length;
        c.globalAlpha = a * 0.25; c.fillStyle = '#fff3b8'; c.beginPath(); c.arc(q[0], q[1], r * (0.4 + 0.5 * a), 0, TAU); c.fill();
      }
      c.globalAlpha = 1;
      const sh = this.P(b.x + e.dx, b.y + e.dy);
      c.fillStyle = 'rgba(0,0,0,' + e.a.toFixed(3) + ')';
      c.beginPath(); c.arc(sh[0], sh[1], r / e.k, 0, TAU); c.fill();
      const q = this.P(b.x, b.y);
      c.drawImage(this.sp.ball, q[0] - r, q[1] - r, r * 2, r * 2);
    }
  }

  /* Rampas: aqueduto dourado sobre colunas, com canal de lápis-lazúli. A sombra se afasta com a altura.
     Camadas desenhadas trecho a trecho na mesma ordem (sem emenda visível entre trechos). */
  drawTracks(c, g) {
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const tr of g.tracks) {
      const segs = Object.keys(tr.segs).map(k => tr.segs[k]);
      const path = (sg, ox = 0, oy = 0) => {
        c.beginPath();
        sg.pts.forEach((pt, i) => { const q = this.P(pt[0] + ox, pt[1] + oy); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); });
      };
      c.strokeStyle = 'rgba(0,0,0,0.2)'; c.lineWidth = 15;                // sombra
      for (const sg of segs) {
        c.beginPath();
        sg.pts.forEach((pt, i) => { const e = this.elev(sg.z[i]), q = this.P(pt[0] + e.dx, pt[1] + e.dy); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); });
        c.stroke();
      }
      for (const sg of segs) {                                         // colunas
        for (let s = 14; s < sg.len; s += 34) {
          const z = sg.zAt(s);
          if (z < 6) continue;
          const pt = sg.pos(s), top = this.P(pt[0], pt[1]), bot = this.P(pt[0], pt[1] + z * 0.5);
          c.strokeStyle = '#5e3f00'; c.lineWidth = 6; c.beginPath(); c.moveTo(top[0], top[1]); c.lineTo(bot[0], bot[1]); c.stroke();
          c.strokeStyle = '#c99a2e'; c.lineWidth = 2; c.beginPath(); c.moveTo(top[0] - 1.5, top[1]); c.lineTo(bot[0] - 1.5, bot[1]); c.stroke();
        }
      }
      for (const [color, w] of [['#4a2f00', 16], ['#d9a62f', 12], ['#2c58a6', 6]]) {   // largura total 16 px
        c.strokeStyle = color; c.lineWidth = w;
        for (const sg of segs) { path(sg); c.stroke(); }
      }
      c.strokeStyle = 'rgba(255,243,184,0.75)'; c.lineWidth = 1.5;        // brilho na borda
      for (const sg of segs) { path(sg, -2, -2.5); c.stroke(); }

      const d = tr.diverter;                                           // desvio: aponta o próximo caminho
      if (d) {
        const at = tr.segs[d.at], j = at.pts[at.pts.length - 1], t = tr.segs[d.options[d.idx]].tan(0);
        const p0 = this.P(j[0], j[1]), p1 = this.P(j[0] + t[0] * 16, j[1] + t[1] * 16);
        c.strokeStyle = '#4a2f00'; c.lineWidth = 7; c.beginPath(); c.moveTo(p0[0], p0[1]); c.lineTo(p1[0], p1[1]); c.stroke();
        c.strokeStyle = d.flash > 0 ? '#fffbe0' : '#ffe9a0'; c.lineWidth = 4; c.stroke();
        c.fillStyle = '#4a2f00'; c.beginPath(); c.arc(p0[0], p0[1], 4.5, 0, TAU); c.fill();
        if (d.flash > 0) this.glowAt(c, p0[0], p0[1], 50, d.flash);
      }
      const m = tr.mouth;                                              // porta: setas acendendo em sequência
      if (m) {
        const px = -m.dir[1], py = m.dir[0];
        for (let i = 0; i < 3; i++) {                                  // desenhadas sobre o trilho, longe dos pinos
          const f = (i + 0.5) / 3, x = m.a[0] + (m.b[0] - m.a[0]) * f + m.dir[0] * 13, y = m.a[1] + (m.b[1] - m.a[1]) * f + m.dir[1] * 13;
          const al = 0.3 + 0.6 * Math.max(0, Math.sin(g.time * 4 - i * 0.9));
          const tip = this.P(x + m.dir[0] * 5, y + m.dir[1] * 5);
          const l = this.P(x - m.dir[0] * 4 + px * 8, y - m.dir[1] * 4 + py * 8), r = this.P(x - m.dir[0] * 4 - px * 8, y - m.dir[1] * 4 - py * 8);
          c.strokeStyle = 'rgba(40,20,0,0.6)'; c.lineWidth = 6;
          c.beginPath(); c.moveTo(l[0], l[1]); c.lineTo(tip[0], tip[1]); c.lineTo(r[0], r[1]); c.stroke();
          c.strokeStyle = 'rgba(159,232,255,' + al.toFixed(3) + ')'; c.lineWidth = 3.5; c.stroke();
        }
      }
    }
  }

  drawEffects(c, g) {
    c.globalCompositeOperation = 'lighter';
    for (const p of g.particles) {
      const q = this.P(p.x, p.y);
      c.globalAlpha = Math.max(0, Math.min(1, p.life / 0.5));
      c.fillStyle = p.color; c.beginPath(); c.arc(q[0], q[1], p.size * this.s(p.y), 0, TAU); c.fill();
    }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    c.textAlign = 'center'; c.lineJoin = 'round';
    for (const f of g.floaters) {
      const q = this.P(f.x, f.y), a = Math.min(1, f.life / (f.max * 0.4));
      c.globalAlpha = a; c.font = 'bold ' + f.size + 'px Georgia, serif';
      c.lineWidth = 4; c.strokeStyle = 'rgba(40,20,0,0.85)'; c.strokeText(f.text, q[0], q[1]);
      c.fillStyle = f.color; c.fillText(f.text, q[0], q[1]);
    }
    c.globalAlpha = 1;
  }

  /* cartela entalhada: cápsula escura com borda dourada dupla (estilo cartucho egípcio) */
  cartouche(c, x, y, w, h) {
    const gr = c.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, '#4a2c0a'); gr.addColorStop(1, '#241304');
    this.rr(c, x, y, w, h, h / 2); c.fillStyle = gr; c.fill();
    c.strokeStyle = '#2c1a04'; c.lineWidth = 3; this.rr(c, x, y, w, h, h / 2); c.stroke();
    c.strokeStyle = '#e0ab35'; c.lineWidth = 1.6; this.rr(c, x + 1.5, y + 1.5, w - 3, h - 3, h / 2 - 1.5); c.stroke();
  }

  /* HUD: bolas restantes, pinos laranja restantes, pontuação e barra multiplicadora, em cápsulas douradas */
  drawHUD(c, g) {
    const gr = c.createLinearGradient(0, 0, 0, 56);
    gr.addColorStop(0, '#2c1a06'); gr.addColorStop(1, '#140b02');
    c.fillStyle = gr; c.fillRect(0, 0, TABLE.W, 56);
    c.textBaseline = 'middle';

    this.cartouche(c, 6, 6, 92, 28);
    c.drawImage(this.sp.ball, 12, 10, 20, 20);
    c.font = 'bold 18px Georgia, serif'; c.textAlign = 'left'; c.fillStyle = '#fff3b8';
    c.fillText('×' + g.ballsLeft, 36, 20);

    this.cartouche(c, TABLE.W - 116, 6, 110, 28);
    c.drawImage(this.sp.peg.orange, TABLE.W - 108, 10, 20, 20);
    c.textAlign = 'right'; c.font = 'bold 16px Georgia, serif'; c.fillStyle = '#fff3b8';
    c.fillText(g.orangeLeft + '/' + g.orangeTotal, TABLE.W - 12, 20);

    const scoreW = 180, scoreX = TABLE.W / 2 - scoreW / 2;
    this.cartouche(c, scoreX, 4, scoreW, 24);
    c.textAlign = 'center'; c.font = 'bold 22px Georgia, serif'; c.fillStyle = '#ffe9a0';
    c.fillText(g.score.toLocaleString('pt-BR'), TABLE.W / 2, 17);

    // barra multiplicadora: pílulas douradas entalhadas
    const labels = ['1x', '2x', '3x', '5x', '10x'], n = 5, gap = 3, w = (TABLE.W - 24 - gap * (n - 1)) / n;
    c.font = 'bold 10px Georgia, serif';
    for (let i = 0; i < n; i++) {
      const on = i <= g.multIndex, x = 12 + i * (w + gap);
      this.rr(c, x, 38, w, 12, 6);
      c.fillStyle = on ? (i === g.multIndex ? '#ffd86b' : '#b98a22') : '#2c1a06'; c.fill();
      c.strokeStyle = on ? '#fff3b8' : '#4a2f00'; c.lineWidth = 1; this.rr(c, x, 38, w, 12, 6); c.stroke();
      c.fillStyle = on ? '#2a1800' : '#7a5a2a'; c.fillText(labels[i], x + w / 2, 44.5);
    }
    c.textBaseline = 'alphabetic';

    if (g.queuedPower) {                              // marco B3: poder guardado para o próximo disparo
      const x = TABLE.W - 30, y = 70;
      c.fillStyle = 'rgba(40,24,6,0.85)'; c.beginPath(); c.arc(x, y, 16, 0, TAU); c.fill();
      c.strokeStyle = '#e0ab35'; c.lineWidth = 2; c.stroke();
      c.fillStyle = '#ffe9a0'; c.font = 'bold 15px Georgia, serif';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(POT_ICON[g.queuedPower], x, y + 1);
      c.textBaseline = 'alphabetic';
    }

    // marco B4: moedas, cápsula pequena logo abaixo do contador de bolas
    this.cartouche(c, 6, 60, 70, 22);
    c.fillStyle = '#ffd86b'; c.beginPath(); c.arc(21, 71, 6, 0, TAU); c.fill();
    c.strokeStyle = '#8a5a00'; c.lineWidth = 1; c.stroke();
    c.textAlign = 'left'; c.textBaseline = 'middle'; c.font = 'bold 14px Georgia, serif'; c.fillStyle = '#fff3b8';
    c.fillText(g.coins.toLocaleString('pt-BR'), 32, 71);
    c.textBaseline = 'alphabetic';

    // indicador de fase: cápsula central, logo abaixo da pontuação
    const faseW = 84, faseX = TABLE.W / 2 - faseW / 2;
    this.cartouche(c, faseX, 60, faseW, 22);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'bold 13px Georgia, serif'; c.fillStyle = '#d9c08a';
    c.fillText('Fase ' + (g.levelIdx + 1) + '/' + LevelData.count, TABLE.W / 2, 71);
    c.textBaseline = 'alphabetic';

    if (g.tilted) {                     // TILT: exagerou no empurrão, palhetas travadas até a bola cair
      c.save(); c.textAlign = 'center'; c.font = 'bold 30px Georgia, serif'; c.fillStyle = '#ff5a3c';
      c.strokeStyle = '#2a0800'; c.lineWidth = 4; c.strokeText('TILT!', TABLE.W / 2, 140);
      c.fillText('TILT!', TABLE.W / 2, 140); c.restore();
    }
  }

  /* ---------- TILT: botão de empurrão, visível durante a jogada ---------- */
  tiltButtonRect() { return { x: TABLE.W - 78, y: TABLE.H - 46, w: 70, h: 34 }; }
  tiltHitTest(x, y) {
    const g = this.game;
    if (g.state !== 'play' || g.tilted) return null;
    const r = this.tiltButtonRect();
    return (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) ? 'tilt' : null;
  }
  drawTiltUI(c, g) {
    if (g.state !== 'play') return;
    const r = this.tiltButtonRect();
    this.rr(c, r.x, r.y, r.w, r.h, 8);
    c.fillStyle = g.tilted ? 'rgba(90,20,10,0.9)' : 'rgba(40,24,6,0.85)'; c.fill();
    c.strokeStyle = g.tilted ? '#ff5a3c' : '#c99a2e'; c.lineWidth = 2; this.rr(c, r.x, r.y, r.w, r.h, 8); c.stroke();
    c.fillStyle = g.tilted ? '#ffb3a0' : '#d9c08a'; c.font = 'bold 13px Georgia, serif';
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(g.tilted ? 'TILT!' : 'TILT', r.x + r.w / 2, r.y + r.h / 2 + 1);
    c.textBaseline = 'alphabetic';
  }

  /* ---------- DEV: botão e painel de atalhos (avançar fase sem jogar, moedas, bolas infinitas) ---------- */
  devToggleRect() { return { x: TABLE.W - 70, y: 60, w: 64, h: 22 }; }
  devPanelLayout() {
    const g = this.game, bx = 60, bw = TABLE.W - 120, bh = 46, gap = 10, y0 = 560;   // mais pra baixo, fora do HUD/telas
    const items = [
      { action: 'prev', label: '◀ Fase anterior' },
      { action: 'next', label: 'Próxima fase ▶' },
      { action: 'win', label: 'Vencer fase agora' },
      { action: 'coins', label: '+1000 moedas' },
      { action: 'infinite', label: 'Bolas infinitas: ' + (g.devInfiniteBalls ? 'ON' : 'OFF') },
      { action: 'close', label: 'Fechar' }
    ];
    return items.map((it, i) => ({ ...it, x: bx, y: y0 + i * (bh + gap), w: bw, h: bh }));
  }
  /* (x,y) em espaço "achatado" (this.toRaw); devolve a ação do botão tocado, 'outside' (fecha sem agir) ou null */
  devHitTest(x, y) {
    const g = this.game;
    if (!g.devOpen) {
      const r = this.devToggleRect();
      return (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) ? 'toggle' : null;
    }
    for (const b of this.devPanelLayout()) if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.action;
    return 'outside';
  }
  drawDevUI(c, g) {
    const r = this.devToggleRect();
    this.rr(c, r.x, r.y, r.w, r.h, 8); c.fillStyle = g.devOpen ? '#ffd86b' : 'rgba(40,24,6,0.85)'; c.fill();
    c.strokeStyle = '#c99a2e'; c.lineWidth = 2; this.rr(c, r.x, r.y, r.w, r.h, 8); c.stroke();
    c.fillStyle = g.devOpen ? '#2a1800' : '#d9c08a'; c.font = 'bold 13px Georgia, serif';
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('DEV', r.x + r.w / 2, r.y + r.h / 2 + 1);
    c.textBaseline = 'alphabetic';
    if (!g.devOpen) return;
    // sem escurecer a tela toda: só um cartão atrás dos botões, pra não tampar o resto
    const layout = this.devPanelLayout(), pad = 14, last = layout[layout.length - 1];
    c.fillStyle = 'rgba(20,12,3,0.6)';
    this.rr(c, layout[0].x - pad, layout[0].y - pad, layout[0].w + pad * 2, (last.y + last.h) - layout[0].y + pad * 2, 14); c.fill();
    c.strokeStyle = '#c99a2e'; c.lineWidth = 2;
    this.rr(c, layout[0].x - pad, layout[0].y - pad, layout[0].w + pad * 2, (last.y + last.h) - layout[0].y + pad * 2, 14); c.stroke();
    for (const b of layout) {
      this.rr(c, b.x, b.y, b.w, b.h, 10); c.fillStyle = 'rgba(40,24,6,0.95)'; c.fill();
      c.strokeStyle = '#c99a2e'; c.lineWidth = 2; this.rr(c, b.x, b.y, b.w, b.h, 10); c.stroke();
      c.fillStyle = '#ffe9a0'; c.font = 'bold 16px Georgia, serif';
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
    }
    c.textBaseline = 'alphabetic';
  }

  panel(c, y, h) {
    c.fillStyle = 'rgba(12,7,2,0.78)'; c.fillRect(0, 0, TABLE.W, TABLE.H);
    c.fillStyle = 'rgba(40,24,6,0.95)'; c.strokeStyle = '#c99a2e'; c.lineWidth = 4;
    c.beginPath(); c.rect(40, y, TABLE.W - 80, h); c.fill(); c.stroke();
  }
  text(c, s, y, size, color = '#ffe9a0') {
    c.textAlign = 'center'; c.font = 'bold ' + size + 'px Georgia, serif'; c.fillStyle = color; c.fillText(s, TABLE.W / 2, y);
  }

  drawOverlay(c, g) {
    if (g.state === 'menu') {
      this.panel(c, 250, 440);
      this.text(c, 'TEMPLO', 340, 54, '#ffd86b'); this.text(c, 'DOURADO', 400, 54, '#ffd86b');
      this.text(c, 'Pinball dos Faraós', 440, 20, '#d9c08a');
      this.text(c, 'Fase ' + (g.levelIdx + 1) + '/' + LevelData.count + ' — ' + g.levelName, 463, 15, '#9fe8ff');
      this.text(c, 'Mire e solte o dedo para atirar.', 490, 17, '#fff3b8');
      this.text(c, 'Toque nas metades da tela para as palhetas.', 515, 17, '#fff3b8');
      this.text(c, 'Limpe todos os pinos laranja!', 540, 17, '#ffb866');
      this.text(c, 'Moedas: ' + g.coins.toLocaleString('pt-BR'), 575, 19, '#ffd86b');
      if (g.dailyGain || g.wheelGain) {                 // marco B4: recompensa diária e roleta (1x por dia)
        const bits = [];
        if (g.dailyGain) bits.push('diária +' + g.dailyGain);
        if (g.wheelGain) bits.push('roleta +' + g.wheelGain);
        this.text(c, 'Recompensa de hoje: ' + bits.join(' · '), 600, 16, '#7dffb0');
      }
      this.text(c, 'Recorde: ' + g.best.toLocaleString('pt-BR'), 630, 20, '#9fe8ff');
      this.text(c, 'TOQUE PARA JOGAR', 670, 24, '#ffffff');
    } else if (g.state === 'win') {
      this.panel(c, 290, 360);
      this.text(c, 'FASE COMPLETA!', 350, 36, '#ffd86b');
      this.text(c, 'Fase ' + (g.levelIdx + 1) + '/' + LevelData.count + ' — ' + g.levelName, 385, 20, '#d9c08a');
      const stars = '★'.repeat(g.starsNow || 0) + '☆'.repeat(3 - (g.starsNow || 0));
      this.text(c, stars, 418, 26, '#ffd86b');
      this.text(c, 'Pontos: ' + g.score.toLocaleString('pt-BR'), 452, 24);
      if (g.bonus) this.text(c, 'Bônus de bolas: +' + g.bonus.toLocaleString('pt-BR'), 480, 16, '#7dffb0');
      this.text(c, 'Moedas: +' + (g.coinsGain || 0), 505, 18, '#ffd86b');
      if (g.chestsGain && g.chestsGain.length) {
        const names = { fase: 'Primeira Vitória', desafio: 'Fase Perfeita' };
        this.text(c, 'Baú: ' + g.chestsGain.map(k => names[k]).join(' + '), 528, 15, '#e9c4ff');
      }
      this.text(c, 'Recorde: ' + g.best.toLocaleString('pt-BR'), 555, 16, '#9fe8ff');
      this.text(c, 'TOQUE PARA A PRÓXIMA', 600, 22, '#ffffff');
    } else if (g.state === 'lose') {
      this.panel(c, 300, 300);
      this.text(c, 'FIM DE JOGO', 365, 38, '#ff9d7a');
      this.text(c, 'Fase ' + (g.levelIdx + 1) + '/' + LevelData.count + ' — ' + g.levelName, 395, 15, '#9fe8ff');
      this.text(c, 'Pontos: ' + g.score.toLocaleString('pt-BR'), 425, 28);
      this.text(c, 'Laranjas restantes: ' + g.orangeLeft, 465, 18, '#ffb866');
      this.text(c, 'Recorde: ' + g.best.toLocaleString('pt-BR'), 500, 18, '#9fe8ff');
      this.text(c, 'TOQUE PARA TENTAR DE NOVO', 560, 20, '#ffffff');
    }
  }
}
