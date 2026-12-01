// POST /api/social/reveillon/reel/pronto (Bearer CRON_SECRET) { caminho }
// Chamado por scripts/reels/gerar-reveillon.mjs depois de subir o MP4 no
// Supabase Storage: marca reveillon_reel.video_caminho. A publicação em si
// é outro passo (GET /api/social/reveillon/reel/publicar, 10/12).

import { createClient } from '@supabase/supabase-js';
import { marcarReveillonReelPronto } from '@/lib/socialServidor';

export const runtime = 'nodejs';

export async function POST(request) {
  const auth = request.headers.get('authorization') || '';
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) return new Response('Não autorizado', { status: 401 });

  const { caminho } = await request.json().catch(() => ({}));
  if (!caminho) return Response.json({ error: 'caminho é obrigatório' }, { status: 400 });

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  try {
    const r = await marcarReveillonReelPronto({ supabase, caminho });
    return Response.json(r);
  } catch (err) {
    return Response.json({ error: String(err?.message || err) }, { status: 500 });
  }
}
