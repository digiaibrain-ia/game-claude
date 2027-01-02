/* input.js — dedo, mouse e teclado viram gestos do jogo.

   Ladeira:  toque rápido embala; segurar carrega o medidor e soltar empurra; riscar para a
             frente empurra conforme o tamanho e a velocidade do risco; riscar para cima pula.
   No ar:    encostar e arrastar mostra a mira, com o tempo em câmera lenta; ao soltar, gasta
             1 carga e impulsiona naquele ângulo exato (perto da vertical vai mais longe); quanto mais longo o risco, mais forte.
   No chão:  dedo parado acelera sem gastar buzina.
   No drone: arrastar para os lados pilota.

   O impulso do ar sai quando o dedo levanta; na ladeira, também quando chega à força máxima. Cada dedo é seguido pelo seu número, então dá para usar os dois
   polegares. */
(function (root) {
  'use strict';
  const CCR = root.CCR, doc = root.document, C = CCR.CFG;
  const TAP = 0.18;                    // até aqui é toque; acima disso, estava segurando (s)
  const DRAG = 26;                     // distância que transforma toque em risco na ladeira (px)
  const FLICK_MIN = 18;               // menor risco no ar que vale (px)
  const MEMORY = 0.32;                 // na ladeira, a velocidade do dedo é a dos últimos 0,32 s
  /* O risco (dx, dy, em tela) está numa janela de ângulo? Contado como no canhão: 90° para cima, 270° para baixo. */
  const inZone = (dx, dy) => { const deg = (Math.atan2(-dy, dx) * 180 / Math.PI + 360) % 360; return C.AIM.zones.some(z => deg >= z[0] - 1e-6 && deg <= z[1] + 1e-6); };

  class Input {
    constructor(game) {
      this.g = game; this.fingers = new Map(); this.arrows = {}; this.arrowT = 0; this.space = null;
      const el = game.canvas, on = (t, e, f) => t.addEventListener(e, f, { passive: false });
      const now = () => root.performance.now() / 1000;
      // preventDefault no toque: sem rolagem, sem zoom, sem menu e sem clique fantasma do mouse
      on(el, 'touchstart', e => { e.preventDefault(); for (const t of e.changedTouches) this.down(t.identifier, t.clientX, t.clientY, now()); });
      on(el, 'touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) this.move(t.identifier, t.clientX, t.clientY, now()); });
      on(el, 'touchend', e => { e.preventDefault(); for (const t of e.changedTouches) this.up(t.identifier, t.clientX, t.clientY, now()); });
      on(el, 'touchcancel', e => { for (const t of e.changedTouches) this.cancel(t.identifier); });
      on(el, 'mousedown', e => { if (e.button === 0) { this.down('mouse', e.clientX, e.clientY, now()); e.preventDefault(); if (doc.activeElement && doc.activeElement.blur) doc.activeElement.blur(); } });
      on(root, 'mousemove', e => { if (this.fingers.has('mouse')) this.move('mouse', e.clientX, e.clientY, now()); });
      on(root, 'mouseup', e => { if (this.fingers.has('mouse')) this.up('mouse', e.clientX, e.clientY, now()); });
      on(el, 'contextmenu', e => e.preventDefault());
      // zoom de pinça e de toque duplo no iOS, e rolagem fora das listas
      on(doc, 'gesturestart', e => e.preventDefault()); on(doc, 'dblclick', e => e.preventDefault());
      on(doc, 'touchmove', e => { if (e.touches.length > 1 || !(e.target.closest && e.target.closest('.rola'))) { if (e.cancelable) e.preventDefault(); } });
      // o som só destrava dentro de um gesto da pessoa, em qualquer lugar da página
      for (const k of ['touchend', 'pointerup', 'click', 'keydown']) root.addEventListener(k, () => game.sound.unlock(), true);
      on(root, 'keydown', e => this.key(e, true, now())); on(root, 'keyup', e => this.key(e, false, now()));
      root.addEventListener('blur', () => { for (const id of Array.from(this.fingers.keys())) this.cancel(id); this.arrows = {}; this.space = null; });
    }

    /* Voo e espaço usam o mesmo gesto; um dedo que já estava na tela recomeça do zero ao
       mudar de fase, para o empurrão da ladeira não virar impulso sem querer. */
    mode() { const s = this.g.state; return s === 'SPACE_PINBALL' ? 'FLYING' : s; }
    /* Comprimento de um risco de força máxima: acompanha o tamanho da tela. */
    /* Uma vez por quadro, com o tempo real: conta há quanto tempo cada dedo está mirando. */
    update(dt) {
      for (const f of this.fingers.values()) { f.age += dt; if (!f.fired && f.mode === 'FLYING' && Math.hypot(f.x - f.x0, f.y - f.y0) >= FLICK_MIN) f.aimT += dt; }
    }
    /* Segundos da mira mais nova em andamento, ou -1 se ninguém está mirando. */
    aimTime() { let t = -1; for (const f of this.fingers.values()) if (f.aimT > 0 && !f.fired && f.mode === this.mode() && (t < 0 || f.aimT < t)) t = f.aimT; return t; }
    /* Há um dedo parado, segurando? */
    pressing() { if (this.g.run && CCR.weather.captured(this.g.run)) return false; if (this.gasBtn) return true; for (const f of this.fingers.values()) if (!f.fired && f.mode === 'FLYING' && f.mode === this.mode() && f.age >= C.GAS_T && f.aimT === 0) return true; return false; }
    get full() { const v = this.g.view; return Math.max(130, Math.min(230, Math.min(v.w, v.h) * 0.45)); }
    /* O risco é feito na tela, que está inclinada no morro: desfaz o giro para o impulso sair para onde o dedo apontou. */
    level(dx, dy) { const a = this.g.view.tilt || 0, c = Math.cos(a), s = Math.sin(a); return [dx * c + dy * s, dy * c - dx * s]; }
    /* Mira em andamento, para o desenho: onde começou, onde está e a força de 0 a 1. */
    aim() {
      for (const f of this.fingers.values()) {
        if (f.fired || f.mode !== 'FLYING' || f.mode !== this.mode()) continue;
        const d = Math.hypot(f.x - f.x0, f.y - f.y0);
        if (d >= FLICK_MIN) return { x0: f.x0, y0: f.y0, x: f.x, y: f.y, gold: inZone(...this.level(f.x - f.x0, f.y - f.y0)), q: Math.min(1, (d - FLICK_MIN) / (this.full - FLICK_MIN)) };
      }
      return null;
    }
    fire(f, x, y, t) {
      const g = this.g, a = f.path[0], dx = x - f.x0, dy = y - f.y0, d = Math.hypot(dx, dy);      // o risco inteiro, desde que o dedo encostou
      f.fired = true;
      if (f.mode === 'LAUNCH') g.run.swipeHill(dx, dy, Math.max(Math.hypot(x - a[1], y - a[2]) / Math.max(0.016, t - a[0]), Math.min(1, d / this.full) * 1900));
      else { const [wx, wy] = this.level(dx, dy); g.run.boost(wx, wy, C.SWIPE_MIN + (C.SWIPE_MAX - C.SWIPE_MIN) * Math.max(0, Math.min(1, (d - FLICK_MIN) / (this.full - FLICK_MIN))), inZone(wx, wy)); }
    }
    fresh(f, x, y, t) { f.mode = this.mode(); f.x0 = f.x = x; f.y0 = f.y = y; f.t0 = t; f.fired = false; f.swipe = false; f.age = 0; f.aimT = 0; f.path = [[t, x, y]]; }

    down(id, x, y, t) {
      const g = this.g, f = { id }; this.fresh(f, x, y, t); this.fingers.set(id, f);
      if (g.paused) return;
      if (!g.inRun) { g.poke(x, y); return; }
      if (CCR.circus.fire(g.run)) { f.fired = true; return; }             // no canhão, vale o instante em que o dedo encosta
      if (f.mode === 'LAUNCH') g.run.holdStart();
    }
    move(id, x, y, t) {
      const g = this.g, f = this.fingers.get(id); if (!f || g.paused) return;
      if (f.mode !== this.mode()) this.fresh(f, x, y, t);
      f.x = x; f.y = y; f.path.push([t, x, y]); while (f.path.length > 2 && t - f.path[0][0] > MEMORY) f.path.shift();
      if (f.mode === 'DRONE_ASCENT') { g.run.steer((x - f.x0) / Math.max(70, g.view.w * 0.16)); return; }
      if (f.fired) return;
      const d = Math.hypot(x - f.x0, y - f.y0);
      if (f.mode === 'LAUNCH') {
        if (d > DRAG && !f.swipe) { f.swipe = true; g.run.holdCancel(); }
        if (f.swipe && d >= this.full) this.fire(f, x, y, t);
      }
    }
    up(id, x, y, t) {
      const g = this.g, f = this.fingers.get(id); if (!f) return;
      this.move(id, x, y, t); this.fingers.delete(id);
      if (g.paused || !g.inRun) return;
      if (f.mode === 'DRONE_ASCENT') { g.run.steer(0); return; }
      if (f.fired || f.mode !== this.mode()) return;
      if (f.mode === 'LAUNCH' && f.swipe) this.fire(f, x, y, t);
      else if (f.mode === 'LAUNCH') { if (t - f.t0 < TAP) { g.run.holdCancel(); g.run.tap(); } else g.run.holdEnd(); }
      else if (f.mode === 'FLYING' && CCR.weather.captured(g.run)) { if (Math.hypot(x - f.x0, y - f.y0) > FLICK_MIN) this.fire(f, x, y, t); else CCR.weather.trick(g.run, 0, 0); }      // lá dentro, toque é manobra
      else if (f.mode === 'FLYING') { if (Math.hypot(x - f.x0, y - f.y0) > FLICK_MIN) this.fire(f, x, y, t); else if (f.age >= C.GAS_T) g.run.gasLaunch(); else CCR.police.dodge(g.run, x - g.view.sx(g.run.body.x), y - g.view.sy(g.run.body.y)); }      // toque curto: desvia da nave
    }
    cancel(id) { const f = this.fingers.get(id); if (!f) return; this.fingers.delete(id); this.g.run.holdCancel(); this.g.run.steer(0); }

    /* ---------- teclado ---------- */
    key(e, down, t) {
      if (e.target && e.target.tagName === 'INPUT') return;              // digitando o nome
      if (this.g.replay.on) { if (down && e.key === 'Escape') this.g.replay.close(); return; }
      const g = this.g, k = e.key, typing = e.target && e.target.closest && e.target.closest('button');
      const dir = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
      if (down && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (k === 'm' || k === 'M') { g.toggleMute(); return; }
        if ((k === 'p' || k === 'P' || k === 'Escape') && g.inRun) { g.pause(!g.paused); e.preventDefault(); return; }
        if (k === 'Escape' && g.ui.storeOpen) { g.ui.closeStore(); return; }
        if (k === 'Escape' && (g.state === 'GARAGE' || g.state === 'SHOP')) { g.ui.back(); return; }
        if ((k === 'd' || k === 'D') && g.inRun && !g.paused) { g.run.callDrone(); return; }
      }
      if (g.paused || !g.inRun) return;
      if (dir) {
        e.preventDefault(); if (down) this.arrows[k] = dir; else delete this.arrows[k];
        if (g.state === 'DRONE_ASCENT') { g.run.steer((this.arrows.ArrowRight ? 1 : 0) - (this.arrows.ArrowLeft ? 1 : 0)); return; }
        if (!down || e.repeat) return;
        if (g.state === 'LAUNCH') { if (k === 'ArrowUp') g.run.hop(); else if (k === 'ArrowRight') g.run.swipeHill(1, 0, 1500); return; }
        // espera um instante para juntar duas setas numa diagonal
        root.clearTimeout(this.arrowT); this.arrowT = root.setTimeout(() => { let x = 0, y = 0; for (const n in this.arrows) { x += this.arrows[n][0]; y += this.arrows[n][1]; } if (!x && !y) { x = dir[0]; y = dir[1]; } g.run.boost(x, y); }, 45);
      } else if (k === ' ' && !typing) {
        e.preventDefault(); if (e.repeat) return;
        if (down) { this.space = t; if (g.state === 'LAUNCH') g.run.holdStart(); else g.run.boost(1, -1); }
        else if (this.space !== null) { const held = t - this.space; this.space = null; if (g.state === 'LAUNCH') { if (held < TAP) { g.run.holdCancel(); g.run.tap(); } else g.run.holdEnd(); } }
      }
    }
  }
  CCR.Input = Input;
})(typeof globalThis !== 'undefined' ? globalThis : window);
