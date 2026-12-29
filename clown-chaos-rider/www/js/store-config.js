/* store-config.js — chaves PÚBLICAS do SDK do RevenueCat (veja DEPLOY.md).
   Vazias aqui: o build na nuvem preenche a partir dos Secrets do GitHub (tools/set-keys.js).
   Nunca coloque aqui uma chave secreta (sk_...). */
(function (root) {
  'use strict';
  root.CCR.STORE_KEYS = { android: '', ios: '' };
})(typeof globalThis !== 'undefined' ? globalThis : window);
