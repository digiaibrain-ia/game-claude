/* world.js — o que existe no mundo: obstáculos da pista, estrelas, recargas,
   brinquedos de circo, planetas e constelações.
   Gera conteúdo à frente do jogador e recicla o que ficou para trás, então a
   quantidade de objetos vivos não cresce com a distância percorrida. */
(function (root) {
  'use strict';
  const CCR = root.CCR;
  const { rng, hash3, clamp, damp, TAU } = CCR.math;
  const { Terrain } = CCR.physics;
  const C = CCR.CFG, circus = CCR.circus, skyArt = CCR.constellations, space = CCR.space;

  const AHEAD = 3400, BEHIND = 2600;      // janela de pista mantida em volta do jogador (px)
  const CELL_W = 760, CELL_H = 700;       // células do campo de planetas
  const TOY = { canhao: 'cannon', globo: 'globe', roda: 'ferris' };      // peças da pista que podem estar desligadas
  const FIELD_LO = 12900;                 // altitude onde os planetas começam

  class World {
    constructor() {
      this.terrain = new Terrain();
      this.items = [];                    // tudo que se pega ou se atropela
      this.pool = [];                     // objetos reciclados
      this.planets = [];
      this.consts = [];                   // constelações à vista
      this.tune = CCR.tuning;             // alturas e frequências dos brinquedos (ver config.js)
      this.probe = null;                  // quem mede o que foi pego ou perdido (modo DEV)
      this.cells = new Map();             // células do espaço já povoadas
      this.reset(1, false);
    }

    reset(seed, first) {
      this.seed = seed >>> 0;
      this.first = !!first;
      this.rnd = rng(seed ^ 0xA11CE);
      this.airRnd = rng(seed ^ 0xBEEF1);
      this.terrain.reset(seed);
      while (this.items.length) this.pool.push(this.items.pop());
      this.clearField();                  // mesa de planetas desligada até chegar ao espaço
      this.cursor = 560;
      this.airWait = 0.9;
      // balão-presente: sorteio à parte, para não mudar o resto do mundo
      this.gifts = false; this.giftRnd = rng(seed ^ 0x61F7); this.giftsMade = 0;
      this.giftWait = this.giftRnd.range(CCR.GIFTS.balloon.first[0], CCR.GIFTS.balloon.first[1]);
      this.last = ''; this.lastSky = '';
      this.cardRnd = rng(seed ^ 0xCA12D);        // cartas de evolução: sorteio à parte
      // brinquedos no céu: também com sorteio próprio
      this.skyRnd = rng(seed ^ 0xC19C5); this.skyWait = this.skyRnd.range(2, 3.4);
      this.chaosRnd = rng(seed ^ 0xCA05); this.waveX = 1100; this.sosWait = 3; this.swirlAt = -1e9; this.boothAt = -1e9;             // peças das colinas: sorteio à parte
      const tk = rng(seed ^ 0x71C3E7); this.ticketWait = tk.chance(CCR.TICKET.chance) ? tk.range(CCR.TICKET.first[0], CCR.TICKET.first[1]) : Infinity;
      CCR.gully.reset(this, rng(seed ^ 0x6A9));
      this.buildHill();
      this.extendRoad(0);
    }

    add(k, x, y) {
      const it = this.pool.pop() || {};
      it.k = k; it.x = x; it.y = y; it.vx = 0; it.vy = 0; it.a = 0; it.va = 0;
      it.on = true; it.t = 0; it.ph = this.rnd() * TAU; it.w = 0; it.h = 0; it.v = 1;
      it.gold = false; it.home = false; it.free = false; it.life = 1e9; it.air = false;
      it.orb = null; it.ramp = null; it.tint = 0;
      it.con = null; it.cell = null; it.ci = 0; it.near = 1e9; it.ny = 0;
      this.items.push(it);
      return it;
    }
    drop(i) {
      const it = this.items[i], end = this.items.pop();
      if (this.probe && it.near < 1e9) this.probe.gone(it);
      if (it !== end) this.items[i] = end;
      if (it.ramp) {
        const k = this.terrain.ramps.indexOf(it.ramp);
        if (k >= 0) this.terrain.ramps.splice(k, 1);
      }
      it.orb = null; it.ramp = null; it.con = null;
      if (this.pool.length < 400) this.pool.push(it);
    }

    /* ---------- peças ---------- */
    star(x, y, gold) {
      const s = this.add('star', x, y);
      if (gold) { s.gold = true; s.v = 2; }
      return s;
    }
    onRoad(k, x, w, h) {
      const it = this.add(k, x, this.terrain.base(x));
      it.w = w; it.h = h; it.a = Math.atan(this.terrain.baseSlope(x));
      it.tint = Math.floor(this.rnd() * 4);
      return it;
    }
    cone(x) { return this.onRoad('cone', x, 15, 40); }
    barricade(x) { return this.onRoad('barricade', x, 26, 54); }
    mud(x, len) { return this.onRoad('mud', x, len / 2, 10); }
    hydrant(x) { return this.onRoad('hydrant', x, 30, CCR.CIRCUS.hydrant.h); }
    tramp(x) { return this.onRoad('tramp', x, 62, 30); }
    barrel(x) { return this.onRoad('barrel', x, 24, 56); }
    /* bichos e barracas que dá para atropelar: meia largura e altura de cada um */
    cow(x) { return this.onRoad('cow', x, 40, 62); }
    popcorn(x) { return this.onRoad('popcorn', x, 30, 86); }
    fence(x) { return this.onRoad('fence', x, 44, 50); }
    crates(x) { return this.onRoad('crates', x, 36, 66); }
    ramp(x, len, h) {
      const r = this.terrain.addRamp(x, len, h), it = this.onRoad('ramp', x, len, h);
      it.ramp = r;
      return r;
    }
    refill(x, y, big) { const it = this.add(big ? 'spray' : 'horn', x, y); it.v = big ? 2 : 1; return it; }

    starLine(x, n, gap, up) {
      for (let i = 0; i < n; i++) { const px = x + i * gap; this.star(px, this.terrain.height(px) - up); }
    }
    starColumn(x, from, n, gap) {
      const g = this.terrain.base(x);
      for (let i = 0; i < n; i++) this.star(x, g - from - i * gap);
    }
    /* Arco de estrelas que segue um salto: ensina para onde o piloto vai voar. */
    starArc(x, y, vx, vy, n, dt) {
      for (let i = 1; i <= n; i++) {
        const t = i * dt, px = x + vx * t, py = y + vy * t + 0.5 * C.G * t * t;
        if (py < this.terrain.height(px) - 34) this.star(px, py);
      }
    }

    /* ---------- ladeira: 5 pontos fixos, conteúdo sorteado ---------- */
    buildHill() {
      const r = this.rnd, spots = [-3180, -2640, -2170, -1640, -1120];
      // na primeira corrida a ladeira é gentil; depois, no máximo 2 obstáculos ruins
      const gun = CCR.phases.on(this, 'cannon'), plans = (this.first ? [['trilha', 'rampa', 'trilha', 'cones', gun ? 'canhao' : 'cama']] : [
        ['trilha', 'cones', 'rampa', 'lama', 'trilha'], ['cones', 'rampa', 'trilha', 'barril', 'trilha'],
        ['trilha', 'barreira', 'rampa', 'trilha', 'cones'], ['rampa', 'lama', 'trilha', 'cama', 'trilha'],
        ['trilha', 'hidrante', 'cones', 'rampa', 'trilha'], ['cones', 'trilha', 'barreira', 'rampa', 'trilha'],
        ['lama', 'rampa', 'trilha', 'hidrante', 'trilha'], ['trilha', 'rampa', 'barreira', 'trilha', 'barril'],
        ['rampa', 'trilha', 'cones', 'cama', 'trilha'],
        ['trilha', 'cones', 'rampa', 'trilha', 'tenda'], ['cones', 'rampa', 'trilha', 'tenda', 'trilha'],
        ['rampa', 'trilha', 'cones', 'trilha', 'canhao'], ['trilha', 'barreira', 'rampa', 'trilha', 'canhao'], ['trilha', 'lama', 'rampa', 'trilha', 'tenda']
      ]).filter(p => gun || p.indexOf('canhao') < 0);
      const plan = r.pick(plans);
      spots.forEach((x, i) => {
        switch (plan[i]) {
          case 'trilha': this.starLine(x, 5, 54, 44); break;
          case 'cones': this.cone(x); this.cone(x + 46); this.starArc(x - 150, this.terrain.base(x - 150) - 40, 640, -300, 5, 0.09); break;
          case 'barreira': this.barricade(x + 20); this.starArc(x - 150, this.terrain.base(x - 150) - 40, 640, -330, 5, 0.09); break;
          case 'lama': this.mud(x + 40, 190); this.starArc(x - 120, this.terrain.base(x - 120) - 40, 660, -320, 5, 0.09); break;
          case 'rampa': {
            const q = this.ramp(x, 190, 80);
            this.starArc(q.x1, Terrain.rampY(q, q.x1) - 34, 760, -240, 6, 0.11);
            break;
          }
          case 'hidrante': this.hydrant(x + 40); this.starArc(x + 40, this.terrain.base(x + 40) - 190, 840, -CCR.CIRCUS.hydrant.up, 7, 0.12); break;
          case 'cama': this.tramp(x + 30); this.starArc(x + 30, this.terrain.base(x) - 60, 640, -900, 7, 0.15); break;
          case 'tenda': circus.add.tent(this, x + 40); this.starColumn(x + 250, 420, 6, 90); break;
          case 'canhao': circus.add.roadCannon(this, x + 40); this.starArc(x + 130, this.terrain.base(x + 40) - 140, 1130, -1130, 7, 0.13); break;
          case 'barril': this.barrel(x + 30); this.starArc(x + 60, this.terrain.base(x) - 60, 1050, -820, 7, 0.15); break;
        }
      });
      this.starLine(-560, 6, 88, 44);      // trilha subindo a mega-rampa
    }

    /* ---------- pista: sequência infinita de pequenos cenários ---------- */
    extendRoad(px) {
      while (this.cursor < px + AHEAD) {
        const hole = CCR.gully.extend(this, this.cursor); if (hole) { this.cursor += hole; continue; }
        const x = this.cursor; this.cursor += this.roadPiece(x);
        const r = this.cardRnd;
        if (x > 1500 && r.chance(0.09)) { const it = this.add('card', x + 300, this.terrain.base(x + 300) - r.range(120, 300)); it.air = true; it.tint = r.int(0, CCR.UPGRADES.length - 1); }
      }
      CCR.chaos.extend(this, px);
    }
    roadPiece(x) {
      const r = this.rnd, far = clamp(x / 26000, 0, 1);
      const bag = [
        ['trilha', 1.0], ['rampa', 1.5], ['cama', 1.25], ['hidrante', 1.0], ['barril', 1.15],
        ['cones', 0.9 + far * 0.5], ['barreira', 0.65 + far * 0.7], ['lama', 0.6 + far * 0.6],
        ['bate-e-voa', 0.5 + far * 0.5], ['circuito', 0.6],
        ['canhao', 0.75 * this.tune.cannon.freq], ['tenda', 0.7], ['feira', 1.1], ['roda', 0.45], ['globo', 0.55]
      ].filter(b => !TOY[b[0]] || CCR.phases.on(this, TOY[b[0]])).map(b => (this.feat && TOY[b[0]] ? [b[0], b[1] * CCR.PHASES.toys[b[0]]] : b));
      let sum = 0;
      for (const b of bag) if (b[0] !== this.last) sum += b[1];
      let t = r() * sum, kind = 'trilha';
      for (const b of bag) { if (b[0] === this.last) continue; t -= b[1]; if (t <= 0) { kind = b[0]; break; } }
      this.last = kind;
      const T = this.terrain;
      switch (kind) {
        case 'trilha': this.starLine(x, r.int(5, 8), 56, 44); if (r.chance(0.45 * this.tune.horn.freq)) this.refill(x + 500, T.base(x + 500) - 46, false); return 600;
        case 'rampa': {
          this.starLine(x, 3, 56, 44);
          const q = this.ramp(x + 230, 190, r.range(74, 96));
          this.starArc(q.x1, Terrain.rampY(q, q.x1) - 34, 760, -430, 7, 0.12);
          return 1240;
        }
        case 'cama': this.tramp(x + 60); this.starColumn(x + 110, 190, 6, 80); if (r.chance(0.65)) this.refill(x + 110, T.base(x + 110) - 720, r.chance(0.3)); return 720;
        case 'hidrante': this.hydrant(x + 60); this.starArc(x + 60, T.base(x + 60) - 190, 420, -CCR.CIRCUS.hydrant.up, 8, 0.12); if (r.chance(0.6)) this.refill(x + 340, T.base(x + 340) - 470, false); return 760;
        case 'roda': circus.add.ferris(this, x + 420); this.starArc(x + 560, T.base(x + 560) - 620, 520, -1000, 7, 0.11); return 900;
        case 'globo': circus.add.globe(this, x + 260); this.starArc(x + 400, T.base(x + 400) - 280, 1000, -900, 8, 0.1); return 620;
        case 'feira': {                    // um trecho cheio de coisas para atropelar
          const what = r.int(0, 3);
          if (this.feat) { const k = ['cow', 'popcorn', 'fence', 'crates'][what]; this[k](x + 110); this[k](x + 300); if (what > 1) this[k](x + 400); }      // um tipo só por trecho
          else if (what === 0) { this.cow(x + 120); this.cow(x + 300); } else if (what === 1) { this.popcorn(x + 140); this.crates(x + 330); } else if (what === 2) { this.fence(x + 100); this.fence(x + 196); this.cow(x + 380); } else { this.crates(x + 120); this.crates(x + 200); this.popcorn(x + 370); }
          this.starLine(x + 80, 6, 62, 130); return 700;
        }
        case 'barril': this.barrel(x + 80); this.starArc(x + 80, T.base(x + 80) - 60, 940, -940, 8, 0.15); return 980;
        case 'cones': {
          const n = r.int(2, 3);
          for (let i = 0; i < n; i++) this.cone(x + 90 + i * 130);
          for (let i = 0; i < n; i++) this.star(x + 90 + i * 130, T.base(x + 90 + i * 130) - 108);
          return 640;
        }
        case 'barreira': this.barricade(x + 120); this.starArc(x, T.base(x) - 50, 560, -430, 6, 0.09); return 600;
        case 'lama': { const len = r.range(170, 260); this.mud(x + 170, len); this.starLine(x + 170 - len / 2, 5, len / 4, 104); return 640; }
        case 'canhao': circus.add.roadCannon(this, x + 90); this.starArc(x + 175, T.base(x + 90) - 130, 1130, -1130, 8, 0.13); return 1100;
        case 'tenda': circus.add.tent(this, x + 110); this.starColumn(x + 230, 420, 7, 96); if (r.chance(0.5)) this.refill(x + 300, T.base(x + 300) - 1150, r.chance(0.3)); return 860;
        case 'bate-e-voa': this.barricade(x + 60); this.barrel(x + 230); this.starArc(x + 230, T.base(x + 230) - 60, 940, -940, 7, 0.16); return 1080;
        default: {                          // circuito: rampa que cai na cama elástica
          const q = this.ramp(x + 40, 190, 84);
          this.starArc(q.x1, Terrain.rampY(q, q.x1) - 34, 760, -430, 5, 0.12);
          this.tramp(x + 940); this.starColumn(x + 990, 210, 5, 84);
          return 1500;
        }
      }
    }

    /* ---------- céu: um pequeno grupo de estrelas à frente da trajetória ---------- */
    airPiece(run) {
      const r = this.airRnd, b = run.body, g = C.G * run.gf, tune = this.tune.horn;
      const t = r.range(1.05, 1.5);
      let x = b.x + b.vx * t, y = b.y + b.vy * t + 0.5 * g * t * t;
      const off = r.range(-230, 190);      // fora da linha: pede um risco para alcançar
      y += off + tune.dy;
      const floor = this.terrain.base(x) - 330;
      if (y > floor) return false;
      const low = run.charges < run.maxCharges, fresh = 1 - run.wear, fill = r.chance((low ? 0.85 : 0.42) * fresh * tune.freq), big = r.chance(0.28);
      const dir = Math.atan2(b.vy + g * t, b.vx), gold = -y > C.STRATO;
      switch (r.int(0, fresh > 0.6 ? 3 : 2)) {
        case 0:                            // roda com prêmio no meio
          for (let i = 0; i < 8; i++) this.star(x + Math.cos(i / 8 * TAU) * 96, y + Math.sin(i / 8 * TAU) * 96, gold).air = true;
          if (fill) this.refill(x, y, big).air = true;
          break;
        case 1:                            // fileira na diagonal, subindo
          for (let i = 0; i < 6; i++) this.star(x + i * 52, y - i * 40, gold).air = true;
          if (fill) this.refill(x + 6 * 52 + 14, y - 6 * 40 - 12, big).air = true;
          break;
        case 2:                            // onda que acompanha o voo
          for (let i = 0; i < 8; i++) this.star(x + Math.cos(dir) * i * 56, y + Math.sin(dir) * i * 56 + Math.sin(i * 0.9) * 30, gold).air = true;
          if (fill) this.refill(x + Math.cos(dir) * 8 * 56 + 10, y + Math.sin(dir) * 8 * 56, big).air = true;
          break;
        default:                           // recarga cercada de poucas estrelas
          this.refill(x, y, big).air = true;
          for (let i = 0; i < 3; i++) this.star(x + Math.cos(i / 3 * TAU - 1.57) * 62, y + Math.sin(i / 3 * TAU - 1.57) * 62, gold).air = true;
      }
      return true;
    }

    /* Balão-presente um pouco à frente do voo, meio fora da linha. */
    giftPiece(run) {
      const r = this.giftRnd, b = run.body, g = C.G * run.gf, t = r.range(1, 1.4);
      const x = b.x + b.vx * t, y = b.y + b.vy * t + 0.5 * g * t * t + r.range(-150, 120);
      if (y > this.terrain.base(x) - 330 || x < C.WALL_X + 200) return false;
      this.add('gift', x, y).air = true; this.giftsMade++;
      return true;
    }

    /* Estrela no caminho do drone, em zigue-zague: arrastar o dedo ajuda a pegar. */
    liftStar(x, y, i) { this.star(x + Math.sin(i * 0.62) * 150, y, i % 4 === 3).air = true; }

    /* Estrelas douradas que saltam de um planeta e depois voam até o jogador. */
    burst(x, y, nx, ny, n) {
      const r = this.airRnd;
      for (let i = 0; i < n; i++) {
        const s = this.star(x, y, true), a = Math.atan2(ny, nx) + (i / Math.max(1, n - 1) - 0.5) * 2.2, v = r.range(420, 700);
        s.v = 1; s.vx = Math.cos(a) * v; s.vy = Math.sin(a) * v; s.free = true; s.air = true;
      }
    }
    /* Chuva de estrelas douradas em volta do jogador (combos altos). */
    shower(x, y, n) {
      const r = this.airRnd;
      for (let i = 0; i < n; i++) {
        const s = this.star(x + r.range(-420, 420), y - r.range(420, 1100), true);
        s.v = 1; s.vx = r.range(-60, 60); s.vy = r.range(520, 820); s.free = true; s.air = true;
      }
    }

    /* ---------- planetas ---------- */
    lightField(x, y) {
      this.clearField(); this.field = true;
      // uma constelação garantida logo abaixo de onde o drone solta o piloto
      const j = Math.floor(-y / CELL_H) - 1, off = j & 1 ? 0.5 : 0;
      this.forced = 2 * Math.round(((x + 380) / CELL_W - 1 - off) / 2) * 4096 + j;
      this.fillField(x, y, true);
    }
    clearField() {
      this.field = false; this.planets.length = 0; this.consts.length = 0; this.cells.clear(); this.cellAt = NaN; this.forced = NaN;
      for (let i = this.items.length - 1; i >= 0; i--) if (this.items[i].orb || this.items[i].con || this.items[i].cell !== null) this.drop(i);
    }
    /* As constelações ocupam duas células vizinhas, sem planetas no meio. Devolve a célula da
       esquerda se (i, j) faz parte de uma, ou null. São mais comuns perto da altitude ajustada. */
    constelAt(i, j) {
      const L = i & ~1, t = this.tune.constel, mid = (L + 1 + (j & 1 ? 0.5 : 0)) * CELL_W, d = ((j + 0.5) * CELL_H - t.alt) / 1700;
      if (mid - CELL_W < C.WALL_X + 200) return null;
      if (!CCR.phases.on(this, 'constel')) return null;
      if (L * 4096 + j === this.forced) return L;
      return rng(hash3(this.seed ^ 0x5C0B, L, j))() < 0.19 * t.freq * (0.45 + 0.9 * Math.exp(-d * d)) ? L : null;
    }
    constel(name, x, y, key, tint) {
      const con = skyArt.make(name, x, y, tint); con.key = key;
      con.pts.forEach((p, i) => { const s = this.star(p.x, p.y, true); s.v = 1; s.air = true; s.con = con; s.ci = i; });
      this.consts.push(con); return con;
    }
    fillField(x, y, intro) {
      const cx = Math.floor(x / CELL_W), row = Math.floor(-y / CELL_H), here = cx * 4096 + row;
      if (here === this.cellAt) return;     // só trabalha quando o jogador muda de célula
      this.cellAt = here;
      this.trimField(cx, row);
      for (let j = row - 3; j <= row + 3; j++) {
        if (j * CELL_H < FIELD_LO) continue;
        for (let i = cx - 2; i <= cx + 2; i++) {
          const key = i * 4096 + j;
          if (this.cells.has(key)) continue;
          this.cells.set(key, true);
          const left = this.constelAt(i, j);
          if (left !== null) {
            if (left === i) { const q = rng(hash3(this.seed ^ 0xE57, i, j)); this.constel(key === this.forced ? q.pick(skyArt.SHAPES) : skyArt.pick(q), (i + 1 + (j & 1 ? 0.5 : 0)) * CELL_W, -(j + 0.5) * CELL_H, key, q.int(0, 4)); }
            continue;
          }
          const r = rng(hash3(this.seed, i, j));
          // fileiras desencontradas, como tijolos: quem passa por um vão acha o próximo planeta
          const mx = (i + 0.5 + (j & 1 ? 0.5 : 0)) * CELL_W, my = -(j + 0.5) * CELL_H;
          let planet = null;
          if (r() < 0.84) {
            const roll = r(), type = roll < 0.30 ? 'lua' : roll < 0.58 ? 'marte' : roll < 0.82 ? 'saturno' : 'jupiter';
            const P = CCR.PLANETS[type], rad = r.range(P.r[0], P.r[1]);
            const px = mx + r.range(-1, 1) * (CELL_W / 2 - rad - 66), py = my + r.range(-1, 1) * Math.max(0, CELL_H / 2 - rad - 70);
            if (intro && Math.hypot(px - x, py - y) < rad + 190) continue;   // não nasce em cima do jogador
            if (px - rad < CCR.CFG.WALL_X + 160) continue;   // entre um planeta e a parede o jogador ficaria entalado
            const pl = {
              type, x: px, y: py, r: rad, key, hits: 0, born: intro ? -Math.hypot(px - x, py - y) / 2600 : 0,
              squash: 0, sv: 0, nx: 0, ny: -1, mood: 0, glow: 0, ph: r() * TAU, tilt: r.range(-0.5, 0.5)
            };
            this.planets.push(pl); planet = pl;
            if (r() < 0.30) {               // anel de estrelas orbitando
              const n = 5, orb = rad + 74;
              for (let q = 0; q < n; q++) {
                const s = this.star(px, py, true);
                s.v = 1; s.orb = { x: px, y: py, r: orb, a: q / n * TAU, w: 0.55, key }; s.air = true;
              }
            }
          } else this.refill(mx, my, r() < 0.5).air = true;
          space.fill(this, key, this.seed, i, j, mx, my, CELL_W, CELL_H, planet, intro ? { x, y } : null);
        }
      }
    }
    /* Esquece as células longe do jogador, com os planetas e os anéis de estrelas delas. */
    trimField(cx, row) {
      const P = this.planets, items = this.items;
      for (const key of this.cells.keys()) {
        const j = ((key % 4096) + 4096) % 4096, i = Math.round((key - j) / 4096);
        if (Math.abs(i - cx) > 4 || Math.abs(j - row) > 5) this.cells.delete(key);
      }
      for (let i = P.length - 1; i >= 0; i--) if (!this.cells.has(P[i].key)) { P[i] = P[P.length - 1]; P.pop(); }
      for (let i = this.consts.length - 1; i >= 0; i--) if (!this.cells.has(this.consts[i].key)) this.consts.splice(i, 1);
      for (let i = items.length - 1; i >= 0; i--) { const o = items[i].orb || items[i].con, k = o ? o.key : items[i].cell; if (k !== null && !items[i].home && !this.cells.has(k)) this.drop(i); }
    }

    /* ---------- passo do mundo (uma vez por quadro) ---------- */
    update(dt, run) {
      const px = run.body.x, py = run.body.y, items = this.items;
      this.extendRoad(px); const gaps = this.terrain.gaps; while (gaps.length && gaps[0].x1 < px - BEHIND) gaps.shift();
      if (run.phase === 'FLYING' && run.body.touchT > 0.3 && !run.over) {
        this.airWait -= dt;
        if (this.airWait <= 0) this.airWait = this.airPiece(run) ? this.airRnd.range(0.85, 1.5) : 0.25;
      }
      if (run.phase === 'FLYING' && run.body.touchT > 0.3 && !run.over && !run.held && run.wear < 0.8 && !CCR.weather.captured(run)) {
        this.skyWait -= dt;
        if (this.skyWait <= 0) { const t = this.tune, k = 3 / (t.cannon.freq + t.trapeze.freq + t.ring.freq); this.skyWait = circus.sky(this, run) ? this.skyRnd.range(CCR.CIRCUS.every[0], CCR.CIRCUS.every[1]) * k * (this.feat ? CCR.PHASES.sky : 1) : 0.3; }
      }
      if (this.ticketWait < Infinity && !run.over && !run.held && run.phase === 'FLYING' && run.body.touchT > 0.3) {
        this.ticketWait -= dt;
        if (this.ticketWait <= 0) this.ticketWait = CCR.chaos.ticket(this, run) ? Infinity : 0.3;
      }
      if (run.phase === 'FLYING' && !run.over && !run.held && run.body.touchT > 0.2 && run.wear < 0.7) {
        this.sosWait -= dt;
        if (this.sosWait <= 0) this.sosWait = CCR.chaos.rescue(this, run) ? this.chaosRnd.range(CCR.CHAOS.every[0], CCR.CHAOS.every[1]) : 0.2;
      }
      const G = CCR.GIFTS.balloon;
      if (this.gifts && !run.over && this.giftsMade < G.max && (run.phase === 'SPACE_PINBALL' || (run.phase === 'FLYING' && run.body.touchT > 0.3))) {
        this.giftWait -= dt;
        if (this.giftWait <= 0) this.giftWait = this.giftPiece(run) ? this.giftRnd.range(G.every[0], G.every[1]) : 0.4;
      }
      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        it.t += dt; it.life -= dt;
        if (it.orb) { it.orb.a += it.orb.w * dt; it.x = it.orb.x + Math.cos(it.orb.a) * it.orb.r; it.y = it.orb.y + Math.sin(it.orb.a) * it.orb.r; }
        else if (it.cell !== null && !it.free) space.update(it, dt);
        else if (it.free) {
          it.x += it.vx * dt; it.y += it.vy * dt; it.a += it.va * dt;
          if (it.k === 'star') {
            it.vx = damp(it.vx, 0, 1.6, dt); it.vy = damp(it.vy, 60, 1.6, dt);
            if (it.t > 0.38) it.home = true;                    // depois do salto, procura o jogador
          } else if (it.cell !== null) {                        // sucata arremessada no espaço: segue reto
          } else {                                              // cone ou barricada arremessados
            it.vy += C.G * dt;
            const g = this.terrain.base(it.x) - 8;
            if (it.y > g) { it.y = g; it.vy *= -0.42; it.vx *= 0.6; it.va *= 0.5; }
          }
        }
        if (it.on && CCR.chaos.MOVES[it.k]) CCR.chaos.update(this, it, dt, run);
        if (it.k === 'booth' && it.on) it.t += dt;
        if ((it.k === 'trapeze' || it.k === 'hydrant' || it.k === 'ferris') && !(run.held && run.held.it === it)) circus.update(it, dt);
        if (this.probe && it.on) this.probe.see(it, run);
        const far = CCR.phases.early(run, it) ? true : it.orb || it.con || it.cell !== null ? false : it.air ? Math.hypot(it.x - px, it.y - py) > 4600 : it.x < px - BEHIND;
        if (it.life <= 0 || far) this.drop(i);
      }
      if (this.field) {
        for (const k of this.consts) { k.t += dt; for (const p of k.pts) if (p.lit) p.t += dt; }
        if (run.phase === 'SPACE_PINBALL') this.fillField(px, py, false);
        else if (-py < FIELD_LO - 4300) this.clearField();
        for (const p of this.planets) {
          p.born += dt; p.mood = Math.max(0, p.mood - dt); p.glow = Math.max(0, p.glow - dt * 1.8);
          p.sv += (-420 * p.squash - 13 * p.sv) * dt; p.squash += p.sv * dt;    // mola do amassado
        }
      }
    }
  }
  World.FIELD_LO = FIELD_LO;

  CCR.World = World;
})(typeof globalThis !== 'undefined' ? globalThis : window);
