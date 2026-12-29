'use strict';
/* robustez.test.js — centenas de corridas com entradas ao acaso, quadros irregulares e
   todos os veículos. Dividido em 4 processos. */
const assert = require('assert'), { fork } = require('child_process');

function chaos(from, to) {
  const { CCR } = require('./robo'), { rng } = CCR.math, V = CCR.VEHICLES.map(v => v.id), out = { n: 0, bad: [], long: 0, lifts: 0, hits: 0, far: 0 };
  for (let s = from; s < to; s++) {
    const r = rng(s * 9176), run = new CCR.Run(), lv = {}; for (const u of CCR.UPGRADES) lv[u.id] = r.int(0, 5);
    run.start({ seed: s * 7919, vehicle: V[s % V.length], levels: lv, calls: r.int(0, 3), first: s % 9 === 0, gifts: s % 2 === 0, owned: s % 3 === 0 ? V : undefined }); let n = 0, why = '';
    const busy = r();                                       // de quem quase não toca a quem não para de tocar
    while (!run.over && n++ < 60000) {
      if (r() < 0.05 + 0.3 * busy) switch (r.int(0, 9)) {
        case 0: case 1: run.tap(); break; case 2: run.holdStart(); break; case 3: run.holdEnd(); break; case 4: run.holdCancel(); break; case 5: run.swipeHill(r.range(-90, 90), r.range(-90, 90), r.range(0, 4000)); break;
        case 6: case 7: run.boost(r.range(-1, 1), r.range(-1, 1)); break; case 8: run.steer(r.range(-2, 2)); break; default: if (r() < 0.1) run.callDrone();
      }
      run.step(r.pick([1 / 60, 1 / 60, 1 / 60, 1 / 120, 1 / 30, 1 / 20, 0.001]));
      const b = run.body, g = run.terrain.height(b.x);
      if (!Number.isFinite(b.x + b.y + b.vx + b.vy + b.a + b.w)) why = 'número inválido'; else if (b.y > g - 9) why = `abaixo do chão em x=${b.x | 0}`; else if (b.x < CCR.CFG.WALL_X - 1) why = 'saiu pela esquerda'; else if (run.charges < 0 || run.charges > run.maxCharges) why = 'cargas ' + run.charges; else if (run.stars !== Math.floor(run.stars)) why = 'estrelas quebradas';
      if (why) break;
    }
    if (!why && !run.over) why = 'não terminou'; if (run.sank) why = why || 'garantia do chão agiu ' + run.sank; if (run.t >= CCR.CFG.MAX_TIME) out.long++;
    if (why) out.bad.push(`semente ${s} (${V[s % V.length]}): ${why}`); out.n++; out.lifts += run.lifts; out.hits += run.comboBest; out.far = Math.max(out.far, run.distance);
  }
  return out;
}
if (process.argv[2] === '--caos') process.send(chaos(+process.argv[3], +process.argv[4]), () => process.exit(0));
else test('caos: 400 corridas ao acaso nunca afundam, nunca travam e sempre terminam', async () => {
  const parts = await Promise.all([0, 1, 2, 3].map(i => new Promise((ok, no) => { const p = fork(__filename, ['--caos', 1 + i * 100, 101 + i * 100]); let got; p.on('message', m => { got = m; }); p.on('exit', c => (got ? ok(got) : no(new Error('processo caiu: ' + c)))); })));
  const all = parts.reduce((a, b) => ({ n: a.n + b.n, bad: a.bad.concat(b.bad), long: a.long + b.long, lifts: a.lifts + b.lifts, hits: a.hits + b.hits, far: Math.max(a.far, b.far) }));
  assert.strictEqual(all.n, 400); assert.deepStrictEqual(all.bad, []); assert.strictEqual(all.long, 0, 'corridas cortadas pelo limite de tempo'); assert(all.lifts > 60 && all.hits > 200, `passou pouco pelo espaço: ${all.lifts} caronas, ${all.hits} batidas`);
}, { solo: true, timeout: 180000 });      // divide a máquina com os testes de navegador
