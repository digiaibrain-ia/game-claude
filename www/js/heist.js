/* heist.js — o assalto à bilheteria. Só regras (roda também no Node); o desenho está em heist-art.js.

   O Sr. Casquinha assalta a bilheteria do circo e foge num carrinho blindado (sorvete, churros ou
   algodão-doce), largando coisas de circo pela pista. Três batidas no carrinho recuperam o dinheiro.
   Passar pela bilheteria rente ao chão estoura o cofre. O primeiro assalto é logo no começo; depois de
   resolvido, outro carrinho aparece adiante. Quem está alto demais ou no espaço não perde a vez. */
(function (root) {
  'use strict';
  const CCR = root.CCR, P = CCR.CFG.HEIST;
  const { rng, clamp, damp } = CCR.math;
  const SIZE = { pin: { w: 34, h: 100 }, barrel: { w: 40, h: 70 }, tent: { w: 80, h: 90 } };

  const CARTS = ['sorvete', 'churros', 'algodao'];

  function start(run, seed) {
    const r = rng(seed ^ 0x501D);
    run.heist = { s: 'wait', x: r.range(P.from, P.to), rnd: r, cart: r.int(0, 2), t: 0, tx: 0, tv: 0, hits: 0, cd: 0, broke: false, props: [] };
  }
  const ground = (run, x) => run.terrain.base(x);
  /* Altura do piloto acima da pista. */
  const height = (run, x) => ground(run, x) - run.body.y;

  /* Outro assalto, adiante, com outro carrinho. */
  function again(run, H) {
    H.s = 'wait'; H.t = 0; H.hits = 0; H.cd = 0; H.broke = H.said = H.cop = false; H.props.length = 0; H.cart = (H.cart + 1) % CARTS.length;
    H.x = Math.max(run.body.x, H.tx) + H.rnd.range(P.again[0], P.again[1]);
  }
  function go(run, H) {
    H.s = 'chase'; H.props.length = 0; H.t = 0; H.tx = Math.max(H.x, run.body.x) + 300; H.tv = P.speed;
    for (let i = 0; i < 6; i++) {                              // o que ele larga na fuga
      const x = H.tx + 520 + i * 470 + H.rnd.range(-90, 90), k = ['pin', 'barrel', 'pin', 'tent'][i % 4];
      if (run.terrain.gapAt(x, 170)) continue;
      for (let j = 0; j < (k === 'pin' ? 3 : 1); j++) H.props.push({ k, x: x + j * 62, on: true, t: 0, vx: 0, vy: 0 });
    }
    if (H.said) run.emit('heist-back', H.x, ground(run, H.x) - 200); else { H.said = true; run.emit('heist-start', H.x, ground(run, H.x) - 200, CARTS[H.cart]); }      // voltou de um voo alto: não é outro assalto
    CCR.police.alarm(run);
  }

  /* Derruba uma peça e, em cadeia, as que estão encostadas. */
  function knock(run, H, p, chain) {
    const b = run.body; p.on = false; p.t = 0; p.vx = Math.max(300, b.vx) * (0.8 + 0.1 * chain) + 150; p.vy = -520 - 60 * chain;
    const y = ground(run, p.x) - 60;
    if (p.k === 'pin') { run.gain(2 + Math.min(6, chain), p.x, y); run.emit('heist-pin', p.x, y, chain); }
    else if (p.k === 'barrel') { run.gain(5, p.x, y); run.emit('heist-boom', p.x, y); }
    else { run.gain(4, p.x, y); run.emit('heist-tent', p.x, y); }
    for (const q of H.props) if (q.on && Math.abs(q.x - p.x) < P.chain) chain = knock(run, H, q, chain + 1);
    return chain;
  }

  function step(run, h) {
    const H = run.heist; if (!H) return;
    const b = run.body;
    for (const p of H.props) if (!p.on) p.t += h;
    if (H.s !== 'wait') H.t += h;
    if (H.s === 'lost') H.tx += H.tv * h;
    if (H.s === 'won' || H.s === 'lost') { if (H.t > 5) again(run, H); return; }
    if (run.phase !== 'FLYING' || run.over) return;
    const free = !run.held && run.drone.mode !== 'lift';
    if (!H.broke && free && Math.abs(b.x - H.x) < 80 && height(run, H.x) < 330) {
      H.broke = true; run.gain(P.safe, H.x, ground(run, H.x) - 160); run.world.shower(H.x + 200, ground(run, H.x) - 260, 8); run.emit('heist-booth', H.x, ground(run, H.x) - 110);
    }
    if (H.s === 'wait') {
      if (run.terrain.gapAt(H.x, 220)) H.x += 700;                 // bilheteria não fica em cima de ribanceira
      if (height(run, b.x) > P.low) return;                        // alto demais: o assalto espera
      if (b.x > H.x + 900) { H.x = b.x + 1100; H.broke = false; }  // passou por cima sem ver: ela aparece de novo adiante
      if (b.x >= H.x - P.near) go(run, H);
      return;
    }
    if (-b.y > 3500) { H.s = 'wait'; H.t = 0; H.x = b.x + 1100; H.props.length = 0; return; }      // subiu demais: a perseguição recomeça na volta

    // o caminhão nunca some: quem passa voando por cima faz ele acelerar; quem fica para trás o faz esperar
    const lead = H.tx - b.x, high = height(run, b.x) > 260;
    let want = P.speed;
    if (lead < -90 || (high && lead < 320)) want = Math.max(P.speed, b.vx + 280);
    else if (lead > 800) want = clamp(b.vx * 0.5, 120, P.speed);
    H.tv = damp(H.tv, want, 4, h); H.tx += H.tv * h;
    H.cd -= h;
    if (free && H.cd <= 0 && Math.abs(b.x - H.tx) < 140) {
      const up = height(run, H.tx);
      if (up > -20 && up < 240) {
        H.hits++; H.cd = 0.9;
        b.vy = -Math.max(640, Math.abs(b.vy) * 0.6); b.vx = Math.max(b.vx, H.tv) + 170; b.touchT = b.wheelT = 0.2; run.stopT = 0;
        run.gain(P.hit, H.tx, ground(run, H.tx) - 170);
        run.emit('heist-hit', H.tx, ground(run, H.tx) - 90, H.hits);
        if (H.hits >= P.hits) { H.s = 'won'; H.t = 0; run.gain(P.win, H.tx, ground(run, H.tx) - 230); run.loot.gems += 1; run.emit('heist-win', H.tx, ground(run, H.tx) - 100); }
      }
    }
    if (free) for (const p of H.props) if (p.on && Math.abs(b.x - p.x) < SIZE[p.k].w && height(run, p.x) < SIZE[p.k].h + 40) {
      knock(run, H, p, 1);
      if (p.k === 'barrel') { b.vy = Math.min(b.vy, 0) * 0.5 - 880; b.vx = Math.max(b.vx, 160) + 360; b.touchT = b.wheelT = 0.2; }
      else if (p.k === 'tent') { b.vy = -Math.max(720, Math.abs(b.vy)); b.vx += 90; b.touchT = b.wheelT = 0.2; }
      else b.vx *= 0.98;
      run.stopT = 0; break;
    }
    if (H.s === 'chase' && (H.t > P.time)) { H.s = 'lost'; H.t = 0; H.tv = Math.max(H.tv, b.vx) + 500; run.emit('heist-lost', H.tx, ground(run, H.tx) - 120); }
  }

  CCR.heist = { start, step, SIZE, CARTS };
})(typeof globalThis !== 'undefined' ? globalThis : window);
