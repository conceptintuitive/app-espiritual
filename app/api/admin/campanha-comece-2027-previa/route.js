import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { calcularAnoPessoal, calcularMesPessoal } from '@/lib/calculos';
import { getBaseUrl } from '@/lib/baseUrl';
import { tokenDescadastro } from '@/lib/seuDiaServidor';
import {
  DATA_INICIO_CAMPANHA, DATA_FIM_CAMPANHA, COTA_RESEND_DIA, FOLGA_DIARIA, JANELA_CAMPANHA_HORAS,
  combinarCandidatos, orcamentoDoDia, contarSeuDiaHoje, contarLembretesHoje, contarReveillonHoje,
  planoDeEnvio, montarEmailComece2027, problemasDeMarca, precoManualComCampanha2027,
} from '@/lib/campanha2027Email';
import { diaBrasilia } from '@/lib/quizEtapas';

export const runtime = 'nodejs';

// Prévia (dry-run, não manda nada) da campanha única "Comece 2027 com o seu
// Manual":
//   GET /api/admin/campanha-comece-2027-previa?secret=CRON_SECRET
//     → quantas pessoas, quantos dias, quantos por dia
//   GET /api/admin/campanha-comece-2027-previa?secret=CRON_SECRET&email=voce@x.com
//     → acrescenta o e-mail renderizado com os dados dessa pessoa (o que ela
//       receberia, de verdade, se estiver na base), com os problemas de marca
//       conferidos (vazio = passou)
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
  let migracaoOk = true;
  try {
    analises = await lerTudo(() => sb.from('analises')
      .select('id, email, nome, data_nascimento, created_at, payment_status, origem, reveillon2027_email_em, campanha2027_email_em')
      .not('email', 'is', null).not('data_nascimento', 'is', null)
      .or('unsubscribed.is.null,unsubscribed.eq.false')
      .is('campanha2027_email_em', null)
      .order('email'));
  } catch (e) {
    if (e?.code !== '42703') return NextResponse.json({ error: 'Erro ao consultar', detalhe: e?.message }, { status: 500 });
    migracaoOk = false;
    analises = await lerTudo(() => sb.from('analises')
      .select('id, email, nome, data_nascimento, created_at, payment_status, origem')
      .not('email', 'is', null).not('data_nascimento', 'is', null)
      .or('unsubscribed.is.null,unsubscribed.eq.false')
      .order('email'));
  }

  const candidatos = combinarCandidatos({ analises });
  const total = candidatos.length;

  let enviadosSeuDiaHoje = 0;
  let enviadosLembretesHoje = 0;
  let enviadosReveillonHoje = 0;
  try {
    [enviadosSeuDiaHoje, enviadosLembretesHoje, enviadosReveillonHoje] = await Promise.all([
      contarSeuDiaHoje(sb, hoje),
      contarLembretesHoje(sb, hoje),
      contarReveillonHoje(sb, hoje),
    ]);
  } catch { /* não crítico pra prévia */ }
  const orcamentoHoje = orcamentoDoDia({ enviadosSeuDiaHoje, enviadosLembretesHoje, enviadosReveillonHoje });

  const planoMelhorCaso = planoDeEnvio({ total, porDia: orcamentoHoje, dataInicio: hoje > DATA_INICIO_CAMPANHA ? hoje : DATA_INICIO_CAMPANHA });
  const terminaNoMelhorCaso = planoMelhorCaso.at(-1)?.dia || null;

  const resposta = {
    migracaoOk,
    aviso: migracaoOk ? undefined : 'Migração 0042 (campanha2027_email_em) ainda não rodou — a conta abaixo ainda não desconta quem já recebeu.',
    hoje,
    totalElegiveis: total,
    enviadosSeuDiaHoje,
    enviadosLembretesHoje,
    enviadosReveillonHoje,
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
  };

  const emailPreview = searchParams.get('email');
  if (emailPreview) {
    const alvo = String(emailPreview).trim().toLowerCase();
    let pessoa = candidatos.find((c) => c.email === alvo);
    if (!pessoa) {
      const direta = combinarCandidatos({ analises: analises.filter((a) => String(a.email || '').trim().toLowerCase() === alvo) });
      pessoa = direta[0] || null;
    }
    if (!pessoa) {
      resposta.amostra = { encontrada: false, motivo: 'E-mail não encontrado (ou sem data de nascimento, já pago, origem teste/cortesia, ou recebeu o Réveillon há menos de 7 dias) em analises.' };
    } else {
      const anoPessoal = calcularAnoPessoal(pessoa.dataNascimento, 2027);
      const mesPessoal = calcularMesPessoal(pessoa.dataNascimento, 2027, 1);
      const descadastro = `${base}/api/unsubscribe?camp=${encodeURIComponent(tokenDescadastro(alvo))}`;
      const msg = montarEmailComece2027({ nome: pessoa.nome, anoPessoal, mesPessoal, analiseId: pessoa.analiseId, base, descadastro });
      if (searchParams.get('ver') === 'html') {
        return new Response(msg.html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      }
      // Preço de verdade que ela veria no /resultado se o e-mail fosse mandado agora (72h a partir deste instante).
      const precoCampanha = precoManualComCampanha2027({ created_at: pessoa.createdAt, campanha2027_email_em: new Date().toISOString() });
      const problemas = [...problemasDeMarca(msg.html), ...problemasDeMarca(msg.text)];
      resposta.amostra = {
        encontrada: true, email: alvo, anoPessoal, mesPessoal,
        precoGarantido: precoCampanha.preco, janelaHoras: JANELA_CAMPANHA_HORAS,
        subject: msg.subject, html: msg.html,
        problemasDeMarca: [...new Set(problemas)],
      };
    }
  }

  return NextResponse.json(resposta);
}
