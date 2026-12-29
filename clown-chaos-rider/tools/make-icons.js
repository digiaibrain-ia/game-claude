'use strict';
/* make-icons.js — desenha o ícone e a tela de abertura com a arte do próprio jogo e grava nos
   projetos android/ e ios/. Ferramenta de quem desenvolve (usa o Playwright); rode só se a arte mudar:
     node tools/make-icons.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..'), RES = path.join(ROOT, 'android/app/src/main/res'), IOS = path.join(ROOT, 'ios/App/App/Assets.xcassets');
const BG = '#4a2263';

(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  await p.addInitScript(() => { window.__pauseLoop = true; });
  await p.goto('file://' + path.join(ROOT, 'www/index.html')); await p.waitForFunction(() => window.__ccr);
  /* kind: 'icon' (quadrado cheio), 'round', 'fore' (só o palhaço, dentro da área segura) ou 'splash' */
  const save = async (file, w, h, kind) => {
    const url = await p.evaluate(([w, h, kind, BG]) => {
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'), m = Math.min(w, h), cx = w / 2, cy = h / 2;
      if (kind === 'round') { c.beginPath(); c.arc(cx, cy, m / 2, 0, 7); c.clip(); }
      if (kind === 'icon' || kind === 'round') {                                   // lona de circo em raios
        c.fillStyle = '#e8243c'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffc629';
        for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, m, i / 12 * 6.2832, (i + 0.5) / 12 * 6.2832); c.fill(); }
      } else if (kind === 'splash') { c.fillStyle = BG; c.fillRect(0, 0, w, h); }
      const size = m * { icon: 0.92, round: 0.82, fore: 0.6, splash: 0.34 }[kind], r = new CCR.sprites.Rider(); r.set('palhaco', 'skate');
      c.translate(cx, cy + size * 0.09); c.scale(size / 64 * 0.8, size / 64 * 0.8); r.drawHead(c);
      return cv.toDataURL('image/png');
    }, [w, h, kind, BG]);
    fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
  };
  for (const [d, k] of [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]) {
    await save(`${RES}/mipmap-${d}/ic_launcher.png`, 48 * k, 48 * k, 'icon');
    await save(`${RES}/mipmap-${d}/ic_launcher_round.png`, 48 * k, 48 * k, 'round');
    await save(`${RES}/mipmap-${d}/ic_launcher_foreground.png`, 108 * k, 108 * k, 'fore');
    const long = Math.round(320 * k * 1.5), short = Math.round(320 * k);
    await save(`${RES}/drawable-port-${d}/splash.png`, short, long, 'splash');
    await save(`${RES}/drawable-land-${d}/splash.png`, long, short, 'splash');
  }
  await save(`${RES}/drawable/splash.png`, 480, 320, 'splash');
  await save(`${IOS}/AppIcon.appiconset/AppIcon-512@2x.png`, 1024, 1024, 'icon');
  for (const f of ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png']) await save(`${IOS}/Splash.imageset/${f}`, 2732, 2732, 'splash');
  await b.close(); console.log('Ícones e telas de abertura gravados.');
})();
