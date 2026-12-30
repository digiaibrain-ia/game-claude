# Tecnologias

"Sugerido" ainda não foi decidido nem configurado.

## Linguagens

| Onde | Linguagem |
|---|---|
| Jogo | JavaScript, HTML e CSS |
| App Android e iPhone | Capacitor (embrulha o jogo; quase não há código próprio em Java ou Swift) |
| Banco de dados | SQL |
| Confirmação de pagamento no servidor | TypeScript |

## Banco de dados e login

- **Sugerido: Supabase** (banco PostgreSQL, login Google e Apple, funções no servidor).
- Alternativa: Neon (login no celular dá mais trabalho).
- Guardado por jogador: identificador da conta, estrelas, veículos, melhorias, recordes e compras.
- Chaves secretas ficam só no servidor ou nos "Secrets", nunca no jogo, no repositório ou no chat.

## Pagamentos

| Meio | Uso | Situação |
|---|---|---|
| Compra da própria loja (Google e Apple), via RevenueCat | Itens dentro do app | Já no código; faltam as chaves |
| **Asaas** (Pix e cartão) | Pagamento alternativo ou loja na web | Aguardando autorização do Asaas |

Vender item digital dentro do app com outro meio de pagamento segue regras de cada loja:

- **iPhone no Brasil:** a Apple passou a permitir em junho de 2026 (acordo com o Cade), com comissão,
  adesão própria e barreira parental para menores de 18.
- **Android no Brasil:** pelas fontes consultadas, jogos ainda não podem. Confirmar na Play Console.
- O Asaas nunca é chamado direto pelo jogo: passa por uma função no servidor, que confirma o
  pagamento antes de entregar o item.

## Sites em que será preciso entrar

| Site | Para quê | Quando |
|---|---|---|
| github.com | Código e geração do app | Já em uso |
| supabase.com | Banco e login | Agora |
| console.cloud.google.com | Credenciais do "Entrar com Google" | No login |
| play.google.com/console | Publicar no Android | Cedo, por causa do teste de 14 dias |
| developer.apple.com e appstoreconnect.apple.com | "Entrar com Apple" e publicar no iPhone | Antes do iOS |
| app.revenuecat.com | Compras das lojas | Nos pagamentos |
| asaas.com (testes: sandbox.asaas.com) | Pix e cartão | Após a autorização |

Senhas, verificação de identidade, contratos e dados bancários são sempre preenchidos por você.
