# SPEC — Clown Chaos Rider

**Objetivo:** jogo arcade 2D de celular. Um palhaço desce uma ladeira, decola numa
mega-rampa, voa com impulsos de buzina, pega carona num drone gigante até o espaço e
volta quicando em planetas como numa mesa de pinball. Entre uma corrida e outra, o
jogador gasta estrelas na garagem e na Oficina do Circo.

**Como roda:** HTML, CSS e JavaScript puros, sem dependências e sem arquivos de som ou
imagem. Abre por `index.html` ou pelo arquivo único `clown-chaos-rider.html`.

## Critérios de aceite

1. **Estados:** `MENU`, `GARAGE`, `LAUNCH`, `FLYING`, `DRONE_ASCENT`, `SPACE_PINBALL`, `SHOP`.
2. **Ladeira:** embala com toques rápidos, com segurar e soltar no ponto certo do medidor, ou
   riscando o dedo para a frente. Riscar para cima pula. Sempre dá para chegar à mega-rampa.
3. **Voo:** cada risco gasta 1 carga e aplica um impulso exatamente no ângulo do risco.
   Buzinas e latas de spray no ar devolvem cargas.
4. **Pista:** rampa de madeira, hidrante, cama elástica, barril explosivo (câmera lenta de
   0,3 s), cone, barricada e lama, cada um com efeito próprio. Quem entra rolando numa rampa
   sempre sai pela ponta.
5. **Drone:** cruza o céu de tempos em tempos ou vem pelo botão "Chamado de Drone"; leva o
   personagem ao espaço, explode em fogos e o solta. Riscar na direção dele faz ele vir
   buscar. Na primeira corrida ele sempre pega o jogador, para todo mundo conhecer o espaço.
6. **Espaço:** Lua, Marte, Saturno e Júpiter rebatem com onda de choque; combo multiplica
   as estrelas por 2, 3 e 5.
7. **Progressão:** 2 personagens livres; 4 veículos (0, 150, 400, 900 estrelas) com física
   diferente de verdade; 5 linhas de upgrade com 5 níveis; tudo salvo no aparelho.
8. **Tela:** retrato e paisagem, de 320x568 a 1366x768, sem rolagem nem zoom acidental;
   nenhum texto cortado ou coberto; botões com 44 px ou mais; toque com `touchstart`,
   `touchmove` e `touchend`; som com botão de mudo sempre visível.
9. **Robustez:** o personagem nunca fica abaixo do chão; toda corrida termina (depois de
   75 s as rodinhas esquentam e rendem cada vez menos); 100 reinícios seguidos não acumulam
   memória; save corrompido não quebra o jogo; bater o dedo na tela no fim da corrida não
   compra nada sem querer.
10. **Desempenho:** alvo de 60 FPS, com resolução que se ajusta sozinha em poucos segundos se
    o aparelho não acompanhar.
11. **Som:** todos os efeitos audíveis em alto-falante de celular, sem estourar; a buzina
    escorrega de tom, e rodinhas e drone mudam de tom com a velocidade.

Cada critério tem teste em `tests/`. Falta o que só uma pessoa confirma: jogar num celular de
verdade e ouvir os sons.

## Fora do escopo

Música de fundo, ranking online, anúncios, compras com dinheiro, versão de loja
(Android/iOS) e qualquer nome, arte ou personagem de outro jogo.

## Marco: buzinas mais visíveis

**Objetivo:** o jogador ver de relance quantas buzinas tem e conseguir mais delas no ar.

**Critérios de aceite**
- 5 cargas no começo, até 10 com a oficina.
- Medidor de buzinas coloridas, com contorno escuro e brilho, no topo da tela, legível de 320x568 a 1366x768.
- Usar uma carga anima o ícone esvaziando; pegar uma no ar faz o ícone pulsar e mostra "+1 BUZINA!".
- Mais recargas no céu, na pista e no espaço; toda corrida continua terminando sozinha.

**Fora:** mudar preços da oficina ou a força do impulso.

