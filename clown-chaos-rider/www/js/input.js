/* input.js — dedo, mouse e teclado viram gestos do jogo.

   Ladeira:  toque rápido embala; segurar carrega o medidor e soltar empurra; riscar para a
             frente empurra conforme a velocidade do dedo; riscar para cima pula.
   No ar:    riscar em qualquer direção gasta 1 carga e impulsiona naquele ângulo exato.
   No drone: arrastar para os lados pilota.

   O impulso sai assim que o risco passa de FLICK pixels, sem esperar o dedo levantar: o
   jogo responde na hora. Cada dedo é seguido pelo seu número, então dá para usar os dois
   polegares. */
(function (root) {
  'use strict';
  const CCR = root.CCR, doc = root.document;
  const TAP = 0.18;                    // até aqui é toque; acima disso, estava segurando (s)
  const DRAG = 26;                     // distância que transforma toque em risco na ladeira (px)
  const FLICK = 38, FLICK_MIN = 18;    // risco no ar: dispara ao passar de 38 px, ou ao soltar a partir de 18
  const MEMORY = 0.32;                 // um risco vale o caminho dos últimos 0,32 s: dedo parado não conta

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
    fresh(f, x, y, t) { f.mode = this.mode(); f.x0 = f.x = x; f.y0 = f.y = y; f.t0 = t; f.fired = false; f.path = [[t, x, y]]; }

    down(id, x, y, t) {
      const g = this.g, f = { id }; this.fresh(f, x, y, t); this.fingers.set(id, f);
      if (g.paused) return;
      if (!g.inRun) { g.poke(x, y); return; }
      if (f.mode === 'LAUNCH') g.run.holdStart();
    }
    move(id, x, y, t) {
      const g = this.g, f = this.fingers.get(id); if (!f || g.paused) return;
      if (f.mode !== this.mode()) this.fresh(f, x, y, t);
      f.x = x; f.y = y; f.path.push([t, x, y]); while (f.path.length > 2 && t - f.path[0][0] > MEMORY) f.path.shift();
      if (f.mode === 'DRONE_ASCENT') { g.run.steer((x - f.x0) / Math.max(70, g.view.w * 0.16)); return; }
      if (f.fired) return;
      const a = f.path[0], dx = x - a[1], dy = y - a[2], d = Math.hypot(dx, dy);
      if (f.mode === 'LAUNCH' && d > DRAG) { f.fired = true; g.run.holdCancel(); g.run.swipeHill(dx, dy, d / Math.max(0.016, t - a[0])); }
      else if (f.mode === 'FLYING' && d > FLICK) { f.fired = true; g.run.boost(dx, dy); }
    }
    up(id, x, y, t) {
      const g = this.g, f = this.fingers.get(id); if (!f) return;
      this.move(id, x, y, t); this.fingers.delete(id);
      if (g.paused || !g.inRun) return;
      if (f.mode === 'DRONE_ASCENT') { g.run.steer(0); return; }
      if (f.fired || f.mode !== this.mode()) return;
      if (f.mode === 'LAUNCH') { if (t - f.t0 < TAP) { g.run.holdCancel(); g.run.tap(); } else g.run.holdEnd(); }
      else if (f.mode === 'FLYING') { const a = f.path[0], dx = x - a[1], dy = y - a[2]; if (Math.hypot(dx, dy) > FLICK_MIN) g.run.boost(dx, dy); }
    }
    cancel(id) { const f = this.fingers.get(id); if (!f) return; this.fingers.delete(id); this.g.run.holdCancel(); this.g.run.steer(0); }

    /* ---------- teclado ---------- */
    key(e, down, t) {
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
