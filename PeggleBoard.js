'use strict';
/* PeggleBoard.js — regras do jogo: pinos, pontuação, multiplicador, turnos, Extreme Fever,
   integração com os elementos de pinball. Nada aqui desenha na tela. */

const FEVER_POINTS = [10000, 50000, 100000, 50000, 10000];
const PEG_COLORS = { blue: '#4f86ff', orange: '#ff8a1f', green: '#2fd46b', purple: '#b866ff' };

class Game {
  constructor(audio) {
    this.audio = audio;
    this.best = 0;
    try { this.best = +localStorage.getItem('templo-best') || 0; } catch (e) { /* sem storage */ }
    this.keyL = false; this.keyR = false; this.ptrL = 0; this.ptrR = 0;
    this.aim = Math.PI / 2;
    this.launcher = { x: 270, y: 92 };
    this.time = 0; this.simT = 0; this.stateT = 0;
    this.loadLevel(0, 'menu');
  }

  setState(s) { this.state = s; this.stateT = 0; }

  loadLevel(i, state = 'aim') {
    const d = LevelData.build(i);
    this.levelIdx = i % LevelData.count;
    this.levelName = d.name;
    this.pegs = d.pegs.map(p => ({
      x: p.x, y: p.y, x0: p.x, y0: p.y, r: PHYS.pegR, type: p.type,
      hit: false, cleared: false, glow: 0, purple: false, motion: p.motion ? { ...p.motion } : null
    }));
    this.bumpers = d.bumpers.map(b => new Bumper(b.x, b.y, b.r));
    this.flippers = [new Flipper(-1), new Flipper(1)];
    this.slings = [new Sling(-1), new Sling(1)];
    this.guides = [];                       // palhetas isoladas: sem guias ligando à parede
    this.kickers = [new Kicker(40, 300, 280, -560)];
    this.ramp = new Ramp();
    this.rollovers = [215, 270, 325].map(x => ({ x, y: 76, lit: false, flash: 0, resetT: 0 }));
    this.spinner = { x: 48, y: 240, angle: 0, omega: 0, acc: 0 };
    this.bucket = new Bucket();
    this.balls = []; this.particles = []; this.floaters = [];
    this.ballsLeft = 10; this.score = 0; this.shotHits = 0;
    this.orangeTotal = this.pegs.filter(p => p.type === 'orange').length;
    this.orangeDone = 0; this.mult = 1;
    this.fever = false; this.feverT = 0; this.timeScale = 1;
    this.prevPressed = [false, false];
    this.pickPurple();
    this.setState(state);
  }

  /* ---------- fluxo de turno ---------- */
  tap() {                                   // toque em telas de menu / vitória / derrota
    if (this.stateT < 0.5) return;
    if (this.state === 'menu') this.loadLevel(0, 'aim');
    else if (this.state === 'win') this.loadLevel(this.levelIdx + 1, 'aim');
    else if (this.state === 'lose') this.loadLevel(this.levelIdx, 'aim');
  }

  setAim(x, y) {
    let a = Math.atan2(y - this.launcher.y, x - this.launcher.x);
    if (a < 0.17) a = x > this.launcher.x ? 0.17 : Math.PI - 0.17;
    if (a > Math.PI - 0.17) a = Math.PI - 0.17;
    this.aim = a;
  }

  fire() {
    if (this.state !== 'aim' || this.ballsLeft <= 0) return;
    this.ballsLeft--; this.shotHits = 0; this.noHitT = 0;
    const c = Math.cos(this.aim), s = Math.sin(this.aim), L = this.launcher;
    this.balls.push(new Ball(L.x + c * 30, L.y + s * 30, c * PHYS.launchSpeed, s * PHYS.launchSpeed));
    this.audio.launch();
    this.setState('play');
  }

  pickPurple() {
    this.pegs.forEach(p => { p.purple = false; });
    const c = this.pegs.filter(p => !p.cleared && !p.hit && p.type === 'blue');
    if (c.length) c[Math.floor(Math.random() * c.length)].purple = true;
  }

  updateMult() {
    const f = (this.orangeTotal - this.orangeDone) / this.orangeTotal;
    this.mult = f >= 0.8 ? 1 : f >= 0.6 ? 2 : f >= 0.4 ? 3 : f >= 0.2 ? 5 : 10;
  }

  addScore(pts, x, y, color = '#fff', size = 16) {
    this.score += pts;
    this.floaters.push({ x, y, text: '+' + pts, life: 0.9, max: 0.9, color, size });
  }
  say(text, color = '#ffe08a', y = 330) {
    this.floaters.push({ x: 270, y, text, life: 1.8, max: 1.8, color, size: 28, big: true });
  }

