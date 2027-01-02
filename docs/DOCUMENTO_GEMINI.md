# Clown Chaos Rider: documento para análise (versão 0.34.0, 02/01/2027)

Este texto é para um especialista em jogos virais comparar com os 12 vídeos de referência. Ele descreve o jogo como está hoje, com o que funciona e o que não funciona.

## 1. Objetivo
Criar um jogo de celular que junte **diversão** (vontade de jogar de novo e mostrar para alguém) e **lucro** (compras e anúncios sem irritar). O criador não é programador: as mudanças são feitas em etapas curtas, testadas no celular, com log de cada partida.

## 2. O jogo em uma frase
Um palhaço desce um morro de circo, é lançado, quica em brinquedos malucos, surfa correntes de vento e tenta chegar ao espaço. Arte original, tema de circo e rua brasileira.

## 3. Técnica e estado
- HTML5 Canvas com JavaScript puro, um único arquivo, sem motor de jogo. Testes no celular por link.
- Celular em pé ou deitado. Pronto para empacotar (Capacitor) e para compras (RevenueCat), ainda **não publicado em loja**.
- Som gerado por código. Sem servidor, sem login, sem dado pessoal.

## 4. Como se joga (um dedo)
| Momento | Gesto | Efeito |
|---|---|---|
| Largada | toques no ritmo, segurar ou riscar | embalo inicial; acerto na faixa dourada dá bônus |
| No ar | riscar | gasta 1 buzina e empurra para onde o dedo apontou; o comprimento dá a força; entre 70° e 110° (ou 250° e 290°) o risco fica dourado e vai mais longe |
| No chão ou caindo | segurar o dedo ou botão Gás | acelera; esquenta as rodinhas e pode desmontar |
| No canhão | um toque | dispara na mira; faixa dourada de 40° a 65° |
| Dentro da corrente de vento | toque ou risco | manobra (pirueta, olé, mortais), sem gastar buzina |

## 5. Ciclo de uma corrida
1. Largada no alto do morro (pista inclinada em 20°, com ondas).
2. Voo e quiques: buzinas limitadas (5 no começo, até 10; recarregam ao pegar).
3. Brinquedos: aro de fogo, canhão, globo da morte, carona, cabine em que a mulher vira gorila, correntes de vento.
4. Espaço: planetas que rebatem como num pinball; Galáxia depois de um recorde de 10 km.
5. Último fôlego a 1 min e meio: o embalo vai sumindo; o risco ainda vale, e a corrida acaba quando as buzinas acabam (cerca de 2 a 3 min no robô).
6. Oficina: gastar estrelas em melhorias e jogar de novo.

## 6. Liberação por partidas
| Partida | Libera |
|---|---|
| 1 | morro, risco, buzinas, Gás, cama elástica, aro de fogo, estrelas |
| 5 | canhões, globo da morte, carona e espaço |
| 10 | correntes de vento |
| 20 | cabine da gorila e buraco de gravidade |
| Recorde de 10 km | Galáxia |

Há 12 segundos de respiro entre dois grandes momentos.

**Feitos e desligados** (podem voltar): furacão que persegue, polícia de palhaços, assalto à bilheteria com carrinho de sorvete, vento do começo, trapézio, roda-gigante, ribanceiras com rede, satélites, lixo espacial, meteoros, cometas, constelações e o socorro automático de emergência do drone.

**Já existem:** o drone chamado pelo botão (ativo), a bandeira do recorde na pista e o baú diário de 7 dias.

## 7. Fenômeno de vento
- Faixa horizontal no alto, com quatro tipos: refrigerante (El Niño), pipoca (Alísios), algodão-doce (La Niña) e serragem (Minuano).
- A tela se endireita. Quem entra **fica preso 5 segundos**.
- Toque é pirueta; risco é olé ou mortal. Manobras diferentes em sequência valem mais (até 5 vezes).
- Dentro vêm coisas absurdas (vaca de boia, piano, privada, galinha de capacete, cama, dentadura) e bônus (estrelas, ímã, diamante, carta).
- No fim ele é cuspido para a frente, mais longe quanto mais manobras fez.