## Marco: aplicativo Android/iOS, Loja VIP e build na nuvem

**Objetivo:** empacotar o mesmo jogo com Capacitor, vender três pacotes e gerar o Android no GitHub.

**Critérios de aceite**
- Jogo inteiro em `www/`, funcionando sem internet; o arquivo único continua sendo gerado.
- `appId` `com.clownchaos.rider`; projetos `android/` e `ios/`; ícone próprio.
- Loja VIP no menu e na oficina, com 3 pacotes e "Restaurar Compras".
- No navegador, compra simulada e avisada como teste. No app, nunca simula: sem chave, a loja fica indisponível.
- Restaurar devolve os itens permanentes e nunca credita as mesmas estrelas duas vezes.
- GitHub Actions gera APK de teste e AAB a cada push que mexa no jogo; `DEPLOY.md` explica chaves e segredos.

**Fora:** anúncios, assinaturas, build de iOS na nuvem, envio automático às lojas.

**Dependências (pedidas neste marco):** Capacitor 8 e o plugin do RevenueCat. O jogo em si segue sem dependência.

## Marco: quatro brindes

**Objetivo:** dar motivos para voltar e jogar de novo, sem cobrar nada.

**Critérios de aceite**
- Baú diário: 20, 30, 40, 50, 70, 90 e 150 estrelas em dias seguidos; faltar um dia recomeça. Um por dia,
  e voltar o relógio não repete o prêmio.
- Balão-presente: aparece no voo (no máximo 4 por corrida) e dá estrelas, buzinas ou um chamado do drone.
- Missões: três ao mesmo tempo (distância, combo e estrelas), pagas na hora; a próxima vale na corrida seguinte.
- Presente de recorde: 60 estrelas quando a distância recorde é batida (não na primeira corrida).

**Fora:** sorteio pago, notificações, ranking online.

## Marco: circo no ar e constelações

**Objetivo:** encher o percurso de brinquedos de circo com física própria e dar desenhos para completar no espaço.

**Critérios de aceite**
- Canhão (na pista, no fim da ladeira e no céu): segura o piloto por 0,4 s, com pavio e tremor, e dispara a 45°.
- Trapézio pendurado em balões: pêndulo de verdade por meio ciclo e arremesso para a frente e para cima.
- Aro de fogo: atravessar o centro dá velocidade, rastro em chamas e estrelas em dobro por 5 s.
- Tenda: super-trampolim na ladeira e na pista, sempre mais alto que a cama elástica.
- Constelações no espaço: triângulo, losango, espiral, onda, estrela, as letras C, H, A, O, S e as palavras VIP, WOW, CHAOS e CIRCUS.
- Linha neon entre as estrelas já pegas; completar dá onda de luz, acorde e estrelas extras.
- 400 corridas ao acaso continuam sem travar, sem afundar e terminando sozinhas; 60 quadros no celular.

**Fora:** novos veículos, fases, mudança de preços.

## Marco: modo DEV (Auto-Aprendiz)

**Objetivo:** o jogo jogar sozinho, medir onde a corrida perde a graça e sugerir onde pôr os brinquedos.

**Critérios de aceite**
- Botão `DEV` discreto no canto superior do menu e da corrida; painel transparente; some com `CCR.DEV = false`.
- Robô larga no verde do medidor e risca mirando em brinquedos, planetas, constelações e drone; 1x, 2x e 4x.
- Corridas do robô não mexem em estrelas, recordes nem missões de quem joga.
- Trajetórias das últimas corridas guardadas no aparelho e desenhadas no cenário, com perda de velocidade em vermelho e picos em verde.
- "Aplicar melhor posicionamento" propõe alturas e frequências a partir do que foi medido, compara antes e depois
  nas mesmas pistas e só fica com o que melhora. Há como voltar ao padrão e exportar o relatório.

**Fora:** enviar dados para a internet; medir satisfação de verdade (o índice é uma fórmula, não a opinião de alguém).

## Marco: parar com relatório, monociclo e tráfego espacial

