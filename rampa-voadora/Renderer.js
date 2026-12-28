'use strict';
/* Renderer.js — desenho 2D estilo "caderno quadriculado": fundo claro, grade fina,
   traços pretos grossos e destaques em laranja/dourado. Sem imagens externas. */

const PAPER = '#faf6ec';
const GRID = 'rgba(40,40,60,0.08)';
const INK = '#1a1a1a';
const GOLD = '#e0a438';
const GOLD_FILL = 'rgba(224,164,56,0.28)';
const GRID_STEP = 40;

class Renderer2D {
  constructor(canvas) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = 1;
    this.w = 0; this.h = 0;
  }

  /* Redimensiona o canvas pro tamanho em CSS pixels dado, respeitando a densidade da tela. */
  resize(cssW, cssH) {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.cv.width = Math.round(cssW * this.dpr);
    this.cv.height = Math.round(cssH * this.dpr);
    this.cv.style.width = cssW + 'px';
    this.cv.style.height = cssH + 'px';
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.w = cssW; this.h = cssH;
  }

  render(game) {
    const { ctx, w, h } = this;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = PAPER; ctx.fillRect(0, 0, w, h);
    this.drawGrid();

    ctx.save();
    ctx.translate(w * 0.32 - game.camera.x, h * 0.45 - game.camera.y);
    this.drawTerrain(game.terrain);
    this.drawCharacter(game.character);
    ctx.restore();

    this.drawHud(game);
  }

  drawHud(game) {
    const { ctx, w, h } = this;
    const r = game.run;
    const distM = Math.round(r.maxDistanceM || 0);

    ctx.textAlign = 'left'; ctx.fillStyle = INK; ctx.font = '16px sans-serif';
    ctx.fillText('Distância: ' + distM + ' m', 14, 26);

    if (r.state === 'charging') {
      const bx = 14, by = 38, bw = 150, bh = 14;
      ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(bx, by, bw, bh);
      ctx.fillStyle = GOLD; ctx.fillRect(bx + 2, by + 2, (bw - 4) * r.charge, bh - 4);
    }

    ctx.textAlign = 'center';
    if (r.state === 'ready') {
      ctx.font = '16px sans-serif';
      ctx.fillText('toque e segure pra carregar a rampa', w / 2, h * 0.5);
    }
    if (r.state === 'ended') {
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText('Fim de rodada — ' + distM + ' m', w / 2, h * 0.2);
      ctx.font = '16px sans-serif';
      ctx.fillText('toque pra tentar de novo', w / 2, h * 0.2 + 26);
    }
  }

  drawGrid() {
    const { ctx, w, h } = this;
    ctx.strokeStyle = GRID; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= w; x += GRID_STEP) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
    for (let y = 0; y <= h; y += GRID_STEP) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.stroke();
  }

  drawTerrain(terrain) {
    const { ctx } = this;
    if (!terrain.length) return;
    const last = terrain[terrain.length - 1];
    ctx.beginPath();
    ctx.moveTo(terrain[0].x, terrain[0].y);
    for (let i = 1; i < terrain.length; i++) ctx.lineTo(terrain[i].x, terrain[i].y);
    ctx.lineTo(last.x, last.y + 400);
    ctx.lineTo(terrain[0].x, terrain[0].y + 400);
    ctx.closePath();
    ctx.fillStyle = GOLD_FILL; ctx.fill();

    ctx.beginPath();
    ctx.moveTo(terrain[0].x, terrain[0].y);
    for (let i = 1; i < terrain.length; i++) ctx.lineTo(terrain[i].x, terrain[i].y);
    ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.stroke();
  }

  /* Boneco palito sentado no carrinho, parado no início da rampa (sem física ainda). */
  drawCharacter(ch) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(ch.x, ch.y);
    ctx.rotate(ch.angle);

    // carrinho: dois eixos (rodas) + chassi
    ctx.strokeStyle = INK; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-16, 10); ctx.lineTo(16, 10); ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.beginPath(); ctx.arc(-12, 12, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(12, 12, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // boneco palito: cabeça, tronco, braço e perna dobrada (sentado)
    ctx.beginPath(); ctx.arc(0, -26, 7, 0, Math.PI * 2); ctx.stroke(); // cabeça
    ctx.beginPath(); ctx.moveTo(0, -19); ctx.lineTo(0, -2); ctx.stroke(); // tronco
    ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(10, -6); ctx.stroke(); // braço (segurando o carrinho)
    ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(-10, 2); ctx.lineTo(-14, 10); ctx.stroke(); // perna
    ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(10, 2); ctx.lineTo(14, 10); ctx.stroke();   // outra perna

    ctx.restore();
  }
}
