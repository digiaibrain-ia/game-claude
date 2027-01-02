/* config.js — números do jogo e utilidades de matemática.
   Tudo o que se ajusta para equilibrar o jogo mora aqui. Não toca na tela, então
   também roda no Node (é assim que tests/robo.js joga centenas de corridas).

   Unidades: pixels de mundo e segundos. 10 px = 1 m mostrado ao jogador.
   Eixo y cresce para baixo; altitude é -y (o asfalto da baixada fica em y = 0). */
(function (root) {
  'use strict';
  const CCR = root.CCR = root.CCR || {};

  /* ---------- matemática ---------- */
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  /* Onde v está entre a e b, de 0 a 1. */
  const inv = (a, b, v) => clamp((v - a) / (b - a), 0, 1);
  const smooth = t => t * t * (3 - 2 * t);
  const ease = (a, b, v) => smooth(inv(a, b, v));
  /* Aproximação suave que dá o mesmo resultado em qualquer taxa de quadros. */
  const damp = (cur, target, rate, dt) => target + (cur - target) * Math.exp(-rate * dt);
  /* Traz um ângulo para o intervalo de -PI a PI. */
  const wrap = a => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI; };

  /* Sorteio com semente (mulberry32): a mesma semente gera sempre o mesmo mundo. */
  function rng(seed) {
    let s = seed >>> 0;
    const f = () => {
      s = (s + 0x6D2B79F5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.range = (a, b) => a + (b - a) * f();
    f.int = (a, b) => Math.floor(a + (b - a + 1) * f());
    f.pick = arr => arr[Math.floor(f() * arr.length)];
    f.chance = p => f() < p;
    return f;
  }
  /* Mistura três inteiros numa semente: usado para sortear cada célula do espaço. */
  function hash3(a, b, c) {
    let h = Math.imul(a ^ 0x9E3779B9, 0x85EBCA6B) ^ Math.imul(b ^ 0xC2B2AE35, 0x27D4EB2F) ^ Math.imul(c ^ 0x165667B1, 0x9E3779B1);
    h ^= h >>> 15; h = Math.imul(h, 0x85EBCA77); h ^= h >>> 13;
    return h >>> 0;
  }

  CCR.math = { TAU, clamp, lerp, inv, smooth, ease, damp, wrap, rng, hash3 };

  /* ---------- mundo e física ---------- */
  CCR.CFG = {
    PX_M: 10,

    /* ladeira e mega-rampa: x = 0 é a ponta da rampa, e a distância conta dali */
    WALL_X: -4180, START_X: -3830, HILL_X: -3700, HILL_H: 1150,
    RAMP_X: -620, RAMP_H: 260, RAMP_POW: 2.15,

    /* gravidade: cheia perto do chão, reduzida no espaço */
    G: 1100, G_SPACE: 0.46, G_FADE_LO: 6000, G_FADE_HI: 12500,

    /* ar */
    DRAG: 0.00020, FALL_MAX: 1500, FALL_MAX_SPACE: 900, SPEED_MAX: 3200,

    /* altitudes (px) das faixas do céu */
    SUNSET_LO: 2400, SUNSET_HI: 5000, STRATO: 8400, SPACE: 11600,
    SPACE_ENTER: 11800, SPACE_LEAVE: 11200,

    /* embalo na ladeira */
    HILL_VMAX: 940, HILL_DRAG: 0.74, PUSH: 92, HOP: 440, MIN_HILL_V: 430, MIN_RAMP_V: 600,
    /* medidor: vai e volta em METER_T s, em velocidade constante. A faixa dourada dura GOLD_T s por passagem,
       centrada em METER_MID; a Reserva de Buzinas alarga a faixa (a do canhão também) em até GOLD_WIDE vezes. */
    METER_T: 1.5, METER_MID: 0.75, METER_LO: 0.603, METER_HI: 0.897, GOLD_WIDE: 0.30 / 0.22,

    /* Turbo Buzina */
    BOOST: 640, BOOST_CD: 0.15,
    /* força do risco: do curto ao longo. Acima do normal (1), o empurrão continua depois do tranco */
    SWIPE_MIN: 0.5, SWIPE_MAX: 1.8, THRUST: 0.7, THRUST_T: 0.4,

    /* amortecedor: fração da pancada devolvida para a frente (base, por nível) e cansaço a cada pouso */
    SPRING: 0.04, SPRING_LV: 0.03, TIRE: 0.965,

    /* Super Drone: quanto a próxima passagem demora mais a cada carona */
    LIFT_GROW: 6,
    /* pinball: o empurrão dos planetas cansa a cada batida do combo, até este mínimo */
    TIRED: 0.015, TIRED_MIN: 0.6,
    /* depois de um tempo no espaço (s), a Terra puxa cada vez mais: a visita sempre acaba */
    PULL_LO: 9, PULL_HI: 26, PULL: 1.25,
    /* reentrada: fração do embalo devolvida, velocidade mínima e bônus por batida em planeta */
    BACK_KEEP: 0.9, BACK_MIN: 420, BACK_HIT: 14,

    /* desgaste (s): as rodinhas esquentam, quicam e rolam menos, e as recargas rareiam; assim
       toda corrida longa termina sozinha. MAX_TIME é só a última garantia. */
    WEAR_LO: 75, WEAR_HI: 165,
    TIRED_LO: 90, TIRED_HI: 130, TIRED_K: 0.7, TIRED_STOP: 320, TIRED_PUSH: 2, TIRED_END: 220, TIRED_FALL: 900,      // último fôlego: a partir de `LO` s o embalo some, com força total em `HI`

    /* fim de corrida */
    STOP_V: 26, STOP_T: 0.8, STOP_T_CHARGED: 2.6, MAX_TIME: 420,

    /* mira no ar: o tempo anda a SLOW por no máximo SLOW_MAX s de cada mira */
    SLOW: 0.35, SLOW_MAX: 2,
    /* dedo parado no chão: acelera (px/s²) até GAS_V, gastando fôlego (s). Cada atropelamento devolve um pouco,
       e o fôlego é limitado para a corrida sempre terminar. */
    /* perto do chão (até GAS_AIR px) o gás também vale: empurra para a frente e puxa para a pista */
    GAS: 1700, GAS_V: 1250, GAS_WEAR: 0.15, GAS_LOW: 0.3, GAS_T: 0.06, FUEL_REGEN: 1.0, GAS_MIN: 0.35, GAS_AIR: 240, GAS_AIR_K: 0.85, GAS_PRESS: 1500, FUEL: 8, FUEL_BACK: 1.5,
    /* soltar o dedo depois de acelerar no chão lança sozinho, sem gastar buzina: tempo mínimo (s), subida e avanço (px/s), espera (s) */
    /* planetas: chance de jogar para cima mesmo quicando por baixo, e giro aleatório do quique (rad) */
    /* Gás segurado no alto: depois de DIVE_T s mergulha (DIVE px/s², até DIVE_V px/s) para achar a pista.
       No espaço, sem buzina nenhuma, volta 1 a cada SPACE_HORN s; perto do chão, só com a polícia atrás, a cada CHASE_HORN s.
       Riscar sem buzina solta um sopro de PUFF px/s (só no ar, uma vez a cada PUFF_CD s). */
    DIVE_T: 0.2, DIVE: 3200, DIVE_V: 1400, SPACE_HORN: 1.5, CHASE_HORN: 3, PUFF: 60, PUFF_CD: 0.5,
    PLANET_UP: 0.6, PLANET_JITTER: 0.7,
    /* risco no ar: o impulso vai no ângulo do dedo e o comprimento do risco dá a força (SWIPE_MIN a SWIPE_MAX).
       Vermelho: mais força, menos distância. Dentro das janelas (graus: 90 é para cima, 270 para baixo) a seta
       fica dourada: só `kick` da força, mas o piloto plana `time` segundos (vezes a força) com `g` da gravidade e
       `drag` do ar, e vai cerca do dobro da distância. */
    AIM: { zones: [[70, 110], [250, 290]], kick: 0.65, time: 2.6, g: 0.33, drag: 0.4 },
    /* vento do começo: faixa entre `lo` e `hi` de altitude até `end` (px; 10 px = 1 m). Empurra para baixo (`down`)
       e para a frente (`push`, até `vmax`), com turbulência (`shake`). Fura por `pass` segundos quem sai do canhão,
       do globo ou da Monga ou risca dourado e longo (`long` de força); quem vem a mais de `fast` px/s passa. */
    WIND: { end: 20000, lo: 1400, hi: 2800, down: 2100, push: 260, vmax: 1400, shake: 900, pass: 3.5, long: 1.35, fast: 2300 },
    /* assalto à bilheteria: ela fica entre `from` e `to` (px); o caminhão sai quando o piloto chega a `near` dela,
       anda a `speed`, aguenta `hits` batidas e foge depois de `time` s. Estrelas: cofre, batida e vitória.
       Peças a menos de `chain` px caem em cadeia. */
    HEIST: { from: 3600, to: 5600, near: 700, low: 2200, again: [14000, 22000], speed: 430, hits: 3, time: 22, safe: 25, hit: 20, win: 80, chain: 75 },
    /* ribanceira: a primeira depois de `first` px, outra a cada `every`; largura `w`, fundo `depth`, rede a `net` do fundo.
       `lip`: quanto os pés podem ficar abaixo da beirada sem cair. `near`: altura máxima que ainda paga `prize`.
       `before` e `after`: pista livre dos dois lados. `out`: velocidade de saída (frente, cima). */
    GULLY: { first: 2300, every: [6800, 10500], w: [380, 620], depth: 340, net: 90, lip: 36, near: 700, prize: 15, time: 1.15, before: 340, after: 260, out: [560, 860] },
    /* furacão Catarina: o primeiro entre `first` s de corrida, outro a cada `every`. Surge `back` px atrás e alcança em `chase` s, sempre.
       Espera `rest` s sem corrente de vento e não vem com as rodinhas acima de `wear`. Preso: `time` s, `turns` voltas, avançando `drift` px/s,
       até `top` px acima da entrada do espaço; solta com velocidade `v` e ângulo `a` (graus). `h` e `r`: altura e meia largura do funil. */
    TWISTER: { first: [28, 42], every: [100, 140], h: 2700, r: [55, 250], back: 800, chase: 5, rest: 5, wear: 0.8, time: 2.8, turns: 5, drift: 320, top: 900, v: [1300, 1700], a: [50, 75] },
    /* polícia: sai `delay` s depois do assalto, a `back` px atrás, e persegue por `time` s, de v[0] a v[1] px/s, nunca a mais
       de `far`. Prende quem fica a menos de `reach` px e `up` px do chão por `grab` s. `tired`: rodinhas quentes demais, desiste. */
    POLICE: {
      delay: 2.2, back: 330, far: 240, first: 1.3, calm: 190, time: 13, v: [280, 420], reach: 90, up: 110, grab: 0.9, prize: 40, tired: 0.85,
      /* a cada vez que despista na mesma corrida, a próxima vem `step` mais rápida, até `max` vezes */
      smart: { step: 0.14, max: 1.56 },
      /* `far`: a distância máxima que ela deixa o palhaço abrir (sempre à vista na tela); na estreia, `first` vezes isso. `escape`: a partir de quantos
         segundos de perseguição vale como fuga quando ele some na Galáxia. `ease`: quanto mais ela demora para prender quem estreia */
      escape: 5, ease: 1.8,
      /* helicóptero: assume quando o palhaço passa de `up` px de altura. Nave: no espaço, com raio de alcance `beam` e força `pull` */
      heli: { up: 420, far: 290, v: [320, 500], reach: 86, grab: 0.5 },
      ship: { delay: 6, first: 12, from: 420, far: 330, time: 12, v: [300, 460], reach: 86, grab: 0.6, beam: 240, pull: 520, horn: 1.2, dry: 0.65, dodge: { push: 120, cd: 0.15, max: 14, near: 600 } }
    },
    /* correntes de vento no céu: a primeira entre `first` px, outra a cada `every`; só começa com o palhaço abaixo de `low` px de altura,
       aparece `gap` px à frente e dura até `time` s. Espera quem está num brinquedo, no drone, no espaço ou mais de `over` px acima dela; quem
       passou sem entrar encontra outra `retry` px adiante. `high`: altura do meio da faixa acima da pista; `half`: meia altura; `mouth`:
       largura da subida de vento na entrada; `grip` e `center`: força com que segura no meio; `free`: quanto solta depois de um risco (s).
       Dentro: `things` coisas absurdas (`odd`: raio `r` de batida e o efeito de cada uma), `stars` estrelas, ímã por `magnet` s com alcance
       `reach`, chance de diamante `gem` e de carta `card`; `surf`: prêmio por atravessar inteira. Cada tipo: comprimento, `push` e velocidade `to`. */
    WEATHER: {
      first: [1000, 1900], every: [6500, 9500], retry: 900, low: 900, gap: 620, over: 500, time: 22,
      high: 564, half: 180, mouth: 456, grip: 5, center: 2.4, free: 1.2, drift: 40,
      trick: { dur: 0.5, cd: 0.22, auto: 2.2, stars: 3, combo: 5, step: 0.45 },   // manobra: duração, intervalo mínimo, estrelas, teto do combo, quanto o risco move
      stay: 5,                                             // segundos preso antes de ser expulso
      out: { v: 700, per: 60, max: 1500, up: 500 },        // expulsão: velocidade, bônus por manobra, teto e empurrão para cima
      things: 5, stars: 22, magnet: 5, reach: 430, gem: 0.18, card: 0.25, surf: 60,
      odd: {
        r: 74,
        vaca: { up: 520, stars: 5, free: 0.7 }, piano: { stars: 12 }, privada: { push: 380, stars: 4 },
        galinha: { hen: 4, stars: 3 }, cama: { up: 720, stars: 4, free: 0.9 }, dentadura: { keep: 0.86, stars: 3 }
      },
      soda: { name: 'EL NIÑO', sub: 'corrente de refrigerante', len: 5400, push: 900, to: 950 },
      dust: { name: 'MINUANO', sub: 'turbilhão de serragem', len: 4500, push: 420, to: 300 },
      hail: { name: 'ALÍSIOS', sub: 'vento de pipoca', len: 4800, push: 450, to: 720, every: 0.5, hop: 240, stars: 2 },
      fog: { name: 'LA NIÑA', sub: 'vento de algodão-doce', len: 4600, push: 400, to: 650 }
    },
    GAS_LAUNCH: { min: 0.3, full: 1.1, up: 760, upV: 0.22, fwd: 260, cd: 0.7 },
    /* velocidade mínima para atropelar vacas, barracas, cercas e caixas */
    CRASH_V: 420,

    SUB: 1 / 240
  };

  /* ---------- veículos (atributos que a física usa de verdade) ----------
     push    força de cada embalo          accel   velocidade máxima na ladeira
     boost   força da Turbo Buzina         spin    rotação ganha no ar
     stab    quanto se endireita sozinho   bounce  quique no chão
     rampPop pulo extra em rampas          drag    resistência do ar
     glide   sustentação ao cair           tramp   impulso na cama elástica
     rise    peso aliviado pela turbina enquanto sobe
     smash   destrói cone e barricada sem perder velocidade */
  CCR.VEHICLES = [
    {
      id: 'skate', name: 'Skate', price: 0,
      desc: 'Equilibrado. Gira rápido no ar e salta alto nas rampas.',
      push: 1.00, accel: 1.00, boost: 1.00, spin: 1.45, stab: 1.0, bounce: 1.00, rampPop: 1.22,
      drag: 1.00, glide: 0.00, tramp: 1.00, smash: false, roll: 1.0, wheel: 21,
      stats: { arrancada: 5, giro: 9, quique: 7, planeio: 4, robustez: 3 }
    },
    {
      id: 'patins', name: 'Patins inline', price: 150,
      desc: 'Arranca forte e tem a buzina mais ágil. Quica menos no asfalto.',
      push: 1.45, accel: 1.13, boost: 1.22, spin: 1.05, stab: 1.1, bounce: 0.66, rampPop: 1.04,
      drag: 0.96, glide: 0.00, tramp: 1.00, smash: false, roll: 0.8, wheel: 17,
      stats: { arrancada: 9, giro: 6, quique: 3, planeio: 5, robustez: 3 }
    },
    {
      id: 'monociclo', name: 'Monociclo', price: 250,
      desc: 'Uma roda só: quica alto, salta longe nas rampas e tomba fácil.',
      push: 0.95, accel: 1.08, boost: 1.14, spin: 1.30, stab: 0.8, bounce: 1.24, rampPop: 1.32,
      drag: 1.02, glide: 0.00, tramp: 1.16, smash: false, roll: 0.88, wheel: 24,
      stats: { arrancada: 4, giro: 8, quique: 10, planeio: 4, robustez: 2 }
    },
    {
      id: 'bmx', name: 'Bicicleta BMX', price: 400,
      desc: 'Pesada: atravessa cones e barricadas e voa alto na cama elástica.',
      push: 1.05, accel: 1.20, boost: 1.06, spin: 0.85, stab: 1.3, bounce: 0.96, rampPop: 1.08,
      drag: 1.04, glide: 0.00, tramp: 1.38, smash: true, roll: 0.72, wheel: 25,
      stats: { arrancada: 6, giro: 4, quique: 6, planeio: 4, robustez: 10 }
    },
    {
      id: 'snowboard', name: 'Snowboard turbinado', price: 900,
      desc: 'Corta o ar e plana longe. O melhor caminho para a estratosfera.',
      push: 1.12, accel: 1.28, boost: 1.16, spin: 0.75, stab: 2.0, bounce: 0.98, rampPop: 1.06,
      drag: 0.42, glide: 0.38, rise: 0.18, tramp: 1.05, smash: false, roll: 0.9, wheel: 30,
      stats: { arrancada: 7, giro: 4, quique: 6, planeio: 10, robustez: 5 }
    },
    {
      id: 'pogo', name: 'Pula-Pula de Mola', price: 600, pogo: true,
      desc: 'Quica sozinho no asfalto e pega o que está no alto. Anda menos para a frente.',
      push: 0.9, accel: 0.86, boost: 1.04, spin: 0.95, stab: 1.7, bounce: 1.00, rampPop: 1.18,
      drag: 1.06, glide: 0.00, tramp: 1.24, smash: false, roll: 0.95, wheel: 14,
      stats: { arrancada: 3, giro: 5, quique: 10, planeio: 3, robustez: 6 }
    }
  ];
  /* Pulo automático do pula-pula: força (px/s), quanto sobra da velocidade a cada pulo e
     velocidade mínima para continuar pulando (abaixo dela a corrida pode terminar). */
  /* pula-pula: agacha (squat s) ao tocar o chão e salta sozinho; com o dedo segurado carrega: salta mais alto (charge) e ganha avanço (push) */
  CCR.POGO = { min: 640, max: 900, back: 0.72, keep: 0.93, speed: 150, squat: 0.11, charge: 1.45, push: 150 };
  CCR.vehicle = id => CCR.VEHICLES.find(v => v.id === id) || CCR.VEHICLES[0];

  /* ---------- upgrades: 5 linhas, 5 níveis ---------- */
  /* Oficina em ciclos de 10 níveis. Níveis comuns custam cartas da melhoria + estrelas; cada 10º nível
     é uma Evolução de Patamar (estrelas + diamantes) e rende o triplo. O motor continua recebendo
     uma força de 0 a 5: o nível 30 dá exatamente a força do antigo nível 5. */
  CCR.MAX_LEVEL = 30;
  CCR.EVO = { cycle: 10, big: 3, gems: 3, cards: 4, startGems: 3 };
  CCR.units = l => l + (CCR.EVO.big - 1) * Math.floor(l / CCR.EVO.cycle);
  CCR.power = l => CCR.units(l) * 5 / CCR.units(CCR.MAX_LEVEL);
  CCR.powers = levels => { const o = {}; for (const k in levels) o[k] = CCR.power(levels[k]); return o; };
  /* quem já tinha nível no sistema antigo (0 a 5) recebe o primeiro nível novo com força igual ou maior */
  CCR.migrateLevel = old => { let l = 0; while (CCR.power(l) < old - 1e-9) l++; return l; };
  /* O que falta pagar para o próximo nível, ou null se a melhoria está completa. */
  CCR.need = (id, level) => {
    const u = CCR.UPGRADES.find(x => x.id === id), t = level + 1; if (!u || t > CCR.MAX_LEVEL) return null;
    const big = t % CCR.EVO.cycle === 0, step = CCR.units(t) - CCR.units(level), band = Math.min(4, Math.floor(CCR.power(level)));
    return { level: t, big, stars: Math.max(5, Math.round(u.cost[band] * step / (CCR.units(CCR.MAX_LEVEL) / 5) / 5) * 5), cards: big ? 0 : 2 + Math.floor(t / 4), gems: big ? CCR.EVO.gems * t / CCR.EVO.cycle : 0 };
  };
  CCR.MAX_CHARGES = 10;        // teto da Turbo Buzina: 5 de início + 5 níveis
  CCR.UPGRADES = [
    {
      id: 'wheels', name: 'Rodinhas & Rolamentos', cost: [30, 80, 200, 480, 1000],
      value: l => 940 + 175 * l,
      what: 'Velocidade', show: l => String(Math.round((940 + 175 * l) / 10))
    },
    {
      id: 'horns', name: 'Reserva de Buzinas', cost: [40, 110, 260, 600, 1200],
      value: l => 5 + Math.floor(l + 1e-9),
      what: 'Cargas', show: l => String(5 + Math.floor(l + 1e-9))
    },
    {
      id: 'bounce', name: 'Amortecedores & Shape', cost: [30, 80, 200, 480, 1000],
      value: l => 0.42 + 0.074 * l,
      what: 'Quique', show: l => Math.round((0.42 + 0.074 * l) * 100) + '%'
    },
    {
      id: 'aero', name: 'Aerodinâmica', cost: [30, 80, 200, 480, 1000],
      value: l => 1 - 0.145 * l,
      what: 'Arrasto', show: l => Math.round((1 - 0.145 * l) * 100) + '%'
    },
    {
      id: 'drone', name: 'Sinalizador de Drone', cost: [40, 110, 260, 600, 1200],
      value: l => l,
      what: 'A cada', show: l => Math.round(CCR.droneEvery(l)) + ' s'
    }
  ];
  /* Evoluções temáticas: melhoria e nível que liberam cada uma. */
  CCR.THEMES = {
    popcorn: { up: 'wheels', level: 3, name: 'Motor a Pipoca' },
    mentos: { up: 'wheels', level: 10, name: 'Refrigerante com Mentos' },
    springs: { up: 'bounce', level: 3, name: 'Molas Gigantes' },
    cannon: { up: 'aero', level: 3, name: 'Canhão de Palhaço no Teto', on: 'Canhão ligado: segure o Gás' }
  };
  /* `powers` são as forças (0 a 5) que a corrida recebe. */
  CCR.themes = powers => { const o = {}; for (const k in CCR.THEMES) { const t = CCR.THEMES[k]; o[k] = (powers[t.up] || 0) >= CCR.power(t.level) - 1e-9; } return o; };
  /* Molas gigantes: quanto mais alto o quique. Canhão: empurrão depois de `after` s acelerando no mesmo aperto. */
  CCR.SPRINGS = { bounce: 1.12, max: 0.93 };
  CCR.ROOF = { show: 0.9, fwd: 520, up: 680, after: 2.2 };
  /* Quase Deu Ruim: lançar do Gás com as rodinhas quase fervendo (wear de 0 a 1). */
  CCR.CLOSE = { wear: 0.5, stars: 40, fwd: 320, cd: 10, hold: 0.8 };
  /* Intervalo médio entre passagens do drone (s) e altitude em que ele solta (px). */
  CCR.droneEvery = l => 17 - 2.3 * l;
  CCR.droneTop = l => 18600 + 700 * l;
  /* Chamado de Drone: item de uso único comprado na oficina. */
  CCR.DRONE_CALL = { price: 100, max: 3 };
  /* Pacote Super Drone Turbo: fração do intervalo entre passagens e chamados grátis por corrida. */
  CCR.DRONE_PRO = { wait: 0.65, free: 1 };
  /* Brindes: baú diário, balão-presente no voo e presente de recorde. */
  CCR.GIFTS = {
    daily: [20, 30, 40, 50, 70, 90, 150],                                  // dias seguidos
    balloon: { first: [5, 9], every: [12, 20], max: 4, stars: 25, horns: 3 },  // segundos de voo
    record: 60
  };
  /* ---------- o morro ---------- */
  /* Depois da largada a pista inteira desce: as ondas de sempre ficam em cima de um morro de `deg` graus.
     A física continua no "plano do morro" (altitude é a distância até a pista); a inclinação aparece no desenho
     e na descida, que empurra (`pull`, até `top` px/s; some com as rodinhas quentes). Nasce entre `from` e `to`
     (x da pista) e se desfaz entre as altitudes `lo` e `hi` (px), para o espaço ficar de pé. */
  CCR.TILT = { deg: 20, from: 0, to: 1400, lo: 2600, hi: 8000, pull: 0.3, top: 1500 };

  /* ---------- evolução do jogo: o que entra em cada partida (veja phases.js) ---------- */
  CCR.PHASES = {
    tiers: [
      { run: 1, on: ['ring'], news: '' },
      { run: 5, on: ['cannon', 'globe', 'cart', 'space'], news: 'canhões, globo da morte, carona e espaço' },
      { run: 10, on: ['weather'], news: 'correntes de vento' },
      { run: 20, on: ['booth', 'hole'], news: 'cabine da Monga e buraco de gravidade' }
    ],
    galaxyAt: 10000,                         // recorde (m) que abre a Galáxia, depois da última etapa
    breath: 12,                              // segundos de respiro entre dois grandes momentos
    big: { cannon: 1, globe: 1, cart: 1, booth: 1 },      // brinquedos da pista que contam como grande momento
    look: [1400, 2100],                      // a que distância (px) um brinquedo que chegaria cedo demais some
    sky: 2,                                  // brinquedos do céu: vezes mais espaçados
    wind: 1.7,                               // correntes de vento: vezes mais espaçadas
    toys: { canhao: 1.8, globo: 5 },         // canhão e globo da pista: vezes mais comuns (o respiro corta os que chegam cedo)
    booth: { gap: 0.4, chance: 1 },          // cabine da Monga: distância menor e sempre que couber
    /* desligadas por enquanto: o código continua aqui; para voltar, pôr o nome numa etapa acima */
    off: ['wind', 'twister', 'police', 'heist', 'trapeze', 'ferris', 'gully', 'sat', 'junk', 'meteor', 'comet', 'party', 'constel', 'sos']
  };

  CCR.MISSIONS = [
    { id: 'dist', key: 'distance', text: 'Voe # m', goals: [500, 1000, 2000, 3500, 6000], rewards: [30, 50, 80, 120, 180] },
    { id: 'combo', key: 'combo', text: 'Faça combo x#', goals: [5, 8, 12, 18, 25], rewards: [30, 50, 80, 120, 180] },
    { id: 'star', key: 'stars', text: 'Pegue # estrelas numa corrida', goals: [40, 80, 150, 250, 400], rewards: [25, 45, 70, 110, 160] }
  ];

  /* ---------- circo: canhão, trapézio, aro de fogo e tenda ---------- */
  CCR.CIRCUS = {
    /* canhão: o cano balança de lo a hi (graus) em `sweep` s; um toque dispara. Sem toque, dispara sozinho em
       `fuse` s, passando pelos 45°. Faixa dourada: centro `mid` (graus) e `gold` s de duração a cada passagem;
       acertar vale `perfect` vezes a força, mais `combo` por acerto seguido (até `chain`) e devolve 1 buzina. */
    cannon: { angle: Math.PI / 4, lo: 20, hi: 90, mid: 52.5, sweep: 0.62, safe: 0.3, gold: 0.22, perfect: 1.25, combo: 0.06, chain: 3, speed: 1600, top: 2200, len: 118 },
    trapeze: { rope: 150, arms: 92, start: -0.96, end: 0.87, speed: 1250, top: 2000 },   // ângulos do pêndulo em rad
    ring: { time: 5, mult: 2, push: 200, keep: 1.12, top: 2300 },
    tent: { kick: 1900, top: 2300, w: 88, h: 128 },
    /* hidrante, em três atos: `plug` s entupido e tremendo, o jato sobe até `h` px do chão e o piloto roda
       lá em cima, e nos últimos `cough` s o jato engasga (desce `dip` px) antes do arremesso */
    hydrant: { time: 1.5, plug: 0.38, cough: 0.24, h: 190, up: 960, bob: 16, dip: 74, keep: 0.8, min: 420 },
    /* roda-gigante: raio, giro (rad/s), raio de contato da cabine e força do arremesso no topo */
    ferris: { r: 230, lift: 36, om: 1.5, grab: 72, up: 1300, keep: 0.8, min: 460 },
    /* globo da morte: raio, giro por dentro (rad/s), voltas, velocidade mínima para entrar e de saída */
    globe: { r: 160, om: 6.5, laps: 2, out: [1100, 1900] },
    every: [3, 5.2]                                                                  // segundos de voo entre brinquedos no céu
  };
  /* Disparo sozinho: terceira passagem pelos 45°, já na descida (dá tempo de duas tentativas). */
  { const k = CCR.CIRCUS.cannon; k.fuse = k.sweep * (3 + (k.hi - 45) / (k.hi - k.lo)); }

  /* ---------- caos da ladeira (chaos.js) ---------- */
  CCR.CHAOS = {
    pop: { up: 860, vx: 90, min: 300 },                              // carrinho de pipoca: explode e joga para o alto
    keg: { r: 78, up: 940, vx: 240 },                                // barril preso a balões
    lona: { w: 60, angle: 0.5, push: 260, keep: 1.12, min: 980, top: 1650 },   // lona inclinada: catapulta para a frente
    nails: { w: 62, h: 24, keep: 0.62, hop: 330 },                   // cama de pregos
    trap: { w: 30, h: 30, keep: 0.5, hop: 260, ring: 215, r: 84 },   // armadilha no chão e argola `ring` px acima
    near: 330, prize: 4,                                             // folga (px) que conta como salto por cima e o prêmio
    /* pedra rolante: desce contra o piloto. roll: velocidade; de frente vira bola (keep, hop); por cima dá impulso (up, vx) */
    rock: { r: 46, roll: -200, keep: 0.58, hop: 430, up: 860, vx: 180, see: 1500 },
    /* carrinho de pipoca desgovernado: quem encosta sobe em cima e desce a ladeira por `time` s, até `top` px/s; no fim explode */
    cart: { w: 32, h: 86, roll: 330, time: 1.4, top: 1120, up: 740, vx: 120, see: 1100 },
    /* ventilador de circo: sopra para cima quem cai na coluna de ar de `h` px */
    fan: { w: 92, h: 480, up: 900, vx: 110 },
    /* chance de cada peça por colina; `every`: segundos de voo entre impulsos de emergência */
    crest: { nails: 0.3, trap: 0.27, rock: 0.24 }, down: { lona: 0.56, cart: 0.36 }, valley: 0.5, vent: 0.36, sky: 0.55, every: [5, 8],
    /* redemoinho: passeia `roam` px para cada lado, segura por `time` s girando até `h` px e cospe */
    /* cabine de metamorfose (brinquedo de parque, só a mecânica): o palhaço entra, o gorila de fantoche aparece na janela e ele sai
       com outro veículo que a pessoa tem. time: duração; hide/swap: quando some e quando troca (s); vx/up: saída */
    booth: { w: 80, h: 190, time: 2.1, hide: 0.2, swap: 0.85, roar: 1.0, jump: 1.55, v: [900, 1300], a: [35, 70], chance: 0.9, gap: 7000, from: 2200 },
    swirl: { w: 46, h: 210, roam: 170, speed: 0.9, time: 1.05, turns: 3, up: 900, vx: 380, min: 760, chance: 0.9, gap: 5000 },
    /* depois da pancada: quanto tempo rola como bola (s) e quanto do atrito sobra */
    ball: { time: 0.9, roll: 0.25 },
    /* pancada que desmonta o veículo e quanto dela vira quique */
    hard: 760, gap: 10, bounce: 0.46, rest: 0.5
  };
  /* Ingresso Dourado: aparece em `chance` das corridas, entre estes segundos de voo, e vale `mult`. */
  CCR.TICKET = { chance: 0.4, first: [10, 32], mult: 2 };
  /* Ondas da pista: altura, comprimento e o quanto a descida embala e o topo faz decolar. */
  CCR.WAVES = { long: 100, longK: 0.00125, h: 118, k: 0.0027, wander: 0.55, h2: 15, down: 0.4, pop: 130, lift: 0.17, min: 430, grow: 0.65, from: 3000, to: 22000 };

  /* ---------- posição dos brindes e brinquedos ----------
     freq multiplica a quantidade; dy desloca a altura em relação ao voo previsto (px, positivo =
     mais baixo); alt é a altitude (px) onde as constelações se concentram.
     Os valores saíram do próprio otimizador (node tests/ajuste.js) e foram arredondados.
     O modo DEV pode trocar estes números no aparelho; aqui fica o padrão de fábrica. */
  CCR.TUNING_BASE = {
    horn: { freq: 1.2, dy: 15 }, cannon: { freq: 1.4, dy: -20 }, trapeze: { freq: 1.5, dy: -10 }, ring: { freq: 1.4, dy: -10 },
    constel: { freq: 1, alt: 17600 }
  };
  CCR.TUNING_LIMITS = { freq: [0.5, 1.8], dy: [-220, 220], alt: [13400, 18200] };
  /* Devolve um ajuste completo e dentro dos limites, a partir de qualquer coisa. */
  CCR.cleanTuning = raw => {
    const out = {}, r = raw && typeof raw === 'object' ? raw : {};
    for (const k in CCR.TUNING_BASE) {
      const base = CCR.TUNING_BASE[k], mine = r[k] && typeof r[k] === 'object' ? r[k] : {}; out[k] = {};
      for (const f in base) { const v = mine[f], L = CCR.TUNING_LIMITS[f]; out[k][f] = typeof v === 'number' && isFinite(v) ? clamp(v, L[0], L[1]) : base[f]; }
    }
    return out;
  };
  CCR.tuning = CCR.cleanTuning(null);

  /* Ferramentas de desenvolvimento (botão DEV). Troque para false antes de publicar na loja. */
  CCR.DEV = true;

  /* ---------- combo espacial: batidas em planetas -> multiplicador ---------- */
  CCR.comboMult = hits => (hits >= 7 ? 5 : hits >= 4 ? 3 : hits >= 2 ? 2 : 1);

  /* ---------- planetas ---------- */
  CCR.PLANETS = {
    lua:     { name: 'Lua',     r: [96, 122],  kick: 690, neon: '#bfe6ff' },
    marte:   { name: 'Marte',   r: [112, 140], kick: 620, neon: '#ff7a3d' },
    saturno: { name: 'Saturno', r: [108, 130], kick: 650, neon: '#ffd64a' },
    jupiter: { name: 'Júpiter', r: [176, 212], kick: 780, neon: '#ff5fa2' }
  };

  /* ---------- cenários ao longo da pista (só visual) ---------- */
  CCR.ZONES = [
    { id: 'morro', from: 0 },
    { id: 'orla', from: 6500 },
    { id: 'parque', from: 15000 },
    { id: 'serra', from: 26000 }
  ];
  CCR.zoneAt = x => {
    let z = 0;
    for (let i = 0; i < CCR.ZONES.length; i++) if (x >= CCR.ZONES[i].from) z = i;
    return z;
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
