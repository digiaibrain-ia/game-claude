# Clown Chaos Rider: documento do projeto

Versão atual: **0.29.0** (31/12/2026). O histórico completo está no `CHANGELOG.md`.

## O jogo em uma frase
Um palhaço desce uma ladeira de circo, é lançado, quica em brinquedos malucos e tenta chegar ao espaço. Corridas de 1 a 3 minutos, para celular.

## Checklist da versão 0.29.0
- [x] Toque desvia da nave, com aviso para riscar
- [x] Log sem aviso falso do Gás no espaço
- [ ] Testar no celular: o desvio ajuda a fugir sem ficar fácil demais?

## Checklist da versão 0.28.0
- [x] Um só botão Copiar no menu Jogador
- [x] Janelas rolam com o dedo
- [x] Furacão persegue e joga nos planetas, nunca junto com a corrente
- [x] Correntes mais longas e show do palhaço
- [ ] Testar no celular de Vivi: o painel rola até o fim? A perseguição do furacão agrada?

## Checklist da versão 0.27.0
- [x] Aviso de buzina vazia e recarga visível no topo
- [x] Buzina volta mais cedo no espaço e durante a perseguição
- [x] Sopro fraco no risco sem buzina
- [x] Corrente 20% mais alta e mais grossa, com nome de fenômeno
- [ ] Testar no celular: dá para perceber que a buzina acabou? A corrente ficou boa?

## Checklist da versão 0.26.0
- [x] Corrente de vento no alto, horizontal, com subida na entrada
- [x] Quatro tipos de corrente
- [x] Coisas absurdas e bônus dentro
- [x] Nave não prende quem ficou sem buzina de repente
- [ ] Testar no celular: a corrente é gostosa de surfar? Tem coisa demais ou de menos?

## Checklist da versão 0.25.0
- [x] Clima começa perto e espera o palhaço voltar para a pista
- [x] Polícia sempre à vista; segue no drone e no espaço
- [x] Canhão no teto dispara mais vezes
- [x] Corrida interrompida: guardada, no log e com "Continuar corrida"
- [x] Log com o clima, a polícia e os riscos agrupados
- [ ] Testar no celular: clima, polícia e canhão aparecem? Sair e voltar mostra "Continuar corrida"?

## Checklist da versão 0.24.0
- [x] Canhão no teto com cara de canhão
- [x] Quatro climas rentes ao chão
- [x] Viatura, helicóptero e nave de palhaço; polícia mais rápida a cada fuga
- [x] Aviso de assalto sem repetição
- [ ] Testar no celular: os climas aparecem na medida? A polícia ficou justa?

## Checklist da versão 0.23.0
- [x] Assalto e vento desde a primeira partida; carrinho espera quem está no alto
- [x] Carrinhos de sorvete (laranja), churros e algodão-doce
- [x] Viatura no chão e helicóptero no espaço; se pegar, a corrida acaba
- [x] Furacão, ribanceiras com rede e risco cinza sem buzina
- [ ] Testar no celular se a polícia está justa e se o furacão e a ribanceira aparecem na medida

## Checklist da versão 0.22.0
- [x] Quase Deu Ruim, canhão e buzina ajustados pelo log; evoluções no log
- [ ] Confirmar no celular se o canhão e o bônus aparecem

## Checklist da versão 0.20.0
- [x] Gás no alto mergulha, buzina volta no espaço, alarmes falsos do log
- [ ] Testar no celular o mergulho com o pula-pula

## Pedido do pacote de game feel que ainda falta
- [x] Bônus "Quase Deu Ruim" ao soltar o Gás com as rodinhas no limite (0.21.0)
- [x] Evoluções temáticas na Oficina: motor a pipoca e Mentos, molas gigantes, canhão de palhaço no teto (0.21.0)
- [x] Tendas e sorvetes gigantes arrastados pelo vento (0.21.0)
- [ ] Testar no celular se as evoluções estão fortes ou fracas

## Checklist da versão 0.19.0
- [x] Log único no menu Jogador, sem segundo arquivo

## Checklist da versão 0.18.0
- [x] Coletor, gerenciador, teste e guia do log técnico
- [ ] Provar num celular de verdade: travada, sessão que não fechou e Gás

## Checklist da versão 0.17.0
- [x] INDI com cinco partes, no DEV e no log do jogador
- [ ] Calibrar os pesos com o log de quem joga

## Checklist da versão 0.16.0
- [x] Assalto à bilheteria, caminhão do Sr. Casquinha, pinos, barris e tendas
- [ ] Testar no celular se a perseguição está fácil ou difícil
- [x] Novo cálculo do INDI (0.17.0)

## Checklist da versão 0.15.0
- [x] Ladeiras longas nos primeiros 2 km
- [x] Vento com nomes de circo, que segura o palhaço perto do chão, e formas de furar
- [ ] Testar no celular se a força do vento está boa
- [x] Bilheteria e caminhão de sorvete dentro do trecho (0.16.0)

## Checklist da versão 0.14.0
- [x] Monga com a gorila que destrói a cabine e lança o Clown
- [x] Sugestões anexadas avaliadas em docs/AVALIACAO_SUGESTOES.md
- [ ] Decidir o que entra em seguida

