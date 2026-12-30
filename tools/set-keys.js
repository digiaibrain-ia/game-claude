'use strict';
/* set-keys.js — grava em www/js/store-config.js as chaves públicas do RevenueCat vindas do ambiente
   (REVENUECAT_ANDROID_KEY e REVENUECAT_IOS_KEY). Sem a variável, a chave que já está no arquivo fica. */
const fs = require('fs'), path = require('path');
const file = path.resolve(__dirname, '..', 'www', 'js', 'store-config.js');
let src = fs.readFileSync(file, 'utf8'), wrote = [];
for (const [platform, name] of [['android', 'REVENUECAT_ANDROID_KEY'], ['ios', 'REVENUECAT_IOS_KEY']]) {
  const key = (process.env[name] || '').trim();
  if (!key) continue;
  if (!/^[A-Za-z0-9_]+$/.test(key) || /^sk_/i.test(key)) { console.error(`${name}: use a chave PÚBLICA do SDK (goog_... ou appl_...), nunca a secreta.`); process.exit(1); }
  src = src.replace(new RegExp(`${platform}: '[^']*'`), `${platform}: '${key}'`); wrote.push(platform);
}
fs.writeFileSync(file, src);
console.log('Chaves do RevenueCat: ' + (wrote.join(', ') || 'nenhuma no ambiente (nada mudou)'));
