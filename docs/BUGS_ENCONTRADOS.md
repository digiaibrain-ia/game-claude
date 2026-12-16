# Bugs e observações encontrados

Lista separada, como pedido. Cada item indica a fase em que deve ser tratado.

## Abertos (ainda não corrigidos)

| # | Onde | O que acontece | Como foi visto | Tratar em |
|---|---|---|---|---|
| 1 | Fase 2 "Anéis do Sol" (`LevelData.js`) | O anel giratório externo (R=120) passa por cima dos anéis laterais: pinos se sobrepõem (distância mínima 15,7 px; o mínimo seria 22) | Varredura das distâncias entre pinos | B5 (validador de sobreposição) |
| 2 | Fase 5 "Arcos de Karnak" | A roda de estrela giratória atravessa pinos dos arcos (distância 6,8 px) | Idem | B5 |
| 3 | Equilíbrio geral | Fase A: jogadas de até ~79 s. Depois do B1 o robô já vencia as 5 fases com 1-2 bolas (119 s na fase 3). Depois do B2 ficou mais forte ainda: o salva-bola (5 s por disparo) mais o tiro grátis sem custo deixam o jogador praticamente nunca perder uma bola. Depois do B3 ficou ainda mais fácil: o vaso "escudo" torna o salva-bola garantido na jogada toda (sem limite de tempo), a "bomba" limpa pinos de graça, o "ímã" guia a bola até o laranja mais próximo e o multiplicador x2 dobra os pontos dos pinos — tudo gratuito, só caindo num vaso. **O B4 não muda a física nem a dificuldade de vencer** (moedas/estrelas/baús são só uma camada de recompensa por cima), mas a meta de 3ª estrela (`STAR3_SCORE=100000`) ainda não foi calibrada por fase — hoje é um valor fixo igual para todas | Robô com palheta automática | B5 (balanceamento) |
| 4 | `PeggleBoard.js` `stepBall` (balde) | O balde só confere a posição X da bola depois que ela passa da linha da base; uma bola que entra "por baixo" (teleporte) é contada. Hoje só acontece em teste, não em jogo | Montagem de teste | Observação |
| 5 | `PeggleBoard.js` trava de 30 s | A jogada é encerrada se passar 30 s **simulados** sem acertar pino novo; na Fever (câmera lenta) isso leva mais tempo real | Leitura do código | **Revisado no B2:** a bola salva (em `lift`/`parked`) também é encerrada pela trava, sem exceção — decisão deliberada, não um bug novo |
| 6 | `PeggleBoard.js` `unstick` | O anti-travamento conta os pinos vizinhos removidos como acertos (pontua e pode concluir laranjas) | Leitura do código | Decisão de design (pendente; entra no balanceamento do B5) |

## Corrigidos no marco B1

| # | Onde | O que acontecia | Correção | Teste |
|---|---|---|---|---|
| 7 | Girador antigo (`PeggleBoard.js`) | Pontuava dentro do passo de cada bola: com 3 bolas em jogo, o mesmo giro pagava 3× | Spinner novo pontua por meia-volta da placa, uma vez por sub-passo, fora do passo das bolas | `[corrida] spinner paga por meia-volta…` |
| 8 | Kicker | Podia segurar duas bolas ao mesmo tempo; as duas saíam sobrepostas, no mesmo vetor | Trava `busy`: uma bola por vez (o mesmo vale para magneto e canhão) | `[corrida] duas bolas no kicker…` |
| 9 | Sóis do topo | O sol do meio (270, 76) ficava atrás do lançador | Sóis movidos para o alto à esquerda (130/170/210, 94) | `[B1 layout]` e `[recompensa] acender os 3 sóis…` |
| 10 | Rampa (projeto do B1) | A boca embaixo da pista direita era quase inalcançável (estilingue logo abaixo, bumper central na frente dos tiros rasos) | Porta lateral com funil | `[B1 rampa] …porta lateral…` |
| 11 | Posições do B1 | Magneto encostava no bumper esquerdo da fase 3 e o portal num pino da fase 2 | Busca por cálculo de pontos livres em todas as fases (inclusive pinos que se movem): magneto (120, 468), portal (420, 468) | `[B1 layout]` |

