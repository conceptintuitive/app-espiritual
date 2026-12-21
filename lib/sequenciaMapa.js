// lib/sequenciaMapa.js — sequência de quem fez o mapa e não comprou (dez/2026,
// achado na auditoria de automação de vendas: a nutrição de antes não entregava
// nenhum trecho real do mapa da pessoa). 3 e-mails sem IA nova, só com o que já
// existe antes da compra, substituindo a nutrição quinzenal nos primeiros 7
// dias (ela passa a começar no dia 8 — ver `sequenciaAtiva`/processarLoteLeadsSemanal
// em app/api/cron/lembretes/route.js):
//   dia 2: um trecho real do texto de Amor (já gerado em gerar-analise,
//          existe mesmo sem pagar) — lib/resultadoManual.js#primeirasFrases
//          no mesmo `amor_gerado.pattern` que o /resultado já revela.
//   dia 4: o Seu 2027 por regra — Ano Pessoal + a carta (lib/tarotAnoPessoal2027.js)
//          com voce/conselho do próprio Arcano (lib/tarot.js, os mesmos
//          campos das tiragens de tarô), sem o parágrafo explicativo da
//          página; termina com o gancho do "Seu <ano>" do Manual.
//   dia 6: "onde você se divide" no mesmo formato do /resultado
//          (destaqueDoMapa, lib/mapaSintese.js — nome das duas forças, a
//          frase de tensão e de qual sistema vem cada força; nunca
//          `.conselho`, que é conteúdo do Manual) + garantia de 7 dias +
//          reabre R$27 por 48h, uma vez só (mesmo mecanismo de "preço
//          garantido" da campanha, por pessoa em vez de por campanha).
// Para sozinha quando a pessoa compra (payment_status muda, sai do SELECT)
// ou se descadastra (unsubscribed). Atrás da flag SEQUENCIA_MAPA_EMAIL
// ("on" liga — desligada de fábrica, mesmo padrão de SOCIAL_AUTOMACAO);
// `sequenciaAtiva()` é só a leitura da env var — quem checa antes de chamar
// os 3 lotes é app/api/cron/lembretes/route.js, mesmo padrão de
// CAMPANHA_COMECE_2027_EMAIL/CAMPANHA_REVEILLON_EMAIL nos crons de campanha
// (a flag não entra dentro de processarLoteSequenciaDiaN, pra essas funções
// continuarem testáveis sem mexer em env var).
//
// Trava por e-mail: `sequencia_d2_email_em`/`sequencia_d4_email_em`/
// `sequencia_d6_email_em` (migração 0050_sequencia_mapa.sql, opcional — sem
// ela os 3 lotes pulam, 42703). Sem o dado necessário pronto ainda (ex.
// amor_gerado falhou na IA) o lote PULA sem travar, pra tentar de novo na
// próxima execução dentro da mesma janela — se a janela fechar sem sucesso,
// a pessoa simplesmente não recebe aquele e-mail (raro; não há dado novo pra
// gerar, então não adianta re-tentar fora da janela).
//
// Visual igual às outras campanhas: reusa moldura/botao de lib/seuDiaEmail.js.
// Maioria pura, testada em tests/sequenciaMapa.test.js; os `processarLote*`
// e `buscarSequenciaD6EmailEm` consultam o banco de propósito.

import { moldura, botao } from './seuDiaEmail.js';
import { PRECO_MANUAL_JANELA, getPrecoManual, quandoBrasilia } from './preco.js';
import { calcularAnoPessoal } from './calculos.js';
import { cartaDoAnoPessoal2027 } from './tarotAnoPessoal2027.js';
import { ARCANOS_MAIORES } from './tarot.js';
import { sistemasDaPessoa, destaqueDoMapa } from './mapaSintese.js';
import { primeirasFrases, GARANTIA_7_DIAS } from './resultadoManual.js';
import { problemasDeEstiloManual } from './manualEstilo.js';
import { problemasDoTexto } from './socialEditorial.js';

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ANO_ALVO = 2027;

/** Liga/desliga a sequência inteira — "on" pra ativar (desligada de fábrica). */
export function sequenciaAtiva() {
  return process.env.SEQUENCIA_MAPA_EMAIL === 'on';
}

