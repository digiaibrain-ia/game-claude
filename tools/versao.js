'use strict';
/* versao.js — troca a versão do jogo em todos os lugares de uma vez.
   Uso: node tools/versao.js 0.10.0
   Fonte: www/js/version.js. Depois escreva o que mudou no CHANGELOG.md e rode build-single.js.
   O Android lê a versão do package.json sozinho; no iOS ela é gravada no projeto. */
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), at = (...p) => path.join(ROOT, ...p);
const read = f => fs.readFileSync(f, 'utf8');
const JS = at('www', 'js', 'version.js'), PKG = at('package.json'), LOCK = at('package-lock.json'), IOS = at('ios', 'App', 'App.xcodeproj', 'project.pbxproj');

/* Lê a versão atual da fonte. */
const current = () => /VERSION = '([^']+)'/.exec(read(JS))[1];

function set(v, now) {
  if (!/^\d+\.\d+\.\d+$/.test(v)) throw new Error('use o formato 0.10.0');
  const p = n => String(n).padStart(2, '0'), day = `${p(now.getDate())}/${p(now.getMonth() + 1)}/${now.getFullYear()}`;
  fs.writeFileSync(JS, read(JS).replace(/VERSION = '[^']*'/, `VERSION = '${v}'`).replace(/VERSION_DATE = '[^']*'/, `VERSION_DATE = '${day}'`));
  const pkg = JSON.parse(read(PKG)), next = {}; for (const k in pkg) if (k !== 'version') { next[k] = pkg[k]; if (k === 'name') next.version = v; }
  fs.writeFileSync(PKG, JSON.stringify(next, null, 2) + '\n');
  const lock = JSON.parse(read(LOCK)); lock.version = v; if (lock.packages && lock.packages['']) lock.packages[''].version = v;
  fs.writeFileSync(LOCK, JSON.stringify(lock, null, 2) + '\n');
  fs.writeFileSync(IOS, read(IOS).replace(/MARKETING_VERSION = [^;]+;/g, `MARKETING_VERSION = ${v};`));
}
if (require.main === module) { set(process.argv[2] || '', new Date()); console.log('Versão ' + current() + ': agora anote no CHANGELOG.md e rode node tools/build-single.js'); }
module.exports = { current };
