'use strict';
/* som.test.js — grava cada som em memória (OfflineAudioContext) e mede. Não substitui ouvir,
   mas pega som mudo, estourado, que não acaba ou que não muda quando deveria. */
const assert = require('assert'), { open } = require('./helpers');
let page = null;
const lab = () => page || (page = open().then(async g => {
  await g.page.evaluate(() => {
    const S = 22050;
    /* Grava fn(som) e devolve pico, volume, duração e, se pedido, o tom em cada instante. */
    window.__rec = async (fn, at, muted) => {
      const c = new OfflineAudioContext(1, S * 3.2, S), s = new CCR.Sound(); s.muted = !!muted; s.attach(c); s.shift = 0.05; fn(s); const d = (await c.startRendering()).getChannelData(0);
      let peak = 0, last = 0, bad = 0, e = 0; for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v !== v) bad++; if (v > peak) peak = v; if (v > 0.004) last = i; if (i > S * 0.05 && i < S * 0.55) e += v * v; }
      const tone = t => { const n = 1100, o = Math.round(t * S), P = []; for (let f = 40; f < 6000; f *= 1.025) { const k = 2 * Math.cos(2 * Math.PI * f / S); let a = 0, b = 0; for (let i = 0; i < n; i++) { const x = d[o + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n)) + k * a - b; b = a; a = x; } P.push([f, a * a + b * b - k * a * b]); } const sum = P.reduce((q, p) => q + p[1], 0) || 1, top = P.filter(p => p[0] > 500), bass = P.filter(p => p[0] < 260); return { whine: top.reduce((q, p) => q + p[0] * p[1], 0) / (top.reduce((q, p) => q + p[1], 0) || 1), hum: bass.reduce((q, p) => (p[1] > q[1] ? p : q))[0], peak: P.reduce((q, p) => (p[1] > q[1] ? p : q))[0], center: P.reduce((q, p) => q + p[0] * p[1], 0) / sum, low: P.filter(p => p[0] < 260).reduce((q, p) => q + p[1], 0) / sum, high: P.filter(p => p[0] > 500).reduce((q, p) => q + p[1], 0) / sum }; };
      const vol = (a, b) => { let q = 0; const i0 = Math.round(a * S), i1 = Math.round(b * S); for (let i = i0; i < i1; i++) q += d[i] * d[i]; return Math.sqrt(q / (i1 - i0)); };
      return { peak, dur: last / S - 0.05, bad, rms: Math.sqrt(e / (S * 0.5)), tones: (at || []).map(tone), vols: (at || []).map(t => vol(t, t + 0.05)) };
    };
    window.__loop = o => s => { s.sinceTune = 1; s.tune(0.1, Object.assign({ veh: 'skate', speed: 0, ground: false, air: 0, fire: 0, drone: 0, droneV: 0, pan: 0, hold: false, meter: 0 }, o)); };
  }); return g.page;
}));
const rec = async (body, at, muted) => (await lab()).evaluate(([b, at, m]) => __rec(new Function('s', b), at, m), [body, at, muted]);
const SHOTS = { bonk: 's.bonk()', gust: 's.gust()', siren: 's.siren()', comet: 's.comet()', 'hole-in': 's.hole()', 'hole-out': 's.hole(true)', swirl: 's.swirl()', plug: 's.plug()', choke: 's.choke()', corn: 's.corn()', rattle: 's.rattle()', ouch: 's.ouch()', snap: 's.snap()', fuse: 's.fuse()', cannon: 's.cannon()', swing: 's.swing()', fling: 's.fling()', flame: 's.flame()', tent: 's.tent(1900)', moo: 's.moo()', roar: 's.roar()', boing: 's.boing()', link: 's.link(.5)', constel: 's.constel()', honk: 's.honk(1,0)', boost: 's.boost(.7,-.7)', empty: 's.empty()', push: 's.push(.8)', perfect: 's.perfect()', hop: 's.hop()', launch: 's.launch(1500)', ramp: 's.ramp()', cone: 's.cone()', crash: 's.crash()', mud: 's.mud()', hydrant: 's.hydrant()', tramp: 's.tramp(1500)', barrel: 's.barrel()', land: 's.land(700,true)', landBody: 's.land(900,false)', flip: 's.flip(2)', star: 's.star(4,false)', gold: 's.star(10,true)', refill: 's.refill()', planet: "s.planet(3,'marte')", planet12: "s.planet(12,'jupiter')", mult: 's.mult(5)', reentry: 's.reentry()', droneNear: 's.droneNear()', grab: 's.grab()', boom: 's.boom()', firework: 's.firework(0)', stop: 's.stop()', fanfare: 's.fanfare()', count: 's.count(.5)', stamp: 's.stamp()', tap: 's.tap()', back: 's.back()', deny: 's.deny()', punch: 's.punch(2)', unlockRide: 's.unlockRide()', go: 's.go()' };

