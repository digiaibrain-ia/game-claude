'use strict';
/* set-public.js — prepara a versão que vai para a loja: desliga o modo DEV e troca os códigos de
   anúncio de TESTE do Google pelos da conta AdMob. O APK de teste é compilado antes deste passo.
   Muda só a cópia usada no build (nuvem ou antes de `cap sync`); não grave no repositório.
   Os códigos do AdMob não são segredo: vão dentro do aplicativo publicado. */
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const CONFIG = 'www/js/config.js', ADS = 'www/js/ads.js', STRINGS = 'android/app/src/main/res/values/strings.xml', PLIST = 'ios/App/App/Info.plist';
const TEST_ACCOUNT = 'ca-app-pub-3940256099942544';
const SWAPS = [
  { file: CONFIG, from: 'CCR.DEV = true;', to: 'CCR.DEV = false;' },
  { file: ADS, from: TEST_ACCOUNT + '/5224354917', to: 'ca-app-pub-1712489543269167/9656597077' },      // bloco dobrar_estrelas (Android)
  { file: STRINGS, from: TEST_ACCOUNT + '~3347511713', to: 'ca-app-pub-1712489543269167~9873944295' }   // aplicativo Android
];

/* Recebe { arquivo: texto } e devolve os textos da loja. Falha se não achar o que trocar,
   para nunca publicar com o código errado. Rodar duas vezes não muda nada. */
function toPublic(texts) {
  const out = Object.assign({}, texts);
  for (const { file, from, to } of SWAPS) {
    if (!out[file].includes(from) && !out[file].includes(to)) throw new Error(`${file}: não achei "${from}" para trocar`);
    out[file] = out[file].split(from).join(to);
  }
  return out;
}
const readAll = () => Object.fromEntries(SWAPS.map(s => [s.file, fs.readFileSync(path.join(ROOT, s.file), 'utf8')]));

if (require.main === module) {
  let out;
  try { out = toPublic(readAll()); } catch (e) { console.error(e.message); process.exit(1); }
  for (const f in out) fs.writeFileSync(path.join(ROOT, f), out[f]);
  console.log('Versão da loja: modo DEV desligado e anúncios do Android com os códigos da conta AdMob.');
  if ((out[ADS] + fs.readFileSync(path.join(ROOT, PLIST), 'utf8')).includes(TEST_ACCOUNT)) console.log('Aviso: o iOS ainda usa os códigos de teste do Google. Troque antes de publicar na App Store.');
}
module.exports = { toPublic, readAll, CONFIG, ADS, STRINGS };
