# Auditoria: nunca confie no cliente (fundamento 3)

Data: 2026-12-15. Versão auditada: commit `8214ebb`. Só relatório: **nenhum código foi alterado** nesta etapa.
Revisto no marco B1: continua 100% offline, sem rede nova e sem chave; os prêmios novos entraram na tabela.
Revisto no marco B2: idem — kicker de saída e salva-bola também só concedem pontos/bolas locais, sem rede
nem chave nova; nenhum dado pessoal envolvido.
Revisto no marco B3: idem — os 8 vasos (inclusive "chuva de ouro") só dão pontos/efeitos locais nesta fase,
sem moeda real nem persistência nova; a loja/moeda de verdade fica para o B4.
Revisto no marco B4: moedas, estrelas, baús, diária e roleta são só números em `localStorage['templo-progress']`
(try/catch, igual ao recorde). Nenhuma moeda tem valor real nem compra nada; sem anúncio, sem rede, sem
contador de pressão nem "última chance" (nada de prática predatória).

## Premissa
Tudo que roda no celular pode ser lido e alterado (DevTools, app modificado, edição do `localStorage`).
Qualquer valor calculado no cliente deve ser tratado como **sugestão do jogador**, nunca como fato.

## Situação atual: jogo 100% offline
- Não há servidor, ranking, login, anúncio nem compra.
- Não há `fetch`, `XMLHttpRequest`, `WebSocket`, `sendBeacon` nem `postMessage` no código do jogo.
- Único dado persistido: `localStorage['templo-best']` (recorde), em `PeggleBoard.js:12` e `:157`.
- A trava dos testes (`tests/helpers.js`) aborta qualquer requisição externa e recusa URL não local.

**Classificação: RISCO ACEITO.** Trapacear hoje só altera o recorde no próprio aparelho do jogador.
Não há prejuízo para outras pessoas nem receita envolvida.

## Regras que só existem no cliente

| Regra | Onde | Quem pode alterar | Risco hoje | Se ficar online |
|---|---|---|---|---|
| Pontuação (pinos, bumpers, rampa, kickers, sóis, girador) | `PeggleBoard.js` `registerHit`, `addScore`, `stepBall` | Jogador (console ou storage) | Aceito | Servidor recalcula; ver abaixo |
| Prêmios do B1: alvos e banco, canhões, magneto, portal, rampa (trecho e volta), spinner, borracha | `PeggleBoard.js` `dropTarget`, `onTrack`, `stepBall`, `stepWorld` | Jogador | Aceito | Servidor recalcula (física determinística com semente) |
| Multiplicador 1x a 10x | `PeggleBoard.js` `updateMult` | Jogador | Aceito | Servidor recalcula |
| Bola grátis no balde | `PeggleBoard.js` `stepBall` | Jogador | Aceito | Servidor limita por jogada |
| Bônus de fim de fase (5.000 × bolas) | `PeggleBoard.js` `finishLevel` | Jogador | Aceito | Servidor recalcula |
| Prêmios da Extreme Fever (10K a 100K) | `PeggleBoard.js` `stepBall` | Jogador | Aceito | Servidor valida 1 prêmio por bola |
| Recorde | `localStorage['templo-best']` | Jogador (edita o storage) | Aceito | Nunca aceitar recorde enviado sem validação |
| Desbloqueio de fases | Não existe (todas abertas) | — | — | Fase B5 |
| Moedas, estrelas, baús, diária, roleta | `PeggleBoard.js` `claim`, `claimDaily`, `spinWheel`, `grantPhaseRewards`, `localStorage['templo-progress']` | Jogador (console ou storage) | Aceito — moeda sem valor real, não compra nada | Servidor valida IDs de ação e recalcula estrelas |
| Anúncios e compras | Não existem | — | — | Exigem servidor |

## Regra para quando houver ranking ou compra online
1. O cliente envia **os eventos da partida** (fase, semente, sequência de disparos), não a pontuação final.
2. O servidor **recalcula** a pontuação (a física é determinística com semente) ou, no mínimo,
   **rejeita valores impossíveis**: teto teórico por fase (pinos × 500 × 10 + bônus máximos),
   número de disparos ≤ bolas + bolas grátis possíveis, duração mínima da partida.
3. Compras: só o servidor (validando o recibo da loja Google/Apple) concede itens pagos. O cliente nunca.
4. Moedas e baús que tenham valor real (comprados) passam a ser do servidor; os gratuitos podem continuar locais.

## Chaves e tokens no front
Busca feita em todos os `.js`, `.html`, `.json` e `.md`, e no histórico do git
(padrões: api key, token, secret, password, bearer, client id, `AIza…`, `sk-…`, `ghp_…`, URLs).

| Item encontrado | Classificação | Ação |
|---|---|---|
| Nenhuma chave ou token | — | Nada a trocar |
| `https://example.com/ranking` e `https://meu-jogo.com` em `tests/flows.test.js` | Pública (URLs fictícias usadas para provar a trava de rede) | Nenhuma |

**Chaves que você deve trocar: nenhuma.**

Quando houver chaves (ex.: anúncios, analytics, Firebase): as de cliente (ID de app de anúncio, chave pública
de analytics) são **públicas por natureza** e podem ficar no front; qualquer chave **secreta** (servidor,
assinatura, pagamento) nunca entra no repositório nem no HTML.
