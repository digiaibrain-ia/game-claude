'use strict';
/* tests/run.js — executor mínimo (sem framework). Uso:
     node tests/run.js            -> todos os testes
     node tests/run.js corrida    -> só os testes cujo nome contém "corrida"
   Sai com código 1 se algum teste falhar. */
const fs = require('fs');
const path = require('path');
const { closeBrowser } = require('./helpers');

const tests = [];
global.test = (name, fn, { timeout = 90000 } = {}) => tests.push({ name, fn, timeout });
global.test.todo = name => tests.push({ name, todo: true });

const files = fs.readdirSync(__dirname).filter(f => f.endsWith('.test.js')).sort();
for (const f of files) require(path.join(__dirname, f));

const filter = process.argv[2] || '';

(async () => {
  let pass = 0, fail = 0, todo = 0;
  const t0 = Date.now();
  for (const t of tests) {
    if (filter && !t.name.toLowerCase().includes(filter.toLowerCase())) continue;
    if (t.todo) { todo++; console.log('  - PENDENTE  ' + t.name); continue; }
    const start = Date.now();
    try {
      await Promise.race([
        t.fn(),
        new Promise((_, rej) => setTimeout(() => rej(new Error('tempo esgotado (' + t.timeout / 1000 + ' s)')), t.timeout))
      ]);
      pass++; console.log('  ✓ ' + t.name + ' (' + (Date.now() - start) + ' ms)');
    } catch (e) {
      fail++; console.log('  ✗ ' + t.name + '\n      ' + String(e && e.message || e).split('\n').join('\n      '));
    }
  }
  await closeBrowser();
  console.log('\n' + pass + ' passaram, ' + fail + ' falharam, ' + todo + ' pendentes — ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  process.exit(fail ? 1 : 0);
})();
