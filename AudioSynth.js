'use strict';
/* AudioSynth.js — sons procedurais (Web Audio API). Nenhum arquivo de áudio.
   O AudioContext só é criado após um gesto do usuário (regra dos navegadores móveis). */
class AudioSynth {
  constructor() { this.ctx = null; this.master = null; this.muted = false; }

  resume() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.3;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch (e) { /* sem áudio: o jogo segue normalmente */ }
  }

  tone(freq, dur, type = 'sine', vol = 0.3, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    try {
      const t0 = this.ctx.currentTime + delay;
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(this.master);
      o.start(t0); o.stop(t0 + dur + 0.02);
    } catch (e) { /* ignora */ }
  }

  /* Pino atingido: nota que sobe a cada pino do mesmo turno (escala maior em 2 oitavas) */
  pegHit(n) {
    const scale = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24, 26, 28, 29, 31];
    const s = scale[Math.min(n, scale.length - 1)];
    this.tone(330 * Math.pow(2, s / 12), 0.28, 'triangle', 0.32);
  }
  launch()  { this.tone(180, 0.18, 'square', 0.15, 520); }
  flip()    { this.tone(140, 0.05, 'square', 0.12, 90); }
  bumper()  { this.tone(300, 0.16, 'sawtooth', 0.2, 700); }
  sling()   { this.tone(240, 0.1, 'square', 0.18, 480); }
  kick()    { this.tone(120, 0.25, 'sawtooth', 0.22, 600); }
  ramp()    { this.tone(400, 0.4, 'sine', 0.2, 1200); }
  tick()    { this.tone(900, 0.03, 'square', 0.08); }
  green()   { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.3, null, i * 0.07)); }
  free()    { [659, 880, 1175].forEach((f, i) => this.tone(f, 0.2, 'sine', 0.3, null, i * 0.08)); }
  fever()   { [392, 494, 587, 784, 988, 1175].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.3, null, i * 0.09)); }
  prize()   { [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.35, 'sine', 0.3, null, i * 0.1)); }
  win()     { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.3, null, i * 0.12)); }
  lose()    { [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.35, 'sawtooth', 0.18, null, i * 0.16)); }
  // marco B1: rampa, alvos, portal, magneto, canhão, borracha
  rampIn()  { this.tone(260, 0.15, 'triangle', 0.16, 520); }
  rollback(){ this.tone(520, 0.3, 'triangle', 0.14, 180); }
  loop()    { [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.14, 'triangle', 0.26, null, i * 0.05)); }
  drop()    { this.tone(1200, 0.08, 'square', 0.12, 700); }
  bank()    { [659, 784, 988, 1319, 1568].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.28, null, i * 0.07)); }
  portal()  { this.tone(300, 0.18, 'sine', 0.22, 1400); this.tone(1400, 0.2, 'sine', 0.14, 500, 0.16); }
  magnet()  { this.tone(110, 0.35, 'sawtooth', 0.12, 220); }
  throw()   { this.tone(220, 0.18, 'square', 0.14, 880); }
  cannonLoad() { this.tone(180, 0.2, 'square', 0.14, 120); }
  cannon()  { this.tone(160, 0.45, 'sawtooth', 0.28, 40); this.tone(900, 0.25, 'triangle', 0.12, 1800, 0.05); }
  light()   { this.tone(1319, 0.12, 'sine', 0.2); this.tone(1760, 0.16, 'sine', 0.16, null, 0.08); }
  rubber()  { this.tone(200, 0.12, 'triangle', 0.16, 420); }
  land()    { this.tone(90, 0.12, 'sine', 0.22, 60); }
  // marco B2: região abaixo das palhetas
  save()    { [440, 554, 659, 880].forEach((f, i) => this.tone(f, 0.16, 'sine', 0.26, null, i * 0.06)); }
  // marco B3: vasos com poderes na base
  pot()     { [587, 740, 932].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.26, null, i * 0.07)); }
  bomb()    { this.tone(90, 0.4, 'sawtooth', 0.3, 30); this.tone(1200, 0.12, 'square', 0.1, 200, 0.03); }
  // marco B4: recompensas (moedas, baús, diária, roleta)
  coin()    { this.tone(1046, 0.08, 'square', 0.2, 1568); this.tone(1568, 0.1, 'square', 0.16, null, 0.05); }
  chest()   { [440, 554, 659, 880, 1109].forEach((f, i) => this.tone(f, 0.2, 'triangle', 0.28, null, i * 0.06)); }
}
