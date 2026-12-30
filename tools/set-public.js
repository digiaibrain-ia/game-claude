'use strict';
/* set-public.js — prepara a versão que vai para a loja: desliga o modo DEV.
   Muda só a cópia usada no build (nuvem ou antes de `cap sync`); não grave no repositório. */
const fs = require('fs'), path = require('path');
const read = f => fs.readFileSync(path.resolve(__dirname, '..', 'www', f), 'utf8');
const file = path.resolve(__dirname, '..', 'www', 'js', 'config.js'), src = read('js/config.js');
if (!/CCR\.DEV = (true|false);/.test(src)) { console.error('CCR.DEV não encontrado em config.js'); process.exit(1); }
fs.writeFileSync(file, src.replace('CCR.DEV = true;', 'CCR.DEV = false;'));
console.log('Modo DEV desligado para a versão pública.');
const manifest = fs.readFileSync(path.resolve(__dirname, '..', 'android/app/src/main/res/values/strings.xml'), 'utf8');
if ((read('js/ads.js') + manifest).includes('ca-app-pub-3940256099942544')) console.log('::warning::Os anúncios ainda usam os códigos de teste do Google. Troque antes de publicar.');
