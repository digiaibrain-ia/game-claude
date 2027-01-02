/* run.js — as regras de uma corrida, do topo da ladeira até parar.
   Junta física, mundo, cargas e combos; o Super Drone está em run-drone.js e os itens da
   pista em run-itens.js. Não desenha nem toca som: avisa o que
   aconteceu por this.emit(evento, a, b, c), e o main.js reage com partículas, sons,
   textos e câmera. Por isso a mesma regra roda no jogo e nos robôs de teste. */
(function (root) {
  'use strict';
  const CCR = root.CCR;
  const { clamp, lerp, damp, wrap, ease, TAU } = CCR.math;
  const { Body, Terrain, gravityAt, airAt, FOOT } = CCR.physics;
  const C = CCR.CFG, circus = CCR.circus;

  /* Quem cuida do piloto preso, além dos brinquedos do circo e do caos. */
  const OWN = { hole: 'space', gully: 'gully', twister: 'twister', police: 'police' };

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
      this.themes = CCR.themes(lv);
      this.applyVehicle(opts.vehicle);
      this.maxCharges = up('horns');
      this.charges = this.maxCharges;
      this.calls = opts.calls || 0;
      this.pro = !!opts.dronePro; this.free = this.pro ? CCR.DRONE_PRO.free : 0;      // o chamado grátis não vai para o cofre
      this.first = !!opts.first;
      this.goldWide = 1 + (C.GOLD_WIDE - 1) * clamp(lv.horns / 5, 0, 1);      // faixa dourada: cresce com a Reserva de Buzinas
      this.golds = 0; this.chain = 0;        // acertos na faixa dourada: total e em sequência

      this.world.tune = opts.tune || CCR.tuning;
      this.feat = this.world.feat = opts.phase || null; this.bigT = -99;      // o que já está liberado (phases.js); null: tudo
      this.world.reset(opts.seed >>> 0, this.first);
      this.world.gifts = !!opts.gifts; this.world.swapOk = this.owned.length > 1 && CCR.phases.on(this, 'booth');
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
      this.thrustT = 0; this.tx = this.ty = 0; this.floatT = 0;
      this.loot = { gems: 0, cards: {} }; this.gas = false; this.gasT = 0; this.holdGas = 0; this.hornT = 0; this.springT = 0; this.roofT = 0; this.puffCd = 0; this.roofArmed = true; this.pressT = 0; this.closeT = 0; this.launchCd = 0; this.fuel = C.FUEL; this.wreck = 0; this.wreckT = 0; this.wrecks = 0;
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
      CCR.wind.start(this, opts.seed >>> 0); CCR.heist.start(this, opts.seed >>> 0); CCR.twister.start(this, opts.seed >>> 0); CCR.police.start(this); CCR.weather.start(this, opts.seed >>> 0); this.gapNow = null;
      const has = k => CCR.phases.on(this, k); if (!has('wind')) this.wind = null; if (!has('heist')) this.heist = null; if (!has('twister')) this.tw = null; if (!has('police')) this.police = null; if (!has('weather')) this.sky = null;
      this.wear = 0; this.smoking = false; this.tired = false; this.pushT = 0; this.hornCap = Infinity;   // desgaste das rodinhas em corridas longas
      this.sos = 0; this.sosUsed = !CCR.phases.on(this, 'sos'); this.healed = 0;      // socorro do drone, uma vez por corrida
      CCR.galaxy.reset(this, opts.seed); if (!has('galaxy')) this.goldDone = true;
      this.drone = { mode: 'off', x: 0, y: 0, vx: 0, vy: 0, t: 0, wait: this.first ? 1.1 : this.droneWait(0.4), steer: 0, tilt: 0, power: 0, sure: this.first, lag: 1.6 };
      this.emit('start');
    }

    get distance() { return Math.max(0, Math.floor(this.maxX / C.PX_M)); }
    get altitude() { return Math.max(0, -this.body.y - FOOT) / C.PX_M; }
    /* Por quanto cada estrela vale agora: combo do espaço e aro de fogo se multiplicam. */
    get points() { return this.bonus * this.ticket; }
    get bonus() { return (this.galaxy ? CCR.galaxy.G.mult : this.phase === 'SPACE_PINBALL' ? this.mult : 1) * (this.fireT > 0 ? CCR.CIRCUS.ring.mult : 1); }
    /* De quanto em quanto tempo volta uma buzina agora (0: não está recarregando). Com as rodinhas muito quentes
       não volta: a corrida precisa acabar. */
    get hornEvery() {
      if (this.charges > 0 || this.over || this.galaxy || this.wear >= 0.7) return 0;
      const chase = !!this.police && this.police.s === 'chase';
      if (this.phase === 'SPACE_PINBALL') return chase && this.police.k === 'ship' ? CCR.CFG.POLICE.ship.horn : C.SPACE_HORN;
      return chase && (this.phase === 'FLYING' || this.phase === 'DRONE_ASCENT') ? C.CHASE_HORN : 0;
    }
    get hornFill() { const e = this.hornEvery; return e ? Math.min(1, this.hornT / e) : 0; }
    /* Passou de todo o fôlego: só falta parar. */
    get spent() { return this.tired && this.t > CCR.CFG.TIRED_HI; }
    get grounded() { return this.body.touchT < 0.07; }
    /* Acelerando com o dedo parado no chão (sem gastar buzina). */
    /* Pouco acima da pista (colinas grandes soltam o palhaço o tempo todo): o gás ainda vale. */
    get lowFly() { return !this.grounded && this.terrain.top(this.body.x) - this.body.y - FOOT < C.GAS_AIR; }
    /* Força do gás, de 0 a 1. Com fôlego ela é quase cheia, mesmo de rodinhas quentes; sem fôlego sobra um resto
       (GAS_MIN) que some com o calor, para a corrida longa ainda terminar. */
    get gasK() { const min = C.GAS_MIN * (1 - this.wear), f = clamp(this.fuel / (C.FUEL * C.GAS_LOW), 0, 1); return (min + (1 - min) * f) * (1 - C.GAS_WEAR * this.wear); }
    /* Dedo no Gás longe do chão: está descendo para a pista. */
    get diving() { return this.gas && !CCR.weather.captured(this) && this.holdGas >= C.DIVE_T && !this.over && !this.held && !this.sos && this.phase === 'FLYING' && !this.galaxy && !this.grounded && !this.lowFly; }
    get gassing() { return this.gas && !this.over && !this.held && this.phase === 'FLYING' && !this.galaxy && (this.grounded || this.lowFly); }

    setPhase(p) { if (this.phase !== p) { const old = this.phase; this.phase = p; this.emit('phase', p, old); } }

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
      const X = CCR.CLOSE, close = this.wear >= X.wear && this.gasT >= X.hold && this.closeT <= 0;
      const k = clamp(this.gasT / L.full, 0.45, 1) * (1 - 0.5 * this.wear);
      b.vy -= (L.up + b.speed * L.upV) * k; b.vx += L.fwd * k; b.w -= 2.2 * this.veh.spin;
      this.launchCd = L.cd; this.gasT = 0; this.started = true;
      this.emit('gas-launch', k);
      if (close) { this.closeT = X.cd; b.vx += X.fwd; this.gain(X.stars, b.x, b.y - 70); this.emit('close-call', b.x, b.y, X.stars); }
      return true;
    }
    /* Canhão de Palhaço no Teto: depois de acelerar bastante no mesmo aperto, o canhão dá mais uns metros.
       Um tiro por aperto; soltar o Gás rearma. */
    roofCannon(dt) {
      const R = CCR.ROOF, b = this.body;
      if (!this.gas) { this.pressT = 0; this.roofArmed = true; return; }
      if (!this.gassing) return;
      this.pressT += dt;
      if (!this.roofArmed || this.pressT < R.after) return;
      this.roofArmed = false; this.roofT = CCR.ROOF.show; b.vx += R.fwd; b.vy -= R.up; b.touchT = b.wheelT = 0.05;
      this.emit('roof-cannon', b.x, b.y);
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
      if (CCR.weather.captured(this)) return CCR.weather.trick(this, dx, dy);      // preso na corrente: vira manobra, sem gastar buzina
      const k = power > 0 ? clamp(power, C.SWIPE_MIN, C.SWIPE_MAX) : 1;     // sem força informada (teclado, robô): normal
      if (this.sos > 0) return this.rescue();                       // riscar também pede socorro
      if (this.over || (this.phase !== 'FLYING' && this.phase !== 'SPACE_PINBALL')) return false;
      if (this.held && this.held.k === 'cannon') return circus.fire(this);      // riscar também dispara o canhão
      if (this.held) { if (this.held.k !== 'trapeze' || this.held.t < 0.15 || this.charges <= 0) return false; circus.letGo(this); }   // riscar no trapézio solta antes da hora
      if (this.boostCd > 0) return false;
      const len = Math.hypot(dx, dy);
      if (!(len > 0)) return false;
      dx /= len; dy /= len;
      if (this.charges <= 0 && !this.galaxy) {                       // sem buzina: só um sopro, para o dedo ter resposta
        this.boostCd = 0.25; const b = this.body;
        if (this.puffCd <= 0 && this.wear < 0.7 && !this.held && b.touchT > 0.1) { b.vx += dx * C.PUFF; b.vy += dy * C.PUFF; this.puffCd = C.PUFF_CD; }
        this.emit('empty', dx, dy); return false;
      }
      if (!this.galaxy) this.charges--;                             // na Galáxia a buzina não gasta
      if (this.spent && !this.galaxy && this.t < C.TIRED_END) this.pushT = C.TIRED_PUSH;                    // sem fôlego, o risco ainda vale por um instante
      this.boosts++; this.ballT = 0; this.lastK = k;
      this.boostCd = C.BOOST_CD;
      const b = this.body, along = b.vx * dx + b.vy * dy;
      const kick = C.BOOST * this.veh.boost * k * (gold ? C.AIM.kick : 1), dv = kick + (along < 0 ? -along * 0.8 : 0);
      b.vx += dx * dv; b.vy += dy * dv;
      const more = kick * Math.max(0, k - 1) * C.THRUST / C.THRUST_T;       // só o risco longo ganha o resto, aos poucos
      this.thrustT = more > 0 ? C.THRUST_T : 0; this.tx = dx * more; this.ty = dy * more;
      CCR.wind.boosted(this, k, gold, dy);
      this.floatT = gold ? C.AIM.time * k : 0;                     // dourado: menos força, plana e vai mais longe
      b.w += (dx * 0.55 + (dy > 0 ? 0.35 : -0.35)) * 5.2 * this.veh.spin;
      this.stopT = 0;
      this.emit('boost', dx, dy, k);
      if (gold) { this.golds++; this.emit('swipe-gold'); }
      this.lure(dx, dy);
      return true;
    }

    /* ================= passo da simulação ================= */
    step(dt) {
      if (!(dt > 0)) return;
      this.t += dt;
      this.pushCd -= dt; this.boostCd -= dt; this.streakT -= dt; this.wreckT -= dt; this.crestCd -= dt; this.breakCd -= dt; this.ballT = Math.max(0, this.ballT - dt);
      if (this.gassing) { this.fuel = Math.max(0, this.fuel - dt); this.gasT += dt; } else if (!this.gas) { this.gasT = Math.max(0, this.gasT - dt * 4); if (this.fuel < C.FUEL) this.fuel = Math.min(C.FUEL, this.fuel + C.FUEL_REGEN * dt); }      // solto o dedo, o fôlego volta aos poucos
      this.puffCd -= dt; this.launchCd -= dt; this.closeT -= dt; this.springT -= dt; this.roofT -= dt;
      if (this.themes.cannon) this.roofCannon(dt);
      this.holdGas = this.gas ? this.holdGas + dt : 0;
      // sem buzina nenhuma, no espaço ou com a polícia atrás, volta uma de tempos em tempos
      const every = this.hornEvery;
      if (every) { this.hornT += dt; if (this.hornT >= every) { this.hornT = 0; this.charges = 1; this.emit('refill', 1, this.body.x, this.body.y, 'horn'); } }
      else this.hornT = 0;
      if (this.streakT <= 0) this.streak = 0;
      if (this.fireT > 0) { this.fireT -= dt; if (this.fireT <= 0) this.emit('ring-end'); }
      this.wear = ease(C.WEAR_LO, C.WEAR_HI, this.t - this.healed);
      if (this.wear > 0.3 && !this.smoking) { this.smoking = true; this.emit('wear'); }
      if (this.holding) { this.holdT += dt; const q = this.holdT / C.METER_T % 1; this.meter = q < 0.5 ? q * 2 : 2 - q * 2; }
      const n = Math.max(1, Math.ceil(dt / C.SUB - 1e-6)), h = dt / n;
      for (let i = 0; i < n; i++) this.sub(h);
      this.stepDrone(dt);
      CCR.galaxy.step(this, dt);
      CCR.heist.step(this, dt);
      CCR.twister.step(this, dt);
      CCR.police.step(this, dt);
      CCR.weather.step(this, dt);
      CCR.phases.step(this); this.world.update(dt, this);
      this.track(dt);
    }

    sub(h) {
      const b = this.body, T = this.terrain, d = this.drone;
      if (this.thrustT > 0) {                                      // o resto do impulso, aos poucos
        this.thrustT -= h;
        if (!this.held && d.mode !== 'lift') { b.vx += this.tx * h; b.vy += this.ty * h; }
      }
      if (d.mode === 'lift') { this.liftSub(h); this.touchItems(h); return; }
      if (this.held) { CCR.wind.held(this); this.gf = gravityAt(-b.y); (CCR.chaos.HOLDS[this.held.k] ? CCR.chaos : CCR[OWN[this.held.k]] || circus).hold(this, h); this.touchItems(h); return; }
      if (this.galaxy) { CCR.galaxy.fly(this, h); this.touchItems(h); return; }

      const alt = -b.y, launch = this.phase === 'LAUNCH';
      const spaceF = ease(C.G_FADE_LO, C.G_FADE_HI, alt);
      this.gf = gravityAt(alt);
      if (this.phase === 'SPACE_PINBALL') { this.spaceT += h; this.gf = lerp(this.gf, C.PULL, ease(C.PULL_LO, C.PULL_HI, this.spaceT)); }
      let g = C.G * this.gf;

      // resistência do ar: cresce com o quadrado da velocidade e some com a altitude
      const float = this.floatT > 0; if (float) { this.floatT -= h; g *= C.AIM.g; }
      const sp = b.speed, k = this.drag * airAt(alt) * sp * h * (float ? C.AIM.drag : 1);
      b.vx -= b.vx * k; b.vy -= b.vy * k;
      if (this.veh.rise && b.vy < 0 && b.touchT > 0.05 && !launch) g *= 1 - this.veh.rise;
      if (this.veh.glide && b.vy > 0 && b.touchT > 0.05) g *= 1 - this.veh.glide * airAt(alt) * Math.min(1, Math.abs(b.vx) / 620);

      const parked = !this.started && launch;
      CCR.wind.step(this, h);
      if (!parked) b.vy += g * h;
      if (!parked && this.gassing && !this.grounded) {                      // gás no ar baixo: empurra para a frente e puxa para a pista
        if (b.vx < C.GAS_V) b.vx += C.GAS * C.GAS_AIR_K * this.gasK * h;
        if (b.vy > -400 && !T.gapAt(b.x)) b.vy += C.GAS_PRESS * h;
      }
      if (!parked && this.diving && b.vy < C.DIVE_V) b.vy = Math.min(C.DIVE_V, b.vy + C.DIVE * h);
      const fall = lerp(C.FALL_MAX, C.FALL_MAX_SPACE, spaceF);
      if (b.vy > fall) b.vy = damp(b.vy, fall, 5, h);
      const now = b.speed;
      if (now > C.SPEED_MAX) { b.vx *= C.SPEED_MAX / now; b.vy *= C.SPEED_MAX / now; }

      // último fôlego: passou do tempo de uma corrida, o embalo vai sumindo até parar (só no jogo, com as etapas)
      if (this.feat && !this.over && (this.phase === 'FLYING' || this.phase === 'SPACE_PINBALL') && this.t > C.TIRED_LO) {
        if (!this.tired) { this.tired = true; this.emit('tired', b.x, b.y); }
        if (!(this.pushT > 0)) b.vx = damp(b.vx, 0, C.TIRED_K * ease(C.TIRED_LO, C.TIRED_HI, this.t), h);
        if (this.phase === 'SPACE_PINBALL' && !(this.pushT > 0)) { b.vy += C.TIRED_FALL * ease(C.TIRED_LO, C.TIRED_HI, this.t) * h; if (b.vy < -400) b.vy = damp(b.vy, -400, 3, h); }      // no espaço, os planetas deixam de segurar
        if (this.spent) this.hornCap = this.charges = Math.min(this.charges, this.hornCap);      // daqui em diante só se gasta: a corrida termina
        if (this.spent && !(this.pushT > 0)) { if (b.vy < -250) b.vy = damp(b.vy, -250, 6, h); b.vx = damp(b.vx, 0, 0.8, h); }      // sem fôlego nenhum, nada mais joga para cima
      }
      const air = b.touchT > 0.045;
      if (air) this.airTurn(h, alt); else this.groundRun(h, g, launch);

      const px = b.x, y0 = b.y, wasAir = b.touchT, vBefore = b.vx > 0 ? b.speed : 0;
      b.move(h);
      if (this.world.field && !this.spent) this.hitPlanets(h);
      const spinBefore = b.w;
      const ramp = this.rampUnder(b.x), rest = this.rest * (1 - 0.6 * this.wear) * (this.spent ? 0.3 : 1), rolling = launch || (ramp && wasAir < 0.25);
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
      CCR.gully.step(this, h);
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
        const T3 = CCR.TILT; if (!this.over && v > 0 && v < T3.top) v += g * Math.sin(CCR.tilt(b.x, b.y)) * T3.pull * (1 - this.wear) * h;        // o morro empurra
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
      if (wheels && hit > 160 && this.phase === 'FLYING' && b.vx > 60 && !this.spent) { b.vx += this.spring * (1 - this.wear) * Math.min(hit, 1100); this.spring *= C.TIRE; }
      if (hit > 120) { this.hits++; if (this.themes.springs && hit > 260) this.springShow(hit); this.emit('land', hit, wheels, b.hitX); if (hit > CCR.CHAOS.hard) this.fallApart(hit); }
    }

    /* A mola gigante aparece e faz barulho no toque forte. */
    springShow(force) { this.springT = 0.45; this.emit('spring', force); }

    /* Pancada forte: o veículo se desmonta (só na tela) e o piloto quica como uma bola. */
    fallApart(hit) {
      const b = this.body, H = CCR.CHAOS;
      if (this.phase !== 'FLYING' || this.over || this.veh.pogo || this.breakCd > 0 || this.gas || this.spent) return;      // quem desceu no Gás quis pousar: não cai
      this.breakCd = H.gap; this.ballT = this.wear < 0.9 ? H.ball.time : 0;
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
      if (this.themes.springs) this.rest = Math.max(this.rest, Math.min(CCR.SPRINGS.max, this.rest * CCR.SPRINGS.bounce));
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
      const up = base * (charged ? P.charge : 1) * (1 - this.wear * 0.5) * (this.themes.springs ? CCR.SPRINGS.bounce : 1);
      if (this.themes.springs) this.springShow(up);
      b.vy = -up; b.vx = b.vx * P.keep + (charged ? P.push : 0); b.touchT = b.wheelT = 0.2; this.pogoT = 0;
      this.emit('boing', b.x, b.y + FOOT, up);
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

    /* ---------- acompanhamento e fim da corrida ---------- */
    track(dt) {
      const b = this.body;
      if (!(b.x === b.x && b.y === b.y && b.vx === b.vx && b.vy === b.vy)) {      // número inválido: recomeça do chão
        b.place(this.maxX, this.terrain.height(this.maxX) - FOOT);
      }
      if (!this.over) this.maxX = Math.max(this.maxX, b.x);          // o que ele escorrega depois do fim não conta
      if (this.phase !== 'LAUNCH') this.maxAlt = Math.max(this.maxAlt, this.altitude);   // o topo do morro não conta
      if (this.over) return;
      if (this.sos > 0) { this.sos -= dt; if (this.sos <= 0) this.finish(); return; }
      // só espera o socorro enquanto o drone está mesmo vindo ou subindo (a Galáxia pode mandá-lo embora)
      if (this.drone.rescue) { if (this.drone.mode === 'call' || this.drone.mode === 'lift') { this.stopT = 0; return; } this.drone.rescue = false; }
      if (this.drone.mode === 'call' || this.drone.mode === 'lift') this.stopT = 0;      // com o drone a caminho, a corrida não acaba
      if (this.pushT > 0) { this.pushT -= dt; this.stopT = 0; }
      if (this.tw && this.tw.s === 'chase') this.stopT = 0;                 // com o furacão atrás, a corrida não acaba antes
      if (b.touchT > 0.05) this.airT += dt; else this.airT = 0;
      if (this.phase === 'FLYING') {
        const still = b.touchT < 0.12 && (b.speed < C.STOP_V * (1 + this.wear * 0.9) || (this.tired && this.t > C.TIRED_HI && b.speed < C.TIRED_STOP)) && !this.gassing;      // cansado, balançar num vale também é parar      // rodinha gasta: engatinhar também conta como parado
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
  /* As regras de um assunto só moram em arquivo próprio (run-drone.js, run-itens.js) e entram aqui: mesmos nomes, mesmo `this`. */
  Run.part = P => { for (const n of Object.getOwnPropertyNames(P.prototype)) if (n !== 'constructor') Object.defineProperty(Run.prototype, n, Object.getOwnPropertyDescriptor(P.prototype, n)); };

  CCR.Run = Run;
})(typeof globalThis !== 'undefined' ? globalThis : window);
