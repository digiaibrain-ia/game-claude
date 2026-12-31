# Auditoria dos 5 fundamentos, adaptada ao Clown Chaos Rider

Base: os 5 prompts de auditoria publicados pelo Mano Deyvin. Eles foram escritos para aplicativo web com banco de dados. Aqui não há servidor nem banco, então a tradução foi esta:

| No prompt original | Neste jogo |
|---|---|
| Banco de dados | O save no aparelho (`storage.js`) |
| Duas requisições ao mesmo tempo | Duas abas abertas, ou uma compra terminando enquanto o jogo acorda ou alguém toca em Restaurar |
| Webhook e endpoint de pagamento | A resposta da loja do celular, pelo RevenueCat (`store.js`) |
| Banco de produção | A internet e uma chave de loja de verdade |
| Regras de acesso por usuário (RLS) | Não existe ainda; passa a valer com o login na nuvem |

Rodada de 31/12/2026, versão 0.11.1.

## Prompts adaptados (para repetir a auditoria)

### 1. Testes dos fluxos críticos
> Liste os fluxos em que a pessoa pode perder progresso ou dinheiro: corrida, save, gasto de estrelas, compra, restauração. Para cada um, escreva em `tests/fluxos.test.js` um teste que usa a tela, as regras e o save de verdade, com o caminho feliz e os erros. Só a loja do celular é simulada, e ela precisa falhar como a real. Os testes não acessam a internet e param se houver chave de loja no projeto. Comando: `npm test`.

### 2. Nunca confie no aparelho
> Tudo o que está no aparelho pode ser lido e alterado. Confira se save, link de desafio e nome digitado passam por filtro antes de usar; se nenhuma chave secreta está no projeto nem no histórico; se a versão da loja sai sem o painel DEV; e liste o que precisará ser conferido no servidor quando houver login. Mostre os achados antes de mexer em chaves.

### 3. Condição de corrida
> Liste todo lugar que lê o save, decide e grava. Diga o que acontece com duas abas, dois toques seguidos ou uma resposta da loja no meio de outra ação. Corrija do jeito mais simples, sem biblioteca nova, e escreva um teste que provoca as duas ações juntas.

### 4. Repetição sem efeito dobrado
> Cada pagamento precisa ser entregue exatamente uma vez, mesmo se a rede cair, o app fechar, a aprovação demorar ou a loja responder duas vezes. Guarde o número de cada transação entregue e a lista das que estão à espera. Não mude preços nem pacotes.

### 5. Separação de responsabilidades
> Divida o arquivo grande em partes sem mudar comportamento, um passo por vez, mantendo os nomes. Antes e depois, rode as mesmas corridas simuladas e compare: o resultado tem de ser idêntico. Defeito encontrado no caminho vai para uma lista, não para a refatoração.

## O que foi achado e corrigido
Cada item tem um teste que falhava antes da correção.

- [x] **Cobrança dobrada:** a loja cobrava, a rede caía e tocar de novo cobrava outra vez. Agora entrega o que já foi pago.
- [x] **Compra paga e nunca entregue:** um pagamento em análise era esquecido se a pessoa comprasse outra coisa. Agora há uma lista de espera.
- [x] **Aprovação só chegava ao reabrir o jogo:** agora ele confere ao voltar para a frente e avisa.
- [x] **Dois pagamentos em análise do mesmo pacote:** só um era entregue.
- [x] **Entrega em dobro:** tocar em Restaurar enquanto a compra terminava dava as estrelas duas vezes.
- [x] **Duas abas:** a última a gravar apagava o que a outra ganhou.
- [x] **Save ilegível:** era apagado no save seguinte. Agora fica uma cópia.
- [x] **`run.js` grande demais:** o drone foi para `run-drone.js` e os itens da pista para `run-itens.js`. 240 corridas simuladas deram resultado idêntico antes e depois.

## O que foi conferido e está certo
- Nenhuma chave secreta nos padrões procurados (RevenueCat, Stripe, Google, chave privada), nem no histórico do Git. A chave do RevenueCat no aplicativo é pública por natureza. Nada a trocar.
- Nome, save alterado e link de desafio com código dentro não executam nada.
- Dentro do aplicativo a loja nunca simula compra.
- Baú diário, missões e estrelas da corrida não pagam duas vezes.

## O que fica pendente
- [ ] **Painel DEV na versão da loja:** na `main`, o arquivo para a Play Store ainda sai com o DEV ligado. A `login` já resolve isso (`tools/set-public.js`); entra na junção. Não publicar na loja antes.
- [ ] **Save editável:** quem mexe no próprio aparelho consegue se dar estrelas. Sem ranking nem servidor, só afeta a própria pessoa. Com login ou ranking, o servidor não pode aceitar do aparelho estrelas, diamantes, Drone Turbo nem Passe Livre.
- [ ] **Compra de verdade:** o caminho foi testado com loja simulada. Falta testar num aparelho com compra de teste da Play Store.
- [ ] **Chamado do drone em duas abas:** comprar um chamado numa aba durante a corrida da outra ainda pode perder esse chamado.
- [ ] **`ui.js` e `main.js`:** também são grandes. Dividir depois da junção, porque a `login` mexe no `ui.js`.
