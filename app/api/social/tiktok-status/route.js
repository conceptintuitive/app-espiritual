// Consulta o status real de um envio de vídeo/foto pro TikTok, sem postar
// nada — pra descobrir por que um post com social_posts.status='ok' (o
// TikTok aceitou o upload) não apareceu de verdade na caixa de entrada do
// app: o aceite do upload é só o início, o processamento é assíncrono
// (fetchPublishStatus, lib/tiktokContentPosting.js), e pode terminar em
// FAILED com um fail_reason mesmo depois do upload ter dado certo.
//
//   GET /api/social/tiktok-status?secret=CRON_SECRET&data=2026-12-12[&tipo=reels]
//
// `tipo` é o mesmo de social_posts.tipo pra rede tiktok (padrão "reels";
// outros valores existentes: "reveillon_reels", "feed", "reveillon_feed").
// Usa social_posts.externo_id (gravado a partir de dez/2026 — bug achado
// pela Bianca, ver lib/socialServidor.js) ou, se faltar, post_id (gravado
// desde sempre; linhas de antes da correção só têm este).
import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { dataValida } from '@/lib/social';
import { tokenTikTok } from '@/lib/socialServidor';
import { fetchPublishStatus, explicacaoFailReason } from '@/lib/tiktokContentPosting';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  const cronSecret = process.env.CRON_SECRET;
  const { searchParams } = new URL(request.url);
  const provided = searchParams.get('secret') || (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!cronSecret || provided !== cronSecret) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

  const data = searchParams.get('data');
  if (!dataValida(data)) return NextResponse.json({ error: 'data inválida (use AAAA-MM-DD)' }, { status: 400 });
  const tipo = searchParams.get('tipo') || 'reels';

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !supabaseKey) return NextResponse.json({ error: 'Variáveis do Supabase ausentes' }, { status: 500 });
  const supabase = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });

  const { data: linha, error } = await supabase.from('social_posts')
    .select('status, post_id, externo_id, erro, tentativas, updated_at')
    .eq('data', data).eq('rede', 'tiktok').eq('tipo', tipo).maybeSingle();
  if (error) return NextResponse.json({ error: `social_posts: ${error.message}` }, { status: 500 });
  if (!linha) return NextResponse.json({ error: `Nenhuma linha em social_posts pra data=${data} rede=tiktok tipo=${tipo}` }, { status: 404 });

  const publishId = linha.externo_id || linha.post_id;
  if (!publishId) return NextResponse.json({ social_posts: linha, error: 'Essa linha não tem post_id nem externo_id pra consultar.' }, { status: 409 });

  try {
    const accessToken = await tokenTikTok();
    const tiktok = await fetchPublishStatus({ accessToken, publishId });
    return NextResponse.json({
      social_posts: linha,
      publish_id_consultado: publishId,
      tiktok_status: tiktok,
      fail_reason_explicacao: explicacaoFailReason(tiktok?.fail_reason),
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    return NextResponse.json({ social_posts: linha, publish_id_consultado: publishId, error: err.message }, { status: 502 });
  }
}
