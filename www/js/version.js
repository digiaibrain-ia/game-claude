/* version.js — a versão do jogo. É a ÚNICA fonte: não edite à mão, use
   node tools/versao.js 0.10.0   (acerta também package.json, Android e iOS).
   0.x = em teste; 1.0.0 fica para o lançamento nas lojas. */
(function (root) {
  'use strict';
  const CCR = root.CCR = root.CCR || {};
  CCR.VERSION = '0.25.0';
  CCR.VERSION_DATE = '01/01/2027';
})(typeof globalThis !== 'undefined' ? globalThis : window);
