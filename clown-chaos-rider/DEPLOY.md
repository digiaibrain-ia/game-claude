# Publicar o Clown Chaos Rider

## 1. Baixar o app de teste (Android)

1. No GitHub, abra **Actions → Clown Chaos Rider - Android** e a execução mais recente.
2. Em **Artifacts**, baixe `apk-de-teste`, extraia o `.zip` e instale o `app-debug.apk` no celular
   (o Android pede para permitir a instalação de fontes desconhecidas).

Sem as chaves do RevenueCat, a Loja VIP aparece como indisponível no app. A compra simulada existe
só no navegador; o app instalado nunca simula pagamento.

## 2. Chaves do RevenueCat

1. Crie o projeto em app.revenuecat.com e adicione o app Android (`com.clownchaos.rider`) e o iOS.
2. Copie a **chave pública do SDK** de cada um (`goog_...` e `appl_...`). Nunca use a chave secreta `sk_...`.
3. Android: cadastre o Secret `REVENUECAT_ANDROID_KEY` (item 4). O build grava a chave no app.
4. iOS ou build no seu computador: rode `REVENUECAT_ANDROID_KEY=goog_... REVENUECAT_IOS_KEY=appl_... npm run sync`
   ou escreva as chaves em `www/js/store-config.js`.

## 3. Produtos

Crie na Play Console e no App Store Connect, com **exatamente** estes IDs, e importe-os no RevenueCat:

| ID | Preço | Tipo no RevenueCat | Entrega |
|---|---|---|---|
| `pack_stars_1000` | R$ 4,90 | consumível | 1.000 estrelas |
| `pack_drone_pro` | R$ 9,90 | não consumível | Drone Turbo (para sempre) + 500 estrelas |
| `remove_ads` | R$ 14,90 | não consumível | `isPremium` (para sempre) |

O tipo importa: um item permanente marcado como consumível não volta em "Restaurar Compras".
Os preços do app vêm da loja; os do código só aparecem na simulação.

## 4. Secrets no GitHub (assinar para a Play Store)

Gere a chave de envio **uma vez** e guarde o arquivo e as senhas fora do repositório:

```bash
keytool -genkeypair -v -keystore upload.keystore -alias upload -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 upload.keystore > upload.base64      # no macOS: base64 -i upload.keystore -o upload.base64
```

Em **Settings → Secrets and variables → Actions → New repository secret**:

| Secret | Valor |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | conteúdo de `upload.base64` |
| `ANDROID_KEYSTORE_PASSWORD` | senha do arquivo |
| `ANDROID_KEY_ALIAS` | `upload` |
| `ANDROID_KEY_PASSWORD` | senha da chave |
| `REVENUECAT_ANDROID_KEY` | chave pública `goog_...` |

Depois, rode o workflow de novo (**Run workflow**) e baixe `aab-assinado`. Sem a chave, o arquivo
sai como `aab-sem-assinatura` e a Play Console recusa.

## 5. Enviar para a Google Play

1. Crie o app na Play Console, ative o **Play App Signing** e envie o `aab-assinado` num teste interno.
2. Crie os produtos (item 3) e adicione sua conta em **Testadores de licença** para comprar sem cobrança.
3. Preencha ficha da loja, classificação, segurança dos dados e política de privacidade.
4. Teste no aparelho: comprar os três itens, cancelar uma compra, reinstalar e restaurar.

## 6. iOS (App Store)

Precisa de um Mac com Xcode e conta no Apple Developer Program. O build do iOS **não** está na nuvem.

```bash
npm ci
REVENUECAT_IOS_KEY=appl_... npm run sync
npm run ios
```

No Xcode: escolha seu time em **Signing & Capabilities**, adicione **In-App Purchase**, gere em
**Product → Archive** e envie. Na primeira versão, anexe os três produtos à revisão.

## Antes de publicar

- Trocar `CCR.DEV` para `false` em `www/js/config.js`, para esconder o painel de desenvolvimento.
- **Passe Livre (Sem Anúncios):** o jogo ainda não mostra anúncios. Vender a remoção de algo que não
  existe tende a ser recusado na revisão. Coloque anúncios (respeitando `isPremium`) ou tire o pacote.
- As estrelas ficam salvas só no aparelho. Se o jogador apagar os dados do app, os itens permanentes
  voltam em "Restaurar Compras", mas as estrelas não.
