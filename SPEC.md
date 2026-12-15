# SPEC — Templo Dourado

Uma seção curta por marco: objetivo, critérios de aceite e o que fica fora.

## Marco A — Os 5 fundamentos de auditoria (ordem 5, 3, 1, 2)

**Objetivo:** travar o comportamento atual com testes de integração e auditar cliente, race condition
e idempotência antes de adicionar funcionalidades.

**Critérios de aceite**
- `node tests/run.js` (ou `npm test`) roda tudo contra o jogo real no Chromium do ambiente, sem dependência nova.
- Testes determinísticos: `Math.random` com semente e o laço do jogo pausado (o teste avança o tempo).
- Trava de rede: só `file://` ou `localhost`; qualquer outra requisição é abortada e a URL de produção é recusada.
- Cada fluxo crítico tem um teste com frase clara: abrir, iniciar, atirar, cada fase (válida e vencível),
  vencer, perder, pontuação, recompensas existentes, salvar recorde, storage indisponível, robustez.
- Relatório "nunca confie no cliente" em `docs/AUDITORIA_CLIENTE.md`, sem mudar código.
- Lista de "ler, decidir, gravar" e de concessões em `docs/AUDITORIA_5_FUNDAMENTOS.md`, cada item com teste
  que dispara os eventos juntos (mesmo quadro) e prova que só um tem efeito.
- Correções mínimas só onde um teste provar a falha.

**Fora do escopo:** moedas, baús, recompensa diária, desbloqueio de fases (ficam como testes pendentes até
existirem, na Fase B); corrigir layout das fases (vai para B5, anotado em `docs/BUGS_ENCONTRADOS.md`);
refatoração (Fase C).

## Marco B1 — Física de rampa e mais elementos de pinball

**Objetivo:** trocar a rampa "teletransporte" por rampas com física real e adicionar elementos de pinball que
dão mais ação e mais chances de a bola voltar para cima.

**Critérios de aceite**
- Rampa com física 1D ao longo do caminho: gravidade da mesa + subida/descida (altura z) + atrito + arrasto.
  Bola lenta sobe, para e desce de volta (sai embaixo da pista, no estilingue); bola rápida completa.
  Formato aceita trechos encadeados, desvio (diverter) que alterna o caminho, loop (devagar demais no alto =
  cai) e espiral.
- Rampa do Sol em todas as fases: sobe pela pista direita; entrada por uma porta lateral com funil (a bola que
  entra indo para a direita é desviada para cima e guarda 60% a 95% da velocidade, conforme o ângulo). No topo
  o desvio alterna entre o trecho A (cai sobre os pinos) e o trecho B (trilho pelo alto até a pista esquerda:
  spinner → kicker). Fase 2 tem loop no trecho B; fase 3 tem espiral.
  *Ajuste feito durante o marco:* a boca embaixo da pista, prevista no plano, era quase inalcançável (o
  estilingue fica logo abaixo e o bumper central bloqueia os tiros rasos), por isso virou porta lateral.
- Elementos novos: spinner de verdade (placa que a bola atravessa), magneto "Olho de Hórus" (puxa, segura e
  lança no laranja mais próximo), trampolim de borracha, portal (A→B, mão única), banco de 4 alvos que caem,
  pinos que giram (verdes em todas as fases; anel interno da fase 2).
- Canhões laterais embaixo das palhetas: capturam a bola que desce pela lateral e a lançam pelo ar, por cima
  dos pinos objetivo (sem tocá-los), até o topo. Acesos no início da fase; reacendem com o banco de alvos
  (os dois) e com a rampa completa (um). Apagado, a bola passa e a borracha de baixo a joga para o centro.
- Nada novo encosta em pinos de nenhuma fase (inclusive os que se movem). O layout dos pinos não muda.
- Cada concessão nova é idempotente e protegida contra dois eventos no mesmo quadro (testes).
- Todos os testes anteriores continuam passando; as 5 fases continuam vencíveis pelo robô.

**Fora do escopo:** mini-palhetas, ball saver e pista de retorno (B2); vasos com poderes (B3);
balanceamento e novos layouts de fase (B5).
