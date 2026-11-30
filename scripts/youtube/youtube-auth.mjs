#!/usr/bin/env node
// scripts/youtube/youtube-auth.mjs — gera o refresh token do YouTube, uma vez,
// rodando NO SEU COMPUTADOR (precisa de navegador; não roda no GitHub Actions
// nem aqui na sessão do Claude). Veja o passo a passo completo em
// scripts/youtube/LEIA-ME.md antes de rodar.
//
// Uso:
//   YOUTUBE_CLIENT_ID=... YOUTUBE_CLIENT_SECRET=... node scripts/youtube/youtube-auth.mjs
//
// O script sobe um servidor local temporário (porta 8787), abre (ou imprime)
// a URL de consentimento do Google, espera você autorizar no navegador,
// recebe o redirect, troca o código pelos tokens e imprime o refresh_token.

import http from 'node:http';

const PORTA = 8787;
const REDIRECT_URI = `http://localhost:${PORTA}/oauth2callback`;
const SCOPE = 'https://www.googleapis.com/auth/youtube.upload';

const clientId = (process.env.YOUTUBE_CLIENT_ID || '').trim();
const clientSecret = (process.env.YOUTUBE_CLIENT_SECRET || '').trim();
if (!clientId || !clientSecret) {
  console.error('Faltam YOUTUBE_CLIENT_ID e/ou YOUTUBE_CLIENT_SECRET nas variáveis de ambiente.');
  console.error('Exemplo: YOUTUBE_CLIENT_ID=xxx YOUTUBE_CLIENT_SECRET=yyy node scripts/youtube/youtube-auth.mjs');
  process.exit(1);
}

const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
  client_id: clientId,
  redirect_uri: REDIRECT_URI,
  response_type: 'code',
  scope: SCOPE,
  access_type: 'offline', // pede o refresh_token
  prompt: 'consent',      // força o refresh_token mesmo se você já autorizou antes
})}`;

console.log('\n1. Abra esta URL no navegador, LOGADA NA CONTA DO GOOGLE DO CANAL DO YOUTUBE:\n');
console.log(authUrl);
console.log('\n2. Autorize o app. O navegador vai cair numa página de erro/conexão recusada em localhost — é esperado, o código já foi capturado aqui embaixo.\n');
console.log(`Aguardando em ${REDIRECT_URI} ...\n`);

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORTA}`);
  if (url.pathname !== '/oauth2callback') { res.writeHead(404); res.end(); return; }

  const code = url.searchParams.get('code');
  const erro = url.searchParams.get('error');
  if (erro) {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(`O Google recusou: ${erro}. Pode fechar esta aba e tentar de novo.`);
    console.error(`❌ O Google recusou a autorização: ${erro}`);
    server.close();
    process.exit(1);
  }
  if (!code) { res.writeHead(400); res.end('Sem "code" na URL.'); return; }

  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Pronto! Pode fechar esta aba e voltar pro terminal.');

  try {
    const r = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        grant_type: 'authorization_code',
        redirect_uri: REDIRECT_URI,
      }),
    });
    const json = await r.json();
    if (!r.ok) throw new Error(json?.error_description || json?.error || `HTTP ${r.status}`);
    if (!json.refresh_token) {
      console.error('\n⚠️  O Google não devolveu refresh_token. Normalmente é porque você já autorizou antes com a mesma conta e o Google só emite de novo com prompt=consent (já incluído aqui) — ou porque o app já tinha um token ativo pra essa combinação de conta+app.');
      console.error('Revogue o acesso anterior em https://myaccount.google.com/permissions (procure o nome do seu app OAuth) e rode o script de novo.');
      process.exit(1);
    }
    console.log('\n✅ Deu certo! Cole isto na Vercel como YOUTUBE_REFRESH_TOKEN (marque como Sensitive):\n');
    console.log(json.refresh_token);
    console.log('\nNão precisa salvar o access_token que veio junto — ele expira em ~1h e o site pede um novo a cada upload.');
  } catch (err) {
    console.error('\n❌ Falha ao trocar o código pelos tokens:', err.message);
    process.exitCode = 1;
  } finally {
    server.close();
  }
});

server.listen(PORTA);
