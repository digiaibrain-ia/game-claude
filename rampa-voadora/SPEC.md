# SPEC — Rampa Voadora

Jogo arcade mobile 2D de lançamento e física (estilo Learn to Fly / Doofus Drop).
HTML5 + CSS + JavaScript puro (Canvas API), sem framework, sem dependência nova.

Uma seção curta por marco: objetivo, critérios de aceite e o que fica fora.

## Marco A — esqueleto: tela, terreno procedural e personagem parado

**Objetivo**
Validar a base técnica antes de qualquer física: canvas responsivo pro celular (sem
scroll/zoom acidental), terreno procedural desenhado no estilo "caderno quadriculado"
(traço preto, fundo claro, destaque laranja/dourado), e o boneco palito parado no
carrinho no topo da rampa de lançamento. Nenhuma mecânica de jogo ainda.

**O que entra**
- `Terrain.js`: gerador procedural determinístico (`genTerrain(seed)`), com semente
  própria (não usa `Math.random()` global) — uma rampa reta de descida no início
  (onde entra a carga de lançamento na Fase B) seguida de um pequeno vão (penhasco)
  e depois morros compostos por algumas senoides, com uma variação sutil por semente.
- `Renderer.js`: fundo estilo papel + grade quadriculada, desenha o traço do terreno
  com leve preenchimento dourado abaixo, e o boneco palito + carrinho na posição
  inicial.
- `Game.js`: estado do jogo (terreno, câmera, personagem parado no início da rampa,
  ângulo da rampa), `update(dt)` ainda sem física (só avança o relógio interno).
- `main.js`: inicialização, redimensionamento responsivo (acompanha rotação/retamanho
  da tela), laço de jogo com `requestAnimationFrame` e gancho `window.__pauseLoop`
  pros testes, e captura de toque (`pointerdown`/`pointerup`) apenas registrando
  início/duração — a mecânica de carregar a rampa é da Fase B.

**Critérios de aceite**
- Abre no celular (viewport mobile) sem barra de rolagem nem gesto de zoom/pan.
- `genTerrain(seed)` é determinístico: mesma semente gera o mesmo terreno sempre;
  sementes diferentes geram terrenos diferentes.
- O canvas ocupa a tela cheia e acompanha redimensionamento da janela.
- O boneco aparece desenhado no carrinho, no primeiro ponto do terreno (início da
  rampa), com o ângulo da própria rampa.
- Testado com Playwright: carrega sem erro de console, canvas no tamanho certo,
  terreno determinístico, personagem na posição esperada, acompanha resize.

**Fora do escopo:** qualquer física (carga de lançamento, voo, quique, rolamento,
turbo, obstáculos, estrelas, loja) — entra nas fases seguintes (B a E). Áudio
sintetizado só entra na Fase C (turbo).

## Marco B — lançamento, voo, quique e rolamento

**Objetivo**
Dar física de verdade ao personagem: lançar riscando o dedo na tela e soltando (a
força vem da velocidade do arrasto, como em Doofus Drop/Learn to Fly — não de
segurar parado), descer e saltar do penhasco, voar girando no ar, quicar no chão
conforme velocidade/ângulo de impacto e rolar com atrito até parar — fechando uma
rodada jogável do início ao fim (sem turbo, obstáculos ou loja ainda).

> **Correção no meio do marco:** a primeira versão usava "segura e solta" (carga
> proporcional ao tempo parado com o dedo na tela). O usuário apontou que o jogo de
> referência usa arrasto (risca o dedo pra lançar), não espera parada — trocado
> ainda dentro deste marco, sem mudar o resto da física (voo/quique/rolamento).

**O que entra**
- `Physics.js` (novo): máquina de estados da rodada (`game.run.state`): `ready` →
  `charging` (carga 0–1 proporcional ao tempo segurado, até 0,9 s) → `sliding`
  (desce a rampa com a velocidade ganha) → `air` (voo balístico: gravidade, arrasto
  do ar, giro) → `roll` (rolamento com atrito, respeitando a inclinação do morro) →
  `ended` (velocidade baixa em chão quase plano). De `air` pode voltar pra `air`
  várias vezes (cada quique).
- `Terrain.js`: o penhasco agora é uma queda íngreme de verdade (não um "buraco" na
  malha de pontos — isso fazia a física tratar a beirada como chão sólido). A faixa
  entre o fim da rampa e o início do terreno de pouso (`cliffX`..`landStart`,
  propriedades no array devolvido por `genTerrain`) não colide — o personagem
  atravessa voando, como esperado de um penhasco. Os morros começam quase planos
  logo depois do penhasco e só ganham altura total de verdade mais adiante
  (`fadeLen`), pra não existir uma subida íngreme bem na zona de pouso.
- `Game.js`: `game.run` com o estado da rodada, `pressStart()`/`swipeMove(dx,dy,dt)`/
  `pressEnd()` chamados pelo toque, `reset()` pra tentar de novo (terreno novo a
  cada tentativa, sempre reproduzível a partir da semente). Câmera segue o personagem.
- `Renderer.js`: barra de carga (pico de velocidade do arrasto) enquanto risca o
  dedo, texto de distância (m), e tela de fim de rodada com "toque pra tentar de novo".
- `main.js`: `pointerdown` começa o risco, `pointermove` alimenta `swipeMove()` com
  o deslocamento e o tempo entre amostras, `pointerup` solta e lança; toque depois
  do fim de rodada reinicia.

**Critérios de aceite**
- 11 testes (`tests/b1.test.js`): riscar rápido carrega mais que riscar devagar;
  soltar sem arrastar ainda lança com a força mínima (nunca trava "sem gesto
  nenhum"); o módulo do arrasto conta (não só a direção); gravidade e giro no ar de
  verdade; a rodada **sempre** termina (testado com várias sementes/velocidades de
  arrasto, sem nenhum caso de ficar girando/quicando pra sempre); arrasto mais
  rápido alcança mais distância em média; tocar depois do fim de rodada reinicia
  com terreno novo.
- Checado contra o jogo real (Playwright, sementes 1–100 × 4 velocidades de arrasto =
  400 rodadas, já com o lançamento por arrasto): 100% terminam dentro de 60 s simulados.
- Limite conhecido: a distância não cresce junto com a força. Nessa mesma varredura o
  arrasto mais fraco (carga 0,04) andou em média 35 m, os médios 28 m e o máximo 44 m.
  Não foi corrigido: a ideia seguiu no jogo novo, `clown-chaos-rider/`.
- Testado com um arrasto de mouse de verdade (`pointerdown`→`pointermove`→
  `pointerup`) de ponta a ponta: carrega, lança, voa e termina a rodada.
- Visual conferido: barra de carga, arco de voo passando por cima do penhasco,
  giro no ar, pouso e rolamento, tela de fim de rodada sem sobrepor o desenho.

**Fora do escopo:** turbo (Fase C); obstáculos — molas, espinhos/lama — e estrelas
(Fase D); loja de upgrades e recorde salvo (Fase E); efeito sonoro de nenhum tipo
ainda (entra junto do turbo, na Fase C).
