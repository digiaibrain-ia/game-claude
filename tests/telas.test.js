'use strict';
/* telas.test.js — o jogo de verdade no navegador: telas, toque real, câmera, save e memória. */
const assert = require('assert'), fs = require('fs'), path = require('path');
const { open, ROOT, WWW } = require('./helpers');
const state = page => page.evaluate(() => __ccr.state);
const RICH = JSON.stringify({ stars: 99999, runs: 5, best: { distance: 100, altitude: 50, combo: 1, stars: 5 }, seen: { launch: 9, boost: 9, steer: 9, space: 9, drone: 9 } });
/* Pula para o fim das animações de entrada, para medir e tocar as coisas no lugar final. */
const settle = g => g.page.evaluate(() => { for (const a of document.getAnimations()) try { a.finish(); } catch (e) { /* infinita */ } });
const press = async (g, sel) => { await settle(g); const b = await g.page.locator(sel).first().boundingBox(); assert(b, 'botão invisível: ' + sel); await g.tap(b.x + b.width / 2, b.y + b.height / 2); await g.page.waitForTimeout(30); };
const flying = g => g.page.evaluate(() => { __ccr.play(); __until(g => g.state === 'FLYING'); __ticks(15); __ccr.run.drone.wait = 1e9; });

/* ================= abrir e trocar de tela ================= */
test('abre sem erro e sem acessar a rede', async () => {
  const g = await open(); await g.page.evaluate(() => { __ticks(30); __ccr.draw(); }); assert.deepStrictEqual(g.errors, []); assert.deepStrictEqual(g.ctx.blocked, []); assert.strictEqual(await g.page.title(), 'Clown Chaos Rider');
});
test('estados: uma corrida completa passa por todas as fases e volta à oficina', async () => {
  const g = await open({ save: RICH }), log = await g.page.evaluate(() => {
    const G = __ccr, seen = [G.state], go = G.go.bind(G); G.go = s => { const ok = go(s); if (ok) seen.push(s); return ok; };
    G.go('GARAGE'); G.go('SHOP'); G.play(); __until(g => g.state === 'FLYING'); G.run.wind = null; G.run.drone.wait = 0; __ticks(20); const r = G.run, d = r.drone; r.boost(d.x - r.body.x, d.y + 158 - r.body.y);
    __until(g => g.state === 'SPACE_PINBALL'); __until(g => g.state === 'FLYING'); __until(g => g.state === 'SHOP', 60000); return seen;
  });
  assert.deepStrictEqual(log.slice(0, 7), ['MENU', 'GARAGE', 'SHOP', 'LAUNCH', 'FLYING', 'DRONE_ASCENT', 'SPACE_PINBALL']); assert.strictEqual(log[7], 'FLYING'); assert.strictEqual(log[log.length - 1], 'SHOP'); assert.deepStrictEqual(g.errors, []);
});
test('estados: trocas sem sentido são recusadas', async () => {
  const g = await open(); assert.deepStrictEqual(await g.page.evaluate(() => { const G = __ccr, r = [G.go('SPACE_PINBALL'), G.go('DRONE_ASCENT'), G.go('NADA'), G.state]; G.play(); r.push(G.go('GARAGE'), G.state); return r; }), [false, false, false, 'MENU', false, 'LAUNCH']);
});
test('reações: todo aviso das regras tem uma resposta na tela', () => {
  const src = f => fs.readFileSync(path.join(WWW, 'js', f), 'utf8'), ev = new Set(), juice = src('juice.js');
  for (const m of (src('run.js') + src('run-drone.js') + src('run-itens.js') + src('wind.js') + src('heist.js') + src('gully.js') + src('twister.js') + src('police.js') + src('weather.js')).matchAll(/(?:this|run)\.emit\(([^)]*)/g)) for (const q of m[1].split(',')[0].matchAll(/'([\w-]+)'/g)) ev.add(q[1]);
  for (const e of ev) { if (e === 'start' || e === 'drone-gone') continue; assert(new RegExp(`(^|\\s)'?${e}'?\\(`, 'm').test(juice), 'sem reação: ' + e); } assert(ev.size > 20);
});