/** Janelas dos 3 lotes: N dias ± 1h de folga (mesmo estilo do lote24h, pra cobrir o intervalo entre execuções do cron). */
export const JANELA_DIAS = { d2: 2, d4: 4, d6: 6 };
const FOLGA_MIN = 60;

function primeiroNomeDe(nome) {
  return String(nome || '').trim().split(/\s+/)[0] || '';
}

// ── Dia 2: trecho real do Amor ──────────────────────────────────────────────

/** @param {{ nome?: string|null, excerto: string, link: string, descadastro: string }} p */
export function montarEmailDia2({ nome, excerto, link, descadastro }) {
  const primeiroNome = primeiroNomeDe(nome);
  const subject = primeiroNome ? `${primeiroNome}, um trecho do seu Amor` : 'Um trecho do seu Amor';
  const ola = primeiroNome ? `${esc(primeiroNome)}, ` : '';

  const html = moldura({
    motivo: 'Você recebe este e-mail porque fez o seu mapa na Intuitive Concept.',
    descadastro,
    conteudo: `
    <p style="margin:0 0 10px;font-family:'Courier New',monospace;font-size:11px;letter-spacing:.24em;text-transform:uppercase;color:#f2c77b">Do seu mapa</p>
    <h1 style="margin:0 0 14px;font-weight:400;font-size:34px;line-height:1.1;color:#f3e9da">${ola}um trecho do seu Amor</h1>
    <p style="margin:0 0 22px;font-family:Georgia,serif;font-style:italic;font-size:19px;line-height:1.5;color:#f2c77b">"${esc(excerto)}"</p>
    <p style="margin:0 0 22px;font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#d9cbb8">Isso já está no seu Mapa grátis. O que fazer com esse padrão, e como ele aparece no dinheiro e nos seus bloqueios, está no Manual.</p>
    ${botao(link, 'Ver o meu mapa')}`,
  });

  const text = `${ola}um trecho do seu Amor.\n\n"${excerto}"\n\nIsso já está no seu Mapa grátis. O que fazer com esse padrão, e como ele aparece no dinheiro e nos seus bloqueios, está no Manual.\n\n${link}\n\nNão quer mais receber? ${descadastro}`;

  return { subject, html, text };
}

// ── Dia 4: Seu 2027 (Ano Pessoal + carta do tarô) ──────────────────────────

// Nome da carta na linha de cima (mono) + voce/conselho do próprio Arcano
// (lib/tarot.js, os mesmos campos das tiragens de tarô) em vez do parágrafo
// explicativo de TEXTO_CARTA_ANO_2027 ("Arcano sem número", "tabelas de
// numerologia do tarô"...), que é conteúdo pra página, não pra um e-mail
// curto — aqui só o que a carta pede da pessoa em 2027.
const GANCHO_DIA4 = 'O seu 2027 mês a mês, com o ano chinês diante do seu mapa, está no Manual.';

/** @param {{ nome?: string|null, anoPessoal: number, nomeCarta: string, voce: string, conselho: string, link: string, descadastro: string }} p */
export function montarEmailDia4({ nome, anoPessoal, nomeCarta, voce, conselho, link, descadastro }) {
  const primeiroNome = primeiroNomeDe(nome);
  const subject = primeiroNome ? `${primeiroNome}, o que 2027 pede de você` : 'O que 2027 pede de você';
  const ola = primeiroNome ? `${esc(primeiroNome)}, ` : '';
  const corpo = `${voce} ${conselho}`;

  const html = moldura({
    motivo: 'Você recebe este e-mail porque fez o seu mapa na Intuitive Concept.',
    descadastro,
    conteudo: `
    <p style="margin:0 0 10px;font-family:'Courier New',monospace;font-size:11px;letter-spacing:.24em;text-transform:uppercase;color:#f2c77b">Seu 2027</p>
    <h1 style="margin:0 0 14px;font-weight:400;font-size:34px;line-height:1.1;color:#f3e9da">${ola}o que 2027 pede de você</h1>
    <p style="margin:0 0 10px;font-family:'Courier New',monospace;font-size:12px;letter-spacing:.08em;color:#b9a9c9">Seu Ano Pessoal em 2027 é o <span style="color:#f2c77b">${anoPessoal}</span> · a carta é ${esc(nomeCarta)}</p>
    <p style="margin:0 0 18px;font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#d9cbb8">${esc(corpo)}</p>
    <p style="margin:0 0 22px;font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#d9cbb8">${esc(GANCHO_DIA4)}</p>
    ${botao(link, 'Ver o meu mapa')}`,
  });

  const text = `${ola}o que 2027 pede de você.\n\nSeu Ano Pessoal em 2027 é o ${anoPessoal} · a carta é ${nomeCarta}\n\n${corpo}\n\n${GANCHO_DIA4}\n\n${link}\n\nNão quer mais receber? ${descadastro}`;

  return { subject, html, text };
}

