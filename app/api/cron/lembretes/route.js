import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { Resend } from "resend";
import { gerarProjecao12Meses } from "@/lib/transitos12meses";
import { gerarGanchoNutricaoLead } from "@/lib/nutricaoLeadTextos";
import { PRECO_MANUAL_JANELA, PRECO_MANUAL_PADRAO } from "@/lib/preco";
import { processarLoteAvaliacao } from "@/lib/avaliacao";
import { processarLoteCortesia } from "@/lib/cortesiaEmail";
import { processarLotePixAbandonado } from "@/lib/pixAbandonado";
import { campanhaAtiva } from "@/lib/campanhaReveillonEmail";
import { sequenciaAtiva, processarLoteSequenciaDia2, processarLoteSequenciaDia4, processarLoteSequenciaDia6 } from "@/lib/sequenciaMapa";
import { indicacaoAtiva, processarLoteIndicacaoEmail } from "@/lib/indicacao";
import { COTA_RESEND_DIA, FOLGA_DIARIA, RESERVA_PRIORIDADES_ALTAS, contarEnviadosHoje } from "@/lib/envioCota";

export const runtime = "nodejs";

function getBaseUrl() {
  if (process.env.NEXT_PUBLIC_BASE_URL) return process.env.NEXT_PUBLIC_BASE_URL;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "http://localhost:3000";
}

// Rodapé de descadastro — obrigatório em todo email de marketing/nutrição
// (não nos emails transacionais de "seu acesso está liberado", que a pessoa
// pediu ao comprar). unsubUrl já vem pronta com o id da análise.
function unsubscribeFooterHtml(unsubUrl) {
  return `<p style="margin:18px 0 0;font-size:11px;color:#555;">Não quer mais receber esses emails? <a href="${unsubUrl}" style="color:#888;">Cancelar inscrição</a></p>`;
}
function unsubscribeFooterText(unsubUrl) {
  return `\n\nNão quer mais receber esses emails? Cancele aqui: ${unsubUrl}`;
}

// A mesma pessoa pode ter várias linhas em "analises" (cada vez que preenche
// o formulário de novo cria uma nova, mesmo com o mesmo email). Sem isso, o
// cron manda um email POR LINHA em vez de um por pessoa — foi exatamente o
// bug que inundou a caixa de entrada de alguém que testou o formulário
// várias vezes. Agrupa por email, manda um email usando a linha mais
// recente como referência, e marca TODAS as linhas daquele email como
// processadas (senão as linhas mais antigas voltam a aparecer no próximo run).
function agruparPorEmailMaisRecente(candidatos) {
  const porEmail = new Map();
  for (const row of candidatos || []) {
    const chave = (row.email || "").trim().toLowerCase();
    if (!chave) continue;
    if (!porEmail.has(chave)) porEmail.set(chave, []);
    porEmail.get(chave).push(row);
  }
  const grupos = [];
  for (const rows of porEmail.values()) {
    rows.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    grupos.push({ representante: rows[0], todosIds: rows.map((r) => r.id) });
  }
  return grupos;
}

