'use strict';
/* build-single.js — gera clown-chaos-rider.html: o jogo inteiro num arquivo só (CSS, código e
   fontes embutidos), para mandar por mensagem ou abrir direto no celular.
   Uso: node tools/build-single.js */
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'clown-chaos-rider.html');
const WWW = path.join(ROOT, 'www'), read = f => fs.readFileSync(path.join(WWW, f), 'utf8');

function build() {
  const css = read('style.css').replace(/url\((fonts\/[\w.-]+\.woff2)\)/g, (_, f) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(WWW, f)).toString('base64')})`);
  const v = /VERSION = '([^']+)'/.exec(read('js/version.js'))[1];
  const html = read('index.html')
    .replace('<meta charset="utf-8">', m => `${m}\n<meta name="version" content="${v}">`)
    .replace('<link rel="stylesheet" href="style.css">', () => `<style>\n${css}</style>`)
    .replace(/<script src="([^"]+)"><\/script>/g, (_, f) => {
      const js = read(f); if (/<\/script/i.test(js)) throw new Error(f + ' contém </script'); return `<script>\n${js}</script>`;
    });
  const left = html.match(/(?:src|href)="(?!#|data:)[^"]*"|url\((?!["']?data:)[^)]*\)/g);
  if (left) throw new Error('ficou referência a arquivo externo: ' + left.join(', '));
  return html;
}
if (require.main === module) { fs.writeFileSync(OUT, build()); console.log(`Gerado ${path.relative(process.cwd(), OUT)} (${Math.round(fs.statSync(OUT).size / 1024)} KB)`); }
module.exports = { build, OUT };