**Objetivo:** parar o robô num toque e ver o relatório; um veículo novo; mais coisas para acertar no espaço.

**Critérios de aceite**
- Com o robô ligado há sempre um botão "Parar e gerar relatório" à vista, com o painel aberto ou fechado.
- O relatório traz a maior distância e a maior altitude do robô.
- Garagem com o monociclo (250 estrelas): quica e salta muito, gira bem, é pouco robusto.
- No espaço: satélite (rebate e devolve buzina), lixo espacial (vira estrelas) e meteoro (empurrão caótico).
- Os planetas continuam onde estavam, e toda corrida termina.

**Fora:** mudar preços ou veículos que já existem.

## Marco: DEV em janela flutuante (retorno do teste em celular)

**Objetivo:** ver o jogo enquanto o robô joga.

**Critérios de aceite**
- O painel se arrasta pelo título para qualquer lugar da tela, não sai dela e lembra a posição.
- Ao ligar o Auto-Play o painel se recolhe numa barra pequena e arrastável: mover, parar, velocidade e abrir o painel.
- Com o robô ligado somem a pausa e o botão DEV; jogando à mão some o DEV. O botão de som continua em todas as telas.
- O painel mostra de onde vem o Índice de Diversão e avisa quando os números são do teste de comparação.

**Fora:** janela flutuante do próprio Android, por cima de outros aplicativos.

## Marco: socorro, Galáxia e log do jogador

**Objetivo:** uma segunda chance, um prêmio especial e dados de quem joga de verdade.

**Critérios de aceite**
- Quando a corrida ia acabar, um botão "SOCORRO!" fica 3 s na tela (uma vez por corrida, depois de 8 s de jogo).
  Tocar (ou riscar) chama o drone, que leva o piloto de volta ao ar com 3 buzinas. Sem toque, a corrida termina.
- Um canhão dourado, raro (menos da metade das corridas, no máximo uma vez), e leva à Galáxia: 18 s, buzinas sem gastar, estrelas x3,
  diamantes, rios de estrelas, aros e palavras. Depois o piloto cai de volta no espaço e a corrida segue.
- No painel DEV, "Gravar jogador" registra cada partida jogada à mão e "Copiar log do jogador" entrega o texto.
  Nada é enviado sozinho e não entra dado pessoal.

**Fora:** anúncios para ganhar outra chance, novas compras na loja.

## Marco: seis módulos (pula-pula, hidrante, gestos, parque, testador, cartas)

Um commit por módulo.

1. **Pula-Pula de Mola:** 6º veículo (o monociclo continua). Quica sozinho no asfalto enquanto anda; mola visível e "boing".
2. **Hidrante:** jato só abaixo do piloto; 0,6 s boiando em cima e tiro para o alto com metade da força do canhão.
3. **Gestos:** no ar, mira com câmera lenta (0,35x, até 2 s) e disparo ao soltar. No chão, dedo parado acelera sem
   gastar buzina (com fôlego limitado, para a corrida terminar). Vacas, pipoca, cercas e caixas para atropelar.
4. **Parque:** roda-gigante, globo da morte e emblema da Galáxia.
5. **Testes:** nome do testador, REC piscando, 1x/2x/4x só com o robô, log pronto para o WhatsApp.
6. **Oficina:** cartas + estrelas nos níveis comuns, diamantes nos níveis 10, 20 e 30. Níveis já comprados são preservados.

**Fora:** pagamento de verdade dos pacotes novos (só simulação), servidor para receber logs.

## Marco: ladeira em ondas e caos contínuo

**Objetivo:** corrida sempre em movimento, com pista ondulada, peças que salvam quem está caindo e quedas engraçadas.

**Critérios de aceite**
1. **Hidrante:** 1,5 s em três atos (treme entupido, o jato estoura e o piloto roda lá em cima, o jato engasga) e um
   arremesso mais alto que antes (960 px/s contra 800), ainda bem abaixo do canhão.
