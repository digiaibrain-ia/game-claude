/* ajuste.js — roda o otimizador do modo DEV sem tela, em rodadas, e confere o resultado em
   pistas que ele nunca viu. Uso: node tests/ajuste.js [rodadas] [pistas por rodada] [pistas da prova] */
'use strict';
const { CCR } = require('./robo'), { fork } = require('child_process'), T = CCR.telemetry;
const LEVELS = [0, 1, 3, 5].map(n => ({ wheels: n, horns: n, bounce: n, aero: n, drone: n })), V = CCR.VEHICLES.map(v => v.id);

/* Cada processo joga as pistas de um nível de oficina. */
if (process.argv[2] === '--parte') process.on('message', m => { const t = new T.Trial(m.tunes, m.seeds, { levels: LEVELS[m.i], vehicle: V[m.i], gifts: true }); while (!t.done) t.work(1000); process.send(t.res, () => process.exit(0)); });
else {
  const [rounds, n, proof] = [2, 3, 4].map((k, i) => +process.argv[k] || [3, 16, 40][i]);
  const race = (tunes, from, count) => Promise.all(LEVELS.map((_, i) => new Promise(ok => { const p = fork(__filename, ['--parte']); p.on('message', ok); p.send({ tunes, i, seeds: Array.from({ length: count }, (_, k) => from + k * 7919 + i * 131) }); }))).then(all => tunes.map((_, k) => [].concat(...all.map(r => r[k]))));
  const show = (name, s) => console.log(`${name.padEnd(10)} diversão ${s.fun.toFixed(1)}  dist ${s.d.toFixed(0)}  alt ${s.a.toFixed(0)}  coleta ${(s.pick * 100).toFixed(0)}%  tempo morto ${(s.dead * 100).toFixed(0)}%  desenhos ${s.con.toFixed(2)}  dura ${s.t.toFixed(0)} s | ${Object.keys(s.rate).map(k => `${k} ${(s.rate[k] * 100).toFixed(0)}%`).join(' ')} | desvio ${Object.keys(s.shift).map(k => `${k} ${s.shift[k].toFixed(0)}`).join(' ')} | espaço ${s.sp}`);
  (async () => {
    const start = CCR.cleanTuning(null); let tune = start;
    for (let q = 0; q < rounds; q++) {
      const base = (await race([tune], 1000 + q * 50021, n))[0]; show('rodada ' + (q + 1), T.stats(base));
      const cand = [tune].concat(T.propose(base, tune)), res = (await race(cand, 9000 + q * 60013, n)).map(T.stats); let best = 0; res.forEach((s, i) => { if (s.fun > res[best].fun) best = i; });
      console.log('  candidatos', res.map(s => s.fun.toFixed(1)).join(' '), '-> escolhido', ['atual', 'altura+frequência', 'altura', 'frequência'][best]); tune = cand[best];
    }
    const [a, z] = (await race([start, tune], 700001, proof)).map(T.stats); console.log('\nprova em pistas novas'); show('padrão', a); show('ajustado', z); console.log(JSON.stringify(tune));
  })();
}
