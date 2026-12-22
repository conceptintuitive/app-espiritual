// lib/envioCota.js — contagem central de tudo que o site manda por Resend
// num dia (dez/2026). Fonte única da cota (100/dia do plano, com folga de
// 10) e de "quanto já foi mandado hoje" — antes cada campanha fazia a
// própria conta (lib/campanhaReveillonEmail.js somava Seu Dia + lembretes;
// lib/campanha2027Email.js repetia isso e acrescentava o Réveillon por
// conta própria) e dois lotes do cron de lembretes (Mês Pessoal, nutrição
// quinzenal) não entravam em conta NENHUMA. `contarEnviadosHoje`/
// `restanteHoje` somam tudo; `campanhaReveillonEmail.js` e
// `campanha2027Email.js` continuam existindo (textos, candidatos, preço
// garantido de cada campanha), só a conta da cota passa a vir daqui.
//
// Prioridade do dia (decidida com a Bianca, do mais pro menos importante):
// 1) transacionais + Seu Dia de quem já paga (diário, avisos do teste,
//    avaliação do Manual, fim da cortesia, entrega do Manual pós-pagamento)
//    — nunca throttlados, só contados;
// 2) Pix abandonado (lib/pixAbandonado.js);
// 3) lembretes de quem não comprou (1h/24h);
// 4) sequência de quem fez o mapa e não comprou (lib/sequenciaMapa.js,
//    dias 2/4/6, atrás de SEQUENCIA_MAPA_EMAIL);
// 5) campanha única em cartaz (Réveillon, Comece 2027);
// 6) Mês Pessoal (tier2) + nutrição quinzenal — a prioridade mais baixa.
// Como cada cron é uma rota HTTP chamada por um agendador externo
// (cron-job.org, fora deste repositório), a ordem só vale de verdade se a
// Bianca agendar os disparos nessa mesma sequência; o código só garante que
// quem rodar depois enxerga o que já saiu hoje e usa só o que sobrar — e
// que DENTRO de um mesmo cron (lembretes, que roda 1h/24h/Mês Pessoal/
// nutrição na mesma chamada) a ordem de prioridade é sempre respeitada,
// porque cada lote desconta do mesmo `restante` antes do próximo rodar.
//
// RESERVA_PRIORIDADES_ALTAS: as prioridades 5 e 6 (campanha em cartaz, Mês
// Pessoal/nutrição) nunca usam os últimos 30 e-mails do dia — ficam guardados
// pro que ainda vai chegar depois delas rodarem: a entrega do Manual
// pós-pagamento (nunca bloqueada, mas ainda soma na cota real do Resend),
// o Pix abandonado e os lembretes 1h/24h de quem completar o mapa mais tarde
// no mesmo dia. `restanteBaixaPrioridade` é o teto que elas usam; as
// prioridades 1-4 continuam usando `restanteHoje` sem essa reserva.
//
// Puro, menos os `contar*Hoje`, que consultam o banco de propósito — assim
// o cron e qualquer prévia nunca mostram um número diferente da cota real.
// Coluna que ainda não existe (migração opcional não rodou) conta como 0,
// nunca derruba a chamada (código 42703, mesmo padrão do resto do projeto).

import { diaBrasilia } from './quizEtapas.js';

export const COTA_RESEND_DIA = 100;
export const FOLGA_DIARIA = 10;
export const RESERVA_PRIORIDADES_ALTAS = 30;

/** Início/fim (ISO, exclusivo) do dia de Brasília de uma data, pra range query. */
export function limitesDoDia(hoje = diaBrasilia()) {
  const inicio = new Date(`${hoje}T00:00:00-03:00`);
  const fim = new Date(inicio.getTime() + 86400000);
  return { inicio: inicio.toISOString(), fim: fim.toISOString() };
}

