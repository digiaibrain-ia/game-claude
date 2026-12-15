# Templo Dourado — jogo HTML5 para celular

Pinos + pinball, tema egípcio. Física 2D a 240 Hz, desenho 2.5D, sem dependências.

## Jogar
- Abra `templo-dourado.html` (arquivo único) no navegador do celular ou do PC.
- Mire arrastando o dedo e solte para atirar. Durante a jogada: metade esquerda/direita da tela = palhetas.
- Teclado: ←/→ ou A/D = palhetas, Espaço = atirar.

## Desenvolver
| Comando | O que faz |
|---|---|
| `npm test` (ou `node tests/run.js`) | Roda todos os testes de integração no Chromium (só local) |
| `node tests/run.js corrida` | Roda só os testes cujo nome contém "corrida" |
| `npm run build` (ou `node tools/build-single.js`) | Gera `templo-dourado.html` a partir dos módulos |

Módulos: `PhysicsEngine.js`, `PinballElements.js`, `PeggleBoard.js` (regras), `LevelData.js` (fases),
`AudioSynth.js` (sons procedurais), `Renderer25D.js` (desenho), `main.js` (entrada e laço).

## Documentação
- `SPEC.md` — especificação curta de cada marco.
- `docs/AUDITORIA_5_FUNDAMENTOS.md` — race condition, idempotência e o que foi provado por teste.
- `docs/AUDITORIA_CLIENTE.md` — "nunca confie no cliente" e chaves.
- `docs/BUGS_ENCONTRADOS.md` — bugs anotados e ainda não corrigidos.

`star-dodge/` é um protótipo antigo e independente.
