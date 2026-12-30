/* autoplay.js — o robô que joga sozinho no modo DEV.
   Usa as mesmas entradas de quem joga (segurar, soltar, pular, riscar, pilotar): não mexe na
   física nem enxerga nada além do que está à frente, dentro da distância de uma tela.

   No ar, a cada instante ele imagina o voo de 1,8 s para cada risco possível, soma o que
   cada caminho alcança (brinquedos, buzinas, constelações, planetas, drone) e só gasta uma
   carga quando o ganho paga o custo. */
(function (root) {
  'use strict';
  const CCR = root.CCR;
  const { rng, clamp } = CCR.math;
  const C = CCR.CFG;
  /* Quanto vale alcançar cada coisa e a que distância conta como alcançada (px). */
  const WORTH = {
    cannon: [15, 84], trapeze: [15, 90], ring: [13, 58], tent: [12, 70], tramp: [7, 60], barrel: [9, 60], hydrant: [4, 46], keg: [9, 74], popcorn: [8, 56], lona: [7, 56], swirl: [10, 46], ticket: [40, 84], cart: [10, 56], fan: [8, 80],
    gem: [8, 90], sat: [9, 80], junk: [4, 60], meteor: [3, 70], comet: [10, 86], hole: [7, 90], party: [11, 84],
    horn: [6, 66], spray: [10, 66], gift: [11, 80], star: [0.45, 100]
  };
  const ANGLES = [-1.4, -1.05, -0.78, -0.52, -0.26, 0, 0.6, 1.2, -1.95];
  /* Pesos da decisão: preço de gastar a última carga, as poucas, as muitas e o tanque cheio;
     valor do drone, de avançar e de subir 100 m, de cair devagar; quando está devagar demais. */
  const P = { last: 16, few: 8, many: 7, full: 3, drone: 30, far: 3, high: 3.85, fall: 5, wait: 0.1, slow: 330 };
  const STEP = 0.06, LOOK = 30;                               // 30 passos de 0,06 s

  class AutoPlayer {
    /* skill de 0 a 1: menos hábil reage mais devagar e erra a mira. */
    constructor(run, seed, skill) { this.run = run; this.skill = skill === undefined ? 1 : skill; this.r = rng((seed || 1) ^ 0xB07); this.think = 0; this.stuck = 0; this.jumped = null; this.near = []; this.plan = null; }

    step(dt) {
      const run = this.run; if (run.over) return;
      if (run.held && run.held.k === 'cannon') { this.cannon(); return; }
      switch (run.phase) {
        case 'LAUNCH': this.hill(); break;
        case 'DRONE_ASCENT': this.lift(); break;
        default: this.fly(dt);
      }
    }

    /* Largada perfeita: enche o medidor e solta no meio do dourado, vez após vez. */
    hill() {
      const run = this.run, b = run.body, z = run.meterZone, aim = z[0] + (z[1] - z[0]) * (0.4 + (1 - this.skill) * (this.r() - 0.5) * 3);
      if (!run.holding) { if (b.touchT < 0.12) run.holdStart(); }
      else if (run.meter >= aim || run.holdT > 0.72) run.holdEnd();
      if (run.veh.smash) return;
      for (const it of run.world.items) {
        if (!it.on || !(it.k === 'cone' || it.k === 'barricade' || it.k === 'mud')) continue;
        const dx = it.x - it.w - b.x; if (dx < 20 || dx > 40 + b.vx * 0.2 || this.jumped === it) continue;
        this.jumped = it; if (this.r() < this.skill) run.hop();
      }
    }
    /* Pendurado no drone: segue a fileira de estrelas. */
    lift() {
      const run = this.run, b = run.body; let best = null;
      for (const it of run.world.items) if (it.on && it.k === 'star' && !it.home && it.y < b.y - 80 && (!best || it.y > best.y)) best = it;
      run.steer(best ? clamp((best.x - b.x) / 160, -1, 1) * this.skill : 0);
    }

    /* Canhão: espera a faixa dourada; o menos hábil erra parte dos tiros. */
    cannon() {
      const run = this.run, H = run.held, z = CCR.circus.goldZone(run); if (H.t < CCR.CIRCUS.cannon.sweep) return;
      if (this.shot !== H) { this.shot = H; this.off = (1 - this.skill) * (this.r() - 0.5) * 1.6; }
      const m = (z[0] + z[1]) / 2 + this.off; if (Math.abs(H.a - m) < 0.05) CCR.circus.fire(run);
    }
    fly(dt) {
      const run = this.run, b = run.body; if (run.held) { this.stuck = 0; return; }
      if (run.sos > 0) { if (run.sos < 2.3) run.rescue(); return; }       // o robô pede socorro depois de um instante
      if (run.galaxy) { this.think -= dt; if (this.think > 0) return; this.think = 0.45; let best = null; for (const it of run.world.items) if (it.on && !it.home && (it.k === 'star' || it.k === 'gem') && it.x > b.x + 120 && (!best || it.x < best.x)) best = it; if (best) run.boost(best.x - b.x, best.y - b.y); return; }
      // prego ou armadilha logo à frente, rolando: buzina para saltar por cima
      if (b.touchT < 0.1 && run.charges > 1 && this.r() < this.skill) for (const it of run.world.items) if (it.on && it.v && (it.k === 'nails' || it.k === 'trap') && it.x - b.x > 60 && it.x - b.x < 90 + b.vx * 0.3) { if (run.boost(0.6, -0.8)) this.think = 0.4; return; }
      // quase parando no chão: não espera, sai do lugar
      this.stuck = b.touchT < 0.12 && b.speed < P.slow ? this.stuck + dt : 0;
      if (this.stuck > P.wait && run.charges > 0) { if (run.boost(1, -0.75)) { this.stuck = 0; this.think = 0.35; } return; }
      this.think -= dt; if (this.think > 0) return;
      this.think = 0.12 + (1 - this.skill) * 0.35;
      if (run.charges <= 0 || this.r() > 0.35 + 0.65 * this.skill) return;
      this.look();
      const idle = this.score(b.vx, b.vy), left = run.charges, price = left === 1 ? P.last : left < 4 ? P.few : left === run.maxCharges ? P.full : P.many;
      let best = idle + price, dir = null;
      for (const a of ANGLES) {
        const ux = Math.cos(a), uy = Math.sin(a), along = b.vx * ux + b.vy * uy, dv = C.BOOST * run.veh.boost + (along < 0 ? -along * 0.8 : 0);
        const s = this.score(b.vx + ux * dv, b.vy + uy * dv); if (s > best) { best = s; dir = a; }
      }
      if (dir === null) return;
      dir += (this.r() - 0.5) * (1 - this.skill) * 0.9;
      if (run.boost(Math.cos(dir), Math.sin(dir))) this.think = 0.4;
    }

    /* O que está ao alcance dos olhos. */
    look() {
      const run = this.run, b = run.body, d = run.drone, room = run.maxCharges - run.charges, out = this.near; out.length = 0;
      for (const it of run.world.items) {
        const w = WORTH[it.k]; if (!w || !it.on || !it.v || it.home) continue;
        const dx = it.x - b.x, dy = it.y - b.y; if (dx < -500 || dx > 2300 || dy < -1700 || dy > 1900) continue;
        let v = it.gold && it.k === 'cannon' ? 60 : w[0], r = w[1], y = it.y;
        if (it.k === 'horn' || it.k === 'spray') v = room > 0 ? v * Math.min(1, room / it.v) + (run.charges < 2 ? 4 : 0) : 1;
        else if (it.k === 'star') { if (it.con) { v = 1.1 + 2.2 * it.con.got / it.con.pts.length; r = 170; } else if (run.phase === 'SPACE_PINBALL') r = 160; }
        else if (!it.air && it.k !== 'gift') y -= 46;                      // peça do chão: mira no meio dela
        out.push({ x: it.x, y, v, r2: r * r });
      }
      if (d.mode === 'cross' && !d.sure && run.wear < 0.8) out.push({ x: d.x + d.vx * 0.5, y: d.y + CCR.Run.HANG, v: P.drone, r2: 190 * 190 });
      if (out.length > 90) { out.sort((p, q) => q.v - p.v); out.length = 90; }
    }

    /* Imagina o voo com esta velocidade e devolve a nota do caminho. */
    score(vx, vy) {
      const run = this.run, b = run.body, T = run.terrain, g = C.G * run.gf * STEP, near = this.near, n = near.length, space = run.phase === 'SPACE_PINBALL';
      let x = b.x, y = b.y, s = 0, top = y; for (let i = 0; i < n; i++) near[i].hit = false;
      for (let k = 1; k <= LOOK; k++) {
        vy += g; x += vx * STEP; y += vy * STEP; if (y < top) top = y;
        const fade = 1 - k / LOOK * 0.35;
        for (let i = 0; i < n; i++) { const q = near[i]; if (q.hit) continue; const dx = q.x - x, dy = q.y - y; if (dx * dx + dy * dy < q.r2) { q.hit = true; s += q.v * fade; } }
        if (space) { for (const p of run.world.planets) if (Math.abs(p.x - x) < p.r + 30 && Math.hypot(p.x - x, p.y - y) < p.r + 30) return s + 5 * fade + Math.max(0, b.y - top) / 400; }
        else if ((k & 1) && y > T.base(x) - 30) { s -= P.fall * fade * (1 - Math.min(1, Math.abs(vx) / 900)); break; }     // cair devagar é o fim da corrida
      }
      return s + clamp((x - b.x) / 1000, -1, 3) * P.far + Math.min(1.6, Math.max(0, b.y - top) / 1000) * P.high;
    }
  }
  AutoPlayer.WEIGHTS = P;
  CCR.AutoPlayer = AutoPlayer;
})(typeof globalThis !== 'undefined' ? globalThis : window);
