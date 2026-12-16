'use strict';
/* PeggleBoard.js — regras do jogo: pinos, pontuação, multiplicador, turnos, Extreme Fever,
   integração com os elementos de pinball e as rampas. Nada aqui desenha na tela. */

const FEVER_POINTS = [10000, 50000, 100000, 50000, 10000];
const PEG_COLORS = { blue: '#4f86ff', orange: '#ff8a1f', green: '#2fd46b', purple: '#b866ff' };
/* Pontos dos elementos de pinball (alvo e banco de alvos multiplicam pelo multiplicador) */
const AWARD = { drop: 200, bank: 2000, ramp: 300, spin: 25, magnet: 150, portal: 100, cannon: 500, rubber: 10,
  exitkick: 100 };                        // marco B2: kicker de saída abaixo das palhetas
const SAVER_T = 5;                        // marco B2: duração do salva-bola a cada disparo, em s simulados
/* marco B3: vasos com poderes. "gold" e "wheel" resolvem na hora; os demais ficam guardados para o
   próximo disparo (grantPower cuida da diferença). */
const POT_LABEL = { shield: 'ESCUDO', magnet: 'ÍMÃ DE LARANJA', fire: 'BOLA DE FOGO', multiball: 'MULTIBOLA',
  bomb: 'BOMBA', mult2: 'MULTIPLICADOR X2', gold: 'CHUVA DE OURO', wheel: 'RODA DA SORTE' };
const POT_ICON = { shield: 'E', magnet: 'Í', fire: 'F', multiball: 'M', bomb: 'B', mult2: '2', gold: 'O', wheel: 'R' };
const WHEEL_OPTIONS = ['shield', 'magnet', 'fire', 'multiball', 'bomb', 'mult2', 'gold'];
const ORANGE_PULL_ACCEL = 260;             // marco B3: força do vaso "ímã", em px/s²
const BOMB_RADIUS = 95;                    // marco B3: raio do vaso "bomba" a partir do lançador

/* marco B4: recompensas. Moedas por evento (não por pino, pra não inflar/duplicar com o placar). */
const COIN_WIN = 50;                       // toda vitória de fase (repete)
const COIN_FIRST_WIN = 200;                // baú "fase": só na primeira vitória daquela fase
const COIN_PERFECT = 100;                  // baú "desafio": vencer sem perder nenhuma bola, só 1x por fase
const COMBO_CHEST = { 10: 40, 20: 80 };    // baú "combo": acertos seguidos num disparo, só 1x para sempre
const STAR3_SCORE = 100000;                // meta de pontuação pra 3ª estrela (acima do bônus de bolas sobrando)
const DAILY_BASE = 10, DAILY_STEP = 5, DAILY_MAX_STREAK = 7;   // recompensa diária, cresce com a sequência
const WHEEL_PRIZES = [20, 50, 100, 200];   // roleta de prêmios (moedas), 1x por dia

