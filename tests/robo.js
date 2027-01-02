/* robo.js — joga corridas sem tela, para calibrar o equilíbrio e procurar travamentos.
   Uso: node tests/robo.js [corridas por configuração]
   Também é usado pelos testes automáticos (tests/regras.test.js). */
'use strict';
for (const f of ['version', 'config', 'physics', 'constellations', 'space', 'galaxy', 'phases', 'circus', 'chaos', 'world', 'wind', 'heist', 'gully', 'twister', 'police', 'weather', 'run', 'run-drone', 'run-itens', 'resume', 'challenge', 'autoplay', 'telemetry', 'playlog']) require('../www/js/' + f + '.js');
const CCR = globalThis.CCR;
const { rng, clamp } = CCR.math;

/* Robô que joga como uma pessoa, com habilidade de 0 a 1: toca na ladeira, pula parte dos
   obstáculos, risca quando está perdendo o embalo e mira no drone. Quanto menos hábil,
   mais buzina desperdiça e menos obstáculos evita. */
class Bot {
  constructor(run, skill, seed) { this.run = run; this.skill = skill; this.r = rng(seed ^ 0x5EED); this.tapT = 0.3; this.wait = 0; this.jumped = null; }
  step(dt) {
    const run = this.run, b = run.body, sk = this.skill;
    this.tapT -= dt; this.wait -= dt;
    if (run.phase === 'LAUNCH') {
      if (this.tapT <= 0) { this.tapT = 1 / (3 + 4 * sk) * (0.8 + 0.4 * this.r()); run.tap(); }
      for (const it of run.world.items) {
        if (!it.on || !/cone|barricade|mud/.test(it.k)) continue;
        const dx = it.x - b.x;
        if (dx > 60 && dx < 60 + b.vx * 0.2 && this.jumped !== it) { this.jumped = it; if (this.r() < sk * 0.8) run.hop(); }
      }
      return;
    }
    if (run.phase === 'DRONE_ASCENT') { run.steer(Math.sin(run.t * 2) * sk * 0.6); return; }
    if (this.wait > 0 || run.charges <= 0 || sk <= 0) return;
    const d = run.drone;
    if (d.mode === 'cross' && !d.sure) {
      const dx = d.x - b.x, dy = d.y + 158 - b.y;
      if (Math.hypot(dx, dy) < 1300 && this.r() < sk) { run.boost(dx, dy); this.wait = 0.6; return; }
      this.wait = 0.4; return;
    }
    if (run.phase === 'SPACE_PINBALL') { if (b.vy > 420 && this.r() < 0.02 * sk) { run.boost(0.6, -0.8); this.wait = 1; } return; }
    const gap = run.terrain.height(b.x) - b.y, slow = b.speed < 440 && (b.touchT < 0.1 || (b.vy > 0 && gap < 160));
    if (slow && (run.charges > 1 || sk < 0.5 || b.speed < 200)) { run.boost(1, -0.45 - 0.6 * this.r()); this.wait = 0.4; }        // guarda a última para o drone
    else if (this.r() < (1 - sk) * 0.03) { run.boost(this.r() * 1.6 - 0.4, -this.r()); this.wait = 0.5; }                          // risco à toa
  }
}

function play(opts, skill, dt = 1 / 60, onStep) {
  const ev = {};
  const run = new CCR.Run((e, a, b, c) => { ev[e] = (ev[e] || 0) + 1; if (opts.onEvent) opts.onEvent(e, a, b, c); });
  run.start(opts);
  const bot = new Bot(run, skill, opts.seed);
  let guard = 0;
  while (!run.over && guard++ < 60 * 400) { bot.step(dt); run.step(dt); if (onStep) onStep(run); }
  return { run, ev, sum: run.summary(), ended: run.over };
}

module.exports = { CCR, Bot, play };

/* ---------- relatório de equilíbrio (cada configuração num processo, em paralelo) ---------- */
const L = n => ({ wheels: n, horns: n, bounce: n, aero: n, drone: n });
const only = u => Object.assign(L(0), { [u]: 5 });
const CASES = [
  ['primeira corrida, novato', { first: true }, 0.4], ['primeira corrida, sem riscar', { first: true }, 0],
  ...[0.2, 0.6, 1].map(k => [`skate n0 habilidade ${k}`, { levels: L(0) }, k]),
  ...['patins', 'monociclo', 'bmx', 'snowboard'].map(v => [`${v} n0`, { vehicle: v, levels: L(0) }, 0.6]),
  ...[1, 2, 3, 4, 5].map(n => [`skate n${n}`, { levels: L(n) }, 0.6]),
  ...['patins', 'monociclo', 'bmx', 'snowboard'].map(v => [`${v} n5`, { vehicle: v, levels: L(5) }, 0.6]),
  ...['wheels', 'horns', 'bounce', 'aero', 'drone'].map(u => [`skate só ${u} 5`, { levels: only(u) }, 0.6])
];
function report(i, N) {
  const [name, opts, skill] = CASES[i], m = { D: [], A: [], S: [], T: [], C: [], V: [] };
  let lifts = 0, bad = 0, sank = 0;
  for (let s = 1; s <= N; s++) {
    const r = play(Object.assign({}, opts, { seed: s * 7919 }), skill);
    if (!r.ended) bad++;
    sank += r.run.sank; lifts += r.run.lifts > 0;
    m.D.push(r.sum.distance); m.A.push(r.sum.altitude); m.S.push(r.sum.stars); m.T.push(r.sum.time); m.C.push(r.sum.combo); m.V.push(r.run.launchV);
  }
  const stat = a => { a.sort((x, y) => x - y); return [0.1, 0.5, 0.9].map(p => Math.round(a[Math.floor((a.length - 1) * p)])).join('/'); };
  return `${name.padEnd(30)} dist ${stat(m.D).padEnd(17)} alt ${stat(m.A).padEnd(15)} estrelas ${stat(m.S).padEnd(13)} tempo ${stat(m.T).padEnd(10)} combo ${stat(m.C).padEnd(8)} saída ${stat(m.V).padEnd(15)} drone ${Math.round(lifts / N * 100)}%${bad ? '  SEM FIM: ' + bad : ''}${sank ? '  AFUNDOU: ' + sank : ''}`;
}
if (require.main === module) {
  if (process.argv[2] === '--caso') console.log(report(+process.argv[3], +process.argv[4]));
  else {
    const N = +process.argv[2] || 200, { execFile } = require('child_process'), out = [];
    const cpus = Math.max(1, require('os').cpus().length);
    let next = 0, live = 0;
    const pump = () => {
      while (live < cpus && next < CASES.length) {
        const i = next++; live++;
        execFile(process.execPath, [__filename, '--caso', i, N], (e, so, se) => { out[i] = e ? CASES[i][0] + ' ERRO ' + se : so.trim(); live--; if (next < CASES.length || live) pump(); else console.log('10% / mediana / 90%\n' + out.join('\n')); });
      }
    };
    pump();
  }
}
