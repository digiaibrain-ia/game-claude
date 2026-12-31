/* chaos-art.js — desenho das peças do caos da ladeira e dos pedaços que voam na desmontagem.
   As partes paradas são figurinhas prontas (props.bake); aqui só se junta o que se mexe. */
(function (root) {
  'use strict';
  const CCR = root.CCR;
  const { TAU, clamp, smooth } = CCR.math;
  const { INK, dot, oval, outline, line, rrect, starPath } = CCR.sprites;
  const { bake, stamp } = CCR.props, K = CCR.CHAOS;
  const RED = '#ff2338', YELLOW = '#ffc629', CREAM = '#fff1d0', TEAL = '#17c3b2', PINK = '#ff4f9a', PURPLE = '#7a3df0';

  /* Listras na diagonal dentro do recorte atual. */
  function stripes(c, x, y, w, h, step, col) { c.fillStyle = col; for (let k = x - h; k < x + w; k += step * 2) { c.beginPath(); c.moveTo(k, y + h); c.lineTo(k + h, y); c.lineTo(k + h + step, y); c.lineTo(k + step, y + h); c.fill(); } }

  /* Ventilador deitado, soprando para cima: tambor listrado, pás girando e fitas ao vento. */
  function fan(c, it, t) {
    const H = K.fan.h, on = it.va ? clamp(1.6 - it.t, 0.25, 1) : 1, spin = t * 17 * on;
    c.lineCap = 'round';
    for (let i = 0; i < 6; i++) {                       // riscos de vento subindo
      const p = (t * 1.3 * on + i / 6 + it.ph) % 1, x = -66 + i * 26.4, y = -40 - p * (H - 90); c.globalAlpha = Math.sin(p * Math.PI) * 0.75;
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.sin(t * 5 + i) * 14, y - 34, x + Math.sin(t * 4 + i) * 8, y - 70); c.lineWidth = 9; c.strokeStyle = '#4f8fd0'; c.stroke(); c.lineWidth = 5; c.strokeStyle = '#ffffff'; c.stroke();
    }
    c.globalAlpha = 1;
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) {      // fitas presas na borda
      const x = s * (60 + k * 14), h = 96 + k * 34, w = t * 14 + k * 2 + s; c.beginPath(); c.moveTo(x, -30); for (let q = 1; q <= 5; q++) c.lineTo(x + Math.sin(w - q * 1.2) * q * 3.4, -30 - h * q / 5);
      c.lineJoin = 'round'; c.lineWidth = 9; c.strokeStyle = INK; c.stroke(); c.lineWidth = 4.6; c.strokeStyle = [PINK, YELLOW][k]; c.stroke();
    }
    oval(c, 0, -32, 80, 15, 0, INK); oval(c, 0, -32, 74, 11, 0, '#4b2a66');
    for (let i = 0; i < 4; i++) { const a = spin + i * Math.PI / 2, at = (q, r) => [Math.cos(q) * r, -32 + Math.sin(q) * r * 0.15]; c.beginPath(); c.moveTo(0, -32); c.lineTo(...at(a - 0.42, 62)); c.lineTo(...at(a, 71)); c.lineTo(...at(a + 0.42, 62)); c.closePath(); c.fillStyle = i & 1 ? TEAL : CREAM; c.fill(); }
    oval(c, 0, -34, 12, 5, 0, INK); oval(c, 0, -35, 8.5, 3.4, 0, RED);
    const drum = () => { c.beginPath(); c.moveTo(-80, -32); c.quadraticCurveTo(0, -8, 80, -32); c.lineTo(72, 2); c.quadraticCurveTo(0, 14, -72, 2); c.closePath(); };
    drum(); c.fillStyle = RED; c.fill(); c.save(); c.clip(); c.fillStyle = CREAM; for (let i = 0; i < 6; i++) c.fillRect(-72 + i * 26, -40, 13, 60); c.restore(); drum(); outline(c, 3.6);
  }

  function prepare() {
    // pedra rolante: bola de pedra com rachaduras e uma estrela de circo desbotada
    bake('rock', 104, 104, c => {
      const shape = () => { c.beginPath(); for (let i = 0; i <= 14; i++) { const a = i / 14 * TAU, r = 45 + (i % 14 % 3 - 1) * 2.4; c.lineTo(52 + Math.cos(a) * r, 52 + Math.sin(a) * r); } c.closePath(); };
      shape(); c.fillStyle = '#d9a86c'; c.fill(); c.save(); c.clip(); oval(c, 68, 74, 44, 38, 0, '#b9824c'); oval(c, 36, 32, 24, 17, -0.6, '#f0cd98'); c.restore();
      starPath(c, 54, 52, 21, 0.48, 0.2); c.fillStyle = '#e8414f'; c.fill();
      for (const l of [[20, 40, 32, 50, 28, 64], [74, 18, 70, 32, 82, 40], [62, 88, 66, 76, 80, 74]]) { c.beginPath(); c.moveTo(l[0], l[1]); c.lineTo(l[2], l[3]); c.lineTo(l[4], l[5]); c.lineCap = c.lineJoin = 'round'; c.lineWidth = 3.4; c.strokeStyle = '#7a4a26'; c.stroke(); }
      shape(); outline(c, 4.4);
    });
    // cama de pregos: 132 de largura, chão em y = 52
    bake('nails', 144, 64, c => {
      for (const x of [20, 124]) { line(c, x, 38, x, 52, 11, INK); line(c, x, 38, x, 50, 5, '#c97b3d'); }
      for (let i = 0; i < 11; i++) { const x = 15 + i * 10.4; c.beginPath(); c.moveTo(x, 32); c.lineTo(x + 5, 10); c.lineTo(x + 10, 32); c.closePath(); c.fillStyle = '#e6e9f5'; c.fill(); outline(c, 2.6); line(c, x + 6, 17, x + 8, 29, 1.6, '#9aa0bd'); }
      rrect(c, 7, 29, 130, 14, 5); c.fillStyle = PURPLE; c.fill(); c.save(); c.clip(); stripes(c, 7, 29, 130, 14, 9, YELLOW); c.restore(); rrect(c, 7, 29, 130, 14, 5); outline(c, 3.4);
    });
    // travesseiro com o turbante do faquir, em cima dos pregos
    bake('turban', 54, 44, c => {
      oval(c, 27, 28, 22, 13, 0, INK); oval(c, 27, 28, 18.8, 10, 0, PINK); oval(c, 27, 20, 17, 11, 0, INK); oval(c, 27, 20, 14, 8.2, 0, '#ff8cc2');
      c.lineWidth = 2.2; c.strokeStyle = INK; for (const k of [-1, 1]) { c.beginPath(); c.moveTo(27 + k * 16, 30); c.quadraticCurveTo(27, 22, 27 - k * 9, 13); c.stroke(); }
      dot(c, 27, 25, 6, INK); dot(c, 27, 25, 3.6, TEAL); line(c, 27, 14, 33, 3, 5, INK); line(c, 27, 14, 33, 4, 2.4, YELLOW);
    });
    // metade da mordida da armadilha, girando em volta do canto de baixo (4, 40)
    bake('jaw', 48, 46, c => {
      const arc = () => { c.beginPath(); c.moveTo(4, 40); c.quadraticCurveTo(6, 8, 40, 8); c.lineTo(40, 17); c.quadraticCurveTo(16, 18, 14, 40); c.closePath(); };
      for (const [x, y, a] of [[34, 13, 1.5], [22, 17, 1.0], [14, 26, 0.5]]) { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(-5, 0); c.lineTo(13, 0); c.lineTo(-5, 9); c.closePath(); c.fillStyle = '#fff'; c.fill(); outline(c, 2.6); c.restore(); }
      arc(); c.fillStyle = RED; c.fill(); outline(c, 3.2);
    });
    bake('ticket', 132, 92, c => {
      const g = c.createRadialGradient(66, 46, 8, 66, 46, 62); g.addColorStop(0, 'rgba(255,214,70,.75)'); g.addColorStop(1, 'rgba(255,214,70,0)'); c.fillStyle = g; c.fillRect(0, 0, 132, 92);
      c.translate(66, 46); c.rotate(-0.12);
      const shape = () => { c.beginPath(); c.moveTo(-42, -23); c.lineTo(42, -23); c.lineTo(42, -8); c.arc(42, 0, 8, -Math.PI / 2, Math.PI / 2, true); c.lineTo(42, 23); c.lineTo(-42, 23); c.lineTo(-42, 8); c.arc(-42, 0, 8, Math.PI / 2, -Math.PI / 2, true); c.closePath(); };
      shape(); c.fillStyle = '#ffc21a'; c.fill(); c.save(); c.clip(); c.fillStyle = '#fff1a8'; c.fillRect(-42, -23, 84, 9); c.fillStyle = '#e08a00'; c.fillRect(-42, 15, 84, 9); c.restore(); shape(); outline(c, 4);
      rrect(c, -29, -16, 58, 32, 4); c.lineWidth = 2; c.strokeStyle = '#a85a00'; c.setLineDash([5, 4]); c.stroke(); c.setLineDash([]);
      starPath(c, 0, 0.5, 13, 0.5); c.lineWidth = 5; c.strokeStyle = INK; c.stroke(); c.fillStyle = RED; c.fill(); for (const s of [-1, 1]) { starPath(c, s * 21, 0, 5, 0.5); c.fillStyle = '#a85a00'; c.fill(); }
    });
    /* pedaços do veículo */
    bake('p-wheel', 32, 32, c => { dot(c, 16, 16, 14, INK); dot(c, 16, 16, 10, YELLOW); for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI; line(c, 16 - Math.cos(a) * 9, 16 - Math.sin(a) * 9, 16 + Math.cos(a) * 9, 16 + Math.sin(a) * 9, 2.2, INK); } dot(c, 16, 16, 4, RED); });
    bake('p-nut', 20, 20, c => { c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(10 + Math.cos(i / 6 * TAU) * 8, 10 + Math.sin(i / 6 * TAU) * 8); c.closePath(); c.fillStyle = '#c9b8dc'; c.fill(); outline(c, 2.6); dot(c, 10, 10, 3, INK); });
    bake('p-spring', 22, 38, c => { c.beginPath(); c.moveTo(11, 3); for (let i = 1; i <= 7; i++) c.lineTo(i & 1 ? 18 : 4, 3 + i * 4.4); c.lineTo(11, 36); c.lineJoin = c.lineCap = 'round'; c.lineWidth = 6; c.strokeStyle = INK; c.stroke(); c.lineWidth = 2.6; c.strokeStyle = '#e6e9f5'; c.stroke(); });
    bake('p-board', 58, 20, c => { rrect(c, 3, 4, 52, 11, 5.5); c.fillStyle = TEAL; c.fill(); c.save(); c.clip(); c.fillStyle = PINK; c.fillRect(22, 0, 14, 20); c.restore(); rrect(c, 3, 4, 52, 11, 5.5); outline(c, 3.2); });
    bake('p-horn', 44, 34, c => { dot(c, 11, 17, 9.5, INK); dot(c, 11, 17, 6.6, RED); c.beginPath(); c.moveTo(19, 14); c.quadraticCurveTo(31, 13, 36, 4); c.lineTo(36, 30); c.quadraticCurveTo(31, 21, 19, 20); c.closePath(); c.fillStyle = YELLOW; c.fill(); outline(c, 3); });
  }

  /* Funil do redemoinho com o entulho girando. layer: null desenha tudo; 'back' só o que fica atrás
     do piloto; 'front' só o que passa na frente. */
  function swirl(c, it, t, layer) {
    const H = it.h, spin = t * 7;
    if (layer !== 'front') {
      oval(c, 0, -3, 46 + Math.sin(t * 13) * 5, 9, 0, 'rgba(43,16,54,.25)');
      for (let i = 0; i < 9; i++) {
        const q = i / 8, w = 16 + q * 58, y = -8 - q * H, sway = Math.sin(t * 5 - q * 4) * 12 * q;
        c.beginPath(); c.ellipse(sway, y, w, 9 + q * 8, 0, 0, TAU); c.fillStyle = i & 1 ? 'rgba(255,244,230,.82)' : 'rgba(122,61,240,.62)'; c.fill();
        c.lineWidth = 3; c.strokeStyle = i & 1 ? 'rgba(255,79,154,.8)' : 'rgba(23,195,178,.8)'; c.setLineDash([22, 14]); c.lineDashOffset = -t * 90 - i * 9; c.stroke(); c.setLineDash([]);
      }
    }
    for (let i = 0; i < 12; i++) {                     // entulho de circo: pinos, aros, bolas e porcas
      const q = (i + 0.5) / 12, a = spin * (1.25 - q * 0.5) + i * 2.4, front = Math.sin(a) > 0;
      if (layer && front !== (layer === 'front')) continue;
      const x = Math.cos(a) * (26 + q * 58) + Math.sin(t * 5 - q * 4) * 12 * q, y = -14 - q * H + Math.sin(a) * (10 + q * 8);
      c.save(); c.translate(x, y); c.rotate(a * 1.7);
      switch (i % 4) {
        case 0: oval(c, 0, 4, 7, 10, 0, INK); oval(c, 0, 4, 4.6, 7.6, 0, '#fff4e6'); line(c, 0, -3, 0, -13, 6.5, INK); line(c, 0, -3, 0, -12, 3, '#ff2338'); break;
        case 1: c.beginPath(); c.arc(0, 0, 10, 0, TAU); c.lineWidth = 7; c.strokeStyle = INK; c.stroke(); c.lineWidth = 3.4; c.strokeStyle = YELLOW; c.stroke(); break;
        case 2: dot(c, 0, 0, 9, INK); dot(c, 0, 0, 6.4, i & 4 ? TEAL : PINK); dot(c, -2, -2, 2, '#fff'); break;
        default: stamp(c, i & 4 ? 'p-nut' : 'p-spring', 0.5, 0.5, 0.8);
      }
      c.restore();
    }
  }

  /* Cabine de metamorfose: madeira pintada, toldo listrado, janela com um gorila de fantoche e cortina na porta. */
  const FUR = '#4a3224', SKIN = '#c9a27d';
  /* A gorila Monga, de pé em (0, 0). arm: 0 braços baixos, 1 erguidos; beat balança os punhos no peito. */
  function monga(c, t, arm, beat) {
    const hand = s => { const u = beat ? Math.max(0, Math.sin(t * 18 + (s > 0 ? Math.PI : 0))) : 0; return beat ? [s * (16 + 18 * u), -92 - 8 * u] : [s * (78 - 14 * arm), -36 - 150 * arm]; };
    for (const s of [-1, 1]) { line(c, s * 22, -52, s * 34, -8, 30, INK); line(c, s * 22, -52, s * 34, -8, 23, FUR); oval(c, s * 38, -7, 22, 10, 0, INK); oval(c, s * 38, -8, 18, 7, 0, SKIN); }
    oval(c, 0, -90, 56, 54, 0, INK); oval(c, 0, -90, 52, 50, 0, FUR); oval(c, 0, -82, 30, 32, 0, SKIN);
    dot(c, 0, -152, 35, INK); dot(c, 0, -152, 31.5, FUR); for (const s of [-1, 1]) { dot(c, s * 33, -160, 10, INK); dot(c, s * 33, -160, 6.5, SKIN); }
    oval(c, 0, -143, 23, 19, 0, SKIN); for (const s of [-1, 1]) { dot(c, s * 10, -160, 7, '#fff'); dot(c, s * 9.4, -159, 3.2, INK); line(c, s * 19, -173, s * 4, -166, 5, INK); dot(c, s * 4, -147, 2.2, INK); }
    oval(c, 0, -134, 13, 9, 0, INK); oval(c, 0, -131, 8, 4.5, 0, '#e8414f'); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 10, -140); c.lineTo(s * 7, -131); c.lineTo(s * 4, -141); c.closePath(); c.fillStyle = '#fff'; c.fill(); }
    for (let i = -1; i <= 1; i++) line(c, i * 9, -183, i * 14, -194, 6, INK);
    for (const s of [-1, 1]) { const [hx, hy] = hand(s); line(c, s * 44, -112, hx, hy, 29, INK); line(c, s * 44, -112, hx, hy, 22, FUR); dot(c, hx, hy, 17, INK); dot(c, hx, hy, 13.5, SKIN); }
  }
  /* Onde a gorila está enquanto a cabine ainda está de pé: sobe por trás, urra e salta para cima dela. */
  function mongaPose(hp) {
    const S = K.booth; if (hp < S.roar - 0.15) return null;
    if (hp < S.jump) { const q = smooth(clamp((hp - S.roar + 0.15) / 0.3, 0, 1)); return { y: -92 * q, s: 0.5 + 0.5 * q, arm: q, beat: hp > S.roar + 0.2 }; }
    const q = clamp((hp - S.jump) / (S.time - S.jump), 0, 1);
    return { y: q < 0.55 ? -92 - 190 * Math.sin(q / 0.55 * Math.PI / 2) : -282 + 222 * Math.pow((q - 0.55) / 0.45, 2), s: 1, arm: 1, beat: false, over: q > 0.3 };
  }
  /* A barraca destruída: tábuas voando e a gorila batendo no peito em cima dos destroços, até sumir. */
  function rubble(c, it, t) {
    const a = it.t;
    for (let i = 0; i < 14; i++) {
      const dir = (i - 6.5) / 6.5, fall = Math.min(a, 0.9 + (i % 3) * 0.12), x = dir * (40 + 190 * fall), y = Math.min(-6, -90 - (i % 4) * 14 - (260 + (i % 5) * 50) * fall + 620 * fall * fall);
      c.save(); c.translate(x, y); c.rotate(dir * fall * 7 + i); rrect(c, -16, -5, 32, 10, 3); c.fillStyle = i % 3 === 0 ? RED : i % 3 === 1 ? CREAM : '#b86a2b'; c.fill(); outline(c, 2.4); c.restore();
    }
    if (a < 1.9) { c.globalAlpha = clamp((1.9 - a) / 0.4, 0, 1); c.save(); c.translate(0, -10 - Math.abs(Math.sin(a * 9)) * 16 * clamp(1 - a, 0, 1)); monga(c, t, 0.3, true); c.restore(); c.globalAlpha = 1; }
    for (let i = 0; i < 5; i++) { const p = clamp(a / 0.8 + i * 0.05, 0, 1); c.globalAlpha = (1 - p) * 0.9; dot(c, (i - 2) * 34 * (1 + p), -14 - p * 26, 14 + p * 20, 'rgba(255,241,208,.95)'); } c.globalAlpha = 1;
    for (const [x, w, r] of [[-36, 62, -0.12], [28, 54, 0.2], [0, 80, 0.02]]) { c.save(); c.translate(x, -7); c.rotate(r); rrect(c, -w / 2, -6, w, 12, 3); c.fillStyle = '#b86a2b'; c.fill(); outline(c, 3); c.restore(); }
  }
  function booth(c, it, t, layer) {
    c.scale(1.25, 1.25);                                         // o palhaço precisa caber na porta
    if (it.broke) { rubble(c, it, t); return; }
    const hp0 = it.hp || 0, p0 = mongaPose(hp0), pose = p0 && (p0.over ? layer === 'front' : layer === 'back') ? p0 : null, draw = () => { c.save(); c.translate(0, pose.y); c.scale(pose.s, pose.s); monga(c, t, pose.arm, pose.beat); c.restore(); };
    if (pose && !pose.over) draw();
    const hp = it.hp || 0, S = K.booth, open = it.on === 0 ? 0 : clamp((hp - S.swap + 0.1) / 0.25, 0, 1), W = 44;
    if (layer !== 'front') {
      oval(c, 0, -3, 62, 9, 0, 'rgba(43,16,54,.25)');
      rrect(c, -W, -138, W * 2, 138, 6); c.fillStyle = '#b86a2b'; c.fill(); c.save(); c.clip(); c.strokeStyle = 'rgba(80,35,10,.5)'; c.lineWidth = 2;
      for (let x = -W + 11; x < W; x += 11) { c.beginPath(); c.moveTo(x, -140); c.lineTo(x, 0); c.stroke(); } c.restore(); rrect(c, -W, -138, W * 2, 138, 6); outline(c, 3.6);
      for (let i = 0; i < 4; i++) { const x0 = -W - 6 + i * 25; c.beginPath(); c.moveTo(x0, -150); c.lineTo(x0 + 25, -150); c.lineTo(x0 + 25, -128); c.quadraticCurveTo(x0 + 12.5, -118, x0, -128); c.closePath(); c.fillStyle = i & 1 ? CREAM : RED; c.fill(); outline(c, 3); }
      rrect(c, -34, -112, 68, 20, 5); c.fillStyle = PURPLE; c.fill(); outline(c, 3);
      c.font = '800 14px Grandstander, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 3; c.strokeStyle = INK; c.strokeText('MONGA', 0, -101); c.fillStyle = YELLOW; c.fillText('MONGA', 0, -101);
      c.beginPath(); c.moveTo(-26, -84); c.lineTo(-26, -66); c.quadraticCurveTo(0, -100, 26, -66); c.lineTo(26, -84); c.closePath(); c.save(); c.beginPath(); c.arc(0, -66, 26, Math.PI, 0); c.lineTo(26, -44); c.lineTo(-26, -44); c.closePath(); c.fillStyle = '#2b1036'; c.fill(); c.clip();
      const pop = 1 + (hp > 0 ? 0.35 * Math.sin(Math.min(1, hp / 0.5) * Math.PI) : 0), bob = Math.sin(t * 3.4 + it.ph) * 3 - (hp > 0 ? 6 : 0), ar = hp > 0 ? Math.sin(t * 22) * 10 : Math.sin(t * 3) * 3;      // o gorila espia; na troca, sacode os braços
      c.translate(0, -56 + bob); c.scale(pop, pop);
      line(c, -17, 22, -22, -4 + ar, 8, INK); line(c, -17, 22, -22, -4 + ar, 4, '#4a3224'); line(c, 17, 22, 22, -4 - ar, 8, INK); line(c, 17, 22, 22, -4 - ar, 4, '#4a3224');
      dot(c, 0, 4, 19, INK); dot(c, 0, 4, 16.4, '#4a3224'); oval(c, 0, 8, 11, 8.5, 0, '#c9a27d'); dot(c, -5, 2, 3.6, '#fff'); dot(c, 5, 2, 3.6, '#fff'); dot(c, -4.6, 2.6, 1.7, INK); dot(c, 5.4, 2.6, 1.7, INK);
      line(c, -9, -3, -2, -1, 3, INK); line(c, 9, -3, 2, -1, 3, INK); dot(c, -2.5, 8, 1.2, INK); dot(c, 2.5, 8, 1.2, INK); line(c, -5, 13, 5, 13, 2.2, INK); c.restore();
      c.beginPath(); c.moveTo(-26, -84); c.lineTo(-26, -66); c.quadraticCurveTo(0, -100, 26, -66); c.lineTo(26, -84); c.closePath(); outline(c, 3.2);
    }
    if (layer !== 'back') {                                    // cortina da porta: fechada, balança; na troca, sobe e solta fumaça de confete
      const lift = open * 64, sway = Math.sin(t * 2.2 + it.ph) * 2;
      c.save(); c.beginPath(); c.rect(-30, -66 - 4, 60, 70); c.clip();
      for (let i = 0; i < 5; i++) { rrect(c, -30 + i * 12, -64 - lift + sway * (i & 1 ? 1 : -1), 12, 66, 2); c.fillStyle = i & 1 ? CREAM : RED; c.fill(); outline(c, 2.4); }
      c.restore();
      if (hp > S.swap - 0.2 && hp < S.swap + 0.5) for (let i = 0; i < 12; i++) { const p = (hp - S.swap + 0.2) / 0.7 + i * 0.07, a = i * 2.4 + t * 3; c.globalAlpha = clamp(1 - p, 0, 1); dot(c, Math.cos(a) * 14 * (1 + p * 3), -50 + Math.sin(a) * 10 - p * 50, 8 + p * 12, i % 3 === 0 ? PINK : i % 3 === 1 ? YELLOW : 'rgba(255,244,230,.95)'); } c.globalAlpha = 1;
    }
    if (pose && pose.over) draw();                               // no fim do salto ela passa na frente
  }

  const MARGIN = { rock: 80, cart: 120, fan: 500, booth: 420, swirl: 280, keg: 230, lona: 130, nails: 120, trap: 330, ticket: 90 };
  function draw(c, it, t, layer) {
    c.save(); c.translate(it.x, it.y);
    switch (it.k) {
      case 'swirl': if (it.on) swirl(c, it, t, layer); break;
      case 'booth': booth(c, it, t, layer); break;
      case 'rock': c.translate(0, -K.rock.r); c.rotate(it.free ? it.a : it.x / K.rock.r); stamp(c, 'rock', 0.5, 0.5); break;
      case 'fan': c.rotate(it.a * 0.6); fan(c, it, t); break;
      case 'cart': {                      // carrinho sem dono: rodas girando, tremendo, com risquinhos de susto
        c.rotate(it.free ? it.a : it.a + Math.sin(t * 23) * 0.05); c.translate(0, -8 + Math.abs(Math.sin(t * 19)) * -4); if (it.free) { stamp(c, 'popcorn', 0.5, 0.55); break; }
        stamp(c, 'popcorn', 0.5, 0.94);
        for (const x of [-22, 22]) { dot(c, x, 0, 12, INK); dot(c, x, 0, 8.4, YELLOW); for (let k = 0; k < 2; k++) { const a = it.x / 12 + k * Math.PI / 2; line(c, x - Math.cos(a) * 7, -Math.sin(a) * 7, x + Math.cos(a) * 7, Math.sin(a) * 7, 2.2, INK); } dot(c, x, 0, 3, RED); }
        for (let i = 0; i < 3; i++) { const y = -24 - i * 22, w = 16 + 10 * Math.sin(t * 17 + i * 2); line(c, -48, y, -48 - w, y, 4, '#fff'); }
        break;
      }
      case 'keg': {
        const s = Math.sin(t * 1.9 + it.ph); c.translate(s * 5, Math.sin(t * 2.4 + it.ph) * 7); c.rotate(s * 0.05);
        for (const x of [-20, 0, 20]) line(c, x * 0.9, -34, x * 1.7, -84, 2.6, INK);
        c.save(); c.translate(0, -128); c.scale(0.86, 0.86); stamp(c, 'balloons', 0.5, 0.5); c.restore();
        stamp(c, 'barrel', 0.5, 0.56, 1.05); const f = 0.7 + 0.3 * Math.sin(t * 31 + it.ph); starPath(c, 11, -43, 8 * f, 0.42, t * 5, 6); c.fillStyle = '#ffe680'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#ff7a1f'; c.stroke();
        break;
      }
      case 'lona': {                      // o lado de trás fica mais alto: a lona olha para a frente
        c.rotate(it.a); const q = it.va ? clamp(it.t * 2.6, 0, 1) : 1, sag = 5 + (1 - q) * (Math.cos(q * 19) * 26);
        for (const [x, y] of [[-46, -62], [44, -24]]) { line(c, x, y, x - 6, 2, 9, INK); line(c, x, y, x - 6, 0, 4.4, '#c9b8dc'); } line(c, -46, -30, 40, -4, 6.5, INK); line(c, -46, -30, 40, -4, 2.8, '#c9b8dc');
        const mx = -4 - sag * 0.4, my = -44 + sag * 1.6, cloth = () => { c.beginPath(); c.moveTo(-54, -68); c.quadraticCurveTo(mx, my, 54, -26); c.lineTo(51, -15); c.quadraticCurveTo(mx, my + 13, -57, -57); c.closePath(); };
        cloth(); c.fillStyle = CREAM; c.fill(); c.save(); c.clip(); c.fillStyle = RED; for (let i = 0; i < 5; i++) c.fillRect(-58 + i * 24, -90, 12, 110); c.restore(); cloth(); outline(c, 3.6);
        for (const [x, y] of [[-55, -62], [53, -20]]) { dot(c, x, y, 8, INK); dot(c, x, y, 5, YELLOW); }
        c.globalAlpha = 0.9; for (let i = 0; i < 2; i++) { const p = (t * 1.5 + it.ph + i * 0.5) % 1; c.save(); c.translate(6 + p * 34, -74 - p * 19); c.rotate(-0.5); c.globalAlpha = (1 - p) * 0.9; c.beginPath(); c.moveTo(-6, -11); c.lineTo(6, 0); c.lineTo(-6, 11); c.lineCap = c.lineJoin = 'round'; c.lineWidth = 8; c.strokeStyle = INK; c.stroke(); c.lineWidth = 3.8; c.strokeStyle = '#fff4e6'; c.stroke(); c.restore(); }
        break;
      }
      case 'nails': {
        c.rotate(it.a); if (it.free) { stamp(c, 'nails', 0.5, 0.5); break; }
        const hop = it.va ? Math.max(0, Math.sin(Math.min(1, it.t * 2) * Math.PI)) * 34 : 0; stamp(c, 'nails', 0.5, 0.84);
        c.save(); c.translate(38, -34 - hop); c.rotate(Math.sin(t * 2 + it.ph) * 0.06 + hop * 0.02); stamp(c, 'turban', 0.5, 0.86, 0.95); c.restore();
        break;
      }
      case 'trap': {
        c.rotate(it.free ? it.a : 0); const y = -K.trap.ring, shut = it.va ? clamp(it.t * 9, 0, 1) : 0;
        if (!it.free) {
          for (const x of [-26, 26]) { line(c, x, 6, x * 0.25, y + K.trap.r + 4, 8.5, INK); line(c, x, 4, x * 0.25, y + K.trap.r + 6, 3.8, '#fff4e6'); }
          const got = !it.v && !it.va, r = K.trap.r;
          c.beginPath(); c.ellipse(0, y, 25, r, 0, 0, TAU); c.lineWidth = 17; c.strokeStyle = INK; c.stroke(); c.lineWidth = 10; c.strokeStyle = got ? YELLOW : '#fff4e6'; c.stroke();
          c.setLineDash([20, 20]); c.lineDashOffset = -t * 30; c.strokeStyle = got ? '#fff4e6' : TEAL; c.stroke(); c.setLineDash([]);
          for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, on = (Math.floor(t * 5) + i) % 2; dot(c, Math.cos(a) * 25, y + Math.sin(a) * r, 5, INK); dot(c, Math.cos(a) * 25, y + Math.sin(a) * r, 3, on ? '#ffe680' : PINK); }
        }
        rrect(c, -44, -7, 88, 11, 5); c.fillStyle = PURPLE; c.fill(); outline(c, 3.2);
        for (const s of [-1, 1]) { c.save(); c.scale(s, 1); c.translate(-38, -4); c.rotate(-0.95 + shut * 0.95); stamp(c, 'jaw', 4 / 48, 40 / 46); c.restore(); }
        const q = Math.sin(t * 6 + it.ph) * 1.2; dot(c, 0, -13, 10 + q, INK); dot(c, 0, -13, 7 + q, RED); dot(c, -2.4, -15.6, 2, '#fff');      // nariz de palhaço como isca
        break;
      }
      case 'ticket': {
        c.translate(0, Math.sin(t * 2.6 + it.ph) * 9); const k = Math.cos(t * 2.2 + it.ph); c.save(); c.scale((k < 0 ? -1 : 1) * (0.35 + 0.65 * Math.abs(k)), 1); stamp(c, 'ticket', 0.5, 0.5, 1.15); c.restore();
        for (let i = 0; i < 4; i++) { const a = t * 1.4 + i / 4 * TAU; starPath(c, Math.cos(a) * 66, Math.sin(a) * 42, 4 + 3 * Math.sin(t * 7 + i * 2), 0.3, 0, 4); c.fillStyle = '#fff8d0'; c.fill(); }
        break;
      }
    }
    c.restore();
  }

  CCR.chaosArt = { prepare, draw, MARGIN };
})(typeof globalThis !== 'undefined' ? globalThis : window);
