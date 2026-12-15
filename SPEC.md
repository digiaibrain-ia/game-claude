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