// ── Dia 6: "onde você se divide" igual ao /resultado + garantia + preço reaberto ──

// Mesmo texto de app/resultado/[id]/SinteseMapa.js#deOnde ("do seu signo
// solar (Sagitário)", "da sua astrologia chinesa (Metal Yin) e do seu anjo
// da guarda (Nithael)") — duplicado aqui (6 linhas, estável) em vez de
// importado de um Client Component de página pra dentro de uma lib de e-mail.
const DE_ONDE_PREFIXO = { 'Astrologia chinesa': 'da sua' };
const minusculoSistema = (s) => (s.startsWith('Kin') ? s : s.charAt(0).toLowerCase() + s.slice(1));
function deOnde(quem) {
  const itens = quem.map((q) => `${DE_ONDE_PREFIXO[q.sistema] || 'do seu'} ${minusculoSistema(q.sistema)} (${q.valor})`);
  return itens.length <= 1 ? itens.join('') : `${itens.slice(0, -1).join(', ')} e ${itens[itens.length - 1]}`;
}

/**
 * O bloco "Onde você se divide" de destaqueDoMapa, no mesmo formato do
 * /resultado: nome das duas forças, a frase de tensão e de qual sistema vem
 * cada força. Sem tensão (raro, ~3,5% dos mapas), cai pra um texto mais
 * simples a partir da convergência; sem nenhum dos dois, null (o lote pula).
 */
export function blocoDivisao(destaque) {
  const t = destaque.tensao;
  if (t) {
    return {
      titulo: `${t.nomeA} × ${t.nomeB}`,
      frase: t.frase,
      origem: `${t.nomeA} vem ${deOnde(t.quemA)}. ${t.nomeB} vem ${deOnde(t.quemB)}.`,
      cta: 'O que fazer com essa divisão está no Manual.',
    };
  }
  const c = destaque.convergencia;
  if (c) return { titulo: null, frase: c.frase, origem: null, cta: 'O que fazer com isso está no Manual.' };
  return null;
}

/** @param {{ nome?: string|null, divisao: { titulo: string|null, frase: string, origem: string|null, cta: string }, link: string, descadastro: string, expiraEm?: number|string|null, agora?: number }} p */
export function montarEmailDia6({ nome, divisao, link, descadastro, expiraEm = null, agora = Date.now() }) {
  const primeiroNome = primeiroNomeDe(nome);
  const subject = primeiroNome ? `${primeiroNome}, onde você se divide` : 'Onde você se divide';
  const ola = primeiroNome ? `${esc(primeiroNome)}, ` : '';

  const expiraMs = expiraEm ? new Date(expiraEm).getTime() : null;
  const fraseP = expiraMs
    ? `O Manual do seu Mapa reabre por R$ ${PRECO_MANUAL_JANELA} até ${quandoBrasilia(expiraMs, agora)}.`
    : '';
  const linhaPrecoHtml = fraseP
    ? `<p style="margin:0 0 22px;font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#f2c77b">${esc(fraseP)}</p>`
    : '';
  const linhaPrecoText = fraseP ? `${fraseP}\n\n` : '';

  const tituloHtml = divisao.titulo
    ? `<h2 style="margin:0 0 10px;font-weight:400;font-size:22px;line-height:1.2;color:#f3e9da">${esc(divisao.titulo)}</h2>`
    : '';
  const origemHtml = divisao.origem
    ? `<p style="margin:0 0 18px;font-family:Arial,sans-serif;font-size:13px;line-height:1.6;color:#b9a9c9">${esc(divisao.origem)}</p>`
    : '';

  const html = moldura({
    motivo: 'Você recebe este e-mail porque fez o seu mapa na Intuitive Concept.',
    descadastro,
    conteudo: `
    <p style="margin:0 0 10px;font-family:'Courier New',monospace;font-size:11px;letter-spacing:.24em;text-transform:uppercase;color:#f2c77b">Antes de fechar</p>
    <h1 style="margin:0 0 14px;font-weight:400;font-size:34px;line-height:1.1;color:#f3e9da">${ola}onde você se divide</h1>
    ${tituloHtml}
    <p style="margin:0 0 10px;font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:#d9cbb8">${esc(divisao.frase)}</p>
    ${origemHtml}
    <p style="margin:0 0 22px;font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#d9cbb8">${esc(divisao.cta)}</p>
    <p style="margin:0 0 22px;font-family:Arial,sans-serif;font-size:14px;line-height:1.6;color:#b9a9c9">${esc(GARANTIA_7_DIAS)}</p>
    ${linhaPrecoHtml}${botao(link, 'Desbloquear o Manual do seu Mapa')}`,
  });

  const tituloTexto = divisao.titulo ? `${divisao.titulo}\n\n` : '';
  const origemTexto = divisao.origem ? `${divisao.origem}\n\n` : '';
  const text = `${ola}onde você se divide.\n\n${tituloTexto}${divisao.frase}\n\n${origemTexto}${divisao.cta}\n\n${GARANTIA_7_DIAS}\n\n${linhaPrecoText}${link}\n\nNão quer mais receber? ${descadastro}`;

  return { subject, html, text };
}

