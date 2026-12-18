// Prévia do Reels semanal "Respira" (lib/reelsRespira.js), antes de ligar a
// automação de verdade. Não posta nada, não grava nada no banco.
//   GET /api/social/respira-previa?secret=CRON_SECRET[&data=AAAA-MM-DD]
//     → HTML com o roteiro das 4 variações (texto, sem narrar).
//   GET /api/social/respira-previa?secret=CRON_SECRET&variacao=tecnica|jogo|especifica|visualizacao&audio=1[&data=AAAA-MM-DD]
//     → narra o roteiro inteiro da variação (ElevenLabs, voz calma: speed
//     0,85, stability 0,75) e devolve o MP3 puro (audio/mpeg). Gasta
//     caracteres do mês de verdade (ELEVENLABS_LIMITE_MES) — só pra prévia,
//     antes de qualquer migração ou automação ligada.

import {
  VARIACOES_RESPIRA, NOME_VARIACAO_RESPIRA, roteiroRespira, textoDoRoteiroRespira, validarRespira, legendaRespira, hashtagsRespira,
} from '@/lib/reelsRespira.js';
import { problemasDoPostSocial } from '@/lib/socialEditorial.js';
import { narrar } from '@/lib/elevenlabs.js';
import { hojeBrasilia, dataValida } from '@/lib/social.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const segredo = process.env.CRON_SECRET;
  if (!segredo || searchParams.get('secret') !== segredo) return new Response('Não autorizado', { status: 401 });

  const data = dataValida(searchParams.get('data')) ? searchParams.get('data') : hojeBrasilia();
  const variacaoPedida = searchParams.get('variacao');
  const comAudio = searchParams.get('audio') === '1';

  if (comAudio) {
    if (!VARIACOES_RESPIRA.includes(variacaoPedida)) return new Response(`variacao precisa ser uma de: ${VARIACOES_RESPIRA.join(', ')}`, { status: 400 });
    const roteiro = roteiroRespira(data, variacaoPedida);
    const texto = textoDoRoteiroRespira(roteiro);
    try {
      // voz calma, mais lenta que o narrado/interativo (speed 0,85; stability 0,75)
      const n = await narrar({ texto, velocidade: 0.85, estabilidade: 0.75 });
      return new Response(n.audio, { headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' } });
    } catch (err) {
      return new Response(`Erro ao narrar: ${err.message}`, { status: 500 });
    }
  }

  const linhas = VARIACOES_RESPIRA.map((v) => {
    const roteiro = roteiroRespira(data, v);
    const texto = textoDoRoteiroRespira(roteiro);
    const val = validarRespira(roteiro, { problemasDoTexto: problemasDoPostSocial });
    const legenda = legendaRespira(roteiro, { comBot: true });
    const legendaSemBot = legendaRespira(roteiro, { comBot: false });
    const tags = hashtagsRespira(JSON.stringify(roteiro.cena || {})).join(' ');
    return `<section class="variacao">
      <h2>${esc(NOME_VARIACAO_RESPIRA[v])} ${roteiro.tecnica ? `<small>(${esc(roteiro.tecnica)})</small>` : ''}</h2>
      <p class="meta">${val.ok ? '✅ passa nas regras' : `❌ ${esc(val.problemas.join(' | '))}`} · ${val.palavras} palavras faladas</p>
      <p class="rot">Texto falado (o roteiro inteiro, sem as pausas de respiração)</p>
      <p class="texto">${esc(texto)}</p>
      <p class="rot">Legenda (Instagram, com bot)</p>
      <pre>${esc(legenda.gancho)}\n\n${esc(legenda.texto.join('\n'))}\n\n${esc(legenda.chamada || legenda.fechamento || '')}\n\n${esc(tags)}</pre>
      <p class="rot">Legenda (TikTok, sem bot)</p>
      <pre>${esc(legendaSemBot.gancho)}\n\n${esc(legendaSemBot.texto.join('\n'))}\n\n${esc(legendaSemBot.cta)}\n\n${esc(tags)}</pre>
      <p><a href="?secret=${esc(segredo)}&data=${esc(data)}&variacao=${v}&audio=1" target="_blank" rel="noreferrer">▶ Ouvir a narração de verdade (gasta ElevenLabs)</a></p>
    </section>`;
  }).join('\n');

  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
  <title>Prévia do Respira — ${esc(data)}</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 760px; margin: 32px auto; padding: 0 16px; background: #07040d; color: #f3e9da; }
    h1 { font-weight: 400; } h2 { margin-top: 2.5em; }
    .variacao { border-top: 1px solid #332; padding-top: 1em; }
    .meta { color: #caa; font-size: 0.9em; }
    .rot { text-transform: uppercase; font-size: 0.75em; letter-spacing: 0.05em; color: #a98; margin-bottom: 0.2em; }
    .texto { background: #150f1f; padding: 12px; border-radius: 6px; }
    pre { white-space: pre-wrap; background: #150f1f; padding: 12px; border-radius: 6px; }
    a { color: #f2c77b; }
  </style></head><body>
  <h1>Prévia do Respira · ${esc(data)}</h1>
  <p>Não posta nada, não grava nada. As 4 variações, mesmo fora da semana de cada uma.</p>
  ${linhas}
  </body></html>`;
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
