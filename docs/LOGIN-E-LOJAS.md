# Login, lojas e dados dos jogadores: plano inicial

Visão geral para decidir o caminho. Nada disto foi implementado ainda.
Regras e preços das lojas mudam: confirme nas páginas oficiais antes de publicar.

## Como está hoje

- Não há login. O progresso fica só no aparelho: apagou o app, perdeu as estrelas.
- Já existem os projetos Android e iOS (Capacitor) e a Loja VIP ligada ao RevenueCat (faltam as chaves).

## Login recomendado

1. **Jogar sem login.** A pessoa abre e joga. O login é um botão "Salvar meu progresso".
2. **Entrar com Google** e **Entrar com Apple**. Se o app no iPhone oferece Google, a Apple exige
   também uma opção equivalente que proteja o e-mail; "Entrar com Apple" atende.
3. **Sem senha própria** no começo: menos coisa para proteger e para dar problema.
4. **Excluir conta dentro do app.** Obrigatório para apps que criam conta.

No celular, o login precisa usar a tela nativa do Google/Apple, e não uma página dentro do jogo.

## Tecnologias possíveis

| Opção | Para quê | Observação |
|---|---|---|
| **Supabase** (sugestão) | Login e banco de dados | Há conector nesta conta, então dá para configurar daqui. O plano grátis pausa projetos parados |
| Firebase (Google) | Login e banco de dados | Muito usado em jogos; a configuração pede mais passos manuais |
| Game Center / Play Games | Ranking e conquistas | Um para cada sistema; não substitui o banco de dados |
| RevenueCat | Compras no app | Já está no projeto |

## Dados dos jogadores

- Guardar o mínimo: identificador da conta, progresso (estrelas, veículos, melhorias) e recordes.
- Cada jogador só pode ler e alterar os próprios dados (no Supabase: Row Level Security).
- LGPD: política de privacidade, consentimento e exclusão dos dados.
- **Público definido: adultos e adolescentes.** Como há adolescentes, vale o ECA Digital
  (Lei 15.211/2025). Ele veda caixa de recompensa em jogo de acesso provável por eles: não vender
  itens sorteados (o Baú de Cartas atual entrega quantidade fixa). Revisar a lei antes de publicar.

## Supabase ou Neon?

Os dois guardam os dados bem. A diferença está no login dentro do app de celular.
O Supabase aceita a tela nativa do Google e da Apple com o login dele. No login gerenciado do Neon
não encontramos suporte a essa tela: o Google abre o navegador, e o caminho nativo pede hospedar o
Better Auth por conta própria. **Sugestão: Supabase.** O Neon faz sentido se você já o usa em outro
projeto e aceita mais trabalho no login.

## Publicar nas lojas

**Google Play**
1. Criar conta de desenvolvedor (US$ 25, uma vez) e verificar a identidade.
2. Conta pessoal nova: teste fechado com pelo menos 12 pessoas por 14 dias seguidos antes de publicar.
3. Ficha da loja, política de privacidade, classificação etária, formulário de dados e envio do AAB.

**App Store**
1. Apple Developer Program (cerca de US$ 99 por ano).
2. Gerar o app exige macOS: um Mac ou uma máquina macOS na nuvem (ainda não configurada).
3. Testar pelo TestFlight, preencher a ficha e enviar para revisão.

Antes de publicar, veja também [DEPLOY.md](DEPLOY.md) (chaves, modo DEV e pacote sem anúncios).

## Quem faz o quê

**Claude consegue fazer:** programar o login e a tela de excluir conta; criar o banco e as regras de
acesso; testar no navegador; configurar o build automático; escrever a política de privacidade
(rascunho) e os textos da loja; preparar as imagens a partir de telas do jogo.

**Só você pode fazer:** criar e pagar as contas Google e Apple; verificar identidade; aceitar os
contratos; informar dados bancários e fiscais; criar senhas e chaves; reunir os testadores; testar em
celular de verdade; dar o aceite final para publicar.

**Com ajuda pela extensão do Chrome:** preencher telas nos consoles do Google, Apple e RevenueCat,
com você logado e conferindo.

Ou seja: do começo ao fim sem você **não** é possível, mas a programação fica quase toda comigo.

## Ordem sugerida

1. Decidir formas de login e o serviço (Supabase ou Neon).
2. Login e progresso na nuvem (branch `login`), testados no navegador.
3. Login nativo no Android, testado no seu celular.
4. Contas nas lojas e teste fechado (comece cedo: os 14 dias contam).
5. iOS.
