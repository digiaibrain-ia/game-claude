'use strict';
/* Physics.js — mecânica de lançamento, voo, quique e rolamento (Fase B).
   Funções puras que mexem no estado do jogo (game.run, game.character); nada de
   desenho aqui. Máquina de estados em game.run.state:
     ready -> charging -> sliding -> air -> roll -> ended
   (de "air" pode voltar pra "air" algumas vezes: cada quique no chão.)

   O lançamento é por arrasto (risca o dedo na tela e solta — como em Doofus Drop/
   Learn to Fly), não por segurar parado: a força vem da velocidade do arrasto
   (px/s na tela), não do tempo que o dedo fica na tela. */

const GRAVITY = 1800;          // px/s²
const SWIPE_MAX_SPEED = 2500;  // px/s de arrasto na tela que já dá carga máxima
const BASE_SPEED = 150;        // px/s ao soltar com carga ~0
const BOOST_SPEED = 550;       // px/s extra na carga máxima
const RAMP_FRICTION = 0.5;     // atrito ao descer a rampa antes do penhasco
const AIR_DRAG = 0.4;          // arrasto do ar por segundo (reduz vx/vy aos poucos)
const SPIN_BASE = 2.2;         // rad/s de giro no ar (carga mínima)
const SPIN_BOOST = 4.5;        // rad/s extra proporcional à carga
const RESTITUTION = 0.4;       // fração da velocidade de impacto devolvida no quique
const BOUNCE_MIN_SPEED = 90;   // abaixo disso ao tocar o chão, não quica — já rola
const BOUNCE_MIN_VN = 90;      // impacto precisa ser firme o bastante contra o chão pra quicar
const ROLL_FRICTION = 1.4;     // freio ao rolar (proporcional à velocidade)
const STOP_SPEED = 18;         // abaixo disso rolando (chão quase plano), a rodada termina
const METERS_PER_PX = 0.05;

/* Ângulo do terreno (inclinação) num x, por diferença finita. */
function slopeAngle(terrain, x) {
  const eps = 4;
  const y1 = heightAt(terrain, x - eps), y2 = heightAt(terrain, x + eps);
  return Math.atan2(y2 - y1, eps * 2);
}

/* --- entradas do jogador: começar o risco, amostrar o arrasto, soltar --- */
function beginSwipe(game) {
  if (game.run.state !== 'ready') return;
  game.run.state = 'charging';
  game.run.peakSwipeSpeed = 0;
  game.run.charge = 0;
}
/* Chamado a cada movimento do dedo (dx, dy em px na tela, dt em segundos desde a
   última amostra): guarda o pico de velocidade do arrasto — é ele que vira força. */
function applySwipe(game, dx, dy, dt) {
  if (game.run.state !== 'charging' || dt <= 0) return;
  const speed = Math.hypot(dx, dy) / dt;
  game.run.peakSwipeSpeed = Math.max(game.run.peakSwipeSpeed, speed);
  game.run.charge = Math.min(1, game.run.peakSwipeSpeed / SWIPE_MAX_SPEED);
}
function endSwipe(game) {
  if (game.run.state !== 'charging') return;
  game.run.speed = BASE_SPEED + BOOST_SPEED * game.run.charge;
  game.run.state = 'sliding';
}

/* --- passo de física, de acordo com o estado atual --- */
function stepPhysics(game, dt) {
  const r = game.run, ch = game.character, terr = game.terrain;
  switch (r.state) {
    case 'charging':
      return; // a carga sobe por applySwipe(), não com o tempo parado

    case 'sliding': {
      const angle = slopeAngle(terr, ch.x);
      const accel = GRAVITY * Math.sin(angle) - RAMP_FRICTION * r.speed;
      r.speed = Math.max(0, r.speed + accel * dt);
      ch.x += r.speed * Math.cos(angle) * dt;
      ch.y = heightAt(terr, ch.x);
      ch.angle = angle;
      if (ch.x >= game.cliffX) {
        r.vx = r.speed * Math.cos(ch.angle);
        r.vy = r.speed * Math.sin(ch.angle);
        r.angVel = SPIN_BASE + SPIN_BOOST * r.charge;
        r.state = 'air';
      }
      return;
    }

    case 'air': {
      r.vy += GRAVITY * dt;
      const drag = Math.max(0, 1 - AIR_DRAG * dt);
      r.vx *= drag; r.vy *= drag;
      ch.x += r.vx * dt; ch.y += r.vy * dt;
      ch.angle += r.angVel * dt;
      // a face do penhasco (entre cliffX e landStart) é só visual: o personagem passa voando por
      // cima dela sem colidir ali, senão a física trataria aquela parede quase vertical como chão
      // rolável — fora desse vão (inclusive voltando pra trás, rampa adentro) colide normalmente
      if (ch.x <= game.cliffX || ch.x >= game.landStart) {
        const ground = heightAt(terr, ch.x);
        if (ch.y >= ground) { ch.y = ground; landImpact(game); }
      }
      r.maxDistanceM = Math.max(r.maxDistanceM, (ch.x - terr[0].x) * METERS_PER_PX);
      return;
    }

    case 'roll': {
      if (ch.x < game.landStart && ch.x > game.cliffX) {   // rolou de volta até a face do penhasco: cai de novo
        r.angVel = 1.5; r.state = 'air'; return;
      }
      const angle = slopeAngle(terr, ch.x);
      // velocidade com sinal (rola ladeira abaixo mesmo se tiver parado de frente pra uma subida)
      const accel = GRAVITY * Math.sin(angle) - ROLL_FRICTION * r.speed;
      r.speed += accel * dt;
      ch.x += r.speed * Math.cos(angle) * dt;
      ch.y = heightAt(terr, ch.x);
      ch.angle = angle;
      r.maxDistanceM = Math.max(r.maxDistanceM, (ch.x - terr[0].x) * METERS_PER_PX);
      if (Math.abs(r.speed) < STOP_SPEED && Math.abs(angle) < 0.35) r.state = 'ended';
      return;
    }

    default: return; // 'ready' e 'ended': parado, nada pra atualizar
  }
}

/* Chamado quando o personagem toca o chão vindo do ar: decide entre quique e rolamento. */
function landImpact(game) {
  const r = game.run, ch = game.character, terr = game.terrain;
  const angle = slopeAngle(terr, ch.x);
  const speed = Math.hypot(r.vx, r.vy);
  const nx = Math.sin(angle), ny = -Math.cos(angle);    // normal do terreno, apontando pra cima
  const vn = r.vx * nx + r.vy * ny;                      // componente da velocidade contra o chão (negativa = afundando)
  if (speed > BOUNCE_MIN_SPEED && vn < -BOUNCE_MIN_VN) {
    r.vx -= (1 + RESTITUTION) * vn * nx;
    r.vy -= (1 + RESTITUTION) * vn * ny;
    r.angVel *= 0.7;
    // sobe um pouquinho pra não ficar preso dentro do terreno no quadro seguinte
    ch.y -= 0.5;
  } else {
    r.speed = Math.max(0, r.vx * Math.cos(angle) + r.vy * Math.sin(angle));
    ch.angle = angle;
    r.state = 'roll';
  }
}
