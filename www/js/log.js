/* log.js — caderno técnico (ferramenta de desenvolvedor). Serve para achar travamentos e falhas
   olhando o que o jogo fez ANTES do problema. Carregado primeiro.
   O QUE NÃO FAZ: não comanda nada do jogo, não envia nada pela rede, não grava nome de jogador,
   senha, token ou chave. Só observa e guarda no aparelho. Qualquer erro aqui dentro é engolido.
   Cada evento: {sessao, n, t, app, card, tipo, acao, res, det, v, modo}; res = ok|info|aviso|falha.
   Uso no jogo: CCR.LOG.reg(card, tipo, acao, res, det) e CCR.LOG.contexto({rota, ver}).
   Gerenciador: www/logs_v1.0.html (ver docs/LOG.md). */
(function (root) {
  'use strict';
  const CCR = root.CCR = root.CCR || {}, doc = root.document;
  const APP = 'clown-chaos-rider', CANAL = 'ccr-dev-obs', KEY = 'clown-chaos-rider:log-tec', VIVO = 'clown-chaos-rider:log-vivo';
  const MEM = 4000, DISCO = 1500, APERTO = 400;
  const SEGREDO = /("?(?:senha|password|token|key|chave|authorization|secret|email|cpf)"?\s*[:=]\s*)("[^"]*"|[^\s,&}]+)/gi;
  /* acontecimentos que se repetem demais: entram só na contagem do pulso */
  const BARULHO = { push: 1, hop: 1, land: 1, boing: 1, wear: 1, perfect: 1 };

  const TELA = { BOOT: 'abrindo', MENU: 'menu', LAUNCH: 'largada', FLYING: 'voo', SPACE_PINBALL: 'espaço', DRONE_ASCENT: 'subida com o drone', SHOP: 'oficina', GARAGE: 'garagem' };
  const sessao = Math.random().toString(36).slice(2, 8), eventos = [];
  const conta = { toques: 0, post: 0, get: 0, lentos: 0, falhas: 0, travadas: 0, pior: 0, barulho: 0 };
  let n = 0, sujo = false, rota = 'abrindo', jogo = null, canal = null;
  const agora = () => (root.performance ? root.performance.now() : Date.now());
  const corta = (s, m) => String(s === undefined || s === null ? '' : s).replace(SEGREDO, '$1***').slice(0, m);
  const tenta = f => function () { try { return f.apply(this, arguments); } catch (e) { return undefined; } };
  const ler = k => { try { return JSON.parse(root.localStorage.getItem(k)); } catch (e) { return null; } };
  const por = (k, v) => { try { root.localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };

  const reg = tenta((card, tipo, acao, res, det) => {
    const e = { sessao, n: ++n, t: new Date().toISOString(), app: APP, card, tipo, acao: corta(acao, 160), res: res || 'info', det: det || null, v: CCR.VERSION || '?', modo: jogo && jogo.robot ? 'robo' : 'jogador' };
    eventos.push(e); if (eventos.length > MEM) eventos.splice(0, eventos.length - MEM);
    sujo = true; if (e.res === 'falha') conta.falhas++;
    if (canal) canal.postMessage({ k: 'ev', e });
    return e;
  });
  const gravar = tenta(() => { if (!sujo) return; sujo = false; if (!por(KEY, eventos.slice(-DISCO))) por(KEY, eventos.slice(-APERTO)); });

  /* ---------- sessão ---------- */
  const antigos = ler(KEY); if (Array.isArray(antigos)) for (const e of antigos.slice(-DISCO)) if (e && e.sessao && e.t) eventos.push(e);
  const ultima = ler(VIVO);
  const sinal = limpo => por(VIVO, { sessao, ts: Date.now(), limpo });
  tenta(() => {
    const w = root.screen || {}, nav = root.navigator || {};
    reg('sessao', 'abertura', 'Jogo aberto', 'info', { tela: `${w.width}x${w.height}`, janela: `${root.innerWidth}x${root.innerHeight}`, toque: nav.maxTouchPoints || 0, aparelho: corta(nav.userAgent, 180) });
    if (ultima && ultima.limpo === false) reg('sessao', 'nao-fechou', 'A sessão anterior NÃO fechou (travou, caiu ou desligou)', 'falha', { anterior: ultima.sessao, ultimoSinal: new Date(ultima.ts).toISOString() });
  })();

  /* ---------- canal para o gerenciador ---------- */
  tenta(() => {
    if (!root.BroadcastChannel || !doc) return; canal = new root.BroadcastChannel(CANAL);
    canal.onmessage = tenta(m => { if (m.data && m.data.k === 'pede') canal.postMessage({ k: 'backlog', eventos: eventos.slice(-DISCO) }); });
  })();

  /* ---------- texto para copiar ---------- */
  function resumo(list) {
    const por_ = k => list.reduce((a, e) => { a[e[k]] = (a[e[k]] || 0) + 1; return a; }, {});
    return { total: list.length, sessoes: Object.keys(por_('sessao')).length, de: list.length ? list[0].t : null, ate: list.length ? list[list.length - 1].t : null, resultado: por_('res'), tipo: por_('tipo'), card: por_('card'), versoes: Object.keys(por_('v')) };
  }
  /* Cada falha com os 12 eventos de antes, depois os mais novos (até 300), dentro de `teto` letras.
     As falhas entram primeiro: quando falta espaço, o que sai é o enchimento mais antigo. */
  function texto(teto) {
    const pega = new Map(); let size = 0;
    const poe = i => { if (pega.has(i)) return true; const l = JSON.stringify(eventos[i]); if (size + l.length + 2 > (teto || 60000) && pega.size) return false; size += l.length + 2; pega.set(i, l); return true; };
    let falhas = 0; for (let i = eventos.length - 1; i >= 0 && falhas < 20; i--) if (eventos[i].res === 'falha') { falhas++; for (let j = i; j >= Math.max(0, i - 12); j--) poe(j); }
    for (let i = eventos.length - 1; i >= Math.max(0, eventos.length - 300); i--) if (!poe(i)) break;
    const ordem = Array.from(pega.keys()).sort((a, b) => a - b), fica = ordem.map(i => eventos[i]), linhas = ordem.map(i => pega.get(i));
    return `{"formato":"bt2-dev-obs/1","gerador":"log.js ${CCR.VERSION}","geradoEm":"${new Date().toISOString()}","resumo":${JSON.stringify(resumo(fica))},"eventos":[\n${linhas.join(',\n')}\n]}`;
  }

  /* ---------- o que se observa na página ---------- */
  let ultimoBatimento = agora(), pular = 0, antes = null, paradas = 0, batidas = 0, quadros = 0, tempo = 0, gas = null;
  const nomeDe = el => el.id ? '#' + el.id : el.getAttribute && el.getAttribute('data-d') ? 'dev:' + el.getAttribute('data-d') : el.getAttribute && el.getAttribute('data-m') ? 'mini:' + el.getAttribute('data-m') : (el.tagName || '?').toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : '');

  function observar() {
    let dedo = null;
    doc.addEventListener('pointerdown', tenta(ev => {
      conta.toques++;
      const el = (ev.target.closest && ev.target.closest('button,a,input,canvas')) || ev.target, t0 = agora(), d = dedo = { el, x: ev.clientX, y: ev.clientY, t0, ms: null, antes: String(el.className || '') };
      root.requestAnimationFrame(() => root.requestAnimationFrame(tenta(() => {
        d.ms = Math.round(agora() - t0); if (el.tagName === 'CANVAS' || doc.hidden) return;
        const depois = String(el.className || ''); reg('controle', 'toque', 'Toque em ' + nomeDe(el) + ' (tela reagiu em ' + d.ms + ' ms)', d.ms > 500 ? 'falha' : d.ms > 150 ? 'aviso' : 'ok', { ms: d.ms, antes: d.antes, depois });
      })));
    }), { capture: true, passive: true });
    doc.addEventListener('pointerup', tenta(ev => {
      const d = dedo; dedo = null; if (!d || d.el.tagName !== 'CANVAS') return;
      const px = Math.round(Math.hypot(ev.clientX - d.x, ev.clientY - d.y)), dur = Math.round(agora() - d.t0);
      reg('controle', 'gesto', (px > 24 ? 'Risco de ' + px + ' px' : dur > 300 ? 'Dedo segurado por ' + dur + ' ms' : 'Toque na tela'), d.ms > 500 ? 'falha' : d.ms > 150 ? 'aviso' : 'info', { px, dur, reacao: d.ms, dx: Math.round(ev.clientX - d.x), dy: Math.round(ev.clientY - d.y), rota });
    }), { capture: true, passive: true });
    doc.addEventListener('pointercancel', tenta(() => { dedo = null; reg('controle', 'cancelado', 'O aparelho cancelou o toque', 'aviso', { rota }); }), { capture: true, passive: true });

    root.addEventListener('error', tenta(ev => reg('sistema', 'erro', 'Erro no jogo: ' + corta(ev.message, 120), 'falha', { arquivo: corta(String(ev.filename || '').split('/').pop().split('?')[0], 40), linha: ev.lineno || 0, rota })));
    root.addEventListener('unhandledrejection', tenta(ev => reg('sistema', 'erro', 'Promessa sem tratamento: ' + corta(ev.reason && ev.reason.message || ev.reason, 120), 'falha', { rota })));
    root.addEventListener('offline', () => reg('sistema', 'rede', 'Sem internet', 'aviso'));
    root.addEventListener('online', () => reg('sistema', 'rede', 'Internet voltou', 'info'));
    doc.addEventListener('visibilitychange', tenta(() => { pular = 3; const h = doc.hidden; reg('sessao', 'aba', h ? 'Jogo foi para segundo plano' : 'Jogo voltou para a tela', 'info'); sinal(h); gravar(); }));
    root.addEventListener('pagehide', tenta(() => { sinal(true); gravar(); }));

    tenta(() => { new root.PerformanceObserver(l => { for (const i of l.getEntries()) if (i.duration >= 200) { conta.travadas++; reg('sistema', 'tarefa-longa', 'Tarefa longa de ' + Math.round(i.duration) + ' ms', i.duration > 1000 ? 'falha' : 'aviso', { ms: Math.round(i.duration), rota }); } }).observe({ entryTypes: ['longtask'] }); })();

    /* chamadas de rede: o pedido segue igual; só se anota o que aconteceu */
    const real = root.fetch;
    if (real) root.fetch = function (input, init) {
      const metodo = String((init && init.method) || (input && input.method) || 'GET').toUpperCase(), t0 = agora();
      const onde = tenta(() => new URL(typeof input === 'string' ? input : input.url, root.location.href).pathname)() || '?';
      const corpo = init && typeof init.body === 'string' ? corta(init.body, 80) : undefined, le = metodo === 'GET';
      const fim = tenta((status, erro) => {
        const ms = Math.round(agora() - t0), ruim = !!erro || status >= 400; if (le) conta.get++; else conta.post++;
        if (le && !ruim && ms <= 800) return; if (le && ms > 800) conta.lentos++;
        reg('sistema', 'rede', `${metodo} ${corta(onde, 60)} ${erro || status} em ${ms} ms`, ruim ? 'falha' : ms < 2500 ? 'ok' : 'aviso', { metodo, ms, status: status || 0, corpo });
      });
      return real.apply(this, arguments).then(r => { fim(r.status); return r; }, e => { fim(0, 'sem resposta'); throw e; });
    };

    /* relógio: atraso do próprio timer quer dizer que o aparelho travou */
    sinal(false);
    root.setInterval(tenta(() => {
      const t = agora(), atraso = Math.round(t - ultimoBatimento - 250); ultimoBatimento = t;
      if (pular > 0) pular--; else if (!doc.hidden && atraso > 300) { conta.travadas++; conta.pior = Math.max(conta.pior, atraso); reg('sistema', 'travada', 'Jogo parou por ' + atraso + ' ms', atraso > 1500 ? 'falha' : 'aviso', { ms: atraso, rota }); }
      batidas++; if (batidas % 4 === 0 && !doc.hidden) sinal(false); if (batidas % 8 === 0) gravar();
      if (batidas % 120 === 0) pulso();
      /* corrida que não anda por 3 s, sem pausa e sem replay */
      const g = jogo;
      if (g && g.inRun && !g.paused && !doc.hidden && !(g.replay && g.replay.on) && !(g.dev && g.dev.trial) && !g.run.over) { if (antes === g.run.t) { if (++paradas === 12) reg('corrida', 'parada', 'A corrida ficou parada por 3 s', 'falha', { rota, t: Math.round(g.run.t) }); } else paradas = 0; antes = g.run.t; } else { paradas = 0; antes = null; }
    }), 250);
  }
  const pulso = tenta(() => {
    const m = root.performance && root.performance.memory;
    reg('sistema', 'pulso', 'Pulso de 30 s', 'info', { toques: conta.toques, post: conta.post, get: conta.get, getLentos: conta.lentos, falhas: conta.falhas, travadas: conta.travadas, maiorAtraso: conta.pior, repetidos: conta.barulho, fps: tempo ? Math.round(quadros / tempo) : 0, memoriaMB: m ? Math.round(m.usedJSHeapSize / 1048576) : null, nos: doc.getElementsByTagName('*').length, log: eventos.length });
    quadros = 0; tempo = 0;
  });

  /* ---------- o que o jogo conta (chamadas em main.js) ---------- */
  const ligar = tenta(g => {
    jogo = g;
    const save = g.store.save.bind(g.store); let semDisco = false;
    g.store.save = () => { const ok = save(); if (!ok && !semDisco) reg('sistema', 'salvar', 'Não foi possível salvar o progresso', 'falha'); semDisco = !ok; return ok; };
    if (g.iap) { const buy = g.iap.buy.bind(g.iap); g.iap.buy = id => { reg('loja', 'compra', 'Compra pedida: ' + corta(id, 40), 'info'); return buy(id).then(r => { reg('loja', 'compra', 'Compra ' + corta(id, 40) + ': ' + r.status, r.status === 'ok' ? 'ok' : r.status === 'error' ? 'falha' : 'aviso'); return r; }); }; }
  });
  const evento = tenta(nome => {
    if (jogo && jogo.robot) return;
    if (BARULHO[nome]) { conta.barulho++; return; }
    const nomes = CCR.PlayLog && CCR.PlayLog.COUNT, label = nomes && nomes[nome]; if (!label) return;
    reg('corrida', 'evento', label.charAt(0).toUpperCase() + label.slice(1), nome === 'empty' ? 'aviso' : 'info', { e: nome, t: jogo ? Math.round(jogo.run.t * 10) / 10 : 0 });
  });
  /* Um quadro do jogo: conta os quadros e confere se o Gás apertado acelerou mesmo. */
  const quadro = tenta((g, dt) => {
    quadros++; tempo += dt;
    const r = g.run, apertado = !!(g.inRun && !g.robot && !g.paused && r.gas);
    if (apertado) { gas = gas || { dedo: 0, uso: 0, fase: r.phase }; gas.dedo += dt; if (r.gassing) gas.uso += dt; }
    else if (gas) { if (gas.dedo >= 0.6) reg('controle', 'gas', `Gás: dedo ${gas.dedo.toFixed(1)} s, acelerou ${gas.uso.toFixed(1)} s`, gas.uso ? 'ok' : 'aviso', { fase: gas.fase }); gas = null; }
  });

  CCR.LOG = {
    reg, evento, quadro, jogo: ligar, texto, gravar, eventos,
    contexto: tenta(c => { const r = c.rota && (TELA[c.rota] || c.rota); if (r && r !== rota) { rota = r; reg('menu', 'tela', 'Tela: ' + rota, 'info'); } if (c.ver) CCR.VERSION = c.ver; })
  };
  if (doc) tenta(observar)();
})(typeof globalThis !== 'undefined' ? globalThis : window);
