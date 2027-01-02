/* challenge.js — desafio "mesma pista" e selo engraçado da corrida. Sem tela e sem DOM.
   O desafio é um código de 12 letras: a semente da pista, a distância a bater e se era uma
   primeira corrida (que tem ladeira própria), com um dígito de conferência. Não leva nome nem
   nenhum dado de quem jogou, e não precisa de servidor nem de login. */
(function (root) {
  'use strict';
  const CCR = root.CCR;
  const ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';              // sem I, L, O e U, que se confundem
  const MAX = 1048575;                                         // 20 bits para a distância (m)

  const check = s => { let n = 7; for (let i = 0; i < s.length; i++) n = (n * 31 + ABC.indexOf(s[i]) + 1) % 1021; return ABC[n % 32]; };
  /* { seed, dist, first } -> 'XXXX-XXXX-XXXX' */
  function encode(q) {
    const bits = [], put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push(Math.floor(v / Math.pow(2, i)) % 2); };
    put(q.seed >>> 0, 32); put(Math.max(0, Math.min(MAX, Math.floor(q.dist))), 20); put(q.first ? 1 : 0, 1); put(q.tier & 3, 2);      // tier: a etapa do jogo muda os brinquedos da pista
    let s = ''; for (let i = 0; i < 55; i += 5) s += ABC[bits.slice(i, i + 5).reduce((a, b) => a * 2 + b, 0)];
    s += check(s); return s.slice(0, 4) + '-' + s.slice(4, 8) + '-' + s.slice(8);
  }
  /* Acha o código dentro de qualquer texto (a mensagem inteira colada serve). null se não houver. */
  function decode(text) {
    const t = String(text || '').toUpperCase(), re = /[0-9A-Z]{4}[- ]?[0-9A-Z]{4}[- ]?[0-9A-Z]{4}/g; let m;
    while ((m = re.exec(t))) {
      const s = m[0].replace(/[- ]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
      if (s.indexOf('U') < 0 && check(s.slice(0, 11)) === s[11]) {
        const bits = []; for (let i = 0; i < 11; i++) { const v = ABC.indexOf(s[i]); for (let k = 4; k >= 0; k--) bits.push(v >> k & 1); }
        const get = (a, n) => { let v = 0; for (let i = a; i < a + n; i++) v = v * 2 + bits[i]; return v; };
        return { seed: get(0, 32), dist: get(32, 20), first: get(52, 1) === 1, tier: get(53, 2) };
      }
      re.lastIndex = m.index + 1;                              // tenta a partir da letra seguinte
    }
    return null;
  }

  /* ---------- selo: o que aconteceu de mais marcante ---------- */
  /* acontecimento: [singular, plural, quanto chama a atenção] */
  const FUNNY = {
    planet: ['planeta', 'planetas', 1], hydrant: ['hidrante', 'hidrantes', 5], cow: ['vaca', 'vacas', 7], 'swirl-in': ['redemoinho', 'redemoinhos', 6],
    'ferris-in': ['roda-gigante', 'rodas-gigantes', 6], 'globe-in': ['globo da morte', 'globos da morte', 7], 'booth-in': ['troca com gorila', 'trocas com gorila', 8],
    bonk: ['pedra na cara', 'pedras na cara', 8], 'cart-in': ['carona de pipoca', 'caronas de pipoca', 8], fan: ['ventilador', 'ventiladores', 5], comet: ['cometa', 'cometas', 8], 'hole-in': ['buraco de gravidade', 'buracos de gravidade', 9], party: ['chuva de confete', 'chuvas de confete', 6],
    'trapeze-in': ['trapézio', 'trapézios', 3], 'cannon-in': ['canhão', 'canhões', 3], ring: ['aro de fogo', 'aros de fogo', 4], keg: ['barril', 'barris', 3],
    popcorn: ['chuva de pipoca', 'chuvas de pipoca', 4], meteor: ['meteoro', 'meteoros', 5], sat: ['satélite', 'satélites', 5], galaxy: ['Galáxia', 'Galáxias', 20], tramp: ['cama elástica', 'camas elásticas', 2]
  };
  function seal(tally, dist) {
    const top = Object.keys(FUNNY).filter(k => tally[k] > 0).map(k => ({ n: tally[k], f: FUNNY[k], w: FUNNY[k][2] * Math.sqrt(tally[k]) })).sort((a, b) => b.w - a.w).slice(0, 2);
    const say = q => `${q.n} ${q.n > 1 ? q.f[1] : q.f[0]}`;
    if (!top.length) return dist > 0 ? 'Caiu de nariz no chão' : 'Nem saiu do lugar';
    return 'Sobreviveu a ' + top.map(say).join(' e ');
  }

  CCR.challenge = { encode, decode, seal, FUNNY };
})(typeof globalThis !== 'undefined' ? globalThis : window);
