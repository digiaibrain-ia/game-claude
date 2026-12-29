# Auditoria dos 5 fundamentos (Mano Deyvin) — Fase A

Data: 2026-12-15. Ordem aplicada: 5 → 3 → 1 → 2 (o 4, separação de responsabilidades, fica para a Fase C).
Comando de teste: `npm test` (ou `node tests/run.js`; filtro: `node tests/run.js corrida`).

## Resumo

| Fundamento | Resultado | Provado por teste? |
|---|---|---|
| 5. Testes de integração | 34 testes de fluxo contra o jogo real (Chromium), semente fixa, trava de rede | Sim |
| 3. Nunca confie no cliente | Jogo 100% offline → risco aceito. Nenhuma chave/token. Relatório em `docs/AUDITORIA_CLIENTE.md` | Trava de rede: sim. Resto: análise |
| 1. Race condition | 10 testes "mesmo quadro". **3 falhas reais encontradas e corrigidas** | Sim |
| 2. Idempotência | 16 testes (8 concessões × 2 em sequência / 2 ao mesmo tempo) | Sim |

Total: **60 testes passando, 0 falhando, 7 pendentes** (recursos da Fase B que ainda não existem).

## 1. Race condition: cada "ler, decidir, gravar"

"Mesmo quadro" = dois eventos processados no mesmo trecho síncrono, antes do próximo `update()`.

| Ponto | Lê → decide → grava | Se dois eventos chegam no mesmo quadro | Proteção | Teste |
|---|---|---|---|---|
| Disparo (`fire`) | estado `aim` e bolas > 0 → cria bola → estado `play` | O segundo encontra `play` e é ignorado: uma bola só | Estado único (já existia) | 2 testes (API e 2 dedos reais) |
| Toque em menu/vitória/derrota (`tap`) | estado + tempo no estado → carrega fase | O segundo encontra `aim` com tempo 0 e é ignorado | Estado único (já existia) | 2 testes |
| Fim de jogada (`endTurn`) | bolas = 0 → vitória/derrota/mira | **Antes: o bônus de fase era pago 2× e a derrota tocava 2×.** Agora o segundo é ignorado | **Corrigido:** só roda com estado `play` | 2 testes |
| Bônus de fase (`finishLevel`) | estado → soma bônus → `win` | Agora paga uma vez | **Corrigido:** retorna se já está em `win` | idempotência |
| Palhetas (2 dedos) | conta ponteiros por lado | Cada lado é independente; soltar um dedo não solta o outro | Contagem por `pointerId` (já existia) | 1 teste |
| Toque no pino (`registerHit`) | `peg.hit` → pontos → marca | Duas bolas no mesmo pino: pontua uma vez | Flag `hit` (já existia) | 1 teste |
| Início da Extreme Fever | laranjas restantes = 0 e sem fever → inicia | Duas bolas no último laranja: inicia uma vez | Flag `fever` (já existia) | 1 teste |
| Recorde (`saveBest`) | recorde em memória → compara → grava no storage | **Antes: uma aba com recorde menor sobrescrevia o maior de outra aba.** Agora relê o storage antes de comparar | **Corrigido** | 1 teste (duas abas) |
| Balde / caldeirão (mesma bola) | bola viva → prêmio → bola morta | O segundo encontra a bola morta | Flag `dead` (já existia) | idempotência |

Observação: desabilitar botão seria só conforto. Toda proteção acima está na lógica (`PeggleBoard.js`).

## 2. Idempotência: tudo que concede algo

| Concessão | Chave de "já processado" | 2× seguidas | 2× ao mesmo tempo |
|---|---|---|---|
| Bônus de fim de fase | estado `win` | ✓ | ✓ |
| Pontos de um pino | `peg.hit` | ✓ | ✓ |
| Multibola do pino verde | `peg.hit` | ✓ | ✓ |
| Bola grátis do balde | `ball.dead` | ✓ | ✓ |
| Prêmio do caldeirão da Fever | `ball.dead` | ✓ | ✓ |
| Sol do topo (rollover) | `rollover.lit` | ✓ | ✓ |
| "Próxima fase" na vitória | estado + tempo no estado | ✓ | ✓ |
| Salvar recorde | máximo (naturalmente idempotente) | ✓ | ✓ |

Valores e regras de premiação **não** foram alterados.

**Regra para a Fase B (baús, recompensa diária, moedas):** cada concessão persistida terá um **ID de ação**
(ex.: `bau:fase-3:primeira-vitoria`, `diaria:2026-12-15`) gravado no `localStorage` junto com o efeito,
na mesma escrita. Antes de conceder, verifica se o ID já existe. Nenhum dado pessoal é usado como chave.
Os testes pendentes já estão escritos como `test.todo`.

