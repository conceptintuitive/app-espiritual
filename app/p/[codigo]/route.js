// /p/<codigo> — link curto de parceira (influenciadora). Redireciona pro
// quiz com a UTM da campanha (utm_source=parceira&utm_campaign=<codigo>): o
// resto do site já sabe guardar isso (CapturaAtribuicao) e gravar na análise
// (atribuicao, migração 0023) — é daí que vem o desconto no checkout
// (lib/parceiras.js#precoManualComParceira) e a contagem de quizzes/vendas da
// prévia (app/api/admin/parceiras-previa). Código inválido, parceira não
// encontrada ou inativa → manda pra home sem UTM, sem quebrar a visita.
//
// Sem cache (nunca Cache-Control): precisa executar em TODO clique pra contar
// a visita (parceiras_visitas) — um redirect cacheado pela CDN faria os
// cliques seguintes nem chegarem a este código, subcontando parceiras
// populares. A visita é gravada em after() (não atrasa o redirect).
import { NextResponse, after } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { buscarParceira, registrarVisitaParceira, linkQuiz, normalizarCodigo } from '@/lib/parceiras';
import { getBaseUrl } from '@/lib/baseUrl';

export const runtime = 'nodejs';

export async function GET(request, { params }) {
  const base = getBaseUrl();
  const { codigo: codigoBruto } = await params;
  const codigo = normalizarCodigo(codigoBruto);
  if (!codigo) return NextResponse.redirect(base, 307);

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !supabaseKey) return NextResponse.redirect(base, 307);
  const sb = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });

  const parceira = await buscarParceira(sb, codigo);
  if (!parceira) return NextResponse.redirect(base, 307);

  after(() => registrarVisitaParceira(sb, codigo));
  return NextResponse.redirect(linkQuiz(base, codigo), 307);
}
