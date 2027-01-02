/* run-drone.js — o Super Drone dentro da corrida: quando passa, como persegue, a carona até o
   espaço, o chamado e o socorro. Parte da classe Run (veja Run.part em run.js); só regras. */
(function (root) {
  'use strict';
  const CCR = root.CCR;
  const { clamp, damp, wrap } = CCR.math;
  const { gravityAt, FOOT } = CCR.physics;
  const C = CCR.CFG;

  const HANG = 158;            // distância do centro do drone até o piloto pendurado
  const GRAB = 96;             // raio para se agarrar ao trapézio
  const LURE = 1700;           // até onde o drone percebe um risco na direção dele

  CCR.Run.part(class {
    get callsLeft() { return this.calls + this.free; }
    droneWait(k) {
      const base = CCR.droneEvery(this.levels.drone) * k * (1 + this.lifts * C.LIFT_GROW);
      return base * (this.pro ? CCR.DRONE_PRO.wait : 1) * (0.75 + this.world.airRnd() * 0.5);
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
      if (CCR.weather.captured(this)) return false;
      if (this.sos > 0) return this.rescue();
      const d = this.drone;
      if (this.callsLeft <= 0 || this.over || this.spent || (this.tw && this.tw.s === 'chase') || this.phase !== 'FLYING' || this.held || d.mode === 'lift' || d.mode === 'call') return false;
      if (this.free > 0) this.free--; else this.calls--;
      Object.assign(d, { mode: 'call', t: 0, x: this.body.x - 1500, y: this.body.y - 900, vx: 0, vy: 0, tilt: 0.3, power: 0.4, sure: true });
      this.emit('drone-call');
      return true;
    }
    /* Durante a subida, arrastar para os lados move o drone (v entre -1 e 1). */
    steer(v) { this.drone.steer = clamp(v, -1, 1); }

    stepDrone(dt) {
      const d = this.drone, b = this.body;
      d.t += dt;
      switch (d.mode) {
        case 'off':
          if (this.phase === 'FLYING' && !this.over && this.wear < 0.8 && !CCR.wind.holds(this) && CCR.phases.on(this, 'space')) {     // nem no começo (vento) nem no fim de uma corrida longa
            d.wait -= dt;
            if (d.wait <= 0 && b.speed > 120 && CCR.phases.clear(this)) this.sendDrone();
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
      this.bigT = this.t; this.emit('drone-spawn');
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
  });
  CCR.Run.HANG = HANG;
})(typeof globalThis !== 'undefined' ? globalThis : window);
