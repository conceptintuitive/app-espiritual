// lib/pixAbandonado.js — e-mail de Pix abandonado (dez/2026): quem gerou um
// Pix pro Manual do seu Mapa (POST /api/pix-manual) e não pagou recebe, 1h
// depois, um convite pra tentar de novo. O Pix em si vence em 30 min
// (lib/pixManual.js#PIX_MINUTOS), então na hora do e-mail o código já não
// vale mais — o link leva direto pro botão de comprar do /resultado/[id]
// (#comprar), que gera um Pix novo ou oferece cartão; não tenta reaproveitar
// o código antigo. Prioridade alta no cron de lembretes (ver lib/envioCota.js,
// RESERVA_PRIORIDADES_ALTAS): roda antes dos lembretes 1h/24h.
//
// Trava: `pix_abandonado_email_em` — 1 e-mail por análise, mesmo que a
// pessoa gere outro Pix depois (não é régua recorrente, é um toque só).
// `pix_gerado_em`/`pix_payment_id` são gravados por app/api/pix-manual/route.js
// a cada Pix criado. Migração 0047_pix_abandonado.sql, opcional: sem ela o
// lote pula (42703). Visual igual aos e-mails do Seu Dia/campanhas: reusa
// moldura/botao de lib/seuDiaEmail.js.

import { moldura, botao } from './seuDiaEmail.js';

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Janela do lote: Pix gerados entre 55 e 70 min atrás (mesma folga de 15 min
// do lote1h em app/api/cron/lembretes/route.js, pra cobrir o intervalo entre
// execuções do cron).
export const JANELA_DESDE_MIN = 55;
export const JANELA_ATE_MIN = 70;

/**
 * @param {{ nome?: string|null, link: string, descadastro: string }} p
 */
export function montarEmailPixAbandonado({ nome, link, descadastro }) {
  const primeiroNome = String(nome || '').trim().split(/\s+/)[0] || '';
  const subject = primeiroNome ? `${primeiroNome}, seu Pix não caiu` : 'Seu Pix não caiu';
  const ola = primeiroNome ? `${esc(primeiroNome)}, ` : '';

  const html = moldura({
    motivo: 'Você recebe este e-mail porque gerou um Pix pra desbloquear o Manual do seu Mapa.',
    descadastro,
    conteudo: `
    <p style="margin:0 0 10px;font-family:'Courier New',monospace;font-size:11px;letter-spacing:.24em;text-transform:uppercase;color:#f2c77b">Pix não concluído</p>
    <h1 style="margin:0 0 14px;font-weight:400;font-size:34px;line-height:1.1;color:#f3e9da">${ola}seu Pix não caiu</h1>
    <p style="margin:0 0 22px;font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:#d9cbb8">O código que você gerou já venceu, mas o Manual do seu Mapa continua esperando. É só voltar e gerar um Pix novo, ou pagar no cartão.</p>
    ${botao(link, 'Voltar e pagar')}`,
  });

  const text = `${ola}seu Pix não caiu.\n\nO código que você gerou já venceu, mas o Manual do seu Mapa continua esperando. É só voltar e gerar um Pix novo, ou pagar no cartão: ${link}\n\nNão quer mais receber? ${descadastro}`;

  return { subject, html, text };
}

/**
 * Lote do cron de lembretes: manda o e-mail pras análises com Pix gerado há
 * 55-70 min, ainda sem pagar, sem e-mail anterior desta régua. Mesmo padrão
 * de app/api/cron/lembretes/route.js#processarLote: 1 e-mail por análise
 * (não agrupa por e-mail — o link leva pra ESTA análise/Pix específica).
 */
export async function processarLotePixAbandonado({ supabase, resend, baseUrl, agora = Date.now(), limite = 100 }) {
  if (limite <= 0) return { candidatos: 0, enviados: 0, motivo: 'sem orçamento hoje' };
  const desde = new Date(agora - JANELA_ATE_MIN * 60_000).toISOString();
  const ate = new Date(agora - JANELA_DESDE_MIN * 60_000).toISOString();

  const { data, error } = await supabase
    .from('analises')
    .select('id, nome, email, pix_gerado_em')
    .neq('payment_status', 'paid')
    .not('pix_gerado_em', 'is', null)
    .is('pix_abandonado_email_em', null)
    .not('email', 'is', null)
    .or('unsubscribed.is.null,unsubscribed.eq.false')
    .gte('pix_gerado_em', desde)
    .lte('pix_gerado_em', ate)
    .limit(limite);

  if (error) {
    if (error.code === '42703') return { pulado: true, motivo: 'migração 0047' };
    throw error;
  }

  let enviados = 0;
  for (const row of data || []) {
    const link = `${baseUrl}/resultado/${row.id}#comprar`;
    const descadastro = `${baseUrl}/api/unsubscribe?id=${row.id}`;
    const { subject, html, text } = montarEmailPixAbandonado({ nome: row.nome, link, descadastro });

    try {
      const { error: errEnvio } = await resend.emails.send({ from: 'acesso@intuitiveconcept.com.br', to: row.email, subject, html, text });
      if (errEnvio) throw new Error(errEnvio.message);
      await supabase.from('analises').update({ pix_abandonado_email_em: new Date().toISOString() }).eq('id', row.id);
      enviados += 1;
    } catch (sendError) {
      console.error('[pixAbandonado] envio', row.id, sendError?.message || sendError);
    }
  }

  return { candidatos: data?.length || 0, enviados };
}