function emailTemplate({ nome, link, variant, unsubUrl }) {
  const primeiroNome = (nome || "").toString().trim().split(" ")[0] || "você";

  if (variant === "1h") {
    return {
      subject: "Seu mapa ficou te esperando 👀",
      html: `
<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;background:#0f0f14;padding:40px 20px;">
  <div style="max-width:520px;margin:0 auto;background:#1a1a24;border-radius:18px;padding:32px;color:#fff;text-align:center;">
    <h1 style="margin:0 0 12px;font-size:22px;font-weight:600;">${primeiroNome}, seu mapa ainda está aberto ✨</h1>
    <p style="color:#bbb;font-size:14px;margin:0 0 24px;">
      Você viu o seu Mapa, mas não abriu o resto. O Manual do seu Mapa continua disponível.
    </p>
    <a href="${link}" style="display:inline-block;padding:14px 24px;background:linear-gradient(135deg,#7c3aed,#a855f7);color:#fff;text-decoration:none;border-radius:12px;font-weight:600;font-size:14px;">
      Ver meu mapa
    </a>
    <p style="margin:28px 0 0;font-size:12px;color:#777;">
      Se o botão não funcionar, copie e cole no navegador:<br/>
      <span style="color:#a855f7;">${link}</span>
    </p>
    ${unsubscribeFooterHtml(unsubUrl)}
  </div>
  <p style="text-align:center;font-size:12px;color:#666;margin-top:24px;">Com carinho,<br/>Equipe Intuitive ✨</p>
</div>`.trim(),
      text: `${primeiroNome}, seu mapa ainda está aberto.\n\nVeja seu mapa aqui: ${link}${unsubscribeFooterText(unsubUrl)}`,
    };
  }

  return {
    subject: `Últimas horas a R$${PRECO_MANUAL_JANELA}`,
    html: `
<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;background:#0f0f14;padding:40px 20px;">
  <div style="max-width:520px;margin:0 auto;background:#1a1a24;border-radius:18px;padding:32px;color:#fff;text-align:center;">
    <h1 style="margin:0 0 12px;font-size:22px;font-weight:600;">${primeiroNome}, seu padrão continua sem nome 🌙</h1>
    <p style="color:#bbb;font-size:14px;margin:0 0 24px;">
      Seu mapa já foi lido. Falta você ver o resto: seu Ponto Cego, os Bloqueios Invisíveis e o calendário guiado. O valor de R$${PRECO_MANUAL_JANELA} vale até completar 24h do seu mapa. Depois disso, o Manual do seu Mapa passa para R$${PRECO_MANUAL_PADRAO}.
    </p>
    <a href="${link}" style="display:inline-block;padding:14px 24px;background:linear-gradient(135deg,#7c3aed,#a855f7);color:#fff;text-decoration:none;border-radius:12px;font-weight:600;font-size:14px;">
      Desbloquear o Manual do seu Mapa — R$${PRECO_MANUAL_JANELA}
    </a>
    <p style="margin:28px 0 0;font-size:12px;color:#777;">
      Se o botão não funcionar, copie e cole no navegador:<br/>
      <span style="color:#a855f7;">${link}</span>
    </p>
    ${unsubscribeFooterHtml(unsubUrl)}
  </div>
  <p style="text-align:center;font-size:12px;color:#666;margin-top:24px;">Com carinho,<br/>Equipe Intuitive ✨</p>
</div>`.trim(),
    text: `${primeiroNome}, últimas horas a R$${PRECO_MANUAL_JANELA}: ${link}${unsubscribeFooterText(unsubUrl)}`,
  };
}

// Grava a coluna nova de contagem (migração 0046) junto da coluna de sempre;
// se a migração ainda não rodou (42703), grava só a de sempre — nunca deixa
// a trava de "já mandou" de quebrar por causa da coluna nova e opcional.
async function marcarEnviadoComFallback(supabase, { ids, dadosComNovo, dadosSemNovo }) {
  const { error } = await supabase.from("analises").update(dadosComNovo).in("id", ids);
  if (error?.code === "42703") {
    await supabase.from("analises").update(dadosSemNovo).in("id", ids);
  } else if (error) {
    throw error;
  }
}

async function processarLote({ supabase, resend, baseUrl, variant, coluna, desdeMin, ateMin, limite = 200 }) {
  if (limite <= 0) return { candidatos: 0, pessoas: 0, enviados: 0, motivo: "sem orçamento hoje" };
  const agora = Date.now();
  const desde = new Date(agora - ateMin * 60_000).toISOString();
  const ate = new Date(agora - desdeMin * 60_000).toISOString();

  const { data: candidatos, error } = await supabase
    .from("analises")
    .select("id,nome,email,created_at")
    .neq("payment_status", "paid")
    .is(coluna, null)
    .not("email", "is", null)
    .or("unsubscribed.is.null,unsubscribed.eq.false")
    .gte("created_at", desde)
    .lte("created_at", ate)
    .limit(limite);

  if (error) throw error;

  const grupos = agruparPorEmailMaisRecente(candidatos);
  let enviados = 0;
  for (const { representante: row, todosIds } of grupos) {
    const link = `${baseUrl}/resultado/${row.id}`;
    const unsubUrl = `${baseUrl}/api/unsubscribe?id=${row.id}`;
    const { subject, html, text } = emailTemplate({ nome: row.nome, link, variant, unsubUrl });

    try {
      await resend.emails.send({
        from: "acesso@intuitiveconcept.com.br",
        to: row.email,
        subject,
        html,
        text,
      });
      await supabase
        .from("analises")
        .update({ [coluna]: new Date().toISOString() })
        .in("id", todosIds);
      enviados += 1;
    } catch (sendError) {
      console.error(`❌ Falha ao enviar lembrete ${variant} para ${row.id}:`, sendError?.message || sendError);
    }
  }

  return { candidatos: candidatos?.length || 0, pessoas: grupos.length, enviados };
}

