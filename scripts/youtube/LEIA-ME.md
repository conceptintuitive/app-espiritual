# YouTube — configurar o upload automático (uma vez só)

Isso aqui é 100% manual, no seu computador e no navegador — nada disso roda
na sessão do Claude nem no GitHub Actions. Depois de feito uma vez, o upload
diário dos Shorts é automático (`SOCIAL_YOUTUBE=on` na Vercel).

## 1. Google Cloud: criar o projeto e habilitar a API

1. [console.cloud.google.com](https://console.cloud.google.com/) → crie um projeto novo (ex: "Intuitive Concept YouTube") ou use um que já tenha.
2. Menu ☰ → **APIs e serviços** → **Biblioteca** → procure **"YouTube Data API v3"** → **Ativar**.

## 2. Tela de consentimento OAuth

1. **APIs e serviços** → **Tela de permissão OAuth**.
2. Tipo de usuário: **Externo** (a menos que você tenha um Google Workspace — aí pode ser Interno, que é mais simples e não passa pelo item 5 abaixo).
3. Preencha nome do app ("Intuitive Concept"), e-mail de suporte e e-mail de contato do desenvolvedor (pode ser o seu).
4. Em **Escopos**, adicione `https://www.googleapis.com/auth/youtube.upload`.
5. Em **Usuários de teste**, adicione o e-mail do Google **da conta dona do canal do YouTube** (a mesma que você vai usar pra autorizar no passo 5 abaixo).

## 3. Duas aprovações diferentes do Google — as duas são necessárias

Fácil confundir as duas porque são do mesmo Google, mas são processos
separados, em lugares diferentes, e **as duas** precisam passar antes do
Short sair público de verdade:

**1. Verificação do OAuth (tela de consentimento, passo 2 acima).** Enquanto
o app ficar em **Testing**, o Google expira o refresh token em **7 dias** — a
automação para de funcionar sozinha depois disso, silenciosamente, até você
gerar um token novo. Pra não precisar repetir isso toda semana, o app
precisa estar **Em produção** ("In production"), clicando em "Publicar app"
na tela de consentimento OAuth — isso dispara uma revisão do Google pra esse
escopo (`youtube.upload` é classificado como escopo "sensível", não
"restrito" — é uma revisão mais leve que a auditoria de segurança dos
escopos restritos, mas ainda assim real, não automática).

**2. Audit da própria YouTube API (compliance audit), separada da acima.**
Confirmado: projetos/API Clients do YouTube Data API **criados depois de
28/07/2020** têm os vídeos enviados por `videos.insert` travados como
**privados** — não dá pra publicar como público nem "não listado" pela API —
até o projeto passar pela auditoria de conformidade da YouTube API ("Audit
and Quota Extension"). Isso vale **mesmo com o OAuth já verificado** (item 1
acima): são gates diferentes. Esse código já assume isso — `uploadShort`
manda `privacyStatus: 'private'` por padrão (variável `YOUTUBE_PUBLICO=on`
na Vercel só depois que a auditoria passar, ver comentário em
`lib/socialServidor.js`).

Pra pedir essa auditoria, procure no Console do Google Cloud, na página da
"YouTube Data API v3" (costuma ter um aviso/link de compliance audit quando
o uso começa a crescer) ou busque "YouTube API Services Audit and Quota
Extension Form" na ajuda do Google — não vou inventar um link aqui porque
essas URLs mudam e eu não consigo verificar qual está no ar agora. Como os
dois processos envolvem fila de revisão humana do Google, dá pra levar de
alguns dias a algumas semanas — comece pelos dois ao mesmo tempo se já
decidir seguir com o YouTube, pra não esperar um depois do outro.

**Enquanto nenhum dos dois passar**: a automação funciona (o Short sobe,
fica registrado em `youtube_uploads`), só que ele fica **privado** — só
você (logada na conta do canal) consegue ver, ninguém mais. Pra saber se já
passou nos dois: tente mudar manualmente a visibilidade de um vídeo
enviado pela API pra "Público" no YouTube Studio; se o Studio deixar e o
vídeo continuar público depois de salvar, as duas aprovações já valem.

## 4. Credencial OAuth

1. **APIs e serviços** → **Credenciais** → **Criar credenciais** → **ID do cliente OAuth**.
2. Tipo de aplicativo: **Aplicativo para computador** ("Desktop app").
3. Nome: o que quiser (ex: "Intuitive Concept — upload").
4. Copie o **Client ID** e o **Client secret** que aparecem.

## 5. Gerar o refresh token

No seu computador (não aqui na sessão), com Node instalado:

```bash
YOUTUBE_CLIENT_ID=<o client id do passo 4> YOUTUBE_CLIENT_SECRET=<o client secret do passo 4> node scripts/youtube/youtube-auth.mjs
```

O script imprime uma URL — abra ela no navegador, **logada na conta do Google
dona do canal do YouTube** (a mesma do passo 2.5), autorize, e volte pro
terminal: o `refresh_token` aparece ali.

## 6. Variáveis na Vercel

Adicione as 3, marcando **Sensitive**, no ambiente **Production**:

- `YOUTUBE_CLIENT_ID` — o do passo 4
- `YOUTUBE_CLIENT_SECRET` — o do passo 4
- `YOUTUBE_REFRESH_TOKEN` — o do passo 5

## 7. Ligar a automação

Depois que o PR for mergeado e a migração `supabase/migrations/0035_youtube_uploads.sql`
tiver rodado no SQL Editor do Supabase, defina `SOCIAL_YOUTUBE=on` na Vercel.
O próximo Reels publicado já sai também como Short no YouTube — **privado**,
até o item 3 (as duas aprovações) estar resolvido. Só defina
`YOUTUBE_PUBLICO=on` depois de confirmar isso (teste descrito no item 3):
antes disso a variável não muda nada (o YouTube força privado de qualquer
jeito), então não tem problema esquecer ligada por engano, só não adianta.

## Cota da API

Upload de vídeo (`videos.insert`) custa **1.600 unidades** da cota diária
padrão de **10.000 unidades/dia** — dá pra até 6 uploads de vídeo por dia só
com a cota padrão, bem folgado pra 1 Short diário (fase 1) + 2 vídeos longos
por semana (fase 2, ainda não implementada). Se um dia precisar de mais,
dá pra pedir aumento de cota no Google Cloud Console (APIs e serviços →
Cotas), mas não deve ser necessário aqui.
