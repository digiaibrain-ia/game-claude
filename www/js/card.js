/* card.js — cartão da corrida (imagem 1080 x 1350) e as janelas de compartilhar e de desafio.
   Nada sai do aparelho sozinho: a imagem é feita aqui mesmo e só vai para onde a pessoa mandar. */
(function (root) {
  'use strict';
  const CCR = root.CCR, doc = root.document;
  const { TAU } = CCR.math;
  const { INK, dot, line, outline, rrect, starPath } = CCR.sprites;
  const W = 1080, H = 1350, TITLE = 'Chango, "Arial Black", sans-serif', TEXT = 'Grandstander, sans-serif';
  const RED = '#ff2338', YELLOW = '#ffc629', CREAM = '#fff1d0', PURPLE = '#7a3df0';
  const fmt = n => String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  /* Texto que encolhe até caber na largura. */
  function fit(c, s, x, y, px, max, font, col, edge) {
    do { c.font = font === TEXT ? `800 ${px}px ${TEXT}` : `${px}px ${TITLE}`; px -= 2; } while (px > 16 && c.measureText(s).width > max);
    if (edge) { c.lineWidth = edge; c.strokeStyle = INK; c.lineJoin = 'round'; c.strokeText(s, x, y); }
    c.fillStyle = col; c.fillText(s, x, y);
  }

  /* q: { dist, alt, golds, vehicle, char, record, seal, code, tiers } */
  function paint(q) {
    const cv = doc.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
    c.textAlign = 'center'; c.textBaseline = 'middle';
    // lona de circo em raios, com o chão roxo da pista
    c.fillStyle = '#57b7fb'; c.fillRect(0, 0, W, H); c.save(); c.translate(W / 2, 560); c.fillStyle = '#8bd0ff';
    for (let i = 0; i < 12; i++) { c.rotate(TAU / 12); c.beginPath(); c.moveTo(0, 0); c.lineTo(1200, -160); c.lineTo(1200, 160); c.closePath(); c.fill(); } c.restore();
    c.beginPath(); c.moveTo(0, 730); c.quadraticCurveTo(W / 2, 650, W, 770); c.lineTo(W, H); c.lineTo(0, H); c.closePath(); c.fillStyle = '#4a2468'; c.fill(); c.lineWidth = 16; c.strokeStyle = INK; c.stroke();
    // toldo listrado no alto
    for (let i = 0; i < 12; i++) { const w = W / 12; c.beginPath(); c.moveTo(i * w, 0); c.lineTo((i + 1) * w, 0); c.lineTo((i + 1) * w, 62); c.arc((i + 0.5) * w, 62, w / 2, 0, Math.PI); c.closePath(); c.fillStyle = i % 2 ? CREAM : RED; c.fill(); outline(c, 7); }
    fit(c, 'CLOWN CHAOS RIDER', W / 2, 178, 96, 990, TITLE, YELLOW, 24);
    // palhaço voando no veículo da corrida
    const r = new CCR.sprites.Rider(q.char, q.vehicle); r.tiers = q.tiers; for (let i = 0; i < 40; i++) r.update(1 / 60, { vx: 700, vy: -200, a: -0.22, w: 0, ground: false, mode: 'air', hold: 0, win: true, hot: 0 });
    c.save(); c.translate(W / 2 - 20, 575); c.rotate(-0.22); c.scale(4.3, 4.3); r.draw(c); c.restore();
    for (const [x, y, s, a] of [[150, 470, 46, 0.2], [930, 430, 58, -0.3], [890, 690, 34, 0.4], [205, 690, 30, -0.1]]) { starPath(c, x, y, s, 0.48, a, 5); c.fillStyle = YELLOW; c.fill(); outline(c, 9); }
    if (q.record) { c.save(); c.translate(190, 330); c.rotate(-0.16); rrect(c, -150, -38, 300, 76, 18); c.fillStyle = RED; c.fill(); outline(c, 9); fit(c, 'RECORDE!', 0, 4, 44, 260, TITLE, '#fff'); c.restore(); }
    // distância e as três marcas
    fit(c, fmt(q.dist) + ' m', W / 2, 850, 168, 980, TITLE, '#fff', 32);
    [['Altitude', fmt(q.alt) + ' m'], ['Na mosca', String(q.golds)], ['Chegou de', CCR.vehicle(q.vehicle).name.split(' ')[0]]].forEach(([k, v], i) => {
      const x = 60 + i * 325; rrect(c, x, 962, 310, 132, 26); c.fillStyle = CREAM; c.fill(); outline(c, 9);
      fit(c, k, x + 155, 996, 32, 280, TEXT, '#6b2f63'); fit(c, v, x + 155, 1050, 52, 280, TITLE, INK);
    });
    // selo e código do desafio
    c.save(); c.translate(W / 2, 1156); c.rotate(-0.012); rrect(c, -490, -38, 980, 76, 38); c.fillStyle = PURPLE; c.fill(); outline(c, 9); fit(c, q.seal, 0, 3, 38, 920, TEXT, '#fff'); c.restore();
    fit(c, 'Desafio na mesma pista', W / 2, 1230, 34, 900, TEXT, CREAM); fit(c, q.code, W / 2, 1283, 58, 900, TITLE, YELLOW, 14);
    c.textAlign = 'right'; fit(c, 'v' + CCR.VERSION, W - 24, H - 20, 22, 200, TEXT, '#b99ad0');
    return cv;
  }

  class Card {
    constructor(game) {
      this.g = game; this.el = {}; for (const id of ['cartao', 'k-img', 'k-envia', 'k-baixa', 'k-zap', 'k-copia', 'k-fecha', 'k-nota', 'desafio', 'd-codigo', 'd-ok', 'd-nao', 'd-erro']) this.el[id] = doc.getElementById(id);
      const e = this.el, s = game.sound, on = (id, f) => { e[id].onclick = f; };
      on('k-fecha', () => { s.back(); this.close(); }); on('k-envia', () => this.send()); on('k-copia', () => this.copy());
      on('k-zap', () => { s.tap(); });
      on('d-ok', () => this.enter()); on('d-nao', () => { s.back(); e.desafio.hidden = true; });
      e['d-codigo'].addEventListener('keydown', ev => { if (ev.key === 'Enter') this.enter(); });
    }
    /* Só existe endereço para mandar quando o jogo está publicado numa página própria. */
    get link() {
      const l = root.location; let top = false; try { top = root.top === root; } catch (e) { top = false; }
      return top && /^https?:$/.test(l.protocol) && l.hostname !== 'localhost' ? l.origin + l.pathname : '';
    }
    message(L) { return `Fiz ${fmt(L.s.distance)} m no Clown Chaos Rider! ${L.seal}. Passe de mim na mesma pista: abra o jogo, toque em Desafio e cole esta mensagem. Código: ${L.code}` + (this.link ? `\n${this.link}#d=${L.code}` : ''); }

    open() {
      const g = this.g, L = g.last, e = this.el, d = g.store.data; if (!L) return;
      this.canvas = paint({ dist: L.s.distance, alt: L.s.altitude, golds: L.s.golds, vehicle: L.vehicle, char: d.char, record: L.rec.distance && !L.rec.first && L.s.distance > 0, seal: L.seal, code: L.code, tiers: CCR.tiers ? CCR.tiers(d.levels) : undefined });
      const url = this.canvas.toDataURL('image/png'); e['k-img'].src = url; e['k-img'].alt = `Cartão da corrida: ${fmt(L.s.distance)} metros. ${L.seal}.`;
      this.file = null; try { const raw = root.atob(url.split(',')[1]), u = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) u[i] = raw.charCodeAt(i); this.file = new root.File([u], 'clown-chaos-rider.png', { type: 'image/png' }); } catch (x) { this.file = null; }
      let can = false; try { can = !!(this.file && root.navigator.share && root.navigator.canShare && root.navigator.canShare({ files: [this.file] })); } catch (x) { can = false; }
      const app = !!(root.Capacitor && root.Capacitor.isNativePlatform && root.Capacitor.isNativePlatform());
      let framed = true; try { framed = root.top !== root; } catch (x) { framed = true; }      // dentro de outra página (o link do Claude) o navegador barra o download
      e['k-envia'].hidden = !can; e['k-baixa'].hidden = can || app || framed; e['k-baixa'].href = url; e['k-nota'].textContent = can ? '' : app ? 'Para mandar a imagem, tire um print desta tela.' : framed ? 'Para guardar, segure a imagem ou tire um print.' : 'Também dá para segurar a imagem e salvar.';
      e['k-zap'].href = 'https://wa.me/?text=' + encodeURIComponent(this.message(L)); e.cartao.hidden = false; e.cartao.querySelector('.caixa').scrollTop = 0;
    }
    close() { this.el.cartao.hidden = true; }
    send() { const g = this.g, L = g.last; g.sound.tap(); if (!L || !this.file) return; Promise.resolve(root.navigator.share({ files: [this.file], text: this.message(L) })).catch(e => { if (!e || e.name !== 'AbortError') g.ui.toast('Não deu para compartilhar aqui'); }); }
    copy() {
      const g = this.g, L = g.last; if (!L) return; g.sound.tap(); const t = doc.createElement('textarea'); t.value = this.message(L); t.style.position = 'fixed'; t.style.opacity = '0'; doc.body.appendChild(t); t.select(); t.setSelectionRange(0, t.value.length);
      let ok = false; try { ok = doc.execCommand('copy'); } catch (e) { ok = false; } t.remove(); g.ui.toast(ok ? 'Desafio copiado: é só colar' : 'Código: ' + L.code);
    }

    /* ---------- receber um desafio ---------- */
    ask() { const e = this.el; e['d-codigo'].value = ''; e['d-erro'].textContent = ''; e.desafio.hidden = false; }
    enter() {
      const g = this.g, e = this.el, q = CCR.challenge.decode(e['d-codigo'].value); if (!q) { g.sound.deny(); e['d-erro'].textContent = 'Código não encontrado. Confira as 12 letras.'; return false; }
      e['d-codigo'].blur(); e.desafio.hidden = true; g.sound.go(); g.challenge = q; g.play(); return true;
    }
    /* Jogo aberto pelo link: o código vem no fim do endereço. */
    fromLink() { const m = /#d=([^&]+)/.exec(root.location.hash || ''), q = m && CCR.challenge.decode(m[1]); if (q) { this.g.challenge = q; this.g.ui.refresh(); this.g.ui.toast(`Desafio: passe de ${fmt(q.dist)} m`); } }
  }
  Card.paint = paint; Card.fmt = fmt;
  CCR.Card = Card;
})(typeof globalThis !== 'undefined' ? globalThis : window);