/* ================= toque de verdade ================= */
test('toque: botões do menu respondem ao dedo', async () => {
  const g = await open({ save: RICH }); await press(g, '#b-garagem'); assert.strictEqual(await state(g.page), 'GARAGE'); await press(g, '#garagem .voltar'); assert.strictEqual(await state(g.page), 'MENU');
  await press(g, '#b-oficina'); assert.strictEqual(await state(g.page), 'SHOP'); await press(g, '#oficina .voltar'); await press(g, '#b-jogar'); assert.strictEqual(await state(g.page), 'LAUNCH'); assert.deepStrictEqual(g.errors, []);
});
test('toque: na ladeira, tocar embala, segurar enche o medidor e soltar empurra', async () => {
  const g = await open(); await g.page.evaluate(() => { __ccr.play(); __ticks(5); }); const vx = () => g.page.evaluate(() => __ccr.run.body.vx);
  await g.tap(200, 500); const a = await vx(); assert(a > 50, 'toque não embalou: ' + a);
  await g.touch('touchStart', [[200, 500]]); assert(await g.page.evaluate(() => __ccr.run.holding)); await g.page.waitForTimeout(230); await g.page.evaluate(() => __ticks(30)); assert(await g.page.evaluate(() => __ccr.run.meter) > 0.2);
  const b = await vx(); await g.touch('touchEnd', []); const r = await g.page.evaluate(() => [__ccr.run.body.vx, __ccr.run.holding, __ccr.run.queued]); assert(r[0] > b + 20 || r[2] > 0, `${b} -> ${r}`); assert.strictEqual(r[1], false);
});
test('toque: riscar para a frente embala e riscar para cima pula', async () => {
  const g = await open(); await g.page.evaluate(() => { __ccr.play(); __ticks(5); }); await g.swipe(100, 500, 260, 495); assert(await g.page.evaluate(() => __ccr.run.body.vx) > 80); await g.page.evaluate(() => __ticks(10));
  await g.page.evaluate(() => __until((x, r) => r.body.touchT < 0.05)); await g.swipe(200, 560, 205, 400); assert(await g.page.evaluate(() => __ccr.run.body.vy) < -200, 'não pulou');
});
test('toque: no ar, o impulso sai no ângulo do dedo e gasta 1 carga por risco', async () => {
  const g = await open({ save: JSON.stringify({ runs: 3, levels: { horns: 5 } }) }); await flying(g);
  for (const deg of [0, 35, 90, 140, 180, 215, 270, 320]) {
    const a = deg * Math.PI / 180, before = await g.page.evaluate(() => { const r = __ccr.run; r.charges = 8; r.boostCd = 0; r.body.place(6000, -3000); r.body.vx = 300; return [r.body.vx, r.body.vy, r.charges]; });
    await g.swipe(195, 400, 195 + Math.cos(a) * 120, 400 + Math.sin(a) * 120, 8); const z = await g.page.evaluate(() => { const r = __ccr.run; return [r.body.vx, r.body.vy, r.charges]; });
    const got = Math.atan2(z[1] - before[1], z[0] - before[0]) * 180 / Math.PI, err = Math.abs(((got - deg) % 360 + 540) % 360 - 180); assert(err < 2.5, `dedo a ${deg}°, impulso a ${got.toFixed(1)}°`); assert.strictEqual(z[2], before[2] - 1);
  }
  const n = await g.page.evaluate(() => __ccr.run.charges); await g.tap(200, 400); assert.strictEqual(await g.page.evaluate(() => __ccr.run.charges), n, 'um toque parado não gasta carga');
});
test('toque: a seta é vermelha e fica dourada na janela de ângulo, onde o impulso é mais fraco e vai mais longe', async () => {
  const g = await open({ save: JSON.stringify({ runs: 3, levels: { horns: 5 } }) }); await flying(g);
  const go = async deg => { const a = deg * Math.PI / 180, golds = await g.page.evaluate(() => { const r = __ccr.run; r.charges = 8; r.boostCd = 0; r.body.place(6000, -3000); r.body.vx = 0; r.body.vy = 0; return r.golds; });
    await g.touch('touchStart', [[195, 400]]); await g.touch('touchMove', [[195 + Math.cos(a) * 120, 400 - Math.sin(a) * 120]]); const seen = await g.page.evaluate(() => { __ccr.draw(); return __ccr.input.aim().gold; }); await g.touch('touchEnd', []);
    return g.page.evaluate(([golds, seen]) => [seen, __ccr.run.golds - golds, Math.hypot(__ccr.run.body.vx, __ccr.run.body.vy)], [golds, seen]); };
  const out = {}; for (const deg of [30, 65, 75, 90, 105, 115, 245, 255, 270, 285, 295]) out[deg] = await go(deg);
  for (const deg of [75, 90, 105, 255, 270, 285]) assert.deepStrictEqual(out[deg].slice(0, 2), [true, 1], deg + '°'); for (const deg of [30, 65, 115, 245, 295]) assert.deepStrictEqual(out[deg].slice(0, 2), [false, 0], deg + '°');
  assert(out[90][2] / out[30][2] < 0.8, 'força ' + out[90][2] / out[30][2]); assert.deepStrictEqual(g.errors, []);
});
test('toque: risco longo empurra mais que o curto e mostra a mira', async () => {
  const g = await open({ save: JSON.stringify({ runs: 3, levels: { horns: 5 } }) }); await flying(g);
  const go = async len => { await g.page.evaluate(() => { const r = __ccr.run; r.charges = 8; r.boostCd = 0; r.body.place(6000, -3000); r.body.vx = 0; r.body.vy = 0; }); await g.swipe(60, 400, 60 + len, 400, 6); return g.page.evaluate(() => __ccr.run.body.vx); };
  const curto = await go(40), longo = await go(240); assert(longo > curto * 1.6, `curto ${curto}, longo ${longo}`);
  await g.page.evaluate(() => { __ccr.run.boostCd = 0; }); await g.touch('touchStart', [[60, 400]]); await g.touch('touchMove', [[150, 380]]);
  const aim = await g.page.evaluate(() => { __ccr.draw(); const s = __ccr.input.aim(); return s && s.q; }); assert(aim > 0.2 && aim < 0.9, 'mira ' + aim); await g.touch('touchEnd', []); assert.deepStrictEqual(g.errors, []);
});
test('toque: no ar, arrastar deixa o tempo lento (até 2 s) e só soltar dispara', async () => {
  const g = await open({ save: JSON.stringify({ runs: 3, levels: { horns: 5 } }) }); await flying(g);
  await g.page.evaluate(() => { const r = __ccr.run; r.body.place(6000, -5000); r.body.vx = 300; r.body.vy = 0; r.drone.wait = 1e9; __ticks(20); });
  const rate = () => g.page.evaluate(() => { const r = __ccr.run; r.body.place(6000, -5000); const t = r.t; __ticks(30); return (r.t - t) / 0.5; });
  await g.touch('touchStart', [[60, 400]]); assert((await rate()) > 0.9, 'só encostar não desacelera'); await g.touch('touchMove', [[300, 300]]);
  const slow = await rate(); assert(slow > 0.3 && slow < 0.45, 'tempo a ' + slow); assert.strictEqual(await g.page.evaluate(() => __ccr.run.boosts), 0, 'disparou antes de soltar');
  await g.page.evaluate(() => __ticks(100)); assert((await rate()) > 0.9, 'passou dos 2 s');
  await g.touch('touchEnd', []); assert.strictEqual(await g.page.evaluate(() => __ccr.run.boosts), 1); assert.deepStrictEqual(g.errors, []);
});
test('toque: no chão, dedo parado acelera sem gastar buzina, com fôlego limitado', async () => {
  const g = await open({ save: JSON.stringify({ runs: 3 }) }); await flying(g);
  await g.page.evaluate(() => { const r = __ccr.run, w = r.world; r.drone.wait = 1e9; r.goldDone = true; w.airWait = w.skyWait = 1e9; while (w.items.length) w.drop(w.items.length - 1); w.cursor = w.waveX = w.sosWait = w.ticketWait = 1e9; w.terrain.ramps.length = 0; r.body.place(8000, w.terrain.base(8000) - 31); r.body.vx = 200; r.body.vy = 0; __ticks(20); });
  const before = await g.page.evaluate(() => [__ccr.run.body.vx, __ccr.run.charges]); await g.touch('touchStart', [[200, 500]]);
  const mid = await g.page.evaluate(() => { __ticks(90); const r = __ccr.run; return [r.body.vx, r.charges, r.fuel]; }); assert(mid[0] > before[0] + 250, `vx ${before[0]} -> ${mid[0]}`); assert.strictEqual(mid[1], before[1]); assert(mid[2] < 7.6, 'fuel ' + mid[2] + ' vx ' + mid[0]);
  assert(await g.page.evaluate(() => { __ticks(1500); return __ccr.run.fuel; }) < 4, 'o fôlego tem de gastar'); await g.touch('touchEnd', []); assert.strictEqual(await g.page.evaluate(() => __ccr.run.boosts), 0); assert.deepStrictEqual(g.errors, []);
});
test('toque: cada polegar dispara ao soltar; dedo que vinha da ladeira não dispara a buzina', async () => {
  const g = await open({ save: JSON.stringify({ runs: 3 }) }); await flying(g); await g.page.evaluate(() => { __ccr.run.body.place(6000, -3000); __ccr.run.refill = () => {}; });
  for (const [x, left] of [[90, 4], [300, 3]]) {                          // um polegar de cada lado
    await g.touch('touchStart', [[x, 600, left]]); await g.touch('touchMove', [[x, 390, left]]); assert.strictEqual(await g.page.evaluate(() => __ccr.run.charges), left + 1, 'disparou antes de soltar');
    await g.touch('touchEnd', []); assert.strictEqual(await g.page.evaluate(() => __ccr.run.charges), left); await g.page.evaluate(() => { __ccr.run.boostCd = 0; });
  }
  await g.page.evaluate(() => { __ccr.play(); __until((x, r) => r.body.x > -500); }); await g.touch('touchStart', [[100, 500]]); await g.page.evaluate(() => { __until(x => x.state === 'FLYING'); __ccr.run.drone.wait = 1e9; }); await g.touch('touchMove', [[130, 500]]); await g.touch('touchEnd', []); assert.strictEqual(await g.page.evaluate(() => __ccr.run.charges), 5);
});
test('toque: no drone, arrastar pilota e soltar volta ao centro', async () => {
  const g = await open({ save: JSON.stringify({ runs: 3, calls: 1 }) }); await flying(g); const b = await g.page.locator('#b-drone').boundingBox(); await g.tap(b.x + 40, b.y + 40); assert.strictEqual(await g.page.evaluate(() => __ccr.run.drone.mode), 'call');
  await g.page.evaluate(() => __until(x => x.state === 'DRONE_ASCENT')); await g.touch('touchStart', [[200, 500]]); await g.touch('touchMove', [[205, 500]]); await g.touch('touchMove', [[290, 505]]); assert(await g.page.evaluate(() => __ccr.run.drone.steer) > 0.8); await g.touch('touchEnd', []); assert.strictEqual(await g.page.evaluate(() => __ccr.run.drone.steer), 0);
});
test('toque: nada rola, dá zoom ou seleciona texto; só as listas rolam', async () => {
  const g = await open({ save: RICH, w: 360, h: 600 }); await g.page.evaluate(() => { window.__sem = 0; addEventListener('touchmove', e => { if (!e.defaultPrevented) window.__sem++; }); __ccr.play(); });
  await g.swipe(180, 500, 180, 120, 10); await g.touch('touchStart', [[100, 300, 1], [220, 300, 2]]); await g.touch('touchMove', [[60, 300, 1], [300, 300, 2]]); await g.touch('touchEnd', []);
  const s = await g.page.evaluate(() => ({ y: scrollY, x: scrollX, k: visualViewport.scale, sem: window.__sem, sel: String(getSelection()), w: document.documentElement.scrollWidth <= innerWidth, h: document.documentElement.scrollHeight <= innerHeight, vp: document.querySelector('meta[name=viewport]').content })); assert.deepStrictEqual([s.x, s.y, s.k, s.sem, s.sel, s.w, s.h], [0, 0, 1, 0, '', true, true]); assert(/user-scalable=no/.test(s.vp));
  await g.page.evaluate(() => { __ccr.quit(); __ccr.go('SHOP'); }); await g.page.waitForTimeout(500); const l = await g.page.locator('#o-lista').boundingBox(), can = await g.page.evaluate(() => { const e = document.getElementById('o-lista'); return e.scrollHeight - e.clientHeight; });
  if (can > 20) { await g.swipe(180, l.y + l.height - 20, 180, l.y + 20, 12); await g.page.waitForTimeout(150); assert(await g.page.evaluate(() => document.getElementById('o-lista').scrollTop) > 5, 'a lista da oficina não rolou'); assert.strictEqual(await g.page.evaluate(() => scrollY), 0); }
});

