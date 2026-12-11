import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { Resend } from 'resend';
import { calcularAnoPessoal, calcularMesPessoal } from '@/lib/calculos';
import { getBaseUrl } from '@/lib/baseUrl';
import { tokenDescadastro } from '@/lib/seuDiaServidor';
import {
  DATA_INICIO_CAMPANHA, DATA_FIM_CAMPANHA, combinarCandidatos, orcamentoDoDia,
  contarSeuDiaHoje, contarLembretesHoje, contarReveillonHoje, montarEmailComece2027,
} from '@/lib/campanha2027Email';
import { diaBrasilia } from '@/lib/quizEtapas';

export const runtime = 'nodejs';
export const maxDuration = 300;

// Campanha única "Comece 2027 com o seu Manual" (dez/2026), pra quem fez o
// mapa (tabela `analises`) e não comprou o Manual. Detalhes e a conta antes
// de ligar: app/api/admin/campanha-comece-2027-previa/route.js.
//
//   GET /api/cron/campanha-comece-2027?secret=CRON_SECRET
//
// Desligada por padrão (CAMPANHA_COMECE_2027_EMAIL precisa ser "on") e só
// manda entre DATA_INICIO_CAMPANHA e DATA_FIM_CAMPANHA (26/12/2026 a
// 20/01/2027 — se sobrepõe de propósito aos últimos dias do Réveillon).
// Agende DEPOIS do cron do Seu Dia, do cron de lembretes E do cron do
// Réveillon (campanha-reveillon) — nessa ordem, os três têm prioridade: esta
// campanha só usa o que sobra da cota do dia (orcamentoDoDia), e o Réveillon
// só entra nessa conta corretamente se já tiver rodado e mandado o lote dele
// antes desta.
//
// Idempotente: cada envio reserva campanha2027_email_em (UPDATE condicional
// IS NULL, por e-mail — marca todas as análises daquela pessoa de uma vez)
// antes de mandar. Falhou o envio, desfaz a reserva.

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
  const { data, error } = await sb.from('analises').update({ campanha2027_email_em: agoraIso }).eq('email', email).is('campanha2027_email_em', null).select('id');
  if (error && error.code !== '42703') console.error('[cron/campanha-comece-2027] reservar', email, error.message);
  return !error && data?.length > 0;
}

async function desfazer(sb, email) {
  await sb.from('analises').update({ campanha2027_email_em: null }).eq('email', email).catch(() => {});
}

async function handler(request) {
  const cronSecret = process.env.CRON_SECRET;
  const { searchParams } = new URL(request.url);
  const provided = searchParams.get('secret') || (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!cronSecret || provided !== cronSecret) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

  if (process.env.CAMPANHA_COMECE_2027_EMAIL !== 'on') {
    return NextResponse.json({ ok: false, motivo: 'Desligada (CAMPANHA_COMECE_2027_EMAIL != "on")' });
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
  try {
    analises = await lerTudo(() => sb.from('analises')
      .select('id, email, nome, data_nascimento, created_at, payment_status, origem, reveillon2027_email_em')
      .not('email', 'is', null).not('data_nascimento', 'is', null)
      .or('unsubscribed.is.null,unsubscribed.eq.false')
      .is('campanha2027_email_em', null)
      .order('email'));
  } catch (e) {
    if (e?.code === '42703') return NextResponse.json({ error: 'Rode a migração 0042_campanha2027_email.sql', detalhe: e?.message }, { status: 503 });
    console.error('[cron/campanha-comece-2027] consulta', e?.message);
    return NextResponse.json({ error: 'Erro ao consultar', detalhe: e?.message }, { status: 500 });
  }

  const candidatos = combinarCandidatos({ analises });
  if (!candidatos.length) return NextResponse.json({ ok: true, hoje, pessoas: 0, enviados: 0, motivo: 'Campanha concluída — ninguém elegível restando.' });

  // O Seu Dia continua com prioridade; a campanha usa só o que sobra depois
  // dele, dos lembretes e (por segurança) do Réveillon de hoje.
  const [enviadosSeuDiaHoje, enviadosLembretesHoje, enviadosReveillonHoje] = await Promise.all([
    contarSeuDiaHoje(sb, hoje),
    contarLembretesHoje(sb, hoje),
    contarReveillonHoje(sb, hoje),
  ]);
  const orcamentoHoje = orcamentoDoDia({ enviadosSeuDiaHoje, enviadosLembretesHoje, enviadosReveillonHoje });
  if (orcamentoHoje <= 0) {
    return NextResponse.json({ ok: true, hoje, pessoas: candidatos.length, enviados: 0, motivo: 'Sem orçamento hoje (Seu Dia, lembretes e/ou Réveillon já usaram a cota).', enviadosSeuDiaHoje, enviadosLembretesHoje, enviadosReveillonHoje });
  }

  const fila = candidatos.slice(0, orcamentoHoje).map((c) => {
    const anoPessoal = calcularAnoPessoal(c.dataNascimento, 2027);
    const mesPessoal = calcularMesPessoal(c.dataNascimento, 2027, 1); // janeiro
    if (!anoPessoal || !mesPessoal) return null;
    const descadastro = `${base}/api/unsubscribe?camp=${encodeURIComponent(tokenDescadastro(c.email))}`;
    let msg;
    try {
      msg = montarEmailComece2027({ nome: c.nome, anoPessoal, mesPessoal, analiseId: c.analiseId, base, descadastro });
    } catch (e) {
      console.error('[cron/campanha-comece-2027] montar', c.email, e?.message);
      return null;
    }
    return { email: c.email, msg, descadastro };
  }).filter(Boolean);

  const resend = new Resend(process.env.RESEND_API_KEY);
  const agoraIso = new Date().toISOString();
  let enviados = 0;
  let falhas = 0;
  const semAnoPessoal = fila.length < Math.min(orcamentoHoje, candidatos.length) ? Math.min(orcamentoHoje, candidatos.length) - fila.length : 0;

  for (let i = 0; i < fila.length; i += LOTE) {
    const pedacoBruto = fila.slice(i, i + LOTE);
    const lote = [];
    for (const item of pedacoBruto) {
      try {
        if (await reservar(sb, item.email, agoraIso)) lote.push(item);
      } catch (e) {
        console.error('[cron/campanha-comece-2027] reservar', item.email, e?.message);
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
      console.error('[cron/campanha-comece-2027] resend', error?.message || error);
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
    enviadosSeuDiaHoje,
    enviadosLembretesHoje,
    enviadosReveillonHoje,
    enviados,
    falhas,
    semAnoPessoal,
  });
}

export const GET = handler;
export const POST = handler;
