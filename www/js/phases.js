/* phases.js — o que já está liberado em cada partida e o respiro entre os grandes momentos. Só regras.

   O jogo passa a lista pronta para run.start({ phase }). Sem essa lista (testes das mecânicas antigas), tudo
   fica ligado. Para trazer uma mecânica de volta, basta pôr o nome dela numa etapa de CCR.PHASES.tiers;
   para desligar, tirar de lá. Nenhuma foi apagada. */
(function (root) {
  'use strict';
  const CCR = root.CCR, P = CCR.PHASES;

  /* Etapa (0 a 3) de quem está na partida de número `n`. */
  function tierOf(n) { let t = 0; P.tiers.forEach((q, i) => { if (n >= q.run) t = i; }); return t; }
  /* A lista do que vale até a etapa `t`. */
  function make(t, galaxy) {
    const f = { tier: t, breath: P.breath }; for (let i = 0; i <= t; i++) for (const k of P.tiers[i].on) f[k] = true;
    f.galaxy = !!galaxy; return f;
  }
  /* q: { runs: partidas já terminadas, best: recorde em metros, mode: 'tudo' | 'inicio' | '' } */
  function of(q) {
    if (q.mode === 'tudo') return make(P.tiers.length - 1, true);
    if (q.mode === 'inicio') return make(0, false);
    const t = tierOf((q.runs || 0) + 1); return make(t, t === P.tiers.length - 1 && (q.best || 0) >= P.galaxyAt);
  }
  /* Aceita a corrida, o mundo ou nada. */
  const on = (w, k) => !w.feat || !!w.feat[k];
  /* Novidades que entram exatamente na partida `n`, ou ''. */
  function news(n) { const t = P.tiers.find(q => q.run === n); return t && n > 1 ? t.news : ''; }

  /* Já deu tempo de respirar? `extra`: segundos até o próximo grande momento chegar. */
  const calm = (run, extra) => !run.feat || run.t + (extra || 0) - run.bigT >= run.feat.breath;
  /* Sem brinquedo grande logo adiante: dá para chamar o vento ou o drone. */
  const clear = run => calm(run) && (!run.feat || !run.world.items.some(it => it.on && P.big[it.k] && it.x > run.body.x - 100 && it.x - run.body.x < P.look[0]));
  /* Enquanto um grande momento acontece, o relógio do respiro recomeça. */
  function step(run) {
    const d = run.drone.mode, h = run.held, w = run.sky && run.sky.s === 'on' ? run.sky : null;
    if ((h && P.big[h.k]) || (w && (w.live || Math.abs(w.x - run.body.x) < 2600)) || run.gold || d === 'cross' || d === 'lift' || d === 'call' || run.phase === 'SPACE_PINBALL') run.bigT = run.t;
  }
  /* Um brinquedo grande da pista, ainda fora da tela, que chegaria cedo demais: sai do caminho. */
  function early(run, it) {
    if (!run.feat || !P.big[it.k] || it.air || it.gold) return false;
    const gap = it.x - run.body.x; return gap > P.look[0] && gap < P.look[1] && !calm(run, gap / Math.max(400, run.body.vx));
  }

  CCR.phases = { of, make, tierOf, on, news, calm, clear, step, early };
})(typeof globalThis !== 'undefined' ? globalThis : window);
