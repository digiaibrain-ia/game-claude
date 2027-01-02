# Clown Chaos Rider

Jogo arcade 2D para celular: um palhaço ou uma palhaça desce a ladeira, decola numa mega-rampa,
voa a buzinadas, pega carona num Super Drone até o espaço e volta quicando em planetas.
O jogo é HTML, CSS e JavaScript puros, sem arquivos de som e sem imagens; só o empacotamento
como app usa o Capacitor e o RevenueCat.

## Aplicativo e Loja VIP

- O jogo fica em `www/` e funciona sem internet. `android/` e `ios/` são os projetos do Capacitor.
- Para abrir no navegador: `www/index.html` ou o arquivo único `clown-chaos-rider.html`.
- Brindes (todos de graça): baú diário, balão-presente no voo, missões na oficina e presente de
  recorde. Os valores ficam em `CCR.GIFTS` e `CCR.MISSIONS`, em `www/js/config.js`.
- A Loja VIP (menu e oficina) simula as compras no navegador; no app, usa o RevenueCat.
- `npm ci && npm run sync` atualiza os projetos nativos. O GitHub Actions gera o APK e o AAB.
- Chaves, assinatura e envio às lojas: veja [DEPLOY.md](DEPLOY.md).

## Jogar

- Arquivo único: abra `clown-chaos-rider.html` no navegador do celular ou do computador.
- Versão em arquivos: abra `www/index.html`. Não precisa de servidor.

| Momento | No celular | No teclado |
|---|---|---|
| Ladeira: embalar | Risque para a frente, toque várias vezes ou segure e solte no verde | `→`, ou `Espaço` (toque ou segure) |
| Ladeira: pular | Risque para cima | `↑` |
| No ar e no espaço | Encoste e arraste para mirar (o tempo fica lento por até 2 s) e solte: gasta 1 buzina e empurra para lá. Risco curto é leve; longo é forte e continua empurrando | Setas |
| No asfalto | Segure o dedo parado: em 0,06 s já acelera (até 1250 px/s), sem gastar buzina, enquanto houver fôlego. Perto do chão (até 170 px) o gás também vale, porque as colinas grandes soltam o palhaço o tempo todo. **Ao soltar, o palhaço é lançado sozinho** para cima e para a frente (mais forte quanto mais tempo acelerou), sem gastar buzina. Em velocidade, atropele vacas, cercas, caixas, pregos e armadilhas | — |
| Drone passando | Risque na direção dele e ele vem buscar | Setas |
| Subida no drone | Arraste para os lados | `←` `→` |
| Chamar o drone | Botão redondo azul (comprado na oficina) | `D` |
| Pausa e som | Botões no alto da tela | `P` ou `Esc`, `M` |

## Desenvolver

| Comando | O que faz |
|---|---|
| `npm test` | Roda todos os testes (Node e Chromium), em paralelo |
| `node tests/run.js drone` | Roda só os testes cujo nome contém "drone" |
| `npm run balance` | Um robô joga centenas de corridas e imprime a tabela de equilíbrio |
| `npm run build` | Gera `clown-chaos-rider.html`. Rode depois de mexer em qualquer arquivo do jogo |

## Arquivos

| Arquivo | Papel |
|---|---|
| `www/index.html`, `www/style.css`, `www/fonts/` | Telas, botões e fontes |
| `www/js/store.js`, `www/js/store-config.js` | Loja VIP e chaves públicas |
| `www/js/config.js` | Todos os números de equilíbrio: física, veículos, upgrades, preços, planetas |
| `www/js/physics.js` | Corpo rígido com subpassos de 1/240 s, terreno, gravidade e ar por altitude, planetas |
| `www/js/world.js` | Geração do mundo a partir de uma semente: ladeira, pista, estrelas, espaço |
| `www/js/run.js` | Regras de uma corrida: gestos, chão, ar, combos, fim |
| `www/js/run-drone.js` | O Super Drone na corrida: passagem, carona, chamado e socorro |
| `www/js/run-itens.js` | O que se toca na pista: obstáculos, estrelas, recargas, presentes |
| `www/js/storage.js` | Progresso no `localStorage`, com filtro contra save estragado |
| `www/js/audio.js` | Todos os sons, sintetizados na hora |
| `www/js/sprites.js`, `www/js/props.js`, `www/js/scenery.js` | Desenho: personagens e veículos; objetos, drone e planetas; céu e cidade |
| `www/js/particles.js`, `www/js/juice.js`, `www/js/overlay.js` | Partículas e textos; reação a cada acontecimento; medidor, dicas e altímetro |
| `www/js/input.js`, `www/js/ui.js` | Dedo, mouse e teclado; telas, garagem e oficina |
| `www/js/main.js` | Estados, laço de quadros, câmera e desenho |