## Checklist da versão 0.13.0
- [x] Seta dourada no lugar da verde
- [x] Comprimento do risco dá a força; vermelho: mais força, menos distância; dourado: menos força, cerca do dobro da distância
- [x] Globo da morte 25% maior e pega quem encostar
- [x] Garagem e Oficina com o mesmo rodapé e botão para pular de uma para a outra
- [x] Documentos para discussão: docs/INDI.md e docs/IDEIAS.md
- [ ] Decidir juntos o INDI e a ordem das ideias

## Checklist da versão 0.12.0
- [x] Risco como antes, com a seta vermelha que fica verde em 70°–110° e 250°–290°
- [x] Canhão até 90°

## Checklist da versão 0.11.1
- [x] Auditoria dos 5 fundamentos (detalhes e pendências em `docs/AUDITORIA.md`)
- [x] Compras: sem cobrança dobrada, sem compra perdida, sem entrega em dobro
- [x] Duas abas não apagam o progresso uma da outra
- [x] `run.js` dividido em três, com resultado idêntico

## Checklist da versão 0.11.0
- [x] Risco no ar com a seta que balança, como no canhão
- [x] Faixa dourada no risco, com 25% de bônus

## Checklist da versão 0.10.1
- [x] Gás acelera com rodinhas quentes; botão mostra quando não dá ("No ar", "Vazio")
- [x] Log registra o uso do gás

## Checklist da versão 0.10.0
- [x] Botão **Jogador**: menu para digitar o nome, cria `idJogadorNome`, gravação e log por pessoa
- [x] Botão **DEV**: só o robô, identificação sempre `DEV`
- [x] Auto-Aprendiz com 3 botões: Testar, Relatório, Mais
- [x] Pedra rolante: de frente vira bola; por cima impulsiona; acelerando, esmaga
- [x] Carrinho de pipoca desgovernado: dá carona, acelera e explode
- [x] Ventilador de circo: sopra para cima quem cai no vento
- [x] Cometa: carona para cima
- [x] Buraco de gravidade: puxa, gira e cospe
- [x] Estrela-surpresa: chuva de confete e estrelas
- [x] Nada novo na Galáxia
- [x] Replay do melhor momento, com câmera lenta
- [x] Corrigido: corrida que não terminava depois de socorro e Galáxia juntos

## Checklist da versão 0.9.0

### Faixa dourada (acertar na hora certa)
- [x] O cano do canhão balança de 20° a 80°
- [x] Um toque ou um risco dispara; sem toque, dispara sozinho com força normal
- [x] Faixa dourada de 40° a 65°, com cerca de 0,22 s por passagem
- [x] Acertar dá 25% a mais de força e devolve 1 buzina; acertos seguidos somam mais 6% cada
- [x] Mesma faixa dourada no medidor da ladeira (antes eram 0,09 s, agora 0,22 s)
- [x] A melhoria Reserva de Buzinas alarga a faixa até 0,30 s
- [x] Um canhão garantido logo na primeira corrida, com a dica na tela
- [x] Câmera lenta, confete e o aviso "NA MOSCA!"

### Compartilhar
- [x] Cartão da corrida em imagem, com um selo engraçado
- [x] Desafio na mesma pista, por código, sem login e sem dado pessoal
- [x] Botão de WhatsApp com a mensagem pronta
- [x] Bandeira do desafio na pista e aviso de vitória
- [x] Link que já abre o desafio (só funciona quando o jogo estiver numa página própria)

### Evolução
- [x] 15 peças novas: 5 melhorias, com visual próprio nos níveis 10, 20 e 30
- [x] Vitrine "Próximas peças" na Oficina
- [x] Menu mostra o próximo passo ("Falta 1 carta: Rodinhas")
- [x] Classe do conjunto na Garagem: Acrobático, Cósmico, Lendário

### Versão
- [x] Número visível no menu, na pausa, nos logs e no cartão
- [x] Um só lugar para mudar (`node tools/versao.js 0.10.0`), que acerta jogo, Android e iOS
- [x] `CHANGELOG.md` com o que mudou em cada versão

### Correções
- [x] A cabine de troca não aparecia nas corridas de verdade
- [x] O gás não corta mais, e o redemoinho pega sempre (0.8.1)

## O que ficou diferente da proposta do Gemini, e por quê
| Proposta | Decisão | Motivo |
|---|---|---|
| Janela de 85° a 115° e de 265° a 295° | Faixa de 40° a 65° | 90° a 115° joga para trás; 265° a 295° joga contra o chão |
| 4 peças por veículo | 5 peças que valem para todos | Seriam 24 evoluções separadas, lentas demais, e a cabine de troca viraria castigo |
| Replay dos últimos 5 segundos | Feito na 0.10.0, dentro do jogo | Mostra o melhor momento, não só o fim. Ainda não vira arquivo de vídeo |

## Fila
1. Juntar as branches `login` e `main` (a `login` está em uso para outro assunto; não mexer nela até avisarem)
2. Login e progresso na nuvem (depende da conta e das chaves de quem é dono do projeto)
3. Exportar o replay como vídeo
4. Página própria do jogo, para o link do desafio abrir direto na pista

## O que ainda não sabemos
- Retenção (D1 e D7): o jogo não envia dados, então ainda não há como medir.
- Se a faixa dourada está no ponto certo: falta testar com pessoas em celulares de verdade.

## Regras do projeto
- Sem sorteio pago (ECA Digital).
- Nome, arte e personagens próprios.
- Uma novidade por vez, testada, com versão nova e anotação no `CHANGELOG.md`.
