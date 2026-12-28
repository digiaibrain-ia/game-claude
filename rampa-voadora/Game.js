'use strict';
/* Game.js — estado do jogo. Nesta fase (A) só guarda terreno, câmera e o personagem
   parado no começo da rampa; update(dt) ainda não tem física, só avança o relógio. */

class Game {
  constructor(opts) {
    const o = opts || {};
    this.seed = o.seed || 1;
    this.terrain = genTerrain(this.seed);
    this.camera = { x: 0, y: 0 };
    this.time = 0;

    const start = this.terrain[0];
    this.character = { x: start.x, y: start.y, angle: this.rampAngle() };

    // reservado pra Fase B (carga da rampa de lançamento): só registra início/duração do toque por enquanto
    this.input = { pressing: false, pressStart: 0, pressDur: 0 };
  }

  /* Ângulo da rampa de lançamento, pelos dois primeiros pontos do terreno. */
  rampAngle() {
    const a = this.terrain[0], b = this.terrain[1];
    return Math.atan2(b.y - a.y, b.x - a.x);
  }

  update(dt) {
    this.time += dt;
  }
}
