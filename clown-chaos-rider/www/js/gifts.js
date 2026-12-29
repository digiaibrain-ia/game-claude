/* gifts.js — os brindes: baú diário, missões e presente de recorde. Só regras, sem desenho.
   (O balão-presente nasce em world.js e é pego em run.js.) Tudo de graça: não há sorteio pago. */
(function (root) {
  'use strict';
  const CCR = root.CCR, G = CCR.GIFTS;

  const pad = n => (n < 10 ? '0' : '') + n;
  const dayOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;   // data do aparelho
  const num = day => { const p = day.split('-'); return Date.UTC(+p[0], p[1] - 1, +p[2]) / 864e5; };

  /* O baú que está esperando hoje, ou null se já foi aberto (ou se o relógio voltou). */
  function chest(data, today) {
    const last = data.daily;
    if (last.day && num(today) <= num(last.day)) return null;
    const streak = last.day && num(today) - num(last.day) === 1 ? Math.min(last.streak + 1, G.daily.length) : 1;
    const card = CCR.UPGRADES[(num(today) + streak) % CCR.UPGRADES.length];
    return { day: today, streak, stars: G.daily[streak - 1], gems: streak === G.daily.length ? 3 : 1, cards: 2 + streak, card: card.id, cardName: card.name };
  }
  function openChest(store, today) {
    const c = chest(store.data, today);
    if (!c) return null;
    store.data.daily = { day: c.day, streak: c.streak }; store.earn(c.stars); store.loot({ gems: c.gems, cards: { [c.card]: c.cards } }); store.save();
    return c;
  }

  /* As três missões no nível em que o jogador está. Depois do último degrau, ele se repete. */
  function missions(data) {
    return CCR.MISSIONS.map(m => {
      const i = Math.min(data.missions[m.id], m.goals.length - 1);
      return { id: m.id, key: m.key, goal: m.goals[i], reward: m.rewards[i], text: m.text.replace('#', m.goals[i].toLocaleString('pt-BR')) };
    });
  }
  /* Paga as missões cumpridas. `done` guarda o que já saiu nesta corrida: a próxima só vale depois. */
  function check(store, sum, done) {
    const won = missions(store.data).filter(m => !done[m.id] && sum[m.key] >= m.goal);
    for (const m of won) { done[m.id] = m; store.data.missions[m.id]++; store.earn(m.reward); }
    if (won.length) store.save();
    return won;
  }

  /* Cartas do fim da corrida: 2, mais uma a cada 800 m, sorteadas entre as cinco melhorias. */
  function runCards(distance, seed) {
    const r = CCR.math.rng(seed ^ 0xCA2D5), out = {}, n = Math.min(10, 2 + Math.floor(distance / 800));
    for (let i = 0; i < n; i++) { const id = CCR.UPGRADES[r.int(0, CCR.UPGRADES.length - 1)].id; out[id] = (out[id] || 0) + 1; }
    return { n, cards: out };
  }
  CCR.gifts = { dayOf, chest, openChest, missions, check, runCards };
})(typeof globalThis !== 'undefined' ? globalThis : window);
