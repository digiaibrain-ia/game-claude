/* overlay.js — o que é desenhado por cima da cena, em coordenadas de tela: linhas de
   velocidade, medidor da ladeira, altímetro, seta do drone, dicas e textos flutuantes. */
(function (root) {
  'use strict';
  const CCR = root.CCR;
  const { TAU, clamp, ease, hash3 } = CCR.math;
  const { INK, dot, line, outline, rrect, starPath } = CCR.sprites;
  const C = CCR.CFG;

  const HINTS = {
    launch: { text: ['Risque o dedo para a frente', 'ou toque várias vezes seguidas'], path: [-0.24, 0.02, 0.24, -0.02] },
    boost: { text: ['Risque em qualquer direção:', 'seta dourada vai mais longe'], path: [-0.15, 0.05, 0.16, -0.11] },
    drone: { text: ['Risque na direção do drone', 'e ele vem te buscar'], path: [0, 0, 0, 0] },
    steer: { text: ['Arraste para os lados', 'e pegue as estrelas'], path: [-0.2, 0, 0.2, 0], swing: true },
    space: { text: ['Quique nos planetas:', 'cada batida vale mais estrelas'] },
    cannon: { text: ['Toque na tela quando a seta', 'passar na faixa dourada'], path: [0, 0, 0, 0] },
    gas: { text: ['Segure o dedo na tela', 'para acelerar no chão'], path: [0, 0, 0, 0] }
  };

  const g3 = k => 1 - (1 - k) * (1 - k);        // abre devagar e acelera

  class Overlay {
    constructor(game) { this.g = game; this.show = 0; this.hint = ''; this.alt = 0; this.clock = 0; this.dt = 0; this.head = new CCR.sprites.Rider('palhaco', 'skate'); }

    /* No replay, só o clarão e as palavras de efeito. */
    replay(c, v) { const g = this.g; if (g.flash > 0.01) { c.globalAlpha = g.flash; c.fillStyle = g.flashCol; c.fillRect(0, 0, v.w, v.h); c.globalAlpha = 1; } g.parts.drawTexts(c, v); }
    draw(c, v, t) {
      const g = this.g, r = g.run; this.dt = clamp(g.clock - this.clock, 0, 0.5); this.clock = g.clock;
      if (g.flash > 0.01) { c.globalAlpha = g.flash; c.fillStyle = g.flashCol; c.fillRect(0, 0, v.w, v.h); c.globalAlpha = 1; }
      if (g.inRun) {
        if (g.aiming) { c.fillStyle = 'rgba(64,28,110,.2)'; c.fillRect(0, 0, v.w, v.h); }
        this.wind(c, v, r, t);
        this.siren(c, v, r);
        this.altimeter(c, v, r);
        if (r.holding && r.holdT > 0.1) this.meter(c, v, r);
        this.arrow(c, v, r, t);
        this.sling(c, r);
        this.tip(c, v, r);
      }
      if (r.galaxy && r.galaxy.t < CCR.galaxy.G.time - 1.5) this.countdown(c, v, r.galaxy.t, -r.body.y / C.PX_M);   // depois do grito de entrada
      g.parts.drawTexts(c, v);
      if (g.iris > 0) this.irisOpen(c, v, r);
    }

    /* Perseguição: vermelho e azul se alternam devagar nas bordas da tela. */
    siren(c, v, r) {
      const p = r.police; if (!p || p.s !== 'chase') return;
      const q = Math.sin(this.g.clock * 5), w = Math.min(84, v.w * 0.18), k = this.g.calm ? 0.22 : 0.5;
      for (const [x0, x1, x, a, col] of [[0, w, 0, 0.35 + 0.65 * Math.max(0, q), '255,35,56'], [v.w, v.w - w, v.w - w, 0.35 + 0.65 * Math.max(0, -q), '47,107,255']]) { const g = c.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, `rgba(${col},${k * a})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(x, 0, w, v.h); }
    }

    /* Recomeço: um círculo se abre a partir do piloto, como em desenho animado antigo. */
    irisOpen(c, v, r) {
      const q = 1 - g3(this.g.iris), R = 70 + q * Math.hypot(v.w, v.h); c.beginPath(); c.rect(0, 0, v.w, v.h); c.arc(v.sx(r.body.x), v.sy(r.body.y), R, 0, TAU, true); c.fillStyle = INK; c.fill();
    }

    /* Mira do risco: uma seta que engrossa e esquenta conforme a força. */
    sling(c, r) {
      const s = this.g.input.aim(); if (!s || r.over) return; const none = r.charges <= 0 && !r.galaxy;
      const a = Math.atan2(s.y - s.y0, s.x - s.x0), w = 7 + 11 * s.q, col = none ? '#a79bb5' : s.gold ? '#ffd23a' : '#ff2338';          // vermelha; dourada dentro da janela de ângulo; cinza sem buzina
      c.save(); c.translate(s.x0, s.y0); c.rotate(a); const L = Math.hypot(s.x - s.x0, s.y - s.y0); c.lineCap = c.lineJoin = 'round';
      c.beginPath(); c.moveTo(0, 0); c.lineTo(L, 0); c.strokeStyle = INK; c.lineWidth = w + 7; c.stroke(); c.strokeStyle = col; c.lineWidth = w; c.stroke();
      c.beginPath(); c.moveTo(L + w * 1.9, 0); c.lineTo(L - w * 0.5, -w * 1.5); c.lineTo(L - w * 0.5, w * 1.5); c.closePath(); c.fillStyle = col; c.fill(); outline(c, 4);
      c.beginPath(); c.arc(0, 0, 9, 0, TAU); c.fillStyle = '#fff1d0'; c.fill(); outline(c, 4);
      c.restore();
      if (none) { c.font = '800 20px Grandstander, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 5; c.strokeStyle = INK; const x = clamp(s.x0, 70, this.g.view.w - 70), y = s.y0 + 34; c.strokeText('sem buzina', x, y); c.fillStyle = '#fff1d0'; c.fillText('sem buzina', x, y); }
    }
    /* Emblema da Galáxia: espiral girando, altitude cósmica e o tempo que resta. */
    countdown(c, v, left, alt) {
      const w = Math.min(316, v.w - 24), x = v.w / 2 - w / 2, y = v.head + 8, h = 66, sx = x + 34, sy = y + 30;
      c.save();
      rrect(c, x, y, w, h, 18); c.fillStyle = 'rgba(30,12,62,.94)'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#b48bff'; c.stroke();
      dot(c, sx, sy, 23, '#150a28'); c.lineCap = 'round';
      for (let arm = 0; arm < 3; arm++) { c.beginPath(); for (let i = 0; i <= 14; i++) { const q = i / 14, a = arm * TAU / 3 + q * 4.2 + this.clock * 3; c.lineTo(sx + Math.cos(a) * (2 + q * 19), sy + Math.sin(a) * (2 + q * 19)); } c.lineWidth = 3.4; c.strokeStyle = ['#ff7ad0', '#7de9ff', '#ffe27a'][arm]; c.stroke(); }
      dot(c, sx, sy, 4.6, '#fff');
      const tx = x + 66, tw = w - 76, fit = (text, px, col, ty) => { c.font = `800 ${px}px Grandstander, sans-serif`; c.fillStyle = col; c.fillText(text, tx, ty, tw); };
      c.textAlign = 'left'; c.textBaseline = 'middle';
      fit('GALÁXIA • GRAVIDADE ZERO', 14, '#fff1d0', y + 15);
      fit(`Altitude cósmica ${String(Math.round(alt)).replace(/\B(?=(\d{3})+$)/g, '.')} m`, 13, '#7de9ff', y + 33);
      fit(`${Math.ceil(Math.max(0, left))} s   estrelas x${CCR.galaxy.G.mult}`, 13, '#ffc629', y + 50);
      rrect(c, x + 12, y + h - 7, Math.max(8, (w - 24) * clamp(left / CCR.galaxy.G.time, 0, 1)), 4, 2); c.fillStyle = '#b48bff'; c.fill();
      c.restore();
    }
    /* Riscos brancos que passam correndo quando se vai muito rápido. */
    wind(c, v, r, t) {
      const b = r.body, sp = b.speed, a = ease(1050, 2100, sp) * (g => g === 'SPACE_PINBALL' ? 0.25 : 1)(this.g.state); if (a < 0.03 || this.g.calm) return;
      const ux = b.vx / sp, uy = b.vy / sp, R = Math.hypot(v.w, v.h) * 0.62; c.strokeStyle = '#fff'; c.lineCap = 'round';
      for (let i = 0; i < 12; i++) {
        const n = t * (2.2 + i % 3 * 0.6) + i * 0.37, k = Math.floor(n), q = n - k, off = (hash3(i, k, 7) % 1000 / 500 - 1) * R; if (Math.abs(off) < 70) continue;
        const along = (0.5 - q) * R * 2.2, len = 60 + sp * 0.05, x = v.w / 2 + ux * along - uy * off, y = v.h / 2 + uy * along + ux * off;
        c.globalAlpha = a * 0.5 * Math.sin(q * Math.PI); c.lineWidth = 2 + i % 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + ux * len, y + uy * len); c.stroke();
      }
      c.globalAlpha = 1;
    }

    /* Medidor: um mostrador de força de parque, com a faixa dourada (a mesma do canhão). */
    meter(c, v, r) {
      const b = r.body, R = clamp(v.w * 0.17, 58, 84), x = clamp(v.sx(b.x), R + 16, v.w - R - 16), y = Math.max(v.head + R + 40, v.sy(b.y) - 96 * v.z - 26), at = q => Math.PI + q * Math.PI;
      const arc = (a, z, w, col) => { c.beginPath(); c.arc(x, y, R, at(a), at(z)); c.lineWidth = w; c.strokeStyle = col; c.lineCap = 'butt'; c.stroke(); };
      c.beginPath(); c.arc(x, y, R + 17, Math.PI, TAU); c.lineTo(x + R + 17, y + 13); c.lineTo(x - R - 17, y + 13); c.closePath(); c.fillStyle = '#fff1d0'; c.fill(); outline(c, 4);
      const z = r.meterZone, ok = r.meter >= z[0] && r.meter <= z[1];
      arc(0, z[0], 18, '#ffe6c2'); arc(z[1], 1, 18, '#e8263a'); arc(z[0], z[1], 18, ok ? '#ffe45c' : '#ffc629');
      { const m = at((z[0] + z[1]) / 2); starPath(c, x + Math.cos(m) * R, y + Math.sin(m) * R, ok ? 12 : 9, 0.45, m + Math.PI / 2, 5); c.fillStyle = '#fff'; c.fill(); outline(c, 3); }
      for (const q of [0, z[0], z[1], 1]) { const a = at(q); line(c, x + Math.cos(a) * (R - 10), y + Math.sin(a) * (R - 10), x + Math.cos(a) * (R + 10), y + Math.sin(a) * (R + 10), 3, INK); }
      const a = at(r.meter);
      line(c, x, y, x + Math.cos(a) * (R + 3), y + Math.sin(a) * (R + 3), 9, INK); line(c, x, y, x + Math.cos(a) * R, y + Math.sin(a) * R, 3.4, ok ? '#ffe45c' : '#fff');
      dot(c, x, y, 13, INK); dot(c, x, y, 9.4, '#ff2338'); dot(c, x - 3, y - 3, 2.6, '#ffc9cd');
      c.font = '800 16px Grandstander, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 5; c.strokeStyle = INK; c.lineJoin = 'round'; const s = 'Solte no dourado'; c.strokeText(s, x, y + 32); c.fillStyle = '#fff'; c.fillText(s, x, y + 32);
    }

    /* Altímetro: faixa com as cores do céu; a cabeça do piloto sobe até o planeta no topo. */
    altimeter(c, v, r) {
      const alt = r.altitude, want = r.phase !== 'LAUNCH' && (alt > 45 || r.lifts) ? 1 : 0; this.alt = clamp(this.alt + (want ? 4 : -4) * this.dt, 0, 1); if (this.alt < 0.02) return;
      const H = clamp(v.h * 0.36, 120, 330), x = v.w - v.safeR - 24, y0 = v.head + (v.tall ? 92 : 66), y1 = Math.min(y0 + H, v.h - (v.tall ? 200 : 104)), q = clamp(Math.pow(alt / 1500, 0.62), 0, 1);
      c.globalAlpha = this.alt; const g = c.createLinearGradient(0, y1, 0, y0); for (const [k, col] of [[0, '#c4edff'], [0.3, '#57b7fb'], [0.45, '#ff9d58'], [0.58, '#e2487a'], [0.72, '#6d2cb0'], [0.9, '#1c0f4a']]) g.addColorStop(k, col);
      rrect(c, x - 7, y0, 14, y1 - y0, 7); c.fillStyle = g; c.fill(); outline(c, 3.4);
      for (const k of [Math.pow(C.SUNSET_LO / 15000, 0.62), Math.pow(C.SPACE_ENTER / 15000, 0.62)]) line(c, x - 7, y1 - (y1 - y0) * k, x + 7, y1 - (y1 - y0) * k, 2.4, INK);
      dot(c, x, y0 - 2, 12, INK); dot(c, x, y0 - 2, 9, '#ff9a63'); c.save(); c.translate(x, y0 - 2); c.rotate(-0.4); c.beginPath(); c.ellipse(0, 0, 17, 4.6, 0, 0, TAU); c.lineWidth = 3; c.strokeStyle = '#ffd64a'; c.stroke(); c.restore();
      const y = y1 - (y1 - y0) * q; c.save(); c.translate(x, y); c.scale(0.62, 0.62); this.face(c); c.restore();
      c.globalAlpha = 1;
    }
    face(c) { const h = this.head, d = this.g.store.data; if (h.ch !== d.char) { h.set(d.char, 'skate'); h.reset(); } h.drawHead(c); }

    /* Seta na borda: mostra de onde vem o drone enquanto ele está fora da tela. */
    arrow(c, v, r, t) {
      const d = r.drone; if (d.mode !== 'cross' && d.mode !== 'call') return;
      const [x, y] = v.at(d.x, d.y + 60), m = 46; if (x > m && x < v.w - m && y > v.head && y < v.h - m) return;
      const X = clamp(x, m, v.w - m - v.safeR), Y = clamp(y, v.head + m, v.h - Math.max(150, (v.foot || 0) + 30)), a = Math.atan2(y - Y, x - X), k = 1 + Math.sin(t * 9) * 0.07;
      c.save(); c.translate(X, Y); c.scale(k, k); c.save(); c.rotate(a); c.beginPath(); c.moveTo(43, 0); c.lineTo(24, -13); c.lineTo(24, 13); c.closePath(); c.fillStyle = '#29e6ff'; c.fill(); outline(c, 4); c.restore();
      dot(c, 0, 0, 28, INK); dot(c, 0, 0, 24.4, '#fff1d0'); CCR.props.stamp(c, 'drone', 0.5, 0.52, 0.24); line(c, -19, -9, -6, -9, 3, '#ff4fb0'); line(c, 6, -9, 19, -9, 3, '#29b6d8'); c.restore();
    }

    /* ---------- dicas da primeira vez ---------- */
    pick(r) {
      const s = this.g.store.data.seen; if (this.g.robot || r.galaxy || r.sos > 0 || this.g.aiming) return '';
      if (r.held) return r.held.k === 'cannon' && s.cannon < 3 ? 'cannon' : '';
      switch (this.g.state) {
        case 'LAUNCH': return s.launch < 3 && r.body.x < -1500 ? 'launch' : '';
        case 'FLYING':
          if (r.drone.mode === 'cross' && !r.drone.sure && s.drone < 2 && r.charges > 0 && !r.over) { this.aim(r); return 'drone'; }
          if (s.gas < 2 && r.grounded && r.body.speed < 380 && r.body.speed > 40 && r.fuel > 1 && !r.over) return 'gas';
          return s.boost < 2 && r.airT > 0.35 && r.charges > 0 && !r.over && !r.held && r.drone.mode !== 'cross' ? 'boost' : '';
        case 'DRONE_ASCENT': if (r.drone.t > 3) s.steer = Math.max(s.steer, 1); return s.steer < 1 && r.drone.t > 0.7 ? 'steer' : '';
        case 'SPACE_PINBALL': return s.space < 1 && r.drone.mode === 'off' ? 'space' : '';
      }
      return '';
    }
    /* A luva risca para onde o drone está de verdade. */
    aim(r) { const d = r.drone, dx = d.x - r.body.x, dy = d.y + CCR.Run.HANG - r.body.y, k = 0.17 / (Math.hypot(dx, dy) || 1), p = HINTS.drone.path; p[0] = -dx * k; p[1] = -dy * k - 0.04; p[2] = dx * k; p[3] = dy * k - 0.04; }
    tip(c, v, r) {
      const want = this.pick(r); if (want && !this.hint) this.hint = want;
      this.show = clamp(this.show + (want && want === this.hint ? 5 : -6) * this.dt, 0, 1); if (this.show <= 0) { this.hint = want; if (!want) return; }
      const h = HINTS[this.hint]; if (!h) return;
      const t = this.g.stateT, cx = v.w / 2, y = Math.min(v.h * (v.tall ? 0.80 : 0.85), v.h - (v.foot || 0) - 48) + (1 - this.show) * 30, fs = clamp(v.w * 0.046, 15, 19);
      c.globalAlpha = this.show; c.font = `800 ${fs}px Grandstander, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      const w = Math.max(...h.text.map(s => c.measureText(s).width)) + 40, H = fs * 2.6 + 20; rrect(c, cx - w / 2, y - H / 2, w, H, 16); c.fillStyle = '#fff1d0'; c.fill(); outline(c, 4);
      c.fillStyle = INK; c.fillText(h.text[0], cx, y - fs * 0.62); c.fillStyle = '#7a2a5c'; c.fillText(h.text[1], cx, y + fs * 0.72);
      if (h.path) {
        const p = h.path, S = Math.min(v.w, 460), q0 = (t * 0.75) % 1, q = h.swing ? 0.5 - 0.5 * Math.cos(t * 3) : ease(0.12, 0.55, q0), a = h.swing ? 1 : q0 < 0.12 ? q0 / 0.12 : q0 > 0.72 ? Math.max(0, 1 - (q0 - 0.72) / 0.14) : 1;
        const gy = y - H / 2 - (v.tall ? 74 : 68), X = k => cx + (p[0] + (p[2] - p[0]) * k) * S, Y = k => gy + (p[1] + (p[3] - p[1]) * k) * S;
        c.globalAlpha = this.show * a; if (!h.swing) { c.lineCap = 'round'; c.beginPath(); c.moveTo(X(0), Y(0)); c.lineTo(X(q), Y(q)); c.lineWidth = 16; c.strokeStyle = 'rgba(43,16,54,.55)'; c.stroke(); c.lineWidth = 8; c.strokeStyle = '#ffc629'; c.stroke(); }
        this.glove(c, X(q), Y(q));
      } else { starPath(c, cx - w / 2 + 2, y - H / 2 + 2, 13, 0.46, t * 2); c.fillStyle = '#ffc629'; c.fill(); outline(c, 3); }
      c.globalAlpha = 1;
    }
    /* Luva de palhaço apontando com o indicador. */
    glove(c, x, y) {
      c.save(); c.translate(x, y); c.rotate(-0.25); c.lineJoin = 'round';
      const path = () => { c.beginPath(); c.moveTo(-6, 30); c.lineTo(-6, 3); c.arc(1, 3, 7, Math.PI, 0); c.lineTo(8, 22); c.quadraticCurveTo(16, 17, 20, 23); c.quadraticCurveTo(28, 20, 30, 28); c.quadraticCurveTo(37, 28, 36, 38); c.quadraticCurveTo(35, 58, 20, 61); c.lineTo(4, 61); c.quadraticCurveTo(-4, 60, -10, 50); c.lineTo(-20, 38); c.quadraticCurveTo(-20, 28, -11, 30); c.closePath(); };
      path(); c.fillStyle = '#fff'; c.fill(); outline(c, 4.4); line(c, 19, 27, 18, 34, 2.6, INK); line(c, 28, 31, 26, 37, 2.6, INK);
      rrect(c, 0, 58, 26, 11, 4); c.fillStyle = '#ff2338'; c.fill(); outline(c, 3.6); c.restore();
    }
  }
  CCR.Overlay = Overlay;
})(typeof globalThis !== 'undefined' ? globalThis : window);
