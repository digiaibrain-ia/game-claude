'use strict';
/* Renderer25D.js — desenho com profundidade 2.5D. A física é 2D; aqui aplicamos:
   - projeção trapezoidal (topo 86% da largura, base 100%) simulando mesa inclinada;
   - sombras projetadas (+6px X, +10px Y); rampa eleva a bola (escala 1,12x e sombra mais longe);
   - gradientes radiais, brilho especular e glow nos itens ativados. */

const TAU = Math.PI * 2;
const PEG_PAL = {
  blue:   ['#2a5fe0', '#a9c5ff', '#0b2680'],
  orange: ['#f07410', '#ffd9a6', '#7a2e00'],
  green:  ['#1fb75a', '#c4f8d8', '#06481f'],
  purple: ['#a244f0', '#f0dcff', '#3b0b73']
};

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
  setLogical(c) { c.setTransform(this.dpr * this.k, 0, 0, this.dpr * this.k, this.dpr * this.ox, this.dpr * this.oy); }
  s(y) { const t = Math.max(0, Math.min(1, (y - TABLE.T) / (TABLE.H - TABLE.T))); return 0.86 + 0.14 * t; }
  P(x, y) { return [270 + (x - 270) * this.s(y), y]; }
  /* tela -> coordenadas da física (inverso da projeção) */
  toLogical(clientX, clientY) {
    const r = this.cv.getBoundingClientRect();
    const sx = (clientX - r.left - this.ox) / this.k, sy = (clientY - r.top - this.oy) / this.k;
    return [270 + (sx - 270) / this.s(sy), sy];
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
          let g = c.createRadialGradient(m - 8, m - 9, 2, m, m, m);       // aro dourado
          g.addColorStop(0, '#fff3b8'); g.addColorStop(0.6, '#c99a2e'); g.addColorStop(1, '#5e3f00');
          c.fillStyle = g; c.beginPath(); c.arc(m, m, m - 1, 0, TAU); c.fill();
          g = c.createRadialGradient(m - 9, m - 10, 2, m, m, 26);          // miolo colorido
          g.addColorStop(0, pal[1]); g.addColorStop(0.45, pal[0]); g.addColorStop(1, pal[2]);
          c.fillStyle = g; c.beginPath(); c.arc(m, m, 25, 0, TAU); c.fill();
          if (hit) { c.fillStyle = 'rgba(255,255,255,0.55)'; c.beginPath(); c.arc(m, m, 25, 0, TAU); c.fill(); }
          c.fillStyle = 'rgba(255,255,255,0.85)';                          // brilho especular
          c.beginPath(); c.ellipse(m - 9, m - 11, 7, 4, -0.7, 0, TAU); c.fill();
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

  buildBackground() {
    const bg = this.bg; bg.width = this.cv.width; bg.height = this.cv.height;
    const c = bg.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    const out = c.createLinearGradient(0, 0, 0, bg.height);
    out.addColorStop(0, '#2a1a0a'); out.addColorStop(1, '#120a04');
    c.fillStyle = out; c.fillRect(0, 0, bg.width, bg.height);
    this.setLogical(c);
    const { L, R, T, H } = TABLE;

    // piso de arenito
    const g = c.createLinearGradient(0, T, 0, H);
    g.addColorStop(0, '#a47c40'); g.addColorStop(1, '#dcb676');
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
    sg.addColorStop(0, 'rgba(255,225,140,0.35)'); sg.addColorStop(1, 'rgba(255,225,140,0)');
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
    c.strokeStyle = '#4a2f00'; c.lineWidth = 16; c.stroke();
    c.strokeStyle = '#c99a2e'; c.lineWidth = 11; c.stroke();
    c.strokeStyle = '#ffe9a0'; c.lineWidth = 3; c.stroke();
  }

  /* ---------- frame ---------- */
  render() {
    const c = this.c, g = this.game;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(this.bg, 0, 0);
    this.setLogical(c);

    this.drawTable(c, g);
    this.drawLauncher(c, g);
    this.drawPegs(c, g);
    this.drawFlippers(c, g);
    this.drawBottom(c, g);
    this.drawBalls(c, g, 0);
    this.drawRamp(c, g);
    this.drawBalls(c, g, 1);
    this.drawEffects(c, g);
    this.drawHUD(c, g);
    this.drawOverlay(c, g);
  }

  circ(c, x, y, r) { const p = this.P(x, y); c.arc(p[0], p[1], r * this.s(y), 0, TAU); }

  /* bumpers, slingshots, kickers, rollovers, girador */
  drawTable(c, g) {
    // sombras
    c.fillStyle = 'rgba(0,0,0,0.28)';
    for (const b of g.bumpers) { c.beginPath(); this.circ(c, b.x + 6, b.y + 10, b.r); c.fill(); }
    for (const s of g.slings) { this.poly(c, [s.a, s.c, s.b].map(p => [p[0] + 6, p[1] + 10])); c.fill(); }

    // kickers (cavernas)
    for (const k of g.kickers) {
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
      const p = this.P(b.x, b.y), sc = this.s(b.y), r = b.r * sc * (1 + 0.25 * b.pulse);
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
    // girador (cata-vento)
    const sp = g.spinner, p = this.P(sp.x, sp.y), k = this.s(sp.y);
    c.save(); c.translate(p[0], p[1]); c.scale(k, k * 0.55);
    c.rotate(sp.angle); c.lineCap = 'round';
    c.strokeStyle = '#4a2f00'; c.lineWidth = 11; c.beginPath(); c.moveTo(-26, 0); c.lineTo(26, 0); c.stroke();
    c.strokeStyle = '#e6b43c'; c.lineWidth = 7; c.stroke();
    c.restore();
    c.fillStyle = '#ffe9a0'; c.beginPath(); c.arc(p[0], p[1], 4 * k, 0, TAU); c.fill();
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
    for (const p of g.pegs) { const q = this.P(p.x + 6, p.y + 10); c.moveTo(q[0] + p.r * this.s(p.y), q[1]); c.arc(q[0], q[1], p.r * this.s(p.y), 0, TAU); }
    c.fill();
    for (const p of g.pegs) {
      const q = this.P(p.x, p.y), r = p.r * this.s(p.y) * 1.08, t = p.purple ? 'purple' : p.type;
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
    for (const f of g.flippers) {
      const a = this.P(f.px, f.py), t = f.pointAt(1, f.angle), z = this.P(t[0], t[1]), k = this.s(f.py);
      // sombra
      const sa = this.P(f.px + 6, f.py + 10), sz = this.P(t[0] + 6, t[1] + 10);
      c.lineCap = 'round'; c.strokeStyle = 'rgba(0,0,0,0.28)'; c.lineWidth = f.rad * 2 * k;
      c.beginPath(); c.moveTo(sa[0], sa[1]); c.lineTo(sz[0], sz[1]); c.stroke();
      // corpo dourado em camadas
      c.strokeStyle = '#4a2f00'; c.lineWidth = (f.rad * 2 + 5) * k; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(z[0], z[1]); c.stroke();
      c.strokeStyle = f.pressed ? '#ffd86b' : '#d9a62f'; c.lineWidth = f.rad * 2 * k; c.stroke();
      c.strokeStyle = '#fff3b8'; c.lineWidth = f.rad * 0.7 * k;
      c.beginPath(); c.moveTo(a[0], a[1] - 3); c.lineTo(z[0], z[1] - 3); c.stroke();
      // pivô
      c.fillStyle = '#4a2f00'; c.beginPath(); c.arc(a[0], a[1], 9 * k, 0, TAU); c.fill();
      c.fillStyle = '#ffe9a0'; c.beginPath(); c.arc(a[0], a[1], 4 * k, 0, TAU); c.fill();
    }
  }

  /* balde de bola grátis ou caldeirões da Extreme Fever */
  drawBottom(c, g) {
    const yTop = TABLE.H - 45;
    if (g.fever) {
      for (let i = 0; i < 5; i++) {
        const x0 = TABLE.L + i * 100, x1 = x0 + 100;
        const a = this.P(x0 + 6, yTop), b = this.P(x1 - 6, yTop), d = this.P(x1 - 16, TABLE.H - 4), e = this.P(x0 + 16, TABLE.H - 4);
        const gr = c.createLinearGradient(0, yTop, 0, TABLE.H);
        gr.addColorStop(0, '#f6c64b'); gr.addColorStop(1, '#6a4500');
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
      gr.addColorStop(0, bk.flash > 0 ? '#fffbe0' : '#fff3b8'); gr.addColorStop(0.4, '#d9a62f'); gr.addColorStop(1, '#6a4500');
      c.fillStyle = gr; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(d[0], d[1]); c.lineTo(e[0], e[1]); c.closePath(); c.fill();
      c.strokeStyle = '#4a2f00'; c.lineWidth = 3; c.stroke();
      c.fillStyle = '#2a1800'; c.fillRect(a[0] + 8, a[1] + 1, b[0] - a[0] - 16, 5);
      if (bk.flash > 0) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = bk.flash; c.drawImage(this.sp.glow, a[0] - 20, yTop - 40, bk.w + 40, 120); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
    }
  }

  drawBalls(c, g, z) {
    for (const b of g.balls) {
      if ((b.z || 0) !== z) continue;
      const sc = this.s(b.y) * (z ? 1.12 : 1), r = b.r * sc;
      // rastro
      for (let i = 0; i < b.trail.length; i++) {
        const t = b.trail[i], q = this.P(t[0], t[1]), a = (i + 1) / b.trail.length;
        c.globalAlpha = a * 0.25; c.fillStyle = '#fff3b8'; c.beginPath(); c.arc(q[0], q[1], r * (0.4 + 0.5 * a), 0, TAU); c.fill();
      }
      c.globalAlpha = 1;
      const off = z ? 14 : 6, offY = z ? 24 : 10;                // rampa: sombra mais afastada (altura)
      const sh = this.P(b.x + off, b.y + offY);
      c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.arc(sh[0], sh[1], r, 0, TAU); c.fill();
      const q = this.P(b.x, b.y);
      c.drawImage(this.sp.ball, q[0] - r, q[1] - r, r * 2, r * 2);
    }
  }

  drawRamp(c, g) {
    const pts = g.ramp.path.map(p => this.P(p[0], p[1]));
    c.lineCap = 'round'; c.lineJoin = 'round';
    const path = () => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); };
    c.globalAlpha = 0.92;
    path(); c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 30; c.save(); c.translate(8, 10); c.stroke(); c.restore();
    path(); c.strokeStyle = '#4a2f00'; c.lineWidth = 28; c.stroke();
    path(); c.strokeStyle = '#d9a62f'; c.lineWidth = 22; c.stroke();
    path(); c.strokeStyle = 'rgba(150,230,255,0.45)'; c.lineWidth = 14; c.stroke();
    path(); c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 3; c.save(); c.translate(-4, -2); c.stroke(); c.restore();
    c.globalAlpha = 1;
    // seta de entrada
    const e = g.ramp.entry, a = this.P((e.x0 + e.x1) / 2, e.y1 - 12);
    c.fillStyle = 'rgba(255,240,170,' + (0.5 + 0.4 * Math.sin(g.time * 5)) + ')';
    c.beginPath(); c.moveTo(a[0], a[1] - 12); c.lineTo(a[0] - 9, a[1] + 4); c.lineTo(a[0] + 9, a[1] + 4); c.closePath(); c.fill();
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

  /* HUD: bolas restantes, pinos laranja restantes, pontuação e barra multiplicadora */
  drawHUD(c, g) {
    const gr = c.createLinearGradient(0, 0, 0, 56);
    gr.addColorStop(0, '#3a2408'); gr.addColorStop(1, '#1d1204');
    c.fillStyle = gr; c.fillRect(0, 0, TABLE.W, 56);
    c.fillStyle = '#c99a2e'; c.fillRect(0, 54, TABLE.W, 2);
    c.textBaseline = 'middle';
    c.drawImage(this.sp.ball, 12, 8, 20, 20);
    c.font = 'bold 20px Georgia, serif'; c.textAlign = 'left'; c.fillStyle = '#fff3b8';
    c.fillText('×' + g.ballsLeft, 38, 19);
    c.textAlign = 'right';
    c.drawImage(this.sp.peg.orange, TABLE.W - 108, 8, 20, 20);
    c.fillText(g.orangeLeft + '/' + g.orangeTotal, TABLE.W - 12, 19);
    c.textAlign = 'center'; c.font = 'bold 26px Georgia, serif'; c.fillStyle = '#ffe9a0';
    c.fillText(g.score.toLocaleString('pt-BR'), TABLE.W / 2, 19);
    // barra multiplicadora
    const labels = ['1x', '2x', '3x', '5x', '10x'], w = (TABLE.W - 24) / 5;
    c.font = 'bold 10px Georgia, serif';
    for (let i = 0; i < 5; i++) {
      const on = i <= g.multIndex;
      c.fillStyle = on ? (i === g.multIndex ? '#ffd86b' : '#b98a22') : '#3a2a10';
      c.fillRect(12 + i * w + 1, 38, w - 2, 11);
      c.fillStyle = on ? '#2a1800' : '#8a6a30'; c.fillText(labels[i], 12 + i * w + w / 2, 44);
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
      this.panel(c, 250, 420);
      this.text(c, 'TEMPLO', 340, 54, '#ffd86b'); this.text(c, 'DOURADO', 400, 54, '#ffd86b');
      this.text(c, 'Pinball dos Faraós', 440, 20, '#d9c08a');
      this.text(c, 'Mire e solte o dedo para atirar.', 495, 17, '#fff3b8');
      this.text(c, 'Toque nas metades da tela para as palhetas.', 520, 17, '#fff3b8');
      this.text(c, 'Limpe todos os pinos laranja!', 545, 17, '#ffb866');
      this.text(c, 'Recorde: ' + g.best.toLocaleString('pt-BR'), 595, 20, '#9fe8ff');
      this.text(c, 'TOQUE PARA JOGAR', 645, 24, '#ffffff');
    } else if (g.state === 'win') {
      this.panel(c, 290, 330);
      this.text(c, 'FASE COMPLETA!', 350, 36, '#ffd86b');
      this.text(c, g.levelName, 385, 20, '#d9c08a');
      this.text(c, 'Pontos: ' + g.score.toLocaleString('pt-BR'), 440, 28);
      if (g.bonus) this.text(c, 'Bônus de bolas: +' + g.bonus.toLocaleString('pt-BR'), 475, 18, '#7dffb0');
      this.text(c, 'Recorde: ' + g.best.toLocaleString('pt-BR'), 515, 18, '#9fe8ff');
      this.text(c, 'TOQUE PARA A PRÓXIMA', 575, 22, '#ffffff');
    } else if (g.state === 'lose') {
      this.panel(c, 300, 300);
      this.text(c, 'FIM DE JOGO', 365, 38, '#ff9d7a');
      this.text(c, 'Pontos: ' + g.score.toLocaleString('pt-BR'), 425, 28);
      this.text(c, 'Laranjas restantes: ' + g.orangeLeft, 465, 18, '#ffb866');
      this.text(c, 'Recorde: ' + g.best.toLocaleString('pt-BR'), 500, 18, '#9fe8ff');
      this.text(c, 'TOQUE PARA TENTAR DE NOVO', 560, 20, '#ffffff');
    }
  }
}
