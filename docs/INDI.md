# INDI, o indicador de diversão

Documento para discussão. **Nada aqui muda o jogo sem o seu OK.**

## O que o INDI é hoje
Uma nota de 0 a 100 calculada em cada corrida (`www/js/telemetry.js`). Serve para o Auto-Aprendiz comparar um ajuste com outro.

| Parte | Vale | Como é medida |
|---|---|---|
| Ritmo | 32 | tempo sem "nada acontecer" por mais de 2,5 s |
| Variedade | 20 | quantos tipos de evento apareceram (9 já dão nota máxima) |
| Distância | 16 | quanto mais longe, mais, com ganho cada vez menor |
| Altura | 14 | o mesmo, para a altitude |
| Coleta | 18 | o ideal é pegar 65% do que passa ao alcance |

## Medida de referência (v0.13.0, robô, 60 pistas)
Nota **87,6**: ritmo 26,5/32, variedade 20/20, distância 15,2/16, altura 11,4/14, coleta 14,5/18.
Corrida média: 8,6 km, 144 s, 17% do tempo sem nada acontecendo.

## Onde a nota engana
- É um **robô** jogando. Ele não sente susto, raiva nem vontade de jogar de novo.
- Variedade já está no máximo: colocar brinquedo novo não sobe a nota.
- Não mede o que o jogador **decide** (mirar, arriscar, escolher o risco vermelho ou o dourado).
- Não mede "quase consegui", que é o que faz repetir a corrida.
- Globo da morte, gás, trapézio e roda-gigante entram como um evento qualquer.

## Proposta: o INDI em três perguntas
1. **Aconteceu coisa?** (ritmo e variedade, o que já existe)
2. **Eu mandei?** Ações do jogador que deram certo: risco dourado, canhão na mosca, gás bem usado, salto sobre armadilha.
3. **Quero de novo?** Só de jogador de verdade: partidas seguidas, tempo até tocar em "Jogar de novo", recorde por pouco.

Sugestão de pesos para começar: 35 / 35 / 30.

## Para você decidir
1. O que mais te diverte hoje? E o que mais te irrita?
2. Uma corrida boa dura quanto tempo? (hoje, em média, 2 min 24 s)
3. Prefere que a nota premie **habilidade** ou **bagunça**?
4. Podemos pedir nota de 1 a 5 ao jogador no fim de algumas corridas? (entra no log que ele manda)