  burst(x, y, color, n = 8, speed = 160) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = speed * (0.3 + Math.random());
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: 0.6 + Math.random() * 0.4, max: 1, color, size: 2 + Math.random() * 2.5 });
    }
  }

  /* Registro do primeiro toque num pino: pontos, som, partículas, laranja/verde/roxo */
  registerHit(p) {
    if (p.hit) return;
    p.hit = true; p.glow = 1; this.noHitT = 0;
    const base = p.purple ? 500 : p.type === 'orange' ? 100 : 10;
    this.addScore(base * this.mult, p.x, p.y, p.purple ? '#e9c4ff' : p.type === 'orange' ? '#ffcf8a' : '#fff');
    this.audio.pegHit(this.shotHits++);
    this.burst(p.x, p.y, '#ffd86b', 6);
    if (p.type === 'orange') {
      this.orangeDone++; this.updateMult();
      if (this.orangeDone >= this.orangeTotal && !this.fever) this.startFever();
    } else if (p.type === 'green') this.multiball();
  }

  multiball() {
    const L = this.launcher;
    for (const dir of [-1, 1]) this.balls.push(new Ball(L.x, L.y + 18, dir * (120 + Math.random() * 80), 200));
    this.say('MULTIBALL!', '#7dffb0');
    this.audio.green();
  }

  startFever() {
    this.fever = true; this.feverT = 0; this.feverAward = 0;
    this.bucket.visible = false;
    this.say('EXTREME FEVER!', '#ffd86b', 300);
    this.audio.fever();
  }

  clearHitPegs() {
    for (const p of this.pegs) {
      if (p.hit && !p.cleared) { p.cleared = true; this.burst(p.x, p.y, PEG_COLORS[p.type], 8, 120); }
    }
    this.pegs = this.pegs.filter(p => !p.cleared);
  }

  endTurn() {
    if (this.state !== 'play') return;      // trava de estado: fim de jogada só é processado uma vez
    this.clearHitPegs();
    if (this.fever) { this.finishLevel(); return; }
    if (this.ballsLeft <= 0) {
      this.setState('lose'); this.audio.lose(); this.saveBest(); return;
    }
    this.pickPurple();
    this.setState('aim');
  }

  finishLevel() {
    if (this.state === 'win') return;       // idempotente: o bônus de fase é pago uma vez só
    const bonus = this.ballsLeft * 5000;
    if (bonus) this.score += bonus;
    this.bonus = bonus;
    this.saveBest();
    this.setState('win');
    this.audio.win();
    for (let i = 0; i < 40; i++) this.burst(60 + Math.random() * 420, 200 + Math.random() * 400, '#ffd86b', 3, 220);
  }

  saveBest() {
    // relê o valor salvo antes de decidir: outra aba pode ter gravado um recorde maior
    try { this.best = Math.max(this.best, +localStorage.getItem('templo-best') || 0); } catch (e) { /* sem storage */ }
    if (this.score > this.best) {
      this.best = this.score;
      try { localStorage.setItem('templo-best', String(this.best)); } catch (e) { /* ignora */ }
    }
  }

  /* ---------- simulação ---------- */
  update(dt) {
    dt = Math.min(dt, 1 / 30);
    this.time += dt; this.stateT += dt;
    this.flippers[0].pressed = this.keyL || this.ptrL > 0;
    this.flippers[1].pressed = this.keyR || this.ptrR > 0;
    this.flippers.forEach((f, i) => {
      if (f.pressed && !this.prevPressed[i]) this.audio.flip();
      this.prevPressed[i] = f.pressed;
    });

    if (this.fever) {
      this.feverT += dt;
      this.timeScale = this.feverT < 2.4 ? 0.3 : Math.min(1, 0.3 + (this.feverT - 2.4) * 0.7);
    } else this.timeScale = 1;

    if (this.state === 'play') {
      const h = dt * this.timeScale / PHYS.sub;
      for (let i = 0; i < PHYS.sub; i++) this.substep(h);
      this.balls = this.balls.filter(b => !b.dead);
      if (this.balls.length === 0) this.endTurn();
    } else {
      this.stepWorld(dt);
    }

    // efeitos (tempo real)
    for (const b of this.balls) { b.trail.push([b.x, b.y]); if (b.trail.length > 8) b.trail.shift(); }
    for (const p of this.pegs) p.glow = Math.max(0, p.glow - dt * (p.hit ? 0.5 : 3));
    for (const b of this.bumpers) b.pulse = Math.max(0, b.pulse - dt * 5);
    for (const s of this.slings) s.flash = Math.max(0, s.flash - dt * 6);
    for (const k of this.kickers) k.glow = Math.max(0, k.glow - dt * 2);
    for (const r of this.rollovers) r.flash = Math.max(0, r.flash - dt * 3);
    this.bucket.flash = Math.max(0, this.bucket.flash - dt * 2);
    for (const p of this.particles) { p.life -= dt; p.vy += 300 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    this.particles = this.particles.filter(p => p.life > 0);
    for (const f of this.floaters) { f.life -= dt; f.y -= 30 * dt; }
    this.floaters = this.floaters.filter(f => f.life > 0);
  }

  /* Tudo que se move sem ser bola: pinos móveis, flippers, balde, girador, kickers */
  stepWorld(h) {
    this.simT += h;
    for (const p of this.pegs) {
      const m = p.motion;
      if (!m) continue;
      if (m.type === 'orbit') { m.a += m.w * h; p.x = m.cx + Math.cos(m.a) * m.R; p.y = m.cy + Math.sin(m.a) * m.R; }
      else if (m.type === 'slide') { p.x = m.x0 + Math.sin(this.simT * Math.abs(m.w) * 2 * Math.sign(m.w) + m.ph) * m.amp; }
    }
    for (const f of this.flippers) f.update(h);
    for (const s of this.slings) s.cool = Math.max(0, s.cool - h);
    for (const k of this.kickers) k.cool = Math.max(0, k.cool - h);
    this.bucket.update(h);
    const sp = this.spinner;
    sp.angle += sp.omega * h; sp.omega *= Math.pow(0.992, h * 240);
  }

  substep(h) {
    this.stepWorld(h);
    // trava de segurança: 30 s sem tocar nenhum pino novo encerra a jogada (evita ciclos infinitos)
    this.noHitT += h;
    if (this.noHitT > 30) { this.balls.forEach(b => { b.dead = true; }); return; }
    for (const b of this.balls) this.stepBall(b, h);
  }

  stepBall(b, h) {
    if (b.dead) return;
    if (b.ramp) {                                   // percorrendo a rampa elevada
      if (this.ramp.advance(b, h)) this.audio.tick();
      return;
    }
    if (b.captured > 0) {                           // preso no kicker
      b.captured -= h;
      if (b.captured <= 0) {
        b.captured = 0; b.vx = b.kicker.vx; b.vy = b.kicker.vy; b.kicker.cool = 0.8;
        this.audio.kick();
      }
      return;
    }
    b.px = b.x; b.py = b.y;
    b.vy += PHYS.g * h;
    b.vx *= PHYS.drag; b.vy *= PHYS.drag;
    limitSpeed(b);
    b.x += b.vx * h; b.y += b.vy * h;
    collideWalls(b);

    for (const f of this.flippers) f.collide(b, h);
    for (const gd of this.guides) gd.collide(b);
    for (const s of this.slings) if (s.collide(b)) { this.addScore(50, b.x, b.y, '#ffe08a', 13); this.audio.sling(); }
    for (const bp of this.bumpers) if (bp.collide(b)) { this.addScore(250, bp.x, bp.y - bp.r, '#ffe08a'); this.audio.bumper(); }

    for (const k of this.kickers) {                 // kicker: captura por 0,5 s
      if (k.cool <= 0 && Math.hypot(b.x - k.x, b.y - k.y) < k.r) {
        b.captured = 0.5; b.kicker = k; b.x = k.x; b.y = k.y; b.vx = 0; b.vy = 0;
        k.glow = 1; this.addScore(200, k.x, k.y, '#ffe08a'); this.burst(k.x, k.y, '#ffd86b', 10);
        this.audio.kick();
        return;
      }
    }
    if (this.ramp.canEnter(b)) {                    // rampa elevada
      this.ramp.enter(b); this.addScore(300, 480, 300, '#9fe8ff'); this.audio.ramp();
      return;
    }
    for (const r of this.rollovers) {               // rollovers do topo
      if (!r.lit && Math.hypot(b.x - r.x, b.y - r.y) < 14) {
        r.lit = true; r.flash = 1; this.score += 50; this.audio.tick();
        if (this.rollovers.every(q => q.lit)) {
          this.addScore(1000 * this.mult, 270, 110, '#9fe8ff', 20);
          this.say('BÔNUS DOS SÓIS!', '#9fe8ff', 160);
          this.audio.free();
          this.rollovers.forEach(q => { q.lit = false; q.flash = 1; });
        }
      }
    }
    const sp = this.spinner;                        // girador
    if (Math.hypot(b.x - sp.x, b.y - sp.y) < 28) sp.omega = Math.min(40, sp.omega + b.speed * 0.01);
    sp.acc += Math.abs(sp.omega) * h;
    if (sp.acc > Math.PI) { sp.acc -= Math.PI; this.score += 25; this.audio.tick(); }

    for (const p of this.pegs) {                    // pinos (só no térreo)
      if (p.cleared) continue;
      if (Math.abs(b.x - p.x) > b.r + p.r || Math.abs(b.y - p.y) > b.r + p.r) continue;
      if (bounceCircle(b, p.x, p.y, p.r, PHYS.pegE)) this.registerHit(p);
    }

    // anti-travamento: bola quase parada (<25 px/s) OU confinada num raio de 20 px por tempo demais
    if (b.ax === undefined || Math.hypot(b.x - b.ax, b.y - b.ay) > 20) { b.ax = b.x; b.ay = b.y; b.anchorT = 0; }
    b.anchorT += h;
    b.slowT = b.speed < 25 ? b.slowT + h : 0;
    const stuckT = Math.max(b.slowT, b.anchorT - 0.5);
    if (stuckT > 0.8 && !b.clearedHit) { this.clearHitPegs(); b.clearedHit = true; }
    if (stuckT > 1.0) { this.unstick(b); b.slowT = 0; b.anchorT = 0; b.ax = undefined; b.clearedHit = false; }

    // fundo da mesa: balde (bola grátis) ou caldeirões da Extreme Fever
    if (b.y > TABLE.H - 45) {
      if (this.fever) {
        const seg = Math.max(0, Math.min(4, Math.floor((b.x - TABLE.L) / 100)));
        const pts = FEVER_POINTS[seg];
        this.score += pts; this.feverAward = (this.feverAward || 0) + pts;
        this.floaters.push({ x: TABLE.L + seg * 100 + 50, y: TABLE.H - 80, text: '+' + pts.toLocaleString('pt-BR'), life: 2.2, max: 2.2, color: '#ffe08a', size: 26, big: true });
        this.burst(b.x, TABLE.H - 50, '#ffd86b', 30, 260);
        this.audio.prize(); b.dead = true; return;
      }
      if (this.bucket.catches(b)) {
        this.ballsLeft++; this.bucket.flash = 1;
        this.say('BOLA GRÁTIS!', '#7dffb0', 760);
        this.burst(b.x, TABLE.H - 45, '#7dffb0', 16);
        this.audio.free(); b.dead = true; return;
      }
    }
    if (b.y > TABLE.H + 30) b.dead = true;
  }

  /* Bola praticamente parada por >1 s: limpa os pinos vizinhos e dá um impulso de escape */
  unstick(b) {
    for (const p of this.pegs) {
      if (!p.cleared && Math.hypot(p.x - b.x, p.y - b.y) < 50) { this.registerHit(p); p.cleared = true; this.burst(p.x, p.y, PEG_COLORS[p.type], 6); }
    }
    this.pegs = this.pegs.filter(p => !p.cleared);
    b.vy = -220; b.vx = (Math.random() - 0.5) * 220;
  }

  /* Trajetória prevista do disparo (pontos para a linha pontilhada) */
  predict() {
    const L = this.launcher, c = Math.cos(this.aim), s = Math.sin(this.aim);
    let x = L.x + c * 30, y = L.y + s * 30, vx = c * PHYS.launchSpeed, vy = s * PHYS.launchSpeed;
    const pts = [], h = 1 / 120;
    for (let i = 0; i < 200; i++) {
      vy += PHYS.g * h; x += vx * h; y += vy * h;
      if (x < TABLE.L + PHYS.ballR) { x = TABLE.L + PHYS.ballR; vx = -vx * PHYS.wallE; }
      if (x > TABLE.R - PHYS.ballR) { x = TABLE.R - PHYS.ballR; vx = -vx * PHYS.wallE; }
      if (y < TABLE.T + PHYS.ballR) { y = TABLE.T + PHYS.ballR; vy = -vy * PHYS.wallE; }
      for (const p of this.pegs) if (!p.cleared && Math.hypot(x - p.x, y - p.y) < p.r + PHYS.ballR) return pts;
      for (const bp of this.bumpers) if (Math.hypot(x - bp.x, y - bp.y) < bp.r + PHYS.ballR) return pts;
      if (y > 560) return pts;
      if (i % 5 === 0) pts.push([x, y]);
    }
    return pts;
  }

  /* Dados para o HUD */
  get multIndex() { return { 1: 0, 2: 1, 3: 2, 5: 3, 10: 4 }[this.mult]; }
  get orangeLeft() { return this.orangeTotal - this.orangeDone; }
}
