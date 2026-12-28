# Rampa Voadora

Jogo arcade mobile 2D de lançamento e física (estilo *Learn to Fly* / *Doofus Drop*).
HTML5 + CSS + JavaScript puro (Canvas API), sem framework e sem dependência nova.
Efeitos sonoros sintetizados via Web Audio API (sem arquivos de áudio externos) —
entram na Fase C.

Visual minimalista "caderno quadriculado": traço preto, fundo claro estilo papel,
destaques em laranja/dourado.

## Rodar

Abra `index.html` direto no navegador (celular ou desktop) — não precisa de servidor.

## Testar

```
npm test            # roda toda a suíte (Playwright, já vem no ambiente)
npm test resize     # filtra só os testes cujo nome contém "resize"
```

## Estrutura

- `Terrain.js` — gerador de terreno procedural determinístico (`genTerrain(seed)`):
  rampa de lançamento + penhasco (queda íngreme, não colidível) + morros, com uma
  zona de pouso quase plana logo depois do penhasco. `heightAt()` pra colisão.
- `Physics.js` — máquina de estados da rodada: carga → descida → voo → quique/rolamento → fim.
- `Renderer.js` — desenho 2D: fundo de papel, grade, terreno, boneco palito no carrinho e HUD
  (distância, barra de carga, tela de fim de rodada).
- `Game.js` — estado do jogo (terreno, câmera que segue o personagem, `run` da rodada).
- `main.js` — inicialização, redimensionamento responsivo, laço de jogo e captura de toque
  (carregar a rampa / reiniciar após o fim de rodada).
- `tests/` — suíte Playwright própria deste projeto (independente da do Templo Dourado).

## Progresso (ver `SPEC.md` para critérios de aceite de cada marco)

- [x] **Fase A** — esqueleto: tela responsiva, terreno procedural, personagem parado na rampa.
- [x] **Fase B** — lançamento (carga de toque) + física de voo, quique e rolamento.
- [ ] Fase C — turbo (cargas, partículas, som sintetizado) + galões de recarga.
- [ ] Fase D — obstáculos (molas, espinhos/lama) e estrelas douradas.
- [ ] Fase E — loja de upgrades entre rodadas (distância, recorde, melhorias).
