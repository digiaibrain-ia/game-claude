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
| `pack_gems_20` | R$ 7,90 | consumível | 20 diamantes |
| `pack_cards` | R$ 5,90 | consumível | 10 cartas de cada melhoria |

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
4. Teste no aparelho: comprar os quatro itens, cancelar uma compra, reinstalar e restaurar.

## 6. iOS (App Store)

Precisa de um Mac com Xcode e conta no Apple Developer Program. O build do iOS **não** está na nuvem.

```bash
npm ci
node tools/set-public.js          # desliga o DEV e troca os anúncios do Android (não grave essa mudança no Git)
REVENUECAT_IOS_KEY=appl_... npm run sync
npm run ios
```

No Xcode: escolha seu time em **Signing & Capabilities**, adicione **In-App Purchase**, gere em
**Product → Archive** e envie. Na primeira versão, anexe os quatro produtos à revisão.

## Antes de publicar

- **Modo DEV:** o AAB sai sem o painel DEV; o `apk-de-teste` mantém. Para o teste fechado com DEV,
  rode o workflow à mão marcando `modo_dev`, e gere outro sem a marca antes de publicar.
- **Privacidade:** preencher o e-mail de contato em `www/index.html` e publicar o mesmo texto numa
  página da web (as duas lojas pedem o endereço). Depois, `npm run build`.
- **Anúncios:** no Android, `tools/set-public.js` põe os códigos da conta AdMob só no AAB da loja; o
  `apk-de-teste` e o AAB com `modo_dev` ficam com os de teste do Google. Não clique nos anúncios de verdade
  do próprio app: o Google pode suspender a conta. No iOS, falta criar o aplicativo e o bloco "Premiado"
  no AdMob e trocar os códigos em `www/js/ads.js` e `Info.plist`. Declarar anúncios e coleta de dados
  nos formulários das lojas. O AdMob também pede um `app-ads.txt` no site do desenvolvedor.
  Para distribuir na Europa, falta a tela de consentimento.
- O progresso fica no aparelho. "Restaurar Compras" devolve os itens permanentes; as estrelas só voltam
  se o backup do celular as tiver (testar num aparelho).
