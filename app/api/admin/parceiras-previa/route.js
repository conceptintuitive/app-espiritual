import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { relatorioParceiras } from '@/lib/parceiras';
import { getBaseUrl } from '@/lib/baseUrl';
import { diaBrasilia } from '@/lib/quizEtapas';

export const runtime = 'nodejs';

// Relatório das parceiras (influenciadoras), por mês:
//   GET /api/admin/parceiras-previa?secret=CRON_SECRET
//     → mês corrente: visitas, quizzes, vendas, valor vendido e comissão a
//       pagar de cada parceira cadastrada em `parceiras` (migração 0037)
//   ...&mes=2026-11
//     → outro mês (AAAA-MM)
// Protegida por CRON_SECRET, como as outras rotas de admin do projeto.
// Cadastro/edição das parceiras: direto no Table Editor do Supabase
// (tabela `parceiras`: codigo, nome, pix, comissao_pct, status) ou pela
// inscrição em /parceiras (status nasce 'pendente', aprovação por e-mail).

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const cronSecret = process.env.CRON_SECRET;
  const provided = searchParams.get('secret');
  if (!cronSecret || provided !== cronSecret) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !supabaseKey) return NextResponse.json({ error: 'Variáveis do Supabase ausentes' }, { status: 500 });
  const supabase = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });

  const mes = /^\d{4}-\d{2}$/.test(searchParams.get('mes') || '') ? searchParams.get('mes') : diaBrasilia().slice(0, 7);
  const base = getBaseUrl();

  const { linhas, avisos } = await relatorioParceiras({ supabase, mes });

  return NextResponse.json({
    mes,
    parceiras: linhas.map((p) => ({ ...p, link: `${base}/p/${p.codigo}` })),
    totalComissao: Math.round(linhas.reduce((s, p) => s + p.comissao, 0) * 100) / 100,
    totalValorVendido: Math.round(linhas.reduce((s, p) => s + p.valorVendido, 0) * 100) / 100,
    avisos: avisos.length ? avisos : undefined,
  });
}
