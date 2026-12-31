# Log do jogo

Um log só, no menu **Jogador**. Junta as partidas (com o INDI) e o que o jogo fez por baixo, para achar travadas e falhas olhando o que veio **antes**. Só observa, não envia nada pela internet e fica no aparelho.

## Como usar no celular
1. No menu, toque em **Jogador**.
2. **Ver o que aconteceu** mostra os problemas. Toque num deles para ver os 12 acontecimentos de antes. **Tudo** mostra a linha do tempo.
3. Se quiser, escreva o que sentiu em **Anotar um problema**.
4. **Copiar log completo** e cole na conversa.

Se o jogo travar de vez, abra de novo: o registro fica guardado e aparece "A sessão anterior NÃO fechou".

"Copiar resumo" continua curto, para o WhatsApp. "Gravação" liga e desliga tudo. "Apagar log" apaga as partidas da pessoa e todo o registro de baixo.

## O que cada tipo quer dizer
| Card | Tipos | O que é |
|---|---|---|
| sessao | abertura, aba, nao-fechou | abrir o jogo, segundo plano e sessão que travou ou caiu |
| menu | tela | troca de tela |
| corrida | inicio, evento, fim, parada | começo, o que aconteceu, fim e corrida que não anda por 3 s |
| controle | toque, gesto, cancelado, gas | botões, riscos, toque cancelado pelo aparelho e Gás apertado |
| sistema | erro, travada, tarefa-longa, rede, salvar, pulso | erros, travadas, rede, falha ao salvar e resumo a cada 30 s |
| loja | compra | pedido e resultado da compra |
| testador | anotacao | o que você anotou |

**Limites de tempo:** toque acima de 150 ms é aviso e acima de 500 ms é falha. Travada acima de 300 ms é aviso e acima de 1,5 s é falha.

## O que foi provado e o que não foi
- **Provado** no navegador de teste (`tests/log.test.js`): registra, mostra, anota, copia, desliga e apaga.
- **Falta provar no aparelho:** medição de travadas e sessão que não fechou.
- A corrida do robô só entra com começo e fim.
