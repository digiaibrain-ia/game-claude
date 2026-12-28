# SPEC — Clown Chaos Rider

**Objetivo:** jogo arcade 2D de celular. Um palhaço desce uma ladeira, decola numa
mega-rampa, voa com impulsos de buzina, pega carona num drone gigante até o espaço e
volta quicando em planetas como numa mesa de pinball. Entre uma corrida e outra, o
jogador gasta estrelas na garagem e na Oficina do Circo.

**Como roda:** HTML, CSS e JavaScript puros, sem dependências e sem arquivos de som ou
imagem. Abre por `index.html` ou pelo arquivo único `clown-chaos-rider.html`.

## Critérios de aceite

1. **Estados:** `MENU`, `GARAGE`, `LAUNCH`, `FLYING`, `DRONE_ASCENT`, `SPACE_PINBALL`, `SHOP`.
2. **Ladeira:** embala com toques rápidos, com segurar e soltar no ponto certo do medidor, ou
   riscando o dedo para a frente. Riscar para cima pula. Sempre dá para chegar à mega-rampa.
3. **Voo:** cada risco gasta 1 carga e aplica um impulso exatamente no ângulo do risco.
   Buzinas e latas de spray no ar devolvem cargas.
4. **Pista:** rampa de madeira, hidrante, cama elástica, barril explosivo (câmera lenta de
   0,3 s), cone, barricada e lama, cada um com efeito próprio.
5. **Drone:** cruza o céu de tempos em tempos ou vem pelo botão "Chamado de Drone"; leva o
   personagem ao espaço, explode em fogos e o solta.
6. **Espaço:** Lua, Marte, Saturno e Júpiter rebatem com onda de choque; combo multiplica
   as estrelas por 2, 3 e 5.
7. **Progressão:** 2 personagens livres; 4 veículos (0, 150, 400, 900 estrelas) com física
   diferente de verdade; 5 linhas de upgrade com 5 níveis; tudo salvo no aparelho.
8. **Tela:** retrato e paisagem, sem rolagem nem zoom acidental; toque com `touchstart`,
   `touchmove` e `touchend`; som com botão de mudo sempre visível.
9. **Robustez:** o personagem nunca fica abaixo do chão; toda corrida termina; 100 reinícios
   seguidos não acumulam memória; save corrompido não quebra o jogo.
10. **Desempenho:** alvo de 60 FPS, com resolução que se ajusta sozinha se o aparelho não
    acompanhar.

## Fora do escopo

Música de fundo, ranking online, anúncios, compras com dinheiro, versão de loja
(Android/iOS) e qualquer nome, arte ou personagem de outro jogo.
