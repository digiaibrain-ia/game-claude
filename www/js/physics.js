/* physics.js — terreno contínuo e corpo rígido 2D.
   Só matemática: quem decide as regras do jogo (cargas, combos, estrelas) é o run.js.

   O corpo do piloto é feito de círculos presos a um centro de massa (duas rodas,
   cabeça, costas e mãos). Cada círculo bate no chão por conta própria, então cair de
   roda, de costas ou de cabeça dá resultados diferentes sem nenhuma regra especial. */
(function (root) {
  'use strict';
  const CCR = root.CCR;
  const { clamp, inv, smooth, rng, TAU, wrap } = CCR.math;
  const C = CCR.CFG;

  /* ---------- perfil da ladeira ----------
     Ladeira íngreme com dois patamares (as ruas que cruzam o morro). A curva é uma
     cúbica monótona: passa por todos os pontos sem criar lombada onde não existe. */
  const HILL = [
    [-4600, -1150], [-4180, -1150], [-3700, -1150], [-3480, -1098], [-2990, -842], [-2740, -792],
    [-2280, -520], [-2030, -476], [-1420, -160], [-1010, -34], [-620, 0]
  ];
  const HM = (() => {          // inclinação em cada ponto (método de Fritsch–Carlson)
    const n = HILL.length, d = [], m = new Array(n).fill(0);
    for (let i = 0; i < n - 1; i++) d.push((HILL[i + 1][1] - HILL[i][1]) / (HILL[i + 1][0] - HILL[i][0]));
    for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]);
    return m;
  })();
  function hill(x, slope) {
    if (x <= HILL[0][0]) return slope ? 0 : HILL[0][1];
    let i = 0;
    while (i < HILL.length - 2 && x > HILL[i + 1][0]) i++;
    const x0 = HILL[i][0], h = HILL[i + 1][0] - x0, t = clamp((x - x0) / h, 0, 1);
    const y0 = HILL[i][1], y1 = HILL[i + 1][1], m0 = HM[i] * h, m1 = HM[i + 1] * h;
    const a = 2 * y0 - 2 * y1 + m0 + m1, b = -3 * y0 + 3 * y1 - 2 * m0 - m1;
    return slope ? (3 * a * t * t + 2 * b * t + m0) / h : ((a * t + b) * t + m0) * t + y0;
  }

  /* Inclinação do morro (rad) onde o piloto está. */
  CCR.tilt = (x, y) => { const T = CCR.TILT; return T.deg * Math.PI / 180 * smooth(inv(T.from, T.to, x)) * (1 - smooth(inv(T.lo, T.hi, -y))); };

  /* ---------- terreno ---------- */
  class Terrain {
    constructor() { this.ramps = []; this.gaps = []; this.long = 1; this.reset(1); }          // long: 0 tira as ladeiras longas (testes das peças)

    reset(seed) {
      const r = rng(seed ^ 0x51ED27);
      this.p1 = r() * TAU; this.p2 = r() * TAU; this.p3 = r() * TAU;
      this.ramps.length = 0; this.gaps.length = 0;
    }

    /* Altura (y) do chão sem as rampas de madeira. */
    base(x) {
      if (x <= C.RAMP_X) return hill(x, false);
      if (x <= 0) return -C.RAMP_H * Math.pow((x - C.RAMP_X) / -C.RAMP_X, C.RAMP_POW);
      if (x < 420) return 0;
      // ondas largas: o comprimento passeia devagar (wander), então nenhuma colina é igual à anterior
      const W = CCR.WAVES, e = smooth(inv(420, 1900, x)), big = 1 + inv(W.from, W.to, x) * W.grow;
      // ladeiras longas no trecho do vento: sobem e descem por cima das ondas de sempre
      const L = smooth(inv(1900, 3600, x)) * (1 - smooth(inv(C.WIND.end - 2000, C.WIND.end, x)));
      return -e * (W.h * big * Math.sin(x * W.k + W.wander * Math.sin(x * 0.00071 + this.p3) + this.p1) + W.h2 * Math.sin(x * 0.0061 + this.p2)) - L * this.long * W.long * Math.sin(x * W.longK + this.p2);
    }

    baseSlope(x) {
      if (x <= C.RAMP_X) return hill(x, true);
      if (x <= 0) return -C.RAMP_H * C.RAMP_POW / -C.RAMP_X * Math.pow((x - C.RAMP_X) / -C.RAMP_X, C.RAMP_POW - 1);
      if (x < 420) return 0;
      return (this.base(x + 2) - this.base(x - 2)) / 4;
    }

    /* Rampa de madeira: começa rente ao chão e termina em degrau, como um trampolim. */
    addRamp(x0, len, h) {
      const r = { x0, x1: x0 + len, len, h, y0: this.base(x0), s0: this.baseSlope(x0) };
      this.ramps.push(r);
      return r;
    }
    static rampY(r, x) { const t = (x - r.x0) / r.len; return r.y0 + r.s0 * (x - r.x0) - r.h * Math.pow(t, 1.9); }
    static rampSlope(r, x) { const t = (x - r.x0) / r.len; return r.s0 - r.h * 1.9 / r.len * Math.pow(t, 0.9); }

    /* Altura do chão em x para um corpo cujo centro está em cx. O lado do centro importa
       nos degraus: quem já passou da ponta da rampa não esbarra mais nela por trás. */
    height(x, cx) {
      const g = this.gaps.length ? this.gapAt(cx === undefined ? x : cx) : null;
      return g ? this.base(x) + g.depth : this.top(x, cx);
    }
    /* Ribanceira aberta em x (com folga `pad`), ou null. A que já engoliu alguém fica tampada com uma lona (`shut`). */
    gapAt(x, pad) { const p = pad || 0; for (let i = 0; i < this.gaps.length; i++) { const g = this.gaps[i]; if (!g.shut && x > g.x0 - p && x < g.x1 + p) return g; } return null; }
    /* Quem anda pela pista (caminhão, viatura, pedra) salta a ribanceira: altura do salto em x. */
    leap(x) { const g = this.gapAt(x, 90); return g ? Math.sin((x - g.x0 + 90) / (g.x1 - g.x0 + 180) * Math.PI) * 150 : 0; }
    /* Altura da pista com as rampas, como se não houvesse ribanceira. */
    top(x, cx) {
      if (cx === undefined) cx = x;
      if (cx > 0) { if (x <= 0) x = 0.01; } else if (x > 0) x = 0;
      let y = this.base(x);
      for (let i = 0; i < this.ramps.length; i++) {
        const r = this.ramps[i];
        if (cx <= r.x1 && x > r.x0 && x <= r.x1) y = Math.min(y, Terrain.rampY(r, x));
      }
      return y;
    }
    slope(x, cx) {
      if (cx === undefined) cx = x;
      if (cx > 0) { if (x <= 0) x = 0.01; } else if (x > 0) x = 0;
      for (let i = 0; i < this.ramps.length; i++) {
        const r = this.ramps[i];
        if (cx <= r.x1 && x > r.x0 && x <= r.x1 && Terrain.rampY(r, x) < this.base(x)) return Terrain.rampSlope(r, x);
      }
      return this.baseSlope(x);
    }
    angle(x) { return Math.atan(this.slope(x)); }
  }

  /* ---------- corpo ---------- */
  /* Círculos do corpo em repouso, olhando para a direita: [x, y, raio, é roda?].
     A sola das rodas fica sempre 30 px abaixo do centro, em todos os veículos. */
  const upper = [[7, -45, 21, 0], [-19, -14, 11, 0], [23, -12, 10, 0]];
  const SHAPES = {
    skate: [[-21, 24, 6, 1], [21, 24, 6, 1], ...upper],
    patins: [[-17, 24, 6, 1], [17, 24, 6, 1], ...upper],
    // uma roda no desenho; dois apoios quase juntos para não rolar como bola
    monociclo: [[-7, 16, 14, 1], [7, 16, 14, 1], ...upper],
    bmx: [[-25, 16, 14, 1], [25, 16, 14, 1], ...upper],
    snowboard: [[-30, 24, 6, 1], [30, 24, 6, 1], ...upper]
  };
  const FOOT = 30;             // distância do centro até a sola
  const INERTIA = 2300;        // inércia por unidade de massa
  const STICK_V = 135;         // impacto mais fraco que isso não quica: assenta
  const SCRAPE = 0.42;         // atrito de quando o corpo (e não a roda) raspa no chão
  const SPIN_MAX = 14;

  class Body {
    constructor() { this.shape = SHAPES.skate; this.place(0, 0); }

    place(x, y) {
      this.x = x; this.y = y; this.vx = 0; this.vy = 0;
      this.a = 0; this.w = 0;            // ângulo e velocidade angular
      this.wheelT = 9; this.touchT = 9;  // segundos desde o último contato (rodas / qualquer)
      this.hit = 0; this.hitWheel = false; this.hitX = x; this.hitY = y;
    }
    setVehicle(id) { this.shape = SHAPES[id] || SHAPES.skate; }
    get speed() { return Math.hypot(this.vx, this.vy); }

    move(h) {
      this.x += this.vx * h; this.y += this.vy * h;
      this.w = clamp(this.w, -SPIN_MAX, SPIN_MAX);
      this.a += this.w * h;
      this.wheelT += h; this.touchT += h;
    }

    /* Resolve o contato com o terreno. Guarda em this.hit a força do maior impacto do
       passo, para o jogo reagir (som, poeira, tremor). */
    collide(T, restWheel, restBody, prevX) {
      this.hit = 0; this.hitWheel = false;

      // degraus: a ponta da mega-rampa e o fim das rampas de madeira são paredes por trás
      if (this.vx < 0 && prevX > 0 && this.x <= 0 && this.y > -C.RAMP_H - 8) { this.x = 1; this.vx = -this.vx * 0.35; }
      for (let i = 0; i < T.ramps.length; i++) {
        const r = T.ramps[i];
        if (this.vx < 0 && prevX > r.x1 && this.x <= r.x1 && this.y > Terrain.rampY(r, r.x1) - 8) { this.x = r.x1 + 1; this.vx = -this.vx * 0.35; }
      }

      // com o veículo quase alinhado ao chão, a suspensão absorve a pancada: o quique vira
      // altura, e não rodopio
      const level = Math.abs(wrap(this.a - Math.atan(T.slope(this.x)))) < 0.62 ? 0.24 : 1;
      const cos = Math.cos(this.a), sin = Math.sin(this.a), S = this.shape;
      for (let i = 0; i < S.length; i++) {
        const s = S[i], px = s[0] * cos - s[1] * sin, py = s[0] * sin + s[1] * cos, rad = s[2];
        const wx = this.x + px, wy = this.y + py, gy = T.height(wx, this.x);
        if (wy + rad * 1.6 < gy) continue;
        const k = T.slope(wx, this.x), il = 1 / Math.sqrt(1 + k * k), nx = k * il, ny = -il;
        const pen = rad - (gy - wy) * il;
        if (pen <= 0) continue;
        this.x += nx * pen; this.y += ny * pen;
        this.touchT = 0; if (s[3]) this.wheelT = 0;

        const rx = px - nx * rad, ry = py - ny * rad;              // do centro ao ponto de contato
        const rn = (rx * ny - ry * nx) * (s[3] ? level : 1);       // braço de alavanca da pancada
        const vn = this.vx * nx + this.vy * ny + this.w * rn;
        if (vn >= 0) continue;
        const e = -vn > STICK_V ? (s[3] ? restWheel : restBody) : 0;
        const j = -(1 + e) * vn / (1 + rn * rn / INERTIA);
        this.vx += j * nx; this.vy += j * ny; this.w += rn * j / INERTIA;
        if (!s[3]) {                                               // corpo raspando: atrito
          const tx = -ny, ty = nx, rt = rx * ty - ry * tx;
          const vt = (this.vx - this.w * ry) * tx + (this.vy + this.w * rx) * ty;
          const jt = clamp(-vt / (1 + rt * rt / INERTIA), -SCRAPE * j, SCRAPE * j);
          this.vx += jt * tx; this.vy += jt * ty; this.w += rt * jt / INERTIA;
        }
        if (-vn > this.hit) { this.hit = -vn; this.hitWheel = !!s[3]; this.hitX = wx - nx * rad; this.hitY = wy - ny * rad; }
      }

      // garantia final: aconteça o que acontecer, o centro nunca fica enterrado
      const g = T.height(this.x);
      if (!(this.y <= g - 10)) { this.y = g - FOOT; if (!(this.vy < 0)) this.vy = 0; }
      if (this.x < C.WALL_X) { this.x = C.WALL_X; this.vx = Math.abs(this.vx) * 0.4; }
    }

    /* Quica num círculo elástico (planeta). Devolve a força do impacto, ou 0 se não tocou. */
    bounceOff(cx, cy, cr, kick, rest) {
      const dx = this.x - cx, dy = this.y - cy, d = Math.hypot(dx, dy) || 1, min = cr + FOOT;
      if (d >= min) return 0;
      const nx = dx / d, ny = dy / d;
      this.x = cx + nx * min; this.y = cy + ny * min;
      const vn = this.vx * nx + this.vy * ny;
      if (vn >= 0) return 0;
      const out = Math.max(kick, -vn * rest);
      this.vx += nx * (out - vn); this.vy += ny * (out - vn);
      this.w = clamp((nx * this.vy - ny * this.vx) * 0.011, -9, 9);
      this.touchT = 0;
      return -vn;
    }
  }

  /* ---------- atmosfera ---------- */
  /* Fração da gravidade e densidade do ar numa altitude (px). */
  const gravityAt = alt => 1 - (1 - C.G_SPACE) * smooth(inv(C.G_FADE_LO, C.G_FADE_HI, alt));
  const airAt = alt => 1 - 0.88 * smooth(inv(2500, 11500, alt));

  CCR.physics = { Terrain, Body, gravityAt, airAt, FOOT, SHAPES, wrap };
})(typeof globalThis !== 'undefined' ? globalThis : window);
