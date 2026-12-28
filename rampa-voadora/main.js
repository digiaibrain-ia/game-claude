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

/* Toque: por enquanto só mede início/duração da pressão (a carga de lançamento
   de verdade, usando essa duração, entra na Fase B). */
function pressStart(e) { game.input.pressing = true; game.input.pressStart = game.time; e.preventDefault(); }
function pressEnd(e) {
  if (game.input.pressing) { game.input.pressDur = game.time - game.input.pressStart; game.input.pressing = false; }
  e.preventDefault();
}
canvas.addEventListener('pointerdown', pressStart, { passive: false });
window.addEventListener('pointerup', pressEnd, { passive: false });

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!window.__pauseLoop) game.update(dt);
  renderer.render(game);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
