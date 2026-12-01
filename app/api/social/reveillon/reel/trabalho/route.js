// GET /api/social/reveillon/reel/trabalho (Bearer CRON_SECRET)
// Chamado por scripts/reels/gerar-reveillon.mjs (GitHub Actions, dias antes
// do 10/12): gera a narração (1x, ElevenLabs) se ainda não tiver, e devolve
// a página assinada + a URL de upload assinada do Supabase Storage.

import { createClient } from '@supabase/supabase-js';
import { trabalhoReveillonReel } from '@/lib/socialServidor';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function GET(request) {
  const auth = request.headers.get('authorization') || '';
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) return new Response('Não autorizado', { status: 401 });

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || `https://${process.env.VERCEL_URL}` || 'http://localhost:3000';
  try {
    const r = await trabalhoReveillonReel({ supabase, baseUrl, segredo: process.env.CRON_SECRET });
    return Response.json(r);
  } catch (err) {
    return Response.json({ error: String(err?.message || err) }, { status: 500 });
  }
}