/**
 * Problemas de marca (vocabulário, contraste por negação, PROIBIDOS gerais) — usado nos testes.
 * `problemasDoTexto` (o detector dos posts sociais) bane qualquer "garante/garantia" como
 * promessa de resultado — correto pra texto místico, errado pra uma garantia de dinheiro de
 * volta de verdade. `GARANTIA_7_DIAS` já é texto existente do /resultado (nunca passou por esse
 * detector lá); tiramos essa frase exata antes de rodar o check mais estrito, sem abrir exceção
 * pra nenhum outro "garante" que apareça por acidente no resto do texto.
 */
export function problemasDeMarca(texto) {
  const semGarantiaConhecida = String(texto || '').split(GARANTIA_7_DIAS).join('');
  return [...new Set([...problemasDeEstiloManual(texto), ...problemasDoTexto(semGarantiaConhecida)])];
}

// ── Preço reaberto do dia 6 (mesmo mecanismo da campanha "Comece 2027",
// lib/campanha2027Email.js#precoManualComCampanha2027 — aqui por pessoa) ───

export const JANELA_SEQUENCIA_D6_HORAS = 48;
const JANELA_SEQUENCIA_D6_MS = JANELA_SEQUENCIA_D6_HORAS * 60 * 60 * 1000;

/** Se `sequenciaD6EmailEm` ainda está dentro das 48h do preço reaberto. */
export function aindaNaJanelaSequencia(sequenciaD6EmailEm, agora = Date.now()) {
  if (!sequenciaD6EmailEm) return false;
  return agora - new Date(sequenciaD6EmailEm).getTime() <= JANELA_SEQUENCIA_D6_MS;
}

/**
 * Preço do Manual pra quem recebeu o e-mail do dia 6: R$27 garantido por 48h
 * a partir do envio, nunca mais caro que o preço normal. Fora da janela (ou
 * nunca recebeu), cai no preço normal de sempre (getPrecoManual).
 * @param {{ created_at: string, sequencia_d6_email_em?: string|null }} analise
 * @returns {{ preco: number, ativa: boolean, expiraEm: string|null }}
 */
export function precoManualComSequencia(analise, agora = Date.now()) {
  const precoNormal = getPrecoManual(analise.created_at, agora);
  if (!aindaNaJanelaSequencia(analise.sequencia_d6_email_em, agora)) return { preco: precoNormal, ativa: false, expiraEm: null };
  const expiraEm = new Date(new Date(analise.sequencia_d6_email_em).getTime() + JANELA_SEQUENCIA_D6_MS).toISOString();
  return { preco: PRECO_MANUAL_JANELA, ativa: true, expiraEm };
}

