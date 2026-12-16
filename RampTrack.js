'use strict';
/* RampTrack.js — rampas e trilhos com física 1D (marco B1).
   Na rampa a bola anda ao longo de um caminho (polilinha) com altura z em cada vértice.
   Aceleração ao longo do caminho = gravidade da mesa projetada na direção do caminho
                                  - gravidade vertical na subida (z) - atrito de rolamento - arrasto.
   - Entrada por uma "porta" (segmento): a bola que a cruza no sentido de "dir" cai no trilho no ponto mais
     próximo e segue para a frente; o funil guarda mais velocidade quanto mais a bola já vem na direção da rampa.
   - Bola lenta sobe, para e desce de volta: sai pelo começo do trilho (rollback).
   - Trechos encadeados (next); desvio (diverter) alterna o próximo trecho a cada passagem.
   - Trecho com "loop": devagar demais na parte de cima, a bola cai (fica no ar e pousa na mesa).
   - Saída num ponto alto: a bola sai voando (no ar) e pousa adiante. */

const GZ = 1000;                     // gravidade vertical (px/s²): subida/descida em z e voo da bola
const TRACK = {
  mu: 40,                            // atrito de rolamento (px/s²)
  kd: 0.00015,                       // arrasto (px/s² por (px/s)²)
  stallV: 4, stallT: 0.4, push: 60,  // anti-encalhe num trecho plano: empurrão para a frente
  rollbackCool: 0.35,                // tempo sem poder reentrar depois de descer de volta
  funnelMin: 0.8, funnelMax: 1.0     // fração da velocidade que sobra no funil (de lado .. já alinhada)
};

/* Um trecho: polilinha com comprimentos acumulados e altura por vértice */
class TrackPath {
  constructor(pts, z) {
    this.pts = pts;
    this.z = z || pts.map(() => 0);
    this.cum = [0];
    for (let i = 1; i < pts.length; i++) {
      this.cum.push(this.cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    }
    this.len = this.cum[this.cum.length - 1];
  }
  /* [índice do segmento, fração 0..1] para a distância s */
  locate(s) {
    const n = this.pts.length - 1;
    if (s <= 0) return [0, 0];
    if (s >= this.len) return [n - 1, 1];
    let i = 0;
    while (i < n - 1 && this.cum[i + 1] < s) i++;
    const L = this.cum[i + 1] - this.cum[i];
    return [i, L > 0 ? (s - this.cum[i]) / L : 0];
  }
  pos(s) {
    const [i, t] = this.locate(s), p = this.pts[i], q = this.pts[i + 1];
    return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  }
  tan(s) {
    const [i] = this.locate(s), p = this.pts[i], q = this.pts[i + 1];
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    return [(q[0] - p[0]) / L, (q[1] - p[1]) / L];
  }
  zAt(s) { const [i, t] = this.locate(s); return this.z[i] + (this.z[i + 1] - this.z[i]) * t; }
  slopeZ(s) { const [i] = this.locate(s), L = (this.cum[i + 1] - this.cum[i]) || 1; return (this.z[i + 1] - this.z[i]) / L; }
  /* Distância s do ponto do trecho mais próximo de (x,y) */
  nearest(x, y) {
    let best = 0, bd = Infinity;
    for (let i = 0; i < this.pts.length - 1; i++) {
      const p = this.pts[i], q = this.pts[i + 1], c = closestOnSegment(x, y, p[0], p[1], q[0], q[1]);
      const d = Math.hypot(x - c.x, y - c.y);
      if (d < bd) { bd = d; best = this.cum[i] + c.t * (this.cum[i + 1] - this.cum[i]); }
    }
    return best;
  }
}

class Track {
  constructor(def) {
    this.id = def.id;
    this.name = def.name || def.id;
    this.mouth = def.mouth || null;           // { a:[x,y], b:[x,y], dir:[dx,dy] } — porta de entrada
    this.start = def.start || 'main';
    this.segs = {};
    for (const k of Object.keys(def.segs)) {
      const d = def.segs[k], p = new TrackPath(d.pts, d.z);
      p.key = k; p.next = d.next || null; p.loop = d.loop || null; p.award = d.award || 0; p.label = d.label || null;
      this.segs[k] = p;
    }
    this.diverter = def.diverter ? { at: def.diverter.at, options: def.diverter.options.slice(), idx: 0, flash: 0 } : null;
  }

  /* Próximo trecho depois do fim de "key". O desvio alterna a opção a cada passagem para a frente. */
  route(key) {
    const d = this.diverter;
    if (d && d.at === key) {
      const k = d.options[d.idx];
      d.idx = (d.idx + 1) % d.options.length;
      d.flash = 1;
      return k;
    }
    return this.segs[key].next;
  }

