/* run.js — as regras de uma corrida, do topo da ladeira até parar.
   Junta física, mundo, cargas, drone e combos. Não desenha nem toca som: avisa o que
   aconteceu por this.emit(evento, a, b, c), e o main.js reage com partículas, sons,
   textos e câmera. Por isso a mesma regra roda no jogo e nos robôs de teste. */
(function (root) {
  'use strict';
  const CCR = root.CCR;
  const { clamp, lerp, damp, wrap, ease, TAU } = CCR.math;
  const { Body, Terrain, gravityAt, airAt, FOOT } = CCR.physics;
  const C = CCR.CFG, circus = CCR.circus;

  const HANG = 158;            // distância do centro do drone até o piloto pendurado
  const GRAB = 96;             // raio para se agarrar ao trapézio
  const LURE = 1700;           // até onde o drone percebe um risco na direção dele

  class Run {
    constructor(emit) {
      this.emit = emit || (() => {});
      this.body = new Body();
      this.world = new CCR.World();
      this.drone = {};
      this.start({ seed: 1 });
    }

    /* opts: { seed, vehicle, levels: {wheels, horns, bounce, aero, drone}, calls, first } */
    start(opts) {
      const lv = Object.assign({ wheels: 0, horns: 0, bounce: 0, aero: 0, drone: 0 }, opts.levels);
      const up = id => CCR.UPGRADES.find(u => u.id === id).value(lv[id]);
      this.levels = lv;
      this.swaps = 0;
      this.owned = Array.isArray(opts.owned) ? opts.owned.slice() : [opts.vehicle];       // veículos que a pessoa tem (para a cabine de troca)
      this.applyVehicle(opts.vehicle);
      this.maxCharges = up('horns');
      this.charges = this.maxCharges;
      this.calls = opts.calls || 0;
      this.pro = !!opts.dronePro; this.free = this.pro ? CCR.DRONE_PRO.free : 0;      // o chamado grátis não vai para o cofre
      this.first = !!opts.first;
      this.goldWide = 1 + (C.GOLD_WIDE - 1) * clamp(lv.horns / 5, 0, 1);      // faixa dourada: cresce com a Reserva de Buzinas
      this.golds = 0; this.chain = 0;        // acertos na faixa dourada: total e em sequência

      this.world.tune = opts.tune || CCR.tuning;
      this.world.reset(opts.seed >>> 0, this.first);
      this.world.gifts = !!opts.gifts; this.world.swapOk = this.owned.length > 1;
      this.terrain = this.world.terrain;
      const b = this.body;
      b.setVehicle(this.veh.id);
      b.place(C.START_X, this.terrain.base(C.START_X) - FOOT);
      b.wheelT = b.touchT = 0;

      this.phase = 'LAUNCH';
      this.t = 0; this.airT = 0;
      this.started = false; this.over = false; this.stopT = 0;
      this.holding = false; this.holdT = 0; this.meter = 0;
      this.pushCd = 0; this.boostCd = 0; this.queued = 0;
      this.thrustT = 0; this.tx = this.ty = 0;
      this.loot = { gems: 0, cards: {} }; this.gas = false; this.gasT = 0; this.launchCd = 0; this.fuel = C.FUEL; this.wreck = 0; this.wreckT = 0; this.wrecks = 0;
      this.spun = 0;                         // rotação acumulada no ar, para contar mortais
      this.gf = 1;                           // fração da gravidade no ponto atual
      this.combo = 0; this.comboBest = 0; this.mult = 1;
      this.stars = 0; this.streak = 0; this.streakT = 0;
      this.maxX = 0; this.maxAlt = 0; this.flips = 0; this.boosts = 0; this.hits = 0;
      this.sank = 0;                         // vezes em que a garantia de "não afundar" agiu
      this.launchV = 0; this.lifts = 0; this.visit = 0; this.keepV = 0; this.spaceT = 0;
      this.mudT = 0; this.ballT = 0; this.pogoT = 0; this.ticket = 1; this.crestCd = 0; this.breakCd = 0;
      this.held = null;                      // canhão ou trapézio que está segurando o piloto
      this.fireT = 0;                        // segundos de rastro em chamas do aro de fogo
      this.drawn = 0;                        // constelações completas
      this.wear = 0; this.smoking = false;   // desgaste das rodinhas em corridas longas
      this.sos = 0; this.sosUsed = false; this.healed = 0;      // socorro do drone, uma vez por corrida
      CCR.galaxy.reset(this, opts.seed);
      this.drone = { mode: 'off', x: 0, y: 0, vx: 0, vy: 0, t: 0, wait: this.first ? 1.1 : this.droneWait(0.4), steer: 0, tilt: 0, power: 0, sure: this.first, lag: 1.6 };
      this.emit('start');
    }

    get distance() { return Math.max(0, Math.floor(this.maxX / C.PX_M)); }
    get altitude() { return Math.max(0, -this.body.y - FOOT) / C.PX_M; }
    /* Por quanto cada estrela vale agora: combo do espaço e aro de fogo se multiplicam. */
    get points() { return this.bonus * this.ticket; }
    get bonus() { return (this.galaxy ? CCR.galaxy.G.mult : this.phase === 'SPACE_PINBALL' ? this.mult : 1) * (this.fireT > 0 ? CCR.CIRCUS.ring.mult : 1); }
    get grounded() { return this.body.touchT < 0.07; }
    /* Acelerando com o dedo parado no chão (sem gastar buzina). */
    /* Pouco acima da pista (colinas grandes soltam o palhaço o tempo todo): o gás ainda vale. */
    get lowFly() { return !this.grounded && this.terrain.height(this.body.x) - this.body.y - FOOT < C.GAS_AIR; }
    /* Força do gás, de 0 a 1. Com fôlego ela é quase cheia, mesmo de rodinhas quentes; sem fôlego sobra um resto
       (GAS_MIN) que some com o calor, para a corrida longa ainda terminar. */
    get gasK() { const min = C.GAS_MIN * (1 - this.wear), f = clamp(this.fuel / (C.FUEL * C.GAS_LOW), 0, 1); return (min + (1 - min) * f) * (1 - C.GAS_WEAR * this.wear); }
    get gassing() { return this.gas && !this.over && !this.held && this.phase === 'FLYING' && !this.galaxy && (this.grounded || this.lowFly); }

    setPhase(p) { if (this.phase !== p) { const old = this.phase; this.phase = p; this.emit('phase', p, old); } }

    get callsLeft() { return this.calls + this.free; }
    droneWait(k) {
      const base = CCR.droneEvery(this.levels.drone) * k * (1 + this.lifts * C.LIFT_GROW);
      return base * (this.pro ? CCR.DRONE_PRO.wait : 1) * (0.75 + this.world.airRnd() * 0.5);
    }

    /* ================= entradas do jogador ================= */

    /* Embalo: empurra na direção da ladeira. Rende menos perto da velocidade máxima. */
    push(power) {
      const b = this.body;
      if (this.phase !== 'LAUNCH' || this.over) return false;
      if (b.touchT > 0.14) { this.queued = Math.min(2, this.queued + 1); return false; }
      const ang = this.terrain.angle(b.x), cos = Math.cos(ang), sin = Math.sin(ang);
      const v = b.vx * cos + b.vy * sin;
      const room = clamp(1.25 - v / (this.vmax * 1.02), 0.1, 1);
      const dv = power * this.pushK * room;
      b.vx += dv * cos; b.vy += dv * sin;
      this.started = true;
      return true;
    }
    tap() {
      if (this.phase !== 'LAUNCH') return false;
      const ok = this.push(C.PUSH);
      this.emit('push', 0.4);
      return ok;
    }
    holdStart() {
      if (this.held && this.held.k === 'cannon') { circus.fire(this); return; }
      if (this.phase !== 'LAUNCH' || this.over) return;
      this.holding = true; this.holdT = 0; this.meter = 0;
    }
    holdCancel() { this.holding = false; this.holdT = 0; this.meter = 0; }
    /* Faixa dourada do medidor, de 0 a 1. */
    get meterZone() { const half = (C.METER_HI - C.METER_LO) / 2 * this.goldWide; return [C.METER_MID - half, C.METER_MID + half]; }
    /* Soltar o medidor. Na faixa certa o empurrão vale bem mais. */
    holdEnd() {
      if (!this.holding) return 0;
      const m = this.meter, z = this.meterZone, sweet = m >= z[0] && m <= z[1];
      this.holdCancel();
      if (this.phase !== 'LAUNCH') return 0;
      const ok = this.push(sweet ? 560 : 70 + 260 * m);
      if (sweet) this.golds++;
      if (!ok) this.queued = 2;
      this.emit(sweet ? 'perfect' : 'push', sweet ? 1 : 0.4 + m * 0.5);
      return sweet ? 2 : 1;
    }
    /* Risco na ladeira: para a frente empurra conforme a velocidade do dedo; para cima pula. */
    swipeHill(dx, dy, speed) {
      if (this.phase !== 'LAUNCH' || this.over) return false;
      if (dy < 0 && -dy > Math.abs(dx) * 1.15) return this.hop();
      if (this.pushCd > 0) return false;
      this.pushCd = 0.2;
      const f = clamp(speed / 1900, 0.3, 1);
      const ok = this.push(130 + 270 * f);
      if (!ok) this.queued = 2;
      this.emit('push', 0.5 + f * 0.5);
      return true;
    }
    /* Soltar o dedo depois de acelerar no chão: lança sozinho para cima e para a frente, sem gastar buzina.
       Quanto mais tempo acelerou, mais forte (até GAS_LAUNCH.full s). */
    gasLaunch() {
      const L = C.GAS_LAUNCH, b = this.body;
      if (this.phase !== 'FLYING' || this.over || this.held || this.galaxy || !(this.grounded || this.lowFly) || this.launchCd > 0 || this.gasT < L.min) { this.gasT = 0; return false; }
      const k = clamp(this.gasT / L.full, 0.45, 1) * (1 - 0.5 * this.wear);
      b.vy -= (L.up + b.speed * L.upV) * k; b.vx += L.fwd * k; b.w -= 2.2 * this.veh.spin;
      this.launchCd = L.cd; this.gasT = 0; this.started = true;
      this.emit('gas-launch', k);
      return true;
    }
    hop() {
      const b = this.body;
      if (b.touchT > 0.1) return false;
      b.vy -= C.HOP * (this.veh.id === 'bmx' ? 0.92 : 1);
      this.started = true;
      if (Math.abs(b.vx) < 60) b.vx += 90;
      this.emit('hop');
      return true;
    }

    /* Turbo Buzina: um impulso exatamente na direção (dx, dy), gastando 1 carga.
       Se o piloto vinha no sentido contrário, freia primeiro — ainda ao longo do mesmo
       eixo, então o vetor aplicado aponta sempre para onde o dedo riscou. */
    boost(dx, dy, power, gold) {
      const k = power > 0 ? clamp(power, C.SWIPE_MIN, C.SWIPE_MAX) : 1;     // sem força informada (teclado, robô): normal
      if (this.sos > 0) return this.rescue();                       // riscar também pede socorro
      if (this.over || (this.phase !== 'FLYING' && this.phase !== 'SPACE_PINBALL')) return false;
      if (this.held && this.held.k === 'cannon') return circus.fire(this);      // riscar também dispara o canhão
      if (this.held) { if (this.held.k !== 'trapeze' || this.held.t < 0.15 || this.charges <= 0) return false; circus.letGo(this); }   // riscar no trapézio solta antes da hora
      if (this.boostCd > 0) return false;
      const len = Math.hypot(dx, dy);
      if (!(len > 0)) return false;
      dx /= len; dy /= len;
      if (this.charges <= 0 && !this.galaxy) { this.boostCd = 0.25; this.emit('empty'); return false; }
      if (!this.galaxy) this.charges--;                             // na Galáxia a buzina não gasta
      this.boosts++; this.ballT = 0;
      this.boostCd = C.BOOST_CD;
      const b = this.body, along = b.vx * dx + b.vy * dy;
      const kick = C.BOOST * this.veh.boost * k * (gold ? C.AIM.bonus : 1), dv = kick + (along < 0 ? -along * 0.8 : 0);
      b.vx += dx * dv; b.vy += dy * dv;
      const more = kick * Math.max(0, k - 1) * C.THRUST / C.THRUST_T;       // só o risco longo ganha o resto, aos poucos
      this.thrustT = more > 0 ? C.THRUST_T : 0; this.tx = dx * more; this.ty = dy * more;
      b.w += (dx * 0.55 + (dy > 0 ? 0.35 : -0.35)) * 5.2 * this.veh.spin;
      this.stopT = 0;
      this.emit('boost', dx, dy, k);
      if (gold) { this.golds++; this.emit('swipe-gold'); }
      this.lure(dx, dy);
      return true;
    }
    /* Riscar na direção do drone chama a atenção dele: ele vem buscar. Mirar compensa. */
    lure(dx, dy) {
      const d = this.drone, b = this.body;
      if (d.mode !== 'cross' || d.sure) return;
      const tx = d.x - b.x, ty = d.y + HANG - b.y, dist = Math.hypot(tx, ty);
      if (dist > LURE || tx * dx + ty * dy < 0.72 * dist) return;
      d.sure = true; d.t = 0; d.lag = 0.5;
      this.emit('drone-wink', d.x, d.y);
    }

    /* Segunda chance: o drone desce, pega o piloto parado e o devolve ao ar. */
    rescue() {
      if (!(this.sos > 0) || this.over) return false;
      this.sos = 0; this.stopT = 0; this.healed += 45;               // e as rodinhas ganham um trato
      Object.assign(this.drone, { mode: 'call', t: 0, x: this.body.x - 900, y: this.body.y - 700, vx: 0, vy: 0, tilt: 0.3, power: 0.4, sure: true, rescue: true });
      this.emit('rescue');
      return true;
    }
    callDrone() {
      if (this.sos > 0) return this.rescue();
      const d = this.drone;
      if (this.callsLeft <= 0 || this.over || this.phase !== 'FLYING' || this.held || d.mode === 'lift' || d.mode === 'call') return false;
      if (this.free > 0) this.free--; else this.calls--;
      Object.assign(d, { mode: 'call', t: 0, x: this.body.x - 1500, y: this.body.y - 900, vx: 0, vy: 0, tilt: 0.3, power: 0.4, sure: true });
      this.emit('drone-call');
      return true;
    }
    /* Durante a subida, arrastar para os lados move o drone (v entre -1 e 1). */
    steer(v) { this.drone.steer = clamp(v, -1, 1); }

    /* ================= passo da simulação ================= */
    step(dt) {
      if (!(dt > 0)) return;
      this.t += dt;
      this.pushCd -= dt; this.boostCd -= dt; this.streakT -= dt; this.wreckT -= dt; this.crestCd -= dt; this.breakCd -= dt; this.ballT = Math.max(0, this.ballT - dt);
      if (this.gassing) { this.fuel = Math.max(0, this.fuel - dt); this.gasT += dt; } else if (!this.gas) { this.gasT = Math.max(0, this.gasT - dt * 4); if (this.fuel < C.FUEL) this.fuel = Math.min(C.FUEL, this.fuel + C.FUEL_REGEN * dt); }      // solto o dedo, o fôlego volta aos poucos
      this.launchCd -= dt;
      if (this.streakT <= 0) this.streak = 0;
      if (this.fireT > 0) { this.fireT -= dt; if (this.fireT <= 0) this.emit('ring-end'); }
      this.wear = ease(C.WEAR_LO, C.WEAR_HI, this.t - this.healed);
      if (this.wear > 0.3 && !this.smoking) { this.smoking = true; this.emit('wear'); }
      if (this.holding) { this.holdT += dt; const q = this.holdT / C.METER_T % 1; this.meter = q < 0.5 ? q * 2 : 2 - q * 2; }
      const n = Math.max(1, Math.ceil(dt / C.SUB - 1e-6)), h = dt / n;
      for (let i = 0; i < n; i++) this.sub(h);
      this.stepDrone(dt);
      CCR.galaxy.step(this, dt);
      this.world.update(dt, this);
      this.track(dt);
    }

    sub(h) {
      const b = this.body, T = this.terrain, d = this.drone;
      if (this.thrustT > 0) {                                      // o resto do impulso, aos poucos
        this.thrustT -= h;
        if (!this.held && d.mode !== 'lift') { b.vx += this.tx * h; b.vy += this.ty * h; }
      }
      if (d.mode === 'lift') { this.liftSub(h); this.touchItems(h); return; }
      if (this.held) { this.gf = gravityAt(-b.y); (CCR.chaos.HOLDS[this.held.k] ? CCR.chaos : this.held.k === 'hole' ? CCR.space : circus).hold(this, h); this.touchItems(h); return; }
      if (this.galaxy) { CCR.galaxy.fly(this, h); this.touchItems(h); return; }

      const alt = -b.y, launch = this.phase === 'LAUNCH';
      const spaceF = ease(C.G_FADE_LO, C.G_FADE_HI, alt);
      this.gf = gravityAt(alt);
      if (this.phase === 'SPACE_PINBALL') { this.spaceT += h; this.gf = lerp(this.gf, C.PULL, ease(C.PULL_LO, C.PULL_HI, this.spaceT)); }
      let g = C.G * this.gf;

      // resistência do ar: cresce com o quadrado da velocidade e some com a altitude
      const sp = b.speed, k = this.drag * airAt(alt) * sp * h;
      b.vx -= b.vx * k; b.vy -= b.vy * k;
      if (this.veh.rise && b.vy < 0 && b.touchT > 0.05 && !launch) g *= 1 - this.veh.rise;
      if (this.veh.glide && b.vy > 0 && b.touchT > 0.05) g *= 1 - this.veh.glide * airAt(alt) * Math.min(1, Math.abs(b.vx) / 620);

      const parked = !this.started && launch;
      if (!parked) b.vy += g * h;
      if (!parked && this.gassing && !this.grounded) {                      // gás no ar baixo: empurra para a frente e puxa para a pista
        if (b.vx < C.GAS_V) b.vx += C.GAS * C.GAS_AIR_K * this.gasK * h;
        if (b.vy > -400) b.vy += C.GAS_PRESS * h;
      }
      const fall = lerp(C.FALL_MAX, C.FALL_MAX_SPACE, spaceF);
      if (b.vy > fall) b.vy = damp(b.vy, fall, 5, h);
      const now = b.speed;
      if (now > C.SPEED_MAX) { b.vx *= C.SPEED_MAX / now; b.vy *= C.SPEED_MAX / now; }

      const air = b.touchT > 0.045;
      if (air) this.airTurn(h, alt); else this.groundRun(h, g, launch);

      const px = b.x, y0 = b.y, wasAir = b.touchT, vBefore = b.vx > 0 ? b.speed : 0;
      b.move(h);
      if (this.world.field) this.hitPlanets(h);
      const spinBefore = b.w;
      const ramp = this.rampUnder(b.x), rest = this.rest * (1 - 0.6 * this.wear), rolling = launch || (ramp && wasAir < 0.25);
      b.collide(T, rolling ? 0.12 : this.veh.pogo && this.wear < 0.6 ? 0.03 : rest, launch ? 0.2 : Math.max(0.38 - 0.2 * this.wear, rest * 0.9), px);
      if (b.y > T.height(b.x) - 9) this.sank++;
      if (air) this.spun += spinBefore * h;
      if (b.touchT === 0) {
        this.touchDown(wasAir);
        if (rolling) this.keepRoll(vBefore);
        if (this.veh.pogo && wasAir > 0.05) this.pogoT = 0;    // pousou: a mola começa a comprimir
      }

      if (this.veh.pogo) this.pogoStep(h);
      this.crossEdges(px, y0);
      if (!launch && b.touchT < 0.03 && !ramp) this.crest();
      if (parked) { b.vx = b.vy = b.w = 0; b.a = T.angle(b.x); b.touchT = b.wheelT = 0; }
      this.touchItems(h);

      if (this.phase === 'FLYING' && alt > C.SPACE_ENTER) this.enterSpace();
      else if (this.phase === 'SPACE_PINBALL' && alt < C.SPACE_LEAVE) this.leaveSpace();
    }

    /* No ar: o corpo tende a acompanhar a trajetória, e mais ainda perto do pouso. */
    airTurn(h, alt) {
      const b = this.body, st = this.veh.stab;
      let target = clamp(Math.atan2(b.vy, Math.max(260, Math.abs(b.vx))) * 0.55, -0.5, 0.6), k = 5.5 * st, c = 0.55 * st;
      if (alt < 1400 && b.vy > 60) {
        const gap = this.terrain.height(b.x) - b.y - FOOT, tti = gap / b.vy;
        if (tti < 0.5) { target = this.terrain.angle(b.x); k *= 4.2; c += 3.4; }
      }
      const spinning = Math.min(1, Math.abs(b.w) / 7);
      b.w += (-k * Math.sin(b.a - target) * (1 - spinning * 0.75) - c * b.w) * h;
    }

    /* No chão: endireita o corpo, rola com atrito baixo e aplica as regras da ladeira. */
    groundRun(h, g, launch) {
      const b = this.body, T = this.terrain, ang = T.angle(b.x), cos = Math.cos(ang), sin = Math.sin(ang);
      const d = wrap(b.a - ang), upright = Math.abs(d) < 0.7;
      b.w += (-78 * Math.sin(d) - (upright ? 11 : 3.5) * b.w) * h;
      let v = b.vx * cos + b.vy * sin;
      const v0 = v;
      if (launch) {
        v -= v * this.hillDrag * (b.x > -1500 ? 0.22 : 1) * h;   // na reta final o embalo quase não se perde
        if (v > this.vmax) v = damp(v, this.vmax, 2.6, h);
        if (b.x > C.RAMP_X && b.x <= 0) {               // esteira turbo da mega-rampa
          v -= g * sin * h;
          if (v < C.MIN_RAMP_V) v += 1500 * h; else if (v < this.vmax) v += 260 * h;
        } else if (b.x > C.HILL_X && v < C.MIN_HILL_V) v += 620 * h;
        if (this.queued > 0 && this.pushCd <= 0) { this.queued--; this.push(C.PUSH); this.pushCd = 0.08; return; }
      } else {
        const s = Math.sign(v), slow = Math.abs(v) < 260 ? 1.7 : 1;
        if (v > 170 && this.rampUnder(b.x)) v -= g * sin * h;      // quem entra rolando numa rampa de madeira sempre sai pela ponta
        v -= s * Math.min(Math.abs(v), (52 * slow + 0.13 * Math.abs(v)) * this.roll * (1 + 3 * this.wear * (this.gassing ? C.GAS_WEAR : 1)) * (this.ballT > 0 ? CCR.CHAOS.ball.roll : 1) * h);
        if (sin > 0.04 && v > 0 && v < C.GAS_V + 300) v += g * sin * CCR.WAVES.down * (1 - this.wear) * h;     // descida embala
        if (this.gas && !this.over && v < C.GAS_V) v += (C.GAS + g * Math.max(0, -sin) * 0.75) * this.gasK * h;
      }
      if (this.mudT > 0) { this.mudT -= h; const lo = launch ? 330 : 0; if (Math.abs(v) > lo) v -= Math.sign(v) * Math.min(Math.abs(v), 1350 * h); }
      b.vx += (v - v0) * cos; b.vy += (v - v0) * sin;
    }

    /* Rampa de madeira embaixo do piloto, se houver. */
    rampUnder(x) { for (const r of this.terrain.ramps) if (x > r.x0 - 40 && x <= r.x1) return r; return null; }
    /* Na ladeira e ao entrar rolando numa rampa, a trepidação não mata o embalo: a
       velocidade vira rolagem. */
    keepRoll(before) {
      const b = this.body, ang = this.terrain.angle(b.x), cos = Math.cos(ang), sin = Math.sin(ang);
      const v = b.vx * cos + b.vy * sin, want = before * 0.95;
      if (v < want) { b.vx += (want - v) * cos; b.vy += (want - v) * sin; }
    }

    /* Passagem pela ponta da mega-rampa e pelo fim das rampas de madeira. */
    crossEdges(px) {
      const b = this.body;
      if (this.phase === 'LAUNCH' && b.x > 0) {
        this.started = true; this.launchV = b.speed; this.holdCancel();
        if (b.y < -C.RAMP_H + 40) {
          const pop = 70 * this.veh.rampPop;
          b.vy -= pop; b.vx += pop * 0.6; b.w = -2.3 * this.veh.spin; this.spun = 0;
        }
        this.setPhase('FLYING');
        this.emit('launch', b.speed);
      }
      for (const r of this.terrain.ramps) {
        if (px <= r.x1 && b.x > r.x1 && b.touchT < 0.18 && b.vx > 120 && b.y > Terrain.rampY(r, r.x1) - FOOT - 60) {
          b.vy -= 175 * this.veh.rampPop; b.vx *= 1.05; b.w = -2.4 * this.veh.spin; this.spun = 0;
          this.emit('ramp', r.x1, b.y);
        }
      }
    }

    /* Topo de colina: quem sobe rápido sai voando no ponto em que a subida começa a aliviar. */
    crest() {
      const b = this.body, T = this.terrain, W = CCR.WAVES;
      if (this.phase !== 'FLYING' || this.over || this.crestCd > 0 || this.wear > 0.7 || b.vx < W.min || this.gassing) return;
      // com uma peça logo adiante ele continua no chão: senão pularia sozinho por cima de tudo o que está nos topos
      for (const it of this.world.items) if (it.on && !it.air && it.k !== 'star' && it.x > b.x && it.x - b.x < 420) return;
      const s = T.baseSlope(b.x); if (s > -0.1 || T.baseSlope(b.x + 70) < s + 0.03) return;
      b.vy -= (W.pop + W.lift * b.vx) * this.veh.rampPop * (1 - this.wear); b.touchT = b.wheelT = 0.05; b.w -= 0.8 * this.veh.spin; this.crestCd = 0.8;
      this.emit('crest', b.x, b.y + FOOT);
    }

    /* Primeiro toque depois de um voo: conta mortais, premia ou castiga o pouso. */
    touchDown(airTime) {
      const b = this.body;
      if (airTime < 0.18 && b.hit < 260) return;
      const turns = Math.floor((Math.abs(this.spun) + 0.9) / TAU);
      const hit = b.hit, wheels = b.hitWheel && Math.abs(wrap(b.a - this.terrain.angle(b.x))) < 0.95;
      this.spun = 0;
      if (wheels && turns > 0 && airTime > 0.3) {
        this.flips += turns;
        b.vx *= 1 + 0.07 * turns;
        this.gain(turns * 3, b.x, b.y - 60);
        this.emit('flip', turns);
      }
      if (wheels && hit > 160 && this.phase === 'FLYING' && b.vx > 60) { b.vx += this.spring * (1 - this.wear) * Math.min(hit, 1100); this.spring *= C.TIRE; }
      if (hit > 120) { this.hits++; this.emit('land', hit, wheels, b.hitX); if (hit > CCR.CHAOS.hard) this.fallApart(hit); }
    }

    /* Pancada forte: o veículo se desmonta (só na tela) e o piloto quica como uma bola. */
    fallApart(hit) {
      const b = this.body, H = CCR.CHAOS;
      if (this.phase !== 'FLYING' || this.over || this.veh.pogo || this.breakCd > 0) return;
      this.breakCd = 0.6; this.ballT = this.wear < 0.9 ? H.ball.time : 0;
      const up = Math.min(hit, 1300) * H.bounce * (1 - this.wear); if (this.wear < H.rest && b.vx > 120 && -b.vy < up) { b.vy = -up; b.touchT = b.wheelT = 0.05; }
      this.emit('break', b.hitX, b.y + FOOT, hit);
    }

    /* Tudo que depende do veículo: força, atrito, mola, arrasto. Também serve para trocar de veículo no meio da corrida. */
    applyVehicle(id) {
      const lv = this.levels, up = k => CCR.UPGRADES.find(u => u.id === k).value(lv[k]);
      this.veh = CCR.vehicle(id);
      this.vmax = up('wheels') * this.veh.accel;
      this.hillDrag = C.HILL_DRAG * (1 - 0.11 * lv.wheels) * this.veh.roll;
      this.pushK = this.veh.push * (1 + 0.2 * lv.wheels);
      this.roll = this.veh.roll * (1 - 0.1 * lv.wheels);      // rolamentos bons também rodam mais longe na pista
      this.spring = (C.SPRING + C.SPRING_LV * lv.bounce) * this.veh.bounce;   // amortecedor devolve parte da pancada para a frente
      this.rest = up('bounce') * this.veh.bounce;
      this.drag = C.DRAG * up('aero') * this.veh.drag;
      this.body.setVehicle(this.veh.id); this.pogoT = 0;
    }
    swapVehicle(id) { if (this.veh.id !== id) { this.applyVehicle(id); this.swaps = (this.swaps || 0) + 1; } }

    /* Pula-pula: enquanto há embalo, cada toque no asfalto vira um salto. */
    /* A mola aperta por P.squat s no chão e solta: salta mesmo, em vez de rolar. Segurar o dedo carrega o salto. */
    pogoStep(h) {
      const b = this.body, P = CCR.POGO;
      if (this.phase !== 'FLYING' || this.over || this.held || this.wear > 0.6 || b.vx < P.speed || b.touchT > 0.06) { if (b.touchT > 0.1) this.pogoT = 0; return; }
      this.pogoT += h; if (this.pogoT >= P.squat) this.boing();
    }
    boing() {
      const b = this.body, P = CCR.POGO;
      if (this.phase !== 'FLYING' || this.over || this.held || b.vx < P.speed || this.wear > 0.6) return;
      const charged = this.gas, base = clamp(b.hit * P.back, P.min, P.max);
      const up = base * (charged ? P.charge : 1) * (1 - this.wear * 0.5);
      b.vy = -up; b.vx = b.vx * P.keep + (charged ? P.push : 0); b.touchT = b.wheelT = 0.2; this.pogoT = 0;
      this.emit('boing', b.x, b.y + FOOT, up);
    }

    /* ---------- obstáculos, estrelas e recargas ---------- */
    touchItems(h) {
      const b = this.body, items = this.world.items, veh = this.veh, launch = this.phase === 'LAUNCH';
      const lift = this.drone.mode === 'lift', reach = this.phase === 'SPACE_PINBALL' ? 190 : lift ? 150 : 118;
      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        if (!it.on) continue;
        const dx = it.x - b.x;
        if (it.k === 'star' || it.k === 'horn' || it.k === 'spray' || it.k === 'gift' || it.k === 'card' || it.k === 'ticket') {
          if (dx > 700 || dx < -700) continue;
          const dy = it.y - b.y, d = Math.hypot(dx, dy);
          if (it.k === 'star') {
            if (it.free && !it.home) continue;            // ainda saltando para fora do planeta
            // desenho quase completo puxa as estrelas que faltam de mais longe
            if (d < (it.con ? reach + 230 * it.con.got / it.con.pts.length : reach) || it.home) {                   // ímã: a estrela persegue o piloto
              it.home = true; it.orb = null; it.free = false;
              const sp = 780 + b.speed * 1.15, u = Math.min(1, sp * h / (d || 1));
              it.x -= dx * u; it.y -= dy * u; it.air = true;
            }
            if (d < 40) { it.on = false; it.life = 0; this.pickStar(it); }
          } else if (d < (lift ? 120 : it.k === 'gift' || it.k === 'card' || it.k === 'ticket' ? 92 : 74)) { it.on = false; it.life = 0; if (it.k === 'gift') this.openGift(it); else if (it.k === 'card') this.takeCard(it); else if (it.k === 'ticket') this.takeTicket(it); else this.refill(it); }
          continue;
        }
        if (it.k === 'ramp' || this.held) continue;
        if (dx > 420 || dx < -420) continue;
        if (circus.KINDS[it.k]) { if (!lift) circus.touch(this, it, dx); continue; }
        if (CCR.chaos.KINDS[it.k]) { if (!lift) CCR.chaos.touch(this, it, dx); continue; }
        if (CCR.space.KINDS[it.k]) { if (!lift) CCR.space.touch(this, it, h); continue; }
        const feet = b.y + FOOT - it.y;                   // altura dos pés em relação à base (negativo = acima)
        switch (it.k) {
          case 'cone':
            if (Math.abs(dx) < it.w + 20 && feet > -40) this.smash(it, veh.smash ? 1 : 0.88, 1.6);
            break;
          case 'barricade':
            if (Math.abs(dx) < it.w + 18 && feet > -52) this.smash(it, veh.smash ? 1 : 0.66, 5.5);
            break;
          case 'cow': case 'fence': case 'crates':
            if (Math.abs(dx) < it.w + 18 && feet > -it.h && b.vx > C.CRASH_V) this.crash(it);
            break;
          case 'mud':
            if (Math.abs(dx) < it.w && b.touchT < 0.05) { if (this.mudT <= 0) this.emit('mud', b.x, it.y); this.mudT = 0.06; }
            break;
          case 'hydrant':
            if (it.v && Math.abs(dx) < 46 && feet > -it.h - 20 && feet < 60) circus.hydrant(this, it);
            break;
          case 'tramp':
            if (this.wear <= 0.9 && Math.abs(dx) < it.w && feet > -34 && b.vy - b.vx * this.terrain.baseSlope(it.x) > -60 && it.t > 0.25) {
              const kick = Math.min(1750, Math.max(960, Math.abs(b.vy) * 1.12)) * veh.tramp * (1 + 0.03 * this.levels.bounce);
              b.vy = -kick; b.vx = b.vx * 1.02 + (launch ? 40 : 90);
              b.w = -2.6 * veh.spin; it.t = 0; it.va = 1; b.touchT = 0.2; b.wheelT = 0.2; this.spun = 0;
              this.emit('tramp', it.x, it.y, kick);
            }
            break;
          case 'barrel':
            if (Math.abs(dx) < it.w + 26 && feet > -it.h - 8) {
              it.on = false; it.life = 0;
              b.vx = Math.max(b.vx, 160) + 430; b.vy = Math.min(b.vy, 0) * 0.5 - 960;
              b.w = -4.2 * veh.spin; b.touchT = 0.2; b.wheelT = 0.2; this.spun = 0;
              this.emit('barrel', it.x, it.y - 30);
            }
            break;
        }
      }
    }
    /* Cone ou barricada: sai voando. keep é a fração da velocidade que sobra. */
    smash(it, keep, kickSpin) {
      const b = this.body, heavy = this.veh.smash;
      it.on = false; it.free = true; it.air = true; it.life = 1.6; it.t = 0;
      it.vx = b.vx * 0.9 + 120; it.vy = -360 - Math.abs(b.vx) * 0.25; it.va = 9;
      b.vx *= keep;
      if (!heavy) b.w += kickSpin;
      this.emit(heavy ? 'smash' : it.k, it.x, it.y - 24);
      if (heavy) this.gain(1, it.x, it.y - 50);
    }
    /* Atropelamento: a peça sai voando; um atrás do outro vale cada vez mais. */
    crash(it) {
      const b = this.body;
      it.on = false; it.free = true; it.air = true; it.life = 2; it.t = 0;
      it.vx = b.vx * 0.9 + 220; it.vy = -560 - b.vx * 0.2; it.va = it.k === 'cow' ? 8 : 11;
      b.vx *= this.veh.smash ? 1 : 0.95;
      this.wreck = this.wreckT > 0 ? this.wreck + 1 : 1; this.wreckT = 3; this.wrecks++;
      this.fuel = Math.min(C.FUEL, this.fuel + C.FUEL_BACK);
      this.gain(3 * Math.min(5, this.wreck) * this.bonus, it.x, it.y - 70);
      this.emit(it.k, it.x, it.y - 34, this.wreck);
    }
    gain(n, x, y) { n *= this.ticket; this.stars += n; this.emit('gain', n, x, y); }
    pickStar(it) {
      const n = it.v * this.points;
      this.stars += n;
      this.streak = Math.min(24, this.streak + 1); this.streakT = 0.9;
      this.emit('star', n, it.x, it.y, it.gold);
      if (it.con) this.light(it.con, it.ci);
    }
    /* Acende uma estrela da constelação; a última paga o bônus. */
    light(con, i) {
      const p = con.pts[i]; if (p.lit) return;
      p.lit = true; p.t = 0; con.got++;
      this.emit('link', con, p);
      // metade do desenho devolve uma buzina, para dar tempo de buscar o resto
      if (con.got === Math.ceil(con.pts.length / 2) && this.charges < this.maxCharges && this.wear < 0.7) { this.charges++; this.emit('refill', 1, p.x, p.y, 'horn'); }
      if (con.got < con.pts.length) return;
      con.done = true; con.t = 0; this.drawn++; this.stars += con.bonus * this.ticket; this.loot.gems += 2;
      this.world.shower(this.body.x, this.body.y, 6);
      this.emit('constel', con, con.bonus * this.ticket);
    }
    refill(it) {
      // com as rodinhas muito quentes as recargas já não enchem (viram estrela): corrida longa termina sozinha
      const room = this.maxCharges - this.charges, n = this.wear < 0.7 ? Math.min(room, it.v) : 0;
      this.charges += n;
      if (n) this.emit('refill', n, it.x, it.y, it.k);
      else this.gain(3, it.x, it.y);                      // tanque cheio: vira estrela
    }

    /* Balão-presente: buzinas (se couber), um chamado do drone (se couber) ou estrelas. */
    takeCard(it) {
      const u = CCR.UPGRADES[it.tint % CCR.UPGRADES.length], c = this.loot.cards;
      c[u.id] = (c[u.id] || 0) + 1; this.emit('card', it.x, it.y, u.name);
    }
    /* Ingresso Dourado: dobra o que já foi pego e o que ainda vem. */
    takeTicket(it) {
      const n = this.stars * (CCR.TICKET.mult - 1); this.ticket = CCR.TICKET.mult; this.stars += n;
      this.emit('ticket', it.x, it.y, n);
    }
    openGift(it) {
      const G = CCR.GIFTS.balloon, roll = this.world.giftRnd(), room = this.maxCharges - this.charges;
      let kind = 'stars', n = G.stars;
      if (roll < 0.45 && room > 0 && this.wear < 0.7) { kind = 'horns'; n = Math.min(room, G.horns); this.charges += n; }
      else if (roll < 0.6 && this.calls < CCR.DRONE_CALL.max) { kind = 'call'; n = 1; this.calls++; }
      else { n *= this.ticket; this.stars += n; }
      this.emit('gift', kind, n, it);
    }

    /* ---------- pinball espacial ---------- */
    hitPlanets(h) {
      const b = this.body, P = this.world.planets;
      for (let i = 0; i < P.length; i++) {
        const p = P[i];
        if (p.born < 0.3) continue;
        const dx = p.x - b.x, dy = p.y - b.y, near = p.r + 260;
        if (dx > near || dx < -near || dy > near || dy < -near) continue;
        const d = Math.hypot(dx, dy);
        if (d < near && b.vx * dx + b.vy * dy > 0) {       // atração leve só na chegada
          const pull = 620 * (1 - (d - p.r) / 260) * h / (d || 1);
          b.vx += dx * pull; b.vy += dy * pull;
        }
        // o empurrão enfraquece ao repetir o mesmo planeta e ao longo do combo: a queda de
        // volta à Terra sempre chega
        const tired = Math.max(0.5, Math.pow(0.84, p.hits)) * Math.max(C.TIRED_MIN, 1 - C.TIRED * this.combo);
        const kick = CCR.PLANETS[p.type].kick * (1 + 0.03 * this.levels.bounce) * tired;
        const hit = b.bounceOff(p.x, p.y, p.r, kick, 0.82 + 0.025 * this.levels.bounce);
        if (!hit) continue;
        /* direção com sorte, como num pinball: quicar embaixo do planeta também pode jogar para cima, e todo quique abre ou fecha um pouco */
        const rr = this.world.giftRnd, sp0 = b.speed;
        if (b.vy > -120 && rr() < C.PLANET_UP * tired) { const a = -Math.PI / 2 + (rr() - 0.5) * 1.7; b.vx = Math.cos(a) * sp0 * 0.95; b.vy = Math.sin(a) * sp0 * 0.95; }
        else { const a = (rr() - 0.5) * C.PLANET_JITTER, ca = Math.cos(a), sa = Math.sin(a), ux = b.vx, uy = b.vy; b.vx = ux * ca - uy * sa; b.vy = uy * ca + ux * sa; }
        if (Math.abs(b.vx) < 190) b.vx += (b.vx < -40 ? -1 : 1) * 150;   // evita quicar parado no mesmo topo
        const top = 1450, v = b.speed;
        if (v > top) { b.vx *= top / v; b.vy *= top / v; }
        const nx = (b.x - p.x) / (p.r + FOOT), ny = (b.y - p.y) / (p.r + FOOT);
        p.hits++; p.squash = -0.2; p.sv = 0; p.nx = nx; p.ny = ny; p.mood = 0.9; p.glow = 1;
        this.combo++; this.visit++; this.comboBest = Math.max(this.comboBest, this.combo);
        const m = CCR.comboMult(this.combo), up = m > this.mult;
        this.mult = m;
        this.world.burst(p.x + nx * (p.r + 24), p.y + ny * (p.r + 24), nx, ny, 2);
        this.emit('planet', p, nx, ny);
        if (up) { if (m > 2) this.world.shower(b.x, b.y, 3 + m); this.emit('mult', m); }
      }
    }
    enterSpace() {
      this.setPhase('SPACE_PINBALL'); this.spaceT = 0;
      if (!this.world.field) this.world.lightField(this.body.x, this.body.y);
    }
    leaveSpace() {
      this.setPhase('FLYING');
      // o combo vira embalo: quem quicou bastante volta como um cometa, e com buzinas
      const b = this.body, n = Math.min(30, this.visit), horns = Math.min(this.maxCharges - this.charges, 1 + Math.floor(n / 6));
      b.vx = Math.max(b.vx, this.keepV * C.BACK_KEEP, C.BACK_MIN) + n * C.BACK_HIT; b.vy = Math.max(b.vy, 500);
      this.charges += horns; this.visit = 0; this.keepV = 0;
      this.combo = 0; this.mult = 1;
      if (this.drone.mode === 'off') this.drone.wait = Math.max(this.drone.wait, 5);
      this.emit('reentry', horns, n);
    }

    /* ---------- Super Drone ---------- */
    stepDrone(dt) {
      const d = this.drone, b = this.body;
      d.t += dt;
      switch (d.mode) {
        case 'off':
          if (this.phase === 'FLYING' && !this.over && this.wear < 0.8) {     // no fim de uma corrida longa ele não passa mais
            d.wait -= dt;
            if (d.wait <= 0 && b.speed > 120) this.sendDrone();
          }
          break;
        case 'cross': {
          // cruza mais devagar que o piloto, balançando; perto dele, chega um pouco para o lado certo
          const tx = b.x - d.x, ty = b.y - (d.y + HANG), dist = Math.hypot(tx, ty);
          if (d.sure) {                                  // na primeira corrida, ou se o risco apontou para ele
            const u = Math.min(1, d.t / d.lag);
            d.vx = damp(d.vx, b.vx + tx * 2.6, 4 * u, dt); d.vy = damp(d.vy, b.vy + ty * 2.6, 4 * u, dt);
          } else {
            const pull = dist < 430 ? 1 - dist / 430 : 0;
            const chase = clamp((b.y - 90 - HANG - d.y) * 1.1, -360, 360);         // mantém-se um pouco acima do piloto
            d.vx = damp(d.vx, d.base + pull * (b.vx + tx * 2 - d.base), 3, dt);
            d.vy = damp(d.vy, chase + Math.sin(d.t * 2.1) * 46 + pull * (b.vy + ty * 2), 3, dt);
          }
          d.x += d.vx * dt; d.y = Math.min(d.y + d.vy * dt, this.terrain.base(d.x) - HANG - 60);
          d.tilt = damp(d.tilt, clamp(d.vx / 2600, -0.3, 0.3), 4, dt); d.power = damp(d.power, 0.5, 3, dt);
          if (dist < GRAB && !this.held) this.grab();
          else if (!d.sure && (d.t > 11 || d.x < b.x - 1500)) this.droneGone();
          else if (d.sure && d.t > 9) this.droneGone();
          break;
        }
        case 'call': {
          const tx = b.x - d.x, ty = b.y - (d.y + HANG), dist = Math.hypot(tx, ty), k = 2.2 + d.t * 3.4;
          d.vx = damp(d.vx, b.vx + tx * k, 7, dt); d.vy = damp(d.vy, b.vy + ty * k, 7, dt);
          d.x += d.vx * dt; d.y += d.vy * dt;
          d.tilt = damp(d.tilt, clamp(d.vx / 2600, -0.45, 0.45), 4, dt); d.power = damp(d.power, 0.9, 3, dt);
          if (!this.held && (dist < GRAB || d.t > 3)) this.grab();
          break;
        }
        case 'boom':
          if (d.t > 1.6) this.droneGone();
          break;
      }
    }
    sendDrone() {
      const d = this.drone, b = this.body, r = this.world.airRnd;
      const ahead = clamp(b.vx, 200, 1400) * 1.1 + 760;
      const x = b.x + ahead, floor = this.terrain.base(x) - HANG - 200;
      Object.assign(d, { mode: 'cross', t: 0, x, y: Math.min(floor, b.y - HANG + r.range(-260, 60)), vx: 0, vy: 0, tilt: 0, power: 0.4 });
      d.base = b.vx * 0.42; d.vx = d.base;
      this.emit('drone-spawn');
    }
    droneGone() { this.drone.mode = 'off'; this.drone.sure = false; this.drone.wait = this.droneWait(1); this.emit('drone-gone'); }

    grab() {
      const d = this.drone, b = this.body;
      d.mode = 'lift'; d.t = 0; d.vx = b.vx * 0.3; d.vy = Math.min(0, b.vy * 0.2); d.steer = 0; d.sure = false;
      d.y = b.y - HANG; d.x = b.x; d.x0 = b.x; d.top = CCR.droneTop(this.levels.drone);
      d.starY = b.y - 700; d.starI = 0; d.clouds = 0;
      if (d.rescue) d.top = -b.y + 4200;                          // o socorro sobe só o bastante para voltar ao jogo
      this.keepV = Math.max(0, b.vx); this.visit = 0;      // o embalo volta na reentrada
      this.lifts++; this.stopT = 0; this.spun = 0;
      this.setPhase('DRONE_ASCENT');
      this.emit('grab');
    }
    /* Subida: meio segundo de suspense e depois disparo vertical até o topo. */
    liftSub(h) {
      const d = this.drone, b = this.body;                // d.t anda em stepDrone
      const vtop = 3700 + 260 * this.levels.drone;
      if (d.t < 0.6) { d.vy = damp(d.vy, 60, 7, h); d.power = damp(d.power, 0.75, 4, h); }
      else { d.vy = Math.max(-vtop, d.vy - (3000 + 300 * this.levels.drone) * h); d.power = damp(d.power, 1, 4, h); }
      d.vx = damp(d.vx, d.steer * 620 + (d.x0 - d.x) * 0.5, 5, h);
      d.x = Math.max(C.WALL_X + 120, d.x + d.vx * h); d.y += d.vy * h;
      d.tilt = damp(d.tilt, clamp(d.vx / 1500, -0.4, 0.4), 6, h);
      const sway = Math.sin(this.t * 5.2) * 0.07 - d.vx * 0.00042;
      b.x = d.x + Math.sin(-sway) * HANG; b.y = d.y + Math.cos(sway) * HANG;
      const low = b.y - (this.terrain.height(b.x) - FOOT - 4);
      if (low > 0) { d.y -= low; b.y -= low; d.vy = Math.min(d.vy, 0); }
      b.vx = d.vx; b.vy = d.vy; b.a = damp(wrap(b.a), sway * 1.4, 9, h); b.w = 0;
      b.touchT = 1; b.wheelT = 1;
      this.gf = gravityAt(-b.y);
      while (d.starY > b.y - 2600 && -d.starY < d.top - 1500) { this.world.liftStar(d.x0, d.starY, d.starI++); d.starY -= 320; }
      if (-d.y >= d.top) this.release();
    }
    release() {
      const d = this.drone, b = this.body;
      d.mode = 'boom'; d.t = 0; d.vx = 0; d.vy = 0;
      b.vx = 240 + d.steer * 160; b.vy = -520; b.w = 5;
      this.emit('boom', d.x, d.y);
      if (d.rescue) {
        d.rescue = false; b.vx = 900; b.vy = -600;
        this.charges = Math.min(this.maxCharges, this.charges + 3); this.setPhase('FLYING');
        return;
      }
      this.world.field = false;
      this.enterSpace();
    }

    /* ---------- acompanhamento e fim da corrida ---------- */
    track(dt) {
      const b = this.body;
      if (!(b.x === b.x && b.y === b.y && b.vx === b.vx && b.vy === b.vy)) {      // número inválido: recomeça do chão
        b.place(this.maxX, this.terrain.height(this.maxX) - FOOT);
      }
      this.maxX = Math.max(this.maxX, b.x);
      if (this.phase !== 'LAUNCH') this.maxAlt = Math.max(this.maxAlt, this.altitude);   // o topo do morro não conta
      if (this.over) return;
      if (this.sos > 0) { this.sos -= dt; if (this.sos <= 0) this.finish(); return; }
      // só espera o socorro enquanto o drone está mesmo vindo ou subindo (a Galáxia pode mandá-lo embora)
      if (this.drone.rescue) { if (this.drone.mode === 'call' || this.drone.mode === 'lift') { this.stopT = 0; return; } this.drone.rescue = false; }
      if (b.touchT > 0.05) this.airT += dt; else this.airT = 0;
      if (this.phase === 'FLYING') {
        const still = b.touchT < 0.12 && b.speed < C.STOP_V * (1 + this.wear * 0.9) && !this.gassing;      // rodinha gasta: engatinhar também conta como parado
        this.stopT = still ? this.stopT + dt : Math.max(0, this.stopT - dt * 2);
        const limit = this.charges > 0 || this.callsLeft > 0 ? C.STOP_T_CHARGED : C.STOP_T;
        if (this.t > C.MAX_TIME) this.finish();
        else if (this.stopT > limit) {
          if (!this.sosUsed && this.t > 8 && this.t < C.MAX_TIME - 90) { this.sosUsed = true; this.sos = 3; this.emit('sos'); }
          else this.finish();
        }
      } else if (this.t > C.MAX_TIME) this.finish();
    }
    finish() {
      if (this.over) return;
      this.over = true;
      if (this.drone.mode === 'cross') this.drone.sure = false;
      this.emit('end', this.summary());
    }
    summary() {
      return {
        distance: this.distance, altitude: Math.floor(this.maxAlt), combo: this.comboBest,
        stars: this.stars, flips: this.flips, time: this.t, golds: this.golds
      };
    }
  }
  Run.HANG = HANG;

  CCR.Run = Run;
})(typeof globalThis !== 'undefined' ? globalThis : window);