/** Lê `sequencia_d6_email_em` numa consulta SEPARADA (mesma convenção de buscarCampanha2027EmailEm/buscarAtribuicao). */
export async function buscarSequenciaD6EmailEm(sb, analiseId) {
  if (!sb || !analiseId) return null;
  try {
    const { data, error } = await sb.from('analises').select('sequencia_d6_email_em').eq('id', analiseId).single();
    if (error) return null;
    return data?.sequencia_d6_email_em || null;
  } catch {
    return null;
  }
}

/** Preço do Manual já considerando o dia 6 da sequência, só a partir do id da análise. Usada pelos 3 checkouts. */
export async function precoManualComSequenciaPorId(sb, analise) {
  const sequencia_d6_email_em = await buscarSequenciaD6EmailEm(sb, analise.id);
  return precoManualComSequencia({ created_at: analise.created_at, sequencia_d6_email_em });
}

// ── Lotes do cron de lembretes ──────────────────────────────────────────────

async function enviarEMarcar({ supabase, resend, row, coluna, msg, link }) {
  const { error: errEnvio } = await resend.emails.send({ from: 'acesso@intuitiveconcept.com.br', to: row.email, subject: msg.subject, html: msg.html, text: msg.text });
  if (errEnvio) throw new Error(errEnvio.message);
  await supabase.from('analises').update({ [coluna]: new Date().toISOString() }).eq('id', row.id);
}

/** Lote do dia 2: trecho real do Amor (amor_gerado.pattern, já existe antes do pagamento). */
export async function processarLoteSequenciaDia2({ supabase, resend, baseUrl, agora = Date.now(), limite = 100 }) {
  if (limite <= 0) return { candidatos: 0, enviados: 0, motivo: 'sem orçamento hoje' };
  const dias = JANELA_DIAS.d2;
  const desde = new Date(agora - (dias * 24 * 60 + FOLGA_MIN) * 60_000).toISOString();
  const ate = new Date(agora - (dias * 24 * 60 - FOLGA_MIN) * 60_000).toISOString();

  const { data, error } = await supabase
    .from('analises')
    .select('id, nome, email, amor_gerado')
    .neq('payment_status', 'paid')
    .is('sequencia_d2_email_em', null)
    .not('email', 'is', null)
    .or('unsubscribed.is.null,unsubscribed.eq.false')
    .gte('created_at', desde)
    .lte('created_at', ate)
    .limit(limite);

  if (error) {
    if (error.code === '42703') return { pulado: true, motivo: 'migração 0050' };
    throw error;
  }

  let enviados = 0;
  for (const row of data || []) {
    let amor;
    try { amor = JSON.parse(row.amor_gerado); } catch { amor = null; }
    const excerto = amor?.pattern ? primeirasFrases(amor.pattern, 1).texto : null;
    if (!excerto) continue; // sem o dado ainda — tenta de novo na próxima execução dentro da janela

    const link = `${baseUrl}/resultado/${row.id}`;
    const descadastro = `${baseUrl}/api/unsubscribe?id=${row.id}`;
    const msg = montarEmailDia2({ nome: row.nome, excerto, link, descadastro });
    try {
      await enviarEMarcar({ supabase, resend, row, coluna: 'sequencia_d2_email_em', msg, link });
      enviados += 1;
    } catch (sendError) {
      console.error('[sequenciaMapa] dia2 envio', row.id, sendError?.message || sendError);
    }
  }

  return { candidatos: data?.length || 0, enviados };
}

