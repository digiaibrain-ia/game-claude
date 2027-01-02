# Histórico de versões: Clown Chaos Rider

A versão aparece no menu do jogo, na pausa, nos logs e no nome do arquivo HTML.
Regra: `0.x.0` a cada marco com novidade, `0.x.y` para correção. A `1.0.0` é a do lançamento nas lojas.
As versões até a 0.8.0 foram numeradas depois, a partir do histórico do Git.

## 0.34.0 (02/01/2027)
- **Canhão só no tiro:** o Canhão de Palhaço no Teto não fica mais pendurado nas costas; salta para fora quando dispara e some. O empurrão é o mesmo.
- **Risco no último fôlego:** cada risco volta a valer por 2 s, sem o jogo frear o palhaço. Daí em diante as buzinas só diminuem, e a corrida termina quando acabam (até 3 min e 40 s o risco ainda ajuda).

## 0.33.0 (02/01/2027)
- **Tela em pé:** buzinas, calor das rodinhas (barra nova) e Gás ficam embaixo, ao alcance do polegar. O palhaço aparece um pouco mais alto. Deitado, as buzinas continuam no topo.
- **Buzina vazia:** som de buzina murcha, aviso "BUZINA ACABOU!" e o rastro some.
- **Drone:** a corrida não acaba mais com ele a caminho. Depois do último fôlego o botão some.
- **Vento:** 5 s preso (eram 7) e menos coisas voando lá dentro.
- **Corridas mais curtas:** o último fôlego começa em 1 min e meio, para durarem cerca de 2 a 3 minutos.

## 0.32.0 (02/01/2027)
- **Preso na corrente:** quem entra no fenômeno de vento fica 7 segundos lá dentro. Toque e risco viram manobras, sem gastar buzina; no fim ele é expulso para a frente, mais longe quanto mais manobras fez.
- **Fenômeno deitado:** a tela se endireita enquanto a corrente aparece.
- **Menos desmontes:** no máximo um a cada 10 s, e nunca para quem está no Gás.
- **Último fôlego vale também no espaço:** os planetas e brinquedos deixam de jogar o palhaço para cima, e a corrida acaba.
- **Documento para o especialista:** `docs/DOCUMENTO_GEMINI.md`.

## 0.31.0 (02/01/2027)
- **Morro abaixo:** depois da largada a pista inteira desce, inclinada em 20°, com as ondas de antes por cima. Casas e postes continuam em pé; no alto e no espaço a tela volta a ficar reta.
- **A descida embala** o palhaço. O risco continua saindo para onde o dedo aponta.
- **Último fôlego:** a partir de 2 min e meio o embalo vai sumindo, para a corrida acabar por volta de 3 minutos.

## 0.30.0 (02/01/2027)
Limpeza e ritmo, etapa 1 de 3.
- **Jogo por evolução:** partida 1: ladeira, risco, buzinas, Gás, cama elástica e aro de fogo; partida 5: canhões, globo da morte, carona e espaço; partida 10: correntes de vento; partida 20: cabine da Monga e buraco de gravidade; Galáxia com recorde de 10.000 m. O fim da corrida avisa a próxima novidade.
- **Respiro:** cerca de 12 s entre dois grandes momentos. No robô, caiu de 6,4 para cerca de 2 por minuto.
- **Desligados, sem apagar:** furacão, polícia, assalto, vento do começo, trapézio, roda-gigante, ribanceiras, satélites, lixo, meteoros, cometas, estrela-surpresa, constelações do espaço comum e socorro do drone.
- **Painel DEV:** botões "Fase completa" (libera tudo da evolução) e "Partida 1" (joga como quem acabou de chegar). Sem nenhum deles vale a evolução.
- **Trechos da pista:** um só tipo de coisa para atropelar em cada trecho.
- **Desafio e corrida continuada** guardam a etapa do jogo, para a pista ser a mesma. O log mostra a etapa.

## 0.29.0 (02/01/2027)
- **Fugir da nave tocando:** com a nave perto, cada toque dá um pequeno desvio para o lado do dedo (até 14 por perseguição) e aparece "RISQUE PARA FUGIR!".
- **Log:** segurar o dedo no espaço não conta mais como aviso do Gás.

## 0.28.0 (02/01/2027)
- **Furacão Catarina:** agora persegue o palhaço por trás, sempre alcança e o joga nos planetas. Vem poucas vezes por corrida, nunca junto com a corrente, a polícia ou o assalto.
- **Correntes de vento:** 60% mais longas, com mais estrelas e coisas, e o palhaço dá show lá dentro (pirueta, olé e mortal duplo).
- **Menu Jogador:** um só botão "Copiar" e rolagem com o dedo em todas as janelas.