test('som: todos os efeitos soam, não estouram e terminam', async () => {
  const out = []; for (const k in SHOTS) { const r = await rec(SHOTS[k]); if (r.bad) out.push(k + ': número inválido'); if (r.peak < 0.03) out.push(`${k}: mudo (${r.peak.toFixed(3)})`); if (r.peak > 1) out.push(`${k}: estourado (${r.peak.toFixed(2)})`); if (r.dur < 0.03 || r.dur > 2.9) out.push(`${k}: dura ${r.dur.toFixed(2)} s`); } assert.deepStrictEqual(out, []);
});
test('som: a buzina escorrega de tom (pitch bend) e muda com a direção do risco', async () => {
  const r = await rec('s.honk(1,0)', [0.055, 0.13, 0.36]); assert(r.tones[1].center !== r.tones[0].center && Math.abs(r.tones[2].center / r.tones[1].center - 1) > 0.12, JSON.stringify(r.tones.map(t => t.center | 0)));
  const f = async d => (await (await lab()).evaluate(async d => { let q = 0; for (let i = 0; i < 6; i++) q += (await __rec(s => s.honk(0, d), [0.16])).tones[0].center; return q / 6; }, d)); assert(await f(-1) > await f(1) * 1.15, 'para cima deveria ser mais agudo');
});
test('som: rodinhas sobem de tom com a velocidade, em todos os veículos, e calam no ar', async () => {
  const p = await lab(); for (const veh of ['skate', 'patins', 'monociclo', 'bmx', 'snowboard']) { const at = v => p.evaluate(([veh, v]) => __rec(__loop({ veh, speed: v, ground: true }), [1, 1.2, 1.4]), [veh, v]), slow = await at(350), fast = await at(1600), c = r => r.tones.reduce((q, t) => q + t.center, 0) / 3; assert(c(fast) > c(slow) * 1.25, `${veh}: ${c(slow) | 0} -> ${c(fast) | 0} Hz`); assert(fast.rms > 0.01 && fast.peak < 0.9, `${veh} volume ${fast.rms}`); }
  const air = await p.evaluate(() => __rec(__loop({ speed: 900, ground: false, air: 0 }), [1])); assert(air.rms < 0.004, 'barulho de roda no ar');
});
test('som: drone tem grave e agudo ao mesmo tempo, e acelera', async () => {
  const p = await lab(), at = v => p.evaluate(v => __rec(__loop({ drone: 1, droneV: v }), [1, 1.3]), v), a = await at(0.2), z = await at(1); assert(z.tones[0].low > 0.03 && z.tones[0].high > 0.03, `grave ${z.tones[0].low.toFixed(3)} agudo ${z.tones[0].high.toFixed(3)}`); assert(z.tones[0].whine > a.tones[0].whine * 1.2 && z.tones[0].hum > a.tones[0].hum * 1.2, `agudo ${a.tones[0].whine | 0} -> ${z.tones[0].whine | 0}, grave ${a.tones[0].hum | 0} -> ${z.tones[0].hum | 0}`);
});
test('som: planeta soa como sino com eco; estrelas e combos sobem a escala', async () => {
  const r = await rec("s.planet(1,'lua')", [0.1, 1.0, 1.5]); assert(r.dur > 0.9 && r.vols[1] > 0.002, `sem eco: ${r.vols}`); const p = await lab(), f = n => p.evaluate(async n => (await __rec(s => s.star(n, false), [0.06])).tones[0].peak, n); assert(await f(12) > await f(0) * 1.4);
});
test('som: mudo é silêncio de verdade', async () => { for (const k of ['boost', 'barrel', 'fanfare']) assert((await rec(SHOTS[k], [], true)).peak < 0.003, k); const p = await lab(); assert((await p.evaluate(() => __rec(__loop({ speed: 1500, ground: true, drone: 1, droneV: 1 }), [], true))).peak < 0.01); });
test('som: só começa depois do primeiro toque', async () => { const g = await open(); assert.strictEqual(await g.page.evaluate(() => __ccr.sound.ctx), null); const b = await g.page.locator('#menu .mudo').boundingBox(); await g.tap(b.x + 20, b.y + 20); await g.page.waitForTimeout(80); assert.notStrictEqual(await g.page.evaluate(() => __ccr.sound.ctx && __ccr.sound.ctx.state), null); });
test('som: o tiro do canhão é grave; as notas da constelação sobem conforme o desenho enche', async () => {
  const r = await rec('s.cannon()', [0.08, 0.2]); assert(r.tones[1].low > 0.02 && r.dur > 0.5, JSON.stringify(r)); const p = await lab(), f = q => p.evaluate(async q => (await __rec(s => s.link(q), [0.08])).tones[0].peak, q); assert(await f(1) > await f(0.1) * 1.5);
});
