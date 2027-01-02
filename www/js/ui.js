/* ui.js — telas em HTML por cima do jogo: menu, garagem, oficina, pausa e painel da corrida.
   Tudo o que se compra é um bilhete de circo: o canhoto traz o preço e é rasgado na compra. */
(function (root) {
  'use strict';
  const CCR = root.CCR, doc = root.document, C = CCR.CFG;
  const { TAU, clamp } = CCR.math;
  const { INK, dot, line, outline, rrect, oval } = CCR.sprites;
  const fmt = n => String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const make = (tag, cls, html) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };

  /* ---------- ícones desenhados com as mesmas peças do jogo (caixa de 64 x 64) ---------- */
  const PAINT = {
    star(c) { CCR.props.starShape(c, 32, 34, 27, false); },
    gem(c) { c.beginPath(); [[32, 57], [7, 25], [18, 9], [46, 9], [57, 25]].forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fillStyle = '#35d6ff'; c.fill(); c.lineJoin = 'round'; c.lineWidth = 5; c.strokeStyle = INK; c.stroke(); line(c, 9, 25, 55, 25, 3, INK); line(c, 24, 11, 20, 25, 2.6, INK); line(c, 40, 11, 44, 25, 2.6, INK); line(c, 20, 26, 32, 52, 2.6, '#e8fbff'); line(c, 20, 16, 16, 22, 3, '#fff'); },
    card(c) { c.translate(32, 32); c.rotate(-0.14); rrect(c, -19, -26, 38, 52, 6); c.fillStyle = '#fff1d0'; c.fill(); outline(c, 4); rrect(c, -13, -20, 26, 40, 3); c.fillStyle = '#7a3df0'; c.fill(); CCR.props.starShape(c, 0, 1, 11, false); },
    horn(c) { c.translate(32, 32); CCR.props.stamp(c, 'hornIcon', 0.5, 0.5, 0.98); },
    vip(c) { c.beginPath(); [[8, 48], [6, 16], [21, 30], [32, 8], [43, 30], [58, 16], [56, 48]].forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fillStyle = '#ffc629'; c.fill(); c.lineJoin = 'round'; c.lineWidth = 4.5; c.strokeStyle = INK; c.stroke(); for (const [x, y] of [[6, 16], [32, 8], [58, 16]]) { dot(c, x, y, 5.6, INK); dot(c, x, y, 3, '#ff4f9a'); } line(c, 11, 55, 53, 55, 8, INK); line(c, 12, 55, 52, 55, 3, '#ffc629'); },
    drone(c) { c.translate(32, 34); for (const [x, y, col] of [[-19, -9, '#ff4fb0'], [19, -9, '#29e6ff']]) { line(c, x, y, x, y + 8, 4, INK); line(c, x - 11, y, x + 11, y, 6.5, INK); line(c, x - 10, y, x + 10, y, 3, col); } CCR.props.stamp(c, 'drone', 0.5, 0.55, 0.27); for (const s of [-1, 1]) dot(c, s * 5 + 1, 2, 2.6, '#29e6ff'); line(c, -5, 12, -8, 24, 2.6, INK); line(c, 5, 12, 8, 24, 2.6, INK); line(c, -9, 24, 9, 24, 5, INK); line(c, -8, 24, 8, 24, 2, '#ffc629'); },
    wheels(c) { dot(c, 32, 32, 25, INK); dot(c, 32, 32, 21, '#ffc629'); dot(c, 32, 32, 14, INK); dot(c, 32, 32, 11, '#fff1d0'); for (let i = 0; i < 7; i++) dot(c, 32 + Math.cos(i / 7 * TAU) * 7.4, 32 + Math.sin(i / 7 * TAU) * 7.4, 2.6, '#8a6fa8'); dot(c, 32, 32, 3.6, INK); c.beginPath(); c.arc(32, 32, 17.4, -2.4, -1.2); c.lineWidth = 3; c.lineCap = 'round'; c.strokeStyle = '#fff3b8'; c.stroke(); },
    bounce(c) {
      const zig = w => { c.beginPath(); c.moveTo(19, 49); for (let i = 0; i < 5; i++) c.lineTo(i & 1 ? 19 : 45, 43 - i * 6.4); c.lineWidth = w; c.lineJoin = c.lineCap = 'round'; };
      zig(9.5); c.strokeStyle = INK; c.stroke(); zig(4.4); c.strokeStyle = '#17c3b2'; c.stroke();
      for (const y of [8, 48]) { rrect(c, 11, y, 42, 9, 4.5); c.fillStyle = y < 20 ? '#ff4f9a' : '#8a6fa8'; c.fill(); outline(c, 3.4); }
    },
    aero(c) { const w = (y, x0, x1, r, col) => { for (const [k, s] of [[8.5, INK], [4, col]]) { c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.arc(x1, y - r, r, Math.PI / 2, -Math.PI * 0.75, true); c.lineWidth = k; c.lineCap = 'round'; c.strokeStyle = s; c.stroke(); } }; w(30, 8, 40, 9.5, '#8fdcff'); w(43, 14, 49, 6, '#fff'); for (const [k, s] of [[8.5, INK], [4, '#2f8fe8']]) { c.beginPath(); c.moveTo(8, 53); c.lineTo(34, 53); c.lineWidth = k; c.strokeStyle = s; c.stroke(); } },
    lock(c) { c.beginPath(); c.arc(32, 27, 11, Math.PI, 0); c.lineTo(43, 34); c.moveTo(21, 27); c.lineTo(21, 34); c.lineWidth = 10; c.strokeStyle = INK; c.stroke(); c.lineWidth = 4.6; c.strokeStyle = '#c9b8dc'; c.stroke(); rrect(c, 14, 31, 36, 25, 7); c.fillStyle = '#ffc629'; c.fill(); outline(c, 3.6); dot(c, 32, 42, 4, INK); line(c, 32, 42, 32, 48, 3.4, INK); }
  };
  function icon(name, px, draw) {
    const cv = doc.createElement('canvas'), k = Math.min(3, Math.max(2, root.devicePixelRatio || 1)); cv.width = cv.height = Math.round(px * k); cv.style.width = cv.style.height = px + 'px'; cv.setAttribute('aria-hidden', 'true');
    const c = cv.getContext('2d'); c.scale(px * k / 64, px * k / 64); (draw || PAINT[name])(c); return cv;
  }

  /* Buzina do medidor: contorno escuro e brilho próprios, para aparecer sobre dia, pôr do sol e espaço.
     Desenho em 64 x 64; a silhueta vazia usa o mesmo formato em cinza. */
  function hudHorn(c, col, empty) {
    const k = c.canvas.width / 64, tmp = doc.createElement('canvas'); tmp.width = tmp.height = c.canvas.width;
    const t = tmp.getContext('2d'); t.scale(k, k); t.translate(32, 32); CCR.props.stamp(t, 'hud' + col, 0.5, 0.5, 0.94);
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    // contorno: a silhueta escura carimbada em volta
    const dark = doc.createElement('canvas'); dark.width = dark.height = tmp.width;
    const d = dark.getContext('2d'); d.drawImage(tmp, 0, 0); d.globalCompositeOperation = 'source-in'; d.fillStyle = '#2b1036'; d.fillRect(0, 0, tmp.width, tmp.height);
    const halo = (r, img) => { for (let a = 0; a < 12; a++) c.drawImage(img, Math.cos(a / 12 * Math.PI * 2) * r * k, Math.sin(a / 12 * Math.PI * 2) * r * k); };
    if (!empty) { c.shadowColor = '#fff6c9'; c.shadowBlur = 7 * k; }
    halo(3.2, dark); c.shadowBlur = 0;
    if (empty) { c.globalAlpha = 0.62; c.drawImage(dark, 0, 0); c.globalAlpha = 1; halo(1.2, dark); d.fillStyle = '#8d7a9c'; d.fillRect(0, 0, tmp.width, tmp.height); c.drawImage(dark, 0, 0); }
    else c.drawImage(tmp, 0, 0);
    c.restore();
  }

  class UI {
    constructor(game) {
      this.g = game; this.box = { x: 0, y: 0, w: 1, h: 1 }; this.count = null; this.last = {}; this.toastT = 0; this.pickV = game.store.data.vehicle;
      this.el = {}; for (const n of doc.querySelectorAll('[id]')) this.el[n.id] = n;
      for (const n of doc.querySelectorAll('[data-ic]')) n.appendChild(icon(n.dataset.ic, Number(n.dataset.px)));
      this.build(); this.bind(); this.refresh();
    }

    /* ---------- montagem única das listas ---------- */
    build() {
      const S = CCR.sprites, g = this.g;
      for (const box of doc.querySelectorAll('.quem')) for (const [id, name] of [['palhaco', 'Palhaço'], ['palhaca', 'Palhaça']]) {
        const b = make('button', 'eu'), r = new S.Rider(id, 'skate'); b.dataset.eu = id;
        b.appendChild(icon('', 54, c => { c.translate(id === 'palhaca' ? 34 : 32, 38); c.scale(0.8, 0.8); r.drawHead(c); })); b.appendChild(make('span', '', name));
        b.onclick = () => { if (g.store.data.char === id) { g.sound.honk(1, 0, true); g.rider.honk(0.8, -0.5); return; } g.store.data.char = id; g.store.save(); g.rider.set(id, this.shown()); g.rider.reset(); g.rider.honk(0.8, -0.5); g.sound.honk(1, id === 'palhaca' ? -0.7 : 0.2, true); this.refresh(); };
        box.appendChild(b);
      }
      this.el['h-buz'].innerHTML = ''; this.horns = [];
      for (let i = 0; i < CCR.MAX_CHARGES; i++) {
        // cada carga: a silhueta vazia por baixo e a buzina colorida por cima, que esvazia e volta a encher
        const s = make('span'), col = i % 5;
        for (const kind of ['vazia', 'cheia']) { const cv = icon('', 52, c => hudHorn(c, col, kind === 'vazia')); cv.className = kind; s.appendChild(cv); }
        s.addEventListener('animationend', () => s.classList.remove('usa', 'ganha'));
        this.el['h-buz'].appendChild(s); this.horns.push(s);
      }
      // garagem
      this.rides = CCR.VEHICLES.map(v => {
        const b = make('button', 'moto'); b.dataset.id = v.id; b.setAttribute('aria-label', v.name);
        b.appendChild(this.rideIcon(v.id, 58)); b.appendChild(make('small'));
        b.onclick = () => { this.pickV = v.id; g.sound.tap(); g.rider.set(g.store.data.char, v.id); g.rider.reset(); g.rider.impact(500, true); this.refresh(); };
        this.el['g-lista'].appendChild(b); return b;
      });
      const label = { arrancada: 'Arrancada', giro: 'Giro no ar', quique: 'Quique', planeio: 'Planeio', robustez: 'Robustez' };
      this.bars = {}; for (const k in label) { this.el['g-stats'].appendChild(make('dt', '', label[k])); const d = make('dd'), bar = make('i'); d.appendChild(bar); this.el['g-stats'].appendChild(d); this.bars[k] = bar; }
      // oficina
      this.tickets = CCR.UPGRADES.map(u => this.ticket(u.id, u.id, u.name, () => this.buy(u.id)));
      this.tickets.push(this.ticket('call', 'drone', 'Chamado de Drone', () => this.buy('call')));
      this.buildStore();
      this.buildGifts();
      this.gain = make('p', 'ganho'); this.gain.hidden = true; this.el['o-lista'].insertBefore(this.gain, this.el['o-lista'].firstChild);
    }
    rideIcon(id, px) { const r = new CCR.sprites.Rider('palhaco', id); return icon('', px, c => { c.translate(32, id === 'bmx' || id === 'monociclo' ? 28 : id === 'patins' ? 23 : 18); const k = { skate: 0.8, patins: 1.04, monociclo: 1.02, bmx: 0.78, snowboard: 0.62 }[id]; c.scale(k, k); r.drawVehicle(c); }); }
    ticket(id, ic, name, fn) {
      const b = make('button', 'tk item'), a = make('span', 'tk-a'), t = make('span', 'txt', `<b>${name}</b><small></small>`), s = make('span', 'tk-b');
      a.appendChild(icon(ic === 'horns' ? 'horn' : ic, 40)); a.appendChild(t); const p = make('span', 'furos'); t.appendChild(p); b.appendChild(a); b.appendChild(s); b.onclick = fn;
      for (let i = 0; i < (id === 'call' ? CCR.DRONE_CALL.max : CCR.EVO.cycle); i++) p.appendChild(make('i'));
      if (id === 'call') b.classList.add('chamado');
      const bar = id === 'call' ? null : make('span', 'cartas', '<i></i><em></em>'); if (bar) t.appendChild(bar);
      this.el['o-lista'].appendChild(b); return { id, name, b, info: t.querySelector('small'), dots: Array.from(p.children), stub: s, bar };
    }

    bind() {
      const g = this.g, e = this.el, s = g.sound, on = (id, f) => { e[id].onclick = f; };
      const play = () => { s.go(); g.play(); };
      on('b-jogar', play); on('b-meio', () => { s.go(); g.resume(); }); on('b-denovo', play); on('b-recomecar', play);
      on('b-garagem', () => { s.tap(); g.go('GARAGE'); }); on('b-garagem2', () => { s.tap(); g.go('GARAGE'); g.idle(); });
      on('b-oficina', () => { s.tap(); g.go('SHOP'); }); on('b-oficina2', () => { s.tap(); g.go('SHOP'); });
      on('b-continuar', () => { s.tap(); g.pause(false); }); on('b-sair', () => { s.back(); g.quit(); });
      on('b-pausa', () => { s.tap(); g.pause(true); });
      // quem ainda batucava na tela quando a corrida acabou não compra nada sem querer
      e.oficina.addEventListener('click', ev => { if (g.last && root.performance.now() - this.openAt < 350) { ev.stopPropagation(); ev.preventDefault(); } }, true);
      // só mostra o contorno de foco para quem usa teclado
      root.addEventListener('keydown', () => { this.keys = true; }, true); for (const k of ['touchstart', 'mousedown']) root.addEventListener(k, () => { this.keys = false; }, true);
      on('b-loja', () => { s.tap(); this.openStore(); }); e['b-loja2'].onclick = () => { s.tap(); this.openStore(); };
      on('b-fecha-loja', () => { s.back(); this.closeStore(); }); on('b-restaurar', () => this.restore()); on('b-pagar', () => this.reply(true)); on('b-desistir', () => { s.back(); this.reply(false); });
      on('b-nariz', () => { g.sound.honk(0, Math.random() - 0.5, true); const n = doc.querySelector('.nariz'); n.classList.remove('aperta'); void n.getBoundingClientRect(); n.classList.add('aperta'); });
      on('b-veiculo', () => this.ride());
      on('b-desafio', () => { s.tap(); if (g.challenge) { g.challenge = null; g.seed = g.newSeed(); this.refresh(); this.toast('Desafio desligado'); } else g.card.ask(); });
      for (const n of doc.querySelectorAll('.versao')) n.textContent = 'v' + CCR.VERSION;
      if (CCR.DEV) { e['b-testador'].hidden = false; e['b-testador'].parentNode.classList.add('tres'); }
      on('b-testador', () => { s.tap(); this.askTester(); }); 
      for (const b of doc.querySelectorAll('.mudo')) b.onclick = () => g.toggleMute();
      for (const b of doc.querySelectorAll('.voltar')) b.onclick = () => this.back();
      // no meio da corrida, o drone responde ao encostar o dedo, sem esperar soltar
      const call = ev => { ev.preventDefault(); ev.stopPropagation(); if (!g.paused && g.run.callDrone()) this.refresh(); };
      const sos = ev => { ev.preventDefault(); ev.stopPropagation(); if (!g.paused) g.run.rescue(); };
      e['b-sos'].addEventListener('touchstart', sos, { passive: false }); e['b-sos'].addEventListener('mousedown', sos); e['b-sos'].addEventListener('keydown', ev => { if (ev.key === 'Enter') sos(ev); });
      /* acelerar: o botão transparente segura o gás; soltar lança */
      const gasOn = ev => { ev.preventDefault(); ev.stopPropagation(); if (!g.paused) g.input.gasBtn = true; };
      const gasOff = () => { if (!g.input.gasBtn) return; g.input.gasBtn = false; if (!g.paused && g.inRun) g.run.gasLaunch(); };
      e['b-gas'].addEventListener('touchstart', gasOn, { passive: false }); e['b-gas'].addEventListener('mousedown', gasOn);
      for (const k of ['touchend', 'touchcancel']) e['b-gas'].addEventListener(k, ev => { ev.preventDefault(); gasOff(); }, { passive: false });
      root.addEventListener('mouseup', gasOff); root.addEventListener('blur', () => { g.input.gasBtn = false; });
      e['b-drone'].addEventListener('touchstart', call, { passive: false }); e['b-drone'].addEventListener('mousedown', call); e['b-drone'].addEventListener('keydown', ev => { if (ev.key === 'Enter') call(ev); });
    }
    back() { const g = this.g; g.sound.back(); if (g.go('MENU')) g.idle(); }

    /* ================= brindes ================= */
    buildGifts() {
      const e = this.el, box = make('div', 'missoes', '<b>Missões</b>'); box.id = 'o-missoes';
      this.quests = CCR.MISSIONS.map(() => { const row = make('p'), t = make('span'), r = make('span', 'premio'); row.appendChild(t); row.appendChild(r); box.appendChild(row); return { t, r }; });
      e['o-lista'].appendChild(box);                 // no fim da lista: as melhorias ficam à mão
      // vitrine das peças que mudam de visual
      const wall = make('div', 'missoes pecas', '<b>Próximas peças</b>'); wall.id = 'o-pecas'; const row = make('div', 'fila'); this.partsTip = make('p');
      this.parts = Object.keys(CCR.PARTS).map(id => { const b = make('span'), t = make('small'); b.setAttribute('role', 'img'); b.appendChild(make('i')); b.appendChild(t); row.appendChild(b); return { id, box: b, t, n: 0 }; });
      wall.appendChild(this.partsTip); wall.appendChild(row); e['o-lista'].insertBefore(wall, e['b-loja2']);
      e['b-bau'].onclick = () => this.openChest();
    }
    fillQuests(d) { CCR.gifts.missions(d).forEach((m, i) => { const q = this.quests[i]; q.t.textContent = m.text; q.r.textContent = ''; q.r.appendChild(icon('star', 18)); q.r.appendChild(make('span', '', '+' + m.reward)); }); }
    /* Baú diário: aparece no menu de quem já jogou, uma vez por dia. */
    offerChest() {
      const e = this.el, d = this.g.store.data, c = !root.__noGifts && d.runs > 0 ? CCR.gifts.chest(d, CCR.gifts.dayOf(new Date())) : null;
      e.bau.hidden = !c; if (!c) { this.offerTester(); return; }
      e['u-dia'].textContent = c.streak > 1 ? `Dia ${c.streak} seguido` : 'Dia 1';
      e['u-quanto'].textContent = `${c.stars} estrelas, ${c.gems} ${c.gems > 1 ? 'diamantes' : 'diamante'}, ${c.cards} cartas`;
      e['u-amanha'].textContent = c.streak < CCR.GIFTS.daily.length ? `Volte amanhã e ganhe ${CCR.GIFTS.daily[c.streak]}` : 'Sequência completa!';
      if (this.keys) e['b-bau'].focus({ preventScroll: true });
    }
    openChest() {
      const g = this.g, c = CCR.gifts.openChest(g.store, CCR.gifts.dayOf(new Date())); this.el.bau.hidden = true; if (!c) return;
      g.sound.unlock(); g.sound.unlockRide(); g.buzz([20, 30, 40]); this.refresh(); this.toast(`+${c.stars} estrelas!`); this.offerTester();
    }

    /* ---------- menu do jogador (player.js; só com o modo DEV) ---------- */
    offerTester() { const d = this.g.store.data; if (CCR.DEV && !root.__noAsk && !d.asked && !d.tester) this.askTester(); }
    askTester() { if (this.g.player) this.g.player.open(); }

    /* ================= Loja VIP ================= */
    buildStore() {
      const g = this.g, e = this.el, entry = make('button', 'vip larga', '<b>Loja VIP</b><small>Estrelas, cartas, drone</small>'); entry.id = 'b-loja2'; entry.insertBefore(icon('vip', 36), entry.firstChild);
      e['o-lista'].insertBefore(entry, e['o-lista'].firstChild); e['b-loja2'] = entry;
      // cartão da corrida: só no fim de uma corrida, no alto da lista
      const sh = this.share = make('button', 'vip larga mostra', '<b>Cartão</b>'); sh.id = 'b-cartao'; sh.setAttribute('aria-label', 'Cartão da corrida e desafio'); sh.insertBefore(icon('star', 36), sh.firstChild); sh.onclick = () => { g.sound.tap(); this.endCount(); g.card.open(); };
      const duo = this.duo = make('div', 'duo'); duo.appendChild(sh); e['o-lista'].insertBefore(duo, entry);
      const re = this.again = make('button', 'vip larga mostra', '<b>Ver replay</b>'); re.id = 'b-replay'; re.insertBefore(icon('star', 36), re.firstChild); re.onclick = () => { this.endCount(); g.replay.open(); };
      duo.insertBefore(re, sh);
      this.packs = CCR.IAP.PRODUCTS.map(p => {
        const b = make('button', 'tk pacote'), a = make('span', 'tk-a'), t = make('span', 'txt', `<b>${p.name}</b><small>${p.desc}</small>`), s = make('span', 'tk-b'); b.dataset.id = p.id;
        a.appendChild(icon(p.icon, 44)); a.appendChild(t); b.appendChild(a); b.appendChild(s); b.onclick = () => this.purchase(p.id); e['l-lista'].appendChild(b); return { p, b, s };
      });
      g.iap.ask = p => new Promise(ok => { this.answer = ok; e['l-qual'].textContent = p.name; e['l-quanto'].textContent = p.price; e['l-sim'].hidden = false; if (this.keys) e['b-pagar'].focus({ preventScroll: true }); });
    }
    reply(yes) { const ok = this.answer; this.answer = null; this.el['l-sim'].hidden = true; if (ok) ok(yes); }
    openStore() {
      const g = this.g, e = this.el; if (this.storeOpen || (g.state !== 'MENU' && g.state !== 'SHOP')) return;
      this.endCount(); this.storeOpen = true; this.under = g.state === 'MENU' ? e.menu : e.oficina; this.under.hidden = true; e.loja.hidden = false; this.refreshStore(); this.measure();
      g.iap.init().then(() => this.refreshStore());
    }
    closeStore() {
      if (!this.storeOpen) return;
      this.reply(false); this.storeOpen = false; this.el.loja.hidden = true; if (this.under) this.under.hidden = false; this.refresh(); this.measure();
    }
    refreshStore() {
      const iap = this.g.iap;
      for (const k of this.packs) { const mine = iap.owns(k.p.id), text = mine ? 'Ativo' : iap.price(k.p); k.s.textContent = text; k.b.classList.toggle('cheio', mine); k.b.setAttribute('aria-label', `${k.p.name}. ${k.p.desc}. ${mine ? 'Você já tem' : 'Custa ' + text}`); }
      const mode = iap.mode; this.el['l-nota'].textContent = mode === 'sandbox' ? 'Modo de teste: as compras são simuladas e nada é cobrado.' : mode === 'off' ? 'A loja ainda não está disponível neste aparelho.' : 'O pagamento é feito pela loja do seu celular.';
      for (const n of doc.querySelectorAll('.saldo')) n.textContent = fmt(this.g.store.data.stars);
    }
    purchase(id) {
      const g = this.g; g.sound.tap();
      return g.iap.buy(id).then(r => {
        if (r.status === 'busy') return r;
        this.refreshStore(); this.refresh();
        if (r.status === 'ok') { g.sound.unlockRide(); g.buzz([20, 30, 40]); this.toast(r.product.stars ? `+${fmt(r.product.stars)} estrelas! Obrigado` : r.product.gems ? `+${r.product.gems} diamantes! Obrigado` : r.product.cards ? 'Cartas entregues! Obrigado' : 'Ativado! Obrigado'); }
        else if (r.status === 'owned') this.toast('Você já tem este item');
        else if (r.status === 'pending') this.toast('Pagamento em análise: o item chega quando for aprovado');
        else if (r.status === 'off') this.toast('Loja indisponível agora. Tente mais tarde');
        else if (r.status === 'error') this.toast('Não concluiu. Se houve cobrança, toque em Restaurar Compras');
        return r;
      });
    }
    restore() {
      const g = this.g; g.sound.tap();
      return g.iap.restore().then(r => {
        this.refreshStore(); this.refresh();
        this.toast(r.status === 'busy' ? 'Espere a compra terminar' : r.status === 'ok' ? 'Restaurado: ' + r.restored.map(p => p.name).join(', ') : r.status === 'none' ? 'Nenhuma compra nova para restaurar' : 'Não foi possível restaurar agora');
        return r;
      });
    }

    /* ================= troca de tela ================= */
    show(state) {
      const e = this.el, run = !!CCR.Game.RUNNING[state], fresh = this.state !== state; this.state = state;
      this.reply(false); this.storeOpen = false; e.loja.hidden = true;
      this.g.card.close(); doc.getElementById('desafio').hidden = true;
      if (state === 'MENU') this.offerChest(); else e.bau.hidden = e.testador.hidden = true;
      e.hud.hidden = !run; e.menu.hidden = state !== 'MENU'; e.garagem.hidden = state !== 'GARAGE'; e.oficina.hidden = state !== 'SHOP'; e.pausa.hidden = true;
      if (state === 'GARAGE') this.pickV = this.g.store.data.vehicle;
      if (state === 'SHOP') this.openShop(); else this.count = null;
      if (state === 'LAUNCH') { this.last = {}; e['h-mult'].hidden = true; }
      if (fresh && !run) for (const n of doc.querySelectorAll('.rola')) n.scrollTop = 0;
      if (fresh && !this.g.calm) { const box = run ? e.hud : { MENU: e.menu, GARAGE: e.garagem, SHOP: e.oficina }[state]; if (!run || state === 'LAUNCH') { box.classList.remove('entra'); void box.offsetWidth; box.classList.add('entra'); } }
      this.refresh(); this.measure();
      // teclado: o foco vai para o botão principal da tela nova
      const main = { MENU: 'b-jogar', GARAGE: 'b-veiculo', SHOP: 'b-denovo' }[state]; if (main && fresh && this.keys) { try { e[main].focus({ preventScroll: true }); } catch (x) { /* sem foco */ } } else if (run && doc.activeElement && doc.activeElement.blur) doc.activeElement.blur();
    }
    pause(on) { this.el.pausa.hidden = !on; if (on && this.keys) this.el['b-continuar'].focus({ preventScroll: true }); else if (doc.activeElement) doc.activeElement.blur(); }

    /* Espaço livre da tela onde a câmera enquadra o piloto. */
    measure() {
      const v = this.g.view, cs = root.getComputedStyle(this.el.ui); v.safeR = parseFloat(cs.paddingRight) || 0; v.safeL = parseFloat(cs.paddingLeft) || 0; v.foot = v.tall ? 170 : 0;                              // em pé, buzinas, calor e Gás ficam embaixo
      v.head = (parseFloat(cs.paddingTop) || 0) + (v.tall ? 146 : 82);
      for (const p of doc.querySelectorAll('.palco')) if (p.offsetParent !== null) { const r = p.getBoundingClientRect(); this.box = { x: r.left, y: r.top, w: Math.max(60, r.width), h: Math.max(40, r.height) }; return; }
      this.box = { x: 0, y: 0, w: v.w, h: v.h };
    }
    stage() { return this.box; }
    shown() { return this.state === 'GARAGE' ? this.pickV : this.g.store.data.vehicle; }

    /* ================= conteúdo ================= */
    refresh() {
      const d = this.g.store.data, e = this.el; if (this.g.rider) this.g.rider.tiers = CCR.tiers(d.levels); e['m-meta'].textContent = this.goal(d);
      const half = this.g.meio && this.g.meio.data && !this.g.inRun; e['b-meio'].hidden = !half; e['m-meta'].hidden = !!half; e.menu.classList.toggle('meio', !!half); if (half) e['b-meio'].textContent = `Continuar corrida: ${fmt(this.g.meio.meters)} m`;
      const purse = fmt(this.held !== undefined ? this.held : d.stars); for (const n of doc.querySelectorAll('.saldo')) { n.textContent = purse; n.classList.toggle('longo', purse.length > 5); }
      for (const b of doc.querySelectorAll('.eu')) b.setAttribute('aria-pressed', String(b.dataset.eu === d.char));
      for (const b of doc.querySelectorAll('.mudo')) { b.querySelector('use').setAttribute('href', d.mute ? '#i-mudo' : '#i-som'); b.setAttribute('aria-label', d.mute ? 'Ligar o som' : 'Desligar o som'); }
      e['m-rec'].textContent = d.best.distance > 0 ? `Recorde: ${fmt(d.best.distance)} m` : 'Risque o dedo e saia voando';
      e['b-desafio'].textContent = this.g.challenge ? `Desafio: ${fmt(this.g.challenge.dist)} m (sair)` : 'Desafio'; if (this.share) { this.share.hidden = this.duo.hidden = !this.g.last; this.again.hidden = !(this.g.last && this.g.replay.clip); }
      const vi = CCR.VEHICLES.findIndex(v => v.id === d.vehicle); if (this.icoV !== vi) { this.icoV = vi; const box = e['b-garagem2'].firstElementChild; box.textContent = ''; box.appendChild(this.rideIcon(CCR.VEHICLES[vi].id, 40)); }
      const calls = this.g.run.callsLeft, run = this.g.inRun; e['b-drone'].hidden = !(run && calls > 0 && !this.g.run.spent); e['h-calls'].textContent = calls;
      this.fillGarage(d); this.fillShop(d);
    }
    /* Próximo passo claro, sem sorteio: o que já dá para melhorar ou quanto falta para a mais perto. */
    goal(d) {
      if (!d.runs) return ''; const st = this.g.store, left = [];
      for (const u of CCR.UPGRADES) {
        const n = st.upgradeNeed(u.id); if (!n) continue; const c = Math.max(0, n.cards - d.cards[u.id]), m = Math.max(0, n.gems - d.gems), s = Math.max(0, n.stars - d.stars), name = u.name.split(' ')[0] === 'Reserva' ? 'Buzinas' : u.name.split(' ')[0] === 'Sinalizador' ? 'Drone' : u.name.split(' ')[0];
        left.push({ k: c / Math.max(1, n.cards) + m / Math.max(1, n.gems) + s / n.stars, t: !c && !m && !s ? (n.big ? `Peça nova pronta: ${CCR.PARTS[u.id][n.level / CCR.EVO.cycle - 1]}` : `Já dá para melhorar: ${name}`) : `${c === 1 ? 'Falta 1 carta' : c ? `Faltam ${c} cartas` : m ? (m === 1 ? 'Falta 1 diamante' : `Faltam ${m} diamantes`) : `Faltam ${fmt(s)} estrelas`}: ${name}`, big: n.big });
      }
      if (!left.length) return 'Tudo no máximo!'; left.sort((a, b) => a.k - b.k || (b.big ? 1 : 0) - (a.big ? 1 : 0)); return left[0].t;
    }
    /* Vitrine das próximas peças: a que vem aparece apagada até o nível chegar. */
    fillParts(d) {
      let best = null;
      for (const q of this.parts) {
        const lv = d.levels[q.id], done = lv >= CCR.MAX_LEVEL, n = done ? 3 : Math.floor(lv / CCR.EVO.cycle) + 1, goal = n * CCR.EVO.cycle;
        if (q.n !== n) { q.n = n; const cv = icon('', 42, c => CCR.gear.icon(c, q.id, n)); q.box.replaceChild(cv, q.box.firstChild); }
        q.box.classList.toggle('tem', done); q.t.textContent = `${lv}/${goal}`; q.box.setAttribute('aria-label', `${CCR.PARTS[q.id][n - 1]}: ${done ? 'completa' : `nível ${lv} de ${goal}`}`);
        if (!done && (!best || goal - lv < best.left)) best = { left: goal - lv, name: CCR.PARTS[q.id][n - 1] };
      }
      this.partsTip.textContent = best ? `${best.name}: ${best.left > 1 ? `faltam ${best.left} níveis` : 'falta 1 nível'}` : 'Você tem todas!';
    }
    fillGarage(d) {
      const v = CCR.vehicle(this.pickV), own = d.owned.indexOf(v.id) >= 0, using = d.vehicle === v.id, btn = this.el['b-veiculo'];
      this.rides.forEach((b, i) => { const x = CCR.VEHICLES[i], has = d.owned.indexOf(x.id) >= 0; b.setAttribute('aria-pressed', String(x.id === v.id)); b.classList.toggle('tenho', has); b.lastChild.textContent = has ? (x.id === d.vehicle ? 'Em uso' : 'Seu') : fmt(x.price); });
      this.el['g-nome'].textContent = (v.name + ' ' + CCR.gear.rank(CCR.tiers(d.levels))).trim(); this.el['g-desc'].textContent = v.desc; for (const k in this.bars) this.bars[k].style.width = v.stats[k] * 10 + '%';
      btn.firstChild.firstChild.textContent = using ? 'Jogar' : own ? 'Usar este' : d.stars >= v.price ? 'Comprar' : `Faltam ${fmt(v.price - d.stars)}`;
      this.price(btn.lastChild, own ? null : v.price); btn.classList.toggle('falta', !own && d.stars < v.price);
    }
    price(stub, n, text, coin) { stub.textContent = ''; stub.dataset.n = n === null ? 0 : String(n).length; if (n === null) { if (text) stub.appendChild(make('span', 'fim', text)); else { const s = make('span'); s.innerHTML = '<svg><use href="#i-play"/></svg>'; stub.appendChild(s.firstChild); } return; } stub.appendChild(icon(coin || 'star', 24)); stub.appendChild(make('span', '', String(n))); }
    fillShop(d) {
      this.fillQuests(d); this.fillParts(d);
      for (const t of this.tickets) {
        let level, max, cost, info, next = '';
        if (t.id === 'call') { level = d.calls; max = CCR.DRONE_CALL.max; cost = level < max ? CCR.DRONE_CALL.price : null; info = level ? `Guardados: ${level} de ${max}` : 'Vem na hora, 1 uso'; }
        else { const u = CCR.UPGRADES.find(x => x.id === t.id); level = d.levels[t.id]; max = CCR.MAX_LEVEL; cost = this.g.store.upgradeCost(t.id); info = `Nv ${level}: ${u.what.toLowerCase()} ${u.show(CCR.power(level))}`; if (level < max && u.show(CCR.power(level + 1)) !== u.show(CCR.power(level))) next = u.show(CCR.power(level + 1)); if (level < max && CCR.need(t.id, level).big) info = `Nv ${level}: + ${cost} estrelas`, next = ''; }
        const n = t.bar && this.g.store.upgradeNeed(t.id), lit = t.bar ? (level >= max ? CCR.EVO.cycle : level % CCR.EVO.cycle) : level;
        t.info.textContent = info; if (next) t.info.insertAdjacentHTML('beforeend', ` <svg class="seta" viewBox="0 0 16 12"><path d="M1.500 6h12M9 1.500 13.500 6 9 10.500"/></svg> ${next}`);
        const themes = Object.keys(CCR.THEMES).map(k => CCR.THEMES[k]).filter(x => x.up === t.id);
        if (themes.length) { const lock = themes.find(x => level < x.level), show = lock || themes[themes.length - 1]; t.info.appendChild(make('em', lock ? 'tema' : 'tema tem', lock ? `Nv ${show.level}: ${show.name}` : show.on || `${show.name} ligado`)); }
        t.dots.forEach((q, i) => q.classList.toggle('on', i < lit));
        if (n && n.big) this.price(t.stub, n.gems, '', 'gem'); else this.price(t.stub, cost, t.id === 'call' ? 'Cheio' : 'Máximo');
        let need = cost === null ? '' : `Custa ${cost} estrelas`;
        if (t.bar) {
          t.bar.hidden = !n; t.b.classList.toggle('patamar', !!(n && n.big));
          if (n) {
            const have = n.big ? d.gems : d.cards[t.id], want = n.big ? n.gems : n.cards, text = n.big ? `Patamar! ${have}/${want} diamantes` : `${have}/${want} cartas`;
            t.bar.firstChild.style.width = Math.round(Math.min(1, have / want) * 100) + '%'; t.bar.lastChild.textContent = text;
            need = n.big ? `Evolução de Patamar: ${n.gems} diamantes e ${n.stars} estrelas` : `Custa ${n.stars} estrelas e ${n.cards} cartas`;
          }
        }
        const lack = t.bar ? this.g.store.missing(t.id) : cost !== null && d.stars < cost;
        t.b.classList.toggle('falta', !!lack); t.b.classList.toggle('cheio', cost === null);
        t.b.setAttribute('aria-label', `${t.name}, nível ${level} de ${max}. ${info}${next ? ' para ' + next : ''}. ${need || 'Completo'}`);
      }
      for (const e of doc.querySelectorAll('.gemas')) e.textContent = fmt(d.gems);
      const won = this.g.last && this.g.last.cards; this.gain.hidden = !won; if (won) this.gain.textContent = `Você ganhou ${won} cartas nesta corrida`;
    }

    /* ---------- compras ---------- */
    buy(id) {
      const g = this.g, t = this.tickets.find(x => x.id === id), cost = id === 'call' ? (g.store.data.calls < CCR.DRONE_CALL.max ? CCR.DRONE_CALL.price : null) : g.store.upgradeCost(id);
      this.endCount();
      if (cost === null) { g.sound.deny(); this.toast(id === 'call' ? 'Você já tem 3 chamados guardados' : 'Esta melhoria já está completa'); return false; }
      const lack = id === 'call' ? null : g.store.missing(id);
      if (lack === 'cards' || lack === 'gems') { g.sound.deny(); t.b.classList.remove('nega'); void t.b.offsetWidth; t.b.classList.add('nega'); this.toast(lack === 'cards' ? 'Faltam cartas: jogue, abra o baú ou pegue na Loja VIP' : 'Faltam diamantes: Galáxia, constelações, baú ou Loja VIP'); return false; }
      const old = t.stub.cloneNode(true); this.copyIcons(t.stub, old);
      if (!(id === 'call' ? g.store.buyCall() : g.store.buyUpgrade(id))) { this.poor(t.b, cost); return false; }
      const lv = id === 'call' ? g.store.data.calls : g.store.data.levels[id]; g.sound.punch(lv); g.buzz(15); this.tear(t.b, old); this.refresh();
      const n = t.dots[id === 'call' ? lv - 1 : (lv - 1) % CCR.EVO.cycle]; if (n) { n.classList.remove('novo'); void n.offsetWidth; n.classList.add('novo'); }
      if (id !== 'call' && lv % CCR.EVO.cycle === 0) { const b = g.run.body; g.sound.unlockRide(); g.buzz([20, 30, 60]); g.parts.confetti(b.x, b.y - 30, 40, -Math.PI / 2, 1.3, 640); g.rider.honk(0.8, -0.6); this.toast(`Peça nova: ${CCR.PARTS[id][lv / CCR.EVO.cycle - 1]}!`); }
      else if (id === 'wheels') g.rider.kick(); else if (id === 'horns') g.rider.honk(0.8, -0.5); else g.rider.impact(400, true);
      return true;
    }
    ride() {
      const g = this.g, d = g.store.data, v = CCR.vehicle(this.pickV), btn = this.el['b-veiculo'];
      if (d.vehicle === v.id) { g.sound.go(); g.idle(); g.play(); return; }
      if (d.owned.indexOf(v.id) >= 0) { g.store.equip(v.id); g.sound.tap(); g.idle(); g.rider.impact(500, true); this.refresh(); return; }
      const old = btn.lastChild.cloneNode(true); this.copyIcons(btn.lastChild, old);
      if (!g.store.buyVehicle(v.id)) { this.poor(btn, v.price); return; }
      g.sound.unlockRide(); g.buzz([20, 30, 40]); this.tear(btn, old); g.idle(); g.rider.honk(0.8, -0.6); const b = g.run.body; g.parts.confetti(b.x, b.y - 30, 34, -Math.PI / 2, 1.2, 620); this.refresh();
    }
    poor(btn, cost) { const g = this.g; g.sound.deny(); this.toast(`Faltam ${fmt(cost - g.store.data.stars)} estrelas`); btn.classList.remove('nega'); void btn.offsetWidth; btn.classList.add('nega'); }
    copyIcons(from, to) { const a = from.querySelectorAll('canvas'), b = to.querySelectorAll('canvas'); a.forEach((cv, i) => { if (b[i]) b[i].getContext('2d').drawImage(cv, 0, 0); }); }
    /* O canhoto antigo se solta e cai. */
    tear(btn, old) { if (this.g.calm) return; old.classList.add('rasga'); old.addEventListener('animationend', () => old.remove()); root.setTimeout(() => old.remove(), 900); btn.appendChild(old); }
    toast(s, time) { this.el.aviso.textContent = s; this.el.aviso.classList.add('on'); this.toastT = time || 2.2; }
    /* Pequeno tranco num item do painel. */
    nudge(what) { const n = what === 'horns' ? this.el['h-buz'] : this.el['h-mult']; n.classList.remove('pulo'); void n.offsetWidth; n.classList.add('pulo'); }

    /* ================= resumo animado ================= */
    openShop() {
      const L = this.g.last, e = this.el; this.openAt = root.performance.now(); e.resumo.hidden = !L; e.oficina.classList.toggle('fim', !!L); e['o-titulo'].textContent = L ? (L.cause === 'preso' ? 'Preso!' : 'Fim da corrida') : 'Oficina do Circo';
      e['o-denovo'].hidden = !L; this.held = undefined; this.count = null; if (!L) return;
      const s = L.s, wallet = this.g.store.data.stars, rows = [['r-dist', s.distance, 0.8, L.rec.distance && s.distance > 0 && 'o-titulo'], ['r-alt', s.altitude, 0.5, L.rec.altitude && s.altitude > 0 && 's-alt'], ['r-combo', s.combo, 0.35, L.rec.combo && s.combo > 0 && 's-combo'], ['r-est', s.stars, 0.55, '']];
      for (const k of ['s-alt', 's-combo']) e[k].hidden = true; for (const r of rows) e[r[0]].textContent = '0';
      if (this.g.calm) { this.count = { rows, i: 0, t: 0, wallet, won: s.stars }; this.endCount(); return; }
      this.held = wallet - s.stars; this.count = { rows, i: 0, t: -0.25, wallet, won: s.stars };
    }
    tickCount(dt) {
      const k = this.count; k.t += dt; if (k.t < 0) return;
      const r = k.rows[k.i], q = clamp(k.t / (r[1] > 0 ? r[2] : 0.12), 0, 1), v = r[1] * (1 - Math.pow(1 - q, 2.4)); this.el[r[0]].textContent = fmt(q >= 1 ? r[1] : v);
      if (r[1] > 0) this.g.sound.count(q);
      if (k.i === 3) { this.held = Math.round(k.wallet - k.won * (1 - q)); for (const n of doc.querySelectorAll('.saldo')) n.textContent = fmt(this.held); }
      if (q >= 1) { if (r[3]) { this.mark(r[3]); this.g.sound.stamp(); if (k.i === 0) { const b = this.g.run.body; for (const s of [-1, 1]) this.g.parts.confetti(b.x + s * 60, b.y + 10, 18, -Math.PI / 2 + s * 0.3, 0.5, 620); } } k.i++; k.t = -0.08; if (k.i >= k.rows.length) this.endCount(); }
    }
    /* Mostra os números finais na hora (fim da animação ou alguém com pressa). */
    endCount() { const k = this.count; if (!k) return; this.count = null; this.held = undefined; for (const r of k.rows) { this.el[r[0]].textContent = fmt(r[1]); if (r[3]) this.mark(r[3]); } this.refresh(); }
    /* Recorde: o título da tela muda; nas outras linhas aparece um carimbo. */
    mark(id) { const n = this.el[id]; if (id !== 'o-titulo') { n.hidden = false; return; } if (n.textContent !== 'Novo recorde!') { n.textContent = 'Novo recorde!'; n.classList.remove('pulo'); void n.offsetWidth; n.classList.add('pulo'); } }

    /* ================= a cada quadro ================= */
    tick(dt) {
      if (this.toastT > 0) { this.toastT -= dt; if (this.toastT <= 0) this.el.aviso.classList.remove('on'); }
      if (this.count) this.tickCount(dt);
      if (!this.g.inRun) return;
      const r = this.g.run, L = this.last, e = this.el, put = (k, id, v) => { if (L[k] !== v) { L[k] = v; e[id].textContent = v; } };
      this.clock = (this.clock || 0) + dt;
      if (this.clock > 0.07 || r.over) { this.clock = 0; put('d', 'h-dist', fmt(r.distance)); const hill = r.phase === 'LAUNCH'; put('w', 'h-que', hill ? 'velocidade' : 'altitude'); put('u', 'h-uni', hill ? 'km/h' : 'm'); put('a', 'h-alt', fmt(hill ? r.body.speed * 0.09 : r.altitude)); }
      put('s', 'h-est', fmt(r.stars));
      const m = r.points; if (L.m !== m) { L.m = m; e['h-mult'].hidden = m < 2; e['h-mult'].textContent = m + 'x'; }
      const key = r.charges * 100 + r.maxCharges; if (L.c !== key) { const first = L.c === undefined; L.c = key; this.horns.forEach((h, i) => {
        const full = i < r.charges, was = !h.classList.contains('off'); h.hidden = i >= r.maxCharges; h.classList.toggle('off', !full);
        if (first) h.classList.remove('usa', 'ganha'); else if (full !== was) { h.classList.remove('usa', 'ganha'); void h.offsetWidth; h.classList.add(full ? 'ganha' : 'usa'); }
      }); e['h-buz'].setAttribute('aria-label', `Cargas de buzina: ${r.charges} de ${r.maxCharges}`); }
      const dry = this.g.inRun && !r.over && !r.galaxy && r.charges <= 0, fill = Math.round(r.hornFill * 20) * 5, next = this.horns[0].lastElementChild;
      if (L.dry !== dry) { L.dry = dry; e['h-buz'].classList.toggle('vazio', dry); }
      if (L.f !== fill) { L.f = fill; next.style.clipPath = next.style.webkitClipPath = fill ? `inset(${100 - fill}% 0 0 0)` : ''; next.style.transition = fill ? 'none' : ''; }
      if (L.sp !== r.spent) { L.sp = r.spent; if (r.spent) e['b-drone'].hidden = true; }
      const heat = Math.round(clamp(r.wear, 0, 1) * 20) * 5; if (L.w !== heat) { L.w = heat; e['h-calor'].style.setProperty('--w', heat); e['h-calor'].classList.toggle('quente', heat >= 70); }
      const help = r.sos > 0 && !r.over; if (e['b-sos'].hidden === help) e['b-sos'].hidden = !help; if (help) e['b-sos'].lastElementChild.style.width = Math.max(0, r.sos / 3 * 100) + '%';
      const gb = e['b-gas'], gasOk = this.g.inRun && r.phase === 'FLYING' && !r.over && !r.galaxy && !r.held;
      if (gb.hidden === gasOk) gb.hidden = !gasOk;
      if (gasOk) { const f = Math.round(clamp(r.fuel / C.FUEL, 0, 1) * 100); if (L.f !== f) { L.f = f; gb.style.setProperty('--f', f); gb.classList.toggle('baixo', f < 34); } gb.classList.toggle('on', !!(r.gassing || r.diving)); const hot = r.gassing && r.wear >= CCR.CLOSE.wear && r.closeT <= 0 && r.gasT >= CCR.CLOSE.hold; gb.classList.toggle('limite', hot); const why = hot ? 'Solte!' : r.diving ? 'Desce' : r.gasK < 0.08 && (r.grounded || r.lowFly) ? 'Vazio' : 'Gás'; if (why === 'Gás') this.gasWait = 0; else this.gasWait = why !== 'Vazio' ? 14 : (this.gasWait || 0) + 1;
        const txt = why === 'Gás' || this.gasWait < 14 ? 'Gás' : why; if (L.g !== txt) { L.g = txt; gb.firstElementChild.textContent = txt; gb.classList.toggle('parado', txt === 'Vazio'); } }
      const can = r.callsLeft > 0 && r.phase === 'FLYING' && !r.over && r.drone.mode !== 'call'; if (L.b !== can) { L.b = can; e['b-drone'].classList.toggle('off', !can); }
    }
  }
  UI.icon = icon; UI.fmt = fmt; void oval;
  CCR.UI = UI;
})(typeof globalThis !== 'undefined' ? globalThis : window);
