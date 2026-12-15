'use strict';
/* PinballElements.js — atuadores e sensores de pinball: flippers, pop bumpers, slingshots,
   kickers (VUK), rampa elevada (zLayer), balde de bola grátis. */

/* Flipper de meio de campo, preso à parede lateral. Cinemático: o ângulo é movido à taxa fixa
   (56° em 0,05s) e a velocidade da superfície no ponto de contato é somada ao impulso da bola. */
class Flipper {
  constructor(side) {                       // side: -1 esquerda, +1 direita
    this.side = side;
    this.sx = side < 0 ? 1 : -1;            // direção horizontal da palheta
    this.px = side < 0 ? 125 : 415;       // afastada da parede, mais perto da bola (centro)
    this.py = 538;                          // ~56% da altura
    this.len = 110; this.rad = 8; this.e = 0.5;
    this.rest = 28 * Math.PI / 180;         // repouso: apontando para baixo/centro
    this.active = -28 * Math.PI / 180;      // ativa: levantada
    this.angle = this.rest; this.prev = this.rest;
    this.rate = (56 * Math.PI / 180) / 0.05;
    this.pressed = false;
  }
  pointAt(t, a) { return [this.px + this.sx * Math.cos(a) * this.len * t, this.py + Math.sin(a) * this.len * t]; }
  update(h) {
    this.prev = this.angle;
    const target = this.pressed ? this.active : this.rest;
    const d = target - this.angle, m = this.rate * h;
    this.angle += Math.abs(d) <= m ? d : Math.sign(d) * m;
  }
  /* CCD simplificado: testa o segmento da trajetória da bola (início, meio e fim do sub-step). */
  collide(b, h) {
    const a = this.pointAt(0, this.angle), z = this.pointAt(1, this.angle);
    const velAt = t => {
      const p0 = this.pointAt(t, this.prev), p1 = this.pointAt(t, this.angle);
      return [(p1[0] - p0[0]) / h, (p1[1] - p0[1]) / h];
    };
    const cx = b.x, cy = b.y;
    const samples = [[b.px, b.py], [(b.px + cx) / 2, (b.py + cy) / 2], [cx, cy]];
    for (const s of samples) {
      b.x = s[0]; b.y = s[1];
      const r = bounceCapsule(b, a[0], a[1], z[0], z[1], this.rad, this.e, velAt);
      if (r) return r;
    }
    b.x = cx; b.y = cy;
    return null;
  }
}

/* Pop bumper (cogumelo): impulso radial constante de 650 px/s e +250 pontos */
class Bumper {
  constructor(x, y, r = 22) { this.x = x; this.y = y; this.r = r; this.pulse = 0; }
  collide(b) {
    const r = bounceCircle(b, this.x, this.y, this.r, 0.5);
    if (!r) return false;
    b.vx = r.nx * 650; b.vy = r.ny * 650;
    this.pulse = 1;
    return true;
  }
}

/* Slingshot: triângulo acima do flipper; só a face interna (voltada ao centro) dá o impulso. */
class Sling {
  constructor(side) {
    const m = side < 0 ? (x => x) : (x => 540 - x);
    this.a = [m(30), 430]; this.c = [m(100), 500]; this.b = [m(30), 500];   // a-c = face interna
    this.cool = 0; this.flash = 0;
  }
  collide(b) {
    if (this.cool > 0) return null;
    const r = bounceCapsule(b, this.a[0], this.a[1], this.c[0], this.c[1], 4, 0.3, null);
    if (r && r.vn < -40) {
      b.vx += r.nx * 520; b.vy += r.ny * 520;
      this.cool = 0.12; this.flash = 1;
      return r;
    }
    return null;
  }
}

/* Kicker / VUK: captura a bola por 0,5s e a dispara com vetor fixo de volta ao topo */
class Kicker {
  constructor(x, y, vx, vy) { this.x = x; this.y = y; this.r = 16; this.vx = vx; this.vy = vy; this.cool = 0; this.glow = 0; }
}

/* Rampa/habitrail elevado: a bola sobe pela canaleta (zLayer = 1) e volta ao topo */
class Ramp {
  constructor() {
    this.path = [[505, 490], [505, 160], [492, 118], [440, 100]];
    this.entry = { x0: 486, x1: 520, y0: 380, y1: 490 };
    this.speed = 780;
    this.exitV = [-300, 40];
    this.seg = []; this.total = 0;
    for (let i = 1; i < this.path.length; i++) {
      const l = Math.hypot(this.path[i][0] - this.path[i - 1][0], this.path[i][1] - this.path[i - 1][1]);
      this.seg.push(l); this.total += l;
    }
  }
  canEnter(b) {
    const e = this.entry;
    return b.z === 0 && (b.rampUses || 0) < 2 && b.vy < -220 && b.x >= e.x0 && b.x <= e.x1 && b.y >= e.y0 && b.y <= e.y1;
  }
  enter(b) { b.rampUses = (b.rampUses || 0) + 1; b.z = 1; b.ramp = { s: Math.max(0, this.path[0][1] - b.y) }; b.vx = 0; b.vy = 0; }
  posAt(s) {
    let acc = 0;
    for (let i = 0; i < this.seg.length; i++) {
      if (s <= acc + this.seg[i]) {
        const t = (s - acc) / this.seg[i], p = this.path[i], q = this.path[i + 1];
        return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      }
      acc += this.seg[i];
    }
    return this.path[this.path.length - 1];
  }
  /* Avança a bola pela rampa; devolve true quando ela desce de volta à mesa */
  advance(b, h) {
    b.ramp.s += this.speed * h;
    if (b.ramp.s >= this.total) {
      const e = this.path[this.path.length - 1];
      b.x = e[0]; b.y = e[1]; b.px = b.x; b.py = b.y;
      b.vx = this.exitV[0]; b.vy = this.exitV[1];
      b.z = 0; b.ramp = null;
      return true;
    }
    const p = this.posAt(b.ramp.s);
    b.x = p[0]; b.y = p[1]; b.px = b.x; b.py = b.y;
    return false;
  }
}

/* Balde de bola grátis: desliza de um lado a outro na base da tela */
class Bucket {
  constructor() { this.x = 270; this.w = 110; this.dir = 1; this.speed = 110; this.visible = true; this.flash = 0; }
  update(h) {
    this.x += this.dir * this.speed * h;
    const lim = this.w / 2 + TABLE.L;
    if (this.x > TABLE.R - lim + TABLE.L) { this.x = TABLE.R - lim + TABLE.L; this.dir = -1; }
    if (this.x < lim) { this.x = lim; this.dir = 1; }
  }
  catches(b) { return this.visible && Math.abs(b.x - this.x) < this.w / 2 - 6; }
}

/* Guia lateral (inlane): rampa fixa que leva a bola da parede até a palheta */
class Guide {
  constructor(side) {
    const m = side < 0 ? (x => x) : (x => 540 - x);
    this.a = [m(22), 506]; this.b = [m(118), 540];
  }
  collide(b) { return bounceCapsule(b, this.a[0], this.a[1], this.b[0], this.b[1], 5, 0.3, null); }
}
