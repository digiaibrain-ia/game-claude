'use strict';
/* main.js — ponto de entrada: cria o canvas responsivo, o jogo e o laço de desenho.
   window.__pauseLoop pausa o avanço automático do tempo (usado pelos testes). */

const canvas = document.getElementById('cv');
const renderer = new Renderer2D(canvas);
const game = new Game({ seed: window.__seed || 1 });

window.__game = game;          // ganchos para testes automatizados (tests/)
window.__renderer = renderer;

function fitScreen() {
  renderer.resize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', fitScreen);
fitScreen();

/* Toque: risca o dedo na tela pra lançar (a força vem da velocidade do arrasto,
   não de segurar parado) e, com a rodada encerrada, um toque reinicia. */
let drag = null;
function onDown(e) {
  if (game.run.state === 'ready') { game.pressStart(); drag = { x: e.clientX, y: e.clientY, t: performance.now() }; }
  else if (game.run.state === 'ended') game.reset();
  e.preventDefault();
}
function onMove(e) {
  if (!drag) return;
  const now = performance.now();
  const dt = (now - drag.t) / 1000;
  if (dt > 0) game.swipeMove(e.clientX - drag.x, e.clientY - drag.y, dt);
  drag = { x: e.clientX, y: e.clientY, t: now };
}
function onUp(e) { game.pressEnd(); drag = null; e.preventDefault(); }
canvas.addEventListener('pointerdown', onDown, { passive: false });
window.addEventListener('pointermove', onMove, { passive: false });
window.addEventListener('pointerup', onUp, { passive: false });

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!window.__pauseLoop) game.update(dt);
  renderer.render(game);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
