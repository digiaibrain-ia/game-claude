/* main.js — junta tudo: máquina de estados, laço de quadros, câmera e desenho.

   Estados: MENU, GARAGE, SHOP (telas) e LAUNCH, FLYING, DRONE_ASCENT, SPACE_PINBALL (corrida).
   Quem decide a fase da corrida é o run.js; aqui ela só vira o estado do jogo. */
(function (root) {
  'use strict';
  const CCR = root.CCR, doc = root.document;
  const { clamp, lerp, damp, ease, TAU } = CCR.math;
  const { props, circusArt, chaosArt } = CCR, C = CCR.CFG;

  /* Para onde cada estado pode ir. Qualquer outra troca é recusada. */
  const NEXT = {
    BOOT: ['MENU'],
    MENU: ['GARAGE', 'SHOP', 'LAUNCH'],
    GARAGE: ['MENU', 'SHOP', 'LAUNCH'],
    SHOP: ['MENU', 'GARAGE', 'LAUNCH'],
    LAUNCH: ['FLYING', 'SHOP', 'MENU', 'LAUNCH'],
    FLYING: ['DRONE_ASCENT', 'SPACE_PINBALL', 'SHOP', 'MENU', 'LAUNCH'],
    DRONE_ASCENT: ['FLYING', 'SPACE_PINBALL', 'SHOP', 'MENU', 'LAUNCH'],
    SPACE_PINBALL: ['FLYING', 'DRONE_ASCENT', 'SHOP', 'MENU', 'LAUNCH']
  };
  const RUNNING = { LAUNCH: 1, FLYING: 1, DRONE_ASCENT: 1, SPACE_PINBALL: 1 };
  const QUALITY = [1, 0.84, 0.7, 0.58];                 // degraus de resolução para aparelhos lentos
  const TRAIL = 46;
  /* Mínimo entre dois valores, sem quina na passagem de um para o outro. */
  const softMin = (a, b, k) => { const h = clamp(0.5 + 0.5 * (b - a) / k, 0, 1); return lerp(b, a, h) - k * h * (1 - h); };

  class Game {
    constructor(canvas) {
      this.canvas = canvas; this.ctx = canvas.getContext('2d', { alpha: false });
      this.calm = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
      this.store = new CCR.Store(); this.iap = new CCR.IAP(this.store); this.sound = new CCR.Sound();
      this.parts = new CCR.Particles(); this.parts.ground = x => this.run.terrain.base(x); this.scene = new CCR.Scenery();
      this.rider = new CCR.sprites.Rider('palhaco', 'skate');
      this.state = 'BOOT'; this.stateT = 0; this.t = 0; this.clock = 0; this.paused = false;
      this.counting = false; this.banked = 0; this.last = null; this.endT = 0; this.wins = null;
      this.frozen = 0; this.slow = 0; this.flash = 0; this.flashCol = '#fff'; this.iris = 0; this.queue = [];
      this.trail = { x: new Float32Array(TRAIL), y: new Float32Array(TRAIL), n: 0, i: 0 };
      this.cam = { x: 0, y: 0, z: 1, ox: 0, oy: 0, gy: 0, k: 0, shake: 0, punch: 0, snap: true };
      this.view = { w: 1, h: 1, x: 0, y: 0, z: 1, z0: 1, left: 0, right: 0, top: 0, bottom: 0, head: 60, tall: true };
      this.view.sx = x => (x - this.view.x) * this.view.z + this.view.w / 2;
      this.view.sy = y => (y - this.view.y) * this.view.z + this.view.h / 2;
      this.view.tilt = 0; this.view.px = 0; this.view.py = 0;
      /* Onde um ponto do mundo cai na tela, já contando o morro (o giro é em volta do palhaço). */
      this.view.at = (x, y) => { const v = this.view, c = Math.cos(v.tilt), s = Math.sin(v.tilt), dx = x - v.px, dy = y - v.py; return [v.sx(v.px + dx * c - dy * s), v.sy(v.py + dx * s + dy * c)]; };
      this.step = 0; this.perf = { list: new Float32Array(48), n: 0, sum: 0, before: 0, from: 0, tried: false };
      this.robot = false; this.dev = null; this.player = null;                  // corrida do robô do modo DEV (não vale estrelas)
      this.seed = this.newSeed();
      this.challenge = null; this.passed = false; this.tally = {};      // desafio aceito, se já passou da marca e o que aconteceu na corrida
      this.juice = CCR.juice(this); this.pose = null; this.replay = null;
      this.run = new CCR.Run((e, a, b, c, d) => { this.tally[e] = (this.tally[e] || 0) + 1; if (this.dev) this.dev.event(e); if (CCR.LOG) CCR.LOG.evento(e, a); if (this.replay) this.replay.event(e, a, b, c, d); if (this.juice && this.juice[e]) this.juice[e](a, b, c, d); });
      this.frame = this.frame.bind(this);
    }

    newSeed() { return root.__seed !== undefined ? root.__seed : (Math.random() * 4294967296) >>> 0; }
    get inRun() { return !!RUNNING[this.state]; }

    boot(kept) {
      this.store.load();
      if (kept && kept.save) this.store.adopt(kept.save);
      this.sound.setMuted(this.store.data.mute);
      this.resize();
      props.prepare(clamp(this.dpr * 0.85, 1, 1.7)); circusArt.prepare(); chaosArt.prepare(); this.scene.prepare();
      this.card = new CCR.Card(this); this.replay = new CCR.Replay(this); this.ui = new CCR.UI(this); this.overlay = new CCR.Overlay(this); this.input = new CCR.Input(this);
      if (CCR.DEV) { this.dev = new CCR.Dev(this); this.player = new CCR.Player(this); }
      if (CCR.LOG) CCR.LOG.jogo(this);
      this.meio = new CCR.Resume(this, kept && kept.meio); this.meio.settle();
      this.idle(); this.go('MENU'); this.card.fromLink();
      root.addEventListener('pagehide', () => { this.bank(); this.meio.take(); });
      doc.addEventListener('visibilitychange', () => {
        if (doc.hidden) { this.bank(); this.meio.take(); if (this.inRun && !this.run.over) this.pause(true); this.sound.sleep(); }
        else { this.lastTs = 0; this.sound.wake(); this.iap.sync().then(n => { if (n) { this.ui.refresh(); this.ui.toast('Pagamento aprovado: compra entregue!'); } }); }
      });
      // outra aba do jogo gravou o progresso: esta acompanha
      root.addEventListener('storage', e => { if (e.key === CCR.Store.KEY && this.store.sync()) this.ui.refresh(); });
      if (!root.__pauseLoop) root.requestAnimationFrame(this.frame);
    }

    /* ================= máquina de estados ================= */
    go(next) {
      if (this.replay && this.replay.on) this.replay.close();
      const from = NEXT[this.state];
      if (!from || from.indexOf(next) < 0) return false;
      const old = this.state;
      this.state = next; this.stateT = 0; this.paused = false;
      if (!RUNNING[next]) { this.sound.hush(); this.frozen = this.slow = 0; }
      this.ui.show(next, old); if (this.dev) this.dev.show(next);
      if (CCR.LOG && !this.robot) CCR.LOG.contexto({ rota: next });
      return true;
    }

    /* Deixa o piloto parado no alto da ladeira, atrás das telas. */
    idle() {
      const d = this.store.data;
      this.rider.set(d.char, d.vehicle); this.rider.reset();
      this.counting = false; this.wins = null; this.last = null; this.clearStage();
      this.run.start({ seed: this.seed, vehicle: d.vehicle, levels: CCR.powers(d.levels), calls: d.calls, dronePro: d.dronePro, gifts: !root.__noGifts, first: this.isFirst, phase: this.phase(), owned: d.owned });
      this.cam.snap = true;
    }
    /* O que está liberado agora: pela partida em que a pessoa está, pelo botão do painel DEV ou, num desafio, pela pista de quem desafiou. */
    phase(tier) {
      if (root.__allOn) return null; const P = CCR.phases, d = this.store.data;
      if (tier !== undefined) return P.make(tier, tier > 2 && d.best.distance >= CCR.PHASES.galaxyAt);
      return P.of({ runs: d.runs, best: d.best.distance, mode: this.mode });
    }
    get mode() { return this.dev ? this.dev.data.mode : ''; }
    get isFirst() { return this.mode ? this.mode === 'inicio' : this.store.data.runs === 0; }
    clearStage() { this.parts.clear(); this.queue.length = 0; this.trail.n = 0; this.frozen = this.slow = this.flash = 0; this.cam.shake = this.cam.punch = 0; this.endT = 0; }

    /* Começa (ou recomeça) uma corrida. É instantâneo: nada é recarregado. */
    play(robot) {
      this.bank();
      if (robot === undefined) robot = this.robot;                     // recomeçar mantém quem estava jogando
      const d = this.store.data, again = this.inRun || !!this.last;      // já houve corrida: o piloto está longe da largada
      if (this.inRun) this.seed = this.newSeed();
      if (!this.go('LAUNCH')) return false;
      this.robot = !!robot && !!this.dev;
      const duel = this.robot ? null : this.challenge; if (duel) this.seed = duel.seed;       // mesma pista de quem desafiou
      this.passed = false; this.tally = {}; this.replay.reset();
      this.last = null; this.wins = null; this.banked = 0; this.counting = !this.robot; this.done = {};
      this.clearStage();
      this.rider.set(d.char, d.vehicle); this.rider.reset();
      this.run.start({ seed: this.seed, vehicle: d.vehicle, levels: CCR.powers(d.levels), calls: d.calls, dronePro: d.dronePro, gifts: !root.__noGifts, first: duel ? duel.first : this.isFirst && !this.robot, phase: this.phase(duel ? duel.tier : undefined), owned: this.robot ? undefined : d.owned });
      if (!this.robot) this.meio.clear();
      if (this.dev) this.dev.started(this.robot);
      if (CCR.LOG) CCR.LOG.reg('corrida', 'inicio', again ? 'Corrida recomeçada' : 'Corrida começou', 'info', { veiculo: d.vehicle, pista: this.seed, primeira: this.run.first });
      if (again) { this.cam.snap = true; this.iris = this.calm ? 0 : 1; }      // a cena reabre num círculo, já valendo
      return true;
    }
    /* Continua a corrida que a página perdeu ao recarregar: mesma pista, no ar, no ponto em que parou. */
    resume() {
      const m = this.meio.data, d = this.store.data; if (!m || this.inRun || !this.go('LAUNCH')) return false;
      this.robot = false; this.seed = m.seed; if (this.challenge && this.challenge.seed !== m.seed) this.challenge = null;
      this.passed = !!this.challenge && m.run.maxX / CCR.CFG.PX_M > this.challenge.dist; this.replay.reset(); this.last = null; this.wins = null; this.done = m.done || {}; this.clearStage();
      this.rider.set(d.char, m.veh); this.rider.reset();
      this.run.start({ seed: m.seed, vehicle: m.veh, levels: m.levels, calls: m.run.calls, dronePro: m.pro, gifts: m.gifts, first: m.first, phase: m.phase || this.phase(), owned: m.owned });
      if (this.dev) { this.dev.started(false); this.dev.log.resume(m.log); }
      this.run.restore(m.run); this.tally = m.tally || {}; this.banked = this.run.stars; this.counting = true;
      if (CCR.LOG) CCR.LOG.reg('corrida', 'inicio', `Corrida continuada aos ${this.meio.meters} m`, 'info', { veiculo: m.veh, pista: this.seed });
      this.cam.snap = true; this.iris = this.calm ? 0 : 1; return true;
    }
    /* Guarda no cofre as estrelas já coletadas, sem contar duas vezes. */
    bank() {
      if (!this.counting) return;
      const extra = this.run.stars - this.banked;
      this.store.data.calls = this.run.calls;
      if (extra > 0) { this.store.earn(extra); this.banked = this.run.stars; }
      this.store.loot(this.run.loot); this.run.loot = { gems: 0, cards: {} };
      this.store.save();
    }
    finish() {
      this.replay.end(); this.missions();
      const s = this.run.summary(); this.bank();
      const rec = this.wins || this.records(s), won = CCR.gifts.runCards(s.distance, this.seed);
      this.store.loot(won); this.store.finishRun(s);
      // presente de recorde: só quando há uma marca anterior para bater
      const gift = !root.__noGifts && !rec.first && rec.distance && s.distance > 0 ? CCR.GIFTS.record : 0;
      if (gift) { this.store.earn(gift); this.store.save(); }
      this.meio.clear(); this.counting = false; this.last = { cause: this.run.cause, s, rec, gift, cards: won.n, vehicle: this.run.veh.id, seal: CCR.challenge.seal(this.tally, s.distance), code: CCR.challenge.encode({ seed: this.seed, dist: s.distance, first: this.run.first, tier: this.run.feat ? this.run.feat.tier : 3 }) }; this.seed = this.newSeed();
      if (this.challenge) { const goal = this.challenge.dist, ok = s.distance > goal; this.last.duel = { goal, won: ok }; if (ok) this.challenge = null; }
      this.go('SHOP');
      if (CCR.LOG) CCR.LOG.reg('corrida', 'fim', `Corrida acabou: ${s.distance} m, ${s.stars} estrelas em ${Math.round(this.run.t)} s`, 'ok', { m: s.distance, alt: s.altitude, t: Math.round(this.run.t) });
      const news = root.__allOn || this.mode ? '' : CCR.phases.news(this.store.data.runs + 1); if (news) this.ui.toast(`Próxima partida libera: ${news}!`, 4.5);
      else if (gift) this.ui.toast(`Presente de recorde: +${gift} estrelas!`);
      if (this.last.duel) this.ui.toast(this.last.duel.won ? 'Desafio vencido! Mande o seu de volta' : `Faltaram ${CCR.Card.fmt(this.last.duel.goal - s.distance + 1)} m para vencer o desafio`);
    }
    records(s) { if (this.robot) return {}; const b = this.store.data.best, r = { first: this.store.data.runs === 0 }; for (const k of ['distance', 'altitude', 'combo', 'stars']) r[k] = s[k] > b[k]; return r; }
    /* Missões cumpridas pagam na hora, no meio do voo. */
    missions() {
      if (root.__noGifts || !this.counting) return;
      for (const m of CCR.gifts.check(this.store, this.run.summary(), this.done)) this.juice.mission(m);
    }
    quit() { if (CCR.LOG && this.inRun && !this.robot) CCR.LOG.reg('corrida', 'fim', 'Saiu no meio da corrida', 'info', { m: this.run.distance, t: Math.round(this.run.t) }); if (this.dev && !this.robot) this.dev.log.end('saiu', Date.now()); this.bank(); this.meio.clear(); this.counting = false; this.robot = false; this.last = null; this.seed = this.newSeed(); if (this.go('MENU')) this.idle(); }

    pause(on) {
      if (!this.inRun || this.paused === on) return;
      this.paused = on; this.lastTs = 0; if (on) this.sound.hush(); this.ui.pause(on);
      if (on && this.dev && !this.robot) this.dev.log.pause();
    }
    toggleMute() { const d = this.store.data; d.mute = !d.mute; this.store.save(); this.sound.setMuted(d.mute); if (!d.mute) { this.sound.unlock(); this.sound.tap(); } this.ui.refresh(); }

    /* Toque no palhaço nas telas: ele responde com a buzina. */
    poke(x, y) {
      const v = this.view, b = this.run.body, dx = (x - v.sx(b.x)) / v.z, dy = (y - v.sy(b.y - 25)) / v.z;
      if (Math.abs(dx) > 70 || Math.abs(dy) > 90) return;
      this.rider.honk(0.8, -0.6); this.rider.impact(300, true); this.sound.honk(1, Math.random() - 0.5, true);
      this.parts.confetti(b.x + 30, b.y - 40, 14, -0.8, 0.6, 420);
    }

    /* ---------- efeitos de tempo e de tela ---------- */
    freeze(ms) { this.frozen = Math.max(this.frozen, ms / 1000); }
    slowmo(s) { this.slow = Math.max(this.slow, s); }
    shake(v) { this.cam.shake = Math.min(1, Math.max(this.cam.shake, v * (this.calm ? 0.2 : 1))); }
    punch(v) { if (!this.calm) this.cam.punch = clamp(this.cam.punch + v, -0.2, 0.32); }
    blink(col, a) { this.flash = this.calm ? a * 0.4 : a; this.flashCol = col; }
    later(s, fn) { this.queue.push({ t: s, fn }); }
    buzz(ms) { try { if (root.navigator.vibrate && !this.store.data.mute) root.navigator.vibrate(ms); } catch (e) { /* sem vibração */ } }

    /* ================= laço ================= */
    frame(ts) {
      if (!root.__pauseLoop) root.requestAnimationFrame(this.frame);
      const real = this.lastTs ? clamp((ts - this.lastTs) / 1000, 0, 0.25) : 1 / 60;
      this.lastTs = ts;
      if (doc.hidden) return;
      if (this.dev && this.dev.work(26)) return;            // comparando posicionamentos: a cena espera
      if (this.dev && this.inRun && !this.paused && !this.robot) this.dev.log.frame(real);
      if (CCR.LOG) CCR.LOG.quadro(this, real);
      const fast = this.robot ? this.dev.speed : 1;
      for (let i = 0; i < fast; i++) this.tick(Math.min(real, 1 / 20));
      this.draw();
      if (fast === 1) this.watch(real);
    }

    tick(dt) {
      if (this.canvas.clientWidth !== this.view.w || this.canvas.clientHeight !== this.view.h) this.resize();
      if (this.replay && this.replay.on) { this.replay.tick(dt); return; }
      if (this.paused || !(dt > 0)) return;
      let k = 1;                                          // hit-stop e câmera lenta mexem no relógio do mundo
      if (this.frozen > 0) { this.frozen -= dt; k = 0; } else if (this.slow > 0) { this.slow -= dt; k = 0.25; }
      const r = this.run, b = r.body;
      // mira no ar: câmera lenta enquanto o dedo arrasta (entra suave e sai na hora)
      this.input.update(dt);
      const aim = this.inRun && !this.robot && !r.over && !r.held && b.touchT > 0.07 && !CCR.weather.captured(r) && (r.charges > 0 || !!r.galaxy) ? this.input.aimTime() : -1;
      this.aiming = aim >= 0 && aim < CCR.CFG.SLOW_MAX;
      this.slowAim = this.aiming ? damp(this.slowAim || 1, CCR.CFG.SLOW, 20, dt) : 1;
      k *= this.slowAim;
      if (this.inRun) r.gas = !this.robot && this.input.pressing();
      const sim = dt * k;
      this.t += sim; this.stateT += dt; this.clock += dt;
      if (this.inRun && sim > 0) {
        if (this.dev) this.dev.before(sim);
        r.step(sim); if (this.dev) this.dev.after(sim);
        this.trace(); this.missions(); this.meio.tick(dt);
        if (this.challenge && this.counting && !this.passed && r.distance > this.challenge.dist) { this.passed = true; this.juice.rival(); }
        if (r.over) { this.endT += sim; if (this.robot) { if (this.endT > 0.7) this.play(true); } else if (this.endT > 1.15) this.finish(); }
      }
      for (let i = this.queue.length - 1; i >= 0; i--) { const q = this.queue[i]; q.t -= sim; if (q.t <= 0) { this.queue.splice(i, 1); q.fn(); } }

      const lift = r.drone.mode === 'lift', waiting = !this.inRun || (r.phase === 'LAUNCH' && !r.started);
      const dive = this.inRun && r.phase === 'FLYING' ? ease(760, 1350, b.vy) * ease(1500, 3200, -b.y) : 0;
      const hot = Math.max(dive, this.inRun && !r.over ? clamp(r.fireT, 0, 1) * 0.85 : 0);      // mergulho na atmosfera ou aro de fogo
      this.hot = hot;
      this.rider.update(sim, this.pose = {
        ball: r.ballT > 0 && !r.held && this.inRun, squat: r.veh.pogo ? r.pogoT / CCR.POGO.squat : 0, vx: b.vx, vy: b.vy, a: b.a, w: b.w, ground: r.grounded, hot, win: !!(this.wins && this.wins.distance), hold: r.holding && r.holdT > 0.12 ? r.meter : 0,
        mode: lift || (r.held && r.held.k === 'trapeze') ? 'hang' : this.last || r.over ? 'end' : waiting ? 'idle' : b.touchT < 0.1 ? 'ride' : 'air'
      });
      if (sim > 0) this.juice.flow(sim, hot);
      this.parts.update(sim);
      this.flash = Math.max(0, this.flash - dt * 2.6); this.iris = Math.max(0, this.iris - dt * 3);
      this.camera(dt, sim);
      if (this.inRun && !this.robot) this.replay.record(dt);
      this.hum(dt);
      this.ui.tick(dt);
    }

    /* Sons contínuos conforme o que está acontecendo. */
    hum(dt) {
      const r = this.run, b = r.body, d = r.drone, on = this.inRun;
      const far = Math.hypot(d.x - b.x, d.y - b.y), near = d.mode === 'off' || d.mode === 'boom' ? 0 : clamp(1.15 - far / 2100, 0, 1);
      this.sound.tune(dt, {
        veh: r.veh.id, speed: on ? b.speed * (r.gassing ? 1.4 : 1) : 0, ground: on && b.touchT < 0.05 && !r.over, air: CCR.physics.airAt(-b.y), fire: this.hot * 0.6,
        drone: on ? near * (d.mode === 'lift' ? 1 : 0.6) : 0, droneV: d.power * (d.mode === 'lift' ? clamp(0.35 - d.vy / 5200, 0, 1) : 0.45), pan: (d.x - b.x) / 1400, hold: r.holding && r.holdT > 0.12, meter: r.meter
      });
    }

    /* Rastro: guarda por onde o piloto passou. */
    trace() {
      const tr = this.trail, b = this.run.body, j = (tr.i + TRAIL - 1) % TRAIL;
      if (tr.n && Math.hypot(b.x - tr.x[j], b.y - tr.y[j]) < 11) return;
      tr.x[tr.i] = b.x; tr.y[tr.i] = b.y; tr.i = (tr.i + 1) % TRAIL; tr.n = Math.min(TRAIL, tr.n + 1);
    }

    /* ================= câmera =================
       Nas telas, enquadra o piloto no espaço livre (o "palco"). Na corrida, afasta com
       velocidade e altitude, olha para onde ele vai e nunca deixa o chão tomar a tela. */
    camera(dt, sim) {
      const v = this.view, m = this.cam, r = this.run, b = r.body, T = r.terrain, d = r.drone, z0 = v.z0;
      let z, ox, oy, rate = 2.6;
      if (!this.inRun) {
        const s = this.ui.stage(), feet = r.over || this.last ? 14 : 8;
        z = clamp(Math.min(s.h * 0.70 / 118, s.w * 0.62 / 96), 0.45, 2.7);
        ox = -(s.x + s.w / 2 - v.w / 2) / z; oy = -22 - feet / z - (s.y + s.h * 0.54 - v.h / 2) / z; rate = 7;
        m.k = damp(m.k, 0, 9, dt);
      } else {
        const sp = b.speed, alt = -b.y - 30, gap = Math.max(0, m.gy - b.y); let f, ax;
        switch (this.state) {
          case 'LAUNCH': f = 1 - 0.40 * ease(60, 1250, sp); break;
          case 'DRONE_ASCENT': { const near = v.tall ? 1.5 : 1.02; f = d.t < 0.62 ? near : lerp(near, 0.60, ease(0.62, 1.9, d.t)); rate = d.t < 0.62 ? 7 : 3; break; }
          case 'SPACE_PINBALL': f = v.tall ? 0.53 : 0.47; break;
          default: {
            // salto médio: o zoom é o maior que ainda deixa o contorno das colinas embaixo; acima
            // disso para de afastar, e só volta a abrir, devagar, na subida para o espaço
            const need = (v.tall ? 0.57 : 0.66) * v.h / (gap + 60) / z0, lo = v.tall ? 0.46 : 0.31;
            f = clamp(Math.min(1 - (v.tall ? 0.30 : 0.36) * ease(350, 1700, sp), need), lo, 1);
            f = lerp(f, Math.min(f, lo - (v.tall ? 0.05 : 0.02)), ease(2600, 9500, alt));
          }
        }
        z = z0 * f * (this.slow > 0 ? 1.12 : 1);
        ax = this.state === 'DRONE_ASCENT' ? 0.5 : this.state === 'SPACE_PINBALL' ? clamp(0.5 - b.vx / 1600 * 0.10, 0.4, 0.6) : clamp(0.5 - b.vx / 1200 * 0.24, 0.27, 0.62);
        const cop = r.police && r.police.s === 'chase' && this.state !== 'LAUNCH' ? b.x - r.police.x : 0;
        const storm = r.tw && r.tw.s === 'chase' ? b.x - r.tw.x : 0, chaser = Math.max(cop, Math.min(storm, 330));
        if (chaser > 0) { z *= 0.94; ax = Math.max(ax, Math.min(0.54, (chaser + 95) * z / v.w)); }      // abre espaço atrás dele: quem persegue aparece na tela
        ox = (0.5 - ax) * v.w / z;
        oy = this.state === 'DRONE_ASCENT' ? (d.t < 0.62 ? (v.tall ? -70 : -92) : -(0.12 * v.h) / z) : clamp(b.vy * 0.20, -0.16 * v.h / z, 0.24 * v.h / z);
        if (this.state === 'FLYING') oy = lerp(oy, clamp(Math.max(oy, gap - 0.36 * v.h / m.z), oy, (v.tall ? 0.23 : 0.32) * v.h / z), 1 - ease(1500, 2600, gap));      // desce o quadro até o chão aparecer
        if (this.state === 'LAUNCH' && !r.started) ox = 0.20 * v.w / z;
        m.k = damp(m.k, 1, 6, dt);
      }
      const W = v.w / z, ahead = T.base(b.x + W * 0.34), deep = r.held && r.held.k === 'gully' ? (v.tall ? 210 : 330) : 0, gref = deep + (this.state === 'LAUNCH' ? lerp(T.base(b.x), ahead, 0.55) : lerp(T.base(b.x), ahead, 0.4));
      if (m.snap) { m.z = z; m.ox = ox; m.oy = oy; m.gy = gref; m.k = this.inRun ? 1 : 0; m.snap = false; }
      m.z = damp(m.z, z, rate, dt); m.ox = damp(m.ox, ox, rate + 0.8, dt); m.oy = damp(m.oy, oy, rate + 0.8, dt); m.gy = damp(m.gy, gref, 9, Math.max(sim, dt * 0.2));
      m.punch = damp(m.punch, 0, 5.5, dt); m.shake = Math.max(0, m.shake - dt * 1.7);
      if (this.state === 'DRONE_ASCENT') m.shake = Math.max(m.shake, this.calm ? 0.06 : 0.34);

      m.level = damp(m.level || 0, this.inRun ? CCR.weather.level(r) : 0, 3, dt);      // no fenômeno a tela se endireita
      v.z = m.z * (1 + m.punch);
      const free = b.y + m.oy, lim = m.gy - ((v.tall ? (this.state === 'LAUNCH' ? 0.64 : 0.66) : 0.78) - 0.5) * v.h / v.z;
      m.x = b.x + m.ox; m.y = lerp(free, softMin(free, lim, 60 / v.z), m.k);
      if (this.state === 'FLYING') m.y = Math.min(m.y, b.y + 0.4 * v.h / v.z);      // subindo alto, ele nunca passa do topo
      const q = m.shake * m.shake * 26 / v.z, n = this.stateT * 47 + this.t * 31;
      v.x = m.x + q * (Math.sin(n) + Math.sin(n * 1.73 + 1)) * 0.5; v.y = m.y + q * (Math.cos(n * 1.19) + Math.sin(n * 2.31 + 2)) * 0.5;
      this.bounds();
    }
    /* O retângulo do mundo que a tela mostra. No morro a tela é girada: pega os quatro cantos de volta. */
    bounds() {
      const v = this.view, b = this.run.body, hw = v.w / 2 / v.z, hh = v.h / 2 / v.z; v.px = b.x; v.py = b.y; v.tilt = CCR.tilt(b.x, b.y) * (1 - (this.cam.level || 0));
      const c = Math.cos(v.tilt), s = Math.sin(v.tilt); v.left = v.top = Infinity; v.right = v.bottom = -Infinity;
      for (const ex of [-hw, hw]) for (const ey of [-hh, hh]) { const dx = v.x + ex - v.px, dy = v.y + ey - v.py, x = v.px + dx * c + dy * s, y = v.py - dx * s + dy * c; v.left = Math.min(v.left, x); v.right = Math.max(v.right, x); v.top = Math.min(v.top, y); v.bottom = Math.max(v.bottom, y); }
    }

    /* ================= tela ================= */
    resize() {
      const v = this.view, w = Math.max(1, this.canvas.clientWidth || root.innerWidth), h = Math.max(1, this.canvas.clientHeight || root.innerHeight);
      this.dpr = Math.min(2, root.devicePixelRatio || 1) * QUALITY[this.step];
      v.w = w; v.h = h; v.tall = h > w; v.z0 = clamp(Math.min(Math.sqrt(w * h) / 640, w / 520), 0.42, 1.5);
      this.canvas.width = Math.round(w * this.dpr); this.canvas.height = Math.round(h * this.dpr);
      this.cam.snap = true;
      if (this.ui) { this.ui.measure(); this.camera(1e-6, 1e-6); if (root.__pauseLoop) return; this.draw(); }
    }
    /* Aparelho lento: baixa a resolução em degraus. Se não adiantar (limite de 30 quadros
       do modo de economia, por exemplo), volta e não tenta de novo. */
    watch(real) {
      const p = this.perf, last = QUALITY.length - 1; if (this.paused) return;
      p.list[p.n++] = real; p.sum += real; if (p.n < 48 && (p.sum < 1.1 || p.n < 8)) return;
      const a = p.list.slice(0, p.n).sort(), k = Math.ceil(p.n * 0.9); p.n = 0; p.sum = 0;
      let avg = 0; for (let i = 0; i < k; i++) avg += a[i] / k;                 // média sem os 10% piores: um engasgo isolado não conta
      if (p.before) { const gained = avg < p.before * 0.94; p.before = 0; if (!gained) { this.setStep(p.from); p.tried = true; } return; }
      if (avg > 1 / 50 && !p.tried && this.step < last) { p.before = avg; p.from = this.step; this.setStep(Math.min(last, this.step + (avg > 1 / 25 ? 2 : 1))); }
    }
    setStep(s) { this.step = clamp(s, 0, QUALITY.length - 1); this.parts.density = [1, 0.8, 0.65, 0.5][this.step]; const snap = this.cam.snap; this.resize(); this.cam.snap = snap; }

    /* ================= desenho ================= */
    draw() {
      const c = this.ctx, v = this.view, r = this.run, b = r.body, T = r.terrain, t = this.t, items = r.world.items, d = r.drone, H = r.held;
      const D = this.dpr;
      c.setTransform(D, 0, 0, D, 0, 0); c.globalAlpha = 1;
      this.scene.sky(c, v, t); if (r.galaxy) circusArt.galaxy(c, v, t); this.scene.far(c, v, T, t); this.scene.clouds(c, v, t, false);

      const z = D * v.z; c.setTransform(z, 0, 0, z, D * v.w / 2 - v.x * z, D * v.h / 2 - v.y * z);
      if (v.tilt) { c.translate(v.px, v.py); c.rotate(v.tilt); c.translate(-v.px, -v.py); }      // o morro: o mundo gira, o céu e o horizonte não
      this.scene.near(c, v, T, t);
      for (const k of r.world.consts) circusArt.constel(c, k, v);
      for (const p of r.world.planets) if (p.x + p.r * 1.8 > v.left && p.x - p.r * 1.8 < v.right && p.y + p.r * 1.8 > v.top && p.y - p.r * 1.8 < v.bottom) props.planet(c, p, t);
      this.scene.ground(c, v, T, t); CCR.perilsArt.gullies(c, T, v, t); this.scene.marks(c, v, T, this.store.data.best.distance, t, this.challenge && !this.robot ? this.challenge.dist : 0);
      for (let pass = 0; pass < 2; pass++) for (const it of items) {          // primeiro as peças do chão, depois o que flutua
        if (!it.on && !it.free) continue;
        const floats = it.k === 'card' || it.k === 'keg' || it.k === 'ticket' || it.k === 'star' || it.k === 'horn' || it.k === 'spray' || it.k === 'gift' || it.k === 'ring' || it.free; if (floats !== (pass === 1)) continue;
        if (H && H.it === it && (H.k === 'cannon' || H.k === 'trapeze')) continue;   // em uso, vão junto do piloto
        const m = circusArt.MARGIN[it.k] || chaosArt.MARGIN[it.k] || (it.k === 'ramp' ? 460 : it.k === 'hydrant' ? 560 : 110); if (it.x < v.left - m || it.x > v.right + m || it.y < v.top - m || it.y > v.bottom + m) continue;
        if (circusArt.MARGIN[it.k]) circusArt.draw(c, it, t, null); else if (chaosArt.MARGIN[it.k]) chaosArt.draw(c, it, t, H && H.it === it ? 'back' : null); else props.item(c, it, t);
      }
      if (this.dev) this.dev.draw(c, v);
      CCR.windArt.draw(c, r, v, t);                                   // o vento, atrás do piloto
      CCR.perilsArt.twister(c, r, v, t, false);
      CCR.heistArt.draw(c, r, v, t); CCR.policeArt.draw(c, r, v, t);
      CCR.weatherArt.draw(c, r, v, t, false);
      this.shadow(c, T, b); this.ribbon(c);
      this.parts.draw(c, false);
      const swing = !!H && H.k === 'trapeze', holding = d.mode === 'lift' || swing;
      if (swing) circusArt.draw(c, H.it, t, H);
      if (d.mode === 'cross' || d.mode === 'call' || d.mode === 'lift') props.drone(c, d, t, d.mode === 'lift');
      if (!(H && H.k === 'booth' && H.t < CCR.CHAOS.booth.swap)) this.pilot(c, b, holding);     // dentro da cabine, o palhaço some até a troca
      if (H && H.k === 'cannon' && !this.robot) circusArt.aim(c, H.it, H, CCR.circus.goldZone(this.run), t);
      if (H && (H.k === 'cannon' || H.k === 'ferris' || H.k === 'globe')) circusArt.draw(c, H.it, t, H);   // cano, cabine e grade tampam o corpo
      if (H && (H.k === 'swirl' || H.k === 'booth')) chaosArt.draw(c, H.it, t, 'front');
      CCR.perilsArt.twister(c, r, v, t, true);                       // as voltas da frente passam por cima dele
      CCR.weatherArt.draw(c, r, v, t, true);
      this.parts.draw(c, true);

      c.setTransform(D, 0, 0, D, 0, 0);
      this.scene.clouds(c, v, t, true); this.parts.zoom = v.z;
      if (this.replay && this.replay.on) this.overlay.replay(c, v); else this.overlay.draw(c, v, t);
    }
    /* O piloto cresce um pouco quando a câmera se afasta, apoiado nas rodinhas. */
    pilot(c, b, holding) {
      const f = this.view.z / this.view.z0, space = this.state === 'SPACE_PINBALL', tight = this.run.held && this.run.held.k === 'cannon', k = this.run.held && this.run.held.k === 'hole' ? 1.2 - this.run.held.t : tight ? 0.86 : this.inRun ? clamp(1.5 - (f - 0.46) * 1.28, 1, space ? 1.26 : 1.5) : 1, py = holding ? -92 : space ? 0 : 30;
      const turn = this.inRun ? CCR.weather.spin(this.run) : 0, ang = b.a + turn;
      c.save(); c.translate(b.x, b.y); c.rotate(ang); c.translate(0, py); c.scale(k, k); c.translate(0, -py);
      if (this.hot > 0.05) { const a = Math.atan2(b.vy, b.vx) - b.a, q = this.hot * (0.9 + 0.1 * Math.sin(this.t * 50)); c.save(); c.rotate(a); c.globalAlpha = 0.6 * q; c.fillStyle = '#ff7a1f'; c.beginPath(); c.moveTo(66, 0); c.bezierCurveTo(60, -62, -30, -66, -150 * q, 0); c.bezierCurveTo(-30, 66, 60, 62, 66, 0); c.fill(); c.globalAlpha = 0.65 * q; c.fillStyle = '#ffd94a'; c.beginPath(); c.moveTo(58, 0); c.bezierCurveTo(52, -48, -14, -50, -80 * q, 0); c.bezierCurveTo(-14, 50, 52, 48, 58, 0); c.fill(); c.restore(); }
      c.save(); c.rotate(-ang); c.translate(-b.x, -b.y); if (this.inRun) CCR.themeArt.draw(c, this.run, b); c.restore();
      this.rider.bodyA = b.a; this.rider.draw(c); c.restore();
    }
    shadow(c, T, b) {
      const g = T.height(b.x), up = g - b.y - 30; if (up > 620 || this.state === 'SPACE_PINBALL') return;
      const q = clamp(1 - up / 620, 0, 1); c.save(); c.translate(b.x, g + 3); c.rotate(T.angle(b.x)); c.globalAlpha = 0.26 * q; c.fillStyle = CCR.sprites.INK; c.beginPath(); c.ellipse(0, 0, 22 + 18 * q, 4, 0, 0, TAU); c.fill(); c.restore();
    }
    /* Rastro contínuo: três listras de circo que afinam e somem. */
    ribbon(c) {
      const tr = this.trail, b = this.run.body; if (tr.n < 4 || !this.inRun || (this.run.charges <= 0 && !this.run.galaxy)) return;      // sem buzina, o rastro some
      const a = ease(200, 620, b.speed); if (a <= 0.02) return;
      const w = 6.5 * clamp(this.view.z0 / this.view.z, 1, 1.7), at = k => (tr.i - 1 - k + TRAIL * 2) % TRAIL, P = 5;
      c.lineCap = 'butt'; c.lineJoin = 'round';
      for (let s = -1; s <= 1; s++) {
        c.strokeStyle = s < 0 ? '#ff2338' : s ? '#17c3b2' : '#ffc629';
        for (let p = 0; p < P; p++) {
          const from = Math.floor((tr.n - 1) * p / P), to = Math.floor((tr.n - 1) * (p + 1) / P); if (to <= from) continue;
          c.beginPath();
          for (let k = from; k <= to; k++) {
            const i = at(k), j = at(Math.min(tr.n - 1, k + 1)), h = at(Math.max(0, k - 1)), dx = tr.x[h] - tr.x[j], dy = tr.y[h] - tr.y[j], l = Math.hypot(dx, dy) || 1, o = s * w * (1 - k / tr.n * 0.55);
            c.lineTo(tr.x[i] - dy / l * o, tr.y[i] + dx / l * o);
          }
          c.globalAlpha = a * (1 - (p + 0.5) / P) * 0.78; c.lineWidth = w * (1.06 - (p + 0.5) / P * 0.55); c.stroke();
        }
      }
      c.globalAlpha = 1;
    }
  }
  Game.NEXT = NEXT; Game.RUNNING = RUNNING;
  CCR.Game = Game;

  /* ================= partida ================= */
  if (doc && doc.getElementById && doc.getElementById('tela')) {
    const game = new Game(doc.getElementById('tela'));
    root.__ccr = game;
    let on = false;
    const start = kept => { if (on) return; on = true; game.boot(kept); doc.documentElement.classList.add('pronto'); game.iap.init().then(() => game.ui.refresh()); };
    // espera as fontes embutidas, mas nunca por muito tempo
    const fonts = doc.fonts && doc.fonts.load ? Promise.all([doc.fonts.load('30px Chango', 'Clown'), doc.fonts.load('800 20px Grandstander', 'Ação')]) : Promise.resolve();
    const wait = new Promise(ok => root.setTimeout(ok, 1500));
    const hot = root.claude && root.claude.hot;
    if (hot && hot.snapshot) hot.snapshot(() => { game.bank(); if (game.meio) game.meio.take(); return { save: game.store.data, meio: game.meio && game.meio.data }; });
    const open = data => Promise.race([fonts, wait]).then(() => start(data), () => start(data));
    // se quem hospeda a página não responder, o jogo começa assim mesmo
    if (hot && hot.ready) { hot.ready(open); root.setTimeout(() => open((hot.data) || {}), 4000); } else open((hot && hot.data) || {});
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
