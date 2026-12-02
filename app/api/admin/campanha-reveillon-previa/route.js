import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { calcularAnoPessoal } from '@/lib/calculos';
import { getBaseUrl } from '@/lib/baseUrl';
import { tokenDescadastro } from '@/lib/seuDiaServidor';
import {
  DATA_INICIO_CAMPANHA, DATA_FIM_CAMPANHA, COTA_RESEND_DIA, FOLGA_DIARIA,
  combinarCandidatos, orcamentoDoDia, contarSeuDiaHoje, contarLembretesHoje,
  planoDeEnvio, linkCalculadora, ganchoManual, montarEmailReveillonCor,
} from '@/lib/campanhaReveillonEmail';
import { diaBrasilia } from '@/lib/quizEtapas';

export const runtime = 'nodejs';

// Prévia (dry-run, não manda nada) da campanha única "Cor do Réveillon 2027":
//   GET /api/admin/campanha-reveillon-previa?secret=CRON_SECRET
//     → quantas pessoas, quantos dias, quantos por dia
//   GET /api/admin/campanha-reveillon-previa?secret=CRON_SECRET&email=voce@x.com
//     → acrescenta o e-mail renderizado com os dados dessa pessoa (o que ela
//       receberia, de verdade, se estiver na base)
//   ...&email=voce@x.com&ver=html
//     → devolve só o HTML do e-mail (pra abrir no navegador e ver de verdade)
// Protegida por CRON_SECRET, como as outras rotas de admin do projeto.