function emailMesPessoalTemplate({ nome, mes, link, unsubUrl }) {
  const primeiroNome = (nome || "").toString().trim().split(" ")[0] || "você";

  return {
    subject: `${primeiroNome}, seu Mês Pessoal de ${mes.label} chegou 🔮`,
    html: `
<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;background:#0f0f14;padding:40px 20px;">
  <div style="max-width:520px;margin:0 auto;background:#1a1a24;border-radius:18px;padding:32px;color:#fff;text-align:center;">
    <p style="margin:0 0 8px;font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#d4a853;">Mês Pessoal ${mes.mesPessoal}</p>
    <h1 style="margin:0 0 12px;font-size:22px;font-weight:600;">${primeiroNome}, este mês é sobre ${mes.titulo.toLowerCase()}</h1>
    <p style="color:#bbb;font-size:14px;margin:0 0 24px;line-height:1.6;">
      ${mes.texto}
    </p>
    <a href="${link}" style="display:inline-block;padding:14px 24px;background:linear-gradient(135deg,#7c3aed,#a855f7);color:#fff;text-decoration:none;border-radius:12px;font-weight:600;font-size:14px;">
      Ver meu mês completo
    </a>
    <p style="margin:28px 0 0;font-size:12px;color:#777;">
      Se o botão não funcionar, copie e cole no navegador:<br/>
      <span style="color:#a855f7;">${link}</span>
    </p>
    ${unsubscribeFooterHtml(unsubUrl)}
  </div>
  <p style="text-align:center;font-size:12px;color:#666;margin-top:24px;">Com carinho,<br/>Equipe Intuitive ✨</p>
</div>`.trim(),
    text: `${primeiroNome}, seu Mês Pessoal de ${mes.label} chegou. ${mes.texto}\n\nVeja seu mês completo: ${link}${unsubscribeFooterText(unsubUrl)}`,
  };
}

// Reengajamento mensal pra quem já comprou a Projeção de 12 Meses — dispara
// só nos primeiros dias do mês (evita mandar de novo se rodar todo dia) e só
// uma vez por mês por pessoa, controlado por tier2_ultimo_email_mes.
// Limit baixo de propósito: o Resend tem cota diária, e esse lote roda no
// mesmo cron que o de nutrição quinzenal — se os dois tentarem estourar
// junto, passa da cota e o restante nem sai. Quem não entrar hoje continua
// candidato amanhã (tier2_ultimo_email_mes só bloqueia depois de enviado).
async function processarLoteMesPessoal({ supabase, resend, baseUrl, limite = 30 }) {
  if (limite <= 0) return { candidatos: 0, enviados: 0, motivo: "sem orçamento hoje" };
  const hoje = new Date();
  if (hoje.getDate() > 5) return { candidatos: 0, enviados: 0, motivo: "fora da janela do mês" };

  const mesAtualLabel = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}`;

  const { data: candidatos, error } = await supabase
    .from("analises")
    .select("id,nome,email,data_nascimento,tier2_ultimo_email_mes,created_at")
    .eq("tier2_payment_status", "paid")
    .not("email", "is", null)
    .not("data_nascimento", "is", null)
    .or("unsubscribed.is.null,unsubscribed.eq.false")
    .or(`tier2_ultimo_email_mes.is.null,tier2_ultimo_email_mes.neq.${mesAtualLabel}`)
    .limit(limite);

  if (error) throw error;

  const grupos = agruparPorEmailMaisRecente(candidatos);
  let enviados = 0;
  for (const { representante: row, todosIds } of grupos) {
    const projecao = gerarProjecao12Meses(row.data_nascimento, hoje);
    const mesAtual = projecao[0];
    if (!mesAtual) continue;

    const link = `${baseUrl}/manual/${row.id}#projecao-12-meses`;
    const unsubUrl = `${baseUrl}/api/unsubscribe?id=${row.id}`;
    const { subject, html, text } = emailMesPessoalTemplate({ nome: row.nome, mes: mesAtual, link, unsubUrl });

    try {
      await resend.emails.send({
        from: "acesso@intuitiveconcept.com.br",
        to: row.email,
        subject,
        html,
        text,
      });
      await marcarEnviadoComFallback(supabase, {
        ids: todosIds,
        dadosComNovo: { tier2_ultimo_email_mes: mesAtualLabel, tier2_mes_pessoal_email_em: new Date().toISOString() },
        dadosSemNovo: { tier2_ultimo_email_mes: mesAtualLabel },
      });
      enviados += 1;
    } catch (sendError) {
      console.error(`❌ Falha ao enviar email de mês pessoal para ${row.id}:`, sendError?.message || sendError);
    }
  }

  return { candidatos: candidatos?.length || 0, pessoas: grupos.length, enviados };
}