2. **Ondas:** depois da rampa inicial, colinas e vales largos e suaves, sem quina, com largura variável. Descida
   embala; quem chega rápido ao topo de uma subida decola sozinho.
3. **Caos na pista:** carrinho de pipoca explode ao encostar e joga para o alto; barris listrados no chão e presos a
   balões; lona inclinada nas descidas, que catapulta para a frente; cama de pregos e argola com armadilha nos topos.
   Saltar por cima dá estrelas (e devolve a buzina se foi ela que salvou); acelerar no chão atropela os dois.
4. **Desmontagem:** pancada forte solta rodas, buzina e parafusos, que quicam pela pista; o piloto quica e o veículo se
   remonta. Não acontece no Pula-Pula.
5. **Câmera:** o contorno das colinas continua na tela em saltos médios; só afasta de vez na subida para o espaço.
6. **Ingresso Dourado:** raro, no máximo um por corrida, dobra as estrelas já pegas e as próximas.
7. Toda corrida continua terminando sozinha; controles, veículos, Oficina e painel DEV sem mudança.

**Fora:** novos veículos, novas compras, mudança nos controles.

## Marco: redemoinho, palhaço-bola e colinas maiores

**Objetivo:** fechar as diferenças apontadas na comparação de mecânicas: caos que se move e queda mais cômica.

**Critérios de aceite**
1. **Redemoinho de circo:** funil de confete, pinos e aros que passeia pela pista. Encostou, o palhaço sobe girando
   cerca de 1 s e é cuspido para a frente e para o alto. Um por vez, raro (perto de um por corrida).
2. **Rolar como bola:** depois de uma pancada forte o palhaço vira uma bola por 0,9 s, rolando com pouco atrito;
   riscar para usar a buzina desfaz a bola. Não vale para o Pula-Pula.
3. **Colinas:** crescem aos poucos com a distância (até 75% maiores), iguais no começo.
4. **Câmera deitada:** o chão aparece em mais saltos, sem o piloto sair do quadro.
5. Toda corrida continua terminando sozinha.

**Fora:** roleta no fim da corrida, novos controles.


## Marco: gás, pula-pula, planetas e cabine de troca

**Objetivo:** acelerar no chão de verdade (também perto da pista e com botão Gás transparente), pula-pula que salta de verdade, planetas com direção aleatória, bolinha REC só visual e cabine que troca o veículo no meio da corrida.

**Critérios de aceite:** em 4 s com o dedo parado a velocidade média passa de 900 px/s; soltar o dedo lança sem gastar buzina; o fôlego volta com o dedo solto; o pula-pula agacha antes de saltar; quique em planeta joga para cima com sorte; a cabine só aparece com mais de um veículo, troca por outro que a pessoa tem e todas as corridas terminam.

**Fica fora:** elementos de caos novos no solo e nos planetas, e o novo Auto-Aprendiz (próximo marco).

## Marco 0.9.0: faixa dourada, desafio, peças e versão
**Objetivo:** dar um momento de habilidade claro, um jeito de compartilhar sem login e vontade de evoluir.
**Critérios de aceite:** faixa com 0,22 s por passagem (0,30 s no máximo da melhoria); sem toque o canhão dispara sozinho; a primeira corrida tem canhão; o código do desafio abre a mesma pista; cada peça muda o desenho nos níveis 10, 20 e 30; a versão aparece no jogo e é a mesma no app.
**Fora:** replay em vídeo, login, botões DEV e Jogador, novos elementos de caos.

## Marco 0.10.0: Jogador e DEV separados, novo caos e replay
**Objetivo:** testes com pessoas mais simples, mais surpresa na pista e um motivo para rever a corrida.
**Critérios de aceite:** o log de uma pessoa não mistura com o de outra; o painel DEV mostra três botões; Testar funciona sem partidas anteriores; as seis peças novas têm regra, desenho, som e teste; nenhuma nasce na Galáxia; as corridas continuam terminando; fechar o replay não muda estrelas, recorde nem save.
**Fora:** branch `login`, login na nuvem, vídeo exportado.
