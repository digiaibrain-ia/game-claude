'use strict';
/* dev.test.js — modo DEV no jogo de verdade: robô, velocidades, trajetórias e ajuste. */
const assert = require('assert'), { open } = require('./helpers');
const SAVE = JSON.stringify({ stars: 77, runs: 5, best: { distance: 100, altitude: 50, combo: 1, stars: 5 }, levels: { horns: 2 } });
const click = (g, s) => g.page.evaluate(s => document.querySelector(s).click(), s);

test('DEV: o robô joga várias partidas sozinho e não mexe no progresso de quem joga', async () => {
  const g = await open({ save: SAVE, gifts: true }); await g.page.evaluate(() => { __ccr.ui.el.bau.hidden = true; }); const b = await g.page.locator('#b-dev').boundingBox(); await g.tap(b.x + b.width / 2, b.y + b.height / 2); assert.strictEqual(await g.page.evaluate(() => __ccr.dev.open), true, 'toque não abriu');
  const before = await g.page.evaluate(() => JSON.stringify(__ccr.store.data)); await click(g, '[data-d=auto]');
  const r = await g.page.evaluate(() => { const G = __ccr, seen = new Set(); let n = 0; while (G.dev.data.runs.length < 4 && n++ < 60000) { G.tick(1 / 60); seen.add(G.state); if (n % 900 === 0) G.draw(); } return { n: G.dev.data.runs.length, seen: Array.from(seen).sort(), boosts: G.run.boosts, robot: G.robot }; });
  assert.strictEqual(r.n, 4); assert.deepStrictEqual(r.seen, ['DRONE_ASCENT', 'FLYING', 'LAUNCH', 'SPACE_PINBALL'], 'saiu da corrida entre as partidas'); assert.strictEqual(r.robot, true);
  await click(g, '[data-d=auto]'); assert.deepStrictEqual(await g.page.evaluate(() => [__ccr.state, __ccr.robot]), ['MENU', false]); assert.strictEqual(await g.page.evaluate(() => JSON.stringify(__ccr.store.data)), before, 'o robô mexeu no progresso');
  await g.page.evaluate(() => { __ccr.play(); __until((x, q) => q.over || q.stars > 5); __ccr.quit(); }); assert(await g.page.evaluate(() => __ccr.store.data.stars) > 77, 'depois do robô, a pessoa voltou a ganhar estrelas'); assert.deepStrictEqual(g.errors, []);
});
test('DEV: 1x, 2x e 4x aceleram a simulação no laço de verdade', async () => {
  const t = {}; for (const v of [1, 4]) { const g = await open({ save: SAVE, live: true }); await click(g, '#b-dev'); await click(g, '[data-d=auto]'); for (let i = 1; i < v; i *= 2) await click(g, '#d-mini [data-m=vel]'); await g.page.waitForTimeout(300); const a = await g.page.evaluate(() => [__ccr.run.t, performance.now()]); await g.page.waitForTimeout(900); const z = await g.page.evaluate(() => [__ccr.run.t, performance.now()]); t[v] = (z[0] - a[0]) / (z[1] - a[1]) * 1000; assert.deepStrictEqual(g.errors, []); await g.ctx.close(); }
  assert(t[4] > t[1] * 2.5, JSON.stringify(t));
}, { solo: true });
test('DEV: trajetórias guardadas entre visitas e desenhadas no cenário', async () => {
  const g = await open({ save: SAVE }); await g.page.evaluate(() => { const T = CCR.telemetry, path = [], G = __ccr; for (let i = 0; i < 200; i++) path.push(i * 6, -Math.round(40 + 30 * Math.sin(i / 6))); const r = { v: 2, bot: true, d: 1000, a: 90, s: 5, t: 40, dead: 0.1, kinds: 5, pick: 0.5, sp: 0, con: 0, seen: { star: 9 }, got: { star: 4 }, off: {}, path, loss: [130, -3], peak: [120, -90] }; T.save({ on: true, lines: true, runs: [r, r, r], tune: { ring: { freq: 1.7 } } }); }); await g.page.reload(); await g.page.waitForFunction(() => window.__ccr && __ccr.state === 'MENU');
  const s = await g.page.evaluate(() => { const G = __ccr; G.play(); __until(x => x.state === 'FLYING'); G.run.body.place(1250, -500); G.cam.snap = true; G.tick(1 / 60); const c = G.canvas, shot = () => { G.draw(); return c.getContext('2d').getImageData(0, 0, c.width, c.height).data; }, a = shot(); G.dev.data.lines = false; const b = shot(); let diff = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) diff++; return { diff: diff / (a.length / 4), n: G.dev.data.runs.length, ring: CCR.tuning.ring.freq, zones: G.dev.zones.length, used: G.run.world.tune.ring.freq }; });
  assert(s.diff > 0.01, 'nada desenhado: ' + s.diff); assert.deepStrictEqual([s.n, s.ring, s.used, s.zones], [3, 1.7, 1.7, 1]); assert.deepStrictEqual(g.errors, []);
});
test('DEV: medições estragadas no aparelho não derrubam o jogo', async () => {
  for (const bad of ['{', 'null', '[1]', '{"on":true,"lines":true,"runs":[null,3,{"path":"x"},{"path":[1,null,"a"],"loss":[5]}],"tune":{"horn":7}}']) { const g = await open({ save: SAVE }); await g.page.evaluate(b => localStorage.setItem('clown-chaos-rider:dev', b), bad); await g.page.reload(); await g.page.waitForFunction(() => window.__ccr && __ccr.state === 'MENU'); await g.page.evaluate(() => { __ccr.play(); __ticks(30); __ccr.draw(); document.getElementById('b-dev').click(); }); assert.deepStrictEqual(g.errors, [], bad); await g.ctx.close(); }
});
test('DEV: sem partidas, explica o que fazer; com partidas, compara, aplica ou mantém, e volta ao padrão', async () => {
  const g = await open({ save: SAVE }); await click(g, '#b-dev'); assert.deepStrictEqual(await g.page.$$eval('#dev button', l => l.filter(b => b.offsetParent).map(b => b.textContent.trim()).filter(Boolean)), ['Fase completa', 'Partida 1', 'Testar', 'Relatório', 'Mais'], 'dois modos de teste e três botões à vista'); assert(/Toque em Testar/.test(await g.page.evaluate(() => document.querySelector('.d-diz').textContent)));
  const r = await g.page.evaluate(() => {
    const D = __ccr.dev, bad = CCR.cleanTuning({ horn: { freq: 0.5, dy: 220 }, cannon: { freq: 0.5, dy: 220 }, trapeze: { freq: 0.5, dy: -220 }, ring: { freq: 0.5, dy: 220 }, constel: { freq: 0.5, alt: 13400 } }); CCR.tuning = bad;      // começa de um posicionamento ruim de propósito
    const t = new CCR.telemetry.Trial([bad], [1, 2, 3, 4, 5, 6], { gifts: true }); while (!t.done) t.work(50); D.data.runs = t.res[0]; D.refresh(); document.querySelector('[data-d=aplica]').click(); const busy = document.querySelector('[data-d=auto]').disabled; let n = 0; while (D.work(40)) n++;
    return { busy, n, kept: D.result.kept, before: D.result.before.fun, after: D.result.after.fun, say: document.querySelector('.d-diz').textContent, moved: JSON.stringify(CCR.tuning) !== JSON.stringify(bad), saved: JSON.parse(localStorage.getItem('clown-chaos-rider:dev')).tune, runs: D.data.runs.length };
  });
  assert(r.busy && r.n > 3, JSON.stringify(r)); assert.strictEqual(r.moved, !r.kept); if (!r.kept) { assert(r.after > r.before); assert(/melhorei/.test(r.say) && r.saved, r.say); } else assert(/nada mudou/.test(r.say)); assert(r.runs >= 6);
  await click(g, '[data-d=exporta]'); const text = await g.page.evaluate(() => document.querySelector('.d-texto').value); for (const w of ['Distância Média', 'Altitude Média', 'Taxa de Coleta', 'Índice de Diversão', 'Posicionamento em uso']) assert(text.includes(w), w);
  await click(g, '[data-d=padrao]'); assert.deepStrictEqual(await g.page.evaluate(() => [JSON.stringify(CCR.tuning) === JSON.stringify(CCR.cleanTuning(null)), __ccr.dev.data.runs.length]), [true, 0]); assert.deepStrictEqual(g.errors, []);
});
test('DEV: com CCR.DEV = false não há botão nem painel, e o jogo roda igual', async () => {
  const g = await open({ save: SAVE }); await g.page.addInitScript(() => { let c; Object.defineProperty(window, 'CCR', { configurable: true, get: () => c, set: v => { c = v; Object.defineProperty(v, 'DEV', { configurable: true, get: () => false, set() {} }); } }); }); await g.page.reload(); await g.page.waitForFunction(() => window.__ccr && __ccr.state === 'MENU');
  assert.deepStrictEqual(await g.page.evaluate(() => { __ccr.play(); __until(x => x.state === 'SHOP', 60000); __ccr.draw(); return [document.getElementById('b-dev'), document.getElementById('dev'), __ccr.dev, __ccr.state]; }), [null, null, null, 'SHOP']); assert.deepStrictEqual(g.errors, []);
});
test('DEV: com o robô ligado há sempre um "parar" à vista, que já entrega o relatório', async () => {
  const g = await open({ save: SAVE });
  const seen = s => g.page.locator(s).isVisible();
  await click(g, '#b-dev'); await click(g, '[data-d=auto]'); assert.deepStrictEqual([await seen('#dev'), await seen('#b-parar'), await seen('#b-pausa'), await seen('#b-dev')], [false, true, false, false], 'ao ligar, só a barrinha');
  await click(g, '#d-mini [data-m=vel]'); assert.strictEqual(await g.page.evaluate(() => __ccr.dev.speed), 2);
  await click(g, '#d-mini [data-m=abre]'); assert.deepStrictEqual([await seen('#dev'), await seen('#d-mini')], [true, false]); assert.strictEqual(await g.page.evaluate(() => document.querySelector('[data-d=auto]').textContent), 'Parar e gerar relatório'); await click(g, '[data-d=fecha]');
  await g.page.evaluate(() => { __until((x, r) => r.t > 8); });
  const b = await g.page.locator('#b-parar').boundingBox(); assert(b.height >= 44); await g.tap(b.x + b.width / 2, b.y + b.height / 2);
  const s = await g.page.evaluate(() => ({ st: __ccr.state, robot: __ccr.robot, open: __ccr.dev.open, text: document.querySelector('.d-texto').value, seen: !document.querySelector('.d-texto').hidden, max: __ccr.dev.data.max.d }));
  assert.deepStrictEqual([s.st, s.robot, s.open, s.seen], ['MENU', false, true, true]); assert(s.max > 10, 'marca ' + s.max); assert(/Maior distância do robô: [1-9]/.test(s.text) && /Maior altitude do robô/.test(s.text), s.text);
  assert.strictEqual(await g.page.locator('#b-parar').isVisible(), false); assert.deepStrictEqual(g.errors, []);
});
test('DEV: a janela e a barrinha se arrastam, não saem da tela e lembram o lugar', async () => {
  const g = await open({ save: SAVE }), p = g.page, box = s => p.locator(s).boundingBox();
  const drag = async (s, x, y) => { const b = await box(s); await p.mouse.move(b.x + Math.min(12, b.width / 2), b.y + b.height / 2); await p.mouse.down(); await p.mouse.move(x, y, { steps: 5 }); await p.mouse.up(); };
  await click(g, '#b-dev'); const a = await box('#dev'); await drag('#dev .d-pega', 40, 120); const b = await box('#dev'); assert(b.y < a.y - 100, `não subiu: ${a.y} -> ${b.y}`);
  await drag('#dev .d-pega', 2000, -500); const c = await box('#dev'), v = p.viewportSize(); assert(c.x >= 0 && c.y >= 0 && c.x + c.width <= v.width + 1, 'saiu da tela ' + JSON.stringify(c));
  await click(g, '[data-d=auto]'); const m = await box('#d-mini'); await drag('#d-mini .d-pega', 20, 200); const n = await box('#d-mini'); assert(n.y < m.y - 100, 'barrinha não moveu'); assert.strictEqual(await p.evaluate(() => __ccr.robot), true, 'arrastar não pode parar o robô');
  await p.reload(); await p.waitForFunction(() => window.__ccr && __ccr.state === 'MENU'); await click(g, '#b-dev'); const d = await box('#dev'); assert(Math.abs(d.y - c.y) < 40, `esqueceu o lugar: ${c.y} -> ${d.y}`); assert.deepStrictEqual(g.errors, []);
});

