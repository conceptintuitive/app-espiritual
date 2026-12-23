// POST /api/social/reels/publicar   { data, caminho, narrado?, remotion?, interativo?, mapa?, caminhoTikTok?, semTikTok? }   (Authorization: Bearer CRON_SECRET)
// caminhoTikTok: o vídeo cortado antes da chamada falada (lá não tem bot), que
// vai pro TikTok no lugar do do Instagram; semTikTok: o corte falhou, o TikTok
// fica sem o vídeo hoje.
// narrado: true = o vídeo é o narrado; a legenda vem do roteiro (social_reels_narrados).
// remotion: true = o vídeo é o do Remotion (Fase 2); legendas do roteiro
// (social_reels_remotion), sem a chamada fixa, link na bio 1 a cada 3 dias.
// interativo: 'carta'|'pausa'|'numero' = o vídeo é o interativo; a legenda pede
// o comentário e o Reels fica marcado pro bot responder "1/2/3" e "1–9".
// mapa: 'numero:7'|'signo:Câncer' = o vídeo é o "Por dentro do seu mapa"; a
// legenda é a do formato (lib/reelsMapa.js), com a contagem real de mapas.
// mapaVivo: '<uuid>' = o vídeo é o "Mapa ao vivo" (lib/reelsMapaVivo.js,
// gravação real do site); legenda fixa, sem bot. Nunca vai pro TikTok.
// numerosSituacoes: true = o vídeo é "Cada número quando…" (lib/reelsNumerosSituacoes.js);
// a legenda é a da situação da semana. Nunca vai pro TikTok.
// lua: true = o vídeo é "Lua Cheia/Nova" (lib/reelsLua.js); a legenda é a do
// roteiro do dia (astronomia real). Nunca vai pro TikTok.
// comentario: { dia, mes } = o vídeo é "Respondendo comentário"
// (lib/reelsComentario.js); a legenda pede o dia/mês e o Reels fica marcado
// pro bot responder com o anjo da guarda + o signo (comentaFeed
// 'comentario_data'). Nunca o texto/usuário/ano do comentário original.
// Nunca vai pro TikTok.
// O workflow do GitHub subiu o MP4 no bucket: cria o Reels no Instagram com a
// URL pública do vídeo (share_to_feed). Responde assim que o Instagram aceita
// o vídeo; a publicação, que sai quando o Instagram termina de processar, é
// feita em segundo plano (after) e, se demorar, pelo cron da hora.
import { NextResponse, after } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { dataValida } from '@/lib/social';
import { publicarReelsDoArquivo, avancarReels } from '@/lib/socialServidor';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function POST(request) {
  const segredo = process.env.CRON_SECRET;
  const enviado = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!segredo || enviado !== segredo) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  if (!dataValida(body.data)) return NextResponse.json({ error: 'data inválida' }, { status: 400 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return NextResponse.json({ error: 'Supabase não configurado' }, { status: 500 });
  const supabase = createClient(url, key, { auth: { persistSession: false } });

  try {
    const r = await publicarReelsDoArquivo({
      supabase, data: body.data, caminho: body.caminho, narrado: body.narrado === true, remotion: body.remotion === true,
      interativo: typeof body.interativo === 'string' ? body.interativo : null, mapa: typeof body.mapa === 'string' ? body.mapa : null,
      mapaVivo: typeof body.mapaVivo === 'string' ? body.mapaVivo : null,
      numerosSituacoes: body.numerosSituacoes === true, lua: body.lua === true,
      comentario: body.comentario && Number.isInteger(body.comentario.dia) && Number.isInteger(body.comentario.mes) ? body.comentario : null,
      caminhoTikTok: typeof body.caminhoTikTok === 'string' ? body.caminhoTikTok : null, semTikTok: body.semTikTok === true,
    });
    if (r.ok) after(() => avancarReels({ supabase, esperarMs: 240000 }).catch((e) => console.error('❌ reels/avançar:', e.message)));
    return NextResponse.json(r);
  } catch (err) {
    console.error('❌ reels/publicar:', err.message);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
