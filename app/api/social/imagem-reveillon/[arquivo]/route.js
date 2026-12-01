// GET /api/social/imagem-reveillon/<arquivo>?t=<assinatura>
// Artes do conteúdo especial de Réveillon (lib/reveillon2027Conteudo.js),
// públicas pro Instagram e o TikTok baixarem — mesmo esquema de assinatura
// HMAC de app/api/social/imagem/[data]/[arquivo]/route.js (segredo =
// CRON_SECRET), mas em rota própria: este conteúdo não faz parte do rodízio
// diário (social_conteudos), então não precisa (e não deve) passar pela
// mesma rota/lógica. `arquivo`: rv1.jpg…rv7.jpg (carrossel), storyrv.jpg
// (Story lembrete do dia 28/12), ceurv.jpg (fundo do Reel do dia 10/12).

import { conferirAssinatura } from '@/lib/social';
import { gerarArteReveillon } from '../../_arte/respostaArteReveillon';

export const runtime = 'nodejs';
export const maxDuration = 30;

const DATA_ASSINATURA = '2026-12-13'; // nominal, só pra reaproveitar o esquema de assinatura

export async function GET(request, { params }) {
  const { arquivo } = await params;
  const m = /^(rv[1-7]|storyrv|ceurv)\.jpg$/.exec(arquivo || '');
  const formato = m ? m[1] : null;
  const { searchParams } = new URL(request.url);
  const t = searchParams.get('t');

  if (!formato || !conferirAssinatura({ data: DATA_ASSINATURA, formato, t }, process.env.CRON_SECRET)) {
    return new Response('Não encontrado', { status: 404 });
  }

  try {
    const arte = await gerarArteReveillon({ formato });
    if (!arte) return new Response('Essa tela não existe', { status: 404 });
    return new Response(arte.buffer, {
      headers: {
        'Content-Type': arte.tipo,
        'Content-Length': String(arte.buffer.length),
        'Cache-Control': 'public, max-age=86400, s-maxage=604800, immutable',
      },
    });
  } catch (err) {
    console.error('❌ Erro ao gerar arte do réveillon:', err);
    return new Response('Erro ao gerar a imagem', { status: 500 });
  }
}
