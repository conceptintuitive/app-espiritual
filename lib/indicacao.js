// lib/indicacao.js — Indicação (dez/2026): cada mapa ganha um link
// `?ref=<id da análise>` pra compartilhar. Quando alguém faz o próprio mapa
// por esse link, quem indicou ganha o Manual por R$17 (PRECO_MANUAL_INDICACAO,
// lib/preco.js) por JANELA_INDICACAO_DIAS (7 dias) — mesmo mecanismo de
// "preço garantido" de lib/parceiras.js/lib/sequenciaMapa.js, aplicado na
// análise de quem indicou, não na de quem chegou pelo link.
//
// Link e captura: `?ref=<id>` é traduzido por lib/atribuicao.js#cliquesDaUrl
// em `utm_source=indicacao&utm_campaign=<id>` — reusa 100% do pipeline de
// atribuição que já existe (CapturaAtribuicao → localStorage ic_atrib →
// coletarAtribuicao() → body.atribuicao do gerar-analise e dos 3 checkouts),
// sem nenhum campo novo no front. `analiseIndicadoraDaAtribuicao` lê de volta
// o id de quem indicou, o mesmo papel de lib/parceiras.js#codigoDaAtribuicao.
//
// Crédito (creditarIndicacao, chamada em after() de gerar-analise, best
// effort): valida que o id de quem indicou existe e que o e-mail de quem
// chegou agora é diferente do e-mail de quem indicou (auto-indicação óbvia
// não conta), grava `indicado_por` na análise nova e grava/atualiza
// `indicacao_recompensa_em = agora` na análise de quem indicou — cada nova
// indicação estende a janela de 7 dias a partir do evento mais recente.
//
// Preço (precoManualComIndicacaoPorId, usada pelos 3 checkouts e por
// /api/indicacao-da-analise): nunca mais caro que o preço normal (R$17 já é
// menor que os R$27/R$47 de lib/preco.js, então basta devolver o valor fixo
// quando a janela está ativa). Atrás da flag INDICACAO ("on" liga — desligada
// de fábrica); as funções de preço e de crédito já checam a flag, pra nunca
// precisar duplicar esse "if" em cada chamador.
//
// Aviso por e-mail (processarLoteIndicacaoEmail, chamado pelo cron de
// lembretes com a MESMA prioridade da sequência — lib/envioCota.js): 1 por
// evento de indicação (não por indicador), travado em
// `analises.indicacao_email_em` NA LINHA DE QUEM CHEGOU (o evento), lido pelo
// `indicado_por` dela pra achar o e-mail de quem indicou. Sem janela de dias
// como a sequência — manda assim que sobrar orçamento na cota do dia.
//
// Migração 0051_indicacao.sql (opcional — sem ela nada quebra: `indicado_por`/
// `indicacao_recompensa_em`/`indicacao_email_em` ficam de fora do insert/update,
// 42703, e o lote de e-mail pula).
//
// Testes em tests/indicacao.test.js.

import { PRECO_MANUAL_INDICACAO, getPrecoManual } from './preco.js';
import { moldura, botao } from './seuDiaEmail.js';

export const JANELA_INDICACAO_DIAS = 7;
const JANELA_INDICACAO_MS = JANELA_INDICACAO_DIAS * 24 * 60 * 60 * 1000;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const normalizarEmail = (e) => String(e || '').trim().toLowerCase();

/** Liga/desliga a indicação inteira — "on" pra ativar (desligada de fábrica). */
export function indicacaoAtiva() {
  return process.env.INDICACAO === 'on';
}

/** Link de indicação dessa análise, pra compartilhar. */
export function linkIndicacao(baseUrl, analiseId) {
  return `${baseUrl}/?ref=${analiseId}`;
}

/** Dado o que já está salvo em analises.atribuicao, o id de quem indicou (ou null). */
export function analiseIndicadoraDaAtribuicao(atribuicao) {
  if (!atribuicao || atribuicao.utm_source !== 'indicacao') return null;
  const id = String(atribuicao.utm_campaign || '').trim();
  return UUID_RE.test(id) ? id : null;
}

