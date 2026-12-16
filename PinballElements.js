'use strict';
/* PinballElements.js — atuadores e sensores de pinball: flippers, pop bumpers, slingshots, kickers (VUK),
   spinner, magneto, portal, alvos que caem, canhões, trampolins de borracha e balde de bola grátis.
   As rampas com física ficam em RampTrack.js. */

/* Flipper de meio de campo, preso à parede lateral. Cinemático: o ângulo é movido à taxa fixa
   (56° em 0,05s) e a velocidade da superfície no ponto de contato é somada ao impulso da bola.
   opts permite outra posição/tamanho (marco B2: mini-palhetas, nos mesmos botões). */
class Flipper {
  constructor(side, opts = {}) {            // side: -1 esquerda, +1 direita
    this.side = side;
    this.sx = side < 0 ? 1 : -1;            // direção horizontal da palheta
    this.px = opts.px != null ? opts.px : (side < 0 ? 125 : 415);  // afastada da parede, mais perto da bola (centro)
    this.py = opts.py != null ? opts.py : 538;                      // ~56% da altura
    this.len = opts.len || 110; this.rad = opts.rad || 8; this.e = 0.5;
    this.rest = (opts.rest != null ? opts.rest : 28) * Math.PI / 180;    // repouso: apontando para baixo/centro
    this.active = (opts.active != null ? opts.active : -28) * Math.PI / 180;   // ativa: levantada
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
  /* "loop de bola": dois bumpers perto um do outro podem trocar a bola entre si quicando sempre com a
     mesma força — o impulso perde força a cada quique seguido em menos de 0,6 s (sem tocar em mais nada
     no meio), até a bola sair naturalmente, como um bumper de verdade perdendo o jeito. */
  collide(b, t) {
    const r = bounceCircle(b, this.x, this.y, this.r, 0.5);
    if (!r) return false;
    b.bumperStreak = (b.lastBumperT != null && t - b.lastBumperT < 0.6) ? (b.bumperStreak || 0) + 1 : 1;
    b.lastBumperT = t;
    const speed = b.bumperStreak > 4 ? Math.max(220, 650 - (b.bumperStreak - 4) * 90) : 650;
    b.vx = r.nx * speed; b.vy = r.ny * speed;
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

/* Kicker / VUK: captura a bola por 0,5s e a dispara com vetor fixo de volta ao topo (uma bola por vez) */
class Kicker {
  constructor(x, y, vx, vy) { this.x = x; this.y = y; this.r = 16; this.vx = vx; this.vy = vy; this.cool = 0; this.glow = 0; this.busy = false; }
}

/* Spinner de verdade: placa num eixo atravessando a pista. A bola atravessa (não bloqueia), dá giro
   proporcional à velocidade com que cruza e perde um pouco de velocidade. A pontuação por meia-volta
   é contada no PeggleBoard (uma vez por sub-step, não por bola). */
class SpinnerGate {
  constructor(a, b) {
    this.a = a; this.b = b;
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
    this.n = [-dy / L, dx / L];
    this.angle = 0; this.omega = 0; this.acc = 0;
  }
  cross(ball) {
    if (!segCross(ball.px, ball.py, ball.x, ball.y, this.a[0], this.a[1], this.b[0], this.b[1])) return false;
    const vn = Math.abs(ball.vx * this.n[0] + ball.vy * this.n[1]);
    this.omega = Math.min(60, this.omega + vn * 0.03);
    ball.vx *= 0.96; ball.vy *= 0.96;
    return true;
  }
  /* Gira e devolve quantas meias-voltas completou neste passo */
  update(h) {
    this.angle += this.omega * h; this.acc += this.omega * h;
    let n = 0;
    while (this.acc >= Math.PI) { this.acc -= Math.PI; n++; }
    this.omega *= Math.pow(0.996, h * 240);
    if (this.omega < 0.05) this.omega = 0;
    return n;
  }
}

/* Magneto "Olho de Hórus": puxa a bola para o centro, segura um instante e a lança na direção do
   pino laranja mais próximo. Segura uma bola por vez; depois de lançar, desliga por um tempo. */
class Magnet {
  constructor(x, y, R = 34) {
    this.x = x; this.y = y; this.R = R;
    this.force = 1400; this.throwSpeed = 560; this.hold = 0.45; this.coolTime = 1.8;
    this.cool = 0; this.busy = false; this.glow = 0;
    this.streak = 0; this.hitCountAtGrab = 0;   // anti-ressonância: pegar/lançar sem progresso entre as vezes
  }
  /* Campo de atração; devolve true quando a bola chega ao centro devagar o bastante (captura) */
  pull(b, h) {
    if (this.cool > 0 || this.busy) return false;
    const dx = this.x - b.x, dy = this.y - b.y, d = Math.hypot(dx, dy);
    if (d >= this.R) return false;
    if (d < 9 && b.speed < 520) return true;
    const a = this.force * (1 - d / this.R) / (d || 1);
    b.vx += dx * a * h; b.vy += dy * a * h;
    return false;
  }
}

/* Portal de mão única: entrou no A, sai pelo B na direção de saída, com velocidade limitada */
class Portal {
  constructor(def) {
    this.a = { ...def.a }; this.b = { ...def.b };
    this.minV = 300; this.maxV = 620; this.flash = 0;
  }
  tryWarp(ball) {
    if ((ball.portalCool || 0) > 0) return false;
    if (Math.hypot(ball.x - this.a.x, ball.y - this.a.y) >= this.a.r) return false;
    const sp = Math.max(this.minV, Math.min(this.maxV, ball.speed));
    ball.px = ball.x = this.b.x; ball.py = ball.y = this.b.y;
    ball.vx = Math.cos(this.b.angle) * sp; ball.vy = Math.sin(this.b.angle) * sp;
    ball.portalCool = 0.6; ball.trail = [];
    this.flash = 1;
    return true;
  }
}

/* Banco de alvos que caem: cada alvo cai ao ser atingido; com todos caídos o PeggleBoard paga o bônus,
   e o banco volta a subir depois de um tempo (só quando nenhuma bola está em cima de um alvo). */
class DropBank {
  constructor(def) {
    this.targets = def.targets.map(([x, y]) => ({ x, y, w: 22, rad: 3.5, up: true, flash: 0 }));
    this.bonus = def.bonus || 2000;
    this.done = false; this.resetT = 0;
  }
  seg(t) { return [t.x - t.w / 2 + t.rad, t.y, t.x + t.w / 2 - t.rad, t.y]; }
  /* Colisão com os alvos em pé; devolve o alvo derrubado (ou null) */
  collide(b) {
    for (const t of this.targets) {
      if (!t.up) continue;
      const [ax, ay, bx, by] = this.seg(t);
      if (bounceCapsule(b, ax, ay, bx, by, t.rad, 0.5, null)) { t.up = false; t.flash = 1; return t; }
    }
    return null;
  }
  get allDown() { return this.targets.every(t => !t.up); }
  update(h, balls) {
    if (this.resetT <= 0) return;
    this.resetT -= h;
    if (this.resetT > 0) return;
    const blocked = this.targets.some(t => balls.some(b => {
      const [ax, ay, bx, by] = this.seg(t), c = closestOnSegment(b.x, b.y, ax, ay, bx, by);
      return Math.hypot(b.x - c.x, b.y - c.y) < b.r + t.rad + 2;
    }));
    if (blocked) { this.resetT = 0.2; return; }
    this.targets.forEach(t => { t.up = true; t.flash = 1; });
    this.done = false;
  }
}

/* Canhão lateral (embaixo das palhetas): captura a bola que desce pela lateral e a lança pelo ar, por cima
   dos pinos, num tiro balístico que pousa exatamente em "land" (no alto da subida). Gasta a carga. */
const CANNON_SPREAD = 0.15;   // variação de mira a cada disparo, em radianos (~8,6°)
const CANNON_OVERSHOOT_PX = 40; // o quanto a bola sobe além da altura do alvo antes de cair de volta (limitado pela parede de cima)
class Cannon {
  constructor(def) {
    this.side = def.side; this.x = def.x; this.y = def.y;
    this.zone = def.zone; this.baseLand = def.land; this.land = def.land;
    this.lit = true; this.glow = 0; this.hold = 0.5; this.busy = false;
    this.shots = 0; this.aimOffset = 0;    // giro automático: a mira varia um pouco a cada disparo
  }
  inZone(b) { const z = this.zone; return b.x >= z[0] && b.x <= z[1] && b.y >= z[2] && b.y <= z[3]; }
  get baseAngle() { return Math.atan2(this.land[1] - this.y, this.land[0] - this.x); }
  get aimAngle() { return this.baseAngle + this.aimOffset; }
  /* Escolhe o laranja ainda não tocado mais perto deste canhão como alvo do próximo tiro (chamado na
     captura da bola, pra mirar de verdade nas bolas objetivo da fase); sem laranja restante, mantém o
     ponto padrão de sempre. */
  aimAt(pegs) {
    let best = null, bd = Infinity;
    for (const p of pegs) {
      if (p.cleared || p.hit || p.type !== 'orange') continue;
      const d = Math.hypot(p.x - this.x, p.y - this.y);
      if (d < bd) { bd = d; best = p; }
    }
    this.land = best ? [best.x, best.y] : this.baseLand;
  }
  /* No ar não há atrito da mesa: vy0 leva a bola até a altura do pouso; vz faz o voo durar o mesmo tempo.
     A cada disparo a mira gira um pouco (5 posições fixas, sem aleatório, pra ficar determinístico).
     O primeiro disparo usa offset 0 (pousa exatamente em "land"); os seguintes alternam ao redor dele.
     A bola sobe um pouco ALÉM da altura do alvo (OS) e cai de volta antes de pousar — senão, como o alvo
     fica sempre acima do canhão, ela "flutuava" até lá sem nunca descer, e não parecia um tiro balístico.
     OS é limitado pela distância até a parede de cima da mesa, pra esse extra de subida não bater nela. */
  launch(b) {
    const OFFSETS = [0, 1, -1, 0.5, -0.5];
    this.aimOffset = OFFSETS[this.shots % OFFSETS.length] * CANNON_SPREAD;
    this.shots++;
    const dist = Math.hypot(this.land[0] - this.x, this.land[1] - this.y);
    const lx = this.x + Math.cos(this.aimAngle) * dist, ly = this.y + Math.sin(this.aimAngle) * dist;
    const dy = this.y - ly;
    const headroom = Math.max(0, ly - (TABLE.T + PHYS.ballR) - 15);
    const os = Math.min(CANNON_OVERSHOOT_PX, headroom);
    const tUp = Math.sqrt(2 * Math.max(dy + os, 1) / PHYS.g), tDown = Math.sqrt(2 * os / PHYS.g);
    const T = tUp + tDown;
    const vy = -Math.sqrt(2 * PHYS.g * Math.max(dy + os, 1));
    b.px = b.x = this.x; b.py = b.y = this.y;
    b.vx = (lx - this.x) / T; b.vy = vy;
    b.air = true; b.z = 0.01; b.vz = GZ * T / 2;
  }
}

/* Trampolim de borracha: rebate com pelo menos "boost" px/s na direção da normal */
class Rubber {
  constructor(a, b) { this.a = a; this.b = b; this.rad = 5; this.e = 0.6; this.boost = 380; this.flash = 0; }
  collide(ball) {
    const r = bounceCapsule(ball, this.a[0], this.a[1], this.b[0], this.b[1], this.rad, this.e, null);
    if (!r || r.vn > -30) return null;              // encostada/rolando: sem impulso extra
    const vn = ball.vx * r.nx + ball.vy * r.ny;
    if (vn < this.boost) { ball.vx += r.nx * (this.boost - vn); ball.vy += r.ny * (this.boost - vn); }
    this.flash = 1;
    return r;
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

/* Pista de retorno do salva-bola (marco B2): sobe pela moldura esquerda até perto do lançador.
   Reaproveita TrackPath (RampTrack.js) só para a geometria; a bola anda a velocidade fixa (não é
   teletransporte: o trajeto é percorrido em tempo real) e não colide com nada nesse trecho. */
class ReturnLane {
  constructor(pts) { this.path = new TrackPath(pts, pts.map(() => 0)); this.speed = 480; }
  enter(b) { b.lift = { s: 0 }; b.vx = 0; b.vy = 0; b.z = 0; b.air = false; b.trail = []; }
  advance(b, h) {
    const st = b.lift;
    st.s = Math.min(this.path.len, st.s + this.speed * h);
    const p = this.path.pos(st.s);
    b.x = p[0]; b.y = p[1];
    if (st.s >= this.path.len) { b.lift = null; b.parked = true; }
  }
}

/* Guia lateral (inlane): rampa fixa que leva a bola da parede até a palheta */
class Guide {
  constructor(side) {
    const m = side < 0 ? (x => x) : (x => 540 - x);
    this.a = [m(22), 506]; this.b = [m(118), 540];
  }
  collide(b) { return bounceCapsule(b, this.a[0], this.a[1], this.b[0], this.b[1], 5, 0.3, null); }
}