## 8. Progressão
- **Estrelas** (moeda), **cartas** (por melhoria) e **diamantes** (a cada 10º nível).
- 5 melhorias com 30 níveis: rodinhas, buzinas, amortecedores, aerodinâmica, drone. Cada uma custa cerca de 1.700 a 2.000 estrelas e 18 diamantes até o máximo.
- Veículos: skate (grátis), patins (150), monociclo (250), BMX (400), pula-pula (600), snowboard (900).
- Evoluções de visual: motor a pipoca e Mentos, molas gigantes, canhão no teto.
- Brindes: baú diário (7 dias), balão-presente no voo, presente de recorde, ingresso dourado raro.
- Social: cartão de recorde em imagem e desafio "mesma pista" por código.

## 9. Dinheiro hoje
| Produto | Preço |
|---|---|
| 1.000 estrelas | R$ 4,90 |
| 10 cartas de cada melhoria | R$ 5,90 |
| 20 diamantes | R$ 7,90 |
| Super Drone + 500 estrelas | R$ 9,90 |
| Passe Livre (sem anúncios) | R$ 14,90 |

As compras estão em modo de simulação. **Não existe nenhum anúncio no jogo**, então o "Passe Livre" ainda não entrega nada. Não há anúncio premiado, moeda por assistir, passe de temporada nem ranking.

## 10. Medidas e comportamento real
Há um indicador de diversão (0 a 100) calculado por partida: ritmo 25, caos no solo 25, variedade 20, habilidade 15, recompensa 15.

Logs de celular (poucas partidas, poucos testadores):
| Versão | Duração | Distância | Diversão | Observação |
|---|---|---|---|---|
| 0.30.0, tudo liberado | 403 s e 248 s | 24 km e 13 km | 77 | o veículo desmontou 57 e 30 vezes |
| 0.31.0 | 77 s | 3,2 km | 53 | parou com 9 buzinas sem usar; 15 desmontes |
| 0.32.0 | 200 s | 10,9 km | 77 | 50 riscos, 5 desmontes, entrou no vento e foi até o fim |

Comentários de quem testou:
- Uma pessoa não percebeu que estava sem buzinas.
- Uma pessoa não gostou da primeira versão da corrente de vento.
- O criador achou o jogo "bagunçado, com muitas ideias boas" (antes da limpeza da 0.30.0).
- O criador não gostou das ribanceiras como buraco na pista.

## 11. Problemas conhecidos
- Muitas ideias para pouco foco: ainda falta uma identidade clara do "momento que dá vontade de mostrar".
- O veículo desmontava demais; caiu na 0.32.0 e falta confirmar com mais partidas.
- A tela em pé nova (buzinas e Gás embaixo) ainda não foi testada.
- Sem tutorial completo das regras.
- Poucos testadores novos; não há dado de retorno no dia seguinte.
- Com muitas melhorias, a corrida dependia só do limite de tempo.

## 12. Próximo passo planejado
1. Testar a tela em pé e as corridas mais curtas.
2. Ajustar com os logs de partidas 1 a 5 com pessoas novas.
3. Decidir o que volta das funções desligadas.

## 13. Perguntas para o especialista
Responda comparando com os 12 vídeos. Para cada resposta, cite o vídeo e o trecho.

1. Qual é o **momento viral** que este jogo deveria ter, e o que falta para ele?
2. O que os primeiros **10 segundos** da primeira partida precisam mostrar?
3. O que **cortar**? Liste pelo menos três coisas da seção 6 ou 7 que não ajudam.
4. A corrente de vento com manobras prende bem a atenção? 5 segundos é muito ou pouco?
5. Qual deve ser a **duração ideal** de uma corrida?
6. A progressão (estrelas, cartas, diamantes, 30 níveis) é simples o bastante? O que simplificar?
7. Onde colocar **anúncio premiado** sem irritar, e o que ele deve dar?
8. Quais produtos pagos fazem sentido, a que preço no Brasil?
9. O que faria a pessoa **voltar amanhã**?
10. Como transformar a partida em um vídeo curto fácil de compartilhar?

Entregue no fim uma lista de no máximo **5 mudanças**, em ordem, cada uma com: o que fazer, por que (vídeo de referência), como medir no log se deu certo.

Regra: usar as referências como ideia de sensação e ritmo, sem copiar nomes, personagens, arte ou fases de jogos existentes.
