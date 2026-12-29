# Templo Dourado — jogo HTML5 para celular

Pinos + pinball, tema egípcio. Física 2D a 240 Hz, desenho 2.5D, sem dependências.

## Jogar
- Abra `templo-dourado.html` (arquivo único) no navegador do celular ou do PC.
- Mire arrastando o dedo e solte para atirar. Durante a jogada: lado esquerdo/direito = palhetas
  independentes; uma faixa central (toque único) aciona as duas ao mesmo tempo.
- Teclado: ←/→ ou A/D = palhetas, Espaço = atirar.
- O HUD mostra a fase atual ("Fase N/20"), além de bolas, pontos, laranjas e moedas.
- Botão **DEV** (canto superior direito, abaixo do contador de laranjas): abre um painel de atalhos para
  testar sem precisar jogar — fase anterior/próxima, vencer a fase na hora, +1000 moedas e bolas infinitas.
- Botão **TILT** (canto inferior direito, durante a jogada): dá um empurrão na bola pra tirá-la de um
  cantinho ruim. Passar de 3 empurrões na mesma jogada "tilta" a mesa e trava as palhetas até a bola cair.
- Pinos, bola, bumpers e palhetas são desenhados maiores, e cada uma das 20 fases tem sua própria cor de
  destaque no chão/fundo da mesa (não muda física nem colisão, só o desenho).

## Desenvolver
| Comando | O que faz |
|---|---|
| `npm test` (ou `node tests/run.js`) | Roda todos os testes de integração no Chromium (só local) |
| `node tests/run.js corrida` | Roda só os testes cujo nome contém "corrida" |
| `npm run build` (ou `node tools/build-single.js`) | Gera `templo-dourado.html` a partir dos módulos |

Módulos: `PhysicsEngine.js`, `RampTrack.js` (rampas com física 1D), `PinballElements.js`,
`PeggleBoard.js` (regras), `LevelData.js` (fases e mesa), `AudioSynth.js` (sons procedurais),
`Renderer25D.js` (desenho), `main.js` (entrada e laço).

Testes (`tests/`): `flows` (fluxos do jogo), `race` (eventos no mesmo quadro), `idempotency` (prêmio só vale
uma vez), `b1` (física de rampa e elementos de pinball), `b2` (região abaixo das palhetas), `b3` (vasos com
poderes), `b4` (moedas, estrelas, baús, diária, roleta), `feedback` (correções pedidas pelo usuário: anti-
ressonância do magneto, faixa central de palhetas, palhetas laterais verticais, mira automática do canhão),
`dev` (painel DEV: trocar de fase, vencer na hora, moedas, bolas infinitas). `bot.js` é o robô que joga
dentro da página.

## Elementos da mesa
- **Rampa do Sol** (todas as fases): porta lateral na pista direita; bola lenta desce de volta, rápida completa.
  No alto, o desvio alterna o trecho A (cai sobre os pinos) e o B (trilho até a pista esquerda). Fase 2: loop.
  Fase 3: espiral.
- **Canhões** embaixo das palhetas: pegam a bola que desce pela lateral e a lançam pelo ar até o topo.
  Acesos no início; reacendem com o banco de alvos (os dois) e com a rampa completa (um). A mira gira um
  pouco a cada disparo (5 posições fixas, sem aleatório), sempre pousando dentro da mesa.
- **Olho de Hórus** (magneto), **portal**, **4 alvos que caem**, **spinner**, **kicker**, **borrachas** embaixo,
  **pinos que giram** (verdes; anel interno da fase 2), bumpers, estilingues, sóis do topo e balde.
- **Mini-palhetas** (B2): par central, mais abaixo das palhetas grandes, nos mesmos botões; deixam uma fresta.
- **Palhetas laterais verticais**: uma de cada lado, perto da parede, acionadas pelo mesmo botão da palheta
  grande; em repouso ficam quase verticais (encostadas na parede) e giram para quase horizontal ao ativar,
  chutando a bola de volta para o meio da pista.
- **Kickers de saída** (B2): um em cada pista lateral, abaixo do canhão; só ativos com o canhão apagado,
  entregam a bola à mini-palheta do mesmo lado.
- **Salva-bola** (B2): 5 s a cada disparo, uma vez por jogada, desligado na Fever; o Bônus dos Sóis o reacende.
  A bola salva sobe pela **pista de retorno** na moldura esquerda até perto do lançador e gera um tiro grátis.
- **Vasos com poderes** (B3): 8 vasos fixos na base da mesa (balde móvel continua à parte). Cada um guarda um
  poder para o próximo disparo, mostrado num selo no HUD: multibola, bola de fogo (atravessa pino sem
  ricochetear), ímã (puxa rumo ao laranja mais próximo), multiplicador x2 (só nos pinos), escudo (salva-bola
  garantido o disparo todo), bomba (explode pinos perto do lançador), chuva de ouro (pontos na hora) e roda
  da sorte (sorteia um dos outros).
- **Recompensas** (B4): moedas (fim de fase, baús, diária, roleta), estrelas 1-3 por fase (desempenho, só
  sobe), baús de "primeira vitória", "fase perfeita" (sem perder bola) e de combo (10/20 acertos seguidos),
  recompensa diária com sequência de dias e roleta de prêmios (1x por dia cada, na tela de menu). "Suco":
  chuva de moedas/confete, tremor de tela e pausa de impacto curtos, vibração e sons novos. Progresso em
  `localStorage['templo-progress']` (try/catch). Sem moeda paga de verdade nem práticas predatórias.
- **20 fases** (B5): cada uma com seu próprio layout de pinos e sua própria mistura de elementos, sem
  simetria obrigatória (algumas têm uma palheta extra lá em cima, só de um lado — ou dos dois, como a 19 —;
  outras têm um spinner a mais).

## Documentação
- `SPEC.md` — especificação curta de cada marco.
- `docs/AUDITORIA_5_FUNDAMENTOS.md` — race condition, idempotência e o que foi provado por teste.
- `docs/AUDITORIA_CLIENTE.md` — "nunca confie no cliente" e chaves.
- `docs/BUGS_ENCONTRADOS.md` — bugs anotados: abertos e corrigidos.

## Outros jogos neste repositório
Cada pasta é independente, com seus próprios arquivos e testes.
- `clown-chaos-rider/` — lançamento, voo e pinball espacial, tema circo. Completo; veja o README da pasta.
- `rampa-voadora/` — protótipo de lançamento em papel quadriculado, parado na Fase B.
- `star-dodge/` — protótipo antigo.
