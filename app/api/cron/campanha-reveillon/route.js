import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { Resend } from 'resend';
import { calcularAnoPessoal } from '@/lib/calculos';
import { getBaseUrl } from '@/lib/baseUrl';
import { tokenDescadastro } from '@/lib/seuDiaServidor';
import {
  DATA_INICIO_CAMPANHA, DATA_FIM_CAMPANHA, combinarCandidatos,
  linkCalculadora, ganchoManual, montarEmailReveillonCor,
} from '@/lib/campanhaReveillonEmail';
import { COTA_RESEND_DIA, FOLGA_DIARIA, RESERVA_PRIORIDADES_ALTAS, contarEnviadosHoje } from '@/lib/envioCota';
import { diaBrasilia } from '@/lib/quizEtapas';

export const runtime = 'nodejs';
export const maxDuration = 300;

// Campanha única "Cor do Réveillon 2027" (dez/2026), pra toda a base (quiz +
// Seu Dia) que aceita e-mail e não se descadastrou. Detalhes e a conta antes
// de ligar: app/api/admin/campanha-reveillon-previa/route.js.
//
//   GET /api/cron/campanha-reveillon?secret=CRON_SECRET
//
// Desligada por padrão (CAMPANHA_REVEILLON_EMAIL precisa ser "on" — mesmo
// padrão de SOCIAL_AUTOMACAO/SOCIAL_FRASE_DO_DIA) e só manda entre
// DATA_INICIO_CAMPANHA e DATA_FIM_CAMPANHA (depois disso para, mesmo sem
// terminar a base). O orçamento vem de `contarEnviadosHoje` (lib/envioCota.js,
// contagem central de tudo que o site manda por Resend — ver a prioridade
// completa no cabeçalho de lá): esta campanha fica atrás de Seu Dia, de quem
// já paga e dos lembretes 1h/24h, e à frente só de Mês Pessoal e nutrição.
// Como a contagem é feita na hora (consulta ao banco, não um número fixo), a
// ordem de agendamento externa (cron-job.org) ainda importa: rode esta
// campanha DEPOIS do cron do Seu Dia e do cron de lembretes, senão eles ainda
// não gravaram o que vão mandar hoje e esta campanha pode achar que sobra
// mais orçamento do que sobra de verdade. A nutrição quinzenal fica pausada
// por completo nessa janela, nunca brigando pela cota
// (app/api/cron/lembretes/route.js#processarLoteLeadsSemanal).
//
// Idempotente: cada envio reserva reveillon2027_email_em (UPDATE condicional
// IS NULL) antes de mandar, nas duas tabelas de uma vez — quem tiver linha
// nas duas fica marcado nas duas. Falhou o envio, desfaz a reserva.

const FROM = 'Intuitive Concept <acesso@intuitiveconcept.com.br>';
const LOTE = 100;

async function lerTudo(consulta) {
  const out = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await consulta().range(de, de + 999);
    if (error) throw error;
    out.push(...(data || []));
    if (!data || data.length < 1000) return out;
  }
}

async function reservar(sb, email, agoraIso) {
  const [a, p] = await Promise.all([
    sb.from('analises').update({ reveillon2027_email_em: agoraIso }).eq('email', email).is('reveillon2027_email_em', null).select('id'),
    sb.from('seu_dia_perfis').update({ reveillon2027_email_em: agoraIso }).eq('email', email).is('reveillon2027_email_em', null).select('email'),
  ]);
  if (a.error && a.error.code !== '42703') console.error('[cron/campanha-reveillon] reservar analises', a.error.message);
  if (p.error && p.error.code !== '42703') console.error('[cron/campanha-reveillon] reservar perfil', p.error.message);
  return (!a.error && a.data?.length > 0) || (!p.error && p.data?.length > 0);
}

async function desfazer(sb, email) {
  await Promise.allSettled([
    sb.from('analises').update({ reveillon2027_email_em: null }).eq('email', email),
    sb.from('seu_dia_perfis').update({ reveillon2027_email_em: null }).eq('email', email),
  ]);
}