test('medidor de buzinas: 5 no começo, até 10, grandes, ao alcance; esvazia ao usar e pulsa ao pegar', async () => {
  for (const [w, h] of [[320, 568], [390, 844], [844, 390], [568, 320]]) for (const lv of [0, 5]) {
    const g = await open({ w, h, save: JSON.stringify({ runs: 3, levels: { horns: lv } }) }); await flying(g); await settle(g);
    const see = () => g.page.evaluate(() => { const all = Array.from(document.querySelectorAll('#h-buz span')).filter(s => !s.hidden), r = all.map(s => s.getBoundingClientRect()), other = ['.placar', '.cantos', '#b-gas', '#h-calor'].map(q => document.querySelector(q).getBoundingClientRect());
      return { n: all.length, full: all.filter(s => !s.classList.contains('off')).length, min: Math.min(...r.map(q => q.width)), bottom: Math.max(...r.map(q => q.bottom)), dentro: r.every(q => q.left >= 0 && q.right <= innerWidth), livre: r.every(q => other.every(o => q.right <= o.left + 2 || q.left >= o.right - 2 || q.top >= o.bottom - 2 || q.bottom <= o.top + 2)), cls: all.map(s => s.className) }; });
    let s = await see(); const tag = `${w}x${h} nível ${lv}: ${JSON.stringify(s)}`; assert.strictEqual(s.n, 5 + lv, tag); assert.strictEqual(s.full, 5 + lv, tag); assert(s.min >= 25 && s.dentro && s.livre && (h > w ? s.bottom > h * 0.7 : s.bottom < h * 0.45), tag);      // em pé embaixo, deitado no topo
    await g.page.evaluate(() => { const r = __ccr.run; r.body.place(6000, -3000); r.boostCd = 0; r.boost(1, -1); __ticks(1); }); s = await see(); assert.strictEqual(s.full, 4 + lv); assert.strictEqual(s.cls[4 + lv], 'off usa', tag);
    await g.page.evaluate(() => { const r = __ccr.run; r.world.refill(r.body.x, r.body.y, false).air = true; __ticks(2); }); s = await see(); assert.strictEqual(s.full, 5 + lv); assert.strictEqual(s.cls[4 + lv], 'ganha', tag);
    assert.deepStrictEqual(g.errors, []); await g.ctx.close();
  }
});

