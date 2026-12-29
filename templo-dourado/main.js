'use strict';
/* main.js — laço principal e entrada (toque, mouse, teclado).
   Mira: toque/arraste e solte para atirar. Durante a jogada: lado esquerdo/direito = palhetas
   independentes; uma faixa central (toque único) aciona as duas ao mesmo tempo. */
const canvas = document.getElementById('c');
const audio = new AudioSynth();
const game = new Game(audio);
const view = new Renderer25D(canvas, game);
window.__game = game;           // ganchos para testes automatizados (tests/)
window.__view = view;

const pointers = new Map();     // pointerId -> { mode: 'aim' | 'flip', side: 'L' | 'R' }

function recountFlip() {
  let l = 0, r = 0;
  pointers.forEach(p => {
    if (p.mode !== 'flip') return;
    if (p.side === 'C') { l++; r++; } else if (p.side === 'L') l++; else r++;
  });
  game.ptrL = l; game.ptrR = r;
}

function handleDevTap(clientX, clientY) {
  const raw = view.toRaw(clientX, clientY);
  const action = view.devHitTest(raw[0], raw[1]);
  if (action == null) return false;
  if (action === 'toggle') game.devOpen = true;
  else if (action === 'close' || action === 'outside') game.devOpen = false;
  else if (action === 'prev') game.devGoToLevel(game.levelIdx - 1);
  else if (action === 'next') game.devGoToLevel(game.levelIdx + 1);
  else if (action === 'win') { game.devWinLevel(); game.devOpen = false; }
  else if (action === 'coins') game.devAddCoins(1000);
  else if (action === 'infinite') game.devToggleInfiniteBalls();
  return true;
}

function handleTiltTap(clientX, clientY) {
  const raw = view.toRaw(clientX, clientY);
  if (view.tiltHitTest(raw[0], raw[1]) !== 'tilt') return false;
  game.nudge();
  return true;
}

canvas.addEventListener('pointerdown', e => {
  e.preventDefault();
  audio.resume();
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignora */ }
  if (handleDevTap(e.clientX, e.clientY)) return;      // botão/painel DEV: nunca mira nem aciona palheta
  if (handleTiltTap(e.clientX, e.clientY)) return;     // botão TILT: empurrão, nunca aciona palheta
  const p = view.toLogical(e.clientX, e.clientY);
  if (game.state !== 'aim' && game.state !== 'play') { game.tap(); return; }
  if (game.state === 'aim') {
    game.setAim(p[0], p[1]);
    pointers.set(e.pointerId, { mode: 'aim' });
  } else {
    const band = TABLE.W * 0.22;                        // faixa central: um só toque aciona as duas palhetas
    const center = Math.abs(p[0] - TABLE.W / 2) < band / 2;
    pointers.set(e.pointerId, { mode: 'flip', side: center ? 'C' : (p[0] < TABLE.W / 2 ? 'L' : 'R') });
    recountFlip();
  }
});

canvas.addEventListener('pointermove', e => {
  if (game.state !== 'aim') return;
  const p = view.toLogical(e.clientX, e.clientY);
  if (e.pointerType === 'mouse' || pointers.has(e.pointerId)) game.setAim(p[0], p[1]);
});

function release(e) {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  pointers.delete(e.pointerId);
  if (p.mode === 'aim' && e.type === 'pointerup') game.fire();   // soltar o dedo atira
  recountFlip();
}
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);
canvas.addEventListener('contextmenu', e => e.preventDefault());

addEventListener('keydown', e => {
  if (e.repeat) return;
  audio.resume();
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') game.keyL = true;
  else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') game.keyR = true;
  else if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowDown') {
    e.preventDefault();
    if (game.state === 'aim') game.fire(); else game.tap();
  }
});
addEventListener('keyup', e => {
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') game.keyL = false;
  else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') game.keyR = false;
});

let last = performance.now();
function frame(now) {
  const dt = (now - last) / 1000; last = now;
  if (!window.__pauseLoop) game.update(dt);   // nos testes o tempo é avançado à mão (determinístico)
  view.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
