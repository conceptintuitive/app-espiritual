// GET /api/social/reveillon/carrossel?secret=CRON_SECRET
// Publica o carrossel especial de Réveillon (13/12/2026) no Instagram e no
// TikTok. Chamado 1x pelo GitHub Actions (cron do dia 13/12, ver
// .github/workflows/reveillon-2027.yml) — idempotente, então chamar de novo
// (ou a repescagem do cron) não publica 2x.

import { createClient } from '@supabase/supabase-js';
import { publicarCarrosselReveillon } from '@/lib/socialServidor';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  if (searchParams.get('secret') !== process.env.CRON_SECRET) return new Response('Não autorizado', { status: 401 });

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || `https://${process.env.VERCEL_URL}` || 'http://localhost:3000';
  const r = await publicarCarrosselReveillon({ supabase, baseUrl });
  return Response.json(r);
}