function todayKey(d = new Date()) {        // data civil do aparelho, AAAA-MM-DD
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function isNextDay(prevKey, todayStr) {    // prevKey é "ontem" de todayStr? (sequência diária)
  const p = new Date(prevKey + 'T00:00:00'), t = new Date(todayStr + 'T00:00:00');
  return Math.round((t - p) / 86400000) === 1;
}
/* hash simples e estável (FNV-1a): a roleta sorteia pela data, não por Math.random — assim ela não consome
   a sequência de aleatório com semente fixa usada pelos testes (que é compartilhada com a física/fases). */
function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

class Game {
  constructor(audio) {
    this.audio = audio;
    this.best = 0;
    try { this.best = +localStorage.getItem('templo-best') || 0; } catch (e) { /* sem storage */ }
    this.coins = 0; this.claimedIds = new Set(); this.starsBy = {};
    this.dailyDate = null; this.dailyStreak = 0; this.wheelDate = null;   // marco B4: progresso persistido
    try {
      const raw = JSON.parse(localStorage.getItem('templo-progress') || '{}');
      this.coins = raw.coins || 0; this.claimedIds = new Set(raw.claimed || []); this.starsBy = raw.stars || {};
      this.dailyDate = raw.dailyDate || null; this.dailyStreak = raw.dailyStreak || 0; this.wheelDate = raw.wheelDate || null;
    } catch (e) { /* sem storage */ }
    this.keyL = false; this.keyR = false; this.ptrL = 0; this.ptrR = 0;
    this.aim = Math.PI / 2;
    this.launcher = { x: 270, y: 92 };
    this.time = 0; this.simT = 0; this.stateT = 0;
    this.shakeT = 0; this.hitstopT = 0;
    this.devOpen = false; this.devInfiniteBalls = false;   // painel DEV: não entra em loadLevel, sobrevive à troca de fase
    this.tiltCount = 0; this.tilted = false;
    this.loadLevel(0, 'menu');
  }

  setState(s) { this.state = s; this.stateT = 0; }

  loadLevel(i, state = 'aim') {
    const d = LevelData.build(i), T = d.table;
    this.levelIdx = i % LevelData.count;
    this.levelName = d.name;
    this.pegs = d.pegs.map(p => ({
      x: p.x, y: p.y, x0: p.x, y0: p.y, r: PHYS.pegR, type: p.type,
      hit: false, cleared: false, glow: 0, purple: false, motion: p.motion ? { ...p.motion } : null,
      spin: p.spin || 0, rot: 0                 // pino que gira: velocidade da superfície (px/s) e ângulo
    }));
    this.bumpers = d.bumpers.map(b => new Bumper(b.x, b.y, b.r));
    this.flippers = [new Flipper(-1), new Flipper(1)];
    this.miniFlippers = T.miniFlippers.map(f => new Flipper(f.side, f));   // marco B2: mesmos botões, mais abaixo
    this.sideFlippers = T.sideFlippers.map(f => new Flipper(f.side, f));   // pedido do jogador: palhetas laterais verticais
    this.slings = [new Sling(-1), new Sling(1)];
    this.guides = [];                       // palhetas isoladas: sem guias ligando à parede
    // elementos de pinball da mesa (LevelData: BASE_TABLE + rampa da fase)
    this.kickers = T.kickers.map(k => new Kicker(k.x, k.y, k.vx, k.vy));
    this.exitKickers = T.exitKickers.map(k => new Kicker(k.x, k.y, k.vx, k.vy));
    this.exitKickers.forEach((k, i) => { k.side = T.exitKickers[i].side; });
    this.returnLane = new ReturnLane(T.returnLane);
    this.tracks = T.tracks.map(t => new Track(t));
    this.rollovers = T.rollovers.map(([x, y]) => ({ x, y, lit: false, flash: 0 }));
    this.spinners = T.spinners.map(s => new SpinnerGate(s.a, s.b));
    this.magnets = T.magnets.map(m => new Magnet(m.x, m.y, m.R));
    this.portals = T.portals.map(p => new Portal(p));
    this.dropBanks = T.dropBanks.map(b => new DropBank(b));
    this.cannons = T.cannons.map(c => new Cannon(c));
    this.rubbers = T.rubbers.map(r => new Rubber(r.a, r.b));
    this.bucket = new Bucket();
    this.pots = T.pots.map(p => ({ ...p, flash: 0, cool: 0 }));   // marco B3: vasos fixos na base, cada um com um poder
    this.stats = { ramps: 0, rollbacks: 0, falloffs: 0, loops: 0, spins: 0, kicks: 0, magnets: 0,
      portals: 0, drops: 0, banks: 0, cannons: 0, rubbers: 0, exitkicks: 0, saves: 0, pots: 0 };
    this.balls = []; this.particles = []; this.floaters = [];
    this.totalHits = 0;                 // conta todo acerto de pino (anti-ressonância do magneto, abaixo)
    this.saverT = 0; this.saverUsed = false; this.freeShotPending = false;   // marco B2: salva-bola e pista de retorno
    this.queuedPower = null; this.powerX2 = false;       // marco B3: poder guardado e multiplicador dobrado nesta jogada
    this.ballsLeft = 10; this.score = 0; this.shotHits = 0;
    this.orangeTotal = this.pegs.filter(p => p.type === 'orange').length;
    this.orangeDone = 0; this.mult = 1;
    this.fever = false; this.feverT = 0; this.timeScale = 1;
    this.prevPressed = [false, false];
    this.levelBallLost = false;                           // marco B4: baú "desafio" (fase perfeita)
    this.dailyGain = 0; this.wheelGain = null;             // marco B4: quanto a recompensa diária/roleta deram agora
    if (state === 'menu') {                                // marco B4: uma vez por dia, só na tela de menu (não trava o jogo)
      this.dailyGain = this.claimDaily();
      this.wheelGain = this.spinWheel();
    }
    this.pickPurple();
    this.setState(state);
  }

  /* ---------- fluxo de turno ---------- */
  tap() {                                   // toque em telas de menu / vitória / derrota
    if (this.stateT < 0.5) return;
    if (this.state === 'menu') this.loadLevel(0, 'aim');
    else if (this.state === 'win') this.loadLevel(this.levelIdx + 1, 'aim');
    else if (this.state === 'lose') this.loadLevel(this.levelIdx, 'aim');
  }

  /* ---------- DEV: atalhos de depuração (botão na tela); não afetam moedas/estrelas reais além do pedido ---------- */
  devGoToLevel(i) {
    const idx = ((i % LevelData.count) + LevelData.count) % LevelData.count;
    this.loadLevel(idx, 'aim');
  }
  devWinLevel() {
    if (this.state === 'menu') this.loadLevel(0, 'aim');
    if (this.state !== 'win') this.finishLevel();
  }
  devAddCoins(n) { this.coins += n; this.saveProgress(); }
  devToggleInfiniteBalls() { this.devInfiniteBalls = !this.devInfiniteBalls; }

  /* ---------- TILT: empurrão manual pra tirar a bola de um loop; igual pinball de verdade, exagerar trava
     as palhetas até a bola cair (pedido do usuário) ---------- */
  nudge() {
    if (this.state !== 'play' || this.tilted) return;
    this.tiltCount++;
    if (this.tiltCount > 3) { this.tilted = true; this.shakeHit(14); return; }
    const dir = this.tiltCount % 2 === 0 ? 1 : -1;
    for (const b of this.balls) {
      if (b.air || b.hold || b.track || b.parked) continue;
      b.vx += dir * 260; b.vy -= 90;
    }
    this.shakeHit(6);
  }

  setAim(x, y) {
    let a = Math.atan2(y - this.launcher.y, x - this.launcher.x);
    if (a < 0.17) a = x > this.launcher.x ? 0.17 : Math.PI - 0.17;
    if (a > Math.PI - 0.17) a = Math.PI - 0.17;
    this.aim = a;
  }

  fire() {
    if (this.state !== 'aim' || (this.ballsLeft <= 0 && !this.freeShotPending && !this.devInfiniteBalls)) return;
    if (this.freeShotPending) this.freeShotPending = false;
    else if (!this.devInfiniteBalls) this.ballsLeft--;   // DEV: bolas infinitas
    this.shotHits = 0; this.noHitT = 0;
    this.saverT = SAVER_T; this.saverUsed = false;       // marco B2: salva-bola novo a cada disparo
    this.powerX2 = false;                                // marco B3: poder novo (ou nenhum) a cada disparo
    this.tiltCount = 0; this.tilted = false;             // botão TILT: zera a cada disparo novo
    const c = Math.cos(this.aim), s = Math.sin(this.aim), L = this.launcher;
    const ball = new Ball(L.x + c * 30, L.y + s * 30, c * PHYS.launchSpeed, s * PHYS.launchSpeed);
    this.balls.push(ball);
    this.applyPower(ball);
    this.audio.launch();
    this.setState('play');
  }

  /* marco B3: consome o poder guardado (se houver) na hora do disparo */
  applyPower(ball) {
    const p = this.queuedPower; this.queuedPower = null;
    if (p === 'multiball') this.multiball();
    else if (p === 'fire') ball.fireball = true;
    else if (p === 'magnet') ball.orangePull = true;
    else if (p === 'mult2') this.powerX2 = true;
    else if (p === 'shield') this.saverT = Infinity;     // escudo: garante o salva-bola o disparo inteiro, sem prazo
    else if (p === 'bomb') this.bombBlast();
  }

  /* marco B3: vaso "bomba" — explode os pinos mais próximos do lançador ao atirar */
  bombBlast() {
    const hits = this.pegs.filter(p => !p.cleared && Math.hypot(p.x - this.launcher.x, p.y - this.launcher.y) < BOMB_RADIUS);
    if (!hits.length) return;
    hits.forEach(p => { this.registerHit(p); p.cleared = true; this.burst(p.x, p.y, PEG_COLORS[p.type], 8, 160); });
    this.pegs = this.pegs.filter(p => !p.cleared);
    this.say('BOMBA!', '#ff8a5c', 420);
    this.audio.bomb();
    this.shakeHit(6); this.vibrate([40]);              // marco B4: "suco" — tremor de tela e vibração
  }

  /* marco B3: entrega o poder de um vaso. "gold" e "roda" resolvem na hora; os demais ficam guardados. */
  grantPower(type, originPot) {
    if (type === 'gold') {
      const pts = 3000 * this.effMult;
      this.addScore(pts, originPot ? originPot.x : 270, TABLE.H - 70, '#ffe08a', 20);
      this.say('CHUVA DE OURO!', '#ffd86b', 700);
      this.audio.prize();
      return;
    }
    if (type === 'wheel') {
      const pick = WHEEL_OPTIONS[Math.floor(Math.random() * WHEEL_OPTIONS.length)];
      this.say('RODA DA SORTE: ' + POT_LABEL[pick] + '!', '#9fe8ff', 700);
      this.grantPower(pick, originPot);
      return;
    }
    this.queuedPower = type;
    this.say(POT_LABEL[type] + ' GUARDADO!', '#9fe8ff', 700);
  }

  /* marco B3: a bola caiu num vaso (não entrou no balde) */
  catchPot(b, pot) {
    this.grantPower(pot.type, pot);
    pot.flash = 1; pot.cool = 0.3; this.stats.pots++;   // cooldown: evita 2 bolas no mesmo sub-passo contarem 2x
    this.burst(pot.x, TABLE.H - 45, '#ffd86b', 14);
    this.audio.pot();
    b.dead = true;
  }

  pickPurple() {
    this.pegs.forEach(p => { p.purple = false; });
    const c = this.pegs.filter(p => !p.cleared && !p.hit && p.type === 'blue');
    if (c.length) c[Math.floor(Math.random() * c.length)].purple = true;
  }

  updateMult() {
    const f = (this.orangeTotal - this.orangeDone) / this.orangeTotal;
    this.mult = f >= 0.8 ? 1 : f >= 0.6 ? 2 : f >= 0.4 ? 3 : f >= 0.2 ? 5 : 10;
  }

  addScore(pts, x, y, color = '#fff', size = 16) {
    this.score += pts;
    this.floaters.push({ x, y, text: '+' + pts, life: 0.9, max: 0.9, color, size });
  }
  say(text, color = '#ffe08a', y = 330) {
    this.floaters.push({ x: 270, y, text, life: 1.8, max: 1.8, color, size: 28, big: true });
  }

  burst(x, y, color, n = 8, speed = 160) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = speed * (0.3 + Math.random());
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: 0.6 + Math.random() * 0.4, max: 1, color, size: 2 + Math.random() * 2.5 });
    }
  }

  /* Registro do primeiro toque num pino: pontos, som, partículas, laranja/verde/roxo */
  registerHit(p) {
    if (p.hit) return;
    p.hit = true; p.glow = 1; this.noHitT = 0; this.totalHits++;
    const base = p.purple ? 500 : p.type === 'orange' ? 100 : 10;
    this.addScore(base * this.effMult, p.x, p.y, p.purple ? '#e9c4ff' : p.type === 'orange' ? '#ffcf8a' : '#fff');
    this.audio.pegHit(this.shotHits++);
    this.burst(p.x, p.y, '#ffd86b', 6);
    const comboCoins = COMBO_CHEST[this.shotHits];        // marco B4: baú de combo (acertos seguidos), só 1x para sempre
    if (comboCoins && this.claim('combo:' + this.shotHits, comboCoins)) {
      this.say('BAÚ DE COMBO! +' + comboCoins + ' moedas', '#ffd86b', 700);
      this.coinBurst(p.x, p.y); this.shakeHit(4); this.vibrate([20, 30, 20]); this.audio.chest();
    }
    if (p.type === 'orange') {
      this.orangeDone++; this.updateMult();
      if (this.orangeDone >= this.orangeTotal && !this.fever) this.startFever();
    } else if (p.type === 'green') this.multiball();
  }

  multiball() {
    const L = this.launcher;
    for (const dir of [-1, 1]) this.balls.push(new Ball(L.x, L.y + 18, dir * (120 + Math.random() * 80), 200));
    this.say('MULTIBALL!', '#7dffb0');
    this.audio.green();
  }

  startFever() {
    this.fever = true; this.feverT = 0; this.feverAward = 0;
    this.bucket.visible = false;
    this.say('EXTREME FEVER!', '#ffd86b', 300);
    this.audio.fever();
  }

  clearHitPegs() {
    for (const p of this.pegs) {
      if (p.hit && !p.cleared) { p.cleared = true; this.burst(p.x, p.y, PEG_COLORS[p.type], 8, 120); }
    }
    this.pegs = this.pegs.filter(p => !p.cleared);
  }

  endTurn() {
    if (this.state !== 'play') return;      // trava de estado: fim de jogada só é processado uma vez
    this.clearHitPegs();
    if (this.fever) { this.finishLevel(); return; }
    if (this.ballsLeft <= 0) {
      this.setState('lose'); this.audio.lose(); this.saveBest(); return;
    }
    this.pickPurple();
    this.setState('aim');
  }

  finishLevel() {
    if (this.state === 'win') return;       // idempotente: o bônus de fase é pago uma vez só
    const bonus = this.ballsLeft * 5000;
    if (bonus) this.score += bonus;
    this.bonus = bonus;
    this.saveBest();
    this.grantPhaseRewards();                 // marco B4: moedas, estrelas e baús de fim de fase
    this.setState('win');
    this.audio.win();
    for (let i = 0; i < 40; i++) this.burst(60 + Math.random() * 420, 200 + Math.random() * 400, '#ffd86b', 3, 220);
  }

  saveBest() {
    // relê o valor salvo antes de decidir: outra aba pode ter gravado um recorde maior
    try { this.best = Math.max(this.best, +localStorage.getItem('templo-best') || 0); } catch (e) { /* sem storage */ }
    if (this.score > this.best) {
      this.best = this.score;
      try { localStorage.setItem('templo-best', String(this.best)); } catch (e) { /* ignora */ }
    }
  }

  /* ---------- marco B4: recompensas (moedas, estrelas, baús, diária, roleta) ---------- */
  saveProgress() {
    try {
      localStorage.setItem('templo-progress', JSON.stringify({
        coins: this.coins, claimed: [...this.claimedIds], stars: this.starsBy,
        dailyDate: this.dailyDate, dailyStreak: this.dailyStreak, wheelDate: this.wheelDate
      }));
    } catch (e) { /* sem storage */ }
  }

  /* concessão de "uma vez só", com ID de ação próprio — mesmo padrão do Fundamento 2 (idempotência) */
  claim(id, coins) {
    if (this.claimedIds.has(id)) return false;
    this.claimedIds.add(id); this.coins += coins;
    this.saveProgress();
    return true;
  }

  claimDaily() {
    const today = todayKey();
    if (this.dailyDate === today) return 0;             // já resgatada hoje (ou duas vezes no mesmo quadro)
    this.dailyStreak = (this.dailyDate && isNextDay(this.dailyDate, today)) ? Math.min(this.dailyStreak + 1, DAILY_MAX_STREAK) : 1;
    this.dailyDate = today;
    const coins = DAILY_BASE + this.dailyStreak * DAILY_STEP;
    this.coins += coins;
    this.saveProgress();
    this.audio.coin();
    return coins;
  }

  spinWheel() {
    const today = todayKey();
    if (this.wheelDate === today) return null;           // já girou hoje (ou duas vezes no mesmo quadro)
    this.wheelDate = today;
    const prize = WHEEL_PRIZES[hashStr('roleta:' + today) % WHEEL_PRIZES.length];
    this.coins += prize;
    this.saveProgress();
    this.audio.coin();
    return prize;
  }

  /* fim de fase: moedas fixas (repetem), estrelas (só sobe) e baús de "primeira vitória"/"fase perfeita" */
  grantPhaseRewards() {
    const idx = this.levelIdx;
    this.coinsGain = COIN_WIN; this.coins += COIN_WIN;
    let stars = 1;
    if (this.ballsLeft >= 5) stars = 2;
    if (this.score >= STAR3_SCORE) stars = 3;
    const prevStars = this.starsBy[idx] || 0;
    this.starsNow = stars; this.starsGain = Math.max(0, stars - prevStars);
    if (stars > prevStars) this.starsBy[idx] = stars;
    this.chestsGain = [];
    if (this.claim('fase:' + idx, COIN_FIRST_WIN)) { this.coinsGain += COIN_FIRST_WIN; this.chestsGain.push('fase'); }
    if (!this.levelBallLost && this.claim('desafio:perfeita:' + idx, COIN_PERFECT)) {
      this.coinsGain += COIN_PERFECT; this.chestsGain.push('desafio');
    }
    this.saveProgress();
    if (this.chestsGain.length) {
      this.coinBurst(TABLE.W / 2, TABLE.H / 2); this.shakeHit(5); this.vibrate([30, 40, 30]); this.audio.chest();
    }
  }

  coinBurst(x, y, n = 16) { this.burst(x, y, '#ffd86b', n, 220); }   // marco B4: "suco" — chuva de moedas/confete
  shakeHit(mag) { this.shakeT = Math.max(this.shakeT || 0, mag); this.hitstopT = Math.max(this.hitstopT || 0, 0.05); }
  vibrate(pattern) { try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) { /* sem suporte */ } }

  /* ---------- simulação ---------- */
  update(dt) {
    dt = Math.min(dt, 1 / 30);
    if (this.hitstopT > 0) { this.hitstopT = Math.max(0, this.hitstopT - dt); return; }   // marco B4: pausa de impacto
    this.time += dt; this.stateT += dt;
    this.flippers[0].pressed = !this.tilted && (this.keyL || this.ptrL > 0);   // TILT: trava as palhetas
    this.flippers[1].pressed = !this.tilted && (this.keyR || this.ptrR > 0);
    this.flippers.forEach((f, i) => {
      if (f.pressed && !this.prevPressed[i]) this.audio.flip();
      this.prevPressed[i] = f.pressed;
    });
    // palhetas extras seguem o lado do botão (não a posição no array): o número delas varia por fase (B5)
    const pressedOf = side => (side < 0 ? this.flippers[0] : this.flippers[1]).pressed;
    for (const f of this.miniFlippers) f.pressed = pressedOf(f.side);    // marco B2: mesmo botão da palheta grande
    for (const f of this.sideFlippers) f.pressed = pressedOf(f.side);    // palhetas laterais: mesmo botão

    if (this.fever) {
      this.feverT += dt;
      this.timeScale = this.feverT < 2.4 ? 0.3 : Math.min(1, 0.3 + (this.feverT - 2.4) * 0.7);
    } else this.timeScale = 1;

    if (this.state === 'play') {
      const h = dt * this.timeScale / PHYS.sub;
      for (let i = 0; i < PHYS.sub; i++) this.substep(h);
      this.balls = this.balls.filter(b => !b.dead);
      // marco B2: todas as bolas restantes chegaram à pista de retorno (salva-bola) -> tiro grátis, sem fim de jogo
      if (this.balls.length && this.balls.every(b => b.parked)) {
        this.balls = [];
        this.freeShotPending = true;
        this.clearHitPegs();
        this.pickPurple();
        this.setState('aim');
      } else if (this.balls.length === 0) this.endTurn();
    } else {
      this.stepWorld(dt);
    }

    // efeitos (tempo real)
    const fade = (v, k) => Math.max(0, v - dt * k);
    for (const b of this.balls) { b.trail.push([b.x, b.y]); if (b.trail.length > 8) b.trail.shift(); }
    for (const p of this.pegs) p.glow = Math.max(0, p.glow - dt * (p.hit ? 0.5 : 3));
    for (const b of this.bumpers) b.pulse = fade(b.pulse, 5);
    for (const s of this.slings) s.flash = fade(s.flash, 6);
    for (const k of this.kickers) k.glow = fade(k.glow, 2);
    for (const k of this.exitKickers) k.glow = fade(k.glow, 2);
    for (const r of this.rollovers) r.flash = fade(r.flash, 3);
    for (const m of this.magnets) m.glow = fade(m.glow, 2);
    for (const p of this.portals) p.flash = fade(p.flash, 2);
    for (const c of this.cannons) c.glow = fade(c.glow, 2);
    for (const r of this.rubbers) r.flash = fade(r.flash, 5);
    for (const bk of this.dropBanks) for (const t of bk.targets) t.flash = fade(t.flash, 3);
    for (const t of this.tracks) if (t.diverter) t.diverter.flash = fade(t.diverter.flash, 2);
    this.bucket.flash = fade(this.bucket.flash, 2);
    for (const p of this.pots) { p.flash = fade(p.flash, 2); if (p.cool > 0) p.cool -= dt; }
    this.shakeT = fade(this.shakeT, 25);                 // marco B4: tremor de tela, decai rápido
    for (const p of this.particles) { p.life -= dt; p.vy += 300 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    this.particles = this.particles.filter(p => p.life > 0);
    for (const f of this.floaters) { f.life -= dt; f.y -= 30 * dt; }
    this.floaters = this.floaters.filter(f => f.life > 0);
  }

  /* Tudo que se move sem ser bola: pinos móveis, flippers, balde, spinner, tempos de recarga */
  stepWorld(h) {
    this.simT += h;
    for (const p of this.pegs) {
      if (p.spin) p.rot += p.spin / p.r * h;          // listras do pino que gira (só visual)
      const m = p.motion;
      if (!m) continue;
      if (m.type === 'orbit') { m.a += m.w * h; p.x = m.cx + Math.cos(m.a) * m.R; p.y = m.cy + Math.sin(m.a) * m.R; }
      else if (m.type === 'slide') { p.x = m.x0 + Math.sin(this.simT * Math.abs(m.w) * 2 * Math.sign(m.w) + m.ph) * m.amp; }
    }
    for (const f of this.flippers) f.update(h);
    for (const f of this.miniFlippers) f.update(h);
    for (const f of this.sideFlippers) f.update(h);
    for (const s of this.slings) s.cool = Math.max(0, s.cool - h);
    for (const k of this.kickers) k.cool = Math.max(0, k.cool - h);
    for (const k of this.exitKickers) k.cool = Math.max(0, k.cool - h);
    for (const m of this.magnets) m.cool = Math.max(0, m.cool - h);
    for (const bk of this.dropBanks) bk.update(h, this.balls);
    this.bucket.update(h);
    // spinner: pontua por meia-volta, uma vez por sub-passo (não por bola)
    for (const s of this.spinners) {
      const n = s.update(h);
      if (n && this.state === 'play') { this.score += AWARD.spin * n; this.stats.spins += n; this.audio.tick(); }
    }
  }

  substep(h) {
    this.stepWorld(h);
    if (this.saverT > 0) this.saverT -= h;   // marco B2: salva-bola conta em tempo simulado, por jogada
    // trava de segurança: 30 s sem tocar nenhum pino novo encerra a jogada (evita ciclos infinitos)
    this.noHitT += h;
    if (this.noHitT > 30) { this.balls.forEach(b => { b.dead = true; }); return; }
    for (const b of this.balls) this.stepBall(b, h);
  }

  stepBall(b, h) {
    if (b.dead) return;
    if (b.parked) return;                           // marco B2: esperando no lançador, sem física
    if (b.lift) { this.returnLane.advance(b, h); return; }  // marco B2: subindo pela pista de retorno
    if (b.trackCool > 0) b.trackCool -= h;
    if (b.portalCool > 0) b.portalCool -= h;

    if (b.track) {                                  // na rampa: física 1D ao longo do trilho
      b.track.track.step(b, h, ev => this.onTrack(b, ev));
      if (!b.track) this.resetStuck(b);
      return;
    }
    if (b.hold) {                                   // presa num kicker, magneto ou canhão
      b.hold.t -= h;
      if (b.hold.t <= 0) this.releaseHold(b);
      return;
    }

    b.px = b.x; b.py = b.y;
    b.vy += PHYS.g * h;
    if (b.air) { b.vz -= GZ * h; b.z += b.vz * h; } // no ar não há atrito da mesa
    else { b.vx *= PHYS.drag; b.vy *= PHYS.drag; }
    limitSpeed(b);
    b.x += b.vx * h; b.y += b.vy * h;
    collideWalls(b);
    if (b.air) {                                    // voando por cima de tudo: só as paredes contam
      if (b.z > 0) { if (b.y > TABLE.H + 30) { b.dead = true; this.levelBallLost = true; } return; }
      this.land(b);
    }

    if (b.orangePull) {                             // marco B3: vaso "ímã" — puxão contínuo rumo ao laranja mais próximo
      let best = null, bd = Infinity;
      for (const p of this.pegs) {
        if (p.cleared || p.hit || p.type !== 'orange') continue;
        const d = Math.hypot(p.x - b.x, p.y - b.y);
        if (d < bd) { bd = d; best = p; }
      }
      if (best) {
        const dx = best.x - b.x, dy = best.y - b.y, L = Math.hypot(dx, dy) || 1;
        b.vx += dx / L * ORANGE_PULL_ACCEL * h; b.vy += dy / L * ORANGE_PULL_ACCEL * h;
      }
    }

    for (const f of this.flippers) f.collide(b, h);
    for (const f of this.miniFlippers) f.collide(b, h);
    for (const f of this.sideFlippers) f.collide(b, h);
    for (const gd of this.guides) gd.collide(b);
    for (const r of this.rubbers) if (r.collide(b)) { this.score += AWARD.rubber; this.stats.rubbers++; this.audio.rubber(); }
    for (const s of this.slings) if (s.collide(b)) { this.addScore(50, b.x, b.y, '#ffe08a', 13); this.audio.sling(); }
    for (const bp of this.bumpers) if (bp.collide(b, this.time)) { this.addScore(250, bp.x, bp.y - bp.r, '#ffe08a'); this.audio.bumper(); }
    for (const bk of this.dropBanks) { const t = bk.collide(b); if (t) this.dropTarget(bk, t); }

    for (const k of this.kickers) {                 // kicker: segura 0,5 s e dispara de volta ao topo
      if (k.cool <= 0 && !k.busy && Math.hypot(b.x - k.x, b.y - k.y) < k.r) {
        this.grab(b, 'kicker', k, 0.5);
        k.glow = 1; this.stats.kicks++;
        this.addScore(200, k.x, k.y, '#ffe08a'); this.burst(k.x, k.y, '#ffd86b', 10);
        this.audio.kick();
        return;
      }
    }
    for (const k of this.exitKickers) {              // kicker de saída: só ativo com o canhão do lado apagado
      const cn = this.cannons.find(c => c.side === k.side);
      if (cn && cn.lit) continue;
      if (k.cool <= 0 && !k.busy && Math.hypot(b.x - k.x, b.y - k.y) < k.r) {
        this.grab(b, 'kicker', k, 0.5);
        k.glow = 1; this.stats.exitkicks++;
        this.addScore(AWARD.exitkick, k.x, k.y, '#ffe08a'); this.burst(k.x, k.y, '#ffd86b', 10);
        this.audio.kick();
        return;
      }
    }
    for (const c of this.cannons) {                 // canhão aceso: pega a bola que desce pela lateral
      if (c.lit && !c.busy && c.inZone(b)) {
        c.lit = false; c.glow = 1; this.stats.cannons++;
        c.aimAt(this.pegs);                          // mira no laranja restante mais perto (bola objetivo)
        this.grab(b, 'cannon', c, c.hold);
        this.addScore(AWARD.cannon, c.x, c.y - 24, '#ffcf8a', 18);
        this.audio.cannonLoad();
        return;
      }
    }
    for (const m of this.magnets) {                 // magneto: puxa; no centro, segura e lança
      if (m.pull(b, h)) {
        m.glow = 1; this.stats.magnets++;
        this.grab(b, 'magnet', m, m.hold);
        this.addScore(AWARD.magnet, m.x, m.y - 18, '#e9c4ff', 15);
        this.audio.magnet();
        return;
      }
    }
    for (const p of this.portals) {                 // portal: entra no A, sai pelo B
      if (p.tryWarp(b)) {
        this.stats.portals++;
        this.addScore(AWARD.portal, p.b.x, p.b.y + 22, '#9fe8ff', 14);
        this.burst(p.a.x, p.a.y, '#9fe8ff', 10, 120); this.burst(p.b.x, p.b.y, '#9fe8ff', 10, 120);
        this.audio.portal();
        this.resetStuck(b);
        return;
      }
    }
    for (const t of this.tracks) {                  // porta da rampa
      if (t.tryEnter(b)) { this.audio.rampIn(); return; }
    }
    for (const r of this.rollovers) {               // rollovers do topo
      if (!r.lit && Math.hypot(b.x - r.x, b.y - r.y) < 14) {
        r.lit = true; r.flash = 1; this.score += 50; this.audio.tick();
        if (this.rollovers.every(q => q.lit)) {
          this.addScore(1000 * this.mult, 270, 110, '#9fe8ff', 20);
          this.say('BÔNUS DOS SÓIS!', '#9fe8ff', 160);
          if (!this.fever) { this.saverT += SAVER_T; this.saverUsed = false; }  // marco B2: reacende o salva-bola
          this.audio.free();
          this.rollovers.forEach(q => { q.lit = false; q.flash = 1; });
        }
      }
    }
    for (const s of this.spinners) s.cross(b);       // spinner: a bola atravessa e faz a placa girar

    for (const p of this.pegs) {                    // pinos (só no térreo)
      if (p.cleared) continue;
      if (Math.abs(b.x - p.x) > b.r + p.r || Math.abs(b.y - p.y) > b.r + p.r) continue;
      if (b.fireball) {                             // marco B3: vaso "bola de fogo" — atravessa sem ricochetear
        if (Math.hypot(b.x - p.x, b.y - p.y) < b.r + p.r) this.registerHit(p);
      } else if (bounceCircleSpin(b, p.x, p.y, p.r, PHYS.pegE, p.spin)) this.registerHit(p);
    }

    // anti-travamento: bola quase parada (<25 px/s) OU confinada num raio de 20 px por tempo demais
    if (b.ax === undefined || Math.hypot(b.x - b.ax, b.y - b.ay) > 20) { b.ax = b.x; b.ay = b.y; b.anchorT = 0; }
    b.anchorT += h;
    b.slowT = b.speed < 25 ? b.slowT + h : 0;
    const stuckT = Math.max(b.slowT, b.anchorT - 0.5);
    if (stuckT > 0.8 && !b.clearedHit) { this.clearHitPegs(); b.clearedHit = true; }
    if (stuckT > 1.0) { this.unstick(b); this.resetStuck(b); }

    // fundo da mesa: balde (bola grátis) ou caldeirões da Extreme Fever
    if (b.y > TABLE.H - 45) {
      if (this.fever) {
        const seg = Math.max(0, Math.min(4, Math.floor((b.x - TABLE.L) / 100)));
        const pts = FEVER_POINTS[seg];
        this.score += pts; this.feverAward = (this.feverAward || 0) + pts;
        this.floaters.push({ x: TABLE.L + seg * 100 + 50, y: TABLE.H - 80, text: '+' + pts.toLocaleString('pt-BR'), life: 2.2, max: 2.2, color: '#ffe08a', size: 26, big: true });
        this.burst(b.x, TABLE.H - 50, '#ffd86b', 30, 260);
        this.audio.prize(); b.dead = true; return;
      }
      if (this.bucket.catches(b)) {
        this.ballsLeft++; this.bucket.flash = 1;
        this.say('BOLA GRÁTIS!', '#7dffb0', 760);
        this.burst(b.x, TABLE.H - 45, '#7dffb0', 16);
        this.audio.free(); b.dead = true; return;
      }
      const pot = this.pots.find(q => q.cool <= 0 && Math.abs(b.x - q.x) < q.w / 2);
      if (pot) { this.catchPot(b, pot); return; }    // marco B3: caiu num vaso fixo (fora do balde)
      if (this.trySave(b)) return;         // marco B2: salva-bola — perderia fora de balde e vaso, mas ainda está no tempo
    }
    if (b.y > TABLE.H + 30) { b.dead = true; this.levelBallLost = true; }   // marco B4: baú "desafio" (fase perfeita)
  }

  /* Salva-bola: uma vez por jogada, dentro dos 5 s a partir do disparo (ou do Bônus dos Sóis), nunca na Fever.
     Manda a bola pela pista de retorno até perto do lançador em vez de perdê-la. */
  trySave(b) {
    if (this.fever || this.saverT <= 0 || this.saverUsed) return false;
    this.saverUsed = true; this.stats.saves++;
    this.returnLane.enter(b);
    this.say('BOLA SALVA!', '#7dffb0', 760);
    this.burst(b.x, b.y, '#7dffb0', 14);
    this.audio.save();
    return true;
  }

  /* Zera o anti-travamento (depois de rampa, segurada, portal ou pouso a bola recomeça do zero) */
  resetStuck(b) { b.ax = undefined; b.slowT = 0; b.anchorT = 0; b.clearedHit = false; }

  /* Pouso depois de um voo (canhão ou queda do loop) */
  land(b) {
    b.air = false; b.z = 0; b.vz = 0;
    this.burst(b.x, b.y, '#fff3b8', 6, 90);
    this.audio.land();
    this.resetStuck(b);
  }

  /* Segura a bola num elemento (kicker, magneto, canhão): um de cada vez */
  grab(b, kind, el, t) {
    if (kind === 'magnet') {              // anti-ressonância: pegar/lançar sem acertar pino novo entre as vezes
      el.streak = (this.totalHits === el.hitCountAtGrab) ? el.streak + 1 : 0;
      el.hitCountAtGrab = this.totalHits;
    }
    b.hold = { kind, el, t };
    el.busy = true;
    b.px = b.x = el.x; b.py = b.y = el.y; b.vx = 0; b.vy = 0;
  }

  releaseHold(b) {
    const { kind, el } = b.hold;
    b.hold = null; el.busy = false;
    this.resetStuck(b);
    if (kind === 'kicker') {
      b.vx = el.vx; b.vy = el.vy; el.cool = 0.8;
      this.audio.kick();
    } else if (kind === 'magnet') {
      let [dx, dy] = this.magnetAim(el);
      if (el.streak >= 3) {                // anti-ressonância: 3 vezes sem progresso -> escapa pro lado, quebra o loop
        const dir = el.streak % 2 === 0 ? 1 : -1, L = Math.hypot(0.8, 0.6);
        dx = dir * 0.8 / L; dy = -0.6 / L; el.streak = 0;
      }
      b.vx = dx * el.throwSpeed; b.vy = dy * el.throwSpeed;
      el.cool = el.coolTime;
      this.audio.throw();
    } else if (kind === 'cannon') {
      el.launch(b);
      this.burst(el.x, el.y - 12, '#ffb347', 14, 200);
      this.audio.cannon();
    }
  }

  /* Direção do lançamento do magneto: o laranja ainda não tocado mais próximo, compensando a queda
     pela gravidade no caminho; sem laranja, para cima. */
  magnetAim(m) {
    let best = null, bd = Infinity;
    for (const p of this.pegs) {
      if (p.cleared || p.hit || p.type !== 'orange') continue;
      const d = Math.hypot(p.x - m.x, p.y - m.y);
      if (d < bd) { bd = d; best = p; }
    }
    if (!best) return [0, -1];
    const t = bd / m.throwSpeed, ty = best.y - 0.5 * PHYS.g * t * t;
    const dx = best.x - m.x, dy = ty - m.y, L = Math.hypot(dx, dy) || 1;
    return [dx / L, dy / L];
  }

  /* Alvo derrubado: paga uma vez (o alvo já caiu); banco completo paga o bônus uma vez e acende os canhões */
  dropTarget(bk, t) {
    this.addScore(AWARD.drop * this.mult, t.x, t.y - 12, '#9fe8ff', 14);
    this.stats.drops++;
    this.burst(t.x, t.y, '#9fe8ff', 6, 100);
    this.audio.drop();
    if (bk.allDown && !bk.done) {
      bk.done = true; bk.resetT = 1.2;
      const cx = bk.targets.reduce((s, q) => s + q.x, 0) / bk.targets.length;
      this.addScore(AWARD.bank * this.mult, cx, bk.targets[0].y + 26, '#9fe8ff', 20);
      this.say('ALVOS COMPLETOS!', '#9fe8ff', 200);
      this.stats.banks++;
      this.cannons.forEach(c => this.lightCannon(c));
      this.audio.bank();
    }
  }

  lightCannon(c) {
    if (!c || c.lit) return false;
    c.lit = true; c.glow = 1;
    this.audio.light();
    return true;
  }

  /* Eventos da rampa: pontos de trecho pagos uma vez por volta (paid), rampa completa, volta e queda */
  onTrack(b, ev) {
    const tr = ev.track;
    if (ev.type === 'seg') {
      const from = tr.segs[ev.from];
      if (from.award && !ev.paid[ev.from]) {          // completou um loop ou uma espiral
        ev.paid[ev.from] = true;
        this.addScore(from.award, b.x, b.y - 14, '#ffe08a', 18);
        if (from.label) this.say(from.label, '#ffe08a', 210);
        this.stats.loops++;
        this.audio.loop();
      }
      if (tr.diverter && ev.from === tr.diverter.at) this.audio.tick();
    } else if (ev.type === 'complete') {
      const seg = tr.segs[ev.seg];
      let pts = AWARD.ramp;
      if (seg.award && !ev.paid[ev.seg]) { ev.paid[ev.seg] = true; pts += seg.award; }
      this.addScore(pts, b.x, b.y - 14, '#9fe8ff', 20);
      this.stats.ramps++;
      this.lightCannon(this.cannons.find(c => !c.lit));
      this.burst(b.x, b.y, '#9fe8ff', 12, 140);
      this.audio.ramp();
    } else if (ev.type === 'rollback') {
      this.stats.rollbacks++;
      this.audio.rollback();
    } else if (ev.type === 'falloff') {
      this.stats.falloffs++;
      this.floaters.push({ x: b.x + 30, y: b.y, text: 'QUASE!', life: 1, max: 1, color: '#ffb866', size: 15 });
      this.audio.rollback();
    }
  }

  /* Bola praticamente parada por >1 s: limpa os pinos vizinhos e dá um impulso de escape */
  unstick(b) {
    for (const p of this.pegs) {
      if (!p.cleared && Math.hypot(p.x - b.x, p.y - b.y) < 50) { this.registerHit(p); p.cleared = true; this.burst(p.x, p.y, PEG_COLORS[p.type], 6); }
    }
    this.pegs = this.pegs.filter(p => !p.cleared);
    b.vy = -220; b.vx = (Math.random() - 0.5) * 220;
  }

  /* Trajetória prevista do disparo (pontos para a linha pontilhada) */
  predict() {
    const L = this.launcher, c = Math.cos(this.aim), s = Math.sin(this.aim);
    let x = L.x + c * 30, y = L.y + s * 30, vx = c * PHYS.launchSpeed, vy = s * PHYS.launchSpeed;
    const pts = [], h = 1 / 120;
    for (let i = 0; i < 200; i++) {
      vy += PHYS.g * h; x += vx * h; y += vy * h;
      if (x < TABLE.L + PHYS.ballR) { x = TABLE.L + PHYS.ballR; vx = -vx * PHYS.wallE; }
      if (x > TABLE.R - PHYS.ballR) { x = TABLE.R - PHYS.ballR; vx = -vx * PHYS.wallE; }
      if (y < TABLE.T + PHYS.ballR) { y = TABLE.T + PHYS.ballR; vy = -vy * PHYS.wallE; }
      for (const p of this.pegs) if (!p.cleared && Math.hypot(x - p.x, y - p.y) < p.r + PHYS.ballR) return pts;
      for (const bp of this.bumpers) if (Math.hypot(x - bp.x, y - bp.y) < bp.r + PHYS.ballR) return pts;
      for (const bk of this.dropBanks) for (const t of bk.targets) {
        if (!t.up) continue;
        const [ax, ay, bx, by] = bk.seg(t), q = closestOnSegment(x, y, ax, ay, bx, by);
        if (Math.hypot(x - q.x, y - q.y) < t.rad + PHYS.ballR) return pts;
      }
      if (y > 560) return pts;
      if (i % 5 === 0) pts.push([x, y]);
    }
    return pts;
  }

  /* Dados para o HUD */
  get multIndex() { return { 1: 0, 2: 1, 3: 2, 5: 3, 10: 4 }[this.mult]; }
  get orangeLeft() { return this.orangeTotal - this.orangeDone; }
  get effMult() { return this.mult * (this.powerX2 ? 2 : 1); }   // marco B3: vaso "multiplicador x2"
}
