// GET /api/social/reveillon/reel/publicar?secret=CRON_SECRET
// Publica o Reel de Réveillon (10/12/2026) no Instagram e no TikTok, a
// partir do vídeo já renderizado dias antes (ver scripts/reels/gerar-reveillon.mjs
// e app/api/social/reveillon/reel/trabalho). Não renderiza nada aqui.

import { createClient } from '@supabase/supabase-js';
import { publicarReveillonReel } from '@/lib/socialServidor';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  if (searchParams.get('secret') !== process.env.CRON_SECRET) return new Response('Não autorizado', { status: 401 });

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || `https://${process.env.VERCEL_URL}` || 'http://localhost:3000';
  const r = await publicarReveillonReel({ supabase, baseUrl });
  return Response.json(r);
}