## Corrigidos depois do B4 (relatados pelo usuário jogando no celular)

| # | Onde | O que acontecia | Correção | Teste |
|---|---|---|---|---|
| 12 | Magneto (`PeggleBoard.js`) | Em certas posições o magneto pegava a bola, lançava rumo ao laranja mais próximo, a bola voltava sem progredir e era pega nenhuma bola nova acertada — ciclo visualmente igual a "um loop de disparo pra cima e pra baixo" | Anti-ressonância: `grab()`/`releaseHold()` contam capturas seguidas do mesmo magneto sem nenhum pino novo acertado (`totalHits`); na 3ª vez seguida, o lançamento ignora a mira normal e empurra a bola forte pro lado, quebrando o ciclo | `[correção] magneto: 3 capturas seguidas…` |

### Pedidos de novos elementos (mesma rodada de feedback)

| Pedido | Onde | O que foi feito | Teste |
|---|---|---|---|
| Palhetas laterais, viradas na vertical | `LevelData.js` (`sideFlippers`), `PinballElements.js` (`Flipper` aceita `opts.rest`/`opts.active`), `PeggleBoard.js`, `Renderer25D.js` | Uma palheta extra de cada lado, perto da parede, no mesmo botão da palheta grande; em repouso fica quase vertical (80°) e ao ativar gira para quase horizontal (15°), chutando a bola pro meio | `[correção] palheta lateral: …` (2 testes) |
| Dar giro e ajuste de trajetória ao canhão | `PinballElements.js` (`Cannon`) | A cada disparo a mira gira um pouco (5 posições fixas, `CANNON_SPREAD=0,15 rad`, sem aleatório, pra não desincronizar o RNG com seed dos testes); o primeiro disparo continua pousando exatamente no ponto marcado | `[correção] canhão: …` (2 testes) |
| Opção de não continuar ao fim da fase, com tela de fases | — | Combinado com o usuário esperar o B5, que já vai trazer o mapa de fases com estrelas/bloqueio; a tela de vitória vai apontar pra lá em vez de avançar sozinha | (fora do escopo desta rodada) |
| Botão DEV pra avançar fase sem jogar | `PeggleBoard.js`, `Renderer25D.js`, `main.js` | Botão no canto superior direito abre um painel: fase anterior/próxima, vencer a fase agora, +1000 moedas, bolas infinitas | `tests/dev.test.js` (5 testes) |

### Rodada seguinte (B5): painel DEV mais pra baixo, TILT e loop de bola nos bumpers

| # | Onde | O que acontecia / foi pedido | Correção | Teste |
|---|---|---|---|---|
| 13 | Painel DEV (`Renderer25D.js`) | Painel abria em cima, tampando o placar e as telas de menu/vitória/derrota, e escurecia a tela toda | Desce pra baixo da zona de pinos (fora do HUD e das telas) e só tem um cartão atrás dos botões, sem escurecer o resto | visual (Playwright), sem teste de regra nova |
| 14 | Bumpers (`PinballElements.js`) | Dois bumpers perto um do outro podiam trocar a bola pra sempre, sempre com a mesma força (650 px/s fixos) — "loop de bola" relatado pelo usuário, mais provável depois que o B5 somou bumpers extras em algumas fases | Quiques seguidos em menos de 0,6 s sem tocar em mais nada vão perdendo força até a bola sair sozinha do loop | `[correção] bumper: quiques seguidos…` (2 testes) |
| — | Botão TILT (novo, pedido do usuário) | Faltava uma saída manual pra bola presa num cantinho ruim | Botão no canto inferior direito durante a jogada: dá um empurrão na bola. Mais de 3 empurrões na mesma jogada "tilta" e trava as palhetas até a bola cair (como pinball de verdade, pra não virar botão de trapaça) | `[TILT] empurrão move a bola…` |