/** Se `recompensaEm` ainda está dentro dos JANELA_INDICACAO_DIAS (7 dias). */
export function aindaNaJanelaIndicacao(recompensaEm, agora = Date.now()) {
  if (!recompensaEm) return false;
  return agora - new Date(recompensaEm).getTime() <= JANELA_INDICACAO_MS;
}

/**
 * Preço do Manual pra quem indicou: R$17 enquanto a janela de 7 dias da
 * última indicação estiver aberta, preço normal fora dela. Pura — quem chama
 * já leu `indicacao_recompensa_em` (ver precoManualComIndicacaoPorId).
 * @param {{ created_at: string, indicacao_recompensa_em?: string|null }} analise
 * @returns {{ preco: number, ativa: boolean, expiraEm: string|null }}
 */
export function precoManualComIndicacao(analise, agora = Date.now()) {
  const precoNormal = getPrecoManual(analise.created_at, agora);
  if (!indicacaoAtiva() || !aindaNaJanelaIndicacao(analise.indicacao_recompensa_em, agora)) {
    return { preco: precoNormal, ativa: false, expiraEm: null };
  }
  const expiraEm = new Date(new Date(analise.indicacao_recompensa_em).getTime() + JANELA_INDICACAO_MS).toISOString();
  return { preco: PRECO_MANUAL_INDICACAO, ativa: true, expiraEm };
}

/** Lê `indicacao_recompensa_em` numa consulta separada (mesma convenção de buscarSequenciaD6EmailEm). */
export async function buscarIndicacaoRecompensaEm(sb, analiseId) {
  if (!sb || !analiseId) return null;
  try {
    const { data, error } = await sb.from('analises').select('indicacao_recompensa_em').eq('id', analiseId).maybeSingle();
    if (error) return null;
    return data?.indicacao_recompensa_em || null;
  } catch {
    return null;
  }
}

/** Preço do Manual já considerando a indicação, só a partir do id da análise. Usada pelos 3 checkouts. */
export async function precoManualComIndicacaoPorId(sb, analise) {
  if (!indicacaoAtiva()) return { preco: getPrecoManual(analise.created_at), ativa: false, expiraEm: null };
  const indicacao_recompensa_em = await buscarIndicacaoRecompensaEm(sb, analise.id);
  return precoManualComIndicacao({ created_at: analise.created_at, indicacao_recompensa_em });
}

/**
 * Crédito da indicação (best effort, chamada em after() de gerar-analise):
 * se `atribuicao` veio de um link de indicação válido e a análise indicadora
 * existe com um e-mail diferente do de quem chegou agora, grava
 * `indicado_por` na análise nova e estende `indicacao_recompensa_em` (agora)
 * na análise de quem indicou. Nunca lança — qualquer falha só não credita.
 * @returns {{ ok: boolean, referrerId?: string, referrerEmail?: string }}
 */
export async function creditarIndicacao(sb, { novaAnaliseId, novoEmail, atribuicao, agora = new Date() }) {
  if (!indicacaoAtiva()) return { ok: false };
  const referrerId = analiseIndicadoraDaAtribuicao(atribuicao);
  if (!referrerId || referrerId === novaAnaliseId) return { ok: false };

  const { data: referrer, error: errReferrer } = await sb.from('analises').select('id, email').eq('id', referrerId).maybeSingle();
  if (errReferrer || !referrer) return { ok: false };
  if (normalizarEmail(referrer.email) === normalizarEmail(novoEmail)) return { ok: false }; // auto-indicação

  const { error: errNova } = await sb.from('analises').update({ indicado_por: referrerId }).eq('id', novaAnaliseId);
  if (errNova) return { ok: false };

  const { error: errRecompensa } = await sb.from('analises').update({ indicacao_recompensa_em: agora.toISOString() }).eq('id', referrerId);
  if (errRecompensa) return { ok: false };

  return { ok: true, referrerId, referrerEmail: referrer.email };
}

// ── E-mail de aviso pra quem indicou ────────────────────────────────────────

function primeiroNomeDe(nome) {
  return String(nome || '').trim().split(/\s+/)[0] || '';
}

