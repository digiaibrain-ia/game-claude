/* input.js — dedo, mouse e teclado viram gestos do jogo.

   Ladeira:  toque rápido embala; segurar carrega o medidor e soltar empurra; riscar para a
             frente empurra conforme o tamanho e a velocidade do risco; riscar para cima pula.
   No ar:    encostar o dedo faz a seta subir e descer, como no canhão, com o tempo em câmera
             lenta; ao soltar, gasta 1 carga no ângulo da seta. Arrastar dá mais força. A
             direção do risco não importa; na faixa dourada o impulso vale mais.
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
  const A = C.AIM, RAD = Math.PI / 180;
  /* Ângulo da seta (rad, para cima) t segundos depois de armar, e a faixa dourada [de, até]. */
  const sweep = t => { const k = t / A.sweep % 2; return (A.lo + (A.hi - A.lo) * (k < 1 ? k : 2 - k)) * RAD; };
  const GOLD = (() => { const half = A.gold / A.sweep * (A.hi - A.lo) / 2; return [(A.mid - half) * RAD, (A.mid + half) * RAD]; })();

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
      for (const f of this.fingers.values()) { f.age += dt; if (!f.fired && f.mode === 'FLYING' && (f.air || f.drag)) f.aimT += dt; }
    }
    /* Segundos da mira mais nova em andamento, ou -1 se ninguém está mirando. */
    aimTime() { let t = -1; for (const f of this.fingers.values()) if (f.aimT > 0 && !f.fired && f.mode === this.mode() && (t < 0 || f.aimT < t)) t = f.aimT; return t; }
    /* Há um dedo parado, segurando? */
    pressing() { if (this.gasBtn) return true; for (const f of this.fingers.values()) if (!f.fired && f.mode === 'FLYING' && f.mode === this.mode() && !f.air && !f.drag && f.age >= C.GAS_T) return true; return false; }
    get full() { const v = this.g.view; return Math.max(130, Math.min(230, Math.min(v.w, v.h) * 0.45)); }
    /* Força do risco, de 0 a 1, pelo comprimento arrastado. */
    pull(f) { return Math.max(0, Math.min(1, (Math.hypot(f.x - f.x0, f.y - f.y0) - FLICK_MIN) / (this.full - FLICK_MIN))); }
    /* Mira em andamento, para o desenho: ângulo da seta agora, faixa dourada e força. */
    aim() {
      for (const f of this.fingers.values()) {
        if (f.fired || f.mode !== 'FLYING' || f.mode !== this.mode() || !(f.air || f.drag)) continue;
        const a = sweep(f.aimT); return { a, lo: A.lo * RAD, hi: A.hi * RAD, zone: GOLD, gold: a >= GOLD[0] && a <= GOLD[1], q: this.pull(f) };
      }
      return null;
    }
    fire(f, x, y, t) {
      const g = this.g, a = f.path[0], dx = x - f.x0, dy = y - f.y0, d = Math.hypot(dx, dy);      // o risco inteiro, desde que o dedo encostou
      f.fired = true;
      if (f.mode === 'LAUNCH') g.run.swipeHill(dx, dy, Math.max(Math.hypot(x - a[1], y - a[2]) / Math.max(0.016, t - a[0]), Math.min(1, d / this.full) * 1900));
      else {
        const ang = sweep(f.aimT), power = d > FLICK_MIN ? C.SWIPE_MIN + (C.SWIPE_MAX - C.SWIPE_MIN) * this.pull(f) : 1;   // sem arrastar, força normal
        g.run.boost(Math.cos(ang), -Math.sin(ang), power, ang >= GOLD[0] && ang <= GOLD[1]);
      }
    }
    fresh(f, x, y, t) { f.mode = this.mode(); f.x0 = f.x = x; f.y0 = f.y = y; f.t0 = t; f.fired = false; f.swipe = false; f.age = 0; f.aimT = 0; f.drag = false; f.air = f.mode === 'FLYING' && this.airborne(); f.path = [[t, x, y]]; }

    /* No ar de verdade (no chão, e logo acima dele, dedo parado é gás e não mira). */
    airborne() { const r = this.g.run; return this.g.inRun && (!!r.held || !!r.galaxy || !(r.grounded || r.lowFly)); }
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
      if (f.mode === 'FLYING' && d >= FLICK_MIN) f.drag = true;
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
      else if (f.mode === 'FLYING') { if (f.drag || (f.air && f.aimT >= A.min)) this.fire(f, x, y, t); else if (!f.air && f.age >= C.GAS_T) g.run.gasLaunch(); }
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
