import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { precoManualComParceira } from '@/lib/parceiras';
import { precoManualComCampanha2027PorId } from '@/lib/campanha2027Email';
import { precoManualComSequenciaPorId } from '@/lib/sequenciaMapa';
import { precoManualComIndicacaoPorId } from '@/lib/indicacao';
import { emailValido } from '@/lib/emailValidacao';
import { salvarAtribuicao } from '@/lib/ga4';
import { getBaseUrl } from '@/lib/baseUrl';
import { bonusDoPedido, chaveValida, corpoPagamentoPix, criarPix } from '@/lib/pixManual';

export const runtime = 'nodejs';

// POST /api/pix-manual — Pix do Manual na própria página do /resultado
// (lib/pixManual.js). Mesmo pedido e mesmas validações do checkout de cartão
// (app/api/criar-checkout-mp): preço de lib/preco.js, combo, presente, e-mail
// inválido devolve { error: 'email_invalido' } pro modal de correção, e a
// atribuição do Google Ads. A liberação é a de sempre (webhook-mp +
// /api/confirmar-pagamento-mp → lib/mpPagamentoManual.js).
// Body: { analiseId, chave, incluirTier2?, presenteEmail?, presenteDe?, emailCorrigido?, atribuicao? }
export async function POST(request) {
  const mpToken = process.env.MP_ACCESS_TOKEN;
  if (!mpToken) return NextResponse.json({ error: 'Missing MP_ACCESS_TOKEN' }, { status: 500 });
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

  const body = await request.json().catch(() => null);
  const analiseId = body?.analiseId;
  if (!analiseId) return NextResponse.json({ error: 'ID da análise é obrigatório' }, { status: 400 });
  if (!chaveValida(body?.chave)) return NextResponse.json({ error: 'Pedido inválido' }, { status: 400 });

  const presenteEmail = String(body?.presenteEmail || '').trim();
  const presenteDe = String(body?.presenteDe || '').trim();
  if (presenteEmail && !emailValido(presenteEmail)) return NextResponse.json({ error: 'Email de presente inválido' }, { status: 400 });
  const emailCorrigido = String(body?.emailCorrigido || '').trim();
  if (emailCorrigido && !emailValido(emailCorrigido)) {
    return NextResponse.json({ error: 'email_invalido', mensagem: 'Esse e-mail também não parece válido. Confira e tente de novo.' }, { status: 400 });
  }

  try {
    const { data: analise, error } = await supabase.from('analises').select('id, nome, email, payment_status, created_at').eq('id', analiseId).single();
    if (error || !analise) return NextResponse.json({ error: 'Análise não encontrada' }, { status: 404 });
    if (analise.payment_status === 'paid') return NextResponse.json({ error: 'Esta análise já foi paga' }, { status: 400 });

    let email = analise.email;
    if (emailCorrigido) {
      email = emailCorrigido;
      const { error: e } = await supabase.from('analises').update({ email: emailCorrigido, updated_at: new Date().toISOString() }).eq('id', analiseId);
      if (e) return NextResponse.json({ error: 'Erro ao atualizar e-mail' }, { status: 500 });
    } else if (!emailValido(email)) {
      return NextResponse.json({
        error: 'email_invalido',
        mensagem: `O e-mail salvo (${email || 'em branco'}) parece inválido. Confirme ou corrija abaixo pra continuar.`,
        emailAtual: email || '',
      }, { status: 400 });
    }

    // Mesmo preço especial de parceira dos outros 2 checkouts (lib/parceiras.js) —
    // nunca cobra diferente do que o /resultado mostrou. Sem parceira, 72h de
    // R$27 garantido se recebeu o e-mail da campanha "Comece 2027 com o seu
    // Manual" (lib/campanha2027Email.js), ou 48h se recebeu o e-mail do dia 6
    // da sequência de quem fez o mapa e não comprou (lib/sequenciaMapa.js), ou
    // R$17 por 7 dias se esta análise indicou alguém que fez o próprio mapa
    // (lib/indicacao.js, atrás da flag INDICACAO).
    const { preco: precoBase, parceira } = await precoManualComParceira(supabase, analise);
    const campanha2027 = parceira ? { ativa: false } : await precoManualComCampanha2027PorId(supabase, analise);
    const sequencia = (parceira || campanha2027.ativa) ? { ativa: false } : await precoManualComSequenciaPorId(supabase, analise);
    const indicacao = (parceira || campanha2027.ativa || sequencia.ativa) ? { ativa: false } : await precoManualComIndicacaoPorId(supabase, analise);
    const precoManual = campanha2027.ativa ? campanha2027.preco : (sequencia.ativa ? sequencia.preco : (indicacao.ativa ? indicacao.preco : precoBase));
    const corpo = corpoPagamentoPix({
      analise, email, precoManual, bonus: bonusDoPedido(body), baseUrl: getBaseUrl(),
    });
    if (parceira) corpo.metadata.parceira_codigo = parceira.codigo;
    const pix = await criarPix({ token: mpToken, corpo, chave: body.chave });

    // Pix abandonado (lib/pixAbandonado.js, migração 0047, opcional): grava
    // quando e qual Pix foi gerado, pro e-mail de 1h depois sem pagar. Best
    // effort, em call própria — nunca pode derrubar a criação do Pix (já
    // concluída acima) se a migração ainda não rodou.
    const { error: pixTrackingErr } = await supabase.from('analises').update({
      pix_gerado_em: new Date().toISOString(),
      pix_payment_id: pix.paymentId,
    }).eq('id', analiseId);
    if (pixTrackingErr) console.error('⚠️ pix-manual: pix_gerado_em/pix_payment_id', pixTrackingErr.message);

    // Igual ao checkout de cartão: presente pronto pro e-mail de acesso, e
    // IP/navegador pro Purchase da Meta (best effort, colunas antigas).
    if (presenteEmail) {
      await supabase.from('analises').update({ presente_email: presenteEmail, presente_de: presenteDe || null, updated_at: new Date().toISOString() }).eq('id', analiseId);
    }
    const { error: trackingErr } = await supabase.from('analises').update({
      checkout_ip: request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null,
      checkout_user_agent: request.headers.get('user-agent') || null,
    }).eq('id', analiseId);
    if (trackingErr) console.error('⚠️ pix-manual: checkout_ip/user_agent', trackingErr.message);
    if (body?.atribuicao) await salvarAtribuicao(supabase, analiseId, body.atribuicao);

    return NextResponse.json(pix);
  } catch (e) {
    console.error('❌ pix-manual:', e?.message || e);
    return NextResponse.json({ error: 'Não conseguimos gerar o Pix agora', details: String(e?.message || e).slice(0, 200) }, { status: 502 });
  }
}
