/* particles.js — partículas e textos flutuantes.
   Os objetos são criados uma única vez e reaproveitados em rodízio: por mais longa que
   seja a corrida, a memória não cresce e o coletor de lixo não engasga o jogo. */
(function (root) {
  'use strict';
  const CCR = root.CCR;
  const { TAU, clamp } = CCR.math;
  const { INK, starPath } = CCR.sprites;

  const MAX = 460, MAX_TEXT = 9;
  const PARTY = ['#ff2338', '#ffc629', '#17c3b2', '#ff4f9a', '#2f8fe8', '#7a3df0', '#fff4e6'];
  const rnd = (a, b) => a + (b - a) * Math.random();
  const pick = arr => arr[Math.random() * arr.length | 0];

  class Particles {
    constructor() {
      this.list = [];
      for (let i = 0; i < MAX; i++) this.list.push({ on: false, k: '', x: 0, y: 0, vx: 0, vy: 0, t: 0, life: 1, s: 1, s2: 1, col: '', a: 0, va: 0, g: 0, d: 0, top: false });
      this.next = 0;
      this.texts = [];
      for (let i = 0; i < MAX_TEXT; i++) this.texts.push({ on: false, s: '', x: 0, y: 0, t: 0, life: 1, size: 30, col: '#fff', rot: 0, fixed: false, row: 0, wide: 0, sum: 0 });
      this.nextText = 0; this.total = null;
      this.density = 1;               // cai sozinha em aparelhos lentos
      this.zoom = 1;
      this.ground = null;             // altura do chão em x: os pedaços do veículo e as pipocas quicam nela
    }
    clear() { for (const p of this.list) p.on = false; for (const t of this.texts) t.on = false; }
    count() { let n = 0; for (const p of this.list) if (p.on) n++; return n; }

    /* k: tipo; s: tamanho inicial; s2: tamanho final; g: gravidade; d: freio do ar */
    add(k, x, y, vx, vy, life, s, s2, col, g, d, top) {
      const p = this.list[this.next]; this.next = (this.next + 1) % MAX;
      p.on = true; p.k = k; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.t = 0; p.life = life; p.s = s; p.s2 = s2; p.col = col;
      p.g = g || 0; p.d = d || 0; p.a = rnd(0, TAU); p.va = rnd(-9, 9); p.top = !!top;
      return p;
    }
    n(count) { return Math.max(1, Math.round(count * this.density)); }

    /* ---------- receitas ---------- */
    confetti(x, y, count, dir, spread, speed, top) {
      for (let i = this.n(count); i--;) {
        const a = dir + rnd(-spread, spread), v = speed * rnd(0.35, 1);
        this.add('confetti', x, y, Math.cos(a) * v, Math.sin(a) * v, rnd(0.8, 1.7), rnd(6, 11), 0, pick(PARTY), 620, 1.9, top !== false);
      }
    }
    ring(x, y, r0, r1, life, width, col) { const p = this.add('ring', x, y, 0, 0, life, r0, r1, col); p.a = width; return p; }
    smoke(x, y, count, dir, spread, speed, cols, size) {
      for (let i = this.n(count); i--;) { const a = dir + rnd(-spread, spread), v = speed * rnd(0.3, 1); this.add('smoke', x, y, Math.cos(a) * v, Math.sin(a) * v, rnd(0.4, 0.8), size * rnd(0.4, 0.7), size * rnd(1.1, 1.9), pick(cols), -40, 2.6); }
    }
    sparks(x, y, count, dir, spread, speed, col) {
      for (let i = this.n(count); i--;) { const a = dir + rnd(-spread, spread), v = speed * rnd(0.4, 1); this.add('spark', x, y, Math.cos(a) * v, Math.sin(a) * v, rnd(0.18, 0.42), rnd(2, 3.4), 0, col || pick(['#ffe680', '#ffffff', '#ffa63d']), 900, 1); }
    }
    water(x, y, count, dir, spread, speed) {
      for (let i = this.n(count); i--;) { const a = dir + rnd(-spread, spread), v = speed * rnd(0.4, 1); this.add('drop', x, y, Math.cos(a) * v, Math.sin(a) * v, rnd(0.4, 0.9), rnd(3, 7), 1, pick(['#58cdff', '#c9f1ff', '#2b9ff0']), 1100, 0.4); }
    }
    dust(x, y, count, col) {
      for (let i = this.n(count); i--;) this.add('smoke', x + rnd(-14, 14), y, rnd(-130, 60), rnd(-110, -10), rnd(0.3, 0.6), rnd(5, 9), rnd(12, 22), col, -30, 3);
    }
    mud(x, y, count) {
      for (let i = this.n(count); i--;) this.add('drop', x, y, rnd(-260, 220), rnd(-420, -120), rnd(0.4, 0.8), rnd(4, 8), 3, pick(['#7a4a2b', '#a86c42', '#5a3018']), 1300, 0.5, true);
    }
    fire(x, y, vx, vy, size) { this.add('fire', x, y, vx + rnd(-60, 60), vy + rnd(-60, 60), rnd(0.2, 0.42), size * rnd(0.7, 1.1), 1, '#ffb02b', -120, 2); }
    twinkle(x, y, count, reach, col) {
      for (let i = this.n(count); i--;) { const a = rnd(0, TAU), v = rnd(30, reach); this.add('twinkle', x, y, Math.cos(a) * v, Math.sin(a) * v, rnd(0.35, 0.8), rnd(4, 9), 0, col || pick(['#ffe680', '#ffffff', '#9ff0ff', '#ffb8df']), 0, 2.2, true); }
    }
    /* Pedaços do veículo: saltam girando e quicam na pista. names: figurinhas de chaos-art.js */
    pieces(x, y, names, vx, power) {
      for (const k of names) { const p = this.add('part', x, y - 14, vx * rnd(0.45, 1.15) + rnd(-260, 260), -power * rnd(0.55, 1.1), rnd(1.5, 2.2), rnd(0.95, 1.3), 1, k, 1250, 0.15, true); p.va = rnd(8, 20) * (Math.random() < 0.5 ? -1 : 1); }
    }
    corn(x, y, count, speed) {
      for (let i = this.n(count); i--;) { const a = -Math.PI / 2 + rnd(-1.5, 1.5), v = speed * rnd(0.35, 1); this.add('corn', x, y, Math.cos(a) * v, Math.sin(a) * v, rnd(0.9, 1.7), rnd(6, 10), 0, pick(['#fff4d6', '#ffe9a0', '#ffffff']), 1050, 0.7, true); }
    }
    boom(x, y, size) {
      this.ring(x, y, 20 * size, 210 * size, 0.42, 26 * size, '#fff4e6'); this.ring(x, y, 10 * size, 150 * size, 0.34, 40 * size, '#ff7a1f');
      this.smoke(x, y, 16, 0, Math.PI, 420 * size, ['#5b3a7a', '#8a6fa8', '#3b2256'], 34 * size);
      for (let i = this.n(20); i--;) { const a = rnd(0, TAU), v = rnd(80, 520) * size; this.add('fire', x, y, Math.cos(a) * v, Math.sin(a) * v, rnd(0.25, 0.6), rnd(16, 30) * size, 2, '#ffb02b', -60, 3, true); }
      this.sparks(x, y, 14, 0, Math.PI, 900 * size);
    }
    /* Fogos de artifício: estrelas que se espalham em círculo, de uma cor só. */
    firework(x, y, r, col) {
      const n = this.n(22);
      for (let i = 0; i < n; i++) { const a = i / n * TAU + rnd(-0.06, 0.06), v = r * rnd(2.0, 2.5); this.add('comet', x, y, Math.cos(a) * v, Math.sin(a) * v, rnd(0.7, 1.05), 5.5, 1, col, 160, 2.3, true); }
      this.ring(x, y, 6, r * 0.8, 0.3, 14, '#ffffff');
    }

    /* ---------- textos ---------- */
    /* Texto preso a um ponto do mundo (+3 numa estrela, por exemplo). */
    text(s, x, y, size, col, life) {
      for (const t of this.texts) if (t.on && !t.fixed && t.t < 0.4 && Math.abs(t.x - x) * this.zoom < 120 && Math.abs(t.y - y) * this.zoom < 28) y = t.y - 34 / this.zoom;   // não escreve em cima de outro
      return this.letter(s, x, y, size, col, life || 0.9, false);
    }
    /* Soma corrente de estrelas: um texto só, que cresce e acompanha o piloto (ver follow). */
    tally(n, x, y, col) {
      let t = this.total; if (!t || !t.on || !t.sum) { t = this.total = this.letter('', x, y, 22, col, 0.9, false); t.rot = -0.05; }
      t.sum += n; t.s = '+' + t.sum; t.wide = 0; t.size = Math.min(32, 21 + t.sum * 0.16); t.t = Math.min(t.t, 0.09); this.follow(x, y);
    }
    follow(x, y) { const t = this.total; if (t && t.on && t.sum) { t.x = x + 66 / this.zoom; t.y = y - 30 / this.zoom; } }
    /* Grito no alto da tela: no máximo dois ao mesmo tempo, um embaixo do outro. */
    shout(s, size, col, life) {
      let row = 0;
      for (const t of this.texts) if (t.on && t.fixed) { if (t.t > 0.7 && t.row === 0) t.on = false; else if (t.row === 0) row = 1; }
      if (row) for (const t of this.texts) if (t.on && t.fixed && t.row === 1) t.on = false;
      const t = this.letter(s, 0, 0, size, col, life || 1.25, true); t.row = row; return t;
    }
    letter(s, x, y, size, col, life, fixed) {
      const t = this.texts[this.nextText]; this.nextText = (this.nextText + 1) % MAX_TEXT;
      t.on = true; t.s = s; t.x = x; t.y = y; t.t = 0; t.life = life; t.size = size; t.col = col || '#ffc629'; t.rot = rnd(-0.06, 0.06); t.fixed = fixed; t.row = 0; t.wide = 0; t.sum = 0;
      return t;
    }

    update(dt) {
      for (const p of this.list) {
        if (!p.on) continue;
        p.t += dt; if (p.t >= p.life) { p.on = false; continue; }
        if (p.d) { const k = Math.exp(-p.d * dt); p.vx *= k; p.vy *= k; }
        if ((p.k === 'part' || p.k === 'corn') && this.ground && p.vy > 0) {
          const y = this.ground(p.x) - (p.k === 'part' ? 12 : 5); if (p.y > y) { p.y = y; p.vy *= p.k === 'part' ? -0.58 : -0.4; p.vx *= 0.8; p.va *= -0.7; }
        }
        p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.k === 'ring' ? 0 : p.va * dt;
      }
      for (const t of this.texts) if (t.on) { t.t += dt; if (t.t >= t.life) t.on = false; }
    }

    /* Desenha uma camada: atrás (false) ou na frente (true) do piloto. Usa coordenadas de mundo. */
    draw(c, top) {
      for (const p of this.list) {
        if (!p.on || p.top !== top) continue;
        const q = p.t / p.life, s = p.s + (p.s2 - p.s) * q;
        switch (p.k) {
          case 'confetti': {
            const w = p.s, h = p.s * 0.62 * Math.abs(Math.cos(p.a * 1.7)) + 1; c.globalAlpha = q > 0.75 ? (1 - q) * 4 : 1; c.fillStyle = p.col;
            const cs = Math.cos(p.a), sn = Math.sin(p.a); c.beginPath(); c.moveTo(p.x - cs * w - sn * h, p.y - sn * w + cs * h); c.lineTo(p.x + cs * w - sn * h, p.y + sn * w + cs * h); c.lineTo(p.x + cs * w + sn * h, p.y + sn * w - cs * h); c.lineTo(p.x - cs * w + sn * h, p.y - sn * w - cs * h); c.fill();
            break;
          }
          case 'part': c.globalAlpha = q > 0.85 ? (1 - q) / 0.15 : 1; c.save(); c.translate(p.x, p.y); c.rotate(p.a); CCR.props.stamp(c, p.col, 0.5, 0.5, p.s * clamp(0.62 / this.zoom, 1, 1.8)); c.restore(); break;
          case 'corn': { c.globalAlpha = q > 0.8 ? (1 - q) * 5 : 1; const r = p.s * 0.62; c.fillStyle = INK; c.beginPath(); for (let i = 0; i < 3; i++) { const a = p.a + i * 2.1, x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r; c.moveTo(x + r + 2.2, y); c.arc(x, y, r + 2.2, 0, TAU); } c.fill(); c.fillStyle = p.col; c.beginPath(); for (let i = 0; i < 3; i++) { const a = p.a + i * 2.1, x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r; c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); } c.fill(); break; }
          case 'smoke': c.globalAlpha = (1 - q) * 0.8; c.fillStyle = p.col; c.beginPath(); c.arc(p.x, p.y, s, 0, TAU); c.fill(); break;
          case 'fire': c.globalAlpha = 1 - q * 0.5; c.fillStyle = q < 0.25 ? '#fff3b8' : q < 0.55 ? '#ffb02b' : '#ff5a1f'; c.beginPath(); c.arc(p.x, p.y, Math.max(0.5, s), 0, TAU); c.fill(); break;
          case 'spark': c.globalAlpha = 1 - q; c.strokeStyle = p.col; c.lineWidth = p.s; c.lineCap = 'round'; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 0.032, p.y - p.vy * 0.032); c.stroke(); break;
          case 'drop': c.globalAlpha = 1 - q * q; c.fillStyle = p.col; c.beginPath(); c.arc(p.x, p.y, Math.max(0.5, s), 0, TAU); c.fill(); break;
          case 'ring': { const e = 1 - (1 - q) * (1 - q); c.globalAlpha = 1 - q; c.strokeStyle = p.col; c.lineWidth = p.a * (1 - q) + 1; c.beginPath(); c.arc(p.x, p.y, p.s + (p.s2 - p.s) * e, 0, TAU); c.stroke(); break; }
          case 'twinkle': c.globalAlpha = 1 - q; c.fillStyle = p.col; starPath(c, p.x, p.y, Math.max(0.5, p.s * (1 - q * 0.6)), 0.3, p.a, 4); c.fill(); break;
          case 'comet': c.globalAlpha = 1 - q * q; c.strokeStyle = p.col; c.lineWidth = Math.max(1, s); c.lineCap = 'round'; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 0.05, p.y - p.vy * 0.05); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(p.x, p.y, s * 0.5, 0, TAU); c.fill(); break;
        }
      }
      c.globalAlpha = 1;
    }

    /* Textos em tamanho fixo de tela: chegam com um salto e sobem devagar.
       view: { w, h, tall, head (altura do placar), safeL, safeR (margens), sx(x), sy(y) } */
    drawTexts(c, view) {
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
      for (const t of this.texts) {
        const at = !t.on || t.fixed ? null : view.at ? view.at(t.x, t.y) : [view.sx(t.x), view.sy(t.y)];
        if (!t.on || (at && Math.abs(at[1] - view.h / 2) > view.h / 2 + 40)) continue;      // o que saiu da tela não volta como texto
        // entra crescendo além do ponto e sai encolhendo: sem transparência, que mostraria o contorno por trás das letras
        const q = t.t / t.life, end = (t.life - t.t) / 0.17, pop = t.t < 0.12 ? t.t / 0.12 * 1.28 : t.t < 0.22 ? 1.28 - (t.t - 0.12) / 0.10 * 0.28 : end < 1 ? end * (2.1 - 1.1 * end) : 1;
        if (!t.wide) { c.font = '100px Chango, "Arial Black", sans-serif'; t.wide = c.measureText(t.s).width / 100 + 0.34; }     // largura real, para sempre caber na tela
        // deitado, o grito fica entre o placar e os botões; em pé, embaixo deles e longe do altímetro
        const band = t.fixed && !view.tall, L = band ? view.safeL + 184 : 0, R = band ? view.w - view.safeR - 108 : view.w, room = band ? R - L - 16 : view.w * (t.fixed ? 0.73 : 0.8);
        const base = Math.min(band ? t.size * 0.8 : t.size, room / t.wide), size = base * pop, half = base * t.wide / 2;
        const sx = clamp(t.fixed ? view.w / 2 : at[0], L + half + 8, R - half - 8);
        const sy = t.fixed ? (view.tall ? Math.max(view.head + 30, view.h * 0.21) : view.head + 6) + t.row * (view.tall ? 52 : 42) - q * 12 : clamp(at[1] - q * 52, view.head + size * 0.6, view.h - 60);
        c.save(); c.translate(sx, sy); c.rotate(t.rot);
        c.font = `${Math.max(1, Math.round(size))}px Chango, "Arial Black", sans-serif`;
        c.lineWidth = size * 0.3; c.strokeStyle = INK; c.strokeText(t.s, 0, size * 0.06); c.fillStyle = t.col; c.fillText(t.s, 0, 0); c.restore();
      }
      c.globalAlpha = 1;
    }
  }

  CCR.Particles = Particles;
  CCR.PARTY = PARTY;
})(typeof globalThis !== 'undefined' ? globalThis : window);
