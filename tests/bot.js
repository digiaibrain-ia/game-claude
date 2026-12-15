/* tests/bot.js — robô que roda DENTRO da página (injetado pelos testes). Usa só a API pública do jogo
   (__game): mira, atira, aciona palhetas e avança o tempo. Nunca altera regras. */
window.__bot = (() => {
  const g = () => window.__game;
  const DT = 1 / 60;

  /* Mira: testa vários ângulos com a trajetória prevista e prefere o que acerta primeiro um laranja. */
  function chooseAim() {
    const G = g();
    let best = null;
    for (let k = 0; k <= 80; k++) {
      const a = 0.17 + (Math.PI - 0.34) * k / 80;
      G.aim = a;
      const pts = G.predict();
      if (!pts.length) continue;
      const last = pts[pts.length - 1];
      let near = null, nd = 1e9;
      for (const p of G.pegs) {
        if (p.cleared || p.hit) continue;
        const d = Math.hypot(p.x - last[0], p.y - last[1]);
        if (d < nd) { nd = d; near = p; }
      }
      if (!near || nd > 40) continue;
      const s = (near.type === 'orange' ? 3 : near.type === 'green' ? 2 : near.purple ? 1.5 : 0) + Math.random() * 0.5;
      if (!best || s > best.s) best = { a, s };
    }
    G.aim = best ? best.a : Math.PI / 2;
  }

  /* Palhetas: sobe a do lado da bola quando ela desce perto delas (bola no ar, na rampa ou presa não conta). */
  function autoFlip() {
    const G = g();
    let L = false, R = false;
    for (const b of G.balls) {
      if (b.air || b.track || b.hold) continue;
      if (b.vy > 0 && b.y > 470 && b.y < 575) { if (b.x < 270) L = true; else R = true; }
    }
    G.keyL = L; G.keyR = R;
  }

  function hasNaN() { return g().balls.some(b => !isFinite(b.x) || !isFinite(b.y) || !isFinite(b.vx) || !isFinite(b.vy)); }

  /* Joga uma jogada até ela terminar. Devolve segundos simulados, se terminou e se apareceu NaN. */
  function playTurn({ maxSec = 150, flips = 'auto' } = {}) {
    const G = g();
    let n = 0, nan = false;
    const max = Math.round(maxSec / DT);
    while (G.state === 'play' && n < max) {
      if (flips === 'auto') autoFlip();
      else if (flips === 'random' && n % 25 === 0) { G.keyL = Math.random() < 0.5; G.keyR = Math.random() < 0.5; }
      G.update(DT); n++;
      if (hasNaN()) { nan = true; break; }
    }
    G.keyL = G.keyR = false;
    return { sec: n * DT, ended: G.state !== 'play', nan };
  }

  /* Joga a fase inteira com mira inteligente. */
  function playLevel(i, { maxTurns = 40 } = {}) {
    const G = g();
    G.loadLevel(i, 'aim');
    let turns = 0, longest = 0, nan = false, unfinished = 0;
    while (G.state === 'aim' && turns < maxTurns) {
      chooseAim(); G.fire(); turns++;
      const r = playTurn();
      longest = Math.max(longest, r.sec);
      if (r.nan) { nan = true; break; }
      if (!r.ended) { unfinished++; break; }
    }
    return { state: G.state, turns, longest, nan, unfinished, orange: G.orangeDone + '/' + G.orangeTotal, score: G.score };
  }

  /* Jogadas com mira e palhetas aleatórias (teste de robustez). */
  function randomTurns(i, turns) {
    const G = g();
    G.loadLevel(i, 'aim');
    const out = [];
    for (let t = 0; t < turns; t++) {
      if (G.state !== 'aim') G.loadLevel(i, 'aim');
      G.setAim(40 + Math.random() * 460, 300 + Math.random() * 200);
      G.fire();
      out.push(playTurn({ flips: 'random' }));
    }
    return out;
  }

  return { chooseAim, autoFlip, playTurn, playLevel, randomTurns };
})();
