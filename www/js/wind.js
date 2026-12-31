/* wind.js — o vento do começo da pista. Só regras (roda também no Node); o desenho está em wind-art.js.

   Nos primeiros 2 km há uma faixa de vento acima da pista: ela empurra o palhaço de volta para o chão
   e para a frente. Fura a faixa quem sai do canhão, do globo ou da Monga, quem risca longo e dourado
   para cima, ou quem chega muito rápido. Acima dela, ou depois dos 2 km, não há vento. */
(function (root) {
  'use strict';
  const CCR = root.CCR, W = CCR.CFG.WIND;
  const { rng } = CCR.math;

  /* Um fenômeno de circo por corrida, e o que ele arrasta. */
  const KINDS = [
    { name: 'TORNADO DE PIPOCA', color: '#ffd23a', things: ['corn', 'barrel', 'pin', 'tent'] },
    { name: 'CICLONE ALGODÃO-DOCE', color: '#ff7ab8', things: ['cotton', 'icecream', 'balloon', 'hat'] },
    { name: 'FRENTE FRIA DE PICOLÉ', color: '#8fdcff', things: ['popsicle', 'icecream', 'float', 'hat'] },
    { name: 'VENTANIA DO PICADEIRO', color: '#ff8a1f', things: ['tent', 'hat', 'hoop', 'ticket'] },
    { name: 'MONÇÃO DE BOLHAS', color: '#35d0c0', things: ['bubble', 'icecream', 'float', 'balloon'] },
    { name: 'TEMPESTADE DE CONFETE', color: '#b98cff', things: ['confetti', 'tent', 'pin', 'ticket'] }
  ];
  const BIG = { cannon: 1, globe: 1, booth: 1 };            // saídas que têm força para furar

  /* Sorteio à parte: não muda o resto da pista. */
  function start(run, seed) {
    run.wind = run.first ? null : KINDS[rng(seed ^ 0x317D).int(0, KINDS.length - 1)];   // a primeira corrida, de aprender, não tem vento
    run.passT = 0; run.windT = 0; run.windSaid = false; run.windIn = false; run.pierced = false;
  }
  function held(run) { if (BIG[run.held.k]) run.passT = W.pass; }
  function boosted(run, k, gold, dy) { if (gold && dy < 0 && k >= W.long) run.passT = W.pass; }

  function step(run, h) {
    if (!run.wind) return;
    const b = run.body, alt = -b.y;
    run.passT -= h; run.windT += h;
    const inside = b.x > 0 && b.x < W.end && alt > W.lo && alt < W.hi;
    if (!inside) { run.windIn = false; run.pierced = false; return; }
    if (b.speed > W.fast) run.passT = Math.max(run.passT, W.pass);      // quem chega embalado não é segurado no meio do caminho
    if (run.passT > 0) {                                       // furou
      if (!run.pierced && b.vy < 0) { run.pierced = true; run.emit('wind-pass', b.x, b.y); }
      return;
    }
    if (!run.windIn) { run.windIn = true; run.emit('wind', b.x, b.y, run.wind); }
    const deep = Math.min(1, (alt - W.lo) / 300);              // a borda é macia
    b.vy += W.down * deep * h;
    if (b.vx < W.vmax) b.vx += W.push * h;
    b.vy += Math.sin(run.windT * 17) * W.shake * h; b.w += Math.sin(run.windT * 11) * 5 * h;      // turbulência
  }

  /* No trecho do vento o drone automático não passa (o chamado e o de socorro passam). */
  const holds = run => !!run.wind && run.body.x < W.end;
  CCR.wind = { KINDS, start, step, held, boosted, holds };
})(typeof globalThis !== 'undefined' ? globalThis : window);
