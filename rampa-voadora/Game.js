'use strict';
/* Game.js — estado do jogo: terreno, câmera, personagem e a rodada (game.run), que
   passa pela máquina de estados de Physics.js (ready -> charging -> sliding -> air
   -> roll -> ended). update(dt) delega a física a stepPhysics() e segue a câmera. */

const CAMERA_FOLLOW = 6; // por segundo: quão rápido a câmera alcança o personagem

class Game {
  constructor(opts) {
    const o = opts || {};
    this.seed = o.seed || 1;
    this.terrain = genTerrain(this.seed);
    this.cliffX = this.terrain.cliffX;
    this.landStart = this.terrain.landStart;
    this.camera = { x: 0, y: 0 };
    this.time = 0;

    const start = this.terrain[0];
    this.character = { x: start.x, y: start.y, angle: this.rampAngle() };

    this.run = {
      state: 'ready',       // ready | charging | sliding | air | roll | ended
      charge: 0, peakSwipeSpeed: 0,
      speed: 0, vx: 0, vy: 0, angVel: 0,
      maxDistanceM: 0,
    };
  }

  /* Ângulo da rampa de lançamento, pelos dois primeiros pontos do terreno. */
  rampAngle() {
    const a = this.terrain[0], b = this.terrain[1];
    return Math.atan2(b.y - a.y, b.x - a.x);
  }

  pressStart() { beginSwipe(this); }
  swipeMove(dx, dy, dt) { applySwipe(this, dx, dy, dt); }
  pressEnd() { endSwipe(this); }

  /* Reinicia a rodada. Sem semente explícita, usa a próxima (terreno novo a cada tentativa,
     mas sempre reproduzível a partir da semente original). */
  reset(seed) {
    const s = seed === undefined ? this.seed + 1 : seed;
    Object.assign(this, new Game({ seed: s }));
  }

  update(dt) {
    this.time += dt;
    stepPhysics(this, dt);
    const k = Math.min(1, CAMERA_FOLLOW * dt);
    this.camera.x += (this.character.x - this.camera.x) * k;
    this.camera.y += (this.character.y - this.camera.y) * k;
  }
}
