/* juice.js — as reações do jogo a cada acontecimento da corrida: partículas, som, texto,
   tremor, congelamento e câmera lenta. As regras (run.js) só avisam o que houve; quem
   decide como isso aparece na tela é este arquivo. */
(function (root) {
  'use strict';
  const CCR = root.CCR;
  const { clamp } = CCR.math;
  const INK = CCR.sprites.INK, PI = Math.PI;
  const YELLOW = '#ffc629', CREAM = '#fff1d0', TEAL = '#3fe0cf', PINK = '#ff7ab6', RED = '#ff4a56';
  const SMOKE = ['#ff4f9a', '#ffc629', '#17c3b2', '#7a3df0'];
  /* fumaça da buzina conforme a peça: normal, bronze, ouro e arco-íris brilhante */
  const PUFF = [SMOKE, ['#e08a4a', '#ffd9a0', CREAM], ['#ffc629', '#fff3b0', '#ffe45c'], ['#ff7ad0', '#7de9ff', '#ffe45c', '#b48bff']];

  CCR.juice = g => {
    let emptyAt = -9;
    const { parts, sound } = g;
    const body = () => g.run.body;
    const feet = () => { const b = body(); return [b.x - Math.sin(b.a) * 30, b.y + Math.cos(b.a) * 30]; };
    const seen = (k, n) => { if (g.robot || g.replay.on) return; const s = g.store.data.seen; if (s[k] < (n || 2)) s[k]++; };
    let sparkT = 0, waterT = 0, fizzT = 0, popT = 0, sirenT = 0;

    return {
      /* ---------- ladeira ---------- */
      push(f) { const p = feet(); g.rider.kick(); sound.push(f); parts.dust(p[0] - 18, p[1] - 4, 3 + 4 * f, 'rgba(255,241,208,.9)'); g.shake(0.10 + 0.14 * f); seen('launch'); },
      perfect() {
        const p = feet(); g.rider.kick(); sound.perfect(); g.blink(CREAM, 0.22); g.punch(0.08); g.shake(0.4); g.buzz(25); seen('launch');
        parts.shout('PERFEITO!', 44, YELLOW); parts.sparks(p[0], p[1], 18, PI, 0.7, 760); parts.ring(p[0], p[1] - 20, 10, 130, 0.35, 16, YELLOW); parts.confetti(p[0], p[1] - 10, 12, -PI * 0.75, 0.5, 520);
      },
      'gas-launch'(k) { const p = feet(); sound.hop(); g.rider.impact(300 * k, true); g.shake(0.35 * k); g.buzz(Math.round(14 * k)); parts.dust(p[0], p[1], 9, 'rgba(255,241,208,.95)'); parts.sparks(p[0], p[1], 6, -PI / 2, 0.9, 520); seen('gas'); },
      hop() { const p = feet(); sound.hop(); g.rider.impact(240, true); parts.dust(p[0], p[1], 5, 'rgba(255,241,208,.9)'); },
      launch(v) {
        const b = body(); g.rider.impact(300, true); sound.launch(v); g.shake(0.35); g.punch(0.07); g.buzz(20);
        parts.shout(v > 1500 ? 'FOGUETE!' : 'DECOLOU!', 46, YELLOW); parts.confetti(b.x, b.y, 26, -PI * 0.5, 0.9, 700); parts.smoke(b.x - 20, b.y + 26, 8, PI, 0.5, 320, [CREAM, '#ffd9a0'], 24);
      },
      ramp(x, y) { sound.ramp(); g.punch(0.04); parts.dust(x, y + 24, 8, 'rgba(255,241,208,.9)'); parts.sparks(x, y + 26, 8, PI, 0.6, 520); },

      /* ---------- Turbo Buzina ---------- */
      boost(dx, dy, k = 1) {
        const b = body(), back = Math.atan2(-dy, -dx); g.rider.honk(dx, dy); sound.boost(dx, dy); const puff = PUFF[(g.rider.tiers && g.rider.tiers.horns) || 0]; g.shake(0.3 * k); g.punch(-0.045 * k); g.buzz(Math.round(16 * k)); seen('boost');
        parts.confetti(b.x - dx * 18, b.y - dy * 18, Math.round(24 * k), back, 0.55, 820 * k, false); parts.smoke(b.x - dx * 22, b.y - dy * 22, Math.round(11 * k), back, 0.38, 520 * k, puff, 34); parts.ring(b.x, b.y, 14, 118 * k, 0.3, 14, CREAM);
      },
      /* ---------- evoluções temáticas e Quase Deu Ruim ---------- */
      spring() { sound.boing(); g.shake(0.12); },
      'roof-cannon'(x, y) { sound.cannon(); g.freeze(50); g.shake(0.6); g.punch(0.08); g.buzz([20, 30, 40]); parts.shout('CANHÃO!', 46, YELLOW, 0.9); parts.sparks(x, y, 22, PI, 0.8, 800); parts.smoke(x - 30, y, 14, PI, 0.5, 420, SMOKE, 30); },
      'close-call'(x, y, n) { sound.fanfare(); g.freeze(60); g.slowmo(0.2); g.shake(0.5); g.buzz([30, 40, 60]); g.blink('#ff8a1f', 0.3); parts.shout(`QUASE DEU RUIM! +${n}`, 38, YELLOW, 1.4); parts.ring(x, y, 20, 220, 0.45, 18, RED); },
      empty(dx, dy) {                                                  // o aviso não se repete a cada risco
        const b = body(); g.ui.nudge('horns'); if (dx !== undefined) parts.smoke(b.x - dx * 40, b.y - dy * 40, 5, Math.atan2(-dy, -dx), 0.8, 220, SMOKE, 18);
        if (g.clock - emptyAt < 1) return; emptyAt = g.clock; sound.empty(); g.buzz([40, 30, 40]); g.shake(0.2);
        parts.shout('BUZINA ACABOU!', 40, RED, 1.1); g.blink('#ff2338', 0.25);
      },
      refill(n, x, y) { sound.refill(); parts.text(n > 1 ? `+${n} BUZINAS!` : '+1 BUZINA!', x, y - 40, 26, TEAL, 1.1); parts.twinkle(x, y, 10, 260, TEAL); parts.ring(x, y, 12, 90, 0.3, 10, TEAL); g.ui.nudge('horns'); },

      /* ---------- brindes ---------- */
      gift(kind, n, it) {
        const b = body(); sound.unlockRide(); g.buzz([15, 30, 25]); parts.confetti(it.x, it.y, 30, -PI / 2, PI, 620); parts.ring(it.x, it.y, 14, 150, 0.4, 16, PINK);
        parts.shout(kind === 'horns' ? `PRESENTE: +${n} BUZINA${n > 1 ? 'S' : ''}!` : kind === 'call' ? 'PRESENTE: DRONE!' : `PRESENTE: +${n} ESTRELAS!`, 30, YELLOW, 1.4);
        if (kind === 'horns') g.ui.nudge('horns');
        if (kind === 'call' && !g.robot) { g.ui.refresh(); g.store.data.calls = g.run.calls; g.store.save(); }
      },
      rival() { const b = body(); sound.unlockRide(); g.buzz([20, 30, 40]); parts.shout('DESAFIO VENCIDO!', 38, YELLOW, 1.6); parts.confetti(b.x, b.y - 40, 40, -PI / 2, 1.2, 640); },
      mission(m) { const b = body(); sound.unlockRide(); g.buzz(25); parts.shout(`MISSÃO! +${m.reward}`, 34, TEAL, 1.6); parts.confetti(b.x, b.y - 40, 22, -PI / 2, 1.1, 560); },

      wear() { const b = body(); parts.text('Rodinhas quentes!', b.x, b.y - 100, 24, '#ffb36b', 1.6); sound.hydrant(); },
      tired() { parts.shout('ÚLTIMO FÔLEGO!', 30, '#ffb36b', 1.6); sound.hydrant(); },

      /* ---------- estrelas ---------- */
      star(n, x, y, gold) { sound.star(g.run.streak, gold); parts.twinkle(x, y, gold ? 7 : 3, gold ? 260 : 170, gold ? '#fff3a8' : YELLOW); if (gold) parts.tally(n, body().x, body().y, YELLOW); },
      gain(n, x, y) { parts.text('+' + n, x, y, 22, YELLOW, 0.8); },
      flip(n) { sound.flip(n); parts.shout(n > 2 ? `MORTAL x${n}!` : n === 2 ? 'MORTAL DUPLO!' : 'MORTAL!', 40, PINK); parts.confetti(body().x, body().y - 20, 16, -PI / 2, 1, 560); },

      /* ---------- pista ---------- */
      card(x, y, name) { sound.refill(); parts.ring(x, y, 10, 90, 0.3, 10, YELLOW); parts.shout('CARTA!', 30, YELLOW, 0.8); parts.confetti(x, y, 10, -PI / 2, 2, 420); },
      'ferris-in'() { sound.link(0.4); g.buzz(20); parts.shout('RODA-GIGANTE!', 30, YELLOW, 1); },
      'ferris-out'(x, y) { sound.fling(); g.shake(0.35); g.punch(0.06); parts.shout('LÁ VAI!', 38, PINK, 1); parts.confetti(x, y, 30, -PI / 2, 1.2, 700); },
      'globe-in'() { sound.flame(); g.shake(0.3); g.buzz([30, 40, 30, 40, 30]); parts.shout('GLOBO DA MORTE!', 30, TEAL, 1); },
      'globe-out'(x, y) { sound.cannon(); g.freeze(50); g.shake(0.6); g.punch(0.08); parts.sparks(x, y, 26, -PI / 4, 1.4, 900); parts.ring(x, y, 40, 220, 0.4, 16, YELLOW); },
      cow(x, y, n) { sound.moo(); sound.crash(); g.freeze(45); g.shake(0.4); g.buzz([20, 30, 20]); parts.shout(n > 1 ? `MUUU! x${n}` : 'MUUU!', 40, CREAM, 1); parts.sparks(x, y, 10, -PI / 2, 2, 560); parts.dust(x, y + 30, 8, 'rgba(255,241,208,.9)'); },
      popcorn(x, y, n) {
        sound.corn(); g.freeze(55); g.shake(0.6); g.punch(0.09); g.buzz([25, 20, 35]); g.rider.impact(700, true); parts.corn(x, y - 10, 34, 980); parts.confetti(x, y - 20, 20, -PI / 2, 1.3, 860); parts.ring(x, y, 20, 190, 0.38, 20, YELLOW); parts.smoke(x, y, 7, -PI / 2, 1.4, 320, [CREAM, '#ffe9a0'], 30);
        parts.shout(n > 1 ? `PIPOCA! x${n}` : 'PIPOCA!', 42, YELLOW, 1);
      },
      keg(x, y) {
        g.freeze(70); g.slowmo(0.18); g.rider.impact(800, false); sound.barrel(); g.shake(0.85); g.punch(0.13); g.blink('#ffe9a8', 0.4); g.buzz([30, 30, 50]);
        parts.shout('KABUM!', 52, RED, 1.1); parts.boom(x, y, 1.1); parts.confetti(x, y, 32, -PI / 2, 1.7, 940); parts.corn(x, y, 10, 760);
      },
      lona(x, y) { sound.tramp(1500); sound.fling(); g.rider.impact(560, true); g.freeze(35); g.shake(0.35); g.punch(-0.06); g.buzz(22); parts.shout('ZUUUM!', 42, TEAL, 0.9); parts.ring(x, y - 40, 16, 150, 0.32, 16, CREAM); parts.confetti(x, y - 40, 18, -0.5, 0.4, 1000); parts.smoke(x - 20, y - 20, 6, PI, 0.5, 340, [CREAM, '#ffd9a0'], 24); },
      ouch(x, y) { const b = body(); sound.ouch(); g.rider.impact(620, false); g.freeze(60); g.shake(0.4); g.buzz([15, 15, 15, 15, 15]); parts.shout('AI! AI! AI!', 40, RED, 1); parts.sparks(b.x, y - 20, 10, -PI / 2, 1.2, 520); parts.confetti(b.x, y - 24, 8, -PI / 2, 0.9, 420); },
      snap(x, y) { sound.snap(); g.rider.impact(700, false); g.freeze(70); g.shake(0.5); g.buzz([40, 20, 20]); parts.shout('NHAC!', 46, RED, 1); parts.sparks(x, y - 16, 14, -PI / 2, 1.3, 620); parts.pieces(x, y, ['p-nut', 'p-spring'], body().vx, 620); },
      nails(x, y, n) { sound.crash(); g.freeze(30); g.shake(0.4); g.buzz(18); parts.sparks(x, y, 18, -PI / 2, 1.8, 760); parts.shout(n > 1 ? `ESMAGOU! x${n}` : 'ESMAGOU!', 32, '#ffb36b', 0.8); },
      trap(x, y, n) { sound.crash(); sound.snap(); g.freeze(30); g.shake(0.4); g.buzz(18); parts.pieces(x, y, ['p-spring', 'p-nut', 'p-nut'], 500, 700); parts.shout(n > 1 ? `ESMAGOU! x${n}` : 'ESMAGOU!', 32, '#ffb36b', 0.8); },
      dodge(x, y, horn) { const b = body(); sound.flip(1); parts.shout(horn ? 'POR UM FIO! +1 BUZINA' : 'POR UM FIO!', 32, TEAL, 1); parts.twinkle(b.x, b.y, 10, 300, TEAL); if (horn) g.ui.nudge('horns'); },
      hoop(x, y, horn) { sound.link(1); g.punch(0.06); g.buzz(20); parts.ring(x, y, 40, 210, 0.4, 18, YELLOW); parts.confetti(x, y, 24, -PI / 2, 2.4, 720); parts.shout(horn ? 'NA ARGOLA! +1 BUZINA' : 'NA ARGOLA!', 34, YELLOW, 1); if (horn) g.ui.nudge('horns'); },
      ticket(x, y, n) {
        const b = body(); sound.constel(); g.freeze(90); g.slowmo(0.35); g.blink('#ffd94a', 0.5); g.punch(0.12); g.buzz([30, 30, 30, 30, 60]); parts.ring(x, y, 20, 260, 0.5, 26, YELLOW); parts.confetti(x, y, 44, -PI / 2, PI, 900); parts.firework(x, y - 60, 210, '#ffd94a');
        parts.shout('INGRESSO DOURADO!', 40, YELLOW, 1.9); g.later(0.35, () => parts.shout('TODAS AS ESTRELAS 2x!', 28, CREAM, 1.7)); if (n > 0) parts.tally(n, b.x, b.y, YELLOW); g.ui.nudge('mult');
      },
      'booth-in'() { sound.swirl(); g.shake(0.35); g.buzz([20, 30, 20]); parts.shout('CABINE DA MONGA!', 30, YELLOW, 1); },
      monga(x, y) { sound.roar(); g.shake(0.7); g.buzz([60, 30, 90]); parts.shout('GRRRAAU!', 52, RED, 1); parts.ring(x, y, 20, 230, 0.45, 18, CREAM); },
      'booth-swap'(x, y, id) { sound.perfect(); g.slowmo(0.2); g.rider.set(g.store.data.char, id); g.rider.reset(); g.blink(CREAM, 0.25); g.punch(0.08); parts.shout('TROCOU!', 46, PINK, 1); parts.confetti(x, y, 40, -PI / 2, 1.4, 6); parts.ring(x, y, 12, 140, 0.4, 14, YELLOW); },
      'booth-out'(x, y) { sound.fling(); sound.barrel(); g.freeze(60); g.slowmo(0.45); g.shake(1); g.punch(0.14); g.buzz([40, 20, 70]); parts.sparks(x, y + 20, 26, -PI / 2, 1.6, 860); parts.confetti(x, y, 26, -PI / 2, 1.6, 700); parts.dust(x, y + 30, 16, 'rgba(255,241,208,.95)'); },
      bonk(x, y) { sound.bonk(); g.rider.impact(820, false); g.rider.scatter(0.7); g.freeze(75); g.shake(0.6); g.buzz([50, 20, 20]); parts.shout('PÓIM!', 48, '#c9b8dc', 1); parts.ring(x, y, 14, 140, 0.35, 16, CREAM); parts.twinkle(x, y - 40, 12, 320, YELLOW); parts.dust(x, y + 20, 8, 'rgba(201,184,220,.9)'); },
      'rock-top'(x, y) { sound.bonk(); sound.boing(); g.rider.impact(600, true); g.freeze(35); g.shake(0.4); g.punch(0.08); g.buzz(24); parts.shout('PULOU NA PEDRA!', 36, TEAL, 1); parts.ring(x, y, 16, 160, 0.34, 16, TEAL); parts.dust(x, y, 10, 'rgba(201,184,220,.9)'); },
      rock(x, y, n) { sound.barrel(); g.freeze(45); g.shake(0.6); g.buzz(30); parts.dust(x, y, 18, 'rgba(201,184,220,.95)'); parts.sparks(x, y, 16, -PI / 2, 1.6, 760); parts.shout(n > 1 ? `ESMAGOU! x${n}` : 'ESMAGOU A PEDRA!', 36, '#ffb36b', 0.9); },
      'cart-in'(x, y) { sound.corn(); g.rider.impact(420, true); g.shake(0.35); g.buzz([15, 15, 15]); parts.shout('CARRINHO DOIDO!', 38, YELLOW, 1.1); parts.corn(x, y - 80, 14, 560); },
      'cart-pop'(x, y) { sound.corn(); parts.corn(x, y, 7, 640); parts.dust(x - 30, y + 80, 3, 'rgba(255,241,208,.9)'); g.shake(0.14); },
      'cart-out'(x, y) { sound.barrel(); sound.corn(); g.freeze(60); g.slowmo(0.15); g.shake(0.75); g.punch(0.12); g.buzz([30, 20, 50]); parts.boom(x, y + 40, 0.9); parts.corn(x, y + 20, 40, 1050); parts.confetti(x, y, 26, -PI / 2, 1.3, 900); parts.shout('PIPOCOU!', 50, YELLOW, 1.1); },
      'heist-start'(x, y, k) { sound.moo(); g.shake(0.4); g.buzz([40, 30, 40]); parts.shout('ASSALTO NA BILHETERIA!', 26, RED, 1.5); g.later(0.9, () => parts.shout({ sorvete: 'PEGUE O SORVETE!', churros: 'PEGUE O CHURRO!', algodao: 'PEGUE O ALGODÃO!' }[k] || 'PEGUE O CARRINHO!', 30, YELLOW, 1.3)); },
      /* ---------- ribanceira, furacão e polícia ---------- */
      'gully-in'() { sound.fling(); g.rider.impact(600, false); g.shake(0.35); g.buzz([20, 20, 40]); parts.shout('RIBANCEIRAAA!', 38, RED, 1.1); },
      'gully-net'(x, y) { sound.tramp(1600); g.freeze(40); g.shake(0.5); g.buzz(35); parts.dust(x, y, 12, 'rgba(255,241,208,.9)'); parts.confetti(x, y, 20, -PI / 2, 1, 700); },
      'gully-out'(x, y) { sound.boing(); sound.fling(); g.shake(0.4); g.punch(0.08); parts.shout('A REDE SALVOU!', 34, TEAL, 1.1); parts.ring(x, y, 16, 170, 0.35, 16, CREAM); },
      'gully-over'(x, y) { sound.perfect(); g.punch(0.06); g.buzz(20); parts.shout('PULOU A RIBANCEIRA!', 28, YELLOW, 1.1); parts.confetti(x, y, 22, -PI / 2, 1.2, 640); },
      weather(k) {
        const D = CCR.CFG.WEATHER[k], col = { soda: '#ff9a5a', dust: '#ffcf7a', hail: YELLOW, fog: PINK }[k];
        sound.gust(); g.shake(0.25); g.buzz([15, 25, 15]); parts.shout(`${D.name} À VISTA!`, 32, col, 1.6); g.later(0.5, () => parts.shout(D.sub, 20, CREAM, 1.4));
      },
      'weather-in'(k, x, y) {
        sound.gust(); g.rider.impact(500, true); g.shake(0.4); g.punch(0.08); parts.shout('TOQUE E RISQUE!', 34, CREAM, 1.4); g.later(0.5, () => parts.shout('faça manobras', 20, CREAM, 1.4));
        if (k === 'soda') { sound.hydrant(); parts.water(x, y + 20, 22, -PI / 2, 1.6, 640); }
        else if (k === 'dust') parts.dust(x, y, 16, 'rgba(224,164,88,.9)');
        else parts.confetti(x, y, 20, PI, 1.2, 600);
      },
      'hail-pop'(x, y) { sound.corn(); g.rider.impact(300, true); g.buzz(12); parts.corn(x, y, 8, 420); },
      dodge(x, y, n) { sound.tap(); g.buzz(10); g.rider.impact(220, true); parts.ring(x, y, 10, 70, 0.25, 8, CREAM); if (n % 5 === 1) parts.shout('RISQUE PARA FUGIR!', 28, YELLOW, 1.2); },
      'stream-trick'(n, x, y, combo) {
        const T = [['PIRUETA!', TEAL], ['OLÉ!', YELLOW], ['MORTAL DUPLO!', PINK], ['MORTAL DE COSTAS!', '#7de9ff']][n];
        sound.gust(); sound.perfect(); g.buzz(14); if (n === 1) g.rider.honk(0.8, -0.5); parts.text(combo > 1 ? `${T[0]} x${combo}` : T[0], x, y - 110, 30, T[1], 0.8); parts.confetti(x, y, 14, -PI / 2, PI, 520);
      },
      'stream-hit'(k, x, y) {
        const H = { vaca: ['MUUU!', 'moo'], piano: ['PLIM PLOM!', 'fanfare'], privada: ['TCHUÁ!', 'hydrant'], galinha: ['CÓ CÓ CÓ!', 'boing'], cama: ['PÓIM!', 'boing'], dentadura: ['AI!', 'snap'] }[k];
        sound[H[1]](); if (k === 'cama') sound.tramp(1500); g.freeze(45); g.shake(0.45); g.buzz([20, 20, 30]); g.rider.impact(640, k !== 'dentadura'); parts.shout(H[0], 40, k === 'dentadura' ? RED : CREAM, 0.9);
        parts.confetti(x, y, 24, -PI / 2, PI, 760); if (k === 'privada') parts.water(x, y, 20, 0, 1, 700); if (k === 'piano') parts.sparks(x, y, 22, -PI / 2, PI, 700);
      },
      'stream-bonus'(k, x, y) { sound.perfect(); g.punch(0.06); parts.shout('ÍMÃ DE CIRCO!', 34, YELLOW, 1.1); parts.ring(x, y, 20, 220, 0.45, 16, YELLOW); },
      surf(x, y, n) { sound.constel(); g.blink('#7de9ff', 0.3); g.punch(0.1); g.buzz([30, 30, 60]); parts.shout(`VOOU LONGE! +${n}`, 34, '#7de9ff', 1.5); parts.confetti(x, y, 44, -PI / 2, PI, 900); },
      'heist-back'() { sound.moo(); parts.shout('LÁ VAI ELE!', 32, YELLOW, 1); },
      'twister-see'(k) { sound.gust(); sound.siren(); g.shake(0.35); g.buzz([30, 30, 30, 30]); parts.shout('FURACÃO CATARINA!', 32, k.color, 1.5); g.later(0.6, () => parts.shout('NÃO TEM COMO FUGIR!', 26, CREAM, 1.4)); },
      'twister-in'(k) { sound.swirl(); sound.gust(); g.shake(0.6); g.rider.impact(700, false); g.buzz([20, 15, 20, 15, 20, 15, 40]); parts.shout('CATARINA PEGOU!', 38, k.color, 1.2); },
      'twister-out'(x, y) { sound.fling(); sound.barrel(); g.freeze(55); g.shake(0.8); g.punch(0.12); g.buzz([30, 20, 60]); parts.shout('PARA OS PLANETAS!', 34, TEAL, 1.3); parts.confetti(x, y, 46, -PI / 3, 1.6, 1000); parts.ring(x, y, 20, 240, 0.42, 22, CREAM); },
      'police-start'(k) { sirenT = 0; g.shake(0.3); g.buzz([30, 30, 30, 30]); parts.shout({ heli: 'HELICÓPTERO! FUJA!', ship: 'NAVE DA POLÍCIA!' }[k] || 'POLÍCIA! FUJA!', k === 'car' ? 36 : 30, '#7db0ff', 1.5); },
      'police-swap'(k) { g.shake(0.2); g.buzz([20, 20, 20]); parts.shout(k === 'ship' ? 'NAVE DA POLÍCIA!' : 'HELICÓPTERO! FUJA!', 30, '#7db0ff', 1.3); },
      'police-near'() { sound.siren(); g.shake(0.2); g.buzz([25, 20, 25]); },
      'police-away'(x, y, n) { sound.perfect(); g.punch(0.06); parts.shout(`DESPISTOU! +${n}`, 36, YELLOW, 1.3); parts.confetti(x, y, 26, -PI / 2, 1.4, 700); },
      busted(x, y) { sound.siren(); sound.crash(); g.freeze(80); g.slowmo(0.3); g.shake(0.8); g.blink('#7db0ff', 0.45); g.buzz([60, 40, 120]); parts.clear(); parts.shout('PRESO!', 62, '#7db0ff', 1.8); parts.ring(x, y, 20, 200, 0.4, 20, CREAM); },
      'heist-booth'(x, y) { sound.crash(); sound.perfect(); g.shake(0.35); g.freeze(35); parts.confetti(x, y, 36, -PI / 2, 1.4, 760); parts.shout('COFRE ABERTO!', 30, YELLOW, 1); },
      'heist-hit'(x, y, n) { sound.crash(); sound.barrel(); g.freeze(60); g.shake(0.7); g.punch(0.1); g.buzz([30, 30, 60]); parts.sparks(x, y, 24, -PI / 2, 1.8, 820); parts.shout(`PÁ! ${n}/3`, 44, CREAM, 0.9); parts.ring(x, y, 16, 170, 0.35, 18, PINK); },
      'heist-win'(x, y) { sound.barrel(); sound.constel(); g.freeze(90); g.slowmo(0.4); g.shake(1); g.punch(0.14); g.blink('#ffd94a', 0.4); g.buzz([40, 30, 90]); parts.confetti(x, y, 60, -PI / 2, PI, 900); parts.shout('DINHEIRO RECUPERADO!', 28, YELLOW, 1.8); },
      'heist-lost'(x, y) { sound.fling(); parts.shout('ELE FUGIU!', 34, '#c9b8dc', 1.2); },
      'heist-pin'(x, y, n) { sound.crash(); g.shake(0.25); parts.sparks(x, y, 8, -PI / 2, 1.6, 560); if (n > 1) parts.shout(`STRIKE! x${n}`, 30, CREAM, 0.7); },
      'heist-boom'(x, y) { sound.barrel(); g.freeze(55); g.shake(0.75); g.punch(0.1); g.blink('#ffe9a8', 0.3); parts.sparks(x, y, 28, -PI / 2, 2.4, 900); parts.ring(x, y, 20, 220, 0.4, 20, YELLOW); },
      'heist-tent'(x, y) { sound.tramp(1400); g.shake(0.3); parts.confetti(x, y, 22, -PI / 2, 1.3, 620); },
      wind(x, y, k) { sound.gust(); g.shake(0.35); g.buzz([15, 25, 15]); if (g.run.windSaid) return; g.run.windSaid = true; parts.shout(k.name + '!', 28, k.color, 1.6); },
      'wind-pass'(x, y) { sound.gust(); g.shake(0.3); g.punch(0.06); parts.shout('FUROU O VENTO!', 32, TEAL, 1.1); parts.ring(x, y, 20, 200, 0.4, 14, CREAM); },
      fan(x, y) { sound.gust(); g.rider.impact(300, true); g.shake(0.25); g.punch(-0.05); g.buzz(20); parts.shout('FUUUUM!', 42, '#c9f1ff', 1); parts.confetti(x, y - 40, 40, -PI / 2, 0.35, 1200); parts.smoke(x, y - 30, 8, -PI / 2, 0.4, 620, ['#ffffff', '#c9f1ff'], 26); },
      'swirl-in'() { sound.swirl(); g.shake(0.4); g.buzz([15, 20, 15, 20, 15]); g.rider.impact(560, false); parts.shout('REDEMOINHO!', 40, PINK, 1); },
      'swirl-out'(x, y) { sound.fling(); g.freeze(45); g.shake(0.6); g.punch(0.1); g.buzz([30, 20, 40]); parts.shout('UUUÔÔÔ!', 46, TEAL, 1); parts.confetti(x, y, 34, -PI / 4, 1.2, 1000); parts.ring(x, y, 20, 180, 0.36, 18, CREAM); parts.pieces(x, y, ['p-nut', 'p-spring', 'p-nut'], 600, 700); },
      crest(x, y) { parts.dust(x, y - 4, 6, 'rgba(255,241,208,.9)'); g.rider.impact(200, true); },
      break(x, y, hit) {
        const v = g.run.veh.id, W = v === 'monociclo' ? ['p-wheel'] : ['p-wheel', 'p-wheel'], b = body();
        if (v !== 'patins') g.rider.scatter(0.85);
        parts.pieces(x, y, W.concat(v === 'skate' || v === 'snowboard' ? ['p-board'] : [], ['p-horn', 'p-nut', 'p-nut', 'p-spring']), b.vx, 520 + hit * 0.35); parts.confetti(x, y - 10, 18, -PI / 2, 1.3, 700);
        sound.rattle(); g.freeze(40); g.buzz([20, 20, 20]); if (hit <= 900) parts.shout('CRÁS!', 40, '#ffb36b', 0.8);
      },
      fence(x, y, n) { sound.crash(); g.freeze(25); g.shake(0.3); g.buzz(14); parts.sparks(x, y, 12, -PI / 2, 1.8, 620); parts.dust(x, y + 30, 10, 'rgba(233,190,130,.9)'); if (n > 1) parts.shout(`CRAC! x${n}`, 30, '#ffb36b', 0.8); },
      crates(x, y, n) { sound.crash(); g.freeze(30); g.shake(0.35); g.buzz(16); parts.confetti(x, y, 14, -PI / 2, 1.6, 520); parts.dust(x, y + 30, 12, 'rgba(233,190,130,.9)'); if (n > 1) parts.shout(`CRAC! x${n}`, 30, '#ffb36b', 0.8); },
      'hydrant-in'() { sound.plug(); g.rider.impact(420, false); g.shake(0.2); g.buzz([12, 30, 12, 30, 12]); parts.shout('GLUB… GLUB…', 32, '#c9f1ff', 0.8); },
      'hydrant-burst'(x, y) { const b = body(); sound.hydrant(); g.rider.honk(0, -1); g.rider.impact(500, true); g.shake(0.45); g.punch(0.07); g.buzz(35); parts.shout('CHUÁÁ!', 44, TEAL, 0.9); parts.water(x, y + 40, 26, -PI / 2, 1.2, 900); parts.ring(b.x, y + 34, 12, 120, 0.32, 14, '#c9f1ff'); },
      'hydrant-choke'(x, y) { sound.choke(); g.rider.impact(300, false); parts.text('cof! cof!', x + 40, y - 50, 24, '#c9f1ff', 0.4); },
      'hydrant-out'(x, y) { sound.fling(); sound.boing(); g.freeze(40); g.shake(0.55); g.punch(0.1); g.buzz([20, 20, 40]); parts.shout('PTUUU!', 48, TEAL, 1); parts.water(x, y + 34, 24, -PI / 2, 0.9, 1100); parts.ring(x, y + 30, 14, 130, 0.35, 14, '#c9f1ff'); parts.sparks(x, y + 30, 16, -PI / 2, 0.9, 640); },
      boing(x, y) { sound.boing(); g.rider.boing(); parts.dust(x, y - 4, 6, 'rgba(255,241,208,.9)'); parts.ring(x, y - 6, 8, 60, 0.22, 7, CREAM); g.shake(0.12); },
      land(hit, wheels, x) {
        const k = clamp(hit / 1200, 0, 1), y = g.run.terrain.height(x); g.rider.impact(hit, wheels); sound.land(hit, wheels); g.shake(0.15 + 0.6 * k); if (hit > 420) g.punch(0.03 + 0.07 * k);
        parts.dust(x, y - 6, 4 + 10 * k, 'rgba(255,241,208,.92)'); if (wheels) parts.sparks(x, y - 4, 4 + 9 * k, PI, 0.6, 480 + 300 * k);
        if (hit > 900) { g.freeze(45); g.buzz(18); parts.ring(x, y, 10, 150, 0.32, 13, CREAM); if (wheels) parts.shout('MEGA BOUNCE!', 42, TEAL); }
      },
      mud(x, y) { sound.mud(); parts.mud(x, y - 6, 16); parts.text('Eca!', x, y - 90, 24, '#e0a877', 0.7); g.shake(0.2); },
      hydrant(x, y) { parts.water(x, y + 20, 8, -PI / 2, 1.3, 360); },
      tramp(x, y, kick) {
        const mega = kick > 1250; g.rider.impact(700, true); sound.tramp(kick); g.freeze(mega ? 60 : 35); g.shake(mega ? 0.5 : 0.3); g.punch(0.08); g.buzz(18);
        parts.shout(mega ? 'MEGA BOUNCE!' : 'BOING!', 44, TEAL); parts.ring(x, y - 26, 20, 190, 0.4, 18, TEAL); parts.confetti(x, y - 30, 16, -PI / 2, 0.7, 760);
      },
      barrel(x, y) {
        g.freeze(90); g.slowmo(0.3); g.rider.impact(900, false); sound.barrel(); g.shake(1); g.punch(0.16); g.blink('#ffe9a8', 0.55); g.buzz([30, 30, 60]);
        parts.shout('KABUM!', 58, RED, 1.3); parts.boom(x, y - 12, 1.25); parts.confetti(x, y - 20, 24, -PI / 2, 1.2, 900);
      },
      cone(x, y) { sound.cone(); g.shake(0.22); g.rider.impact(320, false); parts.sparks(x, y, 6, -PI / 2, 1, 420); parts.dust(x, y + 18, 4, 'rgba(255,241,208,.9)'); },
      barricade(x, y) { sound.crash(); g.shake(0.45); g.freeze(30); g.rider.impact(560, false); parts.sparks(x, y, 10, -PI / 2, 1.1, 560); parts.dust(x, y + 18, 9, 'rgba(255,241,208,.9)'); parts.text('Ai!', x, y - 70, 28, RED, 0.7); },
      smash(x, y) { sound.crash(); g.shake(0.3); parts.sparks(x, y, 12, -0.6, 0.8, 760); parts.dust(x, y + 18, 7, 'rgba(255,241,208,.9)'); },

      /* ---------- Super Drone ---------- */
      'drone-spawn'() { sound.droneNear(); },
      'drone-wink'() { sound.droneNear(); parts.shout('LÁ VEM ELE!', 38, TEAL, 1); seen('drone'); },
      'drone-call'() { sound.droneNear(); parts.shout('DRONE A CAMINHO!', 34, TEAL); g.ui.refresh(); g.store.data.calls = g.run.calls; g.store.save(); },
      grab() {
        const b = body(); sound.grab(); g.freeze(120); g.blink('#b8fbff', 0.4); g.punch(0.12); g.shake(0.6); g.buzz([20, 40, 60]);
        parts.shout('SUPER DRONE!', 48, TEAL, 1.5); parts.ring(b.x, b.y - 60, 20, 220, 0.45, 16, '#29e6ff'); parts.ring(b.x, b.y - 60, 10, 160, 0.4, 12, '#ff4fb0');
      },
      boom(x, y) {
        sound.boom(); g.freeze(90); g.blink('#ffffff', 0.6); g.shake(1); g.punch(-0.1); g.buzz([40, 30, 80]);
        parts.boom(x, y, 1.5); parts.confetti(x, y, 40, -PI / 2, PI, 900);
        const cols = [YELLOW, PINK, TEAL, RED, '#a77bff'];
        for (let i = 0; i < 6; i++) g.later(0.12 + i * 0.17, () => { const b = body(); parts.firework(b.x + (Math.random() - 0.5) * 760, b.y - 80 - Math.random() * 480, 170 + Math.random() * 90, cols[i % 5]); if (i % 2) sound.firework(0); });
        parts.shout('ESPAÇO SIDERAAAL!', 44, '#c9b5ff', 2);
      },

      /* ---------- pinball espacial ---------- */
      planet(p, nx, ny) {
        const n = g.run.combo, neon = CCR.PLANETS[p.type].neon, x = p.x + nx * p.r, y = p.y + ny * p.r; seen('space', 3);
        g.rider.impact(620, true); g.rider.honk(nx, ny); sound.planet(n, p.type); g.freeze(45); g.shake(0.4); g.punch(0.06); g.buzz(16);
        parts.ring(x, y, 16, 190, 0.45, 20, neon); parts.ring(x, y, 10, 120, 0.32, 10, '#ffffff'); parts.sparks(x, y, 12, Math.atan2(ny, nx), 1, 760, neon); parts.twinkle(x, y, 8, 420);
        if (n > 1) parts.shout(`COMBO x${n}!`, 36 + Math.min(16, n * 1.5), n > 6 ? RED : n > 3 ? PINK : YELLOW, 1); else parts.shout('BOING!', 40, TEAL, 1);
      },
      mult(m) { sound.mult(m); g.blink(m > 3 ? '#ffd94a' : '#c9b5ff', 0.25); g.later(0.12, () => parts.shout(`ESTRELAS ${m}x!`, 34, CREAM, 1.2)); g.ui.nudge('mult'); },
      reentry(horns) {
        const b = body(); sound.reentry(); g.shake(0.4); g.punch(-0.05); parts.shout('DE VOLTA À TERRA!', 36, '#ffb36b', 1.6); parts.ring(b.x, b.y, 20, 200, 0.45, 16, '#ff9d58');
        if (horns > 0) { parts.text(horns > 1 ? `+${horns} BUZINAS!` : '+1 BUZINA!', b.x, b.y - 70, 26, TEAL, 1.2); g.ui.nudge('horns'); }
      },

      /* ---------- circo ---------- */
      'cannon-in'() { const b = body(); sound.fuse(); g.rider.impact(420, true); g.shake(0.42); g.buzz(30); parts.dust(b.x, b.y, 5, 'rgba(255,241,208,.9)'); },
      /* tiro na faixa dourada: câmera lenta curta, estouro de confete e o acerto seguido em número */
      'cannon-gold'(n) {
        const b = body(), a = Math.atan2(b.vy, b.vx); sound.perfect(); g.slowmo(0.22); g.blink('#ffe45c', 0.4); g.punch(0.1); g.buzz([20, 20, 60]);
        parts.shout(n > 1 ? `NA MOSCA x${n}!` : 'NA MOSCA!', 48, YELLOW, 1.2); parts.confetti(b.x, b.y, 40, a, 0.8, 900); parts.ring(b.x, b.y, 20, 230, 0.5, 20, YELLOW); parts.ring(b.x, b.y, 10, 150, 0.4, 12, PINK); g.ui.nudge('horns');
      },
      /* risco solto na faixa dourada */
      'swipe-gold'() { const b = body(); sound.perfect(); g.blink('#ffe45c', 0.22); g.punch(0.06); g.buzz(25); parts.shout('PERFEITO!', 40, YELLOW); parts.ring(b.x, b.y, 16, 160, 0.4, 14, YELLOW); },
      'cannon-out'() {
        seen('cannon', 3);
        const b = body(), a = Math.atan2(b.vy, b.vx); sound.cannon(); g.rider.honk(0.7, -0.7); g.shake(0.95); g.punch(0.12); g.freeze(35); g.blink('#ffe9a8', 0.35); g.buzz([40, 20, 30]);
        parts.shout('BUM!', 54, YELLOW, 1.1); parts.ring(b.x, b.y, 16, 190, 0.36, 24, CREAM); parts.smoke(b.x, b.y, 16, a, 0.5, 640, [CREAM, '#cbb8dd', '#8a6fa8'], 40); parts.smoke(b.x - 90, b.y + 90, 8, a + PI, 0.8, 260, ['#cbb8dd', '#8a6fa8'], 30);
        parts.confetti(b.x, b.y, 34, a, 0.42, 1150); parts.sparks(b.x, b.y, 14, a, 0.5, 900);
      },
      'trapeze-in'() { sound.swing(); g.rider.impact(260, true); g.punch(0.05); g.buzz(18); parts.shout('ALÊ-HOP!', 40, TEAL, 0.9); },
      'trapeze-out'() { const b = body(), a = Math.atan2(b.vy, b.vx); sound.fling(); g.rider.honk(0.8, -0.6); g.shake(0.3); g.punch(0.06); g.buzz(20); parts.confetti(b.x, b.y, 24, a + PI, 0.7, 620); parts.ring(b.x, b.y, 14, 130, 0.32, 14, TEAL); parts.twinkle(b.x, b.y, 8, 300); },
      ring(it) {
        const b = body(); sound.flame(); g.shake(0.4); g.punch(0.08); g.blink('#ff9d3d', 0.3); g.buzz(28); parts.shout('EM CHAMAS! 2x', 42, '#ff9d3d', 1.3); parts.ring(it.x, it.y, 60, 230, 0.42, 22, '#ff7a1f'); parts.ring(it.x, it.y, 40, 160, 0.34, 12, YELLOW);
        for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; parts.fire(it.x + Math.cos(a) * 34, it.y + Math.sin(a) * 80, b.vx * 0.3 + Math.cos(a) * 160, b.vy * 0.3 + Math.sin(a) * 160, 26); } g.ui.nudge('mult');
      },
      junk(x, y) { sound.cone(); g.shake(0.2); g.rider.impact(300, false); parts.sparks(x, y, 9, -PI / 2, 3, 460); },
      sat(x, y) { sound.crash(); sound.boost(0, -1); g.freeze(35); g.shake(0.35); g.rider.impact(560, true); g.buzz(18); parts.shout('SATÉLITE!', 30, TEAL, 1); parts.ring(x, y, 16, 150, 0.4, 14, TEAL); parts.sparks(x, y, 14, -PI / 2, 3, 700); },
      comet(x, y) { const b = body(); sound.comet(); g.freeze(40); g.shake(0.45); g.punch(0.09); g.rider.impact(600, true); g.blink('#7de9ff', 0.3); g.buzz([20, 20, 50]); parts.shout('CARONA NO COMETA!', 36, '#7de9ff', 1.2); parts.ring(x, y, 18, 210, 0.45, 20, '#7de9ff'); parts.confetti(b.x, b.y, 26, PI / 2, 0.6, 700); parts.twinkle(x, y, 14, 460, '#d6fff8'); },
      'hole-in'(x, y) { sound.hole(); g.shake(0.4); g.punch(0.12); g.rider.impact(500, false); g.buzz([15, 25, 15, 25, 15, 25, 40]); parts.shout('SUGADO!', 42, '#b48bff', 1); parts.ring(x, y, 220, 20, 0.6, 14, '#b48bff'); },
      'hole-out'(x, y) { sound.hole(true); g.freeze(60); g.slowmo(0.15); g.shake(0.8); g.punch(-0.1); g.blink('#b48bff', 0.4); g.buzz([40, 20, 60]); parts.shout('CUSPIDO!', 50, YELLOW, 1.2); parts.ring(x, y, 20, 280, 0.5, 26, '#ff7ad0'); parts.ring(x, y, 10, 180, 0.4, 14, '#7de9ff'); parts.sparks(x, y, 20, -PI / 2, 2.4, 900); },
      party(x, y) { sound.constel(); sound.corn(); g.freeze(40); g.slowmo(0.2); g.blink('#ff7ad0', 0.3); g.buzz([20, 20, 20, 20, 40]); parts.shout('CHUVA DE CONFETE!', 38, PINK, 1.4); parts.confetti(x, y, 50, -PI / 2, PI, 950); for (let i = 1; i < 6; i++) g.later(i * 0.18, () => { const b = body(); parts.confetti(b.x + (Math.random() - 0.5) * 700, b.y - 420, 16, PI / 2, 0.8, 380); }); },
      meteor(x, y) { sound.barrel(); g.freeze(45); g.shake(0.55); g.punch(0.07); g.rider.impact(700, true); g.buzz([20, 20, 30]); parts.shout('CAOS!', 40, '#ff6a2b', 1.1); parts.ring(x, y, 20, 190, 0.4, 20, '#ff6a2b'); parts.smoke(x, y, 8, -PI / 2, 2, 260, ['#8a6fa8', '#ff9a4a'], 26); },
      gold() { sound.constel(); parts.shout('CANHÃO DOURADO!', 30, '#ffc629', 1.4); },
      sos() { sound.empty(); g.buzz([60, 40, 60]); },
      rescue() { sound.fanfare(); parts.shout('AGUENTA AÍ!', 38, TEAL, 1.3); g.buzz(30); },
      galaxy() { sound.fanfare(); g.cam.snap = true; g.flash = 1; g.shake(0.7); g.buzz([30, 20, 60]); parts.clear(); parts.shout('GALÁXIA!', 52, '#ffc629', 1.6); },
      gem(x, y, n) { sound.refill(); parts.ring(x, y, 12, 110, 0.35, 12, TEAL); parts.sparks(x, y, 12, -PI / 2, 3, 620); parts.shout('+' + n, 26, TEAL, 0.7); },
      'galaxy-end'(n) { sound.reentry(); g.cam.snap = true; g.flash = 1; parts.clear(); parts.shout(n > 0 ? 'DE VOLTA! +' + n : 'DE VOLTA!', 36, '#ffc629', 1.6); },
      'ring-end'() { const b = body(); parts.smoke(b.x, b.y, 6, -PI / 2, 0.8, 160, ['#8a6fa8', '#cbb8dd'], 22); },
      tent(x, y, kick) { const b = body(); sound.tent(kick); g.rider.impact(700, true); g.shake(0.5); g.punch(-0.06); g.buzz([25, 15, 35]); parts.shout('RUMO ÀS NUVENS!', 38, TEAL, 1.3); parts.ring(x, y - 130, 20, 200, 0.4, 20, TEAL); parts.confetti(b.x, b.y, 32, -PI / 2, 0.55, 1000); parts.dust(x, y - 6, 10, 'rgba(255,241,208,.92)'); },

      /* ---------- constelações ---------- */
      link(k, p) { sound.link(k.got / k.pts.length); parts.ring(p.x, p.y, 8, 62, 0.3, 8, k.col); parts.twinkle(p.x, p.y, 3, 160, k.col); },
      constel(k, n) {
        sound.constel(); g.blink(k.col, 0.3); g.shake(0.45); g.punch(0.1); g.freeze(60); g.buzz([30, 30, 60]); parts.shout(`${k.label}! +${n}`, 46, k.col, 1.8);
        for (const p of k.pts) parts.twinkle(p.x, p.y, 3, 260, k.col); parts.firework(k.x, k.y, 220, k.col); g.later(0.3, () => parts.firework(k.x - k.w / 3, k.y - 60, 170, '#ffffff')); g.later(0.5, () => parts.firework(k.x + k.w / 3, k.y - 40, 170, YELLOW));
      },

      /* ---------- mudanças de fase e fim ---------- */
      phase(p) { if (g.inRun) g.go(p); },
      end(s) {
        g.wins = g.records(s); const big = g.wins.distance && s.distance > 0, b = body(); g.endT = 0;
        if (big) { sound.fanfare(); parts.shout('NOVO RECORDE!', 46, YELLOW, 1.6); for (let i = 0; i < 4; i++) g.later(i * 0.22, () => parts.confetti(b.x + (i - 1.5) * 90, b.y - 20, 26, -PI / 2, 0.6, 900)); }
        else sound.stop();
      },

      /* ---------- efeitos contínuos ---------- */
      flow(dt, hot) {
        const r = g.run, b = r.body, p = feet(), sp = b.speed; if (!g.inRun) return;
        if (r.police && r.police.s === 'chase' && (sirenT -= dt) <= 0) { sirenT = 1.7; sound.siren(); }
        if (r.police && r.police.beam && r.police.s === 'chase' && Math.random() < dt * 20) parts.twinkle(b.x, b.y, 2, 90, PINK);
        sparkT -= dt; waterT -= dt; parts.follow(b.x, b.y);
        if (b.touchT < 0.04 && sp > 780 && sparkT <= 0) { sparkT = 0.05; parts.sparks(p[0] - 16, p[1] - 3, 2, PI, 0.4, 420); if (Math.random() < 0.3) parts.dust(p[0] - 20, p[1] - 4, 1, 'rgba(255,241,208,.8)'); }
        if (r.wear > 0.3 && b.touchT < 0.06 && sp > 60 && Math.random() < dt * 26 * r.wear) parts.smoke(p[0], p[1] - 4, 1, -PI / 2, 0.7, 120, ['#8a6fa8', '#b9a6cf'], 18);
        if (r.jetT > 0.2 && waterT <= 0) { waterT = 0.03; parts.water(b.x, b.y + 24, 3, -PI / 2, 1.2, 420); }
        if (r.veh.id === 'snowboard' && !r.over && sp > 300 && Math.random() < dt * 40) parts.fire(b.x - Math.cos(b.a) * 44, b.y - Math.sin(b.a) * 44 + 16, b.vx * 0.3 - Math.cos(b.a) * 200, b.vy * 0.3 - Math.sin(b.a) * 200, 9);
        if (hot > 0.15 && Math.random() < dt * 60 * hot) parts.fire(b.x + (Math.random() - 0.5) * 60, b.y - 30, b.vx * 0.4, b.vy * 0.4 - 200, 20);
        const d = r.drone;
        if (d.mode === 'lift' && d.t > 0.6) { for (const s of [-150, 150]) if (Math.random() < dt * 45) parts.fire(d.x + s, d.y + 20, 0, d.vy * 0.35 + 500, 22); if (Math.random() < dt * 14) parts.add('spark', d.x + (Math.random() - 0.5) * 900, d.y - 900, 0, d.vy * -0.1, 0.4, 3, 0, 'rgba(255,255,255,.8)', 0, 0); }
        if (g.state === 'SPACE_PINBALL' && Math.random() < dt * 22) parts.twinkle(b.x, b.y, 1, 60);
        if (g.run.gassing) {                                // dedo no chão: poeira e faíscas
          const T = g.run.themes, back = Math.atan2(-b.vy, -b.vx || -1); fizzT -= dt; popT -= dt;
          if (T.mentos) {                                   // jato de refrigerante, no lugar da pipoca
            if (fizzT <= 0) { fizzT = 0.04; parts.water(p[0] - 34, p[1] - 14, 4, back - 0.25, 0.4, 620); parts.smoke(p[0] - 40, p[1] - 16, 1, back - 0.3, 0.3, 420, ['#ffffff', '#8fe6ff'], 22); }
            if (popT <= 0) { popT = 0.55; sound.hydrant(); }
          } else if (T.popcorn) {
            if (fizzT <= 0) { fizzT = 0.14; parts.corn(p[0] - 36, p[1] - 16, 2, 320); }
            if (popT <= 0) { popT = 0.75; sound.corn(); }
          }
          seen('gas', 2);
          if (Math.random() < dt * 40) { const p = feet(); parts.dust(p[0] - 26, p[1] - 3, 2, 'rgba(255,241,208,.9)'); if (Math.random() < 0.5) parts.sparks(p[0] - 20, p[1], 2, PI, 0.5, 420); }
        }
        if (g.run.held && g.run.held.k === 'globe' && Math.random() < dt * 90) { const p = feet(); parts.sparks(p[0], p[1], 2, Math.random() * PI * 2, 0.8, 520); }
        if (r.held && r.held.k === 'hydrant' && waterT <= 0) {      // esguicha pelos lados enquanto está entupido, e chove lá de cima depois
          waterT = 0.03; const H = r.held;
          if (!H.burst) { const y = r.terrain.base(H.it.x) - 34; parts.water(H.it.x + 20, y, 1, 0, 0.35, 420); parts.water(H.it.x - 20, y, 1, PI, 0.35, 420); } else parts.water(b.x, b.y + 32, 2, -PI / 2, 1.5, 420);
        }
        const run = g.run;                                  // jato enquanto o impulso longo ainda empurra
        if (run.thrustT > 0 && !run.held && Math.random() < dt * 45) { const back = Math.atan2(-run.ty, -run.tx); parts.smoke(b.x + Math.cos(back) * 30, b.y + Math.sin(back) * 30, 1, back, 0.3, 360, SMOKE, 24); }
      }
    };
  };
  void INK;
})(typeof globalThis !== 'undefined' ? globalThis : window);
