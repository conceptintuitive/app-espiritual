import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { Resend } from 'resend';
import { dadosInscricaoValidos, inscreverParceira, tokenAprovacaoParceira } from '@/lib/parceiras';
import { montarEmailNovaInscricao } from '@/lib/parceirasEmail';
import { getBaseUrl } from '@/lib/baseUrl';

export const runtime = 'nodejs';

// POST /api/parceiras/inscrever — formulário público de /parceiras. Grava a
// inscrição como status='pendente' (lib/parceiras.js) e manda pra Bianca um
// e-mail com os dados + Aprovar/Recusar (app/admin/parceiras/decidir, links
// assinados que só confirmam na página — nunca no clique em si, pra um robô
// de e-mail que pré-carrega link não decidir nada). Validação server-side é
// a que vale; a do formulário é só pra feedback rápido.
const EMAIL_BIANCA = 'conceptintuitive@gmail.com';

export async function POST(request) {
  const body = await request.json().catch(() => null);
  const dados = dadosInscricaoValidos(body);
  if (dados?.erro) return NextResponse.json({ error: dados.erro }, { status: 400 });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !supabaseKey) return NextResponse.json({ error: 'Variáveis do Supabase ausentes' }, { status: 500 });
  const sb = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });

  const r = await inscreverParceira(sb, dados);
  if (!r.ok) {
    if (r.detalhe?.includes('does not exist')) {
      return NextResponse.json({ error: 'Rode a migração 0037/0038 do programa de parceiras.' }, { status: 503 });
    }
    return NextResponse.json({ error: r.erro }, { status: /já está/.test(r.erro || '') ? 409 : 500 });
  }

  // E-mail pra Bianca com Aprovar/Recusar (best effort — a inscrição já foi
  // gravada; sem o e-mail, ela ainda pode aprovar direto no Table Editor).
  if (process.env.RESEND_API_KEY) {
    try {
      const base = getBaseUrl();
      const resend = new Resend(process.env.RESEND_API_KEY);
      const msg = montarEmailNovaInscricao({
        ...dados,
        linkAprovar: `${base}/admin/parceiras/decidir?t=${encodeURIComponent(tokenAprovacaoParceira(dados.codigo, 'aprovar'))}`,
        linkRecusar: `${base}/admin/parceiras/decidir?t=${encodeURIComponent(tokenAprovacaoParceira(dados.codigo, 'recusar'))}`,
      });
      const { error } = await resend.emails.send({ from: 'acesso@intuitiveconcept.com.br', to: EMAIL_BIANCA, subject: msg.subject, html: msg.html, text: msg.text });
      if (error) console.error('[parceiras] e-mail de nova inscrição', error.message);
    } catch (e) {
      console.error('[parceiras] e-mail de nova inscrição', e?.message);
    }
  }

  return NextResponse.json({ ok: true });
}