## Marco B1 — concessões novas

Os elementos de pinball do B1 seguram a bola ou pagam prêmio. Cada um tem a sua chave de "já processado" e
testes de corrida (duas bolas no mesmo sub-passo) e de idempotência (2× seguidas e 2× ao mesmo tempo).

| Concessão | Chave de "já processado" | Corrida (mesmo sub-passo) | Idempotência |
|---|---|---|---|
| Alvo que cai (200 × mult) | `target.up` vira falso na hora | Duas bolas no mesmo alvo: paga 1× | ✓ |
| Bônus do banco (2.000 × mult) + acender canhões | `bank.done` | Duas bolas nos 2 últimos alvos: bônus 1× | ✓ |
| Carga do canhão (+500, lançamento) | `cannon.lit` + `busy` | Duas bolas no mesmo canhão: 1 carga, 1 lançamento | ✓ |
| Magneto (+150, segura e lança) | `busy` + recarga de 1,8 s | Duas bolas: segura 1 | ✓ |
| Kicker (+200, segura e dispara) | `busy` + recarga de 0,8 s | Duas bolas: segura 1 (**corrigido**, ver bug 8) | — |
| Portal (+100) | `ball.portalCool` (0,6 s) | — | ✓ |
| Rampa completa (+300 e trecho) | fim da volta (`ball.track` volta a nulo); trecho pago 1× por volta (`paid`) | Duas bolas completando: cada uma paga a sua volta e acende um canhão diferente | ✓ (+ loop: voltar e passar de novo não paga) |
| Spinner (25 por meia-volta) | conta giros da placa, fora do passo das bolas | 3 bolas pagam o mesmo que 1 (**corrigido**, ver bug 7) | — |

Total depois do B1: **96 testes passando, 0 falhando, 7 pendentes**.

## Marco B2 — concessões novas (região abaixo das palhetas)

| Concessão | Chave de "já processado" | Corrida (mesmo sub-passo) | Idempotência |
|---|---|---|---|
| Kicker de saída (+100, segura e entrega à mini-palheta) | `busy` + recarga de 0,8 s; só ativo com o canhão do lado apagado | Duas bolas no mesmo kicker de saída: segura 1, paga 1× | ✓ |
| Salva-bola (sobe pela pista de retorno em vez de perder a bola) | `g.saverUsed` (uma vez por jogada) + `g.saverT` (janela de 5 s a partir do disparo) | — (é por jogada, não por bola: não há duas bolas disputando a mesma janela no mesmo instante) | ✓ (mesma bola, 2 pedidos seguidos e 2 ao mesmo tempo: só salva 1×) |
| Tiro grátis sem gastar bola | `g.freeShotPending`, consumido no primeiro `fire()` seguinte | `fire()` 2× no mesmo quadro já era coberto (gasta 1 bola/tiro grátis só) | coberto pelo teste de `fire()` existente |

Os 3 testes de "perder a bola" do Fundamento 5 continuam passando, mas agora desligam o salva-bola
(`g.saverT = 0`) antes de simular a queda, porque do contrário a bola seria salva — esse é o comportamento
novo e esperado, não uma regressão.

Total depois do B2: **112 testes passando, 0 falhando, 7 pendentes**.

## Marco B3 — concessões novas (vasos com poderes)

| Concessão | Chave de "já processado" | Corrida (mesmo sub-passo) | Idempotência |
|---|---|---|---|
| Cair num vaso (guarda o poder, ou resolve na hora para "chuva de ouro"/"roda da sorte") | `pot.cool` (0,3 s por vaso, reinicia a cada captura) | Duas bolas no mesmo vaso no mesmo sub-passo: a 2ª já encontra `cool>0` e não conta | ✓ (mesma bola, 2 pedidos seguidos e 2 ao mesmo tempo: só conta 1×) |

Os 8 poderes guardados (multibola, bola de fogo, ímã, multiplicador x2, escudo, bomba, chuva de ouro,
roda da sorte) são cobertos por um teste próprio cada em `tests/b3.test.js`, direto contra o jogo real
(sem mocks de física). O multiplicador x2 (`effMult`) foi escopado só aos pinos nesta fase — ver
`docs/BUGS_ENCONTRADOS.md` e o SPEC.md da fase para a decisão de escopo.

Total depois do B3: **126 testes passando, 0 falhando, 7 pendentes**.

## Marco B4 — concessões novas (recompensas)