## 0.27.0 (02/01/2027)
- **Sem buzina agora se vê:** aviso grande "SEM BUZINA!", buzinas do topo piscando em vermelho e a próxima enchendo até voltar.
- **Recarga:** no espaço volta em 1,5 s; com a polícia atrás, uma volta a cada 3 s perto do chão.
- **Risco sem buzina:** solta um sopro fraco, só no ar.
- **Corrente de vento:** 20% mais alta e 20% mais grossa, com o nome do fenômeno: El Niño, La Niña, Alísios e Minuano. O furacão se chama Catarina.

## 0.26.0 (01/01/2027)
- **Correntes de vento:** o clima saiu da pista e virou uma faixa horizontal no céu, como uma corrente marítima. Uma subida de vento na entrada leva o palhaço até lá; riscar solta.
- **Quatro tipos:** refrigerante (rápida), algodão-doce (mais estrelas), pipoca (pulinhos que pagam) e serragem (sopra contra).
- **Coisas absurdas dentro:** vaca de boia, piano, privada voadora, galinha de capacete, cama com dorminhoco e dentadura.
- **Bônus:** estrelas, buzina, ímã de circo, diamante e carta raros, e "SURFOU O VENTO!" por atravessar inteira.
- **Nave:** sem buzina no espaço, ela alivia e a buzina volta em 1,2 s.

## 0.25.0 (01/01/2027)
- **Clima que chega:** começa mais cedo e mais perto, espera quem está num brinquedo, no drone, no alto ou no espaço, e volta logo para quem passou sem encostar.
- **Polícia à vista:** anda perto do palhaço, a câmera abre espaço atrás dele e a sirene pisca nas bordas. A perseguição continua no drone (helicóptero) e no espaço (nave).
- **Canhão no teto:** dispara depois de 2,2 s de Gás (eram 4), e a oficina explica como usar.
- **Corrida interrompida:** se a página recarregar no meio da corrida, nada se perde: as estrelas vão para o cofre, a partida entra no log e o menu oferece "Continuar corrida".
- **Log:** mostra qual clima e qual polícia apareceram, se encostaram no palhaço, e junta os riscos seguidos.

## 0.24.0 (01/01/2027)
- **Canhão no teto redesenhado:** parecia um balde; agora tem cano listrado, boca larga, roda e pavio aceso.
- **Clima rente ao chão:** enxurrada de refrigerante, tempestade de serragem, granizo de pipoca e neblina de algodão-doce cruzam a pista, um por vez.
- **Polícia de palhaço:** viatura com peruca e nariz, helicóptero de cata-vento para quem voa alto e nave com raio no espaço (no lugar do helicóptero).
- **Polícia esperta:** a cada vez que a pessoa despista na mesma corrida, a próxima vem 14% mais rápida.
- **Furacão:** o palhaço não atravessa mais a rampa enquanto gira perto do chão.
- **Assalto:** o aviso e a viatura não se repetem quando o palhaço sobe e volta ao mesmo carrinho.

## 0.23.0 (31/12/2026)
- **Desde a primeira partida:** assalto e vento aparecem também para quem está estreando.
- **Carrinho não some mais:** quem estava alto demais ou no espaço perdia o assalto; agora ele espera a volta, e depois de resolvido outro carrinho aparece adiante.
- **Três carrinhos:** sorvete (laranja), churros (verde-água) e algodão-doce (rosa).
- **Polícia:** a viatura vem atrás quando o assalto começa, e um helicóptero persegue no espaço. Se pegar, a corrida acaba ("PRESO!"); despistar paga 40 estrelas.
- **Furacão:** funil do chão ao céu, que pega, gira e arremessa.
- **Ribanceiras:** pular paga 15 estrelas; quem cai volta pela rede de circo.
- **Sem buzina:** o risco sai cinza, com o aviso na tela.

## 0.22.0 (31/12/2026)
- **Quase Deu Ruim** liga com as rodinhas em 50% (antes 70%).
- **Canhão no Teto** dispara depois de 4 s acelerando no mesmo aperto.
- **Buzina no espaço** volta a cada 2,5 s.
- O log do Jogador mostra as evoluções ligadas em cada partida.