/** @param {{ nome?: string|null, link: string, preco: number, expiraEm: string, descadastro: string }} p */
export function montarEmailIndicacao({ nome, link, preco, expiraEm, descadastro }) {
  const primeiroNome = primeiroNomeDe(nome);
  const subject = primeiroNome ? `${primeiroNome}, alguém fez o mapa pelo seu link` : 'Alguém fez o mapa pelo seu link';
  const ola = primeiroNome ? `${primeiroNome}, ` : '';
  const frase = `Alguém acabou de fazer o próprio mapa pelo link que você mandou. Por isso, o Manual do seu Mapa está por R$${preco} por 7 dias.`;

  const html = moldura({
    motivo: 'Você recebe este e-mail porque fez o seu mapa na Intuitive Concept.',
    descadastro,
    conteudo: `
    <p style="margin:0 0 10px;font-family:'Courier New',monospace;font-size:11px;letter-spacing:.24em;text-transform:uppercase;color:#f2c77b">Indicação</p>
    <h1 style="margin:0 0 14px;font-weight:400;font-size:34px;line-height:1.1;color:#f3e9da">${ola}alguém fez o mapa pelo seu link</h1>
    <p style="margin:0 0 22px;font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#d9cbb8">${frase}</p>
    ${botao(link, `Desbloquear o Manual · R$${preco}`)}`,
  });

  const text = `${ola}alguém fez o mapa pelo seu link.\n\n${frase}\n\n${link}\n\nNão quer mais receber? ${descadastro}`;

  return { subject, html, text };
}

// ── Lote do cron de lembretes ───────────────────────────────────────────────

/**
 * Avisa quem indicou, 1x por evento (trava em `indicacao_email_em`, na linha
 * de quem chegou pelo link — `indicado_por` aponta pra quem indicou). Sem
 * janela de dias, como a sequência: manda assim que sobrar orçamento na cota
 * do dia (mesma prioridade da sequência, lib/envioCota.js).
 */
export async function processarLoteIndicacaoEmail({ supabase, resend, baseUrl, agora = Date.now(), limite = 100 }) {
  if (!indicacaoAtiva()) return { candidatos: 0, enviados: 0, motivo: 'desligada' };
  if (limite <= 0) return { candidatos: 0, enviados: 0, motivo: 'sem orçamento hoje' };

  const { data, error } = await supabase
    .from('analises')
    .select('id, indicado_por')
    .not('indicado_por', 'is', null)
    .is('indicacao_email_em', null)
    .order('created_at', { ascending: true })
    .limit(limite);

  if (error) {
    if (error.code === '42703') return { pulado: true, motivo: 'migração 0051' };
    throw error;
  }

  let enviados = 0;
  for (const row of data || []) {
    const { data: referrer, error: errReferrer } = await supabase
      .from('analises')
      .select('id, nome, email, created_at, indicacao_recompensa_em')
      .eq('id', row.indicado_por)
      .maybeSingle();
    if (errReferrer || !referrer?.email) {
      // Sem como achar quem indicou (apagado?): marca como tratado pra não tentar de novo.
      await supabase.from('analises').update({ indicacao_email_em: new Date().toISOString() }).eq('id', row.id);
      continue;
    }

    const { preco, ativa, expiraEm } = precoManualComIndicacao(referrer, agora);
    if (!ativa) continue; // ainda vai ser recalculado numa próxima execução

    const link = `${baseUrl}/resultado/${referrer.id}#comprar`;
    const descadastro = `${baseUrl}/api/unsubscribe?id=${referrer.id}`;
    const msg = montarEmailIndicacao({ nome: referrer.nome, link, preco, expiraEm, descadastro });
    try {
      const { error: errEnvio } = await resend.emails.send({ from: 'acesso@intuitiveconcept.com.br', to: referrer.email, subject: msg.subject, html: msg.html, text: msg.text });
      if (errEnvio) throw new Error(errEnvio.message);
      await supabase.from('analises').update({ indicacao_email_em: new Date().toISOString() }).eq('id', row.id);
      enviados += 1;
    } catch (sendError) {
      console.error('[indicacao] envio', row.id, sendError?.message || sendError);
    }
  }

  return { candidatos: data?.length || 0, enviados };
}