  /* A bola (no chão) cruzou a porta no sentido "dir"? Então cai no trilho no ponto mais próximo e segue
     para a frente com a velocidade que sobra no funil. */
  tryEnter(b) {
    const m = this.mouth;
    if (!m || b.air || b.z > 0 || (b.trackCool || 0) > 0) return false;
    if (!segCross(b.px, b.py, b.x, b.y, m.a[0], m.a[1], m.b[0], m.b[1])) return false;
    const sp = Math.hypot(b.vx, b.vy);
    if (sp < 1 || b.vx * m.dir[0] + b.vy * m.dir[1] <= 0) return false;
    const seg = this.segs[this.start], s = seg.nearest(b.x, b.y);
    /* "along" mede o quanto a bola já vem na direção que a porta aceita (m.dir), não a direção da subida:
       a maioria das bolas cruza a porta caindo na diagonal (indo para a direita e para baixo), e usar a
       tangente da subida (quase vertical) tratava isso quase sempre como "de lado", perdendo força demais. */
    const along = Math.max(0, (b.vx * m.dir[0] + b.vy * m.dir[1]) / sp);     // 1 = já vem bem na direção da porta
    this.place(b, this.start, s, sp * (TRACK.funnelMin + (TRACK.funnelMax - TRACK.funnelMin) * along));
    return true;
  }

  /* Coloca a bola num trecho (entrada normal e testes) */
  place(b, key, s, v) {
    b.track = { track: this, seg: key, s, v, stack: [], stallT: 0, paid: {} };
    b.air = false; b.vz = 0;
    this.sync(b);
  }

  sync(b) {
    const st = b.track, seg = this.segs[st.seg], p = seg.pos(st.s), t = seg.tan(st.s);
    b.px = b.x = p[0]; b.py = b.y = p[1];
    b.z = seg.zAt(st.s);
    b.vx = t[0] * st.v; b.vy = t[1] * st.v;
  }

  /* Um sub-step. on(evento) é chamado para: 'seg' (passou para outro trecho), 'complete' (saiu pelo fim),
     'rollback' (voltou e saiu pela entrada), 'falloff' (caiu do loop). */
  step(b, h, on) {
    const st = b.track;
    let seg = this.segs[st.seg];
    const t = seg.tan(st.s);
    let a = PHYS.g * t[1] - GZ * seg.slopeZ(st.s);
    const fr = TRACK.mu + TRACK.kd * st.v * st.v;
    if (Math.abs(st.v) > TRACK.stallV) a -= Math.sign(st.v) * fr;
    else if (Math.abs(a) <= TRACK.mu) a = 0;              // atrito estático segura a bola num trecho plano
    st.v += a * h;
    if (a === 0 && Math.abs(st.v) <= TRACK.stallV) {      // anti-encalhe
      st.stallT += h;
      if (st.stallT > TRACK.stallT) { st.v = TRACK.push; st.stallT = 0; }
    } else st.stallT = 0;
    st.s += st.v * h;

    while (st.s > seg.len) {                              // passou do fim do trecho
      const over = st.s - seg.len, done = seg;
      const nk = this.route(st.seg);
      if (!nk) { this.release(b, 'complete', done, on); return; }
      st.stack.push(st.seg);
      st.seg = nk; seg = this.segs[nk]; st.s = over;
      if (on) on({ type: 'seg', from: done.key, to: nk, track: this, paid: st.paid });
    }
    while (st.s < 0) {                                    // voltou além do começo do trecho
      if (!st.stack.length) { this.release(b, 'rollback', seg, on); return; }
      const pk = st.stack.pop();
      seg = this.segs[pk]; st.seg = pk; st.s += seg.len;
    }
    const L = seg.loop;
    if (L && Math.abs(st.v) < L.minV && st.s >= L.from * seg.len && st.s <= L.to * seg.len) {
      this.release(b, 'falloff', seg, on); return;
    }
    this.sync(b);
  }

  /* Solta a bola da rampa. Num ponto alto ela sai voando (z > 0) e pousa adiante. */
  release(b, type, seg, on) {
    const st = b.track;
    const s = type === 'complete' ? seg.len : type === 'rollback' ? 0 : st.s;
    const p = seg.pos(s), t = seg.tan(s), z = seg.zAt(s);
    b.track = null;
    b.px = b.x = p[0]; b.py = b.y = p[1];
    b.vx = t[0] * st.v; b.vy = t[1] * st.v;
    if (z > 0.5) { b.air = true; b.z = z; b.vz = type === 'falloff' ? 0 : st.v * seg.slopeZ(s); }
    else { b.air = false; b.z = 0; b.vz = 0; }
    b.trackCool = type === 'rollback' ? TRACK.rollbackCool : 0.2;
    if (on) on({ type, seg: seg.key, track: this, paid: st.paid });
  }
}