/* ================= câmera e tela ================= */
for (const [w, h] of [[390, 844], [844, 390], [768, 1024]]) test(`câmera: piloto sempre à vista e chão nunca toma a tela (${w}x${h})`, async () => {
  const g = await open({ w, h, save: JSON.stringify({ runs: 3, vehicle: 'snowboard', owned: ['snowboard'], levels: { wheels: 4, horns: 4, bounce: 4, aero: 4, drone: 5 }, calls: 1 }) }), bad = await g.page.evaluate(() => {
    const G = __ccr, r = G.run, v = G.view, out = []; G.play(); let n = 0, fall = 0;      // na ribanceira a câmera desce de propósito
    while (G.inRun && n++ < 9000 && out.length < 5) {
      if (r.phase === 'LAUNCH' && n % 9 === 0) r.tap(); if (r.phase === 'FLYING') { if (r.lifts === 0 && r.airT > 1) r.callDrone(); if (r.body.speed < 420 && r.body.touchT < 0.1) r.boost(1, -0.7); }
      G.tick(1 / 60); const x = v.sx(r.body.x), y = v.sy(r.body.y), m = 26, floor = v.sy(r.terrain.base(r.body.x)); if (!G.inRun) break;
      if (!(x > m && x < v.w - m && y > m && y < v.h - m)) out.push(`${G.state} t${r.t.toFixed(1)} piloto em ${x | 0},${y | 0}`); fall = r.held && r.held.k === 'gully' ? 20 : Math.max(0, fall - 1); if (r.body.y > -400 && !fall && floor < v.h * 0.42 && n > 60) out.push(`${G.state} t${r.t.toFixed(1)} chão em ${floor | 0} de ${v.h}`);
    } return out;
  }); assert.deepStrictEqual(bad, []);
});
test('tela: girar o aparelho no meio da corrida redimensiona e continua', async () => {
  const g = await open(); await flying(g); const t = await g.page.evaluate(() => __ccr.run.t); await g.page.setViewportSize({ width: 780, height: 390 }); await g.page.evaluate(() => { __ticks(20); __ccr.draw(); });
  const s = await g.page.evaluate(() => ({ w: __ccr.canvas.width, h: __ccr.canvas.height, k: __ccr.dpr, tall: __ccr.view.tall, st: __ccr.state, t: __ccr.run.t, x: __ccr.view.sx(__ccr.run.body.x), sc: scrollY })); assert.deepStrictEqual([s.w, s.h, s.tall, s.sc], [780 * s.k, 390 * s.k, false, 0]); assert(s.t > t && s.x > 0 && s.x < 780);
});
/* Painel DEV aberto: cabe na tela, botões com 44 px, textos dentro, e na corrida deixa o piloto à vista. */
const devFits = async g => { await settle(g); return g.page.evaluate(() => {
  const out = [], p = document.getElementById('dev'), r = p.getBoundingClientRect(), G = __ccr, y = G.view.sy(G.run.body.y); if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) out.push('sai da tela'); const x = G.view.sx ? G.view.sx(G.run.body.x) : 0; if (G.inRun && y > r.top - 10 && x > r.left - 10) out.push(`cobre o piloto (${x | 0},${y | 0} x ${r.left | 0},${r.top | 0})`);
  for (const b of [document.getElementById('b-dev'), ...p.querySelectorAll('button')]) { if (!b.offsetParent) continue; const q = b.getBoundingClientRect(); if (q.width < 43.5 || q.height < 43.5) out.push(`${b.textContent} pequeno ${q.width | 0}x${q.height | 0}`); if (b.scrollWidth > b.clientWidth + 1) out.push(`${b.textContent} espremido`); }
  for (const e of p.querySelectorAll('dt,dd,b,p')) { const q = e.getBoundingClientRect(); if (q.width && (q.right > r.right || q.left < r.left)) out.push('vaza: ' + e.textContent); if (parseFloat(getComputedStyle(e).fontSize) < 12) out.push('letra miúda'); } return out;
}); };
const SIZES = [[320, 568], [327, 633], [360, 640], [390, 844], [430, 932], [768, 1024], [568, 320], [667, 375], [844, 390], [932, 430], [1366, 768]];
for (const [w, h] of SIZES) test(`layout ${w}x${h}: tudo cabe, nada se sobrepõe, botões com 44 px`, async () => {
  const g = await open({ w, h, save: JSON.stringify({ stars: 123456, runs: 5, calls: 2, levels: { horns: 5 }, best: { distance: 12344, altitude: 5, combo: 1, stars: 5 } }) });
  const check = async name => { await settle(g); return g.page.evaluate(name => {
    const out = [], W = innerWidth, H = innerHeight, vis = e => e.offsetParent !== null && getComputedStyle(e).visibility !== 'hidden', inScroll = e => e.closest('.rola'), top = ['l-sim', 'pausa'].map(i => document.getElementById(i)).find(e => !e.hidden && (e.id === 'l-sim' || e.offsetParent !== null)) || (document.getElementById('pausa').hidden ? document : document.getElementById('pausa'));
    const btn = Array.from(top.querySelectorAll('button')).filter(vis), box = btn.map(b => b.getBoundingClientRect()), id = b => b.id || b.className + '/' + b.textContent.trim().slice(0, 12);
    btn.forEach((b, i) => { const r = box[i]; if (r.width < 43.5 || r.height < 43.5) out.push(`${id(b)} pequeno ${r.width | 0}x${r.height | 0}`); if (r.left < -0.5 || r.right > W + 0.5) out.push(`${id(b)} sai pelos lados`); if (!inScroll(b) && (r.top < -0.5 || r.bottom > H + 0.5)) out.push(`${id(b)} sai em cima/embaixo`);
      for (let j = i + 1; j < btn.length; j++) { const q = box[j]; if (inScroll(b) !== inScroll(btn[j]) || b.id === 'b-nariz') continue; if (Math.min(r.right, q.right) - Math.max(r.left, q.left) > 1 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 1) out.push(`${id(b)} sobre ${id(btn[j])}`); } });
    for (const e of top.querySelectorAll('h2,h3,p,small,b,span,dt,em')) { if (!vis(e) || e.children.length || !e.textContent.trim() || e.closest('svg')) continue; const r = e.getBoundingClientRect(); if (r.left < -0.5 || r.right > W + 0.5) out.push(`texto cortado: ${e.textContent.slice(0, 20)}`); if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow === 'hidden') out.push(`texto espremido: ${e.textContent.slice(0, 20)}`); const fs = parseFloat(getComputedStyle(e).fontSize); if (fs < 12) out.push(`letra de ${fs}px: ${e.textContent.slice(0, 20)}`); }
    // retângulo real de cada texto: não pode vazar do próprio botão nem encostar em outro texto
    const words = []; for (const e of top.querySelectorAll('#ui *, .caixa *')) { if (!vis(e) || e.closest('svg') || e.closest('.rasga') || (inScroll(e) && (e.getBoundingClientRect().bottom > inScroll(e).getBoundingClientRect().bottom || e.getBoundingClientRect().top < inScroll(e).getBoundingClientRect().top))) continue; for (const n of e.childNodes) { if (n.nodeType !== 3 || !n.data.trim()) continue; const R = document.createRange(); R.selectNodeContents(n); const q = R.getBoundingClientRect(); words.push({ e, s: n.data.trim().slice(0, 18), l: q.left, r: q.right, t: q.top + q.height * 0.2, b: q.bottom - q.height * 0.2 }); } }
    const hits = (a, b) => Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1.5 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 1.5, rect = e => { const q = e.getBoundingClientRect(); return { l: q.left, r: q.right, t: q.top, b: q.bottom }; }, solid = Array.from(top.querySelectorAll('button, .cofre, .furos, #resumo')).filter(e => vis(e) && e.id !== 'b-nariz');
    words.forEach((a, i) => { const own = a.e.closest('.tk-b, button, .cofre, #resumo'); if (own) { const q = rect(own), m = own.id === 'resumo' ? 9 : own.classList.contains('tk-b') ? 6 : 2; if (a.l < q.l + m || a.r > q.r - m) out.push(`"${a.s}" vaza do botão`); } if (a.l < 0 || a.r > W) out.push(`"${a.s}" fora da tela`); for (let j = i + 1; j < words.length; j++) if (hits(a, words[j])) out.push(`"${a.s}" sobre "${words[j].s}"`); for (const s of solid) if (!s.contains(a.e) && !inScroll(s) === !inScroll(a.e) && hits(a, rect(s))) out.push(`"${a.s}" coberto por ${s.id || s.className}`); });
    return Array.from(new Set(out)).map(s => name + ': ' + s);
  }, name); };
  const all = await check('menu'); await g.page.evaluate(() => { document.querySelector('claude-share').hidden = false; }); all.push(...await check('menu com compartilhar'));      // o botão que só existe no link do Claude também tem de caber
  await g.page.evaluate(() => { document.getElementById('b-dev').click(); }); all.push(...(await devFits(g)).map(t => 'painel DEV no menu: ' + t)); await g.page.evaluate(() => { document.getElementById('b-dev').click(); });
  await g.page.evaluate(() => __ccr.ui.openStore()); all.push(...await check('loja')); await g.page.evaluate(() => { document.querySelector('.pacote').click(); }); all.push(...await check('loja, confirmação')); await g.page.evaluate(() => { __ccr.ui.reply(false); __ccr.ui.closeStore(); });
  await g.page.evaluate(() => __ccr.go('GARAGE')); all.push(...await check('garagem')); await g.page.evaluate(() => { __ccr.go('SHOP'); }); all.push(...await check('oficina'));
  for (const l of [9, 19, 29, 30]) { await g.page.evaluate(l => { const d = __ccr.store.data; for (const u in d.levels) d.levels[u] = l; d.calls = Math.min(3, Math.floor(l / 9)); __ccr.ui.refresh(); }, l); all.push(...await check('oficina nível ' + l)); }      // preços de 3 e 4 dígitos, e tudo no máximo
  await g.page.evaluate(() => { const d = __ccr.store.data; for (const u in d.levels) d.levels[u] = u === 'horns' ? 5 : 0; d.calls = 2; __ccr.ui.refresh(); });      // 8 buzinas e o botão do drone na tela
  await g.page.evaluate(() => { __ccr.play(); __until(x => x.state === 'FLYING'); }); all.push(...await check('corrida')); await g.page.evaluate(() => { document.getElementById('b-dev').click(); }); all.push(...(await devFits(g)).map(t => 'painel DEV na corrida: ' + t)); await g.page.evaluate(() => { document.getElementById('b-dev').click(); });
  const big = () => { const r = __ccr.run; r.maxX = 123450; r.stars = 12345; r.maxAlt = 2383; r.comboBest = 33; r.mult = 5; r.body.y = -23830; __ticks(8); }; await g.page.evaluate(big); all.push(...await check('corrida com números grandes')); await g.page.evaluate(() => __ccr.pause(true)); all.push(...await check('pausa'));
  await g.page.evaluate(() => { __ccr.pause(false); __ccr.run.finish(); __ticks(400); }); assert.strictEqual(await state(g.page), 'SHOP'); assert.deepStrictEqual(await g.page.evaluate(() => ['r-dist', 'r-alt', 'r-combo', 'r-est'].map(i => document.getElementById(i).textContent.length)), [6, 5, 2, 6]); all.push(...await check('fim')); assert.deepStrictEqual(all, []); assert.deepStrictEqual(g.errors, []);
});