async function handler(request) {
  const cronSecret = process.env.CRON_SECRET;
  const { searchParams } = new URL(request.url);
  const provided = searchParams.get('secret') || (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!cronSecret || provided !== cronSecret) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

  if (process.env.CAMPANHA_REVEILLON_EMAIL !== 'on') {
    return NextResponse.json({ ok: false, motivo: 'Desligada (CAMPANHA_REVEILLON_EMAIL != "on")' });
  }
  const hoje = diaBrasilia();
  if (hoje < DATA_INICIO_CAMPANHA) {
    return NextResponse.json({ ok: false, motivo: `Ainda não chegou ${DATA_INICIO_CAMPANHA}`, hoje });
  }
  if (hoje > DATA_FIM_CAMPANHA) {
    return NextResponse.json({ ok: false, motivo: `Campanha encerrada em ${DATA_FIM_CAMPANHA} (parou nessa data mesmo sem terminar a base)`, hoje });
  }
  if (!process.env.RESEND_API_KEY) return NextResponse.json({ error: 'RESEND_API_KEY ausente' }, { status: 503 });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !supabaseKey) return NextResponse.json({ error: 'Variáveis do Supabase ausentes' }, { status: 500 });
  const sb = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });
  const base = getBaseUrl();

  let analises;
  let perfis;
  try {
    analises = await lerTudo(() => sb.from('analises')
      .select('id, email, nome, data_nascimento, created_at, payment_status')
      .not('email', 'is', null).not('data_nascimento', 'is', null)
      .or('unsubscribed.is.null,unsubscribed.eq.false')
      .is('reveillon2027_email_em', null)
      .order('email'));
    perfis = await lerTudo(() => sb.from('seu_dia_perfis')
      .select('email, nome, data_nascimento, criado_em')
      .not('email', 'is', null).not('data_nascimento', 'is', null).eq('email_diario', true)
      .is('reveillon2027_email_em', null)
      .order('email'));
  } catch (e) {
    if (e?.code === '42703') return NextResponse.json({ error: 'Rode a migração 0036_campanha_email_reveillon.sql', detalhe: e?.message }, { status: 503 });
    console.error('[cron/campanha-reveillon] consulta', e?.message);
    return NextResponse.json({ error: 'Erro ao consultar', detalhe: e?.message }, { status: 500 });
  }

  const candidatos = combinarCandidatos({ analises, perfis });
  if (!candidatos.length) return NextResponse.json({ ok: true, hoje, pessoas: 0, enviados: 0, motivo: 'Campanha concluída — ninguém elegível restando.' });

  // Orçamento vindo da contagem central (lib/envioCota.js): soma Seu Dia,
  // quem já paga, lembretes 1h/24h, as 2 campanhas e Mês Pessoal/nutrição —
  // a campanha usa só o que sobrar, com a folga de segurança.
  const enviadosHoje = await contarEnviadosHoje(sb, hoje);
  const orcamentoHoje = Math.max(0, COTA_RESEND_DIA - FOLGA_DIARIA - RESERVA_PRIORIDADES_ALTAS - enviadosHoje.total);
  if (orcamentoHoje <= 0) {
    return NextResponse.json({ ok: true, hoje, pessoas: candidatos.length, enviados: 0, motivo: 'Sem orçamento hoje.', enviadosHoje });
  }

  const fila = candidatos.slice(0, orcamentoHoje).map((c) => {
    const anoPessoal = calcularAnoPessoal(c.dataNascimento, 2027);
    if (!anoPessoal) return null;
    const gancho = ganchoManual({ base, analiseId: c.analiseId, pago: c.pago });
    const descadastro = `${base}/api/unsubscribe?camp=${encodeURIComponent(tokenDescadastro(c.email))}`;
    let msg;
    try {
      msg = montarEmailReveillonCor({ nome: c.nome, anoPessoal, linkVer: linkCalculadora(base), gancho, descadastro });
    } catch (e) {
      console.error('[cron/campanha-reveillon] montar', c.email, e?.message);
      return null;
    }
    return { email: c.email, msg, descadastro };
  }).filter(Boolean);

  const resend = new Resend(process.env.RESEND_API_KEY);
  const agoraIso = new Date().toISOString();
  let enviados = 0;
  let falhas = 0;
  let semAnoPessoal = fila.length < Math.min(orcamentoHoje, candidatos.length) ? Math.min(orcamentoHoje, candidatos.length) - fila.length : 0;

  for (let i = 0; i < fila.length; i += LOTE) {
    const pedacoBruto = fila.slice(i, i + LOTE);
    const lote = [];
    for (const item of pedacoBruto) {
      try {
        if (await reservar(sb, item.email, agoraIso)) lote.push(item);
      } catch (e) {
        console.error('[cron/campanha-reveillon] reservar', item.email, e?.message);
      }
    }
    if (!lote.length) continue;
    const { error } = await resend.batch.send(lote.map((it) => ({
      from: FROM,
      to: it.email,
      subject: it.msg.subject,
      html: it.msg.html,
      text: it.msg.text,
      headers: { 'List-Unsubscribe': `<${it.descadastro}>` },
    })));
    if (error) {
      console.error('[cron/campanha-reveillon] resend', error?.message || error);
      falhas += lote.length;
      await Promise.allSettled(lote.map((it) => desfazer(sb, it.email)));
    } else {
      enviados += lote.length;
    }
  }

  return NextResponse.json({
    ok: true,
    hoje,
    pessoasRestantesAntes: candidatos.length,
    orcamentoHoje,
    enviadosHoje,
    enviados,
    falhas,
    semAnoPessoal,
  });
}

export const GET = handler;
export const POST = handler;