async function contarComFallback(sb, { tabela, coluna, inicio, fim }) {
  const { count, error } = await sb.from(tabela).select('*', { count: 'exact', head: true }).gte(coluna, inicio).lt(coluna, fim);
  if (error) {
    if (error.code !== '42703') console.error('[envioCota] contar', tabela, coluna, error.message);
    return 0;
  }
  return count || 0;
}

/** Seu Dia: diário de sempre (coluna de data, não timestamp) + avisos do teste nos dias 5 e 7. */
export async function contarSeuDiaHoje(sb, hoje = diaBrasilia()) {
  const { inicio, fim } = limitesDoDia(hoje);
  const { count: diario, error } = await sb.from('seu_dia_perfis').select('email', { count: 'exact', head: true }).eq('email_diario_ultimo', hoje);
  if (error) console.error('[envioCota] contarSeuDiaHoje diario', error.message);
  const [d5, d7] = await Promise.all([
    contarComFallback(sb, { tabela: 'seu_dia_perfis', coluna: 'email_teste_d5_em', inicio, fim }),
    contarComFallback(sb, { tabela: 'seu_dia_perfis', coluna: 'email_teste_d7_em', inicio, fim }),
  ]);
  return (diario || 0) + d5 + d7;
}

/**
 * Quem já é cliente: entrega do Manual pós-pagamento (`processado_em`, trava
 * do e-mail de acesso em lib/mpPagamentoManual.js — cobre o checkout
 * principal via MP, Pix e cartão; o Stripe secundário não tem coluna de
 * timestamp própria pra isso, volume baixo, fica de fora da conta por ora) +
 * avaliação do Manual (3-14 dias após a compra) + avisos do fim da cortesia
 * (d25/d30). Só CONTA pra cota real do Resend — nunca é throttlada por ela.
 */
export async function contarPagantesHoje(sb, hoje = diaBrasilia()) {
  const { inicio, fim } = limitesDoDia(hoje);
  const [entregaManual, avaliacao, d25, d30] = await Promise.all([
    contarComFallback(sb, { tabela: 'analises', coluna: 'processado_em', inicio, fim }),
    contarComFallback(sb, { tabela: 'analises', coluna: 'avaliacao_email_em', inicio, fim }),
    contarComFallback(sb, { tabela: 'analises', coluna: 'cortesia_d25_em', inicio, fim }),
    contarComFallback(sb, { tabela: 'analises', coluna: 'cortesia_d30_em', inicio, fim }),
  ]);
  return entregaManual + avaliacao + d25 + d30;
}

/** Pix abandonado (lib/pixAbandonado.js, migração 0047): 1h depois de gerar um Pix sem pagar. */
export async function contarPixAbandonadoHoje(sb, hoje = diaBrasilia()) {
  const { inicio, fim } = limitesDoDia(hoje);
  return contarComFallback(sb, { tabela: 'analises', coluna: 'pix_abandonado_email_em', inicio, fim });
}

/** Lembretes de quem fez o mapa e não comprou: 1h e 24h (=20h na prática) depois do quiz. */
export async function contarLembretesHoje(sb, hoje = diaBrasilia()) {
  const { inicio, fim } = limitesDoDia(hoje);
  const [h1, h24] = await Promise.all([
    contarComFallback(sb, { tabela: 'analises', coluna: 'reminder_1h_sent_at', inicio, fim }),
    contarComFallback(sb, { tabela: 'analises', coluna: 'reminder_24h_sent_at', inicio, fim }),
  ]);
  return h1 + h24;
}

/** Sequência de quem fez o mapa e não comprou (lib/sequenciaMapa.js, migração 0050): dias 2, 4 e 6. */
export async function contarSequenciaHoje(sb, hoje = diaBrasilia()) {
  const { inicio, fim } = limitesDoDia(hoje);
  const [d2, d4, d6] = await Promise.all([
    contarComFallback(sb, { tabela: 'analises', coluna: 'sequencia_d2_email_em', inicio, fim }),
    contarComFallback(sb, { tabela: 'analises', coluna: 'sequencia_d4_email_em', inicio, fim }),
    contarComFallback(sb, { tabela: 'analises', coluna: 'sequencia_d6_email_em', inicio, fim }),
  ]);
  return d2 + d4 + d6;
}