/* ================= loja, save e som ================= */
test('garagem: sem estrelas não compra; com estrelas compra, equipa e desconta', async () => {
  const g = await open({ save: JSON.stringify({ stars: 149, runs: 1 }) }); await press(g, '#b-garagem'); await press(g, '.moto[data-id=patins]'); await press(g, '#b-veiculo'); let d = await g.page.evaluate(() => __ccr.store.data); assert.deepStrictEqual([d.stars, d.vehicle, d.owned.length], [149, 'skate', 1]); assert(/Faltam 1 /.test(await g.page.locator('#aviso').textContent()));
  await g.page.evaluate(() => { __ccr.store.data.stars = 150; __ccr.ui.refresh(); }); await press(g, '#b-veiculo'); d = await g.page.evaluate(() => __ccr.store.data); assert.deepStrictEqual([d.stars, d.vehicle, d.owned], [0, 'patins', ['skate', 'patins']]); await press(g, '#b-veiculo'); assert.strictEqual(await state(g.page), 'LAUNCH'); assert.strictEqual(await g.page.evaluate(() => __ccr.run.veh.id), 'patins');
});
test('oficina: cartas e estrelas sobem os níveis, diamantes abrem os patamares, até o 30, e tudo fica salvo', async () => {
  const cards = { wheels: 999, horns: 999, bounce: 999, aero: 999, drone: 999 };
  const g = await open({ save: JSON.stringify({ evo: true, stars: 99999, gems: 99, cards, runs: 1 }) }), r = await g.page.evaluate(() => {
    const G = __ccr, d = G.store.data, out = []; G.go('SHOP');
    for (const u of CCR.UPGRADES) for (let l = 0; l < 31; l++) { const n = G.store.upgradeNeed(u.id), before = [d.stars, d.cards[u.id], d.gems], ok = G.ui.buy(u.id); out.push({ id: u.id, l, ok, n, paid: [before[0] - d.stars, before[1] - d.cards[u.id], before[2] - d.gems] }); }
    for (let i = 0; i < 4; i++) G.ui.buy('call'); return out;
  });
  for (const x of r) { assert.strictEqual(x.ok, x.l < 30, x.id + x.l); assert.deepStrictEqual(x.paid, x.n ? [x.n.stars, x.n.cards, x.n.gems] : [0, 0, 0], x.id + x.l); if (x.n) { assert.strictEqual(x.n.big, [9, 19, 29].includes(x.l)); assert.strictEqual(x.n.gems > 0, x.n.big); assert.strictEqual(x.n.cards > 0, !x.n.big); } }
  await g.page.reload(); await g.page.waitForFunction(() => window.__ccr && __ccr.state === 'MENU'); const d = await g.page.evaluate(() => __ccr.store.data); assert.deepStrictEqual(Object.values(d.levels), [30, 30, 30, 30, 30]); assert.strictEqual(d.calls, 3); assert.strictEqual(d.gems, 99 - 5 * 18); assert.deepStrictEqual(g.errors, []);
});
test('oficina: sem carta ou sem diamante não compra nem gasta; o patamar fica dourado e o saldo aparece', async () => {
  const g = await open({ save: JSON.stringify({ evo: true, stars: 5000, gems: 2, levels: { horns: 9 }, cards: { wheels: 1 }, runs: 1 }) });
  await g.page.evaluate(() => __ccr.go('SHOP')); await g.page.waitForTimeout(400);
  const r = await g.page.evaluate(() => { const G = __ccr, d = G.store.data; return { a: G.ui.buy('wheels'), b: G.ui.buy('horns'), stars: d.stars, gold: document.querySelectorAll('.item.patamar').length, text: document.querySelector('.item.patamar .cartas em').textContent, gems: document.querySelector('#oficina .gemas').textContent, bar: document.querySelector('.item .cartas em').textContent }; });
  assert.deepStrictEqual([r.a, r.b, r.stars, r.gold, r.gems, r.bar], [false, false, 5000, 1, '2', '1/2 cartas']); assert(r.text.includes('2/3 diamantes'), r.text); assert.deepStrictEqual(g.errors, []);
});
test('save antigo: os níveis comprados viram níveis novos sem perder força, com cartas e diamantes de boas-vindas', async () => {
  const g = await open({ save: JSON.stringify({ runs: 3, levels: { wheels: 5, horns: 2, bounce: 1 } }) }); const d = await g.page.evaluate(() => [__ccr.store.data, CCR.powers(__ccr.store.data.levels)]);
  assert.deepStrictEqual([d[0].levels.wheels, d[0].levels.aero, d[0].gems, d[0].cards.horns], [30, 0, 3, 4]); assert(d[1].wheels === 5 && d[1].horns >= 2 && d[1].horns < 3 && d[1].bounce >= 1); assert.deepStrictEqual(g.errors, []);
});
test('fim da corrida: o resumo mostra os números certos, grava recorde e guarda as estrelas uma vez só', async () => {
  const g = await open({ save: JSON.stringify({ stars: 10, runs: 1, best: { distance: 5 } }) }), r = await g.page.evaluate(() => { const G = __ccr; G.play(); __until(x => x.state === 'FLYING'); __until((x, r) => r.over, 60000); const s = G.run.summary(); __ticks(600); const t = id => +document.getElementById(id).textContent.replace(/\./g, ''); return { s, st: G.state, d: t('r-dist'), a: t('r-alt'), c: t('r-combo'), e: t('r-est'), title: document.getElementById('o-titulo').textContent, data: G.store.data, purse: document.querySelector('#oficina .saldo').textContent }; });
  assert.strictEqual(r.st, 'SHOP'); assert.deepStrictEqual([r.d, r.a, r.c, r.e], [r.s.distance, r.s.altitude, r.s.combo, r.s.stars]); assert.strictEqual(r.title, 'Novo recorde!'); assert.strictEqual(r.data.stars, 10 + r.s.stars); assert.strictEqual(r.data.best.distance, r.s.distance); assert.strictEqual(+r.purse.replace(/\./g, ''), r.data.stars);
});
test('save: corrompido ou adulterado não quebra; incompleto aproveita o que presta', async () => {
  for (const [raw, want] of [['{lixo', { stars: 0, vehicle: 'skate' }], ['null', { stars: 0 }], ['[1,2]', { stars: 0 }], ['{"stars":"abc","levels":{"horns":99,"wheels":-4},"vehicle":"foguete","owned":["ufo"],"calls":50}', { stars: 0, vehicle: 'skate', calls: 3 }], ['{"stars":77,"char":"palhaca"}', { stars: 77, char: 'palhaca', vehicle: 'skate' }]]) {
    const g = await open({ save: raw }), d = await g.page.evaluate(() => { __ccr.play(); __ticks(30); return __ccr.store.data; }); for (const k in want) assert.strictEqual(d[k], want[k], `${raw}: ${k}`); if (/99/.test(raw)) assert.deepStrictEqual([d.levels.horns, d.levels.wheels], [30, 0]); assert.deepStrictEqual(g.errors, []); await g.ctx.close();
  }
});
test('save: sem localStorage o jogo funciona igual', async () => {
  const b = await open(), page = await b.ctx.newPage(), err = []; page.on('pageerror', e => err.push(e.message)); await page.addInitScript(() => { window.__pauseLoop = true; Object.defineProperty(window, 'localStorage', { get() { throw new Error('bloqueado'); } }); });
  await page.goto('file://' + path.join(WWW, 'index.html')); await page.waitForFunction(() => window.__ccr && __ccr.state === 'MENU'); const s = await page.evaluate(() => { __ccr.store.earn(200); const ok = __ccr.store.buyUpgrade('wheels'); __ccr.play(); __ccr.tick(1 / 60); return [ok, __ccr.state, __ccr.store.persistent]; }); assert.deepStrictEqual(s, [true, 'LAUNCH', false]); assert.deepStrictEqual(err, []);
});
test('save: sair ou recarregar no meio da corrida não perde as estrelas pegas', async () => {
  const g = await open({ save: JSON.stringify({ stars: 5, runs: 2 }) }); await g.page.evaluate(() => { __ccr.play(); __until(x => x.state === 'FLYING'); __ccr.run.stars = 40; }); await g.page.reload(); await g.page.waitForFunction(() => window.__ccr && __ccr.state === 'MENU'); assert.strictEqual(await g.page.evaluate(() => __ccr.store.data.stars), 45);
});
test('som: o botão de mudo está em todas as telas e a escolha fica salva', async () => {
  const g = await open({ save: RICH }), shown = () => g.page.evaluate(() => Array.from(document.querySelectorAll('.mudo')).filter(b => b.offsetParent !== null).length);
  for (const act of ['0', '__ccr.go("GARAGE")', '__ccr.go("SHOP")', '__ccr.play()', '__until(g => g.state === "FLYING")', '(__ccr.run.callDrone(), 1)', '__ccr.pause(true)']) { await g.page.evaluate(act); assert(await shown() >= 1, 'sem botão de som depois de ' + act); }
  await press(g, '#pausa .mudo'); assert.strictEqual(await g.page.evaluate(() => __ccr.store.data.mute && __ccr.sound.muted), true); await g.page.reload(); await g.page.waitForFunction(() => window.__ccr && __ccr.state === 'MENU'); assert.strictEqual(await g.page.evaluate(() => __ccr.sound.muted), true); assert.strictEqual(await g.page.locator('#menu .mudo').getAttribute('aria-label'), 'Ligar o som');
});