async function lerTudo(consulta) {
  const out = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await consulta().range(de, de + 999);
    if (error) throw error;
    out.push(...(data || []));
    if (!data || data.length < 1000) return out;
  }
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const cronSecret = process.env.CRON_SECRET;
  const provided = searchParams.get('secret');
  if (!cronSecret || provided !== cronSecret) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !supabaseKey) return NextResponse.json({ error: 'Variáveis do Supabase ausentes' }, { status: 500 });
  const sb = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });

  const hoje = diaBrasilia();
  const base = getBaseUrl();

  let analises;
  let perfis;
  let migracaoOk = true;
  try {
    analises = await lerTudo(() => sb.from('analises')
      .select('id, email, nome, data_nascimento, created_at, payment_status, reveillon2027_email_em')
      .not('email', 'is', null).not('data_nascimento', 'is', null)
      .or('unsubscribed.is.null,unsubscribed.eq.false')
      .is('reveillon2027_email_em', null)
      .order('email'));
    perfis = await lerTudo(() => sb.from('seu_dia_perfis')
      .select('email, nome, data_nascimento, criado_em, reveillon2027_email_em')
      .not('email', 'is', null).not('data_nascimento', 'is', null).eq('email_diario', true)
      .is('reveillon2027_email_em', null)
      .order('email'));
  } catch (e) {
    if (e?.code !== '42703') return NextResponse.json({ error: 'Erro ao consultar', detalhe: e?.message }, { status: 500 });
    // Coluna reveillon2027_email_em ainda não existe (migração 0036 não rodou):
    // mostra a conta sem esse filtro, avisando que falta rodar a migração.
    migracaoOk = false;
    analises = await lerTudo(() => sb.from('analises')
      .select('id, email, nome, data_nascimento, created_at, payment_status')
      .not('email', 'is', null).not('data_nascimento', 'is', null)
      .or('unsubscribed.is.null,unsubscribed.eq.false')
      .order('email'));
    perfis = await lerTudo(() => sb.from('seu_dia_perfis')
      .select('email, nome, data_nascimento, criado_em')
      .not('email', 'is', null).not('data_nascimento', 'is', null).eq('email_diario', true)
      .order('email'));
  }

  const candidatos = combinarCandidatos({ analises, perfis });
  const total = candidatos.length;

  // Orçamento de hoje de verdade (mesma conta do cron real), pra não mostrar
  // um número diferente do que o envio vai calcular.
  let enviadosSeuDiaHoje = 0;
  let enviadosLembretesHoje = 0;
  try {
    [enviadosSeuDiaHoje, enviadosLembretesHoje] = await Promise.all([
      contarSeuDiaHoje(sb, hoje),
      contarLembretesHoje(sb, hoje),
    ]);
  } catch { /* não crítico pra prévia */ }
  const orcamentoHoje = orcamentoDoDia({ enviadosSeuDiaHoje, enviadosLembretesHoje });

  // Dois cenários, já que o orçamento de dias futuros só se sabe no dia:
  // "melhorCaso" supõe que o orçamento de hoje se repete todo dia (não tem
  // como prever o volume de Seu Dia/lembretes de cada dia futuro) — é uma
  // estimativa, não uma promessa; "pior caso" é sempre DATA_FIM_CAMPANHA, que
  // é onde o envio para de verdade, tenha terminado a base ou não.
  const planoMelhorCaso = planoDeEnvio({ total, porDia: orcamentoHoje, dataInicio: hoje > DATA_INICIO_CAMPANHA ? hoje : DATA_INICIO_CAMPANHA });
  const terminaNoMelhorCaso = planoMelhorCaso.at(-1)?.dia || null;

  const resposta = {
    migracaoOk,
    aviso: migracaoOk ? undefined : 'Migração 0036 (reveillon2027_email_em) ainda não rodou — a conta abaixo ainda não desconta quem já recebeu.',
    hoje,
    totalElegiveis: total,
    porAnalises: analises.length,
    porSeuDia: perfis.length,
    enviadosSeuDiaHoje,
    enviadosLembretesHoje,
    orcamentoHoje,
    cotaResendDia: COTA_RESEND_DIA,
    folgaDiaria: FOLGA_DIARIA,
    dataInicio: DATA_INICIO_CAMPANHA,
    dataFim: DATA_FIM_CAMPANHA,
    melhorCaso: {
      explicacao: `Supondo que o orçamento de hoje (${orcamentoHoje}/dia) se repita todo dia — estimativa, não garantia.`,
      termina: terminaNoMelhorCaso,
      dias: planoMelhorCaso.length,
      plano: planoMelhorCaso,
    },
    paradaGarantida: DATA_FIM_CAMPANHA,
    limiteMensalGarantido: `seuDia + lembretes + campanha ≤ ${COTA_RESEND_DIA - FOLGA_DIARIA}/dia por construção ⇒ até ${(COTA_RESEND_DIA - FOLGA_DIARIA) * 31}/mês (31 dias), abaixo dos 3.000/mês do plano grátis do Resend.`,
  };

  const emailPreview = searchParams.get('email');
  if (emailPreview) {
    const alvo = String(emailPreview).trim().toLowerCase();
    let pessoa = candidatos.find((c) => c.email === alvo);
    // Mesmo que não esteja (ou já não esteja mais) elegível, ainda dá pra
    // montar a prévia com os dados da análise/perfil mais recente dela.
    if (!pessoa) {
      const direta = combinarCandidatos({
        analises: analises.filter((a) => String(a.email || '').trim().toLowerCase() === alvo),
        perfis: perfis.filter((p) => String(p.email || '').trim().toLowerCase() === alvo),
      });
      pessoa = direta[0] || null;
    }
    if (!pessoa) {
      resposta.amostra = { encontrada: false, motivo: 'E-mail não encontrado (ou sem data de nascimento) em analises/seu_dia_perfis.' };
    } else {
      const anoPessoal = calcularAnoPessoal(pessoa.dataNascimento, 2027);
      const gancho = ganchoManual({ base, analiseId: pessoa.analiseId, pago: pessoa.pago });
      const descadastro = `${base}/api/unsubscribe?camp=${encodeURIComponent(tokenDescadastro(alvo))}`;
      const msg = montarEmailReveillonCor({ nome: pessoa.nome, anoPessoal, linkVer: linkCalculadora(base), gancho, descadastro });
      if (searchParams.get('ver') === 'html') {
        return new Response(msg.html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      }
      resposta.amostra = { encontrada: true, email: alvo, anoPessoal, subject: msg.subject, html: msg.html };
    }
  }

  return NextResponse.json(resposta);
}
