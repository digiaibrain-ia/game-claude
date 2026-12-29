/* dev.js — painel DEV "Auto-Aprendiz": liga o robô, muda a velocidade, desenha as
   trajetórias medidas e aplica o melhor posicionamento dos brinquedos.
   Tudo fica no aparelho; nada é enviado. Com CCR.DEV = false o painel nem é criado.

   Quem joga: autoplay.js. Quem mede e otimiza: telemetry.js. Aqui só há botões e desenho. */
(function (root) {
  'use strict';
  const CCR = root.CCR, doc = root.document, T = CCR.telemetry;
  const { TAU, clamp } = CCR.math;
  const LINES = ['#5ff3ff', '#ff7ad9', '#ffe45c', '#8dff8a', '#b69bff', '#ffa45c', '#7ab8ff', '#ffffff'];
  const TRACKS = 30, SPEEDS = [1, 2, 4], LEAST = 3;            // pistas por comparação; partidas mínimas para sugerir
  const NAME = { horn: 'Buzinas', cannon: 'Canhões', trapeze: 'Trapézios', ring: 'Aros de fogo', constel: 'Constelações' };
  const num = v => CCR.UI.fmt(Math.round(v)), dec = v => v.toFixed(1).replace('.', ','), pct = v => Math.round(v * 100) + '%';

  const HTML = `
    <div class="d-topo" title="Arraste para mover"><span class="d-pega" aria-hidden="true"></span><b>Auto-Aprendiz</b><button class="d-x" data-d="fecha" aria-label="Minimizar o painel DEV"><svg><use href="#i-x"/></svg></button></div>
    <div class="d-corpo rola">
    <div class="d-linha"><button data-d="auto" aria-pressed="false">Auto-Play</button><span class="d-vel" role="group" aria-label="Velocidade da simulação">${SPEEDS.map(s => `<button data-v="${s}" aria-pressed="${s === 1}">${s}x</button>`).join('')}</span></div>
    <div class="d-linha"><button data-d="grava" aria-pressed="false">Gravar jogador</button><button data-d="log">Copiar log do jogador</button></div>
    <button data-d="zap">Copiar Log para WhatsApp</button>
    <button data-d="linhas" aria-pressed="false">Mostrar Trajetórias & Zonas Mortas</button>
    <dl class="d-num"><div><dt>Partidas</dt><dd data-n="n">0</dd></div><div><dt>Distância Média</dt><dd data-n="d">0 m</dd></div><div><dt>Altitude Média</dt><dd data-n="a">0 m</dd></div><div><dt>Taxa de Coleta</dt><dd data-n="p">0%</dd></div><div class="d-fun"><dt>Índice de Diversão</dt><dd data-n="f">0</dd></div></dl>
    <p class="d-partes"></p>
    <button class="d-ok" data-d="aplica">Aplicar Melhor Posicionamento de Itens</button>
    <div class="d-barra" hidden><i></i></div>
    <p class="d-diz" role="status"></p>
    <a class="d-zap" target="_blank" rel="noopener" hidden>Abrir o WhatsApp com o log</a>
    <div class="d-linha"><button data-d="exporta">Exportar relatório</button><button data-d="padrao">Voltar ao padrão</button></div>
    <textarea class="d-texto" readonly hidden aria-label="Relatório"></textarea>
    </div>`;
  /* Barra pequena que fica na tela enquanto o robô joga. */
  const MINI = `<span class="d-pega" title="Arraste para mover"></span><button id="b-parar">Parar</button><button data-m="vel" aria-label="Mudar a velocidade">1x</button><button data-m="abre">Painel</button>`;
  const split = v => T.PARTS.map((p, i) => `${p[0]} ${Math.round(v[i])}/${p[1]}`).join(', ');

  class Dev {
    constructor(game) {
      this.g = game; this.log = new CCR.PlayLog(); this.data = T.load(); this.tele = new T.Telemetry(); this.bot = null; this.speed = 1; this.trial = null; this.open = false; this.clock = 0; this.zones = null;
      if (this.data.tune) CCR.tuning = this.data.tune;
      this.build();
    }
    build() {
      const ui = doc.getElementById('ui'), b = this.btn = doc.createElement('button'), p = this.box = doc.createElement('section');
      b.id = 'b-dev'; b.innerHTML = '<span>DEV</span>'; b.setAttribute('aria-label', 'Abrir o painel DEV'); b.onclick = () => this.toggle(!this.open);
      p.id = 'dev'; p.hidden = true; p.innerHTML = HTML; ui.appendChild(b); ui.appendChild(p);
      this.at = {}; for (const n of p.querySelectorAll('[data-d]')) this.at[n.dataset.d] = n; for (const n of p.querySelectorAll('[data-n]')) this.at['n-' + n.dataset.n] = n;
      this.vel = Array.from(p.querySelectorAll('[data-v]')); this.say = p.querySelector('.d-diz'); this.bar = p.querySelector('.d-barra'); this.text = p.querySelector('textarea'); this.body = p.querySelector('.d-corpo'); this.why = p.querySelector('.d-partes'); this.link = p.querySelector('.d-zap');
      const on = (k, f) => { this.at[k].onclick = () => { this.g.sound.tap(); f(); }; };
      on('fecha', () => this.toggle(false)); on('auto', () => this.auto(!this.g.robot)); on('linhas', () => { this.data.lines = !this.data.lines; this.save(); this.refresh(); });
      on('grava', () => this.record(!this.log.on)); on('log', () => this.share(this.log.report(`${root.innerWidth}x${root.innerHeight} pontos`, this.g.store.data.tester), 'Log do jogador'));
      on('zap', () => this.zap());
      on('aplica', () => this.learn()); on('exporta', () => this.report()); on('padrao', () => this.reset());
      const m = this.mini = doc.createElement('div'); m.id = 'd-mini'; m.hidden = true; m.innerHTML = MINI; ui.appendChild(m);
      this.speedBtn = m.querySelector('[data-m=vel]');
      m.querySelector('#b-parar').onclick = () => { this.g.sound.tap(); this.stop(); };
      this.speedBtn.onclick = () => { this.g.sound.tap(); this.speed = SPEEDS[(SPEEDS.indexOf(this.speed) + 1) % SPEEDS.length]; this.refresh(); };
      m.querySelector('[data-m=abre]').onclick = () => { this.g.sound.tap(); this.toggle(true); };
      this.drag(p.querySelector('.d-topo'), p, 'win'); this.drag(m.querySelector('.d-pega'), m, 'mini');
      const rec = this.badge = doc.createElement('div'); rec.id = 'rec'; rec.hidden = true; rec.textContent = 'REC'; rec.title = 'Toque para parar a gravação'; rec.onclick = () => { this.g.sound.tap(); this.record(false); }; ui.appendChild(rec);
      root.addEventListener('resize', () => { this.place(p, 'win'); this.place(m, 'mini'); });
      for (const n of this.vel) n.onclick = () => { this.g.sound.tap(); this.speed = Number(n.dataset.v); this.refresh(); };
      this.refresh();
    }
    /* ---------- janelas flutuantes ---------- */
    drag(handle, el, key) {
      let id = null, ox = 0, oy = 0;
      handle.addEventListener('pointerdown', e => {
        if (e.target.closest('button')) return;
        const r = el.getBoundingClientRect(); id = e.pointerId; ox = e.clientX - r.left; oy = e.clientY - r.top;
        try { handle.setPointerCapture(id); } catch (x) { /* sem captura: arrasta só por cima da alça */ } e.preventDefault(); e.stopPropagation();
      });
      handle.addEventListener('pointermove', e => { if (e.pointerId !== id) return; this.data.pos[key] = { x: e.clientX - ox, y: e.clientY - oy }; this.place(el, key); e.preventDefault(); });
      const up = e => { if (e.pointerId !== id) return; id = null; this.save(); };
      handle.addEventListener('pointerup', up); handle.addEventListener('pointercancel', up);
    }
    /* Põe a janela onde a pessoa deixou, sem deixar sair da tela. */
    place(el, key) {
      const at = this.data.pos[key]; if (!at || el.hidden) return;
      const box = el.offsetParent || doc.documentElement, o = box.getBoundingClientRect(), r = el.getBoundingClientRect();
      const x = clamp(at.x, o.left, Math.max(o.left, o.right - r.width)), y = clamp(at.y, o.top, Math.max(o.top, o.bottom - r.height));
      el.style.right = el.style.bottom = 'auto'; el.style.transform = 'none'; el.style.left = x + 'px'; el.style.top = y + 'px';
      // confere onde caiu: a origem do CSS nem sempre é o canto da tela
      const q = el.getBoundingClientRect(); el.style.left = 2 * x - q.left + 'px'; el.style.top = 2 * y - q.top + 'px';
    }
    save() { T.save({ test: this.data.test, pos: this.data.pos, max: this.data.max, on: this.data.on, lines: this.data.lines, runs: this.data.runs, tune: this.data.tune }); }
    toggle(on) {
      this.open = on; this.box.hidden = !on; doc.getElementById('ui').classList.toggle('dev-aberto', on);
      if (on && !this.data.on) { this.data.on = true; this.save(); }      // a partir daqui as partidas passam a ser medidas
      this.refresh(); this.place(this.box, 'win');
    }
    /* Só no menu e na corrida, onde o canto está livre. */
    show(state) { const ok = state === 'MENU' || !!CCR.Game.RUNNING[state]; this.btn.hidden = !ok; if (!ok && this.open) this.toggle(false); else this.refresh(); for (const n of [this.box, this.btn]) n.classList.toggle('no-menu', state === 'MENU'); }

    /* ================= jogador de verdade ================= */
    record(on) {
      if (on && this.g.robot) this.g.quit();
      this.log.set(on); this.text.hidden = true;
      this.tell(on ? `Gravando. Feche este painel e entregue o celular para a pessoa jogar (${this.log.runs.length} partidas no caderno).` : 'Gravação parada. O caderno continua guardado.'); this.refresh();
    }
    event(e) { this.tele.event(e); if (!this.g.robot) this.log.event(e); }

    /* ================= robô ================= */
    auto(on) { if (this.trial) return; if (!on) { this.stop(); return; } this.text.hidden = true; this.tell(''); this.g.play(true); this.toggle(false); }
    /* Para o robô e já mostra o relatório, contando também a marca da corrida pela metade. */
    stop() {
      if (this.g.run.t > 3) this.mark(this.g.run.distance, this.g.run.maxAlt, false);
      this.g.quit(); this.toggle(true); this.report();
    }
    /* Maiores marcas do robô (distância em metros, como no resto do painel). */
    mark(d, a, whole) { const m = this.data.max; if (whole) m.n++; m.d = Math.max(m.d, d); m.a = Math.max(m.a, a); this.save(); }
    /* Uma corrida vai começar (de robô ou de gente). */
    started(robot) {
      const g = this.g; this.tele.on = false; g.run.world.probe = null;
      this.bot = robot ? new CCR.AutoPlayer(g.run, g.seed, 1) : null;
      if (robot || this.data.on) this.tele.begin(g.run, robot);
      if (!robot) this.log.start(g.run, Date.now());
      this.refresh();
    }
    before(dt) { if (this.bot) this.bot.step(dt); }
    after(dt) {
      this.tele.step(dt);
      if (this.g.run.over && !this.g.robot) this.log.end('parou', Date.now());
      if (this.g.run.over && this.tele.on) { const r = this.tele.end(); if (r && r.t > 3) { if (r.bot) this.mark(r.d, r.a, true); if (this.data.test) { this.data.runs = []; this.data.test = false; } this.data.runs.push(r); while (this.data.runs.length > T.KEEP) this.data.runs.shift(); this.zones = null; this.save(); this.refresh(); } }
    }

    /* ================= otimizador ================= */
    learn() {
      const g = this.g, runs = this.data.runs; if (this.trial) return;
      if (runs.length < LEAST) { this.tell(`Preciso de ${LEAST} partidas para aprender. Ligue o Auto-Play em 4x e espere um pouco.`); return; }
      if (g.inRun) g.quit();
      const d = g.store.data, seeds = Array.from({ length: TRACKS }, (_, i) => (g.newSeed() + i * 7919) >>> 0), two = T.propose(runs, CCR.tuning).slice(0, 2);
      this.trial = new T.Trial([CCR.tuning].concat(two), seeds, { vehicle: d.vehicle, levels: CCR.powers(d.levels), gifts: true }); this.bar.hidden = false;
      this.tell('Jogando as mesmas pistas com cada posicionamento...'); this.refresh();
    }
    /* Um pedacinho por quadro. Devolve true enquanto estiver ocupado. */
    work(ms) {
      const t = this.trial; if (!t) return false;
      this.bar.firstChild.style.width = pct(t.work(ms)); if (t.done) { this.trial = null; this.bar.hidden = true; this.judge(t); } return true;
    }
    judge(t) {
      const s = t.stats(); let k = 0; s.forEach((q, i) => { if (q.fun > s[k].fun) k = i; });
      const v = T.versus(t.res[0], t.res[k]), n = v.n;
      this.result = { before: s[0], after: s[k], kept: k === 0 || v.gain < Math.max(0.5, v.noise * 0.8) };      // ganho que cabe na sorte não conta
      if (this.result.kept) { this.tell(`Testei ${n} pistas com 3 posicionamentos: nenhum supera o atual com folga (nota ${dec(s[0].fun)}).`); this.refresh(); return; }
      CCR.tuning = this.data.tune = t.tunes[k]; this.data.runs = t.res[k].slice(-T.KEEP); this.data.test = true; this.zones = null; this.save();      // o relatório passa a mostrar o ajuste novo
      const sure = v.gain > v.noise * 2 ? '' : ' Diferença pequena: rode de novo para confirmar.';
      this.tell(`Aplicado! Diversão ${dec(s[0].fun)} para ${dec(s[k].fun)}, distância ${num(s[0].d)} para ${num(s[k].d)} m. Melhor em ${v.wins} de ${n} pistas.${sure}`); this.refresh();
    }
    reset() { if (this.trial) return; CCR.tuning = CCR.cleanTuning(null); this.data.tune = null; this.data.runs = []; this.data.test = false; this.data.max = { n: 0, d: 0, a: 0 }; this.zones = null; this.result = null; this.text.hidden = true; this.log.clear(); this.save(); this.tell('Posicionamento de fábrica de volta; medições e log do jogador apagados. Vale a partir da próxima partida.'); this.refresh(); }

    /* Resumo pronto para o WhatsApp: copia e oferece o atalho. Nada sai do aparelho sem a pessoa tocar. */
    zap() {
      const text = this.log.zap(this.g.store.data);
      this.share(text, 'Log para WhatsApp'); this.link.href = 'https://wa.me/?text=' + encodeURIComponent(text); this.link.hidden = false;
    }
    report() {
      const s = T.stats(this.data.runs), t = CCR.tuning, L = ['Clown Chaos Rider: relatório do Auto-Aprendiz', `Testador: ${this.g.store.data.tester || 'sem nome'}`, `Partidas completas do robô: ${this.data.max.n}`, `Maior distância do robô: ${num(this.data.max.d)} m`, `Maior altitude do robô: ${num(this.data.max.a)} m`, `Partidas nas médias: ${s.n}` + (this.data.test ? ' (do teste de comparação, não as que você viu)' : ''), `Distância Média: ${num(s.d)} m`, `Altitude Média: ${num(s.a)} m`, `Taxa de Coleta: ${pct(s.pick)}`, `Índice de Diversão: ${dec(s.fun)} de 100`, `Como a nota foi somada: ${split(s.parts)}`, `Tempo sem nada acontecer: ${pct(s.dead)}`, `Constelações completas por partida: ${dec(s.con)}`, 'Coleta por tipo:'];
      if (!s.n) L.splice(L.findIndex(x => x.startsWith('Partidas nas médias')), Infinity, 'Nenhuma partida completa ainda: deixe o robô terminar pelo menos uma para ter as médias.');
      for (const k in NAME) if (s.rate[k] !== undefined) L.push(`  ${NAME[k]}: ${pct(s.rate[k])}`);
      L.push('Posicionamento em uso:'); for (const k in t) L.push(`  ${NAME[k]}: quantidade ${dec(t[k].freq)}x, ` + (t[k].alt ? `altitude ${num(t[k].alt / 10)} m` : `${Math.abs(Math.round(t[k].dy / 10))} m ${t[k].dy > 0 ? 'abaixo' : 'acima'} do voo`));
      L.push('Dados: ' + JSON.stringify(t)); this.share(L.join('\n'), 'Relatório');
    }
    /* Mostra o texto, já selecionado, e tenta copiar. */
    share(text, what) {
      this.text.hidden = false; this.text.value = text; this.text.focus({ preventScroll: true }); this.text.select(); this.text.setSelectionRange(0, text.length);
      let ok = false; try { ok = doc.execCommand('copy'); } catch (e) { ok = false; }
      this.tell(ok ? what + ' copiado. É só colar numa mensagem.' : 'Segure o texto abaixo para copiar.'); this.text.scrollTop = 0; this.body.scrollTop = this.say.offsetTop - this.body.offsetTop - 8;
    }

    /* ================= painel ================= */
    tell(s) { this.say.textContent = s; }
    refresh() {
      const g = this.g, on = !!g.robot, s = T.stats(this.data.runs), busy = !!this.trial, put = (k, v) => { this.at['n-' + k].textContent = v; };
      this.at.auto.setAttribute('aria-pressed', String(on)); this.at.auto.textContent = on ? 'Parar e gerar relatório' : 'Ligar Auto-Play';
      if (!on) this.speed = 1;                  // acelerar é só com o robô jogando
      this.badge.hidden = !(this.log.on && !on);
      this.mini.hidden = !on || this.open; this.speedBtn.textContent = this.speed + 'x'; this.place(this.mini, 'mini');
      const ui = doc.getElementById('ui'); ui.classList.toggle('robo', on); ui.classList.toggle('correndo', !!g.inRun);
      this.why.textContent = s.n ? (this.data.test ? 'Números do teste de comparação. ' : '') + 'A nota soma: ' + split(s.parts) + '.' : 'A nota vai de 0 a 100 e aparece depois da primeira partida inteira.'; this.at.linhas.setAttribute('aria-pressed', String(this.data.lines));
      for (const n of this.vel) { n.setAttribute('aria-pressed', String(Number(n.dataset.v) === this.speed)); n.disabled = !on; }
      put('n', s.n); put('d', s.n ? num(s.d) + ' m' : '-'); put('a', s.n ? num(s.a) + ' m' : '-'); put('p', s.n ? pct(s.pick) : '-'); put('f', s.n ? dec(s.fun) : '-');
      for (const k of ['auto', 'aplica', 'padrao']) this.at[k].disabled = busy;
      this.btn.classList.toggle('on', on); this.btn.classList.toggle('rec', this.log.on && !on); this.btn.firstChild.textContent = this.log.on && !on ? 'REC' : 'DEV';
      this.at.grava.setAttribute('aria-pressed', String(this.log.on)); this.at.grava.textContent = this.log.on ? `Gravando (${this.log.runs.length})` : 'Gravar jogador';
    }

    /* ================= desenho no cenário ================= */
    draw(c, v) {
      if (!this.data.lines || !this.g.inRun) return;
      const runs = this.data.runs, k = 1 / v.z, lo = v.left - 400, hi = v.right + 400, T0 = this.g.run.terrain, zones = this.zones || (this.zones = T.deadZones(runs));
      c.save(); c.lineJoin = c.lineCap = 'round'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 ${14 * k}px Grandstander, sans-serif`;
      const label = (s, x, y, col) => { c.lineWidth = 4 * k; c.strokeStyle = CCR.sprites.INK; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y); };
      for (const z of zones) {
        if (z.x1 < lo || z.x0 > hi) continue;
        c.globalAlpha = 0.34; c.fillStyle = '#ff2338'; c.beginPath(); c.moveTo(z.x0, T0.base(z.x0) + 8); for (let x = z.x0; x <= z.x1; x += 60) c.lineTo(x, T0.base(x) + 8); for (let x = z.x1; x >= z.x0; x -= 60) c.lineTo(x, T0.base(x) - 150); c.closePath(); c.fill();
        c.globalAlpha = 1; label(`zona morta (${z.n})`, (z.x0 + z.x1) / 2, T0.base((z.x0 + z.x1) / 2) - 128, '#ffb3ba');
      }
      runs.forEach((r, i) => {
        const p = r.path; c.beginPath(); let pen = false, u = 0, w = 0;      // curva pelos pontos médios, para o arco sair redondo
        for (let j = 0; j < p.length; j += 2) { const x = p[j] * 10, y = p[j + 1] * 10; if (x < lo || x > hi) { pen = false; continue; } if (pen) c.quadraticCurveTo(u, w, (u + x) / 2, (w + y) / 2); else c.moveTo(x, y); pen = true; u = x; w = y; }
        c.globalAlpha = 0.62; c.lineWidth = 3 * k; c.strokeStyle = LINES[i % LINES.length]; c.stroke();
      });
      c.globalAlpha = 1; c.lineWidth = 2.5 * k; c.strokeStyle = CCR.sprites.INK;
      const dots = (key, col, R, tag) => { for (const r of runs) for (let j = 0; j < r[key].length; j += 2) { const x = r[key][j] * 10, y = r[key][j + 1] * 10; if (x < lo || x > hi || y < v.top - 60 || y > v.bottom + 60) continue; c.beginPath(); c.arc(x, y, R * k, 0, TAU); c.fillStyle = col; c.fill(); c.lineWidth = 2.5 * k; c.strokeStyle = CCR.sprites.INK; c.stroke(); if (tag) label(num(Math.max(0, -y - 30) / 10) + ' m', x, y - 17 * k, '#b6ffc9'); } };
      dots('loss', '#ff2338', 6, false); dots('peak', '#1fdc6b', 7, true); c.restore();
    }
  }
  CCR.Dev = Dev;
})(typeof globalThis !== 'undefined' ? globalThis : window);