/* ================= pausa, teclado, memória ================= */
test('pausa: congela o mundo; esconder a aba também pausa', async () => {
  const g = await open(); await flying(g); const pos = () => g.page.evaluate(() => { __ticks(30); return [__ccr.run.body.x, __ccr.run.t]; }); await press(g, '#b-pausa'); assert.deepStrictEqual(await pos(), await pos()); await press(g, '#b-continuar'); const a = await pos(), b = await pos(); assert(b[0] !== a[0]);
  await g.page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); assert.deepStrictEqual(await g.page.evaluate(() => [__ccr.paused, document.getElementById('pausa').hidden]), [true, false]); await press(g, '#b-sair'); assert.strictEqual(await state(g.page), 'MENU');
});
test('teclado: dá para jogar inteiro sem tocar na tela', async () => {
  const g = await open({ save: JSON.stringify({ runs: 3 }) }), k = g.page.keyboard; await k.press('Tab'); await g.page.locator('#b-jogar').focus(); await k.press('Enter'); assert.strictEqual(await state(g.page), 'LAUNCH'); await k.press('ArrowRight'); assert(await g.page.evaluate(() => __ccr.run.body.vx) > 50);
  await g.page.evaluate(() => { __until(x => x.state === 'FLYING'); __ccr.run.drone.wait = 1e9; __ccr.run.refill = () => {}; }); await k.press('ArrowUp'); await g.page.waitForTimeout(80); assert.strictEqual(await g.page.evaluate(() => __ccr.run.charges), 4); await k.press('Escape'); assert(await g.page.evaluate(() => __ccr.paused)); await k.press('p'); assert(!await g.page.evaluate(() => __ccr.paused)); await k.press('m'); assert(await g.page.evaluate(() => __ccr.sound.muted));
});
test('reinício: 100 corridas seguidas não acumulam memória, nós nem ouvintes', async () => {
  const g = await open({ save: RICH }); await g.cdp.send('Performance.enable'); const read = async () => { await g.cdp.send('HeapProfiler.collectGarbage'); const m = {}; for (const x of (await g.cdp.send('Performance.getMetrics')).metrics) m[x.name] = x.value; return m; };
  const batch = n => g.page.evaluate(n => { const t = []; for (let i = 0; i < n; i++) { const a = performance.now(); __ccr.play(); t.push(performance.now() - a); __until((x, r) => r.t > 4 + i % 5, 700); __ccr.run.stars += 3; if (i % 4 === 0) { __ccr.run.finish(); __ticks(120); __ccr.draw(); } } return Math.max(...t); }, n);
  await batch(12); const a = await read(), slow = await batch(100), b = await read();
  assert(slow < 250, 'reinício lento: ' + slow); assert(b.JSHeapUsedSize - a.JSHeapUsedSize < 1.5e6, `memória ${(a.JSHeapUsedSize / 1e6).toFixed(1)} -> ${(b.JSHeapUsedSize / 1e6).toFixed(1)} MB`); assert(b.Nodes - a.Nodes < 40, `nós ${a.Nodes} -> ${b.Nodes}`); assert(b.JSEventListeners - a.JSEventListeners < 10, `ouvintes ${a.JSEventListeners} -> ${b.JSEventListeners}`); assert.deepStrictEqual(g.errors, []);
});
test('desempenho: regras e comandos de desenho gastam uma fração do quadro', async () => {
  const g = await open({ save: RICH }), r = await g.page.evaluate(() => { const G = __ccr, t = []; G.play(); for (let i = 0; i < 1500; i++) { if (G.run.phase === 'LAUNCH' && i % 9 === 0) G.run.tap(); if (i === 700) { G.run.calls = 1; G.run.callDrone(); } const a = performance.now(); G.tick(1 / 60); G.draw(); t.push(performance.now() - a); if (i % 30 === 0) G.ctx.getImageData(0, 0, 1, 1); } t.sort((a, b) => a - b); return [t[750], t[1425]]; }); assert(r[0] < 5 && r[1] < 12, `mediana ${r[0].toFixed(1)} ms, p95 ${r[1].toFixed(1)} ms`);
}, { solo: true });
test('desempenho: aparelho lento baixa a resolução em segundos; engasgo isolado e limite de 30 quadros, não', async () => {
  const g = await open({ save: RICH }), r = await g.page.evaluate(() => {
    const G = __ccr, full = G.canvas.width * G.canvas.height, feed = (cost, sec) => { let t = 0; while (t < sec) { const d = cost(t); G.watch(d); t += d; } return G.step; }, reset = () => { G.setStep(0); Object.assign(G.perf, { n: 0, sum: 0, before: 0, tried: false }); };
    const area = () => G.canvas.width * G.canvas.height / full, out = {};
    out.lento = feed(() => 0.008 + 0.06 * area(), 6); reset();
    out.medio = feed(() => 0.004 + 0.02 * area(), 6); reset();
    out.trinta = [feed(() => 1 / 30, 1.5), feed(() => 1 / 30, 12)]; reset();
    let n = 0; out.engasgo = feed(() => (++n % 40 === 0 ? 0.25 : 1 / 60), 12); return out;
  });
  assert.strictEqual(r.lento, 3); assert(r.medio >= 1 && r.medio <= 2, 'médio: ' + r.medio); assert.deepStrictEqual(r.trinta, [1, 0]); assert.strictEqual(r.engasgo, 0);
});
test('ao vivo: com o laço de quadros de verdade, riscos de verdade levam da ladeira ao voo', async () => {
  const g = await open({ live: true, save: RICH }); await press(g, '#b-jogar'); const t0 = Date.now();
  while (Date.now() - t0 < 25000 && await state(g.page) === 'LAUNCH') { await g.swipe(90, 500, 230, 495, 5); await g.page.waitForTimeout(120); }
  assert.strictEqual(await state(g.page), 'FLYING'); await g.page.waitForTimeout(250); const boosts = () => g.page.evaluate(() => __ccr.run.boosts), n = await boosts(); await g.swipe(120, 500, 220, 420, 5); await g.page.waitForTimeout(80); assert.strictEqual(await boosts(), n + 1);
  const ran = await g.page.evaluate(() => new Promise(ok => { const t = __ccr.t; let n = 0; const f = () => { if (++n < 20) requestAnimationFrame(f); else ok(__ccr.t - t); }; requestAnimationFrame(f); })); assert(ran > 0.1, 'o laço parou'); assert.deepStrictEqual(g.errors, []);
}, { solo: true });