/** Aviso pra quem indicou, 1 por evento (lib/indicacao.js, migração 0051): mesma prioridade da sequência. */
export async function contarIndicacaoHoje(sb, hoje = diaBrasilia()) {
  const { inicio, fim } = limitesDoDia(hoje);
  return contarComFallback(sb, { tabela: 'analises', coluna: 'indicacao_email_em', inicio, fim });
}

/** As 2 campanhas únicas em cartaz (Réveillon 2027, Comece 2027), nas tabelas onde cada uma grava. */
export async function contarCampanhasHoje(sb, hoje = diaBrasilia()) {
  const { inicio, fim } = limitesDoDia(hoje);
  const [reveillonAnalises, reveillonPerfis, comece2027] = await Promise.all([
    contarComFallback(sb, { tabela: 'analises', coluna: 'reveillon2027_email_em', inicio, fim }),
    contarComFallback(sb, { tabela: 'seu_dia_perfis', coluna: 'reveillon2027_email_em', inicio, fim }),
    contarComFallback(sb, { tabela: 'analises', coluna: 'campanha2027_email_em', inicio, fim }),
  ]);
  return reveillonAnalises + reveillonPerfis + comece2027;
}

/** Mês Pessoal (base paga de tier2) + nutrição quinzenal de leads — a prioridade mais baixa do dia (migração 0046). */
export async function contarMesPessoalENutricaoHoje(sb, hoje = diaBrasilia()) {
  const { inicio, fim } = limitesDoDia(hoje);
  const [mesPessoal, nutricao] = await Promise.all([
    contarComFallback(sb, { tabela: 'analises', coluna: 'tier2_mes_pessoal_email_em', inicio, fim }),
    contarComFallback(sb, { tabela: 'analises', coluna: 'lead_nutricao_email_em', inicio, fim }),
  ]);
  return mesPessoal + nutricao;
}

/** Soma de tudo que já saiu hoje, por qualquer cron — a contagem central. */
export async function contarEnviadosHoje(sb, hoje = diaBrasilia()) {
  const [seuDia, pagantes, pixAbandonado, lembretes, sequencia, indicacao, campanhas, mesNutricao] = await Promise.all([
    contarSeuDiaHoje(sb, hoje),
    contarPagantesHoje(sb, hoje),
    contarPixAbandonadoHoje(sb, hoje),
    contarLembretesHoje(sb, hoje),
    contarSequenciaHoje(sb, hoje),
    contarIndicacaoHoje(sb, hoje),
    contarCampanhasHoje(sb, hoje),
    contarMesPessoalENutricaoHoje(sb, hoje),
  ]);
  return {
    seuDia, pagantes, pixAbandonado, lembretes, sequencia, indicacao, campanhas, mesNutricao,
    total: seuDia + pagantes + pixAbandonado + lembretes + sequencia + indicacao + campanhas + mesNutricao,
  };
}

/** Quanto ainda dá pra mandar hoje, com a folga de segurança — o teto das prioridades 1-4 (nunca reservado). */
export async function restanteHoje(sb, hoje = diaBrasilia()) {
  const { total } = await contarEnviadosHoje(sb, hoje);
  return Math.max(0, COTA_RESEND_DIA - FOLGA_DIARIA - total);
}

/** Quanto a campanha em cartaz e o Mês Pessoal/nutrição podem mandar hoje — `restanteHoje` menos a reserva pras prioridades 1-4. */
export async function restanteBaixaPrioridade(sb, hoje = diaBrasilia()) {
  return Math.max(0, (await restanteHoje(sb, hoje)) - RESERVA_PRIORIDADES_ALTAS);
}