function emailLeadSemanalTemplate({ nome, mes, gancho, link, unsubUrl }) {
  const primeiroNome = (nome || "").toString().trim().split(" ")[0] || "você";
  const ganchoParagrafo = gancho
    ? `<p style="color:#ddd;font-size:14.5px;margin:0 0 16px;line-height:1.6;">${gancho}</p>`
    : "";

  return {
    subject: `${primeiroNome}, essa semana o seu ciclo é sobre ${mes.titulo.toLowerCase()} 🔮`,
    html: `
<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;background:#0f0f14;padding:40px 20px;">
  <div style="max-width:520px;margin:0 auto;background:#1a1a24;border-radius:18px;padding:32px;color:#fff;text-align:center;">
    <p style="margin:0 0 8px;font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#d4a853;">Mês Pessoal ${mes.mesPessoal} · ${mes.label}</p>
    <h1 style="margin:0 0 12px;font-size:22px;font-weight:600;">${primeiroNome}, seu ciclo atual é sobre ${mes.titulo.toLowerCase()}</h1>
    ${ganchoParagrafo}
    <p style="color:#bbb;font-size:14px;margin:0 0 20px;line-height:1.6;">
      Isso é só o começo do que o seu mapa mostra pra esse momento. O Manual do seu Mapa — com seus bloqueios, plano de 7 dias e rituais — ainda está esperando por você.
    </p>
    <a href="${link}" style="display:inline-block;padding:14px 24px;background:linear-gradient(135deg,#7c3aed,#a855f7);color:#fff;text-decoration:none;border-radius:12px;font-weight:600;font-size:14px;">
      Desbloquear o Manual do seu Mapa
    </a>
    <p style="margin:28px 0 0;font-size:12px;color:#777;">
      Se o botão não funcionar, copie e cole no navegador:<br/>
      <span style="color:#a855f7;">${link}</span>
    </p>
    ${unsubscribeFooterHtml(unsubUrl)}
  </div>
  <p style="text-align:center;font-size:12px;color:#666;margin-top:24px;">Com carinho,<br/>Equipe Intuitive ✨</p>
</div>`.trim(),
    text: `${primeiroNome}, seu ciclo atual (Mês Pessoal ${mes.mesPessoal}) é sobre ${mes.titulo}.${gancho ? ` ${gancho}` : ""} Desbloqueie o Manual do seu Mapa: ${link}${unsubscribeFooterText(unsubUrl)}`,
  };
}

