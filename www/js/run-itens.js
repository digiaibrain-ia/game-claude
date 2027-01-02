/* run-itens.js — tudo o que o palhaço toca pelo caminho: obstáculos, estrelas, constelações, recargas,
   cartas, ingresso e balão-presente. Parte da classe Run (veja Run.part em run.js); só regras. */
(function (root) {
  'use strict';
  const CCR = root.CCR;
  const { FOOT } = CCR.physics;
  const C = CCR.CFG, circus = CCR.circus;

  CCR.Run.part(class {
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
        if (it.k === 'ramp' || this.held || this.spent) continue;            // esgotado: os brinquedos não lançam mais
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
      if (this.over) return;                                    // depois do resumo, nada mais conta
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
  });
})(typeof globalThis !== 'undefined' ? globalThis : window);