## 0.21.0 (31/12/2026)
- **Quase Deu Ruim:** com as rodinhas quase fervendo, o botão fica vermelho ("Solte!"); soltar na hora paga 40 estrelas e dá um empurrão (uma vez a cada 10 s).
- **Evoluções temáticas:** Motor a Pipoca (Rodinhas 3), Refrigerante com Mentos (Rodinhas 10), Molas Gigantes (Amortecedores 3, quicam mais) e Canhão de Palhaço no Teto (Aerodinâmica 3, dispara quando o fôlego do Gás acaba). A Oficina mostra cada uma.
- **Vento:** tendas e sorvetes gigantes também voam.

## 0.20.0 (31/12/2026)
- **Gás no alto:** segurar faz o palhaço mergulhar até a pista, e lá ele acelera. O botão mostra "Desce".
- **Buzina no espaço:** sem nenhuma, volta 1 a cada 4 s (menos com as rodinhas fervendo).
- **Log:** rolar a tela e a demora na abertura deixaram de virar aviso; o Gás anota também quanto desceu.

## 0.19.0 (31/12/2026)
- **Um log só, no menu Jogador:** "Copiar log completo" leva as partidas, o INDI, os problemas e o que aconteceu antes de cada um.
- **Ver o que aconteceu**, no mesmo menu: lista de problemas ou de tudo, e um campo para anotar.
- Saíram o gerenciador em arquivo separado e o "Copiar log" do DEV. Desligar a gravação e apagar o log agora valem para tudo.

## 0.18.0 (31/12/2026)
- **Log técnico:** o jogo anota toques, telas, corridas, Gás, erros e travadas, para achar o que aconteceu antes de um problema. Fica só no aparelho.
- **Copiar log** no painel DEV (em "Mais") e **gerenciador de logs** em `www/logs_v1.0.html`. Guia em docs/LOG.md.
- O log do botão Jogador continua como estava.

## 0.17.0 (31/12/2026)
- **Novo INDI:** ritmo 25, caos no solo 25, variedade 20, habilidade 15 e recompensa 15. Regras em docs/INDI.md.
- O log do jogador mostra a nota de cada partida e a média.
- A nota nova não se compara com a antiga; as medições antigas do DEV são descartadas.

## 0.16.0 (31/12/2026)
- **Assalto à bilheteria:** entre 360 e 560 m, o Sr. Casquinha assalta o circo e foge num caminhão de sorvete blindado. Três batidas recuperam o dinheiro (estrelas e um diamante). Passar rente à bilheteria abre o cofre.
- **Coisas largadas na fuga:** pinos gigantes (caem em cadeia), barris que explodem e tendas que jogam para cima.
- Uma seta mostra onde o caminhão está quando ele sai da tela. A primeira corrida não tem assalto.

## 0.15.0 (31/12/2026)
- **Vento do começo:** nos primeiros 2 km há uma faixa de vento entre 140 e 280 m de altura que empurra o palhaço de volta ao chão e para a frente. Cada corrida sorteia um nome de circo (Tornado de Pipoca, Ciclone Algodão-Doce, Frente Fria de Picolé, Ventania do Picadeiro, Monção de Bolhas, Tempestade de Confete), com coisas voando dentro.
- **Para furar:** canhão, Globo da Morte, Monga, risco dourado e longo para cima, ou vir muito rápido.
- **Ladeiras longas** no mesmo trecho.
- O drone automático só aparece depois dos 2 km (o chamado e o de socorro continuam valendo). A primeira corrida não tem vento.

## 0.14.0 (31/12/2026)
- **Cabine da Monga:** a casa de troca ganhou o nome na fachada. Depois da troca, a gorila sai de trás, urra, salta, destrói a cabine e arremessa o palhaço numa direção sorteada, sempre para a frente.

## 0.13.0 (31/12/2026)
- O comprimento do risco dá a força: a diferença entre o curto e o longo ficou maior.
- **Risco vermelho:** mais força, menos distância. **Risco dourado** (era verde): menos força, o piloto plana e vai cerca do dobro da distância.
- **Globo da morte:** 25% maior e pega quem encostar, em qualquer velocidade.
- **Garagem e Oficina** com o mesmo rodapé: um botão para pular de uma para a outra e o botão principal.

## 0.12.0 (31/12/2026)
- **Risco voltou a ser como antes:** vai para onde o dedo riscar, com a seta saindo do dedo. A seta que balançava saiu.
- A seta é vermelha e fica **verde** nas janelas de ângulo (70° a 110° e 250° a 290°, com 90° para cima). Ali o impulso vale 25% a mais.
- **Canhão** agora sobe até 90° (na vertical).