| `www/js/circus.js`, `www/js/circus-art.js` | Canhões, trapézios, aros de fogo e tendas: regras num arquivo, desenho no outro |
| `www/js/chaos.js`, `www/js/chaos-art.js` | Pipoca, barril no balão, lona, pregos, armadilha e ingresso: regras e desenho |
| `www/js/space.js` | Tráfego do espaço: satélite, lixo espacial e meteoro |
| `www/js/galaxy.js` | Canhão dourado e a Galáxia (fase especial) |
| `www/js/playlog.js` | Caderno das partidas de um jogador de verdade |
| `www/js/constellations.js` | Desenhos de estrelas: formas, letras e palavras |
| `www/js/phases.js` (números em `CCR.PHASES`, `config.js`) | O que entra em cada partida, o que está desligado e o respiro entre grandes momentos |
| `www/js/autoplay.js`, `www/js/telemetry.js`, `www/js/dev.js` | Modo DEV: robô que joga; medições e otimizador; painel |

`config`, `physics`, `world`, `run`, `circus`, `chaos`, `constellations`, `autoplay` e `telemetry` não tocam na tela. Por isso a mesma regra roda no jogo e no Node,
onde os robôs de teste jogam corridas inteiras em milésimos de segundo.

Os arquivos são scripts comuns, e não `import`/`export`, porque o navegador bloqueia módulos ES em páginas
abertas direto do aparelho (`file://`). Cada um se registra num objeto único, `CCR`.

## Pula-Pula de Mola

6º veículo da Garagem (600 estrelas). Depois de um voo, cada toque no asfalto vira um salto, enquanto houver embalo.

## Oficina: cartas e diamantes

Cada melhoria vai até o nível 30. Níveis comuns custam **cartas daquela melhoria + estrelas**; os níveis 10, 20 e 30
são **Evolução de Patamar** (diamantes + estrelas, bônus triplo). O nível 30 tem a mesma força do antigo nível 5, e
quem já tinha comprado níveis mantém a força (migração automática), com 4 cartas de cada e 3 diamantes de boas-vindas.

- **Cartas:** no fim de cada corrida (2, mais 1 a cada 800 m), soltas no ar, no baú diário e na Loja VIP.
- **Diamantes:** na Galáxia, ao completar constelações (2), no baú diário e na Loja VIP (compra simulada).

## Ladeira em ondas e caos na pista

Depois da rampa inicial, a pista é uma sequência de colinas largas. A descida embala; quem chega rápido ao topo decola.

| Peça | O que faz |
|---|---|
| Hidrante | 1,5 s: treme entupido, estoura e o palhaço roda no jato, engasga e arremessa para o alto |
| Carrinho de pipoca, barril no chão ou preso a balões | Explode ao encostar e joga para o alto. Um deles costuma aparecer perto de onde o palhaço vai cair |
| Lona inclinada (nas descidas) | Catapulta para a frente, num arco baixo e rápido |
| Cama de pregos, argola com armadilha (nos topos) | Freiam quem passa rolando. Saltar por cima vale estrelas e, se foi com a buzina, devolve a buzina. Passar por dentro da argola vale estrelas e uma buzina. Acelerando com o dedo no chão, dá para esmagar |
| Redemoinho de circo | Passeia pela pista; o palhaço sobe girando no funil e é cuspido para a frente e para o alto |
| Ingresso Dourado | Sorteado em 40% das corridas, um no máximo: dobra as estrelas já pegas e as próximas |

Pancadas fortes desmontam o veículo (menos o Pula-Pula): as peças voam, o palhaço quica, vira uma bola que rola com pouco atrito (riscar desfaz) e tudo se remonta.
As colinas crescem com a distância, até 65% maiores.
Os números estão em `CHAOS`, `WAVES` e `TICKET`, no `config.js`; as regras, em `chaos.js`.

## Parque na pista

Roda-gigante (encoste numa cabine e seja arremessado do topo), globo da morte (entre embalado: duas voltas e saída na
diagonal) e, na Galáxia, o emblema de gravidade zero com a altitude cósmica.

## Socorro e Galáxia

- **Socorro:** quando a corrida ia acabar (depois de 8 s de jogo), o botão "SOCORRO!" fica 3 s na tela. Um toque chama o drone, que devolve o palhaço ao ar com 3 buzinas. Uma vez por corrida.
- **Galáxia:** em menos da metade das corridas aparece um canhão dourado. Quem entra voa 18 s além dos planetas, sem gastar buzina, com estrelas x3 e diamantes, e depois cai de volta no espaço. Os números ficam no começo de `galaxy.js`.

## Ajustar o jogo

Tudo mora em `www/js/config.js`. Exemplos: força da buzina em `BOOST`, preço e física de cada veículo em `VEHICLES`,
custo dos upgrades em `UPGRADES`, intervalo do drone em `droneEvery`. Depois rode `npm run balance`
e compare: a primeira corrida deve chegar ao espaço, e cada nível deve ir mais longe que o anterior.

