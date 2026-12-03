import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { Resend } from 'resend';
import { dadosDoTokenAprovacao, aprovarParceira, recusarParceira, concederManualCortesiaRetroativa, tokenPainelParceira, linkQuiz } from '@/lib/parceiras';
import { montarEmailAprovada } from '@/lib/parceirasEmail';
import { getBaseUrl } from '@/lib/baseUrl';

export const runtime = 'nodejs';

// POST /api/admin/parceiras/decidir — o formulário da página de confirmação
// (app/admin/parceiras/decidir). Único jeito de aprovar/recusar de verdade
// (o GET da página só mostra, nunca decide). Aprovada: manda pra ela o
// e-mail com o link /p/<codigo> e o do painel.
export async function POST(request) {
  const form = await request.formData().catch(() => null);
  const t = String(form?.get('t') || '');
  const dados = dadosDoTokenAprovacao(t);
  const volta = new URL('/admin/parceiras/decidir', request.url);
  volta.searchParams.set('t', t);
  if (!dados) return NextResponse.redirect(volta, 303);

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !supabaseKey) return NextResponse.redirect(volta, 303);
  const sb = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });

  if (dados.acao === 'aprovar') {
    const parceira = await aprovarParceira(sb, dados.codigo);
    if (parceira?.email) {
      // Se ela já tinha feito o próprio quiz antes de ser aprovada, libera
      // essa análise agora. Best effort — nunca atrapalha a aprovação.
      try {
        await concederManualCortesiaRetroativa(sb, parceira.email);
      } catch (e) {
        console.error('[parceiras] cortesia retroativa', e?.message);
      }
    }
    if (parceira?.email && process.env.RESEND_API_KEY) {
      try {
        const base = getBaseUrl();
        const resend = new Resend(process.env.RESEND_API_KEY);
        const msg = montarEmailAprovada({
          nome: parceira.nome,
          linkParceira: linkQuiz(base, dados.codigo),
          linkPainel: `${base}/parceira/${dados.codigo}?t=${encodeURIComponent(tokenPainelParceira(dados.codigo))}`,
        });
        const { error } = await resend.emails.send({ from: 'acesso@intuitiveconcept.com.br', to: parceira.email, subject: msg.subject, html: msg.html, text: msg.text });
        if (error) console.error('[parceiras] e-mail de aprovação', error.message);
      } catch (e) {
        console.error('[parceiras] e-mail de aprovação', e?.message);
      }
    }
  } else {
    await recusarParceira(sb, dados.codigo);
  }

  volta.searchParams.set('feito', '1');
  return NextResponse.redirect(volta, 303);
}
