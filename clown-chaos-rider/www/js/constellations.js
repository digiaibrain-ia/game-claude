/* constellations.js — desenhos feitos de estrelas no espaço: formas, letras e palavras.
   Aqui só há geometria: cada desenho vira uma lista de pontos e de ligações entre eles.
   Quem coloca no mundo é o world.js; quem acende as linhas, o circus-art.js. */
(function (root) {
  'use strict';
  const CCR = root.CCR;
  const { TAU } = CCR.math;

  /* Letras em traços sobre uma grade de 4 linhas; todo ponto do traço é uma estrela. */
  const LETTERS = {
    C: ['2,0 1,0 0,1 0,2 0,3 1,4 2,4'],
    H: ['0,0 0,1 0,2 0,3 0,4', '2,0 2,1 2,2 2,3 2,4', '0,2 1,2 2,2'],
    A: ['0,4 0,3 0,2 0,1 1,0 2,1 2,2 2,3 2,4', '0,2 1,2 2,2'],
    O: ['1,0 0,1 0,2 0,3 1,4 2,3 2,2 2,1 1,0'],
    S: ['2,0 1,0 0,1 1,2 2,3 1,4 0,4'],
    I: ['0,0 0,1 0,2 0,3 0,4'],
    R: ['0,4 0,3 0,2 0,1 0,0 1,0 2,1 1,2 0,2', '1,2 2,3 2,4'],
    U: ['0,0 0,1 0,2 0,3 1,4 2,3 2,2 2,1 2,0'],
    V: ['0,0 0.33,1.33 0.67,2.67 1,4 1.33,2.67 1.67,1.33 2,0'],
    P: ['0,4 0,3 0,2 0,1 0,0 1,0 2,1 1,2 0,2'],
    W: ['0,0 0.25,1.33 0.5,2.67 0.75,4 1.5,2 2.25,4 2.5,2.67 2.75,1.33 3,0']
  };

  /* Junta pontos e ligações, sem repetir o ponto em que dois traços se encontram. */
  class Sketch {
    constructor() { this.pts = []; this.links = []; this.at = {}; }
    point(x, y) {
      const k = Math.round(x * 100) + '/' + Math.round(y * 100);
      if (this.at[k] === undefined) { this.at[k] = this.pts.length; this.pts.push([x, y]); }
      return this.at[k];
    }
    stroke(list) { let from = -1; for (const p of list) { const i = this.point(p[0], p[1]); if (from >= 0 && from !== i) this.links.push([from, i]); from = i; } }
    /* Polígono fechado com n estrelas em cada lado. */
    loop(corners, n) {
      const list = [];
      corners.forEach((a, i) => { const b = corners[(i + 1) % corners.length]; for (let k = 0; k < n; k++) list.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); });
      list.push(corners[0]); this.stroke(list);
    }
  }
  const around = (n, r, a0) => Array.from({ length: n }, (_, i) => { const a = a0 + i / n * TAU, q = typeof r === 'function' ? r(i) : r; return [Math.cos(a) * q, Math.sin(a) * q]; });

  function write(s, word, unit) {
    let x = 0;
    for (const ch of word) {
      let wide = 0;
      for (const st of LETTERS[ch]) s.stroke(st.split(' ').map(q => { const p = q.split(',').map(Number); wide = Math.max(wide, p[0]); return [(x + p[0]) * unit, p[1] * unit]; }));
      x += wide + 1.15;
    }
  }

  const SHAPES = {
    triangulo: s => s.loop(around(3, 215, -TAU / 4), 4),
    losango: s => s.loop([[0, -220], [170, 0], [0, 220], [-170, 0]], 3),
    espiral: s => s.stroke(Array.from({ length: 17 }, (_, i) => { const a = Math.sqrt(i / 16) * TAU * 1.75, r = 26 + 200 * Math.sqrt(i / 16); return [Math.cos(a) * r, Math.sin(a) * r]; })),
    onda: s => s.stroke(Array.from({ length: 16 }, (_, i) => [i * 66, Math.sin(i / 15 * TAU * 1.5) * 120])),
    estrela: s => s.loop(around(10, i => (i % 2 ? 100 : 235), -TAU / 4), 2)
  };
  const WORDS = { VIP: 88, WOW: 84, CHAOS: 74, CIRCUS: 72 };         // tamanho da grade (px)
  const NAMES = { triangulo: 'TRIÂNGULO', losango: 'LOSANGO', espiral: 'ESPIRAL', onda: 'ONDA', estrela: 'ESTRELA' };
  const COLORS = ['#5ff3ff', '#ff7ad9', '#ffe45c', '#8dff8a', '#b69bff'];

  /* Sorteio: formas são as mais comuns, depois letras soltas e palavras. */
  const pick = r => { const t = r(); return t < 0.6 ? r.pick(Object.keys(SHAPES)) : t < 0.8 ? r.pick(['C', 'H', 'A', 'O', 'S']) : r.pick(Object.keys(WORDS)); };

  /* Monta o desenho centrado em (x, y). bonus: estrelas extras para quem completar. */
  function make(name, x, y, tint) {
    const s = new Sketch(), word = !!WORDS[name];
    if (SHAPES[name]) SHAPES[name](s); else write(s, name, WORDS[name] || 98);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const p of s.pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    const ox = x - (x0 + x1) / 2, oy = y - (y0 + y1) / 2;
    return {
      name, label: NAMES[name] || name, x, y, w: x1 - x0, h: y1 - y0, col: COLORS[(tint || 0) % COLORS.length], key: 0,
      pts: s.pts.map(p => ({ x: p[0] + ox, y: p[1] + oy, lit: false, t: 0 })), links: s.links,
      got: 0, done: false, t: 0, bonus: Math.round(s.pts.length * (word ? 1.5 : 1))
    };
  }

  CCR.constellations = { make, pick, SHAPES: Object.keys(SHAPES), LETTERS: ['C', 'H', 'A', 'O', 'S'], WORDS: Object.keys(WORDS) };
})(typeof globalThis !== 'undefined' ? globalThis : window);
