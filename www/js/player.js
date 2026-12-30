/* player.js — menu "Jogador": nome, identificação (idJogadorNome), gravação e log das partidas de
   uma pessoa de verdade. Separado do painel DEV, que só cuida do robô (id sempre DEV).
   Tudo fica no aparelho; o log só sai quando alguém toca em copiar. */
(function (root) {
  'use strict';
  const CCR = root.CCR, doc = root.document;

  class Player {
    constructor(game) {
      this.g = game; this.box = doc.getElementById('testador'); this.at = {}; this.sure = false;
      for (const n of this.box.querySelectorAll('[id]')) this.at[n.id] = n;
      const e = this.at, on = (id, f) => { e[id].onclick = () => { game.sound.tap(); f(); }; };
      on('b-t-salvar', () => this.save(e['t-nome'].value)); on('b-t-pular', () => this.close());
      on('t-grava', () => { const D = game.dev; D.record(!D.log.on); this.refresh(); });
      on('t-zap', () => { const t = this.log.zap(game.store.data); this.copy(t, 'Resumo copiado. Cole no WhatsApp ou toque no botão verde.'); e['t-abre'].href = 'https://wa.me/?text=' + encodeURIComponent(t); e['t-abre'].hidden = false; });
      on('t-log', () => this.copy(this.log.report(`${root.innerWidth}x${root.innerHeight} pontos`, game.store.data.tester), 'Log completo copiado.'));
      // apagar pede um segundo toque
      on('t-apaga', () => { if (!this.sure) { this.sure = true; e['t-apaga'].textContent = 'Toque de novo para apagar'; return; } this.log.clear(CCR.playerId(game.store.data.tester)); this.clean(); this.refresh(); e['t-diz'].textContent = 'Log apagado.'; });
      e['t-nome'].addEventListener('input', () => this.refresh());
      e['t-nome'].addEventListener('keydown', ev => { if (ev.key === 'Enter') this.save(e['t-nome'].value); });
    }
    get log() { return this.g.dev.log; }
    open() { this.at['t-nome'].value = this.g.store.data.tester; this.clean(); this.refresh(); this.box.hidden = false; }
    clean() { const e = this.at; this.sure = false; e['t-apaga'].textContent = 'Apagar log'; e['t-texto'].hidden = e['t-abre'].hidden = true; e['t-diz'].textContent = ''; }
    close() { this.g.store.data.asked = true; this.g.store.save(); this.at['t-nome'].blur(); this.box.hidden = true; this.g.ui.refresh(); }
    save(name) { this.g.store.data.tester = String(name).replace(/\s+/g, ' ').trim().slice(0, 24); this.close(); }
    refresh() {
      const e = this.at, d = this.g.store.data, known = !!d.tester, log = this.log;
      e['t-id'].textContent = CCR.playerId(e['t-nome'].value);
      e['t-mais'].hidden = !known; e['b-t-pular'].textContent = known ? 'Fechar' : 'Agora não';
      const n = log.mine(d.tester).length; e['t-grava'].textContent = log.on ? 'Gravação ligada' : 'Gravação desligada'; e['t-grava'].setAttribute('aria-pressed', String(log.on));
      e['t-quantas'].textContent = n === 1 ? '1 partida gravada' : `${n} partidas gravadas`;
    }
    copy(text, say) { const t = this.at['t-texto']; t.hidden = false; this.at['t-diz'].textContent = CCR.copyText(t, text) ? say : 'Segure o texto abaixo para copiar.'; }
  }
  CCR.Player = Player;
})(typeof globalThis !== 'undefined' ? globalThis : window);
