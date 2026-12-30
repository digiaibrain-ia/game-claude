# Continuar o trabalho

Resumo para uma sessão nova do Claude, que não tem a conversa anterior.

## Como trabalhar

- A pessoa dona do projeto não tem conhecimento de programação: explicar cada passo, em português.
- Trabalhar na branch `login`. Não mexer na `main`: outra pessoa cuida do visual e da interface.
  A junção com a `main` fica para o final.

## Feito

- Anúncio premiado para dobrar as estrelas (simulado no navegador; códigos de teste do Google no app).
- Loja sem o "Passe Livre", AAB sem modo DEV, política de privacidade e textos das lojas.
- Público: adultos e adolescentes. Contato: digiaibrain@gmail.com.
- Conta AdMob criada em digiaibrain@gmail.com, em análise.

## Próximo passo

1. No AdMob (pelo Claude no Chrome, com a pessoa logada): adicionar o app Android "Clown Chaos Rider",
   ainda não publicado, e criar o bloco Premiado `dobrar_estrelas`.
2. Usar os IDs reais só na versão da loja. O APK de teste continua com os de teste
   (`www/js/ads.js` e `android/app/src/main/res/values/strings.xml`).
3. Rodar `npm test` e `npm run build`, e enviar para a branch `login`.

Pagamentos, dados pessoais e aceite de termos são sempre preenchidos pela pessoa.

## Depois

Segundo anúncio premiado (continuar a corrida), conta Google Play e RevenueCat. Ver `DEPLOY.md`.
