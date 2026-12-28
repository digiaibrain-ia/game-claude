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

/* Toque: carrega a rampa (toque rápido ou segura-e-solta) e, com a rodada encerrada,
   toca na tela pra tentar de novo. */
function onDown(e) {
  if (game.run.state === 'ready') game.pressStart();
  else if (game.run.state === 'ended') game.reset();
  e.preventDefault();
}
function onUp(e) { game.pressEnd(); e.preventDefault(); }
canvas.addEventListener('pointerdown', onDown, { passive: false });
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