test('câmera: nos saltos médios o contorno das colinas continua na tela e o zoom só abre de vez perto do espaço', async () => {
  const g = await open({ w: 393, h: 780, save: JSON.stringify({ runs: 3 }) }); await flying(g);
  const r = await g.page.evaluate(() => {
    const out = [], r = __ccr.run, w = r.world, v = __ccr.view; r.drone.wait = 1e9; r.goldDone = true; w.airWait = w.skyWait = w.sosWait = w.ticketWait = 1e9; while (w.items.length) w.drop(w.items.length - 1); w.cursor = w.waveX = 1e9;
    for (const alt of [300, 600, 1000, 6000, 10500]) { let vis = 0; for (let i = 0; i < 150; i++) { r.body.place(8000 + i * 10, -alt); r.body.vx = 600; r.body.vy = 0; r.body.touchT = 1; __ticks(1); } const T = w.terrain; for (let x = v.left; x < v.right; x += 20) if (T.base(x) < v.bottom) vis++; out.push([vis * 20 / (v.right - v.left), v.z / v.z0, (r.body.y - v.top) / (v.bottom - v.top)]); } return out;
  });
  for (let i = 0; i < 3; i++) assert(r[i][0] > 0.85, 'chão fora da tela: ' + r[i]); for (const q of r) assert(q[2] > 0.15 && q[2] < 0.8, 'piloto fora do quadro: ' + q);
  assert(r[0][1] >= r[1][1] && r[1][1] >= r[2][1] && r[2][1] > r[4][1], JSON.stringify(r)); assert.deepStrictEqual(g.errors, []);
});
test('botão de acelerar: transparente, segura o gás, mostra o fôlego e só aparece na corrida', async () => {
  const g = await open({ save: JSON.stringify({ runs: 3 }), w: 844, h: 390 }), p = g.page; assert(await p.locator('#b-gas').isHidden(), 'no menu fica escondido');
  await flying(g); await p.evaluate(() => { const r = __ccr.run; r.goldDone = true; r.world.airWait = r.world.skyWait = 1e9; });
  assert(await p.locator('#b-gas').isVisible()); const b = await p.locator('#b-gas').boundingBox(); assert(b.width >= 44 && b.height >= 44);
  assert(Number(await p.$eval('#b-gas', e => getComputedStyle(e).opacity)) < 1, 'transparente quando solto');
  await g.touch('touchStart', [[b.x + 40, b.y + 40]]); assert(await p.evaluate(() => { __ticks(30); return __ccr.run.gas; }), 'o botão não segurou o gás');
  await p.evaluate(() => { __ticks(30); }); assert(Number(await p.$eval('#b-gas', e => e.style.getPropertyValue('--f'))) < 100 || await p.evaluate(() => __ccr.run.fuel) >= 6, 'o anel acompanha o fôlego');
  await g.touch('touchEnd', []); assert.strictEqual(await p.evaluate(() => { __ticks(2); return __ccr.run.gas; }), false); assert.deepStrictEqual(g.errors, []);
});
