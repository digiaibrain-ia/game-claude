/* playlog.js — caderno das partidas de um jogador de verdade (modo DEV, "Gravar jogador").
   Fica só no aparelho, sem nome nem outro dado pessoal; sai como texto quando alguém pede.
   Sem tela e sem DOM: quem chama é o dev.js. */
(function (root) {
  'use strict';
  const CCR = root.CCR;
  const KEY = 'clown-chaos-rider:log', KEEP = 30;
  /* acontecimento do jogo -> coluna do caderno */
  const COUNT = {
    push: 'toques', perfect: 'perfeitas', hop: 'pulos', boost: 'riscos', empty: 'riscos sem buzina', grab: 'drone', 'drone-call': 'drone chamado',
    'cannon-in': 'canhão', 'trapeze-in': 'trapézio', ring: 'aro de fogo', tent: 'tenda', tramp: 'cama elástica', constel: 'constelação', planet: 'planeta',
    sat: 'satélite', junk: 'lixo', meteor: 'meteoro', gold: 'canhão dourado visto', galaxy: 'galáxia', gem: 'diamante', sos: 'socorro oferecido', rescue: 'socorro aceito', cow: 'vaca', 'ferris-in': 'roda-gigante', 'globe-in': 'globo da morte', popcorn: 'pipoca', fence: 'cerca', crates: 'caixas', boing: 'pulos de mola'
  };

  const num = v => (isFinite(v) && v > 0 ? Math.round(v) : 0);
  function clean(r) {
    if (!r || typeof r !== 'object') return null;
    const q = { veiculo: String(r.veiculo || '?').slice(0, 20), c: {}, fim: String(r.fim || '?').slice(0, 20) };
    for (const k of ['nivel', 's', 'd', 'a', 'estrelas', 'fps', 'lentos', 'pausas', 'volta']) q[k] = num(r[k]);
    for (const k in COUNT) { const n = r.c && num(r.c[COUNT[k]]); if (n) q.c[COUNT[k]] = n; }
    return q;
  }

  class PlayLog {
    constructor() { this.cur = null; this.last = null; this.endedAt = 0; this.load(); }
    load() {
      let raw = null; try { raw = JSON.parse(root.localStorage.getItem(KEY)); } catch (e) { raw = null; }
      raw = raw && typeof raw === 'object' ? raw : {};
      this.on = raw.on === true; this.runs = (Array.isArray(raw.runs) ? raw.runs : []).slice(-KEEP).map(clean).filter(Boolean);
    }
    save() { try { root.localStorage.setItem(KEY, JSON.stringify({ on: this.on, runs: this.runs })); } catch (e) { /* sem espaço: segue sem guardar */ } }
    set(on) { this.on = on; if (!on) this.cur = null; this.save(); }
    clear() { this.runs = []; this.cur = this.last = null; this.save(); }

    start(run, now) {
      if (!this.on) return;
      if (this.cur) this.end('recomeçou', now);
      if (this.last) this.last.volta = Math.max(1, num((now - this.endedAt) / 1000));       // quanto demorou para jogar de novo
      this.run = run; this.frames = 0; this.time = 0;
      this.cur = { veiculo: run.veh.id, nivel: Object.values(run.levels).reduce((a, b) => a + b, 0), c: {}, pausas: 0, lentos: 0, volta: 0 };
    }
    event(e) { const k = COUNT[e]; if (this.cur && k) this.cur.c[k] = (this.cur.c[k] || 0) + 1; }
    frame(dt) { if (!this.cur || !(dt > 0)) return; this.frames++; this.time += dt; if (dt > 1 / 30) this.cur.lentos++; }
    pause() { if (this.cur) this.cur.pausas++; }
    end(how, now) {
      const r = this.cur, run = this.run; if (!r) return; this.cur = null;
      if (run.t < 2) return;                                                   // entrou e saiu: não é uma partida
      Object.assign(r, { fim: how, s: num(run.t), d: run.distance, a: num(run.maxAlt), estrelas: run.stars, fps: this.time ? num(this.frames / this.time) : 0 });
      this.runs.push(r); while (this.runs.length > KEEP) this.runs.shift();
      this.last = r; this.endedAt = now; this.save();
    }

    report(screen) {
      const n = this.runs.length, sum = f => this.runs.reduce((a, r) => a + f(r), 0), avg = f => (n ? Math.round(sum(f) / n) : 0), back = this.runs.filter(r => r.volta > 0);
      const L = ['Clown Chaos Rider: log do jogador', `Tela: ${screen}`, `Partidas: ${n}`];
      if (!n) return L.concat('Nenhuma partida gravada ainda.').join('\n');
      L.push(`Tempo jogado: ${sum(r => r.s)} s (média ${avg(r => r.s)} s)`, `Distância média: ${avg(r => r.d)} m; maior: ${Math.max(...this.runs.map(r => r.d))} m`,
        `Quis jogar de novo: ${back.length} vezes; demorou em média ${back.length ? Math.round(back.reduce((a, r) => a + r.volta, 0) / back.length) : 0} s`,
        `Desenho: ${avg(r => r.fps)} quadros por segundo; quadros lentos: ${sum(r => r.lentos)}`, '', 'Partida a partida:');
      this.runs.forEach((r, i) => L.push(`${i + 1}) ${r.veiculo} nível ${r.nivel}: ${r.s} s, ${r.d} m, alt ${r.a} m, ${r.estrelas} estrelas, fim: ${r.fim}` + (r.pausas ? `, pausas ${r.pausas}` : '') + (r.volta ? `, voltou em ${r.volta} s` : '') +
        ' | ' + (Object.keys(r.c).map(k => `${k} ${r.c[k]}`).join(', ') || 'nada')));
      return L.join('\n');
    }
  }
  PlayLog.KEY = KEY; PlayLog.KEEP = KEEP;
  CCR.PlayLog = PlayLog;
})(typeof globalThis !== 'undefined' ? globalThis : window);
