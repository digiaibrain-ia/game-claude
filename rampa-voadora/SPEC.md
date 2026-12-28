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
