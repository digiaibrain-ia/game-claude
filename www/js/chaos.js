/* chaos.js — o caos da ladeira: carrinho de pipoca que explode, barril preso a balões, lona
   inclinada, cama de pregos, argola com armadilha, redemoinho, cabine de troca, pedra rolante,
   carrinho desgovernado, ventilador de circo e o Ingresso Dourado.
   Só regras e física, sem desenho (chaos-art.js) e sem som (juice.js).

   As peças seguem o relevo: perigos nos topos, lonas nas descidas, impulsos nos vales. */
(function (root) {
  'use strict';
  const CCR = root.CCR;
  const { clamp, lerp, damp, wrap, smooth } = CCR.math;
  const { FOOT } = CCR.physics;
  const K = CCR.CHAOS, C = CCR.CFG;
  const KINDS = { popcorn: 1, keg: 1, lona: 1, nails: 1, trap: 1, swirl: 1, booth: 1, rock: 1, cart: 1, fan: 1 };
  const HOLDS = { swirl: 1, booth: 1, cart: 1 };        // as que seguram o piloto
  const MOVES = { swirl: 1, rock: 1, cart: 1 };         // as que andam pela pista

  /* ---------- colocar no mundo ---------- */
  const add = {
    keg(w, x, y) { const it = w.add('keg', x, y); it.air = true; return it; },
    lona(w, x) { return w.onRoad('lona', x, K.lona.w, 40); },
    nails(w, x) { return w.onRoad('nails', x, K.nails.w, K.nails.h); },
    trap(w, x) { return w.onRoad('trap', x, K.trap.w, K.trap.h); },
    booth(w, x) { const it = w.onRoad('booth', x, K.booth.w, K.booth.h); it.t = 0; it.hp = 0; it.broke = 0; return it; },
    rock(w, x) { return w.onRoad('rock', x, K.rock.r, K.rock.r * 2); },
    cart(w, x) { return w.onRoad('cart', x, K.cart.w, K.cart.h); },
    fan(w, x) { return w.onRoad('fan', x, K.fan.w, 40); },
    swirl(w, x) { const it = w.onRoad('swirl', x, K.swirl.w, K.swirl.h); it.home0 = x; return it; }
  };
  /* Há espaço livre na pista em volta de x? */
  function clear(w, x, pad) {
    if (w.terrain.gapAt(x, pad)) return false;
    for (const it of w.items) { if (it.air || it.k === 'star') continue; const from = it.k === 'ramp' ? it.x : it.x - it.w; if (x > from - pad && x < it.x + it.w + pad) return false; }
    return true;
  }
  /* Tenta alguns pontos vizinhos; devolve o primeiro livre, ou null. */
  function spot(w, x, pad) { for (const d of [0, 90, -90, 180, -180]) if (clear(w, x + d, pad)) return x + d; return null; }

  /* Percorre o relevo novo procurando topos, descidas e vales, e sorteia uma peça para cada um. */
  function extend(w, px) {
    const T = w.terrain, r = w.chaosRnd, STEP = 40;
    while (w.waveX < Math.min(w.cursor - 900, px + 3000)) {
      const x = w.waveX, a = T.baseSlope(x), b = T.baseSlope(x + STEP); w.waveX += STEP;
      if (a < 0 && b >= 0) {                                   // topo
        const roll = r(), late = !w.first || x > 5000, at = spot(w, x, 130);
        if (late && at !== null) { if (roll < K.crest.nails) add.nails(w, at); else if (roll < K.crest.nails + K.crest.trap) add.trap(w, at); else if (roll < K.crest.nails + K.crest.trap + K.crest.rock) add.rock(w, at); }
        if (r.chance(K.sky)) { const kx = x + r.range(280, 620); add.keg(w, kx, T.base(kx) - r.range(230, 470)); }
      } else if (a > 0.15 && b <= a && T.baseSlope(x - STEP) < a) {      // o ponto mais inclinado da descida
        const q = r(), at = q < K.down.lona + K.down.cart ? spot(w, x, 120) : null; if (at !== null && T.baseSlope(at) > 0.08) { if (q < K.down.lona) add.lona(w, at); else if (x > 3500 && CCR.phases.on(w, 'cart')) add.cart(w, at); }
      } else if (a > 0 && b <= 0) {                            // vale
        if (w.swapOk && x > K.booth.from && x - w.boothAt > K.booth.gap * (w.feat ? CCR.PHASES.booth.gap : 1) && r.chance(w.feat ? CCR.PHASES.booth.chance : K.booth.chance)) { const bx = spot(w, x, 140); if (bx !== null) { w.boothAt = x; add.booth(w, bx); continue; } }
        if (x > 2600 && x - w.swirlAt > K.swirl.gap && r.chance(K.swirl.chance)) { const sx = spot(w, x, K.swirl.roam + 60); if (sx !== null) { w.swirlAt = x; add.swirl(w, sx); continue; } }
        const roll = r(), at = spot(w, x + 60, 120); if (at !== null && roll < K.valley) { if (roll < K.valley / 2) w.popcorn(at); else w.barrel(at); } else if (at !== null && roll < K.valley + K.vent) add.fan(w, at);
      }
    }
  }
  /* Impulso de emergência: quem está caindo encontra, perto de onde vai pousar, um barril no ar
     ou um carrinho de pipoca. Fica fora da linha exata: às vezes pede um risco para alcançar. */
  function rescue(w, run) {
    const b = run.body, T = w.terrain, r = w.chaosRnd, g = C.G * run.gf; if (b.vy < 60 || b.vx < 260) return false;
    let t = 0, x = b.x, y = b.y; while (t < 2.4 && y < T.base(x) - FOOT) { t += 0.05; x = b.x + b.vx * t; y = b.y + b.vy * t + 0.5 * g * t * t; }
    if (t > 2.3 || x - b.x < 700) return false;               // só nasce fora da tela
    if (r.chance(0.55)) { const q = t - 0.16, kx = b.x + b.vx * q; add.keg(w, kx + r.range(-40, 120), Math.min(T.base(kx) - 190, b.y + b.vy * q + 0.5 * g * q * q) - r.range(-20, 130)); return true; }
    const at = spot(w, x + r.range(-30, 60), 90); if (at === null || at - b.x < 650) return false;
    w.popcorn(at); return true;
  }
  /* Ingresso Dourado à frente do voo, um pouco fora da linha. */
  function ticket(w, run) {
    const b = run.body, g = C.G * run.gf, t = 1.25, x = b.x + b.vx * t, y = b.y + b.vy * t + 0.5 * g * t * t - 90;
    if (y > w.terrain.base(x) - 260 || b.vx < 200) return false;
    w.add('ticket', x, y).air = true; return true;
  }

  /* O redemoinho passeia de um lado para o outro; a pedra e o carrinho só saem quando o piloto chega perto. */
  function update(w, it, dt, run) {
    if (it.k !== 'swirl') {
      const S = K[it.k], gap = it.x - run.body.x; if (run.held && run.held.it === it) return;
      if (gap < S.see && gap > -900) it.x += S.roll * dt; it.y = w.terrain.base(it.x) - w.terrain.leap(it.x); it.a = Math.atan(w.terrain.baseSlope(it.x)); return;
    }
    it.x = it.home0 + Math.sin(it.t * K.swirl.speed + it.ph) * K.swirl.roam; it.y = w.terrain.base(it.x);
  }
  /* Preso no redemoinho: sobe girando em volta do funil, cada vez mais rápido, e é cuspido. */
  function hold(run, h) {
    if (run.held.k === 'booth') return holdBooth(run, h);
    if (run.held.k === 'cart') return holdCart(run, h);
    const H = run.held, b = run.body, it = H.it, S = K.swirl; H.t += h;
    const q = clamp(H.t / S.time, 0, 1), base = run.terrain.base(it.x), turn = q * q * S.turns * Math.PI * 2;
    const up = lerp(30, S.h + 20, smooth(q)), rad = lerp(26, 62, q), in0 = smooth(Math.min(1, H.t / 0.12));
    b.touchT = b.wheelT = 1; b.w = 0; b.vx = b.vy = 0;
    b.x = lerp(H.x0, it.x + Math.sin(turn) * rad, in0); b.y = lerp(H.y0, base - up - FOOT, in0);
    b.a = wrap(turn * 1.4);
    if (H.t >= S.time) {
      run.held = null; const k = 1 - 0.55 * run.wear; it.on = false;        // usado, some da pista
      fling(run, Math.max(S.min * (1 - 0.5 * run.wear), H.vx + S.vx) * k, -S.up * k, -5); run.emit('swirl-out', b.x, b.y);
    }
  }

  /* Cabine: o palhaço entra por trás da cortina, o gorila de fantoche aparece na janela e ele sai com outro veículo. */
  function holdBooth(run, h) {
    const H = run.held, b = run.body, it = H.it, S = K.booth; H.t += h;
    const base = run.terrain.base(it.x), q = smooth(Math.min(1, H.t / 0.18));
    b.touchT = b.wheelT = 1; b.w = 0; b.vx = b.vy = 0; b.a = 0;
    b.x = lerp(H.x0, it.x, q); b.y = lerp(H.y0, base - FOOT - 4, q); it.hp = H.t;
    if (!H.swapped && H.t >= S.swap) { H.swapped = true; run.swapVehicle(H.to); run.emit('booth-swap', it.x, base - 90, H.to); }
    if (!H.roared && H.t >= S.roar) { H.roared = true; run.emit('monga', it.x, base - 160); }
    if (H.t >= S.time) {                                       // a gorila cai em cima da cabine: destrói e arremessa
      run.held = null; it.broke = 1; it.t = 0; const r = run.world.chaosRnd, k = 1 - 0.3 * run.wear;
      const v = (Math.max(S.v[0], H.v * 0.9) + r.range(0, S.v[1] - S.v[0])) * k, a = r.range(S.a[0], S.a[1]) * Math.PI / 180;      // direção sorteada, sempre para a frente
      fling(run, Math.cos(a) * v, -Math.sin(a) * v, -3); run.emit('booth-out', b.x, b.y);
    }
  }

  /* Carona no carrinho desgovernado: cada vez mais rápido, soltando pipoca, até explodir (ou bater numa rampa). */
  function holdCart(run, h) {
    const H = run.held, b = run.body, it = H.it, S = K.cart, T = run.terrain; H.t += h;
    const q = clamp(H.t / S.time, 0, 1), v = lerp(H.v0, H.v1, smooth(q)), in0 = smooth(Math.min(1, H.t / 0.12));
    it.x += v * h; it.y = T.base(it.x) - T.leap(it.x); it.a = Math.atan(T.baseSlope(it.x));
    b.touchT = b.wheelT = 1; b.w = 0; b.vx = v; b.vy = v * T.baseSlope(it.x); b.a = it.a + Math.sin(H.t * 31) * 0.07;
    b.x = lerp(H.x0 + v * H.t, it.x, in0); b.y = lerp(H.y0, it.y - S.h - FOOT + 14 + Math.sin(H.t * 43) * 3, in0);
    b.y = Math.min(b.y, T.height(b.x) - FOOT);              // subindo ou perto de rampa, nunca abaixo do chão
    if (H.t > H.pop) { H.pop += 0.2; run.emit('cart-pop', it.x, it.y - S.h); }
    if (H.t >= S.time && !T.gapAt(it.x, 90) || T.height(it.x + 30) < T.base(it.x + 30) - 6) {
      run.held = null; spent(it); const k = 1 - 0.5 * run.wear; fling(run, v * (1 - 0.3 * run.wear) + S.vx * k, -S.up * k, -3.4); run.emit('cart-out', b.x, b.y);
    }
  }

  /* ---------- contato ---------- */
  const spent = it => { it.on = false; it.free = false; it.life = 0; };
  function fling(run, vx, vy, spin) {
    const b = run.body; b.vx = vx; b.vy = vy; b.w = spin * run.veh.spin; b.touchT = b.wheelT = 0.2; run.spun = 0;
  }
  /* Saltou por cima: estrelas, e a buzina de volta se foi ela que salvou. */
  function dodge(run, it) {
    const horn = run.boostCd > -1.3 && run.boosts > 0 && run.wear < 0.7 && run.charges < run.maxCharges;
    if (horn) run.charges++;
    run.gain(K.prize * run.bonus, it.x, it.y - 120); run.emit('dodge', it.x, it.y, horn);
  }
  function touch(run, it, dx) {
    const b = run.body, feet = b.y + FOOT - it.y;
    switch (it.k) {
      case 'popcorn':
        if (Math.abs(dx) < it.w + 20 && feet > -it.h - 6) {
          run.crash(it); spent(it); if (run.wear > 0.9) break;          // rodinhas gastas: só estoura
          const up = K.pop.up * (1 - 0.6 * run.wear); fling(run, Math.max(b.vx + K.pop.vx, K.pop.min), Math.min(b.vy, 0) * 0.3 - up, -3);
        }
        break;
      case 'keg':
        if (Math.hypot(dx, it.y - b.y) < K.keg.r) {
          spent(it); run.emit('keg', it.x, it.y); if (run.wear > 0.9) break;
          fling(run, Math.max(b.vx, 160) + K.keg.vx, Math.min(b.vy, 0) * 0.4 - K.keg.up * (1 - 0.5 * run.wear), -4);
        }
        break;
      case 'lona':
        if (run.wear <= 0.9 && it.t > 0.25 && Math.abs(dx) < it.w && feet > -56 && b.vx > -40) {
          const v = clamp(b.speed * K.lona.keep + K.lona.push, K.lona.min, K.lona.top) * Math.sqrt(run.veh.tramp) * (1 - 0.35 * run.wear);
          fling(run, Math.cos(K.lona.angle) * v, -Math.sin(K.lona.angle) * v, -1.6); it.t = 0; it.va = 1; run.emit('lona', it.x, it.y, v);
        }
        break;
      case 'rock': {
        const R = K.rock, dy = it.y - R.r - b.y; if (!it.v || Math.hypot(dx, dy) > R.r + 28) break;
        if (run.gassing && b.vx > C.CRASH_V) { run.crash(it); break; }                                 // acelerando, vira pedrinha
        it.v = 0; const k = 1 - 0.5 * run.wear;
        if (dy > R.r * 0.5 && b.vy > 0) { if (run.wear > 0.9) break; fling(run, Math.max(b.vx, 260) + R.vx * k, -R.up * k, -4); run.emit('rock-top', it.x, it.y - R.r * 2); }
        else { b.vx = run.veh.smash ? b.vx : b.vx * R.keep; b.vy = Math.min(b.vy, -R.hop * k); b.w += 4; b.touchT = b.wheelT = 0.2; run.ballT = K.ball.time; run.emit('bonk', b.x, b.y); }
        break;
      }
      case 'cart':
        if (it.v && run.phase === 'FLYING' && Math.abs(dx) < it.w + 22 && feet > -it.h - 6) {
          it.v = 0; if (run.wear > 0.9) { run.crash(it); spent(it); break; }
          const v = clamp(b.vx, 420, K.cart.top); run.held = { k: 'cart', it, t: 0, pop: 0.15, x0: b.x, y0: b.y, v0: v, v1: Math.max(v, K.cart.top * (1 - 0.35 * run.wear)) };
          run.stopT = 0; run.spun = 0; run.ballT = 0; run.holdCancel(); run.emit('cart-in', it.x, it.y);
        }
        break;
      case 'fan':
        if (it.v && run.wear <= 0.9 && Math.abs(dx) < it.w && feet > -K.fan.h && feet < 20 && b.vy > -300) {
          it.v = 0; it.t = 0; it.va = 1; const k = (1 - 0.5 * run.wear) * (1 + 0.35 * clamp(feet / K.fan.h, -1, 0));      // mais longe das pás, sopro mais fraco
          fling(run, Math.max(b.vx, 200) + K.fan.vx * k, -K.fan.up * k, -1.2); run.emit('fan', it.x, it.y);
        }
        break;
      case 'booth':
        if (it.v && run.phase === 'FLYING' && run.owned.length > 1 && Math.abs(dx) < it.w && feet > -it.h && b.vx > 60) {
          const others = run.owned.filter(id => id !== run.veh.id); if (!others.length) break;
          it.v = 0; run.held = { k: 'booth', it, t: 0, x0: b.x, y0: b.y, vx: b.vx, v: b.speed, to: run.world.chaosRnd.pick(others), swapped: false };
          run.stopT = 0; run.spun = 0; run.ballT = 0; run.holdCancel(); run.emit('booth-in', it);
        }
        break;
      case 'swirl':
        if (it.v && run.phase === 'FLYING' && Math.abs(dx) < it.w && feet > -it.h) {      // pega em qualquer desgaste; só a força cai
          it.v = 0; run.held = { k: 'swirl', it, t: 0, x0: b.x, y0: b.y, vx: b.vx, v: b.speed };
          run.stopT = 0; run.spun = 0; run.ballT = 0; run.holdCancel(); run.emit('swirl-in', it);
        }
        break;
      case 'nails': case 'trap': {
        if (!it.v) break;
        const S = K[it.k];
        if (it.k === 'trap' && Math.abs(dx) < 20 && Math.abs(b.y - (it.y - S.ring)) < S.r - 14) {      // passou por dentro da argola
          it.v = 0; const horn = run.wear < 0.7 && run.charges < run.maxCharges; if (horn) run.charges++;
          run.gain(2 * K.prize * run.bonus, it.x, it.y - S.ring); run.emit('hoop', it.x, it.y - S.ring, horn); break;
        }
        if (Math.abs(dx) < S.w + 16 && feet > -S.h) {
          if (run.gassing && b.vx > C.CRASH_V) { run.crash(it); break; }                               // acelerando, atropela
          it.v = 0; it.t = 0; it.va = 1; b.vx *= run.veh.smash ? 1 : S.keep; b.vy = -S.hop * (1 - 0.5 * run.wear); b.touchT = b.wheelT = 0.2; b.w += 2.5;
          run.emit(it.k === 'nails' ? 'ouch' : 'snap', it.x, it.y); break;
        }
        if (dx < -S.w - 16) { it.v = 0; if (b.vx > 0 && b.touchT > 0.1 && feet > -K.near) dodge(run, it); }
      }
    }
  }

  CCR.chaos = { KINDS, HOLDS, MOVES, add, touch, hold, update, extend, rescue, ticket };
})(typeof globalThis !== 'undefined' ? globalThis : window);
