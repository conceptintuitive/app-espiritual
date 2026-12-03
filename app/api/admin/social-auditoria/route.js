import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { ultimosDias, relatorioMarkdown } from '@/lib/socialAuditoria';

export const runtime = 'nodejs';

// Auditoria retroativa dos posts sociais dos últimos N dias (regras de
// clareza, dez/2026 — ver lib/socialAuditoria.js):
//   GET /api/admin/social-auditoria?secret=CRON_SECRET[&dias=14]
// Devolve um .md pra baixar com o texto de cada tela/legenda publicada e os
// problemas que a checagem de hoje encontraria. Só leitura, nunca reescreve
// nada. Protegida por CRON_SECRET, como as outras rotas de admin do projeto.

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const cronSecret = process.env.CRON_SECRET;
  const provided = searchParams.get('secret');
  if (!cronSecret || provided !== cronSecret) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !supabaseKey) return NextResponse.json({ error: 'Variáveis do Supabase ausentes' }, { status: 500 });
  const supabase = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });

  const dias = Math.min(60, Math.max(1, Number(searchParams.get('dias')) || 14));
  const janela = ultimosDias(undefined, dias);

  const { data, error } = await supabase.from('social_conteudos')
    .select('data, tema, indice, item, conteudo')
    .gte('data', janela[janela.length - 1]).lte('data', janela[0]);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const md = relatorioMarkdown(data || []);
  return new NextResponse(md, {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Content-Disposition': `attachment; filename="auditoria-social-${dias}-dias.md"`,
      'Cache-Control': 'no-store',
    },
  });
}
