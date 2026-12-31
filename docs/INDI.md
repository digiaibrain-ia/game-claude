# INDI, o indicador de diversão

Nota de 0 a 100 de cada corrida (`www/js/telemetry.js`). Vale para o robô (botão DEV) e para o jogador (log do botão Jogador).

## Como é calculada (desde a 0.17.0)
| Parte | Vale | O que dá nota máxima |
|---|---|---|
| Ritmo | 25 | nenhum trecho com mais de 4 s sem nada acontecer (30% do tempo parado zera) |
| Caos no solo | 25 | passar pelo vento, 3 batidas no caminhão, a Monga, o Globo da Morte e 10 derrubadas |
| Variedade | 20 | 30 tipos diferentes de evento na mesma corrida |
| Habilidade | 15 | 4 riscos dourados, usar risco curto **e** longo, 12 proezas (mosca no canhão, furar o vento, saltar obstáculo, mortal, Quase Deu Ruim) |
| Recompensa | 15 | 700 estrelas por minuto, pegar 65% do que passa ao alcance e 8 prêmios |

Quem não podia ver a Monga (só um veículo) não perde ponto por isso. Desde a 0.23.0 o vento e o assalto valem também na primeira corrida.

## Medida de referência (v0.17.0, robô, 60 pistas)
Nota **66**: ritmo 19,6/25, caos no solo 16/25, variedade 16,7/20, habilidade 3,4/15, recompensa 10,3/15.

A nota nova **não se compara** com a antiga (87,6): a conta é outra. As medições antigas do DEV foram descartadas.

## Limites
- O robô não faz risco curto, longo nem dourado, então a habilidade dele é sempre baixa. Para essa parte, vale o log de quem joga.
- O robô usa um veículo só, então não vê a Monga.
- A nota não sente vontade de jogar de novo. O log do jogador mostra isso à parte ("Quis jogar de novo").

## Para calibrar com você
Depois de algumas partidas, mande o log. Compare a nota de cada partida com o que você sentiu: se uma partida divertida teve nota baixa, mudamos os pesos.