## 0.11.1 (31/12/2026)
- **Loja mais segura:** se a rede cair depois da cobrança, tocar de novo entrega sem cobrar outra vez; pagamento em análise não se perde e chega assim que o jogo volta para a frente; nada é entregue em dobro.
- Duas abas abertas não apagam mais o progresso uma da outra.
- Save que não dá para ler ganha uma cópia, em vez de ser apagado.
- Por dentro: regras do drone e dos itens em arquivos próprios, sem mudar o jogo. Auditoria em `docs/AUDITORIA.md`.

## 0.11.0 (30/12/2026)
- **Risco com a regra do canhão:** no ar, encostou o dedo, uma seta sai do palhaço e balança entre 20° e 80°. Soltou, o impulso vai no ângulo da seta.
- Soltar na **faixa dourada** dá 25% mais impulso.
- Arrastar antes de soltar continua dando mais força. A direção do arrasto não importa mais.

## 0.10.1 (30/12/2026)
- **Gás corrigido:** com as rodinhas quentes ele quase não acelerava (depois de uns 2 minutos e meio de corrida). Agora rende cheio enquanto há fôlego.
- O botão só acende quando está acelerando de verdade; no ar ou sem fôlego fica cinza e diz o motivo.
- O log do jogador registra quanto tempo o Gás foi segurado e quanto acelerou.

## 0.10.0 (30/12/2026)
- **Botão Jogador** no menu: digite o nome e o jogo cria a identificação `idJogadorNome`. Ali ficam a gravação e o log, separados por pessoa.
- **Botão DEV** só com o robô (identificação sempre `DEV`). O Auto-Aprendiz agora tem três botões: Testar, Relatório e Mais. Testar funciona com um toque, sem precisar jogar antes.
- **Caos no solo:** pedra rolante, carrinho de pipoca desgovernado (dá carona e explode) e ventilador de circo.
- **Caos nos planetas:** cometa, buraco de gravidade e estrela-surpresa com chuva de confete. Nada novo na Galáxia.
- **Ver replay** no fim da corrida: o melhor momento, em câmera lenta.
- Corrigido: a corrida podia nunca terminar se o palhaço entrasse na Galáxia enquanto o drone de socorro vinha buscá-lo.
- A pista tem peças novas, então um código de desafio só dá a mesma pista para quem está na mesma versão.

## 0.9.1 (30/12/2026)
- O botão "Baixar imagem" do cartão só aparece onde funciona; no link do Claude o jogo pede para segurar a imagem ou tirar um print.

## 0.9.0 (30/12/2026)
- **Canhão que balança:** o cano oscila de 20° a 80° e um toque dispara. Na faixa dourada o tiro sai mais forte e devolve 1 buzina; acertos seguidos somam força.
- **Ladeira com faixa dourada**, com cerca de 0,22 s para acertar (antes, 0,09 s).
- **Cartão da corrida** para compartilhar e **desafio "mesma pista"** por código ou link, sem login.
- **Peças que mudam de visual** nos níveis 10, 20 e 30 de cada melhoria, com prévia da próxima.
- **Número de versão** visível no jogo.
- Correção: a cabine de troca de veículo não aparecia nas corridas de verdade.

## 0.8.1 (30/12/2026)
- O gás não é mais cortado quando o fôlego acaba; o redemoinho pega com qualquer desgaste; sai a barra de fôlego repetida.

## 0.8.0 (29/12/2026)
- Cabine de troca de veículo, botão Gás com anel, lançamento ao soltar o dedo, pula-pula de mola, planetas com direção sorteada.

## 0.7.0 (29/12/2026)
- Ladeira em ondas, caos na pista, redemoinho, palhaço-bola e Ingresso Dourado. Log do jogador automático.

## 0.6.0 (29/12/2026)
- Socorro do drone, Galáxia pelo canhão dourado, monociclo, tráfego espacial, painel DEV flutuante.

## 0.5.0 (29/12/2026)
- Circo no ar (canhão, trapézio, aro de fogo, tenda), constelações e modo DEV com Auto-Aprendiz.

## 0.4.0 (29/12/2026)
- Baú diário, balão-presente, missões e presente de recorde.

## 0.3.0 (29/12/2026)
- Aplicativo Android e iOS, Loja VIP e geração do APK na nuvem.

## 0.2.0 (29/12/2026)
- Telas, som, controles, câmera, equilíbrio e arquivo único.

## 0.1.0 (28/12/2026)
- Base do jogo: física, mundo, regras, personagens e cenário.
