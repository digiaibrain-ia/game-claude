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

## Marco B2 — Região abaixo das palhetas

**Objetivo:** dar à bola várias chances de voltar para cima depois de passar pelas palhetas grandes.
A bola só se perde quando cai na base fora do balde.

**Critérios de aceite**
- Par de mini-palhetas, mais abaixo e mais ao centro, nos mesmos botões das palhetas grandes. Alcançam o
  vão entre si e o espaço logo abaixo das palhetas grandes; ainda existe uma fresta central por onde a bola
  pode descer (senão ela nunca se perde).
- Um kicker de saída em cada pista lateral, abaixo do canhão daquele lado: ativo só quando o canhão do lado
  está apagado (senão concorre com o canhão), pega a bola que desce pela lateral (+100) e a entrega à
  mini-palheta do mesmo lado.
- As borrachas do B1 nos cantos de baixo ganham ângulo ajustado para mandar a bola às mini-palhetas (mesmo
  elemento, só a mira muda).
- Salva-bola: um escudo que dura 5 s a cada disparo (uma vez por jogada), salva a bola que cairia fora do
  balde nesse tempo. O Bônus dos Sóis (já existe, ver B1/rollovers) o reacende por mais 5 s. Fica desligado
  durante a Extreme Fever. A bola salva não conta como bola perdida nem acorda o aviso de "fim de jogada" por
  30 s sem pino novo (bug #5): ela segue em tempo simulado normalmente.
- Pista de retorno: sobe pela moldura esquerda até o lançador. A bola salva sai por ali, sem gastar bola, com
  os pinos/rolamentos já acesos preservados. Em multibola, ela espera no lançador até as outras baterem.
- Balde de bola grátis, canhões, pinos e regras de pontuação do B1 continuam intactos.
- Cada concessão nova (kicker de saída, salva-bola, pista de retorno) é idempotente e protegida contra dois
  eventos no mesmo quadro (testes de corrida e idempotência).
- Os 3 testes existentes que levam a bola a cair fora do balde (fluxo de perder) continuam passando, mas
  precisam desligar o salva-bola antes — do contrário a bola seria salva, que é o comportamento novo e
  esperado.
- Todos os testes anteriores continuam passando (96 hoje); as 5 fases continuam vencíveis pelo robô.

**Fora do escopo:** vasos com poderes (B3); moedas, estrelas, baús e recompensa diária (B4); balanceamento
de dificuldade e novos layouts de fase (B5) — o jogo deve ficar ainda mais fácil/longo com o B2, isso fica
anotado em `docs/BUGS_ENCONTRADOS.md` para medir depois com o robô.

## Marco B3 — Base da mesa: baldes e vasos com poderes

**Objetivo:** além do balde móvel de bola grátis (já existe), uma fileira de vasos fixos na base, cada um
com um poder que vale para a próxima jogada.

**Critérios de aceite**
- Balde móvel continua como está (bola grátis). Checado primeiro: se a bola cai nele, nada muda.
- 8 vasos fixos na base, com frestas entre eles (a bola ainda pode se perder fora de balde e vasos). Cada
  um dá um poder: multibola, bola de fogo (atravessa pinos), ímã de pinos laranja, multiplicador x2 (só nos
  pinos), escudo (salva-bola garantido, sem limite de 5 s), bomba (explode os pinos mais próximos do
  lançador ao atirar), chuva de ouro (pontos na hora, não é guardado) e roda da sorte (sorteia um dos outros
  6 poderes, incluindo a chuva de ouro, na hora).
- O poder guardado (todos menos ouro e roda, que resolvem na hora) aparece num ícone no HUD e vale só para o
  próximo disparo; pegar outro antes de atirar troca o guardado (não acumula).
- Cada concessão é idempotente (a bola só entrega um vaso) e protegida contra duas bolas no mesmo vaso ou em
  vasos diferentes no mesmo quadro.
- Todos os testes anteriores continuam passando (112 antes do B3); as 5 fases continuam vencíveis pelo robô.

**Fora do escopo:** moedas de verdade/loja (B4 — aqui "chuva de ouro" é só pontuação, sem moeda); aplicar o
multiplicador x2 em outros prêmios além dos pinos (decisão de escopo, não bug); balanceamento e novas fases
(B5) — mais uma forma de não perder bola deve deixar o jogo ainda mais fácil.

## Marco B4 — Recompensas: moedas, estrelas, baús, diária e roleta

**Objetivo:** uma camada de progresso persistente (moedas, estrelas por fase, baús, recompensa diária,
roleta de prêmios) por cima do jogo, com "suco" (efeitos de satisfação), sem depender de rede nem moeda real.

**Critérios de aceite**
- Moedas (`g.coins`) persistidas em `localStorage['templo-progress']` (um só blob, com try/catch, igual ao
  recorde). Ganhas em: fim de fase (fixo, repete a cada vitória), baú de fase (bônus de "primeira vitória",
  só uma vez por fase), baú de desafio ("fase perfeita": vencer sem perder nenhuma bola, só uma vez por
  fase), baús de combo (10 e 20 acertos seguidos num disparo, só uma vez para sempre), recompensa diária e
  roleta de prêmios.
- Estrelas (1 a 3 por fase, pelo desempenho): 1★ ao vencer; 2★ com metade ou mais das bolas sobrando; 3★
  com uma meta de pontuação. Só sobe (melhor resultado fica salvo por fase).
- Toda concessão "de uma vez só" (baú de fase, baú de desafio, baú de combo) usa um ID de ação próprio
  (`fase:N`, `desafio:perfeita:N`, `combo:10`/`combo:20`) gravado junto com o efeito, na mesma escrita;
  pedir de novo (ou duas vezes ao mesmo tempo) não paga de novo — mesmo padrão do Fundamento 2.
- Recompensa diária e roleta de prêmios: uma vez por dia civil do aparelho cada, com sequência de dias
  consecutivos aumentando a recompensa diária (reinicia se pular um dia); resgatar duas vezes no mesmo dia
  (ou ao mesmo tempo) só vale uma vez. Mostradas na tela de menu, sem travar o fluxo normal de jogar.
- "Suco": chuva de moedas e confete (reaproveitando as partículas existentes), tremor de tela e pausa de
  impacto curtos em baús/bomba, vibração (`navigator.vibrate`, com try/catch e checagem de suporte) e sons
  novos (moeda, baú).
- Sem práticas predatórias: nenhuma moeda paga de verdade, nenhum "última chance" nem contador de pressão.
- Todos os testes anteriores continuam passando (126 antes do B4); as 5 fases continuam vencíveis pelo robô.

**Fora do escopo:** loja/skins (não pedido nesta fase); moedas por pino individual (só por marco/evento, para
não inflar/duplicar com o placar); 20 fases e balanceamento fino das metas de estrela por fase (B5).

## Marco B5 — 20 fases, com mistura livre de elementos

**Objetivo:** ampliar o jogo de 5 para 20 fases, cada uma com layout de pinos próprio e sua própria mistura
de elementos de pinball — sem simetria obrigatória nem um elemento "extra" fixo por fase. Prioridade:
divertido e variado (referência: mesas simples só visualmente, mas com muita variedade de pista/objeto),
não um checklist de regulamento.

**Critérios de aceite**
- `LevelData.js` ganha 15 fases novas (6 a 20 — as 1-5 continuam como estavam), cada uma com: nome próprio
  (tema egípcio, sem nomes/arte de jogos existentes), geração de pinos (`gen()`) distinta das demais, e
  opcionalmente uma variação de elementos de pinball em relação à mesa-base (mais bumpers, uma palheta
  lateral extra lá em cima só de um lado — ou dos dois, como a 19 —, um spinner a mais, etc.), escolhida pelo
  que fica divertido em cada fase, não por uma regra fixa de "uma de cada" ou simetria obrigatória.
- `build()` ganha suporte a extensões por fase (`extraSideFlippers`, `extraSpinners`) somadas à mesa-base,
  sem alterar as fases 1-5 nem a mesa-base em si.
- As palhetas extras (laterais e miniaturas) passam a seguir o lado (`side`) do botão, não a posição no
  array — necessário porque agora o número de palhetas extras varia por fase.
- Cada fase nova passa pelos mesmos dois testes automáticos que já existem para 1-5 (gerados por `LD.count`
  em `tests/flows.test.js`): validador de pinos (contagem, cores, zona jogável, longe de bumpers) e robô
  Playwright vencendo em até 3 tentativas.
- Correções de jogo que vieram junto desta rodada (pedidas pelo usuário jogando): botão **TILT** (empurrão
  manual na bola; 3 empurrões por jogada, o 4º "tilta" e trava as palhetas até a bola cair) e conserto do
  "loop de bola" nos bumpers (dois bumpers perto um do outro trocavam a bola pra sempre, sempre com a mesma
  força; agora quiques seguidos em menos de 0,6 s sem tocar em mais nada perdem força até a bola sair).
- Painel DEV (do pedido anterior) desce pra baixo da zona de pinos e não escurece mais a tela toda.
- Todos os testes anteriores continuam passando (146 antes do B5).

**Fora do escopo:** balanceamento fino de dificuldade entre as 20 fases; novo sistema de pontuação ou
economia; a tela de "não continuar/voltar ao mapa" ao fim de fase (agora que as 20 fases existem, isso vira
um mapa de fases de verdade — trabalho à parte, ainda não pedido); redesenho visual das mesas (pedido em
paralelo, tratado como rodada própria — ver seção seguinte).

## Marco B5.1 — Redesenho visual (mesas maiores e com identidade de cor)

**Objetivo:** corrigir o pedido do usuário de que "a parte visual das mesas são todas iguais e tudo está
muito pequeno" — sem mexer em física nem em regras.

**Critérios de aceite**
- Pinos, bola, bumpers e palhetas desenhados ~32% maiores na tela (constante `VSCALE` em `Renderer25D.js`),
  aplicada só ao desenho (raio/espessura de traço); nenhum raio de colisão real (`PHYS.ballR`, `PHYS.pegR`,
  `bumper.r`, `flipper.rad`/`len`) muda — o espaçamento e o ajuste fino de física de todas as fases continuam
  valendo.
- Cada uma das 20 fases ganha uma cor de destaque própria (`PHASE_ACCENT`, uma cor por fase) que tinge o chão
  e o brilho de fundo da mesa, trocada automaticamente quando a fase muda — assim as mesas deixam de parecer
  todas iguais.
- Todos os 184 testes continuam passando sem alteração (mudança é só visual).

**Fora do escopo:** redesenhar pots, kickers, spinners, ímã, portal, canhão, rampa e alvos (podem ganhar o
mesmo tratamento depois, se pedido); um mapa de fases com arte própria por fase (fora de escopo, não pedido).

## Marco B5.2 — Rampa do Sol quase impossível de completar; canhão sem arco visível

**Objetivo:** corrigir dois problemas relatados pelo usuário jogando: "os trilhos ou corredores suspensos
para as bolas ainda não funcionou" (a Rampa do Sol) e "os canhões de baixo ainda não têm a física de
balístico".

**O que foi encontrado**
- Rampa do Sol: o "funil" da porta de entrada (`tryEnter`, `RampTrack.js`) media o alinhamento da bola com
  a tangente quase vertical da subida, não com a direção que a própria porta exige para entrar (reta, para a
  direita). Como a maioria das bolas cruza a porta caindo na diagonal (direita e para baixo), isso quase
  sempre contava como "de lado" e cortava a velocidade para o mínimo (60%) — testado contra o jogo real,
  0 rampas completadas em 90 jogadas aleatórias.
- Canhão: a física já era balística de verdade (altura, tempo de voo e alcance calculados certinho), mas a
  bola subia até o alvo e pousava bem no instante em que a velocidade vertical chegava a zero — nunca dava
  pra ver a bola subindo, passando do ponto mais alto e caindo, porque o alvo sempre fica acima do canhão.
  Parecia deslizar até lá, não "ser atirada".

**Correção**
- `tryEnter` agora mede o alinhamento com a direção da porta (`mouth.dir`), não com a subida; junto com um
  funil mais generoso (guarda de 80% a 100% da velocidade, antes 60%-95%), a rampa passou a ser completada
  de verdade em jogo real (testado: foi de ~2% para ~10% das entradas em jogadas aleatórias sem mirar nela
  de propósito — mirando de propósito a taxa é maior).
- O canhão agora sobe um pouco além da altura do alvo antes de cair de volta (limitado pela distância até a
  parede de cima, pra não bater nela no meio do arco), dando um arco de subida-e-queda visível de verdade.
- Teste do funil da rampa atualizado para o novo valor (`tests/b1.test.js`); tempo máximo de jogada aleatória
  nos testes (`tests/bot.js`) subiu de 150 s para 240 s simulados (jogadas bem longas por sorte de palhetas
  aleatórias já existiam antes; o ajuste da rampa só deixou uma delas passar um pouco do limite antigo).

**Critérios de aceite**
- Os 184 testes anteriores continuam passando, sem mudar o que cada um verifica (só um valor numérico do
  funil, que mudou de propósito).
- Checado contra o jogo real (Playwright): a rampa completa em jogadas aleatórias sem mirar nela e o canhão
  mostra um arco visível de subida e queda, sem bater na parede de cima.

**Fora do escopo:** balanceamento fino de quão fácil é completar a rampa (pode ajustar mais se o usuário
achar que ainda está difícil ou fácil demais); redesenho visual do canhão em si (fica para quando o resto
dos elementos pequenos ganhar o mesmo tratamento, ver observação da B5.1).

## Marco seguinte — canhão: mira nas bolas objetivo + giro/subida

**Objetivo**
- Pedido do usuário: "No canhão falta ainda fazer movimento de giro, subir e descer. A área de cálculo deve
  mira sobre as bolas objetivo."
- O canhão mirava sempre num ponto fixo da fase (sol ou alvo de queda), não nos pinos laranja (o objetivo
  real de cada fase); e o cano só era desenhado parado no ângulo final, sem nenhum movimento mecânico.

**Correção**
- `Cannon.aimAt(pegs)` (`PinballElements.js`): na captura da bola, escolhe o laranja ainda não tocado mais
  perto do canhão e mira nele; sem laranja restante, usa o ponto fixo original como reserva (`baseLand`).
  Chamado em `PeggleBoard.js` logo na captura, antes de segurar a bola, para que o disparo (no fim da
  carga) já use o alvo novo.
- `cannonPose()` + `drawCannon()` (`Renderer25D.js`): puramente visual, não mexe em `aimAngle` nem na física
  do tiro. Ocioso e aceso, o cano varre devagar buscando alvo e sobe/desce num balanço suave; com a bola
  presa, o cano gira até travar no ângulo real da mira (suavizado, caminho mais curto) e sobe durante a
  carga de 0,5 s, descendo de volta no instante do disparo.

**Critérios de aceite**
- `[B1 canhão]` (`tests/b1.test.js`) reescrito: a bola pousa e acerta exatamente o laranja escolhido como
  alvo (antes verificava um pouso num ponto fixo, sem acertar pino nenhum).
- 184 testes de regra continuam passando.
- Checado contra o jogo real (Playwright, ângulo/elevação lidos quadro a quadro): varredura ociosa do cano
  bem visível (ângulo e leve sobe-desce variando com o tempo); durante a carga o cano trava no ângulo real
  da mira e sobe suavemente até o pico, descendo de volta ao soltar a bola.

**Fora do escopo:** variar a velocidade de giro por fase ou dificuldade; mostrar uma mira/linha de tiro na
tela (já existe a seta de aviso na pista); redesenho visual do corpo do canhão em si.
