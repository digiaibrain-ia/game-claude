/* audio.js — todos os sons, sintetizados na hora com a Web Audio API. Nenhum arquivo.

   Caminho do som:  voz -> bus -> compressor -> master -> alto-falante
                    voz -> eco (atraso com realimentação) -> bus     (só os sons do espaço)

   Sons contínuos (rodinhas, vento, drone) ficam sempre ligados e o jogo só mexe no volume
   e no tom deles; sons curtos criam seus osciladores, que se desligam e somem sozinhos. */
(function (root) {
  'use strict';
  const CCR = root.CCR;
  const { clamp } = CCR.math;

  const LOW = 0.0001;
  const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31];         // escala sem nota "errada"
  const note = (base, semis) => base * Math.pow(2, semis / 12);
  /* Timbre de rolamento de cada veículo: chiado (Hz parado -> rápido), corpo e batida. */
  const ROLL = {
    skate: { f0: 260, f1: 1500, q: 0.8, hiss: 0.25, body: 0.13, tick: 0.05, tickHz: 95, hp: 1800 },
    patins: { f0: 900, f1: 3400, q: 1.1, hiss: 0.20, body: 0.07, tick: 0.03, tickHz: 60, hp: 2600 },
    monociclo: { f0: 240, f1: 1200, q: 0.9, hiss: 0.18, body: 0.12, tick: 0.12, tickHz: 34, hp: 2200 },
    bmx: { f0: 200, f1: 900, q: 0.7, hiss: 0.17, body: 0.11, tick: 0.15, tickHz: 26, hp: 2400 },
    pogo: { f0: 180, f1: 700, q: 0.9, hiss: 0.10, body: 0.10, tick: 0.10, tickHz: 12, hp: 2000 },
    snowboard: { f0: 340, f1: 1100, q: 0.5, hiss: 0.28, body: 0.09, tick: 0, tickHz: 80, hp: 2000 }
  };

  class Sound {
    constructor() {
      this.ctx = null; this.muted = false; this.shift = 0; this.live = 0; this.gate = {}; this.sinceTune = 0; this.veh = 'skate';
    }
    get ready() { return !!this.ctx && this.ctx.state === 'running'; }

    /* Navegadores de celular só liberam o som dentro de um toque: chamado a cada toque. */
    unlock() {
      if (!this.ctx) {
        const AC = root.AudioContext || root.webkitAudioContext;
        if (!AC) return;
        try { this.attach(new AC()); } catch (e) { this.ctx = null; return; }
      }
      if (this.ctx.state !== 'running') this.wake();
    }
    wake() { if (this.ctx && this.ctx.resume) { const p = this.ctx.resume(); if (p && p.catch) p.catch(() => {}); } }
    sleep() { if (this.ctx && this.ctx.state === 'running' && this.ctx.suspend) { const p = this.ctx.suspend(); if (p && p.catch) p.catch(() => {}); } }

    /* Monta a mesa de som num contexto (o do navegador ou o de teste, que grava em memória). */
    attach(ctx) {
      this.ctx = ctx;
      const g = v => { const n = ctx.createGain(); n.gain.value = v; return n; };
      this.master = g(this.muted ? 0 : 0.85); this.bus = g(1);
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 14; comp.ratio.value = 7; comp.attack.value = 0.003; comp.release.value = 0.16;
      this.bus.connect(comp); comp.connect(this.master); this.master.connect(ctx.destination);

      const delay = ctx.createDelay(1), back = g(0.44), wet = g(0.5), dull = ctx.createBiquadFilter();
      delay.delayTime.value = 0.235; dull.type = 'lowpass'; dull.frequency.value = 2400;
      this.echo = g(1); this.echo.connect(delay); delay.connect(dull); dull.connect(back); back.connect(delay); dull.connect(wet); wet.connect(this.bus);

      const n = ctx.sampleRate * 2 | 0, buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
      let s = 1234567; for (let i = 0; i < n; i++) { s = Math.imul(s, 1103515245) + 12345 | 0; d[i] = s / 2147483648; }
      this.noise = buf;
      this.buildLoops(g);
    }

    buildLoops(g) {
      const ctx = this.ctx, L = this.loops = {};
      const filt = (type, f, q) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q || 0.7; return b; };
      const src = () => { const s = ctx.createBufferSource(); s.buffer = this.noise; s.loop = true; s.start(); return s; };
      const osc = (type, f) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.start(); return o; };
      // rodinhas: chiado do asfalto + corpo grave + batida (dente de serra lento filtrado vira estalos)
      L.rollF = filt('bandpass', 300, 0.8); L.rollG = g(0); src().connect(L.rollF); L.rollF.connect(L.rollG); L.rollG.connect(this.bus);
      L.bodyO = osc('triangle', 50); L.bodyG = g(0); L.bodyO.connect(L.bodyG); L.bodyG.connect(this.bus);
      L.tickO = osc('sawtooth', 8); L.tickF = filt('highpass', 1800, 0.7); L.tickG = g(0); L.tickO.connect(L.tickF); L.tickF.connect(L.tickG); L.tickG.connect(this.bus);
      // vento e fogo da reentrada
      L.windF = filt('bandpass', 400, 0.9); L.windG = g(0); src().connect(L.windF); L.windF.connect(L.windG); L.windG.connect(this.bus);
      L.fireF = filt('lowpass', 420, 0.5); L.fireG = g(0); src().connect(L.fireF); L.fireF.connect(L.fireG); L.fireG.connect(this.bus);
      // Super Drone: motor grave + zunido agudo das hélices, cortados por uma tremulação rápida
      L.lowO = osc('sawtooth', 52); L.lowO2 = osc('sawtooth', 53.2); L.lowF = filt('lowpass', 480, 1.2);
      L.highO = osc('square', 420); L.highO2 = osc('triangle', 633); L.highF = filt('bandpass', 1500, 0.8);
      L.chop = g(0.65); L.chopO = osc('sine', 24); L.chopG = g(0.35); L.chopO.connect(L.chopG); L.chopG.connect(L.chop.gain);
      const lowG = g(0.5), highG = g(0.5);           // o agudo é o que se ouve no alto-falante do celular
      L.lowO.connect(L.lowF); L.lowO2.connect(L.lowF); L.lowF.connect(lowG); lowG.connect(L.chop);
      L.highO.connect(L.highF); L.highO2.connect(L.highF); L.highF.connect(highG); highG.connect(L.chop);
      L.droneG = g(0); L.pan = ctx.createStereoPanner ? ctx.createStereoPanner() : g(1); L.chop.connect(L.droneG); L.droneG.connect(L.pan); L.pan.connect(this.bus);
      // medidor da ladeira: tom que sobe enquanto se segura
      L.holdO = osc('triangle', 200); L.holdG = g(0); L.holdO.connect(L.holdG); L.holdG.connect(this.bus);
    }

    /* Ajusta os sons contínuos. s: { speed, ground, air, fire, drone, droneV, pan, hold, meter, veh } */
    tune(dt, s) {
      this.sinceTune += dt;
      if (!this.ctx || this.sinceTune < 0.045) return;
      this.sinceTune = 0;
      const L = this.loops, t = this.now(), R = ROLL[s.veh] || ROLL.skate, v = clamp(s.speed / 1700, 0, 1.4), k = 0.05;
      const go = (p, x, c) => p.setTargetAtTime(x, t, c || k), roll = s.ground ? Math.min(1, v * 2.6) : 0;
      go(L.rollG.gain, roll * R.hiss * (0.45 + 0.55 * v), 0.03); go(L.rollF.frequency, R.f0 + (R.f1 - R.f0) * v);
      go(L.bodyG.gain, roll * R.body, 0.03); go(L.bodyO.frequency, 38 + 120 * v);
      go(L.tickG.gain, roll * R.tick, 0.03); go(L.tickO.frequency, 3 + R.tickHz * v);
      const w = s.ground ? 0.25 : 1; go(L.windG.gain, clamp(v * v * 0.34, 0, 0.36) * s.air * w); go(L.windF.frequency, 260 + 1100 * v);
      go(L.fireG.gain, s.fire * 0.9, 0.12); go(L.fireF.frequency, 240 + 420 * s.fire, 0.12);
      go(L.droneG.gain, s.drone * 0.55, 0.08); const p = s.droneV; go(L.lowO.frequency, 46 + 74 * p, 0.09); go(L.lowO2.frequency, 47.4 + 75.5 * p, 0.09); go(L.highO.frequency, 330 + 820 * p, 0.09); go(L.highO2.frequency, 497 + 1230 * p, 0.09);
      go(L.highF.frequency, 900 + 2100 * p, 0.09); go(L.chopO.frequency, 17 + 34 * p, 0.09); if (L.pan.pan) go(L.pan.pan, clamp(s.pan, -0.8, 0.8));
      go(L.holdG.gain, s.hold ? 0.10 : 0, 0.02); go(L.holdO.frequency, 190 + 520 * s.meter, 0.012);
    }
    hush() { if (!this.ctx) return; const L = this.loops, t = this.now(); for (const k of ['rollG', 'bodyG', 'tickG', 'windG', 'fireG', 'droneG', 'holdG']) L[k].gain.setTargetAtTime(0, t, 0.04); }

    setMuted(m) {
      this.muted = !!m;
      if (this.ctx) { this.master.gain.cancelScheduledValues(this.ctx.currentTime); this.master.gain.setTargetAtTime(m ? 0 : 0.85, this.ctx.currentTime, 0.02); }
    }

    /* ---------- peças básicas ---------- */
    now() { return this.ctx.currentTime + this.shift + 0.004; }
    /* Evita dezenas do mesmo som no mesmo instante. */
    ok(name, gap) {
      if (!this.ctx || (this.muted && !this.shift) || this.live > 70) return false;
      const t = this.now(); if (gap && this.gate[name] !== undefined && t - this.gate[name] < gap && t >= this.gate[name]) return false;
      this.gate[name] = t; return true;
    }
    track(n) { this.live++; n.onended = () => { this.live--; n.disconnect(); }; return n; }
    env(t, a, peak, d, to) { const g = this.ctx.createGain(); g.gain.setValueAtTime(LOW, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(LOW, t + a + d); g.connect(to || this.bus); return g; }
    /* Tom que desliza de f0 a f1. */
    tone(type, f0, f1, t, d, peak, o) {
      o = o || {}; const a = o.a || 0.006, x = this.track(this.ctx.createOscillator()), g = this.env(t, a, peak, d, o.to);
      x.type = type; x.frequency.setValueAtTime(f0, t); if (f1 !== f0) x.frequency.exponentialRampToValueAtTime(f1, t + (o.slide || d));
      if (o.vib) { const l = this.track(this.ctx.createOscillator()), lg = this.ctx.createGain(); l.frequency.value = o.vib; lg.gain.setValueAtTime(o.depth, t); lg.gain.exponentialRampToValueAtTime(Math.max(0.5, o.depth * 0.08), t + d); l.connect(lg); lg.connect(x.frequency); l.start(t); l.stop(t + a + d + 0.02); }
      if (o.lp) { const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; x.connect(f); f.connect(g); } else x.connect(g);
      if (o.echo) { const s = this.ctx.createGain(); s.gain.value = o.echo; g.connect(s); s.connect(this.echo); }
      x.start(t); x.stop(t + a + d + 0.02); return x;
    }
    /* Sopro de ruído filtrado que desliza de f0 a f1. */
    puff(type, f0, f1, t, d, peak, o) {
      o = o || {}; const s = this.track(this.ctx.createBufferSource()), f = this.ctx.createBiquadFilter(), a = o.a || 0.004, g = this.env(t, a, peak, d, o.to);
      s.buffer = this.noise; s.loop = true; f.type = type; f.Q.value = o.q || 0.8; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + a + d);
      s.connect(f); f.connect(g); if (o.echo) { const e = this.ctx.createGain(); e.gain.value = o.echo; g.connect(e); e.connect(this.echo); }
      s.start(t, Math.random() * 1.5); s.stop(t + a + d + 0.02);
    }
    /* Mola: tom que balança cada vez menos. */
    spring(f0, f1, t, d, peak, vib, echo) { this.tone('triangle', f0, f1, t, d, peak, { vib, depth: f1 * 0.34, slide: d * 0.35, echo }); this.tone('sine', f0 * 2, f1 * 2, t, d * 0.6, peak * 0.25, { vib, depth: f1 * 0.5, slide: d * 0.35, echo }); }
    /* Sino: parciais desafinados de metal, os agudos somem antes. */
    bell(f, t, d, peak, echo) { [[1, 1, 1], [2.0, 0.55, 0.7], [2.76, 0.42, 0.5], [5.4, 0.22, 0.26], [8.93, 0.10, 0.14]].forEach(p => { if (f * p[0] < 9000) this.tone('sine', f * p[0], f * p[0], t, d * p[2], peak * p[1], { a: 0.002, echo }); }); }

    /* ---------- buzina de palhaço ----------
       Duas palhetas rasgadas passam por um "bocal" ressonante; o tom entra de baixo, sobe,
       segura e despenca no fim. Riscos para cima soam mais agudos. */
    honk(dx, dy, soft) {
      if (!this.ok('honk', 0.05)) return;
      const t = this.now(), f = note(310, -(dy || 0) * 6 + (Math.random() - 0.5) * 0.9), d = soft ? 0.24 : 0.34, v = soft ? 0.30 : 0.42, ctx = this.ctx;
      const g = ctx.createGain(); g.gain.setValueAtTime(LOW, t); g.gain.linearRampToValueAtTime(v, t + 0.014); g.gain.setValueAtTime(v, t + d * 0.62); g.gain.linearRampToValueAtTime(LOW, t + d); g.connect(this.bus);
      const mouth = ctx.createBiquadFilter(); mouth.type = 'peaking'; mouth.Q.value = 2.4; mouth.gain.value = 13; mouth.frequency.setValueAtTime(620, t); mouth.frequency.linearRampToValueAtTime(1180, t + 0.07); mouth.frequency.linearRampToValueAtTime(700, t + d);
      const lid = ctx.createBiquadFilter(); lid.type = 'lowpass'; lid.frequency.value = 3400; mouth.connect(lid); lid.connect(g);
      [['sawtooth', 1, 0.34], ['sawtooth', 1.011, 0.30], ['square', 0.5, 0.16]].forEach(p => {
        const o = this.track(ctx.createOscillator()), k = ctx.createGain(); o.type = p[0]; k.gain.value = p[2]; o.frequency.setValueAtTime(f * p[1] * 0.74, t); o.frequency.exponentialRampToValueAtTime(f * p[1] * 1.05, t + 0.055); o.frequency.exponentialRampToValueAtTime(f * p[1], t + d * 0.6); o.frequency.exponentialRampToValueAtTime(f * p[1] * 0.62, t + d);
        o.connect(k); k.connect(mouth); o.start(t); o.stop(t + d + 0.02);
      });
    }
    boost(dx, dy) { if (!this.ok('boost', 0.05)) return; const t = this.now(); this.honk(dx, dy); this.puff('bandpass', 500, 2600, t, 0.34, 0.42, { q: 0.7 }); this.tone('sine', 180, 60, t, 0.2, 0.34); }
    empty() { if (!this.ok('empty', 0.2)) return; const t = this.now(); this.puff('bandpass', 1500, 300, t, 0.3, 0.22, { q: 1.4 }); this.tone('square', 220, 150, t, 0.18, 0.08, { lp: 900 }); this.tone('square', 150, 62, t + 0.2, 0.42, 0.09, { lp: 700 }); }      // buzina murcha: fuén, fuééén

    /* ---------- ladeira ---------- */
    push(p) { if (!this.ok('push', 0.05)) return; const t = this.now(); this.puff('bandpass', 700 + 700 * p, 380, t, 0.1 + 0.06 * p, 0.26 + 0.2 * p, { q: 1.2 }); this.tone('sine', 110 + 60 * p, 60, t, 0.09, 0.22); }
    perfect() { if (!this.ok('perfect', 0.1)) return; const t = this.now(); this.puff('bandpass', 900, 3200, t, 0.3, 0.4); [0, 4, 7, 12].forEach((s, i) => this.tone('triangle', note(660, s), note(660, s), t + i * 0.045, 0.2, 0.2)); this.tone('sine', 220, 70, t, 0.22, 0.4); }
    hop() { if (!this.ok('hop', 0.06)) return; const t = this.now(); this.tone('triangle', 250, 620, t, 0.13, 0.22); }
    launch(v) { if (!this.ok('launch', 0.3)) return; const t = this.now(), k = clamp(v / 1800, 0.3, 1); this.tone('sine', 520, 1200 + 900 * k, t, 0.62, 0.26, { slide: 0.55, vib: 7, depth: 22 }); this.puff('bandpass', 400, 2400, t, 0.5, 0.4, { q: 0.6 }); this.tone('sine', 150, 48, t, 0.3, 0.5); }
    ramp() { if (!this.ok('ramp', 0.12)) return; const t = this.now(); this.tone('triangle', 300, 900, t, 0.24, 0.22); this.wood(t, 0.2); }

    /* ---------- pista ---------- */
    wood(t, v) { [0, 0.028, 0.07].forEach((k, i) => { this.puff('bandpass', [760, 1150, 520][i], [420, 600, 300][i], t + k, 0.06, v * [1, 0.7, 0.6][i], { q: 2.2 }); }); this.tone('triangle', 210, 95, t, 0.09, v * 0.9); }
    cone() { if (!this.ok('cone', 0.05)) return; const t = this.now(); this.tone('square', 340, 130, t, 0.08, 0.16, { lp: 1600 }); this.puff('bandpass', 900, 500, t, 0.07, 0.26); }
    crash() { if (!this.ok('crash', 0.05)) return; this.wood(this.now(), 0.5); }
    mud() { if (!this.ok('mud', 0.2)) return; const t = this.now(); this.puff('lowpass', 1100, 180, t, 0.26, 0.6, { q: 3 }); [0.05, 0.11, 0.16].forEach((k, i) => this.tone('sine', 190 + i * 45, 380 + i * 60, t + k, 0.05, 0.13)); }
    hydrant() { if (!this.ok('hydrant', 0.25)) return; const t = this.now(); this.puff('bandpass', 1300, 3400, t, 0.62, 0.36, { q: 0.6, a: 0.03 }); [0, 0.07, 0.13, 0.21, 0.27].forEach(k => this.tone('sine', 420 + Math.random() * 500, 1100 + Math.random() * 600, t + k, 0.05, 0.07)); }
    tramp(kick) { if (!this.ok('tramp', 0.1)) return; const t = this.now(), k = clamp(kick / 1700, 0.4, 1); this.spring(120, 330 + 230 * k, t, 0.62, 0.5, 19, 0); this.tone('sine', 95, 50, t, 0.14, 0.5); }
    barrel() {
      if (!this.ok('barrel', 0.08)) return; const t = this.now();
      this.puff('lowpass', 5200, 90, t, 1.15, 0.95, { q: 0.5, a: 0.002 }); this.tone('sine', 165, 29, t, 0.75, 0.95, { a: 0.002 }); this.puff('highpass', 2500, 5000, t, 0.05, 0.5);
      for (let i = 0; i < 6; i++) this.puff('bandpass', 700 + Math.random() * 1800, 300, t + 0.14 + Math.random() * 0.5, 0.05, 0.22, { q: 2 });
    }
    /* Pouso: rodinhas estalam; corpo no chão faz barulho de brinquedo apertado. */
    land(hit, wheels) {
      if (!this.ok('land', 0.07)) return; const t = this.now(), k = clamp(hit / 1100, 0.12, 1);
      this.tone('sine', 130 - 40 * k, 42, t, 0.12 + 0.12 * k, 0.75 * k, { a: 0.002 }); this.puff('lowpass', 1500, 240, t, 0.08 + 0.08 * k, 0.6 * k);
      if (wheels) { this.puff('bandpass', 2400, 1500, t, 0.035, 0.28 * k, { q: 2 }); this.puff('bandpass', 2000, 1300, t + 0.05, 0.03, 0.18 * k, { q: 2 }); }
      else this.tone('sawtooth', 620, 300, t + 0.02, 0.15, 0.10 + 0.07 * k, { lp: 2100, vib: 30, depth: 70 });
      if (k > 0.45) this.spring(100, 210, t + 0.01, 0.3, 0.2 * k, 22, 0);
    }
    flip(n) { if (!this.ok('flip', 0.1)) return; const t = this.now(); for (let i = 0; i < 2 + Math.min(4, n); i++) this.tone('triangle', note(523, PENTA[i + 1]), note(523, PENTA[i + 1]), t + i * 0.05, 0.14, 0.17); }
    bird() { if (!this.ok('bird', 0.3)) return; const t = this.now(); this.tone('sine', 1500, 2300, t, 0.08, 0.1); }

    boing() { if (!this.ok('boing', 0.1)) return; const t = this.now(); this.spring(150, 520, t, 0.34, 0.34, 24, 0); this.tone('sine', 120, 60, t, 0.09, 0.3); }

    /* Hidrante entupido: gorgolejos que sobem; depois o engasgo antes do arremesso. */
    plug() { if (!this.ok('plug', 0.3)) return; const t = this.now(); [0, 0.08, 0.15, 0.21, 0.26, 0.3].forEach((k, i) => this.tone('sine', 130 + i * 45, 240 + i * 90, t + k, 0.07, 0.26)); this.puff('lowpass', 260, 1500, t, 0.38, 0.26, { q: 5, a: 0.2 }); }
    choke() { if (!this.ok('choke', 0.3)) return; const t = this.now(); [0, 0.09, 0.17].forEach((k, i) => { this.puff('bandpass', 900 - i * 160, 300, t + k, 0.05, 0.42, { q: 2 }); this.tone('triangle', 300 - i * 50, 150, t + k, 0.06, 0.2); }); }
    /* Pipoca estourando: rajada de estalinhos. */
    corn() { if (!this.ok('corn', 0.1)) return; const t = this.now(); for (let i = 0; i < 14; i++) { const k = Math.pow(i / 14, 1.5) * 0.7, f = 700 + Math.random() * 900; this.tone('sine', f, f * 1.7, t + k, 0.03, 0.17); this.puff('bandpass', 2200, 1200, t + k, 0.02, 0.24, { q: 1.5 }); } this.puff('lowpass', 3200, 140, t, 0.4, 0.6, { a: 0.002 }); }
    /* Veículo desmontando: molas, metal e uma buzina murcha. */
    rattle() { if (!this.ok('rattle', 0.3)) return; const t = this.now(); this.spring(140, 420, t, 0.4, 0.26, 21, 0); [0.03, 0.1, 0.16, 0.25, 0.37, 0.52].forEach((k, i) => this.bell(900 + (i * 397) % 1300, t + k, 0.12, 0.10)); this.tone('sawtooth', 420, 150, t + 0.12, 0.36, 0.13, { lp: 1500, vib: 13, depth: 40 }); }
    ouch() { if (!this.ok('ouch', 0.2)) return; const t = this.now(); [0, 0.13, 0.26].forEach((k, i) => this.tone('sawtooth', 560 + i * 90, 900 + i * 120, t + k, 0.1, 0.17, { lp: 2400, vib: 24, depth: 50 })); }
    snap() { if (!this.ok('snap', 0.2)) return; const t = this.now(); this.puff('highpass', 1800, 4600, t, 0.05, 0.6, { a: 0.001 }); this.tone('square', 240, 80, t, 0.12, 0.26, { lp: 1800 }); this.spring(110, 260, t + 0.05, 0.4, 0.26, 26, 0); }

    /* Redemoinho: vento que sobe em voltas. */
    swirl() { if (!this.ok('swirl', 0.3)) return; const t = this.now(); this.puff('bandpass', 300, 2600, t, 1.05, 0.5, { q: 2.4, a: 0.1 }); this.tone('sine', 180, 900, t, 1.0, 0.16, { vib: 9, depth: 90 }); [0.2, 0.45, 0.66, 0.82].forEach(k => this.tone('triangle', 500 + k * 700, 900 + k * 800, t + k, 0.07, 0.12)); }

    /* Pedra na testa, sopro do ventilador, cometa e buraco de gravidade. */
    bonk() { if (!this.ok('bonk', 0.2)) return; const t = this.now(); this.tone('sine', 150, 62, t, 0.2, 0.5); this.wood(t, 0.4); this.bell(720, t + 0.05, 0.5, 0.12); this.tone('triangle', 900, 1500, t + 0.16, 0.4, 0.1, { vib: 11, depth: 120 }); }
    siren() { if (!this.ok('siren', 0.9)) return; const t = this.now(); [0, 0.28, 0.56].forEach((k, i) => this.tone('triangle', i & 1 ? 660 : 880, i & 1 ? 640 : 900, t + k, 0.27, 0.17, { vib: 6, depth: 14 })); }
    gust() { if (!this.ok('gust', 0.2)) return; const t = this.now(); this.puff('bandpass', 420, 1900, t, 0.8, 0.5, { q: 0.8, a: 0.05 }); this.tone('triangle', 120, 260, t, 0.6, 0.18, { vib: 28, depth: 30 }); }
    comet() { if (!this.ok('comet', 0.2)) return; const t = this.now(); this.puff('highpass', 1800, 6200, t, 0.7, 0.24, { a: 0.03 }); [0, 4, 7, 12, 16].forEach((s, i) => this.tone('triangle', note(620, s), note(620, s + 5), t + i * 0.055, 0.32, 0.13, { echo: 0.3 })); }
    hole(out) { if (!this.ok('hole', 0.2)) return; const t = this.now(); if (out) { this.tone('sawtooth', 70, 900, t, 0.45, 0.24, { lp: 1800 }); this.puff('lowpass', 300, 2600, t, 0.4, 0.5); } else { this.tone('sine', 640, 60, t, 0.95, 0.34, { vib: 8, depth: 40 }); this.puff('bandpass', 1600, 160, t, 0.9, 0.34, { q: 2 }); } }

    /* Urro da Monga: dois roncos graves e um chiado de garganta. */
    roar() { if (!this.ok('roar', 0.4)) return; const t = this.now(); this.tone('sawtooth', 92, 210, t, 0.32, 0.3, { a: 0.04, lp: 900, slide: 0.12, vib: 34, depth: 26 }); this.tone('sawtooth', 190, 70, t + 0.28, 0.55, 0.3, { a: 0.03, lp: 800, slide: 0.4, vib: 27, depth: 20 }); this.tone('square', 56, 44, t, 0.75, 0.14, { a: 0.05, lp: 320 }); this.puff('bandpass', 700, 260, t, 0.7, 0.3, { q: 0.9, a: 0.05 }); }

    /* Vaca: um "muuu" grave que abre e fecha a boca. */
    moo() { if (!this.ok('moo', 0.25)) return; const t = this.now(); this.tone('sawtooth', 128, 176, t, 0.62, 0.3, { a: 0.08, lp: 620, slide: 0.18, vib: 5, depth: 6 }); this.tone('square', 64, 88, t, 0.62, 0.12, { a: 0.08, lp: 380, slide: 0.18 }); this.tone('sawtooth', 176, 112, t + 0.26, 0.4, 0.16, { a: 0.06, lp: 900 }); }

    /* ---------- circo ---------- */
    /* Entrar no canhão: tampa abafada e o chiado do pavio, que sobe até a hora do tiro. */
    fuse() { if (!this.ok('fuse', 0.2)) return; const t = this.now(); this.tone('sine', 210, 90, t, 0.1, 0.4); this.puff('highpass', 2600, 7200, t + 0.03, 0.36, 0.3, { a: 0.05 }); for (let i = 0; i < 7; i++) this.puff('bandpass', 3200 + Math.random() * 2600, 2000, t + 0.05 + i * 0.05, 0.025, 0.24, { q: 3 }); this.tone('triangle', 320, 940, t + 0.06, 0.32, 0.10, { a: 0.05 }); }
    /* Disparo: pancada grave que se sente mais do que se ouve, estouro e assobio de quem voou. */
    cannon() {
      if (!this.ok('cannon', 0.12)) return; const t = this.now();
      this.tone('sine', 118, 24, t, 0.95, 0.95, { a: 0.002 }); this.tone('triangle', 74, 30, t, 0.5, 0.5, { a: 0.002 }); this.puff('lowpass', 2600, 70, t, 0.8, 0.95, { a: 0.002, q: 0.6 }); this.puff('highpass', 1800, 4200, t, 0.05, 0.4);
      this.tone('sine', 480, 1500, t + 0.07, 0.5, 0.15, { slide: 0.45, vib: 8, depth: 26 });
    }
    /* Trapézio: madeira e corda rangendo na pegada, vento crescente no balanço. */
    swing() { if (!this.ok('swing', 0.15)) return; const t = this.now(); this.wood(t, 0.22); this.tone('sawtooth', 150, 205, t + 0.05, 0.3, 0.07, { lp: 900, vib: 13, depth: 24 }); this.puff('bandpass', 380, 1500, t + 0.05, 0.7, 0.3, { a: 0.3, q: 0.9 }); }
    fling() { if (!this.ok('fling', 0.15)) return; const t = this.now(); this.puff('bandpass', 600, 3000, t, 0.4, 0.42, { q: 0.7 }); [0, 4, 7].forEach((s, i) => this.tone('triangle', note(587, s), note(587, s + 0.4), t + i * 0.06, 0.18, 0.2)); }
    /* Aro de fogo: labareda e um acorde subindo. */
    flame() { if (!this.ok('flame', 0.15)) return; const t = this.now(); this.puff('lowpass', 500, 3800, t, 0.55, 0.6, { a: 0.05, q: 0.5 }); this.puff('bandpass', 900, 260, t + 0.18, 0.6, 0.3); [0, 5, 9, 12].forEach((s, i) => this.tone('sawtooth', note(392, s), note(392, s), t + i * 0.05, 0.22, 0.10, { lp: 2600 })); }
    tent(kick) { if (!this.ok('tent', 0.12)) return; const t = this.now(), k = clamp(kick / 2300, 0.5, 1); this.spring(84, 250 + 210 * k, t, 0.9, 0.55, 14, 0.25); this.puff('lowpass', 900, 200, t, 0.16, 0.6); this.tone('sine', 78, 40, t, 0.2, 0.6); this.tone('sine', 380, 1700, t + 0.08, 0.6, 0.14, { slide: 0.55 }); }

    /* ---------- constelações ---------- */
    /* Cada estrela ligada toca a próxima nota; completar toca o acorde inteiro, com eco. */
    link(q) { if (!this.ok('link', 0.045)) return; const t = this.now(), f = note(523, PENTA[clamp(q * (PENTA.length - 1) | 0, 0, PENTA.length - 1)]); this.tone('sine', f, f, t, 0.4, 0.17, { echo: 0.5 }); this.tone('triangle', f * 2, f * 2, t + 0.01, 0.16, 0.07, { echo: 0.4 }); }
    constel() {
      if (!this.ok('constel', 0.3)) return; const t = this.now();
      [0, 4, 7, 11, 14, 19].forEach((s, i) => { const f = note(262, s); this.tone('sine', f, f, t + i * 0.055, 1.5, 0.15, { a: 0.02, echo: 0.5 }); this.tone('triangle', f * 2, f * 2, t + i * 0.055, 0.8, 0.06, { echo: 0.5 }); });
      this.bell(note(1046, 0), t + 0.36, 1.4, 0.13, 0.7); this.tone('sine', 65, 65, t, 0.9, 0.3, { a: 0.03 });
    }

    /* ---------- estrelas e recargas ---------- */
    star(streak, gold) {
      if (!this.ok('star', 0.028)) return; const t = this.now(), f = note(gold ? 1046 : 784, PENTA[Math.min(PENTA.length - 1, streak * 0.5 | 0)]);
      this.tone('triangle', f, f, t, 0.10, 0.19); this.tone('sine', f * 2, f * 2, t + 0.025, 0.14, 0.11); if (gold) this.tone('sine', f * 3, f * 3, t + 0.05, 0.22, 0.06, { echo: 0.4 });
    }
    refill() { if (!this.ok('refill', 0.05)) return; const t = this.now(); this.puff('highpass', 3200, 6500, t, 0.2, 0.2); [0, 5, 9].forEach((s, i) => this.tone('square', note(392, s), note(392, s), t + i * 0.055, 0.1, 0.09, { lp: 2600 })); }

    /* ---------- espaço ---------- */
    planet(combo, type) {
      if (!this.ok('planet', 0.03)) return; const t = this.now(), base = { lua: 392, marte: 330, saturno: 440, jupiter: 220 }[type] || 330;
      this.bell(note(base, PENTA[Math.min(PENTA.length - 1, combo - 1)]), t, 1.25, 0.26, 0.75); this.spring(110, type === 'jupiter' ? 230 : 330, t, 0.55, 0.36, 16, 0.5); this.tone('sine', 120, 44, t, 0.2, 0.6, { a: 0.002 });
    }
    mult(m) { if (!this.ok('mult', 0.1)) return; const t = this.now() + 0.05; (m >= 5 ? [0, 4, 7, 12, 16] : m >= 3 ? [0, 4, 7, 12] : [0, 4, 7]).forEach((s, i) => { this.tone('sawtooth', note(523, s), note(523, s), t + i * 0.06, 0.24, 0.10, { lp: 3000, echo: 0.4 }); this.tone('square', note(261, s), note(261, s), t + i * 0.06, 0.2, 0.05, { lp: 1800 }); }); }
    reentry() { if (!this.ok('reentry', 0.5)) return; const t = this.now(); this.puff('lowpass', 200, 1500, t, 0.9, 0.6, { a: 0.2 }); this.tone('sine', 900, 260, t, 0.8, 0.13, { vib: 6, depth: 26 }); }

    /* ---------- Super Drone ---------- */
    droneNear() { if (!this.ok('near', 0.5)) return; const t = this.now(); [0, 0.13].forEach(k => this.tone('square', 740, 988, t + k, 0.09, 0.08, { lp: 2800 })); }
    grab() {
      if (!this.ok('grab', 0.2)) return; const t = this.now();
      this.tone('square', 190, 90, t, 0.1, 0.24, { lp: 1500 }); this.bell(520, t, 0.35, 0.16, 0); this.tone('sawtooth', 110, 880, t + 0.12, 1.2, 0.16, { slide: 1.15, lp: 2200, a: 0.05 }); this.tone('triangle', 220, 1760, t + 0.12, 1.2, 0.14, { slide: 1.15, a: 0.05 });
    }
    /* Explosão do drone: estouro, apitos subindo e fogos estalando com eco. */
    boom() {
      if (!this.ok('boom', 0.2)) return; const t = this.now();
      this.puff('lowpass', 4200, 80, t, 1.4, 0.9, { a: 0.002, echo: 0.5 }); this.tone('sine', 150, 28, t, 0.9, 0.9, { a: 0.002 });
      for (let i = 0; i < 4; i++) { const k = 0.1 + i * 0.2; this.tone('sine', 700 + i * 160, 2300 + i * 180, t + k, 0.2, 0.08, { echo: 0.4 }); this.firework(k + 0.22); }
    }
    firework(delay) { if (!this.ctx || (this.muted && !this.shift)) return; const t = this.now() + (delay || 0); this.puff('bandpass', 1500, 500, t, 0.3, 0.34, { q: 0.6, echo: 0.5 }); for (let i = 0; i < 5; i++) this.puff('highpass', 3500, 6000, t + 0.08 + Math.random() * 0.4, 0.025, 0.16, { echo: 0.3 }); }

    /* ---------- fim de corrida ---------- */
    stop() { if (!this.ok('stop', 0.3)) return; const t = this.now(); this.tone('sine', 880, 240, t, 0.62, 0.2, { slide: 0.6, vib: 6.5, depth: 30 }); this.tone('triangle', 130, 82, t + 0.58, 0.16, 0.34); }
    fanfare() {
      if (!this.ok('fanfare', 0.5)) return; const t = this.now(), S = 0.115;
      const brass = (s, k, d, v) => { const f = note(392, s); this.tone('sawtooth', f * 0.985, f, t + k, d, v, { slide: 0.03, lp: 2700, a: 0.012, echo: 0.22 }); this.tone('sawtooth', f * 1.006, f * 1.006, t + k, d, v * 0.7, { lp: 2100, a: 0.014 }); this.tone('square', f / 2, f / 2, t + k, d, v * 0.35, { lp: 1200 }); };
      [[0, 0, 0.12], [0, 1, 0.12], [0, 2, 0.12], [5, 3, 0.36], [4, 6, 0.12], [5, 7, 0.12], [9, 8, 0.5]].forEach(n => brass(n[0], n[1] * S, n[2], 0.17));
      [12, 9, 5].forEach(s => brass(s, 12 * S, 1.0, 0.12));
      for (const k of [0, 3, 6, 8, 12]) { this.tone('sine', 120, 50, t + k * S, 0.14, 0.42); this.puff('highpass', 4200, 7000, t + k * S, k === 12 ? 0.9 : 0.09, 0.14); }
      this.puff('bandpass', 900, 1700, t + 12 * S, 1.5, 0.12, { q: 0.4, a: 0.3 });
    }
    count(q) { if (!this.ok('count', 0.035)) return; const t = this.now(); this.tone('triangle', 500 + 700 * q, 500 + 700 * q, t, 0.035, 0.11); }
    stamp() { if (!this.ok('stamp', 0.1)) return; const t = this.now(); this.tone('sine', 150, 55, t, 0.14, 0.6, { a: 0.002 }); this.puff('lowpass', 1800, 300, t, 0.07, 0.4); }

    /* ---------- telas ---------- */
    tap() { if (!this.ok('tap', 0.03)) return; const t = this.now(); this.tone('triangle', 520, 700, t, 0.05, 0.16); }
    back() { if (!this.ok('tap', 0.03)) return; const t = this.now(); this.tone('triangle', 620, 420, t, 0.06, 0.15); }
    deny() { if (!this.ok('deny', 0.1)) return; const t = this.now(); this.tone('square', 170, 150, t, 0.08, 0.10, { lp: 900 }); this.tone('square', 140, 122, t + 0.1, 0.12, 0.10, { lp: 900 }); }
    /* Bilhete rasgado: uma fileira de estalinhos, e o furador no fim. */
    tear() { if (!this.ok('tear', 0.05)) return; const t = this.now(); for (let i = 0; i < 9; i++) this.puff('bandpass', 2600 + i * 260, 2000 + i * 200, t + i * 0.014, 0.018, 0.30, { q: 1.4 }); }
    punch(level) { this.tear(); if (!this.ok('punch', 0.05)) return; const t = this.now() + 0.15; this.tone('square', 260, 110, t, 0.05, 0.2, { lp: 1600 }); this.bell(note(659, PENTA[clamp(level, 0, 6)]), t + 0.03, 0.5, 0.17, 0.2); }
    unlockRide() { this.tear(); if (!this.ok('ride', 0.1)) return; const t = this.now() + 0.14; [0, 4, 7, 12].forEach((s, i) => this.tone('sawtooth', note(440, s), note(440, s), t + i * 0.08, i === 3 ? 0.5 : 0.12, 0.13, { lp: 2800, echo: 0.25 })); }
    go() { if (!this.ok('go', 0.1)) return; this.tear(); const t = this.now() + 0.05; this.tone('triangle', 300, 900, t, 0.22, 0.24); }
  }
  CCR.Sound = Sound;
})(typeof globalThis !== 'undefined' ? globalThis : window);