test('testador: pergunta o nome na primeira visita, guarda e assina os logs', async () => {
  const g = await open({ ask: true }); await g.page.locator('#testador').waitFor({ state: 'visible' });
  await g.page.locator('#t-nome').click(); await g.page.keyboard.type('  Bia  M '); await click(g, '#b-t-salvar');
  assert.strictEqual(await g.page.evaluate(() => [__ccr.store.data.tester, __ccr.store.data.mute].join()), 'Bia M,false', 'a tecla m não pode tirar o som');
  await g.page.reload(); await g.page.waitForFunction(() => window.__ccr && __ccr.state === 'MENU'); assert(await g.page.locator('#testador').isHidden());
  await click(g, '#b-testador'); assert.strictEqual(await g.page.locator('#t-nome').inputValue(), 'Bia M'); await click(g, '#b-t-pular');
  const ids = await g.page.evaluate(() => ['Bia M', ' josé da  silva', 'Ana Lúcia', '', '!!!'].map(CCR.playerId)); assert.deepStrictEqual(ids, ['idJogadorBiaM', 'idJogadorJoseDaSilva', 'idJogadorAnaLucia', 'idJogadorSemNome', 'idJogadorSemNome']);
  await click(g, '#b-testador'); assert.strictEqual(await g.page.locator('#t-id').textContent(), 'idJogadorBiaM'); await click(g, '#t-log'); const text = await g.page.locator('#t-texto').inputValue();
  for (const s of ['ID: idJogadorBiaM', 'Jogador: Bia M', 'Partidas:']) assert(text.includes(s), s + ' | ' + text); assert.strictEqual(await g.page.locator('#t-zap, #t-abre').count(), 0); assert.deepStrictEqual(g.errors, []);
});
test('jogador: numa tela baixa o painel e o quadro rolam com o dedo', async () => {
  const g = await open({ w: 375, h: 560, save: JSON.stringify({ tester: 'Vivi', asked: true }) }); await click(g, '#b-testador'); await click(g, '#t-ver');
  const r = await g.page.evaluate(() => ['#testador .caixa', '#t-lista', '#t-log'].map(s => { const e = document.querySelector(s), ev = new Event('touchmove', { bubbles: true, cancelable: true }); Object.defineProperty(ev, 'touches', { value: [{}] }); e.dispatchEvent(ev); return ev.defaultPrevented; }));
  assert.deepStrictEqual(r, [false, false, false], 'o arrastar está bloqueado'); assert(await g.page.evaluate(() => { const c = document.querySelector('#testador .caixa'); c.scrollTop = 9999; return c.scrollTop > 0 && document.querySelector('#b-t-pular').getBoundingClientRect().bottom <= innerHeight; }), 'o fim do painel não aparece');
});
test('jogador: cada pessoa tem o seu log; apagar pede dois toques e não toca no dos outros', async () => {
  const g = await open({ save: SAVE }), who = async n => { await click(g, '#b-testador'); await g.page.locator('#t-nome').fill(n); await click(g, '#b-t-salvar'); };
  const ride = () => g.page.evaluate(() => { __ccr.play(); __until((x, r) => r.t > 3); __ccr.quit(); });
  await who('Rui'); await ride(); await ride(); await who('Bia'); await ride(); await click(g, '#b-testador');
  assert.strictEqual(await g.page.locator('#t-quantas').textContent(), '1 partida gravada'); await click(g, '#t-apaga'); assert.strictEqual(await g.page.evaluate(() => __ccr.dev.log.runs.length), 3); await click(g, '#t-apaga');
  assert.deepStrictEqual(await g.page.evaluate(() => __ccr.dev.log.runs.map(r => r.id)), ['idJogadorRui', 'idJogadorRui']);
  await click(g, '#b-t-pular'); await click(g, '#b-dev'); await click(g, '[data-d=exporta]'); const t = await g.page.locator('#dev textarea').inputValue(); assert(t.includes('ID: DEV') && !t.includes('Bia'), t); assert.deepStrictEqual(g.errors, []);
});
test('DEV: sem o robô a velocidade fica presa em 1x; gravando, o selo REC fica quieto, só de enfeite', async () => {
  const g = await open({ save: SAVE }); await click(g, '#b-dev');
  assert.deepStrictEqual(await g.page.$$eval('#dev [data-v]', l => l.map(b => b.disabled)), [true, true, true]);
  await click(g, '[data-d=auto]'); await click(g, '#d-mini [data-m=vel]'); await click(g, '#b-parar'); assert.strictEqual(await g.page.evaluate(() => __ccr.dev.speed), 1);
  assert.strictEqual(await g.page.evaluate(() => __ccr.dev.log.on), true, 'a gravação deve vir ligada'); await click(g, '#t-grava'); assert(await g.page.evaluate(() => !__ccr.dev.log.on)); assert(await g.page.locator('#rec').isHidden(), 'desligado, o selo some'); await click(g, '#t-grava'); assert(await g.page.locator('#rec').isVisible()); assert.strictEqual(await g.page.$eval('#rec', e => getComputedStyle(e).animationName), 'none', 'não pode piscar');
  await click(g, '[data-d=fecha]'); await g.page.evaluate(() => __ccr.play()); assert.strictEqual(await g.page.$eval('#rec', e => getComputedStyle(e).pointerEvents), 'none', 'o selo não é botão'); assert.deepStrictEqual(g.errors, []);
});
test('log do WhatsApp: veículos, buzinas e zonas de queda das partidas gravadas', () => {
  const { CCR } = require('./robo'); const p = new CCR.PlayLog(); p.runs = [{ veiculo: 'bmx', d: 320, a: 40, c: { riscos: 3 } }, { veiculo: 'pogo', d: 900, a: 12, c: { riscos: 1, 'riscos sem buzina': 2 } }];
  const t = p.zap({ tester: 'Rui', vehicle: 'pogo', runs: 9, best: { distance: 700, altitude: 90 } });
  for (const s of ['ID: idJogadorRui', 'Pula-Pula de Mola', 'Partidas: 9 no total, 2 gravadas', 'Distância máx: 900 m', 'Altitude máx: 90 m', 'Uso de buzinas: 4 (média 2,0', '0-500 m: 1, 500-1000 m: 1']) assert(t.includes(s), s + ' | ' + t);
});
