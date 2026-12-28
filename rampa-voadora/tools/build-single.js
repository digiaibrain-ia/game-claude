'use strict';
/* tools/build-single.js — gera rampa-voadora.html (arquivo único) embutindo os <script src>
   do index.html. Uso: node tools/build-single.js */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'rampa-voadora.html');

function build() {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  return html.replace(/<script src="([^"]+)"><\/script>/g,
    (_, src) => '<script>\n' + fs.readFileSync(path.join(ROOT, src), 'utf8') + '\n</script>');
}

if (require.main === module) {
  fs.writeFileSync(OUT, build());
  console.log('Gerado: ' + path.relative(process.cwd(), OUT));
}

module.exports = { build, OUT };