// Nutrição quinzenal pra quem fez a prévia grátis mas não comprou — usa o Mês
// Pessoal de cada um (já calculado, sem escrever nada novo) como gancho de
// curiosidade. Só entra na régua depois de alguns dias (pra não se sobrepor
// aos lembretes de 1h/24h), e no máximo uma vez a cada ~15 dias por pessoa
// (o Mês Pessoal só muda uma vez por mês — semanal repetiria o mesmo tema
// 4x seguidas antes de mudar, o que parece falha, não nutrição). Controlado
// por lead_ultima_semana_email (bucket de dias desde epoch / 15 — nome da
// coluna ficou de quando era semanal, não vale a pena migrar só por isso).
// Limit baixo de propósito (era 500): num dia com bastante lead acumulado
// sem receber ainda, um limit alto manda tudo de uma vez e estoura a cota
// diária do Resend (foi exatamente o que aconteceu). Quem ficar de fora
// hoje continua candidato nas próximas execuções, então o backlog escoa
// em alguns dias em vez de tentar sair tudo junto e falhar no meio.
//
// Pausada por completo enquanto a campanha única "Cor do Réveillon 2027"
// estiver no ar (DATA_INICIO_CAMPANHA a DATA_FIM_CAMPANHA) e volta sozinha no
// primeiro dia fora da janela, sem precisar de nenhuma marca por pessoa —
// nessa janela ela entra com 0 na contagem central (lib/envioCota.js).
//
// Com a sequência de quem fez o mapa e não comprou ligada (SEQUENCIA_MAPA_EMAIL,
// lib/sequenciaMapa.js), ela cobre os dias 2/4/6 com um trecho real do mapa —
// a nutrição quinzenal passa a começar só no dia 8, pra não se sobrepor. Com a
// sequência desligada, continua a partir do dia 3 de sempre (sem gap nos dias
// 3-7 enquanto a flag não é ligada).
async function processarLoteLeadsSemanal({ supabase, resend, baseUrl, limite = 40 }) {
  if (limite <= 0) return { candidatos: 0, enviados: 0, motivo: "sem orçamento hoje" };
  if (campanhaAtiva()) {
    return { candidatos: 0, enviados: 0, motivo: "pausada durante a campanha do réveillon" };
  }

  const semanaAtual = String(Math.floor(Date.now() / (15 * 24 * 60 * 60 * 1000)));
  const diasMinimos = sequenciaAtiva() ? 8 : 3;
  const corteDias = new Date(Date.now() - diasMinimos * 24 * 60 * 60 * 1000).toISOString();

  const { data: candidatos, error } = await supabase
    .from("analises")
    .select("id,nome,email,data_nascimento,lead_ultima_semana_email,created_at,signo,numero_vida,objetivo_principal")
    .neq("payment_status", "paid")
    .not("email", "is", null)
    .not("data_nascimento", "is", null)
    .or("unsubscribed.is.null,unsubscribed.eq.false")
    .or(`lead_ultima_semana_email.is.null,lead_ultima_semana_email.neq.${semanaAtual}`)
    .lte("created_at", corteDias)
    .limit(limite);

  if (error) throw error;

  const grupos = agruparPorEmailMaisRecente(candidatos);
  let enviados = 0;
  for (const { representante: row, todosIds } of grupos) {
    const projecao = gerarProjecao12Meses(row.data_nascimento, new Date());
    const mesAtual = projecao[0];
    if (!mesAtual) continue;

    const gancho = gerarGanchoNutricaoLead({
      signo: row.signo,
      numeroVida: row.numero_vida,
      objetivoPrincipal: row.objetivo_principal,
    });
    const link = `${baseUrl}/resultado/${row.id}`;
    const unsubUrl = `${baseUrl}/api/unsubscribe?id=${row.id}`;
    const { subject, html, text } = emailLeadSemanalTemplate({ nome: row.nome, mes: mesAtual, gancho, link, unsubUrl });

    try {
      await resend.emails.send({
        from: "acesso@intuitiveconcept.com.br",
        to: row.email,
        subject,
        html,
        text,
      });
      await marcarEnviadoComFallback(supabase, {
        ids: todosIds,
        dadosComNovo: { lead_ultima_semana_email: semanaAtual, lead_nutricao_email_em: new Date().toISOString() },
        dadosSemNovo: { lead_ultima_semana_email: semanaAtual },
      });
      enviados += 1;
    } catch (sendError) {
      console.error(`❌ Falha ao enviar nutrição semanal para ${row.id}:`, sendError?.message || sendError);
    }
  }

  return { candidatos: candidatos?.length || 0, pessoas: grupos.length, enviados };
}

