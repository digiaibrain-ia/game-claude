/* weather.js — as correntes de vento: um "rio" horizontal no céu que o palhaço atravessa voando, como uma
   corrente marítima. Só regras (roda também no Node); o desenho está em weather-art.js e os números em
   CCR.CFG.WEATHER. Na entrada, uma subida de vento sai da pista e leva o palhaço até lá em cima.

   Quatro tipos, um por vez:
   soda  refrigerante: a mais rápida        hail  pipoca: dá pulinhos que pagam estrelas
   fog   algodão-doce: macia, mais estrelas  dust  serragem: sopra contra e freia (sai por cima ou por baixo)
   Dentro vêm coisas absurdas (vaca de boia, piano, privada, galinha de capacete, cama, dentadura) e bônus
   (estrelas, buzina, ímã de circo e, raramente, diamante e carta).
   Quem entra fica preso por `stay` segundos: cada toque ou risco vira uma manobra (sem gastar buzina), e no fim
   a corrente cospe o palhaço para a frente, mais longe quanto mais manobras ele fez. */
(function (root) {
  'use strict';
  const CCR = root.CCR, K = CCR.CFG.WEATHER;
  const { rng, damp, clamp } = CCR.math;
  const KINDS = ['soda', 'dust', 'hail', 'fog'];
  const ODD = ['vaca', 'piano', 'privada', 'galinha', 'cama', 'dentadura'];

  function start(run, seed) {
    const r = rng(seed ^ 0xC11A);
    run.sky = { s: 'wait', k: r.int(0, 3), x: 0, y: 0, len: 0, t: 0, in: false, live: true, next: r.range(K.first[0], K.first[1]), rnd: r, things: [] };
  }
  function begin(run, w) {
    w.s = 'on'; w.t = 0; w.in = w.live = false; w.len = K[KINDS[w.k]].len; w.things = [];
    Object.assign(w, { trickT: 0, trickN: 0, pop: 0, free: 0, done: false, cap: false, hold: 0, n: 0, combo: 0, cd: 0, idle: 0, aim: 0, gone: 0, mag: 0, hen: 0, peck: 0, boosts: run.boosts });
    park(run, w);
  }
  /* Logo fora da tela, esperando o palhaço voltar para perto. A faixa é reta: a altura se mede pelo ponto mais alto da pista embaixo dela. */
  function park(run, w) {
    w.x = run.body.x + K.gap; let top = Infinity;
    for (let x = w.x; x <= w.x + w.len; x += 100) top = Math.min(top, run.terrain.base(x));
    w.y = top - K.high;
  }
  /* Espalha o que vai dentro. */
  function show(run, w) {
    const r = w.rnd, k = KINDS[w.k], W = run.world, n = K.things, at = i => w.x + K.mouth + (w.len - K.mouth - 160) * i; w.live = true;
    for (let i = 0; i < n; i++) w.things.push({ k: ODD[(r.int(0, 5) + i) % 6], x: at((i + 0.5) / n), y: w.y + r.range(-0.6, 0.6) * K.half, ph: r.range(0, 7), on: true, vx: 0, vy: 0, t: 0 });
    const stars = k === 'fog' ? K.stars * 2 : K.stars;
    for (let i = 0; i < stars; i++) W.star(at(i / stars) + 40, w.y + Math.sin(i * 0.8) * K.half * 0.6, i % 6 === 5);
    const h = W.add('horn', at(0.3), w.y - K.half * 0.4); h.air = true; h.v = 1;
    w.things.push({ k: 'ima', x: at(0.18), y: w.y + K.half * 0.3, ph: 0, on: true, vx: 0, vy: 0, t: 0 });
    if (r.chance(K.gem)) { const g = W.add('gem', at(0.8), w.y - K.half * 0.5); g.air = g.wind = true; }
    if (r.chance(K.card)) { const c = W.add('card', at(0.62), w.y + K.half * 0.5); c.air = true; c.tint = r.int(0, CCR.UPGRADES.length - 1); }
    run.bigT = run.t; run.emit('weather', k);
  }
  function finish(run, w) {
    w.s = 'wait'; w.cap = false; w.things = []; w.mag = w.hen = w.trickT = 0; if (!w.in) { w.next = run.body.x + K.retry; return; }      // não entrou nela: tenta de novo logo adiante
    w.in = false; w.k = (w.k + w.rnd.int(1, 3)) % 4; w.next = run.body.x + w.rnd.range(K.every[0], K.every[1]) * (run.feat ? CCR.PHASES.wind : 1);
  }

  /* Atrás do carrinho do assalto a corrente espera, senão levaria o palhaço para longe dele. */
  const busy = run => (!!run.heist && run.heist.s === 'chase') || (!!run.tw && run.tw.s !== 'wait');      // nem junto com o furacão
  const captured = run => !!run.sky && run.sky.s === 'on' && run.sky.cap && run.phase === 'FLYING' && !run.held && !run.over;
  /* Um toque (dx = dy = 0) ou um risco lá dentro. Manobras diferentes em sequência valem mais. */
  function trick(run, dx, dy) {
    const w = run.sky, T = K.trick; if (!captured(run) || w.cd > 0) return false;
    const n = !dx && !dy ? 0 : Math.abs(dy) > Math.abs(dx) ? (dy < 0 ? 2 : 3) : 1;      // pirueta, olé, mortal duplo, mortal de costas
    if (n >= 2) w.aim = clamp(w.aim + (n === 2 ? -T.step : T.step), -0.7, 0.7);
    w.combo = w.n && n !== w.trickN ? Math.min(T.combo, w.combo + 1) : 1; w.n++; w.trickN = n; w.trickT = T.dur; w.cd = T.cd; w.idle = 0;
    run.gain(T.stars * w.combo * run.bonus, run.body.x, run.body.y - 70); run.emit('stream-trick', n, run.body.x, run.body.y, w.combo);
    return true;
  }
  /* Fim do tempo: a corrente cospe o palhaço para a frente. */
  function spit(run, w) {
    const b = run.body, O = K.out; w.cap = false; w.done = true;
    b.vx = Math.min(O.max, Math.max(b.vx, O.v) + w.n * O.per); b.vy = -O.up - Math.min(15, w.n) * 20;
    const prize = (K.surf + 5 * Math.min(20, w.n)) * run.bonus; run.gain(prize, b.x, b.y - 80); run.emit('surf', b.x, b.y, prize);
  }
  /* Quanto a tela se endireita (0 a 1): o fenômeno é deitado, mesmo no morro. */
  function level(run) {
    const w = run.sky; if (!w || w.s !== 'on' || !w.live) return 0;
    const x = run.body.x; return clamp((x - (w.x - 900)) / 700, 0, 1) * clamp((w.x + w.len + 700 - x) / 700, 0, 1);
  }
  /* Bateu numa coisa do vento. Nunca acaba a corrida. */
  function hit(run, w, o) {
    const b = run.body, T = K.odd[o.k]; o.on = false; o.t = 0; o.vx = b.vx * 0.6 + 200; o.vy = -500;
    if (o.k === 'ima') { w.mag = K.magnet; run.emit('stream-bonus', 'ima', o.x, o.y); return; }
    if (T.up) b.vy = -T.up;
    if (T.push) b.vx += T.push;
    if (T.keep) b.vx *= T.keep;
    if (T.hen) w.hen = T.hen;
    w.free = Math.max(w.free, T.free || 0); b.touchT = b.wheelT = 0.2;
    run.gain(T.stars * run.bonus, o.x, o.y - 50); run.emit('stream-hit', o.k, o.x, o.y);
  }

  function step(run, dt) {
    const w = run.sky; if (!w) return;
    const b = run.body, T = run.terrain, fly = run.phase === 'FLYING' && !run.galaxy && !run.over && !run.held && run.drone.mode !== 'lift';
    if (w.s === 'wait') { if (fly && !busy(run) && !(run.feat && run.t > CCR.CFG.TIRED_LO - K.stay) && b.x > w.next && T.base(b.x) - b.y < K.low && CCR.phases.clear(run)) begin(run, w); return; }
    const k = KINDS[w.k], D = K[k];
    if (w.cap && !fly) { w.cap = false; w.done = true; }
    if (!w.in && (!fly || busy(run) || b.y < w.y - K.half - K.over)) { if (!run.over) park(run, w); return; }
    if (!w.live) show(run, w);
    w.t += dt; w.free -= dt; w.trickT -= dt; w.cd -= dt;
    for (const o of w.things) { o.t += dt; if (o.on) o.x -= K.drift * dt; else { o.x += o.vx * dt; o.y += o.vy * dt; o.vy += 900 * dt; } }
    if (w.done) w.gone += dt;
    if (!w.cap && (w.gone > 3 || w.t > K.time || b.x > w.x + w.len + 900 || b.x < w.x - 2600)) { finish(run, w); return; }

    // galinha de capacete na cabeça: bate as asas, segura a queda e bota estrela
    if (w.hen > 0) { w.hen -= dt; if (fly) { if (b.vy > 220) b.vy = damp(b.vy, 220, 6, dt); w.peck -= dt; if (w.peck <= 0) { w.peck = 0.35; run.gain(1, b.x, b.y - 90); } } }
    // ímã de circo: as estrelas em volta vêm até ele
    if (w.mag > 0) { w.mag -= dt; for (const it of run.world.items) if (it.on && it.k === 'star' && !it.home && Math.abs(it.x - b.x) < 600 && Math.hypot(it.x - b.x, it.y - b.y) < K.reach) { it.home = true; it.orb = null; it.free = false; } }
    if (!fly) return;
    if (!w.in && run.boosts !== w.boosts) { w.boosts = run.boosts; w.free = K.free; }       // riscou antes de entrar: desvia da subida

    // subida de vento na entrada: da pista até a faixa
    if (b.x > w.x - 120 && b.x < w.x + K.mouth && b.y > w.y + K.half * 0.5 && w.free <= 0 && !w.in) {
      b.vy = damp(b.vy, -clamp((b.y - w.y) * 2.6, 420, 920), 9, dt); b.touchT = b.wheelT = 0.1;
    }
    for (const o of w.things) if (o.on && Math.hypot(o.x - b.x, o.y - (b.y - 18)) < K.odd.r) hit(run, w, o);

    if (!w.cap) {
      if (w.in || !(b.x > w.x && b.x < w.x + w.len && Math.abs(b.y - w.y) < K.half + 30)) return;
      w.in = w.cap = true; run.emit('weather-in', k, b.x, b.y);
    }
    w.hold += dt; w.free = 0;
    w.idle += dt; if (w.idle > K.trick.auto) { w.idle = 0; w.trickN = (w.trickN + 1) % 3; w.trickT = K.trick.dur; run.gain(K.trick.stars * run.bonus, b.x, b.y - 70); run.emit('stream-trick', w.trickN, b.x, b.y, 0); }      // parado, ele faz o show sozinho
    if (w.hold >= K.stay) { spit(run, w); return; }
    w.len = Math.max(w.len, b.x - w.x + 500);                                  // a faixa não acaba antes da hora
    // anda no passo de chegar à ponta na hora de cuspir; a serragem vai aos trancos
    const to = clamp((w.x + w.len - 300 - b.x) / (K.stay - w.hold), 320, Math.max(320, D.to));
    b.vx = damp(b.vx, k === 'dust' ? to + Math.sin(w.hold * 9) * 220 : to, 4, dt);
    const goal = w.y + w.aim * K.half + Math.sin(w.t * 4) * 22, g = CCR.CFG.G * run.gf * dt;
    b.vy -= g; b.vy = damp(b.vy, clamp((goal - b.y) * K.center, -600, 600), K.grip, dt);
    b.y = Math.min(b.y, run.terrain.height(b.x) - 150);
    if (k === 'hail' && w.t > w.pop && run.wear < 0.9) {
      w.pop = w.t + D.every; b.vy -= D.hop; run.gain(D.stars * run.bonus, b.x, b.y - 50); run.emit('hail-pop', b.x, b.y);
    }
    b.touchT = Math.max(b.touchT, 0.1); b.wheelT = Math.max(b.wheelT, 0.1);
  }
  /* Quanto o desenho do palhaço gira por causa do show (a física não muda). */
  function spin(run) {
    const w = run.sky; if (!w || w.s !== 'on' || !(w.trickT > 0) || run.held) return 0;
    const q = 1 - w.trickT / K.trick.dur, turn = q * q * (3 - 2 * q) * Math.PI * 2;
    return w.trickN === 0 ? turn : w.trickN === 2 ? -turn * 2 : w.trickN === 3 ? turn * 2 : -Math.sin(q * Math.PI) * 0.6 + Math.sin(q * 18) * 0.12;
  }
  CCR.weather = { KINDS, ODD, start, step, spin, captured, trick, level };
})(typeof globalThis !== 'undefined' ? globalThis : window);
