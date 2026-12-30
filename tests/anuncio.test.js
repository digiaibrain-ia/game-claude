'use strict';
/* anuncio.test.js — anúncio premiado no fim da corrida (simulação do navegador). */
const assert = require('assert');
const { open } = require('./helpers');
const SEEN = { runs: 3, seen: { launch: 9, boost: 9, steer: 9, space: 9, drone: 9 } };
const end = g => g.page.evaluate(() => { const G = __ccr; G.play(); __until(x => x.state === 'FLYING'); G.run.stars = 40; G.finish(); G.ui.endCount(); return G.store.data.stars; });
const stars = g => g.page.evaluate(() => __ccr.store.data.stars);

test('anúncio: fechar antes não dá nada; ver até o fim dobra as estrelas uma vez só', async () => {
  const g = await open({ save: JSON.stringify(SEEN) }), before = await end(g);
  await g.page.click('#b-dobrar'); assert(await g.page.locator('#ad-ok').isDisabled());
  await g.page.click('#ad-fecha'); assert.strictEqual(await stars(g), before);
  await g.page.click('#b-dobrar'); await g.page.click('#ad-ok'); await g.page.waitForFunction(() => !__ccr.ui.ads.busy);
  assert.strictEqual(await stars(g), before + 40); assert(await g.page.locator('#b-dobrar').isHidden());
  assert.deepStrictEqual(g.errors, []);
});
test('anúncio: o código guarda os IDs de teste; a versão da loja troca pelos da conta AdMob', async () => {
  const { toPublic, readAll, CONFIG, ADS, STRINGS } = require('../tools/set-public'), src = readAll(), out = toPublic(src);
  assert(src[ADS].includes("android: 'ca-app-pub-3940256099942544/5224354917'")); assert(src[STRINGS].includes('>ca-app-pub-3940256099942544~3347511713<'));
  assert(out[ADS].includes("android: 'ca-app-pub-1712489543269167/9656597077'")); assert(out[STRINGS].includes('>ca-app-pub-1712489543269167~9873944295<'));
  assert(out[CONFIG].includes('CCR.DEV = false;')); assert.deepStrictEqual(toPublic(out), out);
  assert.throws(() => toPublic(Object.assign({}, src, { [ADS]: '' })), /não achei/);
});
