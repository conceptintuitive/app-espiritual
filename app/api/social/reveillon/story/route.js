// GET /api/social/reveillon/story?secret=CRON_SECRET
// Publica o Story lembrete do Réveillon (28/12/2026) no Instagram. Chamado 1x
// pelo GitHub Actions (cron do dia, ver .github/workflows/reveillon-2027.yml)
// — idempotente.

import { createClient } from '@supabase/supabase-js';
import { publicarStoryReveillonLembrete } from '@/lib/socialServidor';

export const runtime = 'nodejs';
export const maxDuration = 30;

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  if (searchParams.get('secret') !== process.env.CRON_SECRET) return new Response('Não autorizado', { status: 401 });

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || `https://${process.env.VERCEL_URL}` || 'http://localhost:3000';
  const r = await publicarStoryReveillonLembrete({ supabase, baseUrl });
  return Response.json(r);
}
