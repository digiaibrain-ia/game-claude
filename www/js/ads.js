/* ads.js — anúncio premiado: a pessoa escolhe assistir e ganha a recompensa.
   No aplicativo usa o AdMob pela ponte nativa (como a loja faz com o RevenueCat).
   No navegador é uma simulação, para ver o fluxo sem conta e sem anúncio de verdade.
   Os códigos abaixo são os de TESTE do Google e devem continuar aqui: na versão da loja (Android),
   tools/set-public.js troca pelos da conta AdMob. No iOS a troca ainda é manual. */
(function (root) {
  'use strict';
  const CCR = root.CCR;
  const REWARDED = { android: 'ca-app-pub-3940256099942544/5224354917', ios: 'ca-app-pub-3940256099942544/1712485313' };
  const SIM_SECONDS = 3;

  class Ads {
    constructor(env) { this.env = env || root; this.busy = false; this.started = null; }
    get native() { const c = this.env.Capacitor; return !!(c && c.isNativePlatform && c.isNativePlatform()); }
    call(method, options) { return this.env.Capacitor.nativePromise('AdMob', method, options || {}); }
    /* Público com adolescentes: conteúdo até "Teen" e anúncios sem personalização. */
    init() {
      if (!this.started) this.started = this.call('initialize', { maxAdContentRating: 'Teen' }).catch(e => { this.started = null; throw e; });
      return this.started;
    }
    /* Resolve 'ok' (ganhou), 'cancel' (fechou antes), 'busy' ou 'error'. Só 'ok' dá recompensa. */
    rewarded() {
      if (this.busy) return Promise.resolve('busy');
      this.busy = true;
      const done = r => { this.busy = false; return r; };
      return (this.native ? this.showNative() : this.showSim()).then(done, e => done(e && e.code === 'REWARDED_AD_CANCELLED' ? 'cancel' : 'error'));
    }
    showNative() {
      const adId = REWARDED[this.env.Capacitor.getPlatform()];
      return this.init().then(() => this.call('prepareRewardVideoAd', { adId, npa: true })).then(() => this.call('showRewardVideoAd', { adId })).then(() => 'ok');
    }
    showSim() {
      const doc = this.env.document, box = doc.createElement('div');
      box.id = 'ad-sim'; box.setAttribute('role', 'dialog');
      box.innerHTML = '<div class="caixa"><div class="toldo"></div><div class="balcao"><h2>Anúncio de teste</h2><p>Aqui passa o vídeo de um anunciante.</p><p id="ad-tempo"></p>' +
        '<button class="bt" id="ad-ok" disabled>Receber prêmio</button><button class="bt" id="ad-fecha">Fechar sem ganhar</button></div></div>';
      doc.getElementById('ui').appendChild(box);
      const time = box.querySelector('#ad-tempo'), ok = box.querySelector('#ad-ok');
      return new Promise(resolve => {
        let left = SIM_SECONDS, timer = 0;
        const tick = () => { time.textContent = left > 0 ? `Espere ${left} s` : 'Pronto!'; ok.disabled = left > 0; if (left-- <= 0) this.env.clearInterval(timer); };
        const end = r => { this.env.clearInterval(timer); box.remove(); resolve(r); };
        ok.onclick = () => end('ok'); box.querySelector('#ad-fecha').onclick = () => end('cancel');
        timer = this.env.setInterval(tick, 1000); tick();
      });
    }
  }
  CCR.Ads = Ads;
})(typeof globalThis !== 'undefined' ? globalThis : window);