/** Lote do dia 4: Ano Pessoal 2027 + a carta do tarô (pura conta, sem IA). */
export async function processarLoteSequenciaDia4({ supabase, resend, baseUrl, agora = Date.now(), limite = 100 }) {
  if (limite <= 0) return { candidatos: 0, enviados: 0, motivo: 'sem orçamento hoje' };
  const dias = JANELA_DIAS.d4;
  const desde = new Date(agora - (dias * 24 * 60 + FOLGA_MIN) * 60_000).toISOString();
  const ate = new Date(agora - (dias * 24 * 60 - FOLGA_MIN) * 60_000).toISOString();

  const { data, error } = await supabase
    .from('analises')
    .select('id, nome, email, data_nascimento')
    .neq('payment_status', 'paid')
    .is('sequencia_d4_email_em', null)
    .not('email', 'is', null)
    .not('data_nascimento', 'is', null)
    .or('unsubscribed.is.null,unsubscribed.eq.false')
    .gte('created_at', desde)
    .lte('created_at', ate)
    .limit(limite);

  if (error) {
    if (error.code === '42703') return { pulado: true, motivo: 'migração 0050' };
    throw error;
  }

  let enviados = 0;
  for (const row of data || []) {
    const anoPessoal = calcularAnoPessoal(row.data_nascimento, ANO_ALVO);
    const carta = anoPessoal ? cartaDoAnoPessoal2027(anoPessoal) : null;
    const arcano = carta ? ARCANOS_MAIORES[carta.arcanoId] : null;
    if (!arcano) continue;

    const link = `${baseUrl}/resultado/${row.id}`;
    const descadastro = `${baseUrl}/api/unsubscribe?id=${row.id}`;
    const msg = montarEmailDia4({ nome: row.nome, anoPessoal, nomeCarta: carta.nome, voce: arcano.voce, conselho: arcano.conselho, link, descadastro });
    try {
      await enviarEMarcar({ supabase, resend, row, coluna: 'sequencia_d4_email_em', msg, link });
      enviados += 1;
    } catch (sendError) {
      console.error('[sequenciaMapa] dia4 envio', row.id, sendError?.message || sendError);
    }
  }

  return { candidatos: data?.length || 0, enviados };
}

/** Lote do dia 6: "onde você se divide" + garantia + reabre R$27 por 48h (uma vez só). */
export async function processarLoteSequenciaDia6({ supabase, resend, baseUrl, agora = Date.now(), limite = 100 }) {
  if (limite <= 0) return { candidatos: 0, enviados: 0, motivo: 'sem orçamento hoje' };
  const dias = JANELA_DIAS.d6;
  const desde = new Date(agora - (dias * 24 * 60 + FOLGA_MIN) * 60_000).toISOString();
  const ate = new Date(agora - (dias * 24 * 60 - FOLGA_MIN) * 60_000).toISOString();

  const { data, error } = await supabase
    .from('analises')
    .select('id, nome, email, data_nascimento, hora_nascimento, fuso_iana, longitude')
    .neq('payment_status', 'paid')
    .is('sequencia_d6_email_em', null)
    .not('email', 'is', null)
    .not('data_nascimento', 'is', null)
    .or('unsubscribed.is.null,unsubscribed.eq.false')
    .gte('created_at', desde)
    .lte('created_at', ate)
    .limit(limite);

  if (error) {
    if (error.code === '42703') return { pulado: true, motivo: 'migração 0050' };
    throw error;
  }

  let enviados = 0;
  for (const row of data || []) {
    let divisao = null;
    try {
      const cidade = row.fuso_iana ? { tz: row.fuso_iana, lon: typeof row.longitude === 'number' ? row.longitude : null } : null;
      const sistemas = sistemasDaPessoa({ dataNascimento: row.data_nascimento, hora: row.hora_nascimento || null, cidade });
      divisao = blocoDivisao(destaqueDoMapa(sistemas));
    } catch (calcError) {
      console.error('[sequenciaMapa] dia6 calculo', row.id, calcError?.message || calcError);
    }
    if (!divisao) continue; // mapa sem tensão nem convergência (raro) — pula, não trava

    const link = `${baseUrl}/resultado/${row.id}#comprar`;
    const descadastro = `${baseUrl}/api/unsubscribe?id=${row.id}`;
    const agoraIso = new Date(agora).toISOString();
    // expiraEm calculado a partir de agoraIso: o próprio envio é o início da janela de 48h.
    const expiraEm = new Date(agora + JANELA_SEQUENCIA_D6_MS).toISOString();
    const msg = montarEmailDia6({ nome: row.nome, divisao, link, descadastro, expiraEm, agora });
    try {
      const { error: errEnvio } = await resend.emails.send({ from: 'acesso@intuitiveconcept.com.br', to: row.email, subject: msg.subject, html: msg.html, text: msg.text });
      if (errEnvio) throw new Error(errEnvio.message);
      await supabase.from('analises').update({ sequencia_d6_email_em: agoraIso }).eq('id', row.id);
      enviados += 1;
    } catch (sendError) {
      console.error('[sequenciaMapa] dia6 envio', row.id, sendError?.message || sendError);
    }
  }

  return { candidatos: data?.length || 0, enviados };
}