| Concessão | Chave de "já processado" | Corrida (mesmo instante) | Idempotência |
|---|---|---|---|
| Baú de fase (+200, só na 1ª vitória) | ID de ação `fase:N` em `claimedIds` (`claim()`) | Duas chamadas ao mesmo tempo: só a 1ª grava | ✓ (pedir 2× e 2× ao mesmo tempo: só paga 1×) |
| Baú de desafio (+100, fase perfeita, sem perder bola) | ID `desafio:perfeita:N` em `claimedIds` | mesmo mecanismo do baú de fase | coberto pelo mesmo `claim()` |
| Baú de combo (+40/+80, 10/20 acertos seguidos) | ID `combo:10`/`combo:20` em `claimedIds` (global, para sempre) | idem | ✓ |
| Recompensa diária (+10 a +45, por sequência de dias) | `dailyDate` (data civil do aparelho), comparado e gravado antes de qualquer outro efeito | Duas chamadas ao mesmo tempo: a 2ª já vê `dailyDate` atualizado | ✓ (pedir 2× e 2× ao mesmo tempo: só paga 1×) |
| Roleta de prêmios (+20 a +200, 1x por dia) | `wheelDate`, mesmo padrão da diária. Sorteia pela data (hash), não por `Math.random()` — não consome a semente fixa compartilhada com a física/fases dos testes | — | ✓ (mesmo dia, mesmo prêmio sempre) |
| Moedas de fim de fase (+50, repete a cada vitória) | **Não é "de uma vez só" por desenho** — ver `docs/BUGS_ENCONTRADOS.md`/SPEC.md | — | Coberto por teste próprio: repete a cada vitória, mas o baú de fase (1ª vitória) não repete |

Estrelas (1 a 3 por fase) usam `starsBy[idx]`, atualizado só quando o resultado novo é melhor (`Math.max`
implícito) — nunca descem, e refazer a fase pior não apaga o melhor resultado salvo.

Total depois do B4: **139 testes passando, 0 falhando, 1 pendente** (os 3 pendentes de B4 viraram testes
reais; só "desbloqueio de fases e estrelas no mapa" — Fase B5 — continua pendente).

## Correções pedidas pelo usuário (depois do B4, jogando no celular)

Veja `docs/BUGS_ENCONTRADOS.md` para a lista completa (anti-ressonância do magneto, faixa central de
palhetas, indicador de fase, palhetas laterais verticais, mira automática do canhão). Nenhuma delas muda
regra pontuada; são correções de ergonomia/controle e dois elementos novos pedidos pelo usuário.

Total depois dessa rodada: **146 testes passando, 0 falhando, 1 pendente**.

## Marco B5 — 20 fases completas

15 fases novas (6 a 20), cada uma com layout e mistura de elementos próprios (ver `SPEC.md`). `build()`
ganhou suporte a somar palhetas/spinners extras por fase; as palhetas extras passaram a seguir o lado do
botão (não a posição no array), já que agora o número delas varia por fase.

Junto desta rodada (pedidos do usuário jogando): botão DEV reposicionado (desce pra baixo da zona de pinos,
sem escurecer a tela toda), botão TILT novo (empurrão manual; 4 numa jogada só trava as palhetas) e conserto
do "loop de bola" nos bumpers (quiques seguidos em menos de 0,6 s sem tocar em mais nada perdem força).

Total depois do B5: **184 testes passando, 0 falhando, 1 pendente** (cada fase soma 2: validador de pinos e
robô vencendo em até 3 tentativas; só "desbloqueio de fases e estrelas no mapa" continua pendente).

## O que foi provado por teste × o que depende de aparelho real

| Provado por teste (Chromium, simulação determinística) | Depende de teste no celular |
|---|---|
| Fluxos de abrir, iniciar, atirar, vencer, perder, pontuação, recompensas, recorde | Sensação do toque (tamanho das áreas, atraso) |
| As 20 fases são vencíveis pelo robô e não travam em 240 jogadas aleatórias | Desempenho (60 fps) em celular médio |
| Toques simultâneos (eventos de ponteiro reais) e duas abas | Multitoque físico de verdade, gestos do sistema |
| `localStorage` bloqueado não quebra o jogo | Modo anônimo / armazenamento cheio em navegadores móveis |
| Arquivo único em dia com os módulos e jogável | Som e vibração |

## Ganchos de teste adicionados ao jogo
- `window.__game` e `window.__view` (já existia o primeiro).
- `window.__pauseLoop`: quando verdadeiro, o laço não avança o jogo (o teste avança o tempo).
  Em jogo normal é `undefined`: nenhum efeito.
