'use strict';
/* run.js — executor de testes mínimo, sem framework.
     node tests/run.js             todos os testes
     node tests/run.js drone       só os testes cujo nome contém "drone"
   Cada arquivo *.test.js roda no seu próprio processo, em paralelo. Dentro do arquivo, os
   testes marcados com { solo: true } rodam sozinhos; os outros, quatro de cada vez.
   Sai com código 1 se algum falhar. */
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');

if (process.argv[2] === '--arquivo') {
  const tests = [], filter = (process.argv[4] || '').toLowerCase();
  global.test = (name, fn, o) => tests.push(Object.assign({ name, fn, timeout: 60000 }, o));
  require(path.join(__dirname, process.argv[3]));
  const list = tests.filter(t => !filter || t.name.toLowerCase().includes(filter));
  let fail = 0;
  const one = async t => {
    const t0 = Date.now(); let timer;
    try {
      await Promise.race([t.fn(), new Promise((_, no) => { timer = setTimeout(() => no(new Error(`tempo esgotado (${t.timeout / 1000} s)`)), t.timeout); })]);
      console.log(`  ✓ ${t.name} (${Date.now() - t0} ms)`);
    } catch (e) { fail++; console.log(`  ✗ ${t.name}\n      ${String((e && e.stack) || e).split('\n').slice(0, 14).join('\n      ')}`); }
    clearTimeout(timer);
  };
  (async () => {
    const pool = list.filter(t => !t.solo);
    await Promise.all([0, 1, 2, 3].map(async () => { while (pool.length) await one(pool.shift()); }));
    for (const t of list.filter(t => t.solo)) await one(t);
    const { closeBrowser } = require('./helpers'); await closeBrowser();
    console.log(`#fim ${list.length - fail} ${fail}`); process.exit(fail ? 1 : 0);
  })();
} else {
  const files = fs.readdirSync(__dirname).filter(f => f.endsWith('.test.js')).sort(), t0 = Date.now(); let ok = 0, bad = 0;
  const each = f => new Promise(done => {
    const p = spawn(process.execPath, [__filename, '--arquivo', f, process.argv[2] || '']); let out = '';
    p.stdout.on('data', d => { out += d; }); p.stderr.on('data', d => { out += d; });
    p.on('close', code => {
      const m = out.match(/#fim (\d+) (\d+)/); if (m) { ok += +m[1]; bad += +m[2]; } else bad++;
      const body = out.replace(/#fim.*\n?/, ''); if (body.trim()) console.log(`${f}\n${body.trimEnd()}${m ? '' : `\n  ✗ o arquivo parou no meio (código ${code})`}`); done();
    });
  });
  // o arquivo único mede prazos de abertura: roda depois, sem disputar o processador
  const last = 'arquivo.test.js';
  Promise.all(files.filter(f => f !== last).map(each)).then(() => each(last)).then(() => { console.log(`\n${ok} passaram, ${bad} falharam — ${((Date.now() - t0) / 1000).toFixed(1)} s`); process.exit(bad ? 1 : 0); });
}
