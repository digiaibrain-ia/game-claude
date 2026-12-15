'use strict';
/* PhysicsEngine.js — física 2D plana (X,Y). A profundidade 2.5D é só visual (Renderer25D.js).
   Sub-stepping: o loop de física roda PHYS.sub vezes por frame (4 x 60Hz = 240Hz). */

const TABLE = { W: 540, H: 960, L: 20, R: 520, T: 56 };   // área jogável (coordenadas lógicas)
const PHYS = {
  g: 470,            // gravidade reduzida (mesa inclinada), px/s²
  sub: 4,            // sub-steps por frame
  drag: 0.999,       // arrasto por sub-step
  wallE: 0.35,       // restituição das paredes
  pegE: 0.78,        // restituição dos pinos
  maxSpeed: 1100,    // velocidade máxima da bola, px/s
  ballR: 9,
  pegR: 11,
  launchSpeed: 640
};

class Ball {
  constructor(x, y, vx, vy) {
    this.x = x; this.y = y; this.px = x; this.py = y;
    this.vx = vx; this.vy = vy;
    this.r = PHYS.ballR;
    this.z = 0;              // altura em px (0 = na mesa); só a rampa e o voo levantam a bola
    this.vz = 0;             // velocidade vertical durante o voo
    this.air = false;        // voando: passa por cima de tudo, só as paredes contam
    this.track = null;       // estado enquanto anda numa rampa (RampTrack.js)
    this.hold = null;        // presa num kicker, magneto ou canhão: { kind, el, t }
    this.trackCool = 0;      // tempo sem poder entrar numa rampa
    this.portalCool = 0;     // tempo sem poder entrar num portal
    this.lift = null;        // marco B2: subindo pela pista de retorno do salva-bola: { s }
    this.parked = false;     // marco B2: chegou ao topo da pista de retorno, espera a jogada acabar
    this.fireball = false;   // marco B3 (vaso "bola de fogo"): atravessa pinos em vez de ricochetear
    this.orangePull = false; // marco B3 (vaso "ímã"): puxão contínuo rumo ao laranja mais próximo
    this.slowT = 0;          // tempo seguido quase parada (anti-travamento)
    this.clearedHit = false;
    this.dead = false;
    this.trail = [];
  }
  get speed() { return Math.hypot(this.vx, this.vy); }
}

/* Ponto mais próximo de (px,py) no segmento A-B; t em [0,1] */
function closestOnSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  let t = l2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return { x: ax + dx * t, y: ay + dy * t, t };
}

/* Bola x círculo estático: separa posicionalmente e reflete a velocidade com restituição e. */
function bounceCircle(b, cx, cy, cr, e) {
  const dx = b.x - cx, dy = b.y - cy, rs = b.r + cr, d2 = dx * dx + dy * dy;
  if (d2 >= rs * rs) return null;
  const d = Math.sqrt(d2);
  const nx = d > 1e-6 ? dx / d : 0, ny = d > 1e-6 ? dy / d : -1;
  b.x = cx + nx * (rs + 0.01);
  b.y = cy + ny * (rs + 0.01);
  const vn = b.vx * nx + b.vy * ny;
  if (vn < 0) { b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; }
  return { nx, ny, vn };
}

/* Bola x cápsula (segmento com espessura). velAt(t) devolve a velocidade da superfície no ponto t
   (flippers móveis) — a velocidade relativa é usada na reflexão, somando o impulso da palheta. */
function bounceCapsule(b, ax, ay, bx, by, rad, e, velAt) {
  const c = closestOnSegment(b.x, b.y, ax, ay, bx, by);
  const dx = b.x - c.x, dy = b.y - c.y, rs = b.r + rad, d2 = dx * dx + dy * dy;
  if (d2 >= rs * rs) return null;
  const d = Math.sqrt(d2);
  const nx = d > 1e-6 ? dx / d : 0, ny = d > 1e-6 ? dy / d : -1;
  b.x = c.x + nx * (rs + 0.01);
  b.y = c.y + ny * (rs + 0.01);
  const vf = velAt ? velAt(c.t) : [0, 0];
  const rvx = b.vx - vf[0], rvy = b.vy - vf[1];
  const vn = rvx * nx + rvy * ny;
  if (vn < 0) { b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; }
  return { nx, ny, vn, t: c.t };
}

/* Paredes da mesa */
function collideWalls(b) {
  let hit = false;
  if (b.x < TABLE.L + b.r) { b.x = TABLE.L + b.r; if (b.vx < 0) b.vx = -b.vx * PHYS.wallE; hit = true; }
  else if (b.x > TABLE.R - b.r) { b.x = TABLE.R - b.r; if (b.vx > 0) b.vx = -b.vx * PHYS.wallE; hit = true; }
  if (b.y < TABLE.T + b.r) { b.y = TABLE.T + b.r; if (b.vy < 0) b.vy = -b.vy * PHYS.wallE; hit = true; }
  return hit;
}

/* O segmento A-B (movimento da bola no sub-step) cruza o segmento C-D (boca de rampa, spinner)? */
function segCross(ax, ay, bx, by, cx, cy, dx, dy) {
  const d1 = (dx - cx) * (ay - cy) - (dy - cy) * (ax - cx);
  const d2 = (dx - cx) * (by - cy) - (dy - cy) * (bx - cx);
  const d3 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  const d4 = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax);
  return ((d1 > 0) !== (d2 > 0)) && ((d3 > 0) !== (d4 > 0));
}

/* Pino que gira: colide como um pino parado e, pelo atrito, passa à bola parte da velocidade da superfície
   (spin em px/s, sinal = sentido do giro). */
function bounceCircleSpin(b, cx, cy, cr, e, spin) {
  const r = bounceCircle(b, cx, cy, cr, e);
  if (!r || !spin) return r;
  const tx = -r.ny, ty = r.nx;
  const vt = b.vx * tx + b.vy * ty;
  const dv = (spin - vt) * 0.45;
  b.vx += tx * dv; b.vy += ty * dv;
  return r;
}

function limitSpeed(b) {
  const s = Math.hypot(b.vx, b.vy);
  if (s > PHYS.maxSpeed) { const k = PHYS.maxSpeed / s; b.vx *= k; b.vy *= k; }
}
