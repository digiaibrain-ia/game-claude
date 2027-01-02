/* playlog.js — caderno das partidas de jogadores de verdade (menu "Jogador").
   Fica só no aparelho; cada partida leva a identificação de quem jogou (idJogadorNome), e o texto
   só sai quando alguém pede. Sem tela e sem DOM: quem chama é o dev.js e o player.js. */
(function (root) {
  'use strict';
  const CCR = root.CCR;
  const KEY = 'clown-chaos-rider:log', KEEP = 30;
  /* acontecimento do jogo -> coluna do caderno */
  const COUNT = {
    push: 'toques', perfect: 'perfeitas', hop: 'pulos', boost: 'riscos', empty: 'riscos sem buzina', grab: 'drone', 'drone-call': 'drone chamado',
    'cannon-in': 'canhão', 'cannon-gold': 'canhão na mosca', 'trapeze-in': 'trapézio', ring: 'aro de fogo', tent: 'tenda', tramp: 'cama elástica', constel: 'constelação', planet: 'planeta',
    sat: 'satélite', junk: 'lixo', meteor: 'meteoro', gold: 'canhão dourado visto', galaxy: 'galáxia', gem: 'diamante', 'swipe-gold': 'risco dourado', 'wind-pass': 'furou o vento', 'close-call': 'quase deu ruim', 'roof-cannon': 'canhão no teto', 'heist-start': 'assalto', 'gully-in': 'caiu na ribanceira', 'gully-over': 'pulou a ribanceira', 'twister-in': 'furacão', 'police-start': 'perseguição da polícia', 'police-away': 'despistou a polícia', busted: 'preso', weather: 'clima', 'weather-in': 'clima pegou', 'police-near': 'polícia encostou', 'police-swap': 'polícia trocou de veículo', 'hail-pop': 'quicou no vento de pipoca', 'stream-hit': 'bateu em coisa no vento', 'stream-bonus': 'pegou o ímã', surf: 'surfou o vento', dodge: 'desviou tocando', 'stream-trick': 'show no vento', 'heist-hit': 'batida no carrinho', 'heist-win': 'dinheiro recuperado', sos: 'socorro oferecido', rescue: 'socorro aceito', cow: 'vaca', card: 'carta', 'ferris-in': 'roda-gigante', 'globe-in': 'globo da morte', popcorn: 'pipoca', keg: 'barril no ar', barrel: 'barril', lona: 'lona', 'swirl-in': 'redemoinho', 'booth-in': 'cabine', bonk: 'pedra na cara', 'rock-top': 'pulou na pedra', rock: 'pedra esmagada', 'cart-in': 'carona no carrinho', fan: 'ventilador', comet: 'cometa', 'hole-in': 'buraco de gravidade', party: 'chuva de confete', nails: 'pregos', ouch: 'pisou nos pregos', snap: 'armadilha', dodge: 'salto por cima', hoop: 'argola', ticket: 'ingresso dourado', break: 'desmontou', fence: 'cerca', crates: 'caixas', boing: 'pulos de mola', 'booth-in': 'cabine', 'booth-swap': 'trocou de veículo', 'gas-launch': 'lançou ao soltar', hydrant: 'hidrante', crest: 'decolou na colina', flip: 'mortais', wear: 'rodinhas quentes', land: 'pousos'
  };

  /* "Ana Lúcia" vira idJogadorAnaLucia. */
  CCR.playerId = name => 'idJogador' + (String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^A-Za-z0-9]+/).filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).join('') || 'SemNome');

  const num = v => (isFinite(v) && v > 0 ? Math.round(v) : 0);
  function clean(r) {
    if (!r || typeof r !== 'object') return null;
    const q = { veiculo: String(r.veiculo || '?').slice(0, 20), c: {}, fim: String(r.fim || '?').slice(0, 20) };
    for (const k of ['nivel', 's', 'd', 'a', 'estrelas', 'fps', 'lentos', 'pausas', 'volta', 'cargas', 'calor', 'vmax', 'gasDedo', 'gasUso']) q[k] = num(r[k]);
    if (num(r.indi)) q.indi = Math.min(100, num(r.indi));
    if (r.etapa) q.etapa = String(r.etapa).slice(0, 10);
    if (r.evo) q.evo = String(r.evo).slice(0, 120);
    q.fase = String(r.fase || '').slice(0, 14); if (r.id) q.id = String(r.id).slice(0, 40);
    for (const k in COUNT) { const n = r.c && num(r.c[COUNT[k]]); if (n) q.c[COUNT[k]] = n; }
    return q;
  }

  /* Nota média de diversão das partidas que têm uma. */
  const indiLine = R => { const v = R.filter(r => r.indi); return v.length ? `INDI (diversão, 0 a 100): média ${Math.round(v.reduce((a, r) => a + r.indi, 0) / v.length)} em ${v.length} partidas` : ''; };

  class PlayLog {
    constructor() { this.cur = null; this.last = null; this.endedAt = 0; this.load(); }
    load() {
      let raw = null; try { raw = JSON.parse(root.localStorage.getItem(KEY)); } catch (e) { raw = null; }
      raw = raw && typeof raw === 'object' ? raw : {};
      /* jogador de verdade é gravado sozinho; só deixa de gravar se alguém desligar */ this.on = raw.on !== false; this.runs = (Array.isArray(raw.runs) ? raw.runs : []).slice(-KEEP).map(clean).filter(Boolean);
    }
    save() { try { root.localStorage.setItem(KEY, JSON.stringify({ on: this.on, runs: this.runs })); } catch (e) { /* sem espaço: segue sem guardar */ } }
    set(on) { this.on = on; if (!on) this.cur = null; this.save(); }
    /* Partidas de uma pessoa; as antigas, sem identificação, valem para qualquer uma. */
    mine(name) { const id = CCR.playerId(name); return this.runs.filter(r => !r.id || r.id === id); }
    clear(id) { this.runs = id ? this.runs.filter(r => r.id && r.id !== id) : []; this.cur = this.last = null; this.save(); }

    start(run, now, id) {
      if (!this.on) return;
      if (this.cur) this.end('recomeçou', now);
      if (this.last && (!id || this.last.id === id)) this.last.volta = Math.max(1, num((now - this.endedAt) / 1000));       // quanto demorou para jogar de novo
      this.run = run; this.frames = 0; this.time = 0; this.vmax = 0; this.dedo = 0; this.uso = 0;
      this.cur = { id, veiculo: run.veh.id, nivel: Math.round(Object.values(run.levels).reduce((a, b) => a + b, 0)), c: {}, pausas: 0, lentos: 0, volta: 0, etapa: run.feat ? (run.feat.galaxy ? 'completa' : CCR.PHASES.tiers[run.feat.tier].run + '+') : '', evo: Object.keys(CCR.THEMES).filter(k => run.themes && run.themes[k]).map(k => CCR.THEMES[k].name).join(' + ') || 'nenhuma' };
    }
    /* A partida de agora como está, para não se perder se a página recarregar (veja resume.js). */
    snapshot() { return this.cur ? Object.assign({}, this.cur, this.numbers(), { c: Object.assign({}, this.cur.c), fim: 'interrompida', bruto: { frames: this.frames, time: this.time, vmax: this.vmax, dedo: this.dedo, uso: this.uso } }) : null; }
    broken(r) { const q = r && clean(r); if (!q || !this.on) return; this.runs.push(q); while (this.runs.length > KEEP) this.runs.shift(); this.save(); }
    /* Continuou: a partida interrompida sai da lista e volta a contar de onde estava. */
    resume(r) {
      if (!this.cur || !r) return; const last = this.runs[this.runs.length - 1]; if (last && last.fim === 'interrompida' && last.id === r.id && last.d === num(r.d)) this.runs.pop();
      Object.assign(this.cur, { c: Object.assign({}, r.c), pausas: num(r.pausas), lentos: num(r.lentos), meio: true }); Object.assign(this, r.bruto); this.save();
    }
    numbers() { const run = this.run; return { s: num(run.t), d: run.distance, a: num(run.maxAlt), estrelas: run.stars, cargas: run.charges, calor: Math.round(run.wear * 100), vmax: Math.round(this.vmax / 10), fase: run.galaxy ? 'galáxia' : run.phase === 'SPACE_PINBALL' ? 'espaço' : run.phase === 'LAUNCH' ? 'ladeira' : 'voo', gasDedo: num(this.dedo), gasUso: num(this.uso), fps: this.time ? num(this.frames / this.time) : 0 }; }
    event(e) { const k = COUNT[e]; if (this.cur && k) this.cur.c[k] = (this.cur.c[k] || 0) + 1; }
    frame(dt) { if (!this.cur || !(dt > 0)) return; if (this.run && this.run.body && this.run.body.speed > this.vmax) this.vmax = this.run.body.speed; this.frames++; this.time += dt; if (dt > 1 / 30) this.cur.lentos++;
      if (this.run && this.run.gas) this.dedo += dt; if (this.run && this.run.gassing) this.uso += dt; }     // gás: tempo com o dedo e tempo que acelerou de fato
    pause() { if (this.cur) this.cur.pausas++; }
    end(how, now, indi) {
      const r = this.cur, run = this.run; if (!r) return; this.cur = null;
      if (indi > 0 && !r.meio) r.indi = Math.round(indi);
      if (run.t < 2) return;                                                   // entrou e saiu: não é uma partida
      Object.assign(r, this.numbers(), { fim: how });
      this.runs.push(r); while (this.runs.length > KEEP) this.runs.shift();
      this.last = r; this.endedAt = now; this.save();
    }

    report(screen, name) {
      const R = this.mine(name), n = R.length, sum = f => R.reduce((a, r) => a + f(r), 0), avg = f => (n ? Math.round(sum(f) / n) : 0), back = R.filter(r => r.volta > 0);
      const L = [`Clown Chaos Rider v${CCR.VERSION}: log do jogador`, `ID: ${CCR.playerId(name)}`, `Jogador: ${name || 'sem nome'}`, `Tela: ${screen}`, `Partidas: ${n}`];
      if (!n) return L.concat('Nenhuma partida gravada ainda.').join('\n');
      L.push(`Tempo jogado: ${sum(r => r.s)} s (média ${avg(r => r.s)} s)`, `Distância média: ${avg(r => r.d)} m; maior: ${Math.max(...R.map(r => r.d))} m`,
        `Quis jogar de novo: ${back.length} vezes; demorou em média ${back.length ? Math.round(back.reduce((a, r) => a + r.volta, 0) / back.length) : 0} s`,
        `Desenho: ${avg(r => r.fps)} quadros por segundo; quadros lentos: ${sum(r => r.lentos)}`, '', 'Partida a partida:');
      const note = indiLine(R); if (note) L.splice(L.length - 2, 0, note);
      R.forEach((r, i) => L.push(`${i + 1}) ${r.veiculo} nível ${r.nivel}` + (r.etapa ? `, etapa ${r.etapa}` : '') + ': ' + (r.indi ? `INDI ${r.indi}, ` : '') + `${r.s} s, ${r.d} m, alt ${r.a} m, ${r.estrelas} estrelas, fim: ${r.fim}` + (r.pausas ? `, pausas ${r.pausas}` : '') + (r.volta ? `, voltou em ${r.volta} s` : '') + `, acabou na fase ${r.fase || '?'} com ${r.cargas} buzinas, rodinhas ${r.calor}% quentes, pico ${r.vmax} km/h` + (r.evo ? `, evoluções: ${r.evo}` : '') + (r.gasDedo ? `, gás: dedo ${r.gasDedo} s, acelerou ${r.gasUso} s` : '') +
        ' | ' + (Object.keys(r.c).map(k => `${k} ${r.c[k]}`).join(', ') || 'nada')));
      return L.join('\n');
    }
  }
  /* Resumo curto para mandar numa conversa. `d` é o que o jogo já guarda (nome, veículo, recordes);
     buzinas e zonas de queda só existem para as partidas gravadas. */
  PlayLog.prototype.zap = function (d) {
    const R = this.mine(d.tester), name = id => (CCR.VEHICLES ? CCR.vehicle(id).name : id), sum = k => R.reduce((a, r) => a + (r.c[k] || 0), 0), used = {}, zones = {};
    for (const r of R) { used[r.veiculo] = (used[r.veiculo] || 0) + 1; const z = Math.floor(r.d / 500) * 500; zones[z] = (zones[z] || 0) + 1; }
    const horns = sum('riscos'), note = indiLine(R), L = [`*Clown Chaos Rider* v${CCR.VERSION}`, `ID: ${CCR.playerId(d.tester)}`, `Jogador: ${d.tester || 'sem nome'}`,
      `Veículo: ${name(d.vehicle)}` + (R.length ? ` (gravadas: ${Object.keys(used).map(k => `${name(k)} ${used[k]}`).join(', ')})` : ''),
      `Partidas: ${d.runs} no total, ${R.length} gravadas`,
      ...(note ? [note] : []), `Distância máx: ${Math.max(d.best.distance, ...R.map(r => r.d))} m`, `Altitude máx: ${Math.max(d.best.altitude, ...R.map(r => r.a))} m`];
    if (!R.length) return L.concat('Buzinas e zonas de queda: a gravação é automática: jogue (sem o robô) e copie de novo.').join('\n');
    const add = f => R.reduce((a, r) => a + (f(r) || 0), 0);
    L.push(`Tempo jogado: ${add(r => r.s)} s (média ${Math.round(add(r => r.s) / R.length)} s)`, `Estrelas: ${add(r => r.estrelas)} (média ${Math.round(add(r => r.estrelas) / R.length)})`);
    L.push(`Uso de buzinas: ${horns} (média ${(horns / R.length).toFixed(1).replace('.', ',')} por partida; sem carga: ${sum('riscos sem buzina')})`,
      'Zonas de queda: ' + Object.keys(zones).map(Number).sort((a, b) => a - b).map(z => `${z}-${z + 500} m: ${zones[z]}`).join(', '));
    const tot = {}; for (const r of R) for (const k in r.c) tot[k] = (tot[k] || 0) + r.c[k];
    L.push('O que aconteceu (total): ' + (Object.keys(tot).sort((a, b) => tot[b] - tot[a]).map(k => `${k} ${tot[k]}`).join(', ') || 'nada'));
    L.push('', 'Últimas partidas:');
    R.slice(-6).forEach((r, i, a) => L.push(`${R.length - a.length + i + 1}) ${name(r.veiculo)}: ${r.s} s, ${r.d} m, alt ${r.a} m, ${r.estrelas} estrelas, fim ${r.fase || '?'} (${r.fim})` + (r.volta ? `, voltou em ${r.volta} s` : '') + ' | ' + (Object.keys(r.c).map(k => `${k} ${r.c[k]}`).join(', ') || 'nada')));
    return L.join('\n');
  };
  PlayLog.KEY = KEY; PlayLog.KEEP = KEEP; PlayLog.COUNT = COUNT;
  CCR.PlayLog = PlayLog;
})(typeof globalThis !== 'undefined' ? globalThis : window);