### Rodada de redesenho visual (B5.1)

| # | Onde | O que acontecia / foi pedido | Correção | Teste |
|---|---|---|---|---|
| 15 | Mesa toda (`Renderer25D.js`) | "A parte visual das mesas são todas iguais e tudo está muito pequeno", com imagem de referência de uma mesa maior e mais colorida | Pinos, bola, bumpers e palhetas desenhados ~32% maiores (`VSCALE`, só no desenho, nenhum raio de colisão muda); cada uma das 20 fases ganhou uma cor de destaque própria que tinge o chão e o brilho de fundo (`PHASE_ACCENT`) | visual (Playwright, 3 fases conferidas), 184 testes de regra continuam passando |

### Rodada seguinte (B5.2): rampa do sol não funcionava e canhão sem arco visível

| # | Onde | O que acontecia / foi pedido | Correção | Teste |
|---|---|---|---|---|
| 16 | Rampa do Sol (`RampTrack.js`) | "Os trilhos ou corredores suspensos para as bolas ainda não funcionou". O funil da porta media o alinhamento com a subida (quase vertical), não com a direção que a porta exige (reta, pra direita); quase toda bola real cruza caindo na diagonal, então quase sempre perdia força demais para subir. Testado: 0 rampas completadas em 90 jogadas aleatórias | Funil agora mede o alinhamento com a direção da porta (`mouth.dir`), e guarda de 80% a 100% da velocidade (antes 60%-95%) | `[B1 rampa] bola lenta…` (valor do funil atualizado); checado contra o jogo real (de ~2% para ~10% de conclusão em jogadas aleatórias sem mirar na rampa de propósito) |
| 17 | Canhão (`PinballElements.js`) | "Os canhões de baixo ainda não têm a física de balístico". A física já era correta, mas a bola pousava exatamente no instante em que a velocidade vertical chegava a zero — nunca se via ela subir, passar do ponto mais alto e cair, porque o alvo sempre fica acima do canhão | Agora sobe um pouco além da altura do alvo antes de cair de volta, limitado pela distância até a parede de cima (pra não bater nela no meio do arco) | visual (Playwright: arco de subida e queda visível, sem bater na parede); os 2 testes de canhão existentes continuam passando |

### Rodada seguinte: canhão sem giro/subida e mirando no ponto errado

| # | Onde | O que acontecia / foi pedido | Correção | Teste |
|---|---|---|---|---|
| 18 | Mira do canhão (`PinballElements.js`, `PeggleBoard.js`) | "A área de cálculo deve mirar sobre as bolas objetivo". O canhão sempre pousava num ponto fixo da fase (sol/alvo), não nos pinos laranja que são o objetivo real da fase | Novo `Cannon.aimAt(pegs)`, chamado na captura da bola, escolhe o laranja ainda não tocado mais perto do canhão e mira nele (guarda o ponto fixo original como reserva, pra quando não sobrar laranja) | `[B1 canhão]` reescrito: confere que a bola pousa e acerta exatamente o laranja escolhido como alvo |
| 19 | Desenho do canhão (`Renderer25D.js`) | "Falta ainda fazer movimento de giro, subir e descer". O cano só era desenhado no ângulo final da mira, parado, sem nenhum movimento | Novo `cannonPose()`: ocioso, o cano varre devagar buscando alvo e sobe/desce num balanço suave; com a bola presa, o cano gira até travar no ângulo real da mira e sobe durante a carga, descendo no instante do disparo — só visual, não muda `aimAngle` nem a física do tiro | visual (Playwright: ângulo e elevação conferidos quadro a quadro, com e sem bola presa); 184 testes de regra continuam passando |
