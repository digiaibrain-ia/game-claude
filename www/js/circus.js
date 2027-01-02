/* circus.js — os brinquedos de circo: canhão, trapézio, aro de fogo e tenda.
   Só regras e física, sem desenho (circus-art.js) e sem som (juice.js).

   Canhão e trapézio "seguram" o piloto: enquanto run.held existe, o run.js pula a física
   normal e chama hold(), que decide a posição e a hora de soltar. */
(function (root) {
  'use strict';
  const CCR = root.CCR;
  const { clamp, lerp, damp, wrap, smooth } = CCR.math;
  const { FOOT } = CCR.physics;
  const K = CCR.CIRCUS, C = CCR.CFG;
  const REACH = K.trapeze.rope + K.trapeze.arms;             // do balão ao centro do corpo pendurado
  const KINDS = { cannon: 1, trapeze: 1, ring: 1, tent: 1, ferris: 1, globe: 1 };
  /* Centro da roda-gigante e do globo, que ficam apoiados na pista (it.y é o chão). */
  const hub = it => ({ x: it.x, y: it.y - K.ferris.r - K.ferris.lift });
  const orb = it => ({ x: it.x, y: it.y - K.globe.r - 4 });

  /* ---------- geometria ---------- */
  /* Eixo do canhão. Na pista, a carreta levanta o cano do chão; no céu, ele pende dos balões. */
  const axisY = it => (it.air ? it.y : it.y - 46);
  /* Ponto de onde o trapézio pende. A posição da peça é a barra puxada para trás, à espera. */
  const pivot = it => ({ x: it.x - Math.sin(K.trapeze.start) * K.trapeze.rope, y: it.y - Math.cos(K.trapeze.start) * K.trapeze.rope });

  /* ---------- colocar no mundo ---------- */
  const add = {
    cannon(w, x, y) { const it = w.add('cannon', x, y); it.air = true; return it; },
    trapeze(w, x, y) { const it = w.add('trapeze', x, y); it.air = true; it.a = K.trapeze.start; return it; },
    ring(w, x, y, dir) { const it = w.add('ring', x, y); it.air = true; it.a = dir || 0; return it; },
    roadCannon(w, x) { return w.onRoad('cannon', x, 58, 100); },
    tent(w, x) { return w.onRoad('tent', x, K.tent.w, K.tent.h); },
    ferris(w, x) { const it = w.onRoad('ferris', x, K.ferris.r, K.ferris.r * 2 + K.ferris.lift); it.a = Math.PI / 2; return it; },
    globe(w, x) { return w.onRoad('globe', x, K.globe.r, K.globe.r * 2); }
  };

  /* Um brinquedo no céu, perto de onde o piloto vai passar, com estrelas mostrando a saída. */
  function sky(w, run) {
    const r = w.skyRnd, b = run.body, g = C.G * run.gf, tune = w.tune, t = r.range(1.1, 1.55);
    const bag = [['ring', 1.1], ['trapeze', 1], ['cannon', 0.85]].filter(q => CCR.phases.on(w, q[0]) && (q[0] !== 'cannon' || CCR.phases.calm(run, t))).filter((q, i, a) => a.length < 2 || q[0] !== w.lastSky).map(q => [q[0], q[1] * tune[q[0]].freq]);
    if (!bag.length) return false;
    let roll = r() * bag.reduce((a, q) => a + q[1], 0); const kind = bag.length < 2 || (roll -= bag[0][1]) <= 0 ? bag[0][0] : bag[1][0];
    const x = b.x + b.vx * t, y = b.y + b.vy * t + 0.5 * g * t * t + r.range(-130, 120) + tune[kind].dy;
    const floor = w.terrain.base(x) - (kind === 'trapeze' ? 430 : 300);
    if (y > floor || -y > 10300 || x < 60 || Math.hypot(x - b.x, y - b.y) < 420) return false;
    w.lastSky = kind;
    const trail = (x0, y0, vx, vy, n) => { for (let i = 1; i <= n; i++) { const q = i * 0.13; w.star(x0 + vx * q, y0 + vy * q + 0.5 * g * q * q, -y > C.STRATO).air = true; } };
    if (kind === 'ring') { const dir = Math.atan2(b.vy + g * t, b.vx); add.ring(w, x, y, dir); trail(x, y, Math.cos(dir) * 1000, Math.sin(dir) * 1000, 5); }
    else if (kind === 'cannon') { add.cannon(w, x, y); trail(x + 80, y - 80, 1130, -1130, 7); }
    else { add.trapeze(w, x, y); const p = pivot(w.items[w.items.length - 1]); trail(p.x + 185, p.y + 156, 820, -960, 6); }
    return true;
  }

  /* ---------- contato ---------- */
  function touch(run, it, dx) {
    const b = run.body;
    switch (it.k) {
      case 'cannon':
        if (it.v && Math.hypot(dx, axisY(it) - b.y) < (it.gold ? 140 : 92)) grab(run, it, { x0: b.x, y0: b.y });
        break;
      case 'trapeze': {
        if (!it.v) break;
        const hx = it.x + Math.sin(it.a) * K.trapeze.arms, hy = it.y + Math.cos(it.a) * K.trapeze.arms;      // onde o corpo fica pendurado
        if (Math.hypot(dx, it.y - b.y) > 100 && Math.hypot(hx - b.x, hy - b.y) > 100) break;
        const along = (b.vx * Math.cos(it.a) - b.vy * Math.sin(it.a)) / REACH;                                // velocidade que vira balanço
        grab(run, it, { x0: b.x, y0: b.y, th: it.a, om: clamp(along, 0.5, 3.6) });
        break;
      }
      case 'ring':
        if (it.v && Math.hypot(dx, it.y - b.y) < 66) {
          const v = b.speed, to = Math.min(Math.max(v, K.ring.top), v * K.ring.keep + K.ring.push), f = v > 1 ? to / v : 1;
          it.v = 0; it.t = 0; b.vx *= f; b.vy *= f; run.fireT = K.ring.time;
          run.emit('ring', it);
        }
        break;
      case 'tent': {
        const feet = b.y + FOOT - it.y;
        if (run.wear > 0.9 || it.t < 0.25 || Math.abs(dx) > it.w || feet < -it.h * (1 - Math.abs(dx) / it.w * 0.75) || b.vy < -260) break;
        const kick = clamp(Math.abs(b.vy) * 1.1, K.tent.kick, K.tent.top) * Math.sqrt(run.veh.tramp) * (1 - 0.25 * run.wear);
        b.vy = -kick; b.vx = run.phase === 'LAUNCH' ? Math.max(b.vx + 90, 840) : Math.max(b.vx * 1.02 + 80, 420);
        b.w = -3 * run.veh.spin; b.touchT = b.wheelT = 0.2; run.spun = 0; it.t = 0; it.va = 1;
        run.emit('tent', it.x, it.y, kick);
        break;
      }
      case 'ferris': {                       // encostou numa cabine: vai junto
        if (!it.v || run.wear > 0.9) break;
        const c = hub(it);
        for (let i = 0; i < 8; i++) {
          const th = it.a + i * Math.PI / 4;
          if (Math.hypot(c.x + Math.cos(th) * K.ferris.r - b.x, c.y + Math.sin(th) * K.ferris.r - b.y) > K.ferris.grab) continue;
          grab(run, it, { x0: b.x, y0: b.y, vx: b.vx, th, th0: th });
          break;
        }
        break;
      }
      case 'globe': {                         // encostou na grade, em qualquer velocidade, entra
        const c = orb(it);
        if (it.v && Math.hypot(b.x - c.x, b.y - c.y) < K.globe.r + FOOT) grab(run, it, { x0: b.x, y0: b.y, vx: b.vx });
        break;
      }
    }
  }
  function grab(run, it, h) {
    run.ballT = 0; run.held = Object.assign({ k: it.k, it, t: 0, v: run.body.speed }, h);
    it.v = 0; it.t = 0; run.stopT = 0; run.spun = 0; run.started = true; run.holdCancel();
    run.emit(it.k + '-in', it);
  }

  /* Hidrante estourado: o piloto sobe no jato e fica boiando lá em cima. */
  function hydrant(run, it) {
    const b = run.body;
    grab(run, it, { x0: b.x, y0: b.y, vx: b.vx });
    run.emit('hydrant', it.x, b.y);
  }

  /* ---------- enquanto segura ---------- */
  function hold(run, h) {
    const H = run.held, b = run.body, it = H.it; H.t += h;
    b.touchT = b.wheelT = 1; b.w = 0;
    if (H.k === 'hydrant') {                                   // sobe, desce e sobe de novo na pressão da água
      const Y = K.hydrant, q = smooth(Math.min(1, H.t / 0.14)), base = run.terrain.base(it.x), fly = H.t - Y.plug, end = Y.time - Y.cough;
      let up = 58, side = 0;
      if (fly < 0) { side = Math.sin(H.t * 70) * 4 * H.t / Y.plug; b.a = damp(wrap(b.a), Math.sin(H.t * 58) * 0.16, 20, h); }        // entupido: senta em cima e treme
      else {
        if (!H.burst) { H.burst = true; H.a0 = wrap(b.a); run.emit('hydrant-burst', it.x, b.y); }
        // sobe passando do ponto, balança, e a volta completa termina antes do engasgo
        const s = Math.min(1, fly / 0.42), rise = 1 + 2.4 * Math.pow(s - 1, 3) + 1.4 * Math.pow(s - 1, 2);
        up = lerp(58, Y.h, rise) + Math.sin(fly * 11) * Y.bob * s; side = Math.sin(fly * 9) * 12 * s;
        b.a = H.a0 * (1 - s) + smooth(clamp(fly / (end - Y.plug), 0, 1)) * Math.PI * 2 + Math.sin(fly * 15) * 0.12;
        if (H.t > end) { up -= Math.sin((H.t - end) / Y.cough * Math.PI * 0.62) * Y.dip; if (!H.choke) { H.choke = true; run.emit('hydrant-choke', it.x, b.y); } }
      }
      b.vx = b.vy = 0; b.x = lerp(H.x0, it.x, q) + side; b.y = lerp(H.y0, base - up - FOOT, q);
      it.va = fly < 0 ? 0 : Math.max(0, base - (b.y + FOOT));    // o jato termina bem nos pés
      if (H.t >= Y.time) {
        leave(run, Math.max(run.phase === 'LAUNCH' ? 840 : Y.min, H.vx * Y.keep), -Y.up * (1 - 0.3 * run.wear));
        run.emit('hydrant-out', it.x, b.y);
      }
      return;
    }
    if (H.k === 'ferris') {                                    // gira na cabine até passar pelo topo
      const F = K.ferris, c = hub(it), top = Math.PI * 1.5, q = smooth(Math.min(1, H.t / 0.14));
      const turn = ((top - H.th0) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2), need = turn < 0.5 ? turn + Math.PI * 2 : turn;
      H.th = H.th0 + Math.min(need, F.om * H.t); it.a = H.th;
      b.x = lerp(H.x0, c.x + Math.cos(H.th) * F.r, q); b.y = Math.min(lerp(H.y0, c.y + Math.sin(H.th) * F.r - 6, q), run.terrain.height(b.x) - 14);     // nunca afunda no chão, nem de passagem
      b.vx = -Math.sin(H.th) * F.om * F.r; b.vy = Math.cos(H.th) * F.om * F.r; b.a = damp(wrap(b.a), 0, 12, h);
      if (F.om * H.t >= need) { leave(run, Math.max(F.min, H.vx * F.keep), -F.up * (1 - 0.3 * run.wear)); run.emit('ferris-out', it.x, b.y); }
      return;
    }
    if (H.k === 'globe') {                                     // voltas por dentro da grade, saindo na diagonal
      const G = K.globe, c = orb(it), r = G.r - FOOT - 4, all = Math.PI * 2 * G.laps + Math.PI / 4, done = Math.min(all, G.om * H.t);
      const th = Math.PI / 2 - done, q = smooth(Math.min(1, H.t / 0.1));
      b.x = lerp(H.x0, c.x + Math.cos(th) * r, q); b.y = lerp(H.y0, c.y + Math.sin(th) * r, q);
      b.vx = Math.sin(th) * G.om * r; b.vy = -Math.cos(th) * G.om * r; b.a = th - Math.PI / 2;
      if (done >= all) {
        const v = clamp(H.vx * 1.1 + 300, G.out[0], G.out[1]) * (1 - 0.3 * run.wear);
        b.x = c.x + G.r * 0.8; b.y = c.y - G.r * 0.6; b.a = -0.5;
        leave(run, v * Math.SQRT1_2, -v * Math.SQRT1_2); run.emit('globe-out', it.x, c.y);
      }
      return;
    }
    if (H.k === 'swirl' || H.k === 'booth') return;
    if (H.k === 'cannon') {
      const q = smooth(Math.min(1, H.t / 0.13)), y = axisY(it), A = H.a = it.aim = lerp(K.cannon.angle, sweep(H.t), q);
      b.vx = b.vy = 0; b.x = lerp(H.x0, it.x + Math.cos(A) * 46, q); b.y = lerp(H.y0, y - Math.sin(A) * 46, q);
      b.a = lerp(wrap(b.a), Math.PI / 2 - A, q);
      if (H.t >= K.cannon.fuse) shoot(run, false);
      return;
    }
    // pêndulo de verdade: a gravidade puxa para baixo e o embalo faz o resto
    const p = pivot(it), q = smooth(Math.min(1, H.t / 0.12));
    H.om -= C.G / REACH * Math.sin(H.th) * h; H.th += H.om * h; it.a = H.th;
    b.x = lerp(H.x0, p.x + Math.sin(H.th) * REACH, q); b.y = lerp(H.y0, p.y + Math.cos(H.th) * REACH, q);
    b.vx = Math.cos(H.th) * H.om * REACH; b.vy = -Math.sin(H.th) * H.om * REACH;
    b.a = damp(wrap(b.a), -H.th, 16, h);
    if (H.th >= K.trapeze.end || (H.om <= 0 && H.th > 0) || H.t > 3) letGo(run);
  }
  /* ---------- canhão: mira que balança ---------- */
  const RAD = Math.PI / 180;
  /* Ângulo do cano t segundos depois de entrar: sobe e desce em velocidade constante. */
  function sweep(t) { const n = t / K.cannon.sweep, k = n % 2; return (K.cannon.lo + (K.cannon.hi - K.cannon.lo) * (k < 1 ? k : 2 - k)) * RAD; }
  /* Faixa dourada [de, até] em radianos: a largura é medida em tempo e cresce com a Reserva de Buzinas. */
  function gold(run) { const k = K.cannon, half = k.gold * run.goldWide / k.sweep * (k.hi - k.lo) / 2; return [(k.mid - half) * RAD, (k.mid + half) * RAD]; }
  /* O toque do jogador. Devolve false se ainda não dá (acabou de entrar). */
  function fire(run) {
    const H = run.held; if (!H || H.k !== 'cannon' || H.t < (run.first ? K.cannon.sweep : K.cannon.safe)) return false;
    const z = gold(run); shoot(run, H.a >= z[0] && H.a <= z[1]); return true;
  }
  function shoot(run, perfect) {
    const H = run.held, it = H.it, b = run.body, A = H.a, y = axisY(it);
    run.chain = perfect ? Math.min(K.cannon.chain, run.chain + 1) : 0; if (perfect) run.golds++;
    const more = perfect ? K.cannon.perfect + K.cannon.combo * (run.chain - 1) : 1;
    const v = clamp(H.v * 1.05 + 150, K.cannon.speed, K.cannon.top) * more * (1 - 0.3 * run.wear);
    b.x = it.x + Math.cos(A) * K.cannon.len; b.y = y - Math.sin(A) * K.cannon.len;
    leave(run, Math.cos(A) * v, -Math.sin(A) * v); run.emit('cannon-out', it);
    if (perfect) { if (run.charges < run.maxCharges) run.charges++; run.emit('cannon-gold', run.chain); }
    if (it.gold) CCR.galaxy.enter(run);
  }

  /* Solta o trapézio: no alto do balanço, ou antes se o jogador riscar a tela. */
  function letGo(run) {
    const H = run.held, it = H.it, dir = clamp(H.th, 0.35, K.trapeze.end);
    const full = H.th > 0.35 ? 1 : 0.6;                       // sair cedo rende menos
    const v = clamp(H.v * 1.08 + 120, K.trapeze.speed, K.trapeze.top) * full * (1 - 0.3 * run.wear);
    it.va = H.om * 0.7; leave(run, Math.cos(dir) * v, -Math.sin(dir) * v); run.emit('trapeze-out', it);
  }
  function leave(run, vx, vy) {
    const b = run.body; run.held = null;
    b.vx = vx; b.vy = vy; b.w = -3.4 * run.veh.spin; b.touchT = b.wheelT = 0.2; run.spun = 0;
  }

  /* Balanço da barra: à espera, só respira; depois de usada, vira um pêndulo vazio que amansa. */
  function update(it, dt) {
    if (it.k === 'hydrant') { it.va = damp(it.va, 58, 6, dt); return; }        // sem ninguém em cima, só um esguicho
    if (it.k === 'ferris') { it.a += K.ferris.om * dt; return; }
    if (it.k !== 'trapeze') return;
    if (it.v) it.a = K.trapeze.start + Math.sin(it.t * 1.7 + it.ph) * 0.06;
    else { it.va -= (C.G / K.trapeze.rope * Math.sin(it.a) + 0.9 * it.va) * dt; it.a += it.va * dt; }
  }

  CCR.circus = { KINDS, hub, orb, add, sky, touch, hydrant, hold, letGo, fire, sweep, goldZone: gold, update, pivot, axisY, REACH };
})(typeof globalThis !== 'undefined' ? globalThis : window);
