# Log técnico

Serve para achar travamentos e falhas olhando o que o jogo fez **antes** do problema. Só observa: não comanda nada, não envia nada pela internet e não grava nome de jogador. Fica no aparelho.

É diferente do log do botão **Jogador**, que conta as partidas e o INDI.

## Como pegar o log do celular
1. Depois do problema, abra o **DEV**, toque em **Mais** e em **Copiar log**.
2. Cole na conversa, ou abra o gerenciador no computador e use **Colar log**.

O texto copiado leva as falhas, os 12 eventos antes de cada uma e os mais recentes. Se o jogo travou de vez, abra de novo e copie: o registro fica guardado e aparece "A sessão anterior NÃO fechou".

## Como abrir o gerenciador ao vivo (só no computador)
Sirva a pasta `www` (por exemplo `npx http-server www`) e abra `index.html` numa aba e `logs_v1.0.html` em outra, no mesmo navegador. Sem abrir o jogo junto, ele também lê um JSON exportado ou colado.

## Como achar um congelamento
1. Aba **Travadas e falhas**.
2. Abra a linha da falha e leia os 12 eventos de antes (o mais novo primeiro).
3. **Exportar ▾** em JSON ou Markdown e mande.

## O que cada tipo quer dizer
| Card | Tipos | O que é |
|---|---|---|
| sessao | abertura, aba, nao-fechou | abrir o jogo, segundo plano e sessão que travou ou caiu |
| menu | tela | troca de tela |
| corrida | inicio, evento, fim, parada | começo, o que aconteceu, fim e corrida que não anda por 3 s |
| controle | toque, gesto, cancelado, gas | botões, riscos, toque cancelado pelo aparelho e Gás apertado |
| sistema | erro, travada, tarefa-longa, rede, salvar, pulso | erros, travadas, rede, falha ao salvar e resumo a cada 30 s |
| loja | compra | pedido e resultado da compra |
| testador | anotacao, marca | o que você escreveu no gerenciador |

**Limites de tempo:** toque acima de 150 ms é aviso e acima de 500 ms é falha. Travada acima de 300 ms é aviso e acima de 1,5 s é falha.

## O que foi provado e o que não foi
- **Provado** no navegador de teste (`tests/log.test.js`): o coletor registra, o gerenciador recebe pelo canal, o menu Exportar abre, o JSON é baixado e o texto copiado abre.
- **Falta provar no aparelho:** medição de travadas, sessão que não fechou e "Copiar log" no celular. A impressão em PDF não foi testada.
- A corrida do robô só entra com começo e fim.
