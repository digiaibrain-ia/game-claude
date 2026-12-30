/* sprites.js — palhaços e veículos, desenhados por código e articulados.
   O corpo físico diz onde o piloto está; aqui ele ganha vida: joelhos que dobram no
   impacto, braços que balançam, cabelo e maria-chiquinhas que ficam para trás no vento.

   Coordenadas locais: o centro do corpo é (0, 0), a sola das rodas fica em y = 30 e o
   personagem olha para a direita. A luz vem sempre de cima, à esquerda. */
(function (root) {
  'use strict';
  const CCR = root.CCR;
  const { TAU, clamp, lerp, damp, wrap } = CCR.math;
  const INK = '#2b1036';

  /* ---------- traços básicos ---------- */
  /* Membro mole: uma curva grossa com contorno. */
  function limb(c, x0, y0, cx, cy, x1, y1, w, col, o) {
    if (o === undefined) o = 2.4;
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(cx, cy, x1, y1);
    if (o) { c.lineWidth = w + o * 2; c.strokeStyle = INK; c.stroke(); }
    c.lineWidth = w; c.strokeStyle = col; c.stroke();
  }
  function dot(c, x, y, r, col) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = col; c.fill(); }
  function oval(c, x, y, rx, ry, rot, col) { c.beginPath(); c.ellipse(x, y, rx, ry, rot || 0, 0, TAU); c.fillStyle = col; c.fill(); }
  function ring(c, x, y, r, w, col) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.lineWidth = w; c.strokeStyle = col; c.stroke(); }
  function outline(c, w) { c.lineWidth = w || 2.4; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(); }
  function line(c, x0, y0, x1, y1, w, col) { c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineWidth = w; c.strokeStyle = col; c.stroke(); }
  function rrect(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function starPath(c, x, y, r, k, rot, n) {
    n = n || 5; c.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = (rot || 0) - Math.PI / 2 + i * Math.PI / n, q = i & 1 ? r * k : r;
      if (i) c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); else c.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
    }
    c.closePath();
  }
  /* Joelho ou cotovelo: ponto de controle para um membro de comprimento len entre A e B. */
  function bend(ax, ay, bx, by, len, side) {
    const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 1, h = Math.sqrt(Math.max(0, len * len - d * d)) * side;
    return [(ax + bx) / 2 + dy / d * h, (ay + by) / 2 - dx / d * h];
  }

  /* ---------- ponto elástico ----------
     Vetor que persegue um alvo como uma mola, mas "pesa": fica para trás quando o corpo
     gira ou acelera. É a base de cabelo, braços, prancha e saia. */
  class Jig {
    constructor(k, c, gain) { this.k = k; this.c = c; this.g = gain; this.x = 0; this.y = 0; this.vx = 0; this.vy = 0; }
    set(x, y) { this.x = x; this.y = y; this.vx = this.vy = 0; }
    step(dt, tx, ty, w, ax, ay) {
      const r = -w * dt, cs = Math.cos(r), sn = Math.sin(r);
      const x = this.x * cs - this.y * sn, y = this.x * sn + this.y * cs;
      let vx = this.vx * cs - this.vy * sn, vy = this.vx * sn + this.vy * cs;
      vx += ((tx - x) * this.k - vx * this.c + ax * this.g) * dt;
      vy += ((ty - y) * this.k - vy * this.c + ay * this.g) * dt;
      this.vx = vx; this.vy = vy; this.x = x + vx * dt; this.y = y + vy * dt;
    }
  }

  /* ---------- figurinos ---------- */
  const LOOK = {
    palhaco: {
      face: '#fff4e6', faceDark: '#f3d3c4', cheek: '#ff9c94', eyePaint: '#2f8fe8', lips: '#e8263a',
      spikes: ['#ff6a1a', '#ffc629', '#16b8ac'], sleeve: '#ffc629', shirt: '#ffc629', shirt2: '#ff8f1f',
      pants: '#2f7de1', pants2: '#1f5fb8', dots: '#9fd8ff', strap: '#e8263a', shoe: '#e8263a', shoe2: '#fff4e6', bow: '#22b573'
    },
    palhaca: {
      face: '#fff4e6', faceDark: '#f3d3c4', cheek: '#ff86b0', eyePaint: '#a14bff', lips: '#ff2f6d',
      hairA: '#ff4f9a', hairA2: '#d42c78', hairB: '#1fc4e0', hairB2: '#1296b5', sleeve: '#fff4e6', shirt: '#7a3df0', shirt2: '#5b25c4',
      tutu: '#ff8cc4', tutu2: '#ff5fa8', stockA: '#fff4e6', stockB: '#ff4f9a', shoe: '#12b5a8', shoe2: '#ffd94a', gold: '#ffc629'
    }
  };

  /* Posição de repouso dos pés, quadril e mãos em cada veículo. */
  const RIG = {
    skate: { hip: [-3, -9], lean: 0.16, feet: [[-15, 12], [13, 12]], hands: [[27, -20], [-25, -22]] },
    patins: { hip: [-3, -11], lean: 0.24, feet: [[-13, 11], [12, 11]], hands: [[24, -16], [-24, -14]] },
    monociclo: { hip: [-1, -11], lean: 0.1, feet: [[-2, 14], [4, 6]], hands: [[26, -24], [-26, -26]] },
    bmx: { hip: [-10, -10], lean: 0.42, feet: [[-2, 14], [4, 6]], hands: [[19, -15], [17, -13]] },
    pogo: { hip: [-4, -11], lean: 0.1, feet: [[-8, 12], [8, 12]], hands: [[11, -22], [6, -22]] },
    snowboard: { hip: [-4, -7], lean: 0.12, feet: [[-15, 15], [14, 15]], hands: [[28, -18], [-27, -20]] }
  };

  class Rider {
    constructor(charId, vehId) {
      this.arms = [new Jig(150, 13, 0.016), new Jig(150, 13, 0.016)];
      this.tails = [new Jig(70, 6.5, 0.024), new Jig(70, 6.5, 0.024)];
      this.tips = [new Jig(46, 5, 0.03), new Jig(46, 5, 0.03)];
      this.hair = new Jig(230, 11, 0.010);
      this.head = new Jig(210, 15, 0.006);
      this.deck = new Jig(260, 17, 0.004);
      this.skirt = new Jig(150, 9, 0.010);
      this.legs = [new Jig(170, 14, 0.010), new Jig(170, 14, 0.010)];
      this.set(charId, vehId);
      this.reset();
    }
    set(charId, vehId) { this.ch = LOOK[charId] ? charId : 'palhaco'; this.veh = RIG[vehId] ? vehId : 'skate'; }
    reset() {
      this.t = Math.random() * 10; this.squat = 0; this.squatV = 0; this.hat = 0; this.hatV = 0;
      this.wheel = 0; this.crank = 0; this.kickT = 9; this.honkT = 9; this.hx = 1; this.hy = 0;
      this.coil = 0; this.ball = 0; this.roll = 0; this.lost = 0; this.dizzy = 0; this.oops = 0; this.blink = 2; this.mouth = 0.2; this.cheer = 0; this.hang = 0; this.air = 0;
      this.fx = 0; this.fy = 1; this.pvx = 0; this.pvy = 0; this.flame = 0; this.tilt = 0; this.wx = 0; this.wy = 0; this.effort = 0;
      const R = RIG[this.veh];
      this.arms.forEach((j, i) => j.set(R.hands[i][0], R.hands[i][1]));
      this.legs.forEach((j, i) => j.set(R.feet[i][0], R.feet[i][1]));
      this.tails.forEach((j, i) => j.set(i ? 12 : -16, 18)); this.tips.forEach((j, i) => j.set(i ? 14 : -20, 32));
      this.hair.set(0, 0); this.head.set(0, 0); this.deck.set(0, 0); this.skirt.set(0, 0);
    }
    /* Reações disparadas pelos eventos do jogo. */
    kick() { this.kickT = 0; }
    /* O veículo se desmontou: some por `t` segundos e volta com um estalo (ou logo que tocar o chão). */
    scatter(t) { this.lost = t; this.squatV += 380; this.hatV -= 260; }
    boing() { this.coil = -0.5; this.squatV += 260; }
    honk(dx, dy) { this.honkT = 0; this.hx = dx; this.hy = dy; }
    impact(v, wheels) {
      this.squatV += Math.min(420, v * 0.42); this.hatV -= Math.min(300, v * 0.34);
      if (!wheels) { this.oops = 0.7; if (v > 420) this.dizzy = 1.6; }
    }

    /* s: { vx, vy, a, w, ground, mode: 'idle' | 'ride' | 'air' | 'hang' | 'end', hold, win, zoom } */
    update(dt, s) {
      if (!(dt > 0)) return;
      dt = Math.min(dt, 1 / 30);
      this.t += dt; this.kickT += dt; this.honkT += dt;
      const cos = Math.cos(s.a), sin = Math.sin(s.a);

      // aceleração "sentida" (gravidade menos a do corpo) e vento, no eixo do corpo
      const ax = clamp((s.vx - this.pvx) / dt, -6000, 6000), ay = clamp((s.vy - this.pvy) / dt, -6000, 6000);
      this.pvx = s.vx; this.pvy = s.vy;
      const gx = -ax, gy = 1100 - ay, k = 1 - Math.exp(-24 * dt);
      this.fx += (gx * cos + gy * sin - this.fx) * k; this.fy += (-gx * sin + gy * cos - this.fy) * k;
      const sp = Math.hypot(s.vx, s.vy);
      this.wx = -(s.vx * cos + s.vy * sin); this.wy = -(-s.vx * sin + s.vy * cos);
      const fx = this.fx, fy = this.fy, w = clamp(s.w, -12, 12), gust = Math.sin(this.t * 17) * 0.12 + Math.sin(this.t * 29) * 0.08;

      // agachar: mola vertical do quadril; segurar o medidor agacha de propósito
      const air = s.mode === 'air' || s.mode === 'hang' ? 1 : 0;
      this.air = damp(this.air, air, 12, dt); this.hang = damp(this.hang, s.mode === 'hang' ? 1 : 0, 14, dt);
      this.effort = damp(this.effort, s.hold || 0, 14, dt);
      const rest = s.mode === 'idle' ? Math.sin(this.t * 2.4) * 1.1 - 1 : air ? -3 : 3 + Math.min(4, sp / 300);
      this.squatV += ((rest + this.effort * 8 - this.squat) * 260 - this.squatV * 17) * dt;
      this.squat = clamp(this.squat + this.squatV * dt, -7, 15);
      this.hatV += (-(this.hat) * 190 - this.hatV * 10) * dt; this.hat = Math.min(0, this.hat + this.hatV * dt); if (this.hat === 0 && this.hatV > 0) this.hatV *= -0.3;

      this.cheer = damp(this.cheer, s.mode === 'end' && s.win ? 1 : 0, 9, dt);
      this.oops = Math.max(0, this.oops - dt); this.dizzy = Math.max(0, this.dizzy - dt);
      if (s.mode === 'end' && !s.win) this.dizzy = Math.max(this.dizzy, 0.4);
      this.lost = Math.max(0, (air && s.mode === 'air' ? this.lost : Math.min(this.lost, 0.2)) - dt);
      this.ball = s.ball ? 1 : 0;
      if (this.ball) this.roll += clamp((s.vx || 0) / 26, -22, 22) * dt;
      if (this.veh === 'pogo') {                                  // mola: aperta no chão antes de saltar e estica no ar
        const air2 = !s.ground, want = air2 ? -clamp(-(s.vy || 0) / 1100, 0, 0.5) : clamp(s.squat || 0, 0, 1) * 1.15;
        this.coil = damp(this.coil, want, air2 ? 9 : 26, dt);
      } else this.coil = damp(this.coil, 0, 11, dt);                    // a mola do pula-pula volta a esticar
      this.blink -= dt; if (this.blink < -0.13) this.blink = 1.4 + Math.random() * 3;

      // rodas e pedal giram com a velocidade ao longo do veículo
      const along = -this.wx, rad = this.veh === 'bmx' || this.veh === 'monociclo' ? 14 : 6;
      if (s.ground) this.spin = along / rad; else this.spin = damp(this.spin || 0, 0, 0.35, dt);
      this.wheel = (this.wheel + clamp(this.spin, -48, 48) * dt) % TAU;
      this.crank = (this.crank + (s.ground ? clamp(along / 62, -13, 13) : 4.5 * air) * dt) % TAU;
      this.flame = damp(this.flame, this.honkT < 0.5 || (s.ground && sp > 200) || s.hot ? 1 : air ? 0.55 : 0.12, 10, dt);

      // molas da física secundária
      const R = RIG[this.veh], wind = Math.min(1.5, sp / 900), ux = sp > 1 ? this.wx / sp : 0, uy = sp > 1 ? this.wy / sp : 0;
      this.hair.step(dt, ux * wind * 10 + gust * wind * 14, uy * wind * 10 - gust * wind * 6, w * 0.4, fx, fy - 1100);
      this.head.step(dt, 0, 0, 0, fx, fy - 1100);
      this.deck.step(dt, 0, air ? 2.4 : 0, 0, fx * air, (fy - 1100) * air);
      this.skirt.step(dt, ux * wind * 6, uy * wind * 12 - air * 3 + gust * 5, w * 0.3, fx, fy - 1100);
      for (let i = 0; i < 2; i++) {
        // maria-chiquinhas: caem com o peso e são levadas pelo vento
        let tx = (i ? 0.32 : -0.42) + fx / 1500 + ux * wind * 2.2 + gust * wind, ty = 0.55 + fy / 1500 + uy * wind * 2.2 - gust * wind;
        const n = Math.hypot(tx, ty) || 1; tx /= n; ty /= n;
        this.tails[i].step(dt, tx * 17, ty * 17, w, fx, fy - 1100);
        this.tips[i].step(dt, this.tails[i].x + tx * 15, this.tails[i].y + ty * 15, w, fx, fy - 1100);
        // braços: equilibram no chão, abanam no ar, sobem no drone
        let hx = R.hands[i][0], hy = R.hands[i][1] - 5; const ph = this.t * 9.5 + i * 2.3;
        if ((this.veh !== 'bmx' && this.veh !== 'pogo') || this.cheer > 0.4) {
          if (s.mode === 'idle') { hx = i ? -21 : 20; hy = (i ? -13 : -17) + Math.sin(this.t * 2.4 + i) * 1.8; if (!i && (this.t % 5) > 3.6) { hx = 33 + Math.sin(this.t * 15) * 6; hy = -54; } }
          else if (air) { hx = (i ? -30 : 33) + Math.cos(ph) * 7; hy = -46 + Math.sin(ph) * 12; }
          else { hx += Math.sin(this.t * 6 + i * 3) * 2.5; hy += this.squat * 0.6; }
          if (this.effort > 0.1) { hx = lerp(hx, i ? -26 : -12, this.effort); hy = lerp(hy, i ? -2 : 2, this.effort); }
          if (this.kickT < 0.32 && !air) { hx += (i ? 1 : -1) * Math.sin(this.kickT / 0.32 * Math.PI) * 22; }
          if (this.dizzy > 0.2 && !air) { hx = i ? -17 : 19; hy = 2; }
        }
        if (this.cheer > 0.05) { hx = lerp(hx, i ? -27 : 31, this.cheer); hy = lerp(hy, -66 + Math.sin(this.t * 13 + i) * 6, this.cheer); }
        if (!i && this.honkT < 0.4) { hx = -this.hx0() * 30 + 4; hy = -this.hy0() * 30 - 20; }
        this.arms[i].step(dt, hx, hy, w * 0.35, fx, fy - 1100);
        // pernas soltas (patins no ar, todos no drone)
        const lx = R.feet[i][0], ly = R.feet[i][1], sway = Math.sin(this.t * 8 + i * Math.PI);
        this.legs[i].step(dt, lx + (this.veh === 'patins' ? sway * 7 * air : 0), ly + (this.veh === 'patins' ? Math.cos(this.t * 8 + i * Math.PI) * 4 * air : 0) + this.hang * 5, w * 0.25, fx, (fy - 1100) * air);
      }
      this.mode = s.mode; this.sp = sp; this.a = s.a; this.dt = dt;
      const scream = s.mode === 'hang' || (air && sp > 520) ? 1 : 0;
      this.mouth = damp(this.mouth, this.cheer > 0.4 ? 0.85 : scream ? 0.8 + Math.sin(this.t * 24) * 0.15 : this.effort > 0.2 ? 0.05 : 0.32, 12, dt);
    }
    /* Direção do último impulso no eixo do corpo (a buzina aponta para o lado oposto). */
    hx0() { return this.hx * Math.cos(this.a || 0) + this.hy * Math.sin(this.a || 0); }
    hy0() { return -this.hx * Math.sin(this.a || 0) + this.hy * Math.cos(this.a || 0); }

    /* ---------- desenho ---------- */
    /* Palhaço encolhido em bola, rolando: roupa, cabeça, sapatos e luvas em volta. */
    curled(c) {
      const L = LOOK[this.ch];
      c.save(); c.translate(0, 4); c.rotate(this.roll - this.bodyA);
      for (const s of [-1, 1]) { oval(c, s * 18, 15, 11, 7.5, s * 0.6, INK); oval(c, s * 18, 15, 8, 4.8, s * 0.6, L.shoe); }
      dot(c, 0, 0, 25, INK); dot(c, 0, 0, 21.6, L.shirt); c.save(); c.beginPath(); c.arc(0, 0, 21.6, 0, TAU); c.clip(); c.fillStyle = L.pants; c.fillRect(-24, 2, 48, 24); c.restore();
      for (const [x, y] of [[-10, 10], [8, 13], [13, 4]]) dot(c, x, y, 3, L.dots);
      for (const s of [-1, 1]) { dot(c, s * 23, -3, 7.4, INK); dot(c, s * 23, -3, 4.8, '#fff'); }
      c.save(); c.translate(3, -15); c.scale(0.82, 0.82); if (this.ch === 'palhaca') this.headGirl(c, L); else this.headBoy(c, L); c.restore();
      c.restore();
    }

    draw(c) {
      if (this.ball) { this.curled(c); this.stars(c, 0, -34); return; }
      const L = LOOK[this.ch], R = RIG[this.veh], bmx = this.veh === 'bmx', uni = this.veh === 'monociclo', pedal = bmx || uni, pogo = this.veh === 'pogo', girl = this.ch === 'palhaca';
      const sq = this.squat, dk = this.deck, dkA = clamp(dk.x * 0.012, -0.25, 0.25);
      const hipX = R.hip[0], hipY = R.hip[1] + sq * (pedal ? 0.55 : 1) - this.hang * 4 + (pogo ? this.coil * 12 : 0);
      const lean = R.lean * (1 - this.air * 0.5) + this.effort * 0.3 - this.cheer * 0.2 + (this.kickT < 0.3 ? 0.14 : 0);
      const neckX = hipX + Math.sin(lean) * 24, neckY = hipY - Math.cos(lean) * 24;
      const headX = neckX + 5 + this.head.x * 0.7, headY = neckY - 14 + clamp(this.head.y, -5, 6);

      // pés: na prancha, nos pedais ou nos patins
      const feet = [];
      for (let i = 0; i < 2; i++) {
        let x, y, a = 0;
        if (pedal) {
          const q = this.crank + i * Math.PI; x = (uni ? 0 : -1) + Math.cos(q) * 8; y = 15 + Math.sin(q) * 8 - 7; a = Math.sin(q) * 0.2;
        } else if (this.veh === 'patins') { x = this.legs[i].x; y = this.legs[i].y; a = clamp((x - R.feet[i][0]) * 0.03, -0.5, 0.5); }
        else {
          const lx = R.feet[i][0], ly = R.feet[i][1]; a = dkA;
          x = dk.x + lx * Math.cos(dkA) - ly * Math.sin(dkA) * 0.2; y = clamp(dk.y, -6, 6) + ly + lx * Math.sin(dkA);
        }
        // embalo: um pé desce e empurra o asfalto para trás
        if (pogo) { x = R.feet[i][0]; y = R.feet[i][1] + this.coil * 12; a = 0; }
        if (!pedal && !pogo && this.kickT < 0.32 && this.air < 0.5 && i === (this.veh === 'patins' ? (this.kickSide | 0) : 0)) {
          const q = this.kickT / 0.32, s = Math.sin(q * Math.PI); x += lerp(12, -30, q) * s; y += s * (this.veh === 'patins' ? 0 : 9) - (q > 0.6 ? s * 6 : 0); a += s * 0.5;
        }
        feet.push([x, y, a]);
      }

      if (girl) this.tail(c, 1, headX + 12, headY - 6, L.hairB, L.hairB2);
      this.arm(c, 1, neckX - 3, neckY + 4, L);
      CCR.gear.behind(c, this, neckX, neckY, hipX, hipY);
      const back = this.lost > 0.2 ? 0 : 1 - this.lost / 0.2 + Math.sin(this.lost / 0.2 * Math.PI) * 0.5;       // remontando: passa do tamanho e assenta
      const ride = fn => { if (back <= 0.05) return; if (this.lost <= 0) { fn(); return; } c.save(); c.translate(0, 20); c.scale(back, back); c.translate(0, -20); fn(); c.restore(); };
      if (bmx) ride(() => this.bike(c)); else if (uni) ride(() => this.uni(c)); else if (pogo) this.pogo(c, this.coil);
      this.leg(c, 1, hipX + 2, hipY + 3, feet[1], L, girl, true);
      if (!pedal && !pogo && this.veh !== 'patins') ride(() => this.board(c, dk, dkA));
      if (back > 0.5) CCR.gear.wheels(c, this);
      this.leg(c, 0, hipX - 3, hipY + 3, feet[0], L, girl, false);
      if (girl) this.bodyGirl(c, hipX, hipY, neckX, neckY, lean, L); else this.bodyBoy(c, hipX, hipY, neckX, neckY, lean, L);
      const headTilt = clamp(this.head.x * 0.03 + lean * 0.35 - this.effort * 0.1, -0.4, 0.4);
      this.arm(c, 0, neckX + 1, neckY + 5, L);              // antes da cabeça: o ombro nunca tapa o rosto
      c.save(); c.translate(headX, headY); c.rotate(headTilt); CCR.gear.head(c, this, 0, 0);
      if (girl) this.headGirl(c, L); else this.headBoy(c, L);
      c.restore();
      if (girl) this.tail(c, 0, headX - 13, headY - 4, L.hairA, L.hairA2);
      if (this.honkT < 0.4) this.horn(c);
      if (this.dizzy > 0) this.stars(c, headX, headY);
    }

    /* Só o veículo, parado: miniaturas da garagem. */
    drawVehicle(c) {
      const f = RIG.patins.feet;
      if (this.veh === 'bmx') this.bike(c);
      else if (this.veh === 'monociclo') this.uni(c);
      else if (this.veh === 'pogo') this.pogo(c, 0);
      else if (this.veh === 'patins') for (const [x, y, back] of [[f[1][0] + 7, f[1][1], true], [f[0][0] - 7, f[0][1], false]]) { c.save(); c.translate(x, y); this.skate(c, back); c.restore(); }
      else this.board(c, { x: 0, y: 0 }, 0);
    }
    /* Monociclo: uma roda grande, garfo e selim. A sola da roda fica 30 px abaixo do centro. */
    uni(c) {
      const y = 15;
      dot(c, 0, y, 16.6, INK); dot(c, 0, y, 12.4, '#fff1d0'); dot(c, 0, y, 10.4, '#7a3df0'); dot(c, 0, y, 8.4, '#fff1d0');
      for (let k = 0; k < 4; k++) { const a = this.wheel + k * TAU / 4; line(c, 0, y, Math.cos(a) * 11, y + Math.sin(a) * 11, 1.8, INK); }
      line(c, 0, y, 0, -7, 6.4, INK); line(c, 0, y, 0, -7, 3, '#ff4f7a');
      rrect(c, -11, -13, 22, 7, 3.5); c.fillStyle = '#ffc629'; c.fill(); outline(c, 2.4);
      line(c, Math.cos(this.crank) * -8, y - 7 - Math.sin(this.crank) * 8 + 7, Math.cos(this.crank) * 8, y + Math.sin(this.crank) * 8 - 7, 3, INK);
      dot(c, 0, y, 3.6, INK); dot(c, 0, y, 1.8, '#ffc629');
    }
    /* Pula-pula: punho, haste, apoio dos pés e a mola que encurta (k de 0 a 1) quando bate. */
    pogo(c, k) {
      const d = k * 12, foot = 15 + d, tip = 28;
      line(c, 9, -24 + d, 3, foot, 7, INK); line(c, 9, -24 + d, 3, foot, 3.4, '#17c3b2');
      line(c, 0, -23 + d, 17, -25 + d, 7.5, INK); line(c, 1, -23 + d, 16, -25 + d, 3.6, '#ff4f9a');
      c.beginPath(); c.moveTo(2, foot); for (let i = 1; i <= 6; i++) c.lineTo(2 + (i === 6 ? 0 : i & 1 ? 7.5 : -7.5), foot + (tip - foot) * i / 6);
      c.lineJoin = c.lineCap = 'round'; c.lineWidth = 5.6; c.strokeStyle = INK; c.stroke(); c.lineWidth = 2.4; c.strokeStyle = '#e6e9f5'; c.stroke();
      rrect(c, -12, foot - 3, 28, 6, 3); c.fillStyle = '#ffc629'; c.fill(); outline(c, 2.4);
      rrect(c, -5, tip - 1, 14, 6, 3); c.fillStyle = '#ff2338'; c.fill(); outline(c, 2.2);
    }
    /* Só a cabeça, em volta da origem: seletor de personagem e altímetro. */
    drawHead(c) {
      const L = LOOK[this.ch], girl = this.ch === 'palhaca';
      if (girl) this.tail(c, 1, 12, -6, L.hairB, L.hairB2);
      if (girl) this.headGirl(c, L); else this.headBoy(c, L);
      if (girl) this.tail(c, 0, -13, -4, L.hairA, L.hairA2);
    }

    arm(c, i, sx, sy, L) {
      const j = this.arms[i];
      let hx = j.x, hy = j.y, len = 21;
      if (this.hang > 0.02) {                                  // braços de borracha até o trapézio
        const bx = i ? -9 : 11, by = -92; hx = lerp(hx, bx, this.hang); hy = lerp(hy, by, this.hang); len = lerp(21, 38, this.hang);
      }
      const d = Math.hypot(hx - sx, hy - sy), max = len * 2 + 4;
      if (d > max) { hx = sx + (hx - sx) * max / d; hy = sy + (hy - sy) * max / d; }
      const soft = this.mode === 'idle' && d < 40 ? 1.25 : 0.75, e = bend(sx, sy, hx, hy, Math.max(len, d / 2 + 1), i ? soft : -soft);   // parado, o cotovelo dobra mais
      limb(c, sx, sy, e[0], e[1], hx, hy, 7.5, i ? shade(L.sleeve) : L.sleeve);
      // punho e luva
      const a = Math.atan2(hy - e[1], hx - e[0]);
      c.save(); c.translate(hx, hy); c.rotate(a);
      c.fillStyle = '#fff'; c.beginPath();
      if (this.hang > 0.5 || this.veh === 'bmx' || this.veh === 'pogo' || (!i && this.honkT < 0.4)) { c.arc(2, 0, 6, 0, TAU); }
      else { c.arc(1, 0, 5.4, 0, TAU); c.moveTo(9.6, -3.4); c.arc(6.6, -3.4, 2.7, 0, TAU); c.moveTo(11.2, 0.3); c.arc(8.2, 0.3, 2.8, 0, TAU); c.moveTo(9.4, 4); c.arc(6.4, 4, 2.6, 0, TAU); }
      c.lineWidth = 4.4; c.strokeStyle = INK; c.stroke(); c.fill();
      line(c, -3.6, -4, -3.6, 4, 3.2, INK); line(c, -3.6, -3.2, -3.6, 3.2, 1.6, i ? '#ffd9a8' : '#fff');
      c.restore();
    }

    leg(c, i, hx, hy, f, L, girl, back) {
      const e = bend(hx, hy, f[0], f[1], 21, 0.95);
      if (girl) {
        limb(c, hx, hy, e[0], e[1], f[0], f[1], 7.5, back ? '#ead9d2' : L.stockA);
        c.save(); c.setLineDash([3.6, 3.8]); c.lineCap = 'butt';
        c.beginPath(); c.moveTo(hx, hy); c.quadraticCurveTo(e[0], e[1], f[0], f[1]); c.lineWidth = 7.5; c.strokeStyle = back ? L.hairA2 : L.stockB; c.stroke(); c.restore();
      } else {
        limb(c, hx, hy, e[0], e[1], f[0], f[1], 12, back ? L.pants2 : L.pants);
        line(c, f[0] - 5, f[1] - 1, f[0] + 5, f[1] - 1, 3.4, back ? L.pants2 : L.dots);
      }
      c.save(); c.translate(f[0], f[1]); c.rotate(f[2]);
      if (this.veh === 'patins') this.skate(c, back); else this.shoe(c, L, back);
      c.restore();
    }
    shoe(c, L, back) {
      c.beginPath(); c.moveTo(-7, -3); c.quadraticCurveTo(-10, 6, -5.5, 6.4); c.lineTo(17, 6.4); c.quadraticCurveTo(24.5, 6, 23, -1);
      c.quadraticCurveTo(20, -8.5, 11, -5.6); c.quadraticCurveTo(6, -4, 5, -5); c.lineTo(-4, -5); c.closePath();
      c.fillStyle = back ? shade(L.shoe) : L.shoe; c.fill(); outline(c, 2.6);
      if (!back) { oval(c, 16.4, -0.8, 4.6, 3.2, -0.3, L.shoe2); }
      line(c, -5.5, 6, 20, 6, 2.2, INK);
      line(c, 2, -4, 5, 0.6, 1.5, back ? INK : '#fff');
    }
    skate(c, back) {
      if (this.tiers) for (const x of [-7, 14]) CCR.gear.wheel(c, this.t, this.tiers.wheels, x, 14.5, 5);
      // bota de cano alto sobre uma base com quatro rodinhas
      c.beginPath(); c.moveTo(-7, -9); c.lineTo(5, -9); c.quadraticCurveTo(6, -2, 12, -1); c.quadraticCurveTo(17, 1, 16, 7); c.lineTo(-8, 7); c.closePath();
      c.fillStyle = back ? '#0e8d86' : '#17c3b2'; c.fill(); outline(c, 2.4);
      line(c, -5, -3, 5, -3, 2.4, '#ffd94a'); line(c, -4, 2, 9, 2, 2.2, '#fff4e6');
      c.beginPath(); c.moveTo(-10, 8); c.lineTo(17, 8); c.lineTo(14, 13); c.lineTo(-8, 13); c.closePath(); c.fillStyle = '#ffd94a'; c.fill(); outline(c, 1.8);
      for (let k = 0; k < 4; k++) { const x = -8 + k * 7.6; dot(c, x, 15, 4.2, INK); dot(c, x, 15, 2.8, back ? '#c92b57' : '#ff4f7a'); line(c, x, 15, x + Math.cos(this.wheel) * 2.4, 15 + Math.sin(this.wheel) * 2.4, 1.1, '#fff'); }
    }

    board(c, dk, a) {
      c.save(); c.translate(dk.x, clamp(dk.y, -6, 6) + 19); c.rotate(a);
      if (this.veh === 'skate') {
        for (const x of [-20, 20]) { line(c, x, 1, x, 5, 5, '#8a6fa8'); this.wheelAt(c, x, 5.2, 5.8, '#ffc629'); }
        c.beginPath(); c.moveTo(-35, -6); c.quadraticCurveTo(-31, 0.4, -24, 0.4); c.lineTo(24, 0.4); c.quadraticCurveTo(31, 0.4, 35, -6);
        c.lineCap = 'round'; c.lineWidth = 9.4; c.strokeStyle = INK; c.stroke(); c.lineWidth = 4.8; c.strokeStyle = '#ff4f7a'; c.stroke();
        c.beginPath(); c.moveTo(-33, -7.4); c.quadraticCurveTo(-29, -1.6, -23, -1.6); c.lineTo(23, -1.6); c.quadraticCurveTo(29, -1.6, 33, -7.4); c.lineWidth = 1.6; c.strokeStyle = '#ffd1dc'; c.stroke();
      } else {
        this.jets(c);
        c.beginPath(); c.moveTo(-46, -7); c.quadraticCurveTo(-41, 6, -31, 6.4); c.lineTo(31, 6.4); c.quadraticCurveTo(42, 6, 47, -8);
        c.lineCap = 'round'; c.lineWidth = 10.5; c.strokeStyle = INK; c.stroke(); c.lineWidth = 5.8; c.strokeStyle = '#7a3df0'; c.stroke();
        c.beginPath(); c.moveTo(-24, 6.8); c.lineTo(-4, 6.8); c.moveTo(4, 6.8); c.lineTo(28, 6.8); c.lineWidth = 2.4; c.strokeStyle = '#ffd94a'; c.stroke();
        c.beginPath(); c.moveTo(-43, -7); c.quadraticCurveTo(-39, 3.8, -30, 4.2); c.lineTo(30, 4.2); c.lineWidth = 1.5; c.strokeStyle = '#c5a6ff'; c.stroke();
        for (const x of [-16, 13]) { rrect(c, x - 7, -1.6, 17, 5, 2.4); c.fillStyle = '#ffd94a'; c.fill(); outline(c, 1.8); }
      }
      c.restore();
    }
    /* Turbinas do snowboard, com chama que treme. */
    jets(c) {
      const f = this.flame, q = 0.8 + 0.2 * Math.sin(this.t * 60);
      c.save(); c.translate(-37, -5); c.rotate(-0.18);
      if (f > 0.05) {
        const n = (14 + 26 * f) * q;
        c.beginPath(); c.moveTo(-8, -5); c.quadraticCurveTo(-12 - n * 0.5, -6, -10 - n, 0); c.quadraticCurveTo(-12 - n * 0.5, 6, -8, 5); c.closePath(); c.fillStyle = '#ff7a1f'; c.fill();
        c.beginPath(); c.moveTo(-8, -3); c.quadraticCurveTo(-10 - n * 0.3, -3, -9 - n * 0.55, 0); c.quadraticCurveTo(-10 - n * 0.3, 3, -8, 3); c.closePath(); c.fillStyle = '#ffe680'; c.fill();
      }
      rrect(c, -10, -6.5, 20, 13, 5); c.fillStyle = '#ff4f5e'; c.fill(); outline(c, 2.2);
      rrect(c, -13, -5, 6, 10, 2); c.fillStyle = '#6b4b8c'; c.fill(); outline(c, 1.8);
      line(c, -4, -3.4, 5, -3.4, 2, '#ffc0c4');
      c.restore();
    }
    wheelAt(c, x, y, r, col) {
      dot(c, x, y, r + 1.4, INK); dot(c, x, y, r - 0.8, col); dot(c, x, y, r * 0.34, INK);
      line(c, x, y, x + Math.cos(this.wheel) * r * 0.62, y + Math.sin(this.wheel) * r * 0.62, 1.3, INK);
    }

    bike(c) {
      const tire = (x, y) => {
        ring(c, x, y, 12.6, 6.4, INK); ring(c, x, y, 12.6, 2, '#6b4b8c');
        c.beginPath();
        for (let k = 0; k < 4; k++) { const a = this.wheel + k * Math.PI / 4; c.moveTo(x + Math.cos(a) * 10, y + Math.sin(a) * 10); c.lineTo(x - Math.cos(a) * 10, y - Math.sin(a) * 10); }
        c.lineWidth = 1; c.strokeStyle = '#e9ddff'; c.stroke();
        dot(c, x, y, 3.2, '#ffc629'); ring(c, x, y, 3.2, 1.6, INK);
      };
      tire(-25, 16); tire(25, 16);
      const tubes = [[-25, 16, -2, 15], [-25, 16, -10, -1], [-10, -1, -2, 15], [-2, 15, 16, -4], [-10, -1, 16, -5], [25, 16, 15, -10]];
      c.beginPath(); for (const t of tubes) { c.moveTo(t[0], t[1]); c.lineTo(t[2], t[3]); }
      c.lineCap = 'round'; c.lineWidth = 7.4; c.strokeStyle = INK; c.stroke(); c.lineWidth = 3.4; c.strokeStyle = '#17c3b2'; c.stroke();
      // coroa e pedais
      dot(c, -1, 15, 5.6, INK); dot(c, -1, 15, 3.8, '#ffc629');
      const px = Math.cos(this.crank) * 8, py = Math.sin(this.crank) * 8; line(c, -1 - px, 15 - py, -1 + px, 15 + py, 2.8, INK);
      // selim, guidão e plaquinha
      line(c, -10, -1, -12, -5, 3.6, INK); limb(c, -18, -6.6, -11, -9, -5, -5.6, 3.6, '#e8263a', 1.8);
      limb(c, 15, -10, 13, -17, 20, -17.5, 2.6, '#c9b8dc', 1.7);
      rrect(c, 17, -12, 10, 10, 2.4); c.fillStyle = '#fff4e6'; c.fill(); outline(c, 1.8); starPath(c, 22, -6.8, 3.6, 0.45); c.fillStyle = '#e8263a'; c.fill();
      const fl = this.hair; for (let k = 0; k < 3; k++) limb(c, 13, -16, 7 + fl.x * 0.7, -15 + k * 3 + fl.y * 0.4, 2 + fl.x * 1.1, -14 + k * 4 + fl.y * 0.8 + Math.sin(this.t * 20 + k) * 1.5, 1.8, ['#ff4f9a', '#ffc629', '#2f8fe8'][k], 0);
    }

    bodyBoy(c, hx, hy, nx, ny, lean, L) {
      c.save(); c.translate(hx, hy); c.rotate(lean);
      // camisa listrada
      const torso = () => { c.beginPath(); c.moveTo(-10, 2); c.quadraticCurveTo(-14, -12, -8.5, -23); c.quadraticCurveTo(0, -28, 9, -23); c.quadraticCurveTo(14, -11, 11, 2); c.closePath(); };
      torso(); c.fillStyle = L.shirt; c.fill(); c.save(); c.clip();
      c.lineCap = 'butt'; c.lineWidth = 3.4; c.strokeStyle = L.shirt2; c.beginPath();
      for (let k = 0; k < 4; k++) { const y = -20 + k * 7; c.moveTo(-15, y); c.quadraticCurveTo(0, y + 4, 15, y); } c.stroke();
      c.fillStyle = 'rgba(43,16,54,.14)'; c.beginPath(); c.ellipse(9, -9, 7, 18, 0, 0, TAU); c.fill(); c.restore();
      torso(); outline(c, 2.6);
      // calça de barril com suspensório
      const w = 14.5 + clamp(this.squatV * 0.006, -1.5, 2);
      limb(c, -7, -7, -7, -16, -5, -24, 3, L.strap, 1.5); limb(c, 7, -7, 9, -16, 6, -24, 3, L.strap, 1.5);
      c.beginPath(); c.moveTo(-w, -7); c.quadraticCurveTo(0, -3.4, w, -7); c.quadraticCurveTo(w + 1, 4, 9.5, 9); c.quadraticCurveTo(0, 12, -10, 9); c.quadraticCurveTo(-w - 2, 3, -w, -7); c.closePath();
      c.fillStyle = L.pants; c.fill(); outline(c, 2.6);
      oval(c, 8.6, 2, 4, 6, 0, L.pants2);
      dot(c, -9, 2.4, 2, L.dots); dot(c, -1.5, 5.4, 2, L.dots); dot(c, 4.6, 0.4, 2, L.dots);
      dot(c, -7, -4, 2.6, INK); dot(c, -7, -4, 1.6, '#ffc629'); dot(c, 7.6, -4, 2.6, INK); dot(c, 7.6, -4, 1.6, '#ffc629');
      c.restore();
      // gravata-borboleta
      c.save(); c.translate(nx + 4, ny + 2.5); c.rotate(lean + Math.sin(this.t * 5) * 0.08 + this.hair.x * 0.02);
      c.beginPath(); c.moveTo(0, 0); c.lineTo(-9, -5.5); c.quadraticCurveTo(-11, 0, -9, 5.5); c.closePath(); c.moveTo(0, 0); c.lineTo(9, -5.5); c.quadraticCurveTo(11, 0, 9, 5.5); c.closePath();
      c.fillStyle = L.bow; c.fill(); outline(c, 2.2); dot(c, -6, -0.6, 1.2, '#fff'); dot(c, 6, -0.6, 1.2, '#fff'); dot(c, 0, 0, 2.8, INK); dot(c, 0, 0, 1.6, '#ffc629');
      c.restore();
    }

    bodyGirl(c, hx, hy, nx, ny, lean, L) {
      c.save(); c.translate(hx, hy); c.rotate(lean);
      const fl = clamp(this.skirt.y, -12, 9), sx = clamp(this.skirt.x, -8, 8);
      // saia de tule em duas camadas de babados
      const frill = (w, y, r, col) => {
        c.beginPath(); c.moveTo(-8, -4);
        c.quadraticCurveTo(-w * 0.7, -3 + fl * 0.3, -w + sx, y + fl);
        const n = 5; for (let k = 0; k < n; k++) { const x0 = -w + sx + (2 * w) * k / n, x1 = -w + sx + (2 * w) * (k + 1) / n; c.quadraticCurveTo((x0 + x1) / 2, y + fl + r + Math.sin(this.t * 11 + k) * 0.8, x1, y + fl - (k === n - 1 ? 0 : 1)); }
        c.quadraticCurveTo(w * 0.7, -3 + fl * 0.3, 8, -4); c.closePath(); c.fillStyle = col; c.fill(); outline(c, 2.3);
      };
      frill(22, 8, 6, L.tutu2); frill(19, 4, 5.5, L.tutu);
      // corpete com losangos dourados
      const torso = () => { c.beginPath(); c.moveTo(-8, -2); c.quadraticCurveTo(-9.5, -13, -8, -22); c.quadraticCurveTo(0, -26, 8, -22); c.quadraticCurveTo(12.5, -13, 8.5, -2); c.quadraticCurveTo(0, 1.5, -8, -2); c.closePath(); };
      torso(); c.fillStyle = L.shirt; c.fill(); c.save(); c.clip(); c.fillStyle = L.shirt2; c.fillRect(5, -30, 12, 40);
      c.fillStyle = L.gold; for (let k = 0; k < 3; k++) { const y = -19 + k * 7.6; c.beginPath(); c.moveTo(1.5, y - 3.4); c.lineTo(4.4, y); c.lineTo(1.5, y + 3.4); c.lineTo(-1.4, y); c.closePath(); c.fill(); }
      c.restore(); torso(); outline(c, 2.5);
      line(c, -8, -2.5, 8, -2.5, 4.6, INK); line(c, -7.6, -2.5, 7.6, -2.5, 2.4, L.gold);
      c.restore();
      // gola de babado
      c.save(); c.translate(nx + 2.5, ny + 2); c.rotate(lean);
      c.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI * (0.02 + k * 0.192), x = Math.cos(a) * 11, y = Math.sin(a) * 4.4; c.moveTo(x + 4.2, y); c.arc(x, y, 4.2, 0, TAU); }
      c.lineWidth = 4; c.strokeStyle = INK; c.stroke(); c.fillStyle = '#fff'; c.fill(); oval(c, 0, -1, 9, 3.4, 0, '#ffe3ef');
      c.restore();
    }

    /* Rosto comum aos dois; make muda a pintura dos olhos. */
    face(c, L, girl) {
      const R = 17;
      dot(c, -11, 3, 5.6, INK); dot(c, -11, 3, 3.6, L.faceDark);                      // orelha
      c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fillStyle = L.face; c.fill();
      c.save(); c.clip(); c.fillStyle = L.faceDark; c.beginPath(); c.arc(-5, -5, R + 4.5, 0, TAU); c.rect(40, -40, -80, 80); c.fill('evenodd'); c.restore();
      c.beginPath(); c.arc(0, 0, R, 0, TAU); outline(c, 2.8);
      oval(c, -3, 7.5, 4.2, 2.8, 0, L.cheek);

      const dz = this.dizzy > 0, ouch = this.oops > 0 && !dz, wide = this.mouth > 0.6 ? 1 : 0, shut = this.blink < 0 && !wide;
      const look = clamp((this.wx || 0) * -0.0012, -1, 1), eyes = [[2.6, -4.6, 4.5, 6], [12, -4.2, 3.6, 5.2]];
      for (let i = 0; i < 2; i++) {
        const [x, y, rx, ry0] = eyes[i], ry = ry0 + wide * 1.2;
        if (girl) {                                                                    // sombra e cílios
          oval(c, x, y - 1.4, rx + 2, ry + 1.6, 0, L.eyePaint);
          for (let k = -1; k <= 1; k++) line(c, x + k * 2.6 - (i ? -1 : 1) * 0.6, y - ry - 0.8, x + k * 4.2, y - ry - 4.4, 1.5, INK);
        } else {                                                                       // losango vertical azul
          c.beginPath(); c.moveTo(x, y - ry - 6.5); c.lineTo(x + rx * 0.95, y); c.lineTo(x, y + ry + 6); c.lineTo(x - rx * 0.95, y); c.closePath(); c.fillStyle = L.eyePaint; c.fill();
        }
        if (dz) {                                                                      // olhos em espiral
          oval(c, x, y, rx, ry0, 0, '#fff'); c.beginPath(); c.ellipse(x, y, rx, ry0, 0, 0, TAU); outline(c, 1.5);
          c.beginPath(); for (let q = 0; q < 13; q++) { const a = q * 0.85 + this.t * 9, r = q * 0.3; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.lineWidth = 1.2; c.strokeStyle = INK; c.stroke();
        } else if (ouch) { line(c, x - 3, y - 3, x + 2, y, 2, INK); line(c, x + 2, y, x - 3, y + 3, 2, INK); }
        else if (shut) { c.beginPath(); c.arc(x, y - 1.6, rx * 0.95, 0.35, Math.PI - 0.35); c.lineWidth = 2; c.strokeStyle = INK; c.stroke(); }
        else {
          oval(c, x, y, rx, ry, 0, '#fff'); c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); outline(c, 1.6);
          const px = x + 1 + look * 1.3, py = y + 0.6 + clamp((this.wy || 0) * -0.0008, -1.6, 1.6);
          dot(c, px, py, 2.5 - wide * 0.7, INK); dot(c, px - 0.9, py - 1, 0.8, '#fff');
        }
      }
      if (!girl) { line(c, -1.6, -15 + wide, 5, -15.6 - wide * 2, 2.4, INK); line(c, 10, -14.6 - wide * 2, 14.6, -13 + wide, 2.2, INK); }
      this.smile(c, L, dz, girl);
      // nariz: a peça que se reconhece de longe
      dot(c, 11.6, 3, 7.8, INK); dot(c, 11.6, 3, 6, '#ff2338');
      c.save(); c.beginPath(); c.arc(11.6, 3, 6, 0, TAU); c.clip(); c.fillStyle = '#c80f2e'; c.beginPath(); c.arc(9.6, 0.6, 7.6, 0, TAU); c.rect(30, -20, -40, 40); c.fill('evenodd'); c.restore();
      oval(c, 9.6, 0.4, 2.2, 1.6, -0.6, '#ffd0d4');
    }
    smile(c, L, dz, girl) {
      const o = dz ? 0.35 : clamp(this.mouth, 0, 1);
      oval(c, 4.4, 10, 10.2, 5 + o * 2.4, 0.08, '#fffdf9');
      if (o < 0.15) {                                                                  // dentes cerrados, de esforço
        rrect(c, -2.4, 7.4, 13, 5.2, 2.4); c.fillStyle = '#fff'; c.fill(); outline(c, 2.2);
        line(c, 2, 7.6, 2, 12.4, 1.3, INK); line(c, 6.4, 7.6, 6.4, 12.4, 1.3, INK); return;
      }
      const w = girl ? 7 : 8.4, h = 3.4 + o * 7;
      c.beginPath(); c.moveTo(4.4 - w, 8.4); c.quadraticCurveTo(4.4, 10.2 - o * 2.6, 4.4 + w, 8); c.quadraticCurveTo(4.4 + w * 0.8, 8 + h * 1.35, 4.4, 8.4 + h); c.quadraticCurveTo(4.4 - w * 0.9, 8 + h * 1.2, 4.4 - w, 8.4); c.closePath();
      c.fillStyle = '#6a0f2c'; c.fill(); c.save(); c.clip();
      oval(c, 5, 9.6 + h, 5.4, 3.6, 0, '#ff7d92'); c.fillStyle = '#fff'; c.fillRect(-6, 6.6, 22, 3); c.restore();
      c.lineWidth = 3; c.strokeStyle = L.lips; c.lineJoin = 'round'; c.stroke();
    }

    headBoy(c, L) {
      // cabelo espetado: cada mecha tem ponta mole, puxada pelo vento
      const H = this.hair, n = 9;
      const order = [0, 8, 1, 7, 2, 6, 3, 5, 4];
      for (const i of order) {
        const a = lerp(-3.62, -0.66, i / (n - 1)), len = 15 + (i % 2) * 5 + Math.sin(i * 2.4) * 2, rr = 14.5, hw = 0.24;
        const wob = Math.sin(this.t * 21 + i * 1.7) * Math.min(1.6, (this.sp || 0) / 700);
        const tx = Math.cos(a) * (17 + len) + H.x * 0.95 + wob, ty = Math.sin(a) * (17 + len) + H.y * 0.95 - wob;
        c.beginPath(); c.moveTo(Math.cos(a - hw) * rr, Math.sin(a - hw) * rr);
        c.quadraticCurveTo(Math.cos(a - hw * 0.8) * (rr + len * 0.6) + H.x * 0.3, Math.sin(a - hw * 0.8) * (rr + len * 0.6) + H.y * 0.3, tx, ty);
        c.quadraticCurveTo(Math.cos(a + hw * 0.9) * (rr + len * 0.45) + H.x * 0.3, Math.sin(a + hw * 0.9) * (rr + len * 0.45) + H.y * 0.3, Math.cos(a + hw) * rr, Math.sin(a + hw) * rr);
        c.closePath(); c.fillStyle = L.spikes[i % 3]; c.fill(); outline(c, 2.3);
      }
      this.face(c, L, false);
    }

    headGirl(c, L) {
      dot(c, -1, -2.4, 20.4, INK); dot(c, -1, -2.4, 18, L.hairA);                      // cabelo por trás
      this.face(c, L, true);
      // franja em duas cores
      c.beginPath(); c.moveTo(-16.5, -1); c.quadraticCurveTo(-18, -17, -2, -19.4); c.quadraticCurveTo(0, -11.5, -8, -8); c.quadraticCurveTo(-13, -6, -16.5, -1); c.closePath(); c.fillStyle = L.hairA; c.fill(); outline(c, 2.2);
      c.beginPath(); c.moveTo(16.6, -4); c.quadraticCurveTo(14, -18, -2, -19.4); c.quadraticCurveTo(-1, -12.4, 7, -10.6); c.quadraticCurveTo(13, -9.4, 16.6, -4); c.closePath(); c.fillStyle = L.hairB; c.fill(); outline(c, 2.2);
      starPath(c, -5.6, 8.6, 3.4, 0.45, 0.2); c.fillStyle = L.gold; c.fill(); outline(c, 1.1);
      // cartolinha que pula da cabeça nos impactos
      c.save(); c.translate(-4 + this.hair.x * 0.2, -18.4 + this.hat * 0.5); c.rotate(-0.3 + this.hair.x * 0.012 + this.hat * 0.012);
      c.beginPath(); c.moveTo(-7.4, 0); c.lineTo(-8.6, -14); c.quadraticCurveTo(0, -16.6, 8.6, -14); c.lineTo(7.4, 0); c.closePath(); c.fillStyle = L.shirt; c.fill(); outline(c, 2.3);
      c.beginPath(); c.moveTo(3.6, -1); c.lineTo(4.4, -14.6); c.lineTo(8.2, -13.8); c.lineTo(7, -1); c.closePath(); c.fillStyle = L.shirt2; c.fill();
      line(c, -7, -3.4, 7, -3.4, 3.4, L.gold);
      oval(c, 0, 0.4, 14, 4.4, 0, INK); oval(c, 0, -0.2, 11.6, 2.4, 0, '#9a68ff');
      for (let k = 0; k < 5; k++) dot(c, 6 + Math.cos(k * 1.257) * 3, -5 + Math.sin(k * 1.257) * 3, 2.3, '#fff'); dot(c, 6, -5, 2, '#ff2338');
      c.restore();
    }
    /* Maria-chiquinha: laço e três pompons encadeados por molas. */
    tail(c, i, x, y, col, dark) {
      const a = this.tails[i], b = this.tips[i];
      const pts = [[x + a.x * 0.5, y + a.y * 0.5, 8.6], [x + a.x, y + a.y, 8], [x + b.x, y + b.y, 6]];
      for (const p of pts) dot(c, p[0], p[1], p[2] + 2.3, INK);
      for (const p of pts) dot(c, p[0], p[1], p[2], dark);
      for (const p of pts) dot(c, p[0] - 1.6, p[1] - 1.8, p[2] - 1.9, col);
      dot(c, x, y, 5.4, INK); dot(c, x, y, 3.3, '#ffd94a'); dot(c, x - 0.8, y - 1, 1.1, '#fff');
    }

    /* Buzina na mão, apontada contra o impulso. */
    horn(c) {
      const h = this.arms[0], a = Math.atan2(-this.hy0(), -this.hx0()), q = this.honkT / 0.4, s = 1 + Math.sin(Math.min(1, q * 2.4) * Math.PI) * 0.35;
      c.save(); c.translate(h.x, h.y); c.rotate(a); c.scale(s, s);
      dot(c, -5, 0, 7.4, INK); dot(c, -5, 0, 5.4 - Math.sin(q * Math.PI) * 1.4, '#ff2338');
      c.beginPath(); c.moveTo(1, -2.6); c.lineTo(13, -3.4); c.quadraticCurveTo(18, -5, 21, -11); c.lineTo(21, 11); c.quadraticCurveTo(18, 5, 13, 3.4); c.lineTo(1, 2.6); c.closePath(); c.fillStyle = '#ffc629'; c.fill(); outline(c, 2.2);
      oval(c, 21, 0, 3.6, 11, 0, INK); oval(c, 21, 0, 1.8, 8.8, 0, '#a86a00');
      c.restore();
    }
    stars(c, x, y) {
      for (let i = 0; i < 4; i++) { const a = this.t * 5 + i * TAU / 4, px = x + Math.cos(a) * 27, py = y - 27 + Math.sin(a) * 7; starPath(c, px, py, 5.4, 0.45, a); c.fillStyle = i & 1 ? '#ffd94a' : '#7fe3ff'; c.fill(); outline(c, 1.6); }
    }
  }

  /* Versão sombreada de uma cor do figurino, para o que fica atrás do corpo. */
  const memo = {};
  function shade(hex) {
    if (memo[hex]) return memo[hex];
    const n = parseInt(hex.slice(1), 16), f = 0.78;
    return memo[hex] = `rgb(${Math.round((n >> 16 & 255) * f)},${Math.round((n >> 8 & 255) * f * 0.94)},${Math.round((n & 255) * f)})`;
  }

  CCR.sprites = { INK, limb, dot, oval, ring, outline, line, rrect, starPath, bend, shade, Rider, LOOK, RIG, wrap };
})(typeof globalThis !== 'undefined' ? globalThis : window);