## Modo DEV (Auto-Aprendiz)

- **Testador:** nome ou apelido pedido na primeira visita (ou pelo botão do menu); vai nos logs.
- **Copiar Log para WhatsApp:** testador, veículo, partidas, distância e altitude máximas, buzinas e zonas de queda
  (os dois últimos só das partidas gravadas). Nada sai do aparelho até você colar ou tocar em "Abrir o WhatsApp".
- Gravando, um selo **REC** pisca no canto. As velocidades 1x/2x/4x só funcionam com o Auto-Play ligado.


O botão `DEV` fica no canto de cima do menu. O painel se arrasta pelo título e lembra o lugar; com o Auto-Play ligado ele vira uma
barrinha arrastável (parar, velocidade e abrir o painel).

1. **Ligar Auto-Play**: o robô joga sozinho, uma partida atrás da outra, em 1x, 2x ou 4x. Não ganha estrelas nem muda recordes.
   **Parar e gerar relatório** fica sempre à vista, no painel ou embaixo da tela, e o relatório traz a maior distância e altitude.
2. **Mostrar Trajetórias & Zonas Mortas**: linhas coloridas por onde o piloto passou, vermelho onde perdeu velocidade, verde nos pontos mais altos.
3. **Aplicar Melhor Posicionamento de Itens** (a partir de 3 partidas): monta duas propostas com o que foi medido, joga 30 pistas iguais
   com cada uma e com o posicionamento atual, e só troca se o ganho for maior que a sorte.
4. **Exportar relatório** copia os números e o ajuste em uso. **Voltar ao padrão** desfaz tudo.

O Índice de Diversão é uma fórmula (`fun` em `telemetry.js`): junta distância, altitude, variedade de atrações, coleta equilibrada
e pouco tempo sem nada acontecer. Serve para comparar ajustes; não substitui a opinião de quem joga. Nada sai do aparelho.

O mesmo otimizador roda no computador, com muito mais pistas: `node tests/ajuste.js`. Os valores de fábrica ficam em `TUNING_BASE`.
Antes de publicar na loja, troque `CCR.DEV` para `false` em `config.js`: o botão some.

### Log de um jogador de verdade

A gravação já vem **ligada**: toda partida jogada à mão (sem o robô) entra no caderno, e o botão mostra **REC**.
Não precisa ligar nada antes de jogar. Para parar de gravar, toque em **DEV** e depois em **Gravando**.

1. Entregue o celular para a pessoa jogar o quanto quiser. Ela não precisa saber de nada.
2. Toque em **REC**. **Copiar Log para WhatsApp** traz o resumo (tempo, estrelas, buzinas, zonas de queda, tudo o que aconteceu
   e as 6 últimas partidas); **Copiar log do jogador** traz as 30 partidas, uma por linha, com a fase em que acabou, as buzinas
   que sobraram, o calor das rodinhas e a velocidade máxima.
3. Cole numa mensagem.

Ficam guardadas as últimas 30 partidas, só no aparelho, sem nome nem outro dado pessoal. **Voltar ao padrão** apaga o caderno junto com as medições.

## Testes

- `regras.test.js`: física, obstáculos, buzina, drone, combos, veículos e upgrades.
- `circo.test.js`: canhão, pêndulo do trapézio, aro, tenda, constelações, robô e otimizador.
- `dev.test.js`: o painel DEV no navegador; o robô não mexe no progresso de quem joga.
- `especial.test.js`: socorro do drone, canhão dourado, Galáxia e log do jogador.
- `robustez.test.js`: 400 corridas com comandos ao acaso; ninguém afunda, nada trava e toda corrida acaba.
- `telas.test.js`: o jogo no navegador, com toque de verdade, em 10 tamanhos de tela; save, pausa, som, memória.
- `som.test.js`: grava cada som em memória e mede volume, duração e tom. Não substitui ouvir.
- `arquivo.test.js`: o arquivo único está em dia, abre sem rede e joga até o fim.

O que estes testes não cobrem: um aparelho físico e o ouvido de alguém.

## Créditos

Fontes Chango e Grandstander, licença SIL Open Font (textos em `fonts/`), reduzidas aos caracteres usados.
Personagens, nomes, desenhos e sons foram feitos para este jogo.


## Pula-pula, planetas e gravação (marco atual)

