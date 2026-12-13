// GET /api/stats → { count }: mapas feitos no site (prova social real, sem os
// de teste; lib/mapasFeitos.js). Usado pela home ("Mais de 1.700 mapas
// feitos", perto do 1º botão) e pela oferta do /resultado. Cache de 1h na CDN:
// a home é a página dos anúncios e não precisa contar a tabela a cada visita.
// Sem número (falha ou sem Supabase), count: null e quem mostra esconde a frase.
import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { contarMapasFeitos } from '@/lib/mapasFeitos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CACHE = { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' };

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return NextResponse.json({ count: null });
  const supabase = createClient(url, key, { auth: { persistSession: false } });
  const count = await contarMapasFeitos(supabase);
  if (count == null) console.error('❌ /api/stats: contagem indisponível');
  return NextResponse.json({ count }, { headers: count == null ? {} : CACHE });
}
