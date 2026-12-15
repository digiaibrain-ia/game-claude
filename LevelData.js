'use strict';
/* LevelData.js — fases modulares. Cada fase gera o layout dos pinos (estáticos e móveis);
   a cor (laranja/verde/azul) é sorteada com semente fixa, então a fase é sempre a mesma. */
const LevelData = (() => {
  const TAU = Math.PI * 2;

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  /* Formas básicas */
  const ring = (cx, cy, R, n, a0 = 0, w = 0) => Array.from({ length: n }, (_, i) => {
    const a = a0 + i * TAU / n;
    const p = { x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R };
    if (w) p.motion = { type: 'orbit', cx, cy, R, a, w };       // roda em torno do centro
    return p;
  });
  const line = (x0, y0, x1, y1, n) => Array.from({ length: n }, (_, i) => {
    const t = n === 1 ? 0 : i / (n - 1);
    return { x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t };
  });
  const arc = (cx, cy, R, a0, a1, n) => Array.from({ length: n }, (_, i) => {
    const a = a0 + (a1 - a0) * (n === 1 ? 0 : i / (n - 1));
    return { x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R };
  });
  /* Faz um grupo de pinos girar rigidamente em torno de (cx,cy) */
  const spin = (pegs, cx, cy, w) => pegs.map(p => {
    const dx = p.x - cx, dy = p.y - cy;
    return { x: p.x, y: p.y, motion: { type: 'orbit', cx, cy, R: Math.hypot(dx, dy), a: Math.atan2(dy, dx), w } };
  });

  /* ---------- Mesa comum (marco B1): elementos de pinball fora da zona dos pinos ----------
     Zona dos pinos: x 50..482, y 150..432. Os elementos ficam no alto (y < 150), nas pistas laterais,
     na faixa entre os pinos e as palhetas (acima dos estilingues) e embaixo das palhetas.
     Magneto e portal: folga >= 13 px de qualquer pino (inclusive os móveis) e bumper de todas as fases. */
  const BASE_TABLE = {
    rollovers: [[130, 94], [170, 94], [210, 94]],      // sóis do alto à esquerda (o lançador esconderia o do meio)
    kickers: [{ x: 40, y: 300, vx: 280, vy: -560 }],
    spinners: [{ a: [22, 240], b: [62, 240] }],
    magnets: [{ x: 120, y: 468, R: 34 }],
    portals: [{ a: { x: 420, y: 468, r: 16 }, b: { x: 150, y: 128, r: 16, angle: Math.PI / 3 } }],
    dropBanks: [{ targets: [[352, 128], [380, 128], [408, 128], [436, 128]], bonus: 2000 }],
    cannons: [
      { side: -1, x: 48, y: 700, zone: [20, 112, 646, 682], land: [210, 94] },   // pousa no sol da direita
      { side: 1, x: 492, y: 700, zone: [428, 520, 646, 682], land: [395, 104] }  // pousa sobre os alvos
    ],
    rubbers: [{ a: [22, 840], b: [130, 880] }, { a: [518, 840], b: [410, 880] }],  // mira ajustada no B2: manda a bola às mini-palhetas
    // marco B2: região abaixo das palhetas grandes
    miniFlippers: [{ side: -1, px: 190, py: 760, len: 65, rad: 7 }, { side: 1, px: 350, py: 760, len: 65, rad: 7 }],
    exitKickers: [
      { side: -1, x: 40, y: 780, vx: 430, vy: -220 },   // entrega à mini-palheta esquerda
      { side: 1, x: 500, y: 780, vx: -430, vy: -220 }   // entrega à mini-palheta direita
    ],
    returnLane: [[30, 900], [30, 500], [34, 220], [60, 110], [130, 88], [200, 84], [241, 94]],
    // pedido do jogador: palhetas laterais extras, viradas na vertical (repouso quase vertical, encostadas
    // na parede; ativa gira quase na horizontal, "chutando" a bola de volta pro meio da pista)
    sideFlippers: [
      { side: -1, px: 45, py: 580, len: 60, rad: 7, rest: 80, active: 15 },
      { side: 1, px: 495, py: 580, len: 60, rad: 7, rest: 80, active: 15 }
    ],
    // marco B3: vasos fixos na base, cada um com um poder (o balde móvel continua por cima/entre eles)
    pots: [
      { x: 51, w: 48, type: 'shield' }, { x: 114, w: 48, type: 'magnet' },
      { x: 176, w: 48, type: 'fire' }, { x: 239, w: 48, type: 'multiball' },
      { x: 301, w: 48, type: 'wheel' }, { x: 364, w: 48, type: 'bomb' },
      { x: 426, w: 48, type: 'mult2' }, { x: 489, w: 48, type: 'gold' }
    ]
  };

  /* Pontos de um arco (sentido de "a0" para "a1"), com raio variando de r0 a r1 (espiral quando r0 ≠ r1) */
  const coil = (cx, cy, r0, r1, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, a = a0 + (a1 - a0) * t, r = r0 + (r1 - r0) * t;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  });
  const ramp = (from, to, n) => Array.from({ length: n }, (_, i) => from + (to - from) * (n === 1 ? 0 : i / (n - 1)));

  /* Rampa do Sol: sobe pela pista direita; no topo o desvio alterna A (cai sobre os pinos) e B (trilho pelo
     alto até a pista esquerda). variant: 'padrao' | 'loop' | 'espiral' muda o fim do trecho B.
     Entrada: porta lateral na pista direita (x 486, y 300..424); a bola que entra indo para a direita é
     desviada pelo funil para cima. Devagar demais, desce de volta e sai embaixo da pista (no estilingue). */
  function sunRamp(variant = 'padrao') {
    const deg = Math.PI / 180;
    const segs = {
      main: { pts: [[502, 424], [502, 180], [500, 146], [490, 120], [472, 102]], z: [0, 18, 22, 24, 24] },
      A: { pts: [[472, 102], [452, 96], [430, 96]], z: [24, 12, 0], label: 'A' }
    };
    if (variant === 'loop') {
      segs.B = { pts: [[472, 102], [452, 76], [410, 64], [150, 62], [100, 66], [72, 72]], z: [24, 26, 26, 22, 22, 22], next: 'loop', label: 'B' };
      const pts = coil(72, 98, 26, 26, -90 * deg, -540 * deg, 30);
      segs.loop = { pts, z: pts.map(() => 22), next: 'out', award: 500, loop: { minV: 150, from: 0.55, to: 0.85 }, label: 'LOOP!' };
      segs.out = { pts: [[46, 98], [42, 124], [38, 150]], z: [22, 10, 0] };
    } else if (variant === 'espiral') {
      segs.B = { pts: [[472, 102], [452, 76], [410, 64], [150, 62], [100, 64], [70, 68]], z: [24, 26, 26, 22, 22, 22], next: 'spiral', label: 'B' };
      const pts = coil(70, 100, 32, 13, -90 * deg, -540 * deg, 36);
      segs.spiral = { pts, z: ramp(22, 6, pts.length), next: 'out', award: 300, label: 'ESPIRAL!' };
      const e = pts[pts.length - 1];
      segs.out = { pts: [e, [e[0] - 3, 126], [48, 150]], z: [6, 3, 0] };
    } else {
      segs.B = { pts: [[472, 102], [452, 76], [410, 64], [150, 62], [100, 64], [66, 80], [46, 108], [38, 150]], z: [24, 26, 26, 22, 20, 16, 8, 0], award: 200, label: 'B' };
    }
    return { id: 'sol', name: 'Rampa do Sol', mouth: { a: [486, 300], b: [486, 424], dir: [1, 0] }, start: 'main', segs,
      diverter: { at: 'main', options: ['A', 'B'] } };
  }

  const levels = [
    { // 1 — pirâmide em grade hexagonal
      name: 'Pirâmide de Rá', orange: 22,
      bumpers: [{ x: 270, y: 468, r: 22 }],
      gen() {
        const out = [];
        for (let r = 0; r < 8; r++) {
          const y = 170 + r * 34, half = 30 + r * 40, dx = 42, off = (r % 2) * dx / 2;
          for (let x = 270 - dx * 5 + off; x <= 270 + dx * 5; x += dx) if (Math.abs(x - 270) <= half) out.push({ x, y });
        }
        return out;
      }
    },
    { // 2 — anéis do sol, girando em sentidos opostos
      name: 'Anéis do Sol', orange: 22, ramp: 'loop',
      bumpers: [{ x: 270, y: 468, r: 22 }],
      gen() {
        return [].concat(
          ring(270, 285, 40, 7).map(p => ({ ...p, spin: 220 })),     // anel interno: pinos que giram
          ring(270, 285, 80, 14, 0, -0.8),
          ring(270, 285, 120, 20, 0, 0.6),
          ring(125, 300, 34, 6), ring(415, 300, 34, 6),
          line(90, 425, 450, 425, 9));
      }
    },
    { // 3 — espiral dupla que gira devagar
      name: 'Espiral de Osíris', orange: 20, ramp: 'espiral',
      bumpers: [{ x: 270, y: 468, r: 22 }, { x: 150, y: 425, r: 20 }, { x: 390, y: 425, r: 20 }],
      gen() {
        const cx = 270, cy = 290, out = [];
        for (let k = 0; k < 2; k++) {
          let th = 0;
          for (;;) {
            const r = 22 + th * 11;
            if (r > 128) break;
            out.push({ x: cx + Math.cos(th + k * Math.PI) * r, y: cy + Math.sin(th + k * Math.PI) * r });
            th += 34 / r;
          }
        }
        return spin(out, cx, cy, 0.35).concat(line(75, 185, 75, 400, 6), line(465, 185, 465, 400, 6), line(90, 420, 450, 420, 9));
      }
    },
    { // 4 — tijolos do templo, duas fileiras deslizantes
      name: 'Muralha de Tijolos', orange: 20,
      bumpers: [{ x: 270, y: 468, r: 22 }],
      gen() {
        const out = [];
        for (let r = 0; r < 6; r++) {
          const y = 180 + r * 40, sliding = (r === 1 || r === 4), start = 70 + (r % 2) * 30;
          for (let i = 0, x = start; x <= 470; x += 30, i++) {
            if (i % 4 === 3) continue;
            if (sliding) {
              if (x < 100 || x > 400) continue;
              out.push({ x, y, motion: { type: 'slide', x0: x, amp: 45, w: r === 1 ? 0.9 : -0.9, ph: 0 } });
            } else out.push({ x, y });
          }
        }
        return out;
      }
    },
    { // 5 — arcos e colunas, com uma roda de estrela
      name: 'Arcos de Karnak', orange: 20,
      bumpers: [{ x: 270, y: 468, r: 22 }],
      gen() {
        return [].concat(
          arc(130, 395, 60, Math.PI, TAU, 9), arc(270, 395, 60, Math.PI, TAU, 9), arc(410, 395, 60, Math.PI, TAU, 9),
          arc(200, 305, 55, Math.PI, TAU, 8), arc(340, 305, 55, Math.PI, TAU, 8),
          arc(270, 225, 60, Math.PI, TAU, 9),
          line(75, 190, 75, 400, 6), line(465, 190, 465, 400, 6),
          ring(270, 285, 26, 5, 0, 1.2));
      }
    },
    { // 6 — olho do deserto: lentes concêntricas com pupila giratória; um bumper extra e uma palheta lá em
      // cima, só do lado esquerdo (a mesa não precisa ser simétrica pra ser divertida)
      name: 'Olho do Deserto', orange: 20,
      bumpers: [{ x: 270, y: 468, r: 22 }, { x: 150, y: 410, r: 18 }],
      extraSideFlippers: [{ side: -1, px: 35, py: 195, len: 55, rad: 7, rest: -80, active: -15 }],
      gen() {
        return [].concat(
          ring(270, 290, 110, 16),
          ring(270, 290, 70, 12, 0.3),
          ring(270, 290, 30, 6).map(p => ({ ...p, spin: 200 })),
          line(80, 290, 460, 290, 9));
      }
    },
    { // 7 — escaravelho sagrado: corpo oval, asas e pernas; spinner extra na pista direita
      name: 'Escaravelho Sagrado', orange: 20,
      bumpers: [{ x: 270, y: 468, r: 22 }],
      extraSpinners: [{ a: [478, 240], b: [518, 240] }],
      gen() {
        const oval = (R, n) => ring(270, 290, R, n).map(p => ({ x: 270 + (p.x - 270) * 1.3, y: p.y }));
        return [].concat(
          oval(70, 18), oval(35, 10),
          line(90, 230, 230, 230, 6), line(310, 230, 450, 230, 6),
          line(140, 370, 140, 418, 3), line(400, 370, 400, 418, 3));
      }
    },
    { // 8 — trono do faraó: degraus de ziggurate; palheta lá em cima do lado direito e mais bumpers na base
      name: 'Trono do Faraó', orange: 18,
      bumpers: [{ x: 270, y: 468, r: 22 }, { x: 170, y: 420, r: 16 }, { x: 370, y: 420, r: 16 }],
      extraSideFlippers: [{ side: 1, px: 505, py: 195, len: 55, rad: 7, rest: -80, active: -15 }],
      gen() {
        const out = [];
        for (let r = 0; r < 7; r++) {
          const y = 180 + r * 36, half = 40 + r * 28, n = 6 + r;
          for (let i = 0; i < n; i++) out.push({ x: 270 - half + (2 * half * i) / (n - 1), y });
        }
        return out;
      }
    },
    { // 9 — obelisco partido: duas colunas pontudas lado a lado
      name: 'Obelisco Partido', orange: 20,
      bumpers: [{ x: 270, y: 468, r: 22 }],
      gen() {
        const out = [];
        const obelisk = cx => {
          for (let r = 0; r < 9; r++) {
            const y = 170 + r * 30, half = 10 + (8 - r) * 4;
            for (let x = cx - half; x <= cx + half; x += 20) out.push({ x, y });
          }
        };
        obelisk(160); obelisk(380);
        return out.concat(line(230, 430, 310, 430, 5));
      }
    },
    { // 10 — barca solar: casco em arco raso e mastro
      name: 'Barca Solar', orange: 15,
      bumpers: [{ x: 270, y: 468, r: 22 }],
      gen() {
        return [].concat(
          arc(270, 250, 170, 0.1 * Math.PI, 0.9 * Math.PI, 16),
          line(270, 165, 270, 275, 6),
          line(220, 185, 320, 185, 5));
      }
    },
    { // 11 — cobra real: corpo em zigue-zague, capelo no fim; palheta extra lá em cima só do lado esquerdo
      name: 'Cobra Real', orange: 20,
      bumpers: [{ x: 270, y: 468, r: 22 }],
      extraSideFlippers: [{ side: -1, px: 35, py: 195, len: 55, rad: 7, rest: -80, active: -15 }],
      gen() {
        const out = [];
        for (let i = 0; i < 40; i++) {
          const t = i / 39, x = 70 + t * 340, y = 290 + Math.sin(t * Math.PI * 3) * 110;
          out.push({ x, y });
        }
        return out.concat(ring(410, 180, 22, 6));
      }
    },
    { // 12 — portal de Anúbis: arco duplo sobre um limiar
      name: 'Portal de Anúbis', orange: 20,
      bumpers: [{ x: 270, y: 468, r: 22 }],
      gen() {
        return [].concat(
          arc(270, 420, 160, Math.PI, TAU, 20),
          arc(270, 420, 110, Math.PI, TAU, 14),
          line(140, 428, 400, 428, 8));
      }
    },
    { // 13 — jardim de lótus: pétalas em volta de um miolo giratório; spinner extra na pista direita
      name: 'Jardim de Lótus', orange: 20,
      bumpers: [{ x: 270, y: 468, r: 22 }],
      extraSpinners: [{ a: [478, 240], b: [518, 240] }],
      gen() {
        const petals = [];
        for (let k = 0; k < 6; k++) {
          const a = k * TAU / 6, cx = 270 + Math.cos(a) * 90, cy = 290 + Math.sin(a) * 90;
          petals.push(...ring(cx, cy, 24, 6));
        }
        return petals.concat(ring(270, 290, 30, 8).map(p => ({ ...p, spin: 180 })));
      }
    },
    { // 14 — máscara dourada: contorno oval, olhos e queixo
      name: 'Máscara Dourada', orange: 18,
      bumpers: [{ x: 270, y: 468, r: 22 }],
      gen() {
        const faceOutline = ring(270, 290, 100, 22).map(p => ({ x: 270 + (p.x - 270) * 0.9, y: 290 + (p.y - 290) * 1.3 }));
        return [].concat(faceOutline, ring(220, 250, 16, 6), ring(320, 250, 16, 6), line(240, 370, 300, 370, 4));
      }
    },
    { // 15 — rio Nilo: fileiras onduladas de pino a pino; palheta extra lá em cima só do lado direito
      name: 'Rio Nilo', orange: 20,
      bumpers: [{ x: 270, y: 468, r: 22 }],
      extraSideFlippers: [{ side: 1, px: 505, py: 195, len: 55, rad: 7, rest: -80, active: -15 }],
      gen() {
        const out = [];
        for (let row = 0; row < 4; row++) {
          const y0 = 190 + row * 60;
          for (let i = 0; i < 14; i++) {
            const t = i / 13, x = 60 + t * 420, y = y0 + Math.sin(t * Math.PI * 2 + row) * 18;
            out.push({ x, y });
          }
        }
        return out;
      }
    },
    { // 16 — tumba secreta: grade com buracos, tipo um labirinto de câmaras
      name: 'Tumba Secreta', orange: 20,
      bumpers: [{ x: 270, y: 468, r: 22 }],
      gen() {
        const out = [];
        for (let r = 0; r < 7; r++) {
          const y = 170 + r * 38;
          for (let c = 0; c < 10; c++) {
            const x = 70 + c * 38;
            if ((r + c) % 5 === 0) continue;
            out.push({ x, y });
          }
        }
        return out;
      }
    },
    { // 17 — ankh sagrado: alça, haste e barra
      name: 'Ankh Sagrado', orange: 16,
      bumpers: [{ x: 270, y: 468, r: 22 }],
      gen() {
        return [].concat(
          ring(270, 210, 45, 14),
          line(270, 255, 270, 410, 7),
          line(200, 300, 340, 300, 6));
      }
    },
    { // 18 — escrita hieroglífica: blocos de "cartucho" espalhados
      name: 'Escrita Hieroglífica', orange: 20,
      bumpers: [{ x: 270, y: 468, r: 22 }],
      gen() {
        const block = (x0, y0, cols, rows) => {
          const out = [];
          for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push({ x: x0 + c * 32, y: y0 + r * 32 });
          return out;
        };
        return [].concat(block(80, 170, 3, 3), block(220, 180, 4, 2), block(380, 170, 2, 4),
          block(100, 320, 5, 2), block(330, 330, 3, 3));
      }
    },
    { // 19 — guardiões de pedra: duas colunas flanqueando a pista; palhetas extras lá em cima dos dois lados
      name: 'Guardiões de Pedra', orange: 20,
      bumpers: [{ x: 270, y: 468, r: 22 }],
      extraSideFlippers: [
        { side: -1, px: 35, py: 195, len: 55, rad: 7, rest: -80, active: -15 },
        { side: 1, px: 505, py: 195, len: 55, rad: 7, rest: -80, active: -15 }
      ],
      gen() {
        const col = cx => {
          const out = [];
          for (let r = 0; r < 7; r++) { const y = 175 + r * 36; out.push({ x: cx - 18, y }, { x: cx, y }, { x: cx + 18, y }); }
          return out;
        };
        return [].concat(col(130), col(410), line(190, 300, 350, 300, 6));
      }
    },
    { // 20 — salão do julgamento (final): balança da pesagem do coração, bem cheia de elementos
      name: 'Salão do Julgamento', orange: 18,
      bumpers: [{ x: 270, y: 468, r: 22 }, { x: 170, y: 420, r: 16 }, { x: 370, y: 420, r: 16 }],
      extraSideFlippers: [{ side: 1, px: 505, py: 195, len: 55, rad: 7, rest: -80, active: -15 }],
      extraSpinners: [{ a: [478, 240], b: [518, 240] }],
      gen() {
        const pan = cx => ring(cx, 330, 50, 10);
        return [].concat(
          line(270, 170, 270, 230, 4),
          line(150, 230, 390, 230, 8),
          pan(150), pan(390),
          ring(270, 290, 26, 6).map(p => ({ ...p, spin: 200 })));
      }
    }
  ];

  function build(i) {
    const L = levels[i % levels.length];
    const rnd = mulberry32(1234 + i * 77);
    const bumpers = L.bumpers.map(b => ({ ...b }));
    // zonas de exclusão: bumpers, girador, kicker
    const ex = bumpers.map(b => [b.x, b.y, b.r + 40]).concat([[48, 240, 46], [40, 300, 46]]);
    const pegs = L.gen().filter(p => p.motion ||
      (p.x >= 50 && p.x <= 482 && p.y >= 150 && p.y <= 432 && !ex.some(e => Math.hypot(p.x - e[0], p.y - e[1]) < e[2])));
    const orange = Math.min(L.orange, Math.max(5, pegs.length - 10));
    // embaralha (Fisher–Yates com semente) e distribui as cores
    const idx = pegs.map((_, k) => k);
    for (let k = idx.length - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [idx[k], idx[j]] = [idx[j], idx[k]]; }
    pegs.forEach(p => { p.type = 'blue'; });
    idx.slice(0, orange).forEach(k => { pegs[k].type = 'orange'; });
    idx.slice(orange, orange + 2).forEach((k, n) => { pegs[k].type = 'green'; pegs[k].spin = n ? -240 : 240; });
    const table = JSON.parse(JSON.stringify(BASE_TABLE));          // cópia: cada partida tem seus elementos
    table.tracks = [sunRamp(L.ramp)];
    // marco B5: cada fase pode somar seus próprios elementos de pinball à mesa-base (sem simetria obrigatória)
    if (L.extraSideFlippers) table.sideFlippers = table.sideFlippers.concat(L.extraSideFlippers);
    if (L.extraSpinners) table.spinners = table.spinners.concat(L.extraSpinners);
    return { name: L.name, pegs, bumpers, orange, table };
  }

  return { levels, build, count: levels.length, sunRamp, BASE_TABLE };
})();
