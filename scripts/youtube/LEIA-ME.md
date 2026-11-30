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
5. Em **Usuários de teste**, adicione o e-mail do Google **da conta dona do canal do YouTube** (a mesma que você vai usar pra autorizar no passo 4 abaixo).

**Importante sobre o status do app (Testing × In production):** enquanto o
app ficar em **Testing**, o Google expira o refresh token em **7 dias** — a
automação para de funcionar sozinha depois disso, silenciosamente, até você
gerar um token novo. Pra automação de verdade (sem precisar repetir isso toda
semana), o app precisa estar **Em produção** ("In production"), o que exige
passar pela verificação do Google pra esse escopo (`youtube.upload` é um
escopo "sensível" — é uma revisão, não a auditoria pesada dos escopos
"restritos", mas ainda assim leva alguns dias). Comece testando em modo
Testing pra confirmar que tudo funciona, e depois publique o app
("Publicar app" na tela de consentimento) pra iniciar a verificação do Google
quando quiser deixar isso rodando de vez.

## 3. Credencial OAuth

1. **APIs e serviços** → **Credenciais** → **Criar credenciais** → **ID do cliente OAuth**.
2. Tipo de aplicativo: **Aplicativo para computador** ("Desktop app").
3. Nome: o que quiser (ex: "Intuitive Concept — upload").
4. Copie o **Client ID** e o **Client secret** que aparecem.

## 4. Gerar o refresh token

No seu computador (não aqui na sessão), com Node instalado:

```bash
YOUTUBE_CLIENT_ID=<o client id do passo 3> YOUTUBE_CLIENT_SECRET=<o client secret do passo 3> node scripts/youtube/youtube-auth.mjs
```

O script imprime uma URL — abra ela no navegador, **logada na conta do Google
dona do canal do YouTube** (a mesma do passo 2.5), autorize, e volte pro
terminal: o `refresh_token` aparece ali.

## 5. Variáveis na Vercel

Adicione as 3, marcando **Sensitive**, no ambiente **Production**:

- `YOUTUBE_CLIENT_ID` — o do passo 3
- `YOUTUBE_CLIENT_SECRET` — o do passo 3
- `YOUTUBE_REFRESH_TOKEN` — o do passo 4

## 6. Ligar a automação

Depois que o PR for mergeado e a migração `supabase/migrations/0035_youtube_uploads.sql`
tiver rodado no SQL Editor do Supabase, defina `SOCIAL_YOUTUBE=on` na Vercel.
O próximo Reels publicado já sai também como Short no YouTube.

## Cota da API

Upload de vídeo (`videos.insert`) custa **1.600 unidades** da cota diária
padrão de **10.000 unidades/dia** — dá pra até 6 uploads de vídeo por dia só
com a cota padrão, bem folgado pra 1 Short diário (fase 1) + 2 vídeos longos
por semana (fase 2, ainda não implementada). Se um dia precisar de mais,
dá pra pedir aumento de cota no Google Cloud Console (APIs e serviços →
Cotas), mas não deve ser necessário aqui.
