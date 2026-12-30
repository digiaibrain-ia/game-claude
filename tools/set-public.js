'use strict';
/* set-public.js — prepara a versão que vai para a loja: desliga o modo DEV.
   Muda só a cópia usada no build (nuvem ou antes de `cap sync`); não grave no repositório. */
const fs = require('fs'), path = require('path');
const read = f => fs.readFileSync(path.resolve(__dirname, '..', 'www', f), 'utf8');
const file = path.resolve(__dirname, '..', 'www', 'js', 'config.js'), src = read('js/config.js');
if (!/CCR\.DEV = (true|false);/.test(src)) { console.error('CCR.DEV não encontrado em config.js'); process.exit(1); }
fs.writeFileSync(file, src.replace('CCR.DEV = true;', 'CCR.DEV = false;'));
console.log('Modo DEV desligado para a versão pública.');
if (read('index.html').includes('[E-MAIL DE CONTATO]')) console.log('::warning::Falta o e-mail de contato na política de privacidade (www/index.html).');