export async function GET(request) {
  try {
    const cronSecret = process.env.CRON_SECRET;
    const { searchParams } = new URL(request.url);
    const authHeader = request.headers.get("authorization") || "";
    const providedSecret = searchParams.get("secret") || authHeader.replace(/^Bearer\s+/i, "");

    if (cronSecret && providedSecret !== cronSecret) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const resendKey = process.env.RESEND_API_KEY;

    if (!supabaseUrl || !supabaseKey || !resendKey) {
      return NextResponse.json({ error: "Variáveis de ambiente ausentes" }, { status: 500 });
    }

    const supabase = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });
    const resend = new Resend(resendKey);
    const baseUrl = getBaseUrl();

    // Orçamento do dia a partir da contagem central (lib/envioCota.js): soma
    // Seu Dia, quem já paga, lembretes 1h/24h, a sequência, a indicação, as 2
    // campanhas e Mês Pessoal/nutrição que outros crons já mandaram hoje. Os
    // lotes abaixo rodam nesta ORDEM DE PRIORIDADE (decidida com a Bianca) e
    // cada um desconta do mesmo `restante` antes do próximo: (1) quem já é
    // cliente (avaliação, fim da cortesia) — nunca throttlado de propósito, só
    // limitado ao que sobrar por segurança; (2) Pix abandonado; (3) lembretes
    // 1h/24h de quem não comprou; (4) sequência de quem fez o mapa e não
    // comprou (dias 2/4/6, lib/sequenciaMapa.js, atrás de SEQUENCIA_MAPA_EMAIL)
    // e, na mesma prioridade, o aviso pra quem indicou alguém (lib/indicacao.js,
    // atrás de INDICACAO); (5) Mês Pessoal + nutrição quinzenal, a prioridade
    // mais baixa do dia — essa última reserva RESERVA_PRIORIDADES_ALTAS (30)
    // e-mails pro que ainda chega hoje (entrega do Manual pós-pagamento, Pix
    // abandonado, 1h/24h de quem completar o mapa mais tarde).
    const enviadosHoje = await contarEnviadosHoje(supabase);
    let restante = Math.max(0, COTA_RESEND_DIA - FOLGA_DIARIA - enviadosHoje.total);

    // "O seu Manual bate com você?", 3 dias depois da compra (lib/avaliacao.js,
    // migração 0027; sem ela, pula). Erro aqui não derruba os outros lotes.
    const loteAvaliacao = await processarLoteAvaliacao({ supabase, resend, baseUrl, limite: restante })
      .catch((e) => ({ erro: String(e?.message || e) }));
    restante = Math.max(0, restante - (loteAvaliacao.enviados || 0));

    // Fim dos 30 dias de cortesia do Manual: aviso 5 dias antes e no dia
    // (lib/cortesiaEmail.js, migração 0033; sem ela, pula).
    const loteCortesia = await processarLoteCortesia({ supabase, resend, baseUrl, limite: restante })
      .catch((e) => ({ erro: String(e?.message || e) }));
    restante = Math.max(0, restante - (loteCortesia.enviados || 0));

    // Pix gerado há 1h sem pagar (lib/pixAbandonado.js, migração 0047; sem
    // ela, pula). Prioridade alta: roda antes dos lembretes 1h/24h.
    const lotePixAbandonado = await processarLotePixAbandonado({ supabase, resend, baseUrl, limite: restante })
      .catch((e) => ({ erro: String(e?.message || e) }));
    restante = Math.max(0, restante - (lotePixAbandonado.enviados || 0));

    // Janelas com folga (15 min) para cobrir o intervalo entre execuções do cron
    const lote1h = await processarLote({
      supabase, resend, baseUrl, variant: "1h", coluna: "reminder_1h_sent_at",
      desdeMin: 55, ateMin: 70, limite: restante,
    });
    restante = Math.max(0, restante - (lote1h.enviados || 0));

    // Dispara em +20h (não +24h) pra chegar antes da janela de R$27 fechar
    // (fecha em 24h, ver criar-checkout[-mp]/route.js). variant/coluna
    // continuam "24h" — nome legado, não vale migração só por isso.
    const lote24h = await processarLote({
      supabase, resend, baseUrl, variant: "24h", coluna: "reminder_24h_sent_at",
      desdeMin: 19 * 60, ateMin: 21 * 60, limite: restante,
    });
    restante = Math.max(0, restante - (lote24h.enviados || 0));

    // Sequência de quem fez o mapa e não comprou (lib/sequenciaMapa.js):
    // dias 2, 4 e 6, atrás de SEQUENCIA_MAPA_EMAIL (desligada de fábrica). A
    // flag é checada aqui, não dentro das funções — mesmo padrão de
    // CAMPANHA_COMECE_2027_EMAIL/CAMPANHA_REVEILLON_EMAIL nos crons de campanha.
    let loteSequenciaDia2 = { candidatos: 0, enviados: 0, motivo: "desligada" };
    let loteSequenciaDia4 = { candidatos: 0, enviados: 0, motivo: "desligada" };
    let loteSequenciaDia6 = { candidatos: 0, enviados: 0, motivo: "desligada" };
    if (sequenciaAtiva()) {
      loteSequenciaDia2 = await processarLoteSequenciaDia2({ supabase, resend, baseUrl, limite: restante })
        .catch((e) => ({ erro: String(e?.message || e) }));
      restante = Math.max(0, restante - (loteSequenciaDia2.enviados || 0));

      loteSequenciaDia4 = await processarLoteSequenciaDia4({ supabase, resend, baseUrl, limite: restante })
        .catch((e) => ({ erro: String(e?.message || e) }));
      restante = Math.max(0, restante - (loteSequenciaDia4.enviados || 0));

      loteSequenciaDia6 = await processarLoteSequenciaDia6({ supabase, resend, baseUrl, limite: restante })
        .catch((e) => ({ erro: String(e?.message || e) }));
      restante = Math.max(0, restante - (loteSequenciaDia6.enviados || 0));
    }

    // Aviso pra quem indicou alguém que fez o próprio mapa (lib/indicacao.js,
    // migração 0051), atrás da flag INDICACAO (desligada de fábrica) — mesma
    // prioridade da sequência: desconta do mesmo `restante`, antes do Mês
    // Pessoal/nutrição.
    let loteIndicacao = { candidatos: 0, enviados: 0, motivo: "desligada" };
    if (indicacaoAtiva()) {
      loteIndicacao = await processarLoteIndicacaoEmail({ supabase, resend, baseUrl, limite: restante })
        .catch((e) => ({ erro: String(e?.message || e) }));
      restante = Math.max(0, restante - (loteIndicacao.enviados || 0));
    }

    // Mês Pessoal e nutrição são a prioridade mais baixa do dia: nunca usam
    // os últimos RESERVA_PRIORIDADES_ALTAS (30) e-mails, guardados pro que
    // ainda chega hoje com prioridade maior (entrega do Manual pós-pagamento,
    // Pix abandonado, 1h/24h de quem completar o mapa mais tarde).
    let restanteBaixaPrioridade = Math.max(0, restante - RESERVA_PRIORIDADES_ALTAS);
    const loteMesPessoal = await processarLoteMesPessoal({ supabase, resend, baseUrl, limite: Math.min(30, restanteBaixaPrioridade) });
    restanteBaixaPrioridade = Math.max(0, restanteBaixaPrioridade - (loteMesPessoal.enviados || 0));

    const loteLeadsSemanal = await processarLoteLeadsSemanal({ supabase, resend, baseUrl, limite: Math.min(40, restanteBaixaPrioridade) });

    return NextResponse.json({
      ok: true, enviadosHoje, orcamentoInicial: Math.max(0, COTA_RESEND_DIA - FOLGA_DIARIA - enviadosHoje.total),
      loteAvaliacao, loteCortesia, lotePixAbandonado, lote1h, lote24h,
      loteSequenciaDia2, loteSequenciaDia4, loteSequenciaDia6, loteIndicacao,
      loteMesPessoal, loteLeadsSemanal,
    });
  } catch (error) {
    console.error("❌ Erro no cron de lembretes:", error);
    return NextResponse.json(
      { error: "Erro ao processar lembretes", details: error?.message || String(error) },
      { status: 500 }
    );
  }
}