- **Pula-pula:** a mola não rola nem quica à toa. Ao tocar o chão ela agacha por 0,11 s (a perna encolhe de verdade) e solta o salto sozinha. Com o dedo segurado ela carrega: salta 45% mais alto e ganha avanço.
- **Planetas:** cada quique abre ou fecha a direção ao acaso (até 0,7 rad) e, com 60% de chance (menos quando o combo cansa), joga o palhaço para cima mesmo que ele tenha batido por baixo.
- **Gravação:** vem ligada. Uma bolinha vermelha no canto do botão DEV mostra que está gravando; só o botão do painel liga e desliga.
- **Fim de corrida:** com as rodinhas gastas, engatinhar devagar também conta como parado.
- **Botão Gás:** círculo transparente no canto inferior esquerdo, como o de um controle. Segure para acelerar, solte para lançar. O anel mostra o fôlego (fica laranja abaixo de 34%). O fôlego só enfraquece o gás (nunca abaixo de 35%), não o corta; com o dedo solto ele volta a 1 s por segundo. O gás também vale até 240 px acima da pista.
- **Cabine de troca:** um brinquedo de parque (cabine com toldo listrado e um gorila de fantoche na janela). Quem passa por ela com embalo entra, some atrás da cortina por 0,85 s, o gorila sacode os braços e o palhaço sai com **outro veículo que a pessoa tem** (sorteado), com impulso para a frente e para cima. Aparece a partir de 2200 m, no máximo uma a cada 7000 m, e só se houver mais de um veículo na garagem. Cada cabine vale uma vez.
- **Redemoinho:** pega em qualquer desgaste das rodinhas (a força cai com o desgaste) e some da pista depois de usado.

## Versão, faixa dourada, desafio e peças (0.9.0)
- **Documento do projeto:** `docs/PROJETO.md` (checklist e fila). **Histórico:** `CHANGELOG.md`.
- **Versão:** a fonte é `www/js/version.js`; troque com `node tools/versao.js 0.10.0`, anote no `CHANGELOG.md` e rode `node tools/build-single.js`.
- **Canhão:** `CCR.CIRCUS.cannon` no `config.js` (balanço, faixa, força). Regras em `circus.js` (`sweep`, `goldZone`, `fire`).
- **Medidor da ladeira:** `METER_*` e `GOLD_WIDE` no `config.js`.
- **Desafio:** `challenge.js` transforma semente e distância num código de 12 letras; `card.js` desenha o cartão e abre as janelas. No aplicativo ainda não há compartilhamento direto da imagem.
- **Peças:** `gear.js` (só visual; a força continua no `config.js`).

## Jogador, DEV, novo caos e replay (0.10.0)
- **Jogador:** `player.js` (menu, `idJogadorNome`, gravação e log). As partidas ficam em `playlog.js`, com o `id` de quem jogou.
- **DEV:** `dev.js` cuida só do robô; `CCR.DEV = false` tira os dois botões da versão da loja.
- **Pedra, carrinho e ventilador:** regras em `chaos.js`, medidas em `CCR.CHAOS`, desenho em `chaos-art.js`.
- **Cometa, buraco e estrela-surpresa:** regras em `space.js`, desenho em `circus-art.js`.
- **Replay:** `replay.js` anota posições 20 vezes por segundo e reencena; os pesos de cada momento estão em `WORTH`.

## Risco no ar
O impulso segue o dedo; as janelas onde a seta fica dourada (menos força, mais distância) estão em `CCR.CFG.AIM` e o gesto em `input.js`.

## Vento do começo
Regras em `www/js/wind.js`, desenho em `www/js/wind-art.js`, números em `CCR.CFG.WIND` e as ladeiras em `CCR.WAVES.long`.

## Assalto à bilheteria
Regras em `www/js/heist.js`, desenho em `www/js/heist-art.js` e números em `CCR.CFG.HEIST`.

## Log técnico
Coletor em `www/js/log.js`; quem mostra e copia é o menu Jogador (`www/js/player.js`). Guia em `docs/LOG.md`.

## Evoluções temáticas
Níveis e números em `CCR.THEMES`, `CCR.SPRINGS`, `CCR.ROOF` e `CCR.CLOSE` (`www/js/config.js`); desenho em `www/js/theme-art.js`.

## Ribanceira, furacão, polícia e correntes de vento
Regras em `www/js/gully.js`, `twister.js`, `police.js` e `weather.js`; desenho em `perils-art.js`, `police-art.js` e `weather-art.js`; números em `CCR.CFG.GULLY`, `TWISTER`, `POLICE` e `WEATHER`.

As correntes de vento (`weather.js`) flutuam no alto: quem entra fica preso por `stay` segundos, cada toque ou risco vira manobra (`trick`) e no fim é expulso. Os números ficam em `CCR.CFG.WEATHER`.

O furacão Catarina (`twister.js`) persegue por trás e joga o palhaço nos planetas; nunca vem junto com a corrente, a polícia ou o assalto.

## Corrida interrompida
`www/js/resume.js` guarda a corrida em andamento (a cada 5 s e ao sair da tela) e a retoma pelo botão "Continuar corrida" do menu. Robô e ladeira de largada não são guardados.
