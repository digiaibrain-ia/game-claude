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
| No ar e no espaço | Risque em qualquer direção: gasta 1 buzina e empurra para lá | Setas |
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
| `www/js/run.js` | Regras de uma corrida: cargas, drone, combos, fim |
| `www/js/storage.js` | Progresso no `localStorage`, com filtro contra save estragado |
| `www/js/audio.js` | Todos os sons, sintetizados na hora |
| `www/js/sprites.js`, `www/js/props.js`, `www/js/scenery.js` | Desenho: personagens e veículos; objetos, drone e planetas; céu e cidade |
| `www/js/particles.js`, `www/js/juice.js`, `www/js/overlay.js` | Partículas e textos; reação a cada acontecimento; medidor, dicas e altímetro |
| `www/js/input.js`, `www/js/ui.js` | Dedo, mouse e teclado; telas, garagem e oficina |
| `www/js/main.js` | Estados, laço de quadros, câmera e desenho |

`config`, `physics`, `world` e `run` não tocam na tela. Por isso a mesma regra roda no jogo e no Node,
onde os robôs de teste jogam corridas inteiras em milésimos de segundo.

Os arquivos são scripts comuns, e não `import`/`export`, porque o navegador bloqueia módulos ES em páginas
abertas direto do aparelho (`file://`). Cada um se registra num objeto único, `CCR`.

## Ajustar o jogo

Tudo mora em `www/js/config.js`. Exemplos: força da buzina em `BOOST`, preço e física de cada veículo em `VEHICLES`,
custo dos upgrades em `UPGRADES`, intervalo do drone em `droneEvery`. Depois rode `npm run balance`
e compare: a primeira corrida deve chegar ao espaço, e cada nível deve ir mais longe que o anterior.

## Testes

- `regras.test.js`: física, obstáculos, buzina, drone, combos, veículos e upgrades.
- `robustez.test.js`: 400 corridas com comandos ao acaso; ninguém afunda, nada trava e toda corrida acaba.
- `telas.test.js`: o jogo no navegador, com toque de verdade, em 10 tamanhos de tela; save, pausa, som, memória.
- `som.test.js`: grava cada som em memória e mede volume, duração e tom. Não substitui ouvir.
- `arquivo.test.js`: o arquivo único está em dia, abre sem rede e joga até o fim.

O que estes testes não cobrem: um aparelho físico e o ouvido de alguém.

## Créditos

Fontes Chango e Grandstander, licença SIL Open Font (textos em `fonts/`), reduzidas aos caracteres usados.
Personagens, nomes, desenhos e sons foram feitos para este jogo.
