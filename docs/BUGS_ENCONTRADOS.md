# Bugs e observações encontrados (ainda NÃO corrigidos)

Lista separada, como pedido: nada aqui foi alterado. Cada item indica a fase em que deve ser tratado.

| # | Onde | O que acontece | Como foi visto | Tratar em |
|---|---|---|---|---|
| 1 | Fase 2 "Anéis do Sol" (`LevelData.js`) | O anel giratório externo (R=120) passa por cima dos anéis laterais: pinos se sobrepõem (distância mínima 15,7 px; o mínimo seria 22) | Varredura das distâncias entre pinos | B5 (validador de sobreposição) |
| 2 | Fase 5 "Arcos de Karnak" | A roda de estrela giratória atravessa pinos dos arcos (distância 6,8 px) | Idem | B5 |
| 3 | Equilíbrio geral | Com as palhetas bem usadas, uma jogada dura até ~79 s e a fase 4 foi vencida com 1 bola só pelo robô: o jogo fica fácil e longo demais | Robô com palheta automática | B2/B5 (balanceamento) |
| 4 | `PeggleBoard.js` `stepBall` (balde) | O balde só confere a posição X da bola depois que ela passa da linha da base; uma bola que entra "por baixo" (teleporte) é contada. Hoje só acontece em teste, não em jogo | Montagem de teste | Observação |
| 5 | `PeggleBoard.js` trava de 30 s | A jogada é encerrada se passar 30 s **simulados** sem acertar pino novo; na Fever (câmera lenta) isso leva mais tempo real | Leitura do código | B2 (revisar com ball saver) |
| 6 | `PeggleBoard.js` `unstick` | O anti-travamento conta os pinos vizinhos removidos como acertos (pontua e pode concluir laranjas) | Leitura do código | Decisão de design (B1) |
