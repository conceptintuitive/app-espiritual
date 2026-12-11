// lib/campanha2027Email.js — campanha única de e-mail "Comece 2027 com o seu
// Manual" (dez/2026), pra quem fez o mapa (tabela `analises`) e não comprou o
// Manual. Mesmo esquema da campanha "Cor do Réveillon 2027"
// (lib/campanhaReveillonEmail.js): flag pra ligar/desligar, prévia antes de
// mandar, orçamento diário do Resend (reaproveita COTA_RESEND_DIA/
// FOLGA_DIARIA/contarSeuDiaHoje/contarLembretesHoje de lá — Seu Dia continua
// com prioridade), envio em lotes por dia, descadastro, nunca mandar 2x
// (campanha2027_email_em). Maioria pura: testada em
// tests/campanha2027Email.test.js (contarReveillonHoje é a única exceção —
// consulta o banco de propósito, só existe pra o cron e a prévia nunca
// mostrarem um número diferente do orçamento real).
//
// Diferença de escopo pro Réveillon: esta campanha é só pra quem já fez o
// quiz (tabela `analises`), nunca pra quem só tem perfil do Seu Dia sem mapa
// — por isso combinarCandidatos aqui lê só `analises`, 1 linha por e-mail.
//
// Visual igual aos e-mails do Seu Dia/Réveillon: reusa moldura/botao de
// lib/seuDiaEmail.js.

import { calcularAnoPessoal } from './calculos.js';
import { getPrecoManual, dentroDaJanela, PRECO_MANUAL_JANELA, PRECO_MANUAL_PADRAO } from './preco.js';
import { brl } from './planos.js';
import { emailValido } from './emailValidacao.js';
import { moldura, botao } from './seuDiaEmail.js';
import { CORES_ANO_PESSOAL, ANO_UNIVERSAL_2027, corDoAnoPessoal } from './reveillon2027.js';
import { problemasDeEstiloManual } from './manualEstilo.js';
import { problemasDoTexto } from './socialEditorial.js';
import { COTA_RESEND_DIA, FOLGA_DIARIA, contarSeuDiaHoje, contarLembretesHoje, limitesDoDia } from './campanhaReveillonEmail.js';
import { diaBrasilia } from './quizEtapas.js';

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Janela do envio real: 26/12/2026 a 20/01/2027 (decisão da Bianca) — se
// sobrepõe de propósito aos últimos dias do Réveillon (2026-12-03 a
// 2026-12-30). Nessa sobreposição o RÉVEILLON TEM PRIORIDADE na cota do
// Resend: contarReveillonHoje soma o que ele já mandou hoje e orcamentoDoDia
// desconta isso ANTES de sobrar orçamento pra esta campanha — por isso o cron
// desta campanha (app/api/cron/campanha-comece-2027) tem que rodar DEPOIS do
// cron do Réveillon (app/api/cron/campanha-reveillon) na agenda externa,
// senão a prioridade não vale (a campanha calcularia o orçamento antes do
// Réveillon ter mandado o lote do dia).
export const DATA_INICIO_CAMPANHA = '2026-12-26';
export const DATA_FIM_CAMPANHA = '2027-01-20';

/** Se hoje está dentro da janela de envio (início a fim, inclusive). */
export function campanhaAtiva(hoje = diaBrasilia()) {
  return hoje >= DATA_INICIO_CAMPANHA && hoje <= DATA_FIM_CAMPANHA;
}

/** Recebeu o e-mail do Réveillon nos últimos 7 dias? (filtro pedido pela Bianca, pra não empilhar 2 campanhas na mesma semana.) */
export function reveillonRecente(iso, agora = Date.now()) {
  if (!iso) return false;
  return agora - new Date(iso).getTime() < 7 * 86400000;
}

/**
 * 1 candidato por e-mail (case-insensitive), a partir das linhas de
 * `analises` já filtradas pela consulta (e-mail presente, data de
 * nascimento presente, não descadastrado). Fica de fora quem:
 *   - já pagou (qualquer linha com payment_status 'paid') — já tem o Manual;
 *   - tem origem 'teste' ou 'cortesia' em alguma linha (defensivo: hoje
 *     `origem` só é gravado em linha paga, já coberta pelo ponto acima);
 *   - recebeu o e-mail do Réveillon nos últimos 7 dias (reveillonRecente);
 *   - não tem e-mail em formato válido.
 * Com mais de uma análise sem pagar pro mesmo e-mail, usa a mais recente
 * (nome, data de nascimento e o id pro link).
 * @param {{ analises?: object[], agora?: number }} p
 * @returns {{ email, nome, dataNascimento, analiseId, createdAt }[]} mais recente primeiro
 */
export function combinarCandidatos({ analises = [], agora = Date.now() } = {}) {
  const porEmail = new Map();
  for (const r of analises) {
    const email = String(r.email || '').trim().toLowerCase();
    if (!email || !emailValido(email)) continue;
    if (!porEmail.has(email)) porEmail.set(email, []);
    porEmail.get(email).push(r);
  }

  const lista = [];
  for (const [email, linhas] of porEmail) {
    if (linhas.some((r) => r.payment_status === 'paid')) continue;
    if (linhas.some((r) => r.origem === 'teste' || r.origem === 'cortesia')) continue;
    if (linhas.some((r) => reveillonRecente(r.reveillon2027_email_em, agora))) continue;
    const ordenadas = linhas.slice().sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    const maisRecente = ordenadas[0];
    if (!maisRecente.data_nascimento) continue;
    lista.push({
      email,
      nome: maisRecente.nome || null,
      dataNascimento: maisRecente.data_nascimento,
      analiseId: maisRecente.id,
      createdAt: maisRecente.created_at,
    });
  }
  lista.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return lista;
}

// ── Orçamento diário (mesma cota do Resend do Réveillon: 100/dia, com folga) ─
export { COTA_RESEND_DIA, FOLGA_DIARIA };

/** Quanto esta campanha pode mandar HOJE, descontando Seu Dia, lembretes e (por segurança) o Réveillon. */
export function orcamentoDoDia({ enviadosSeuDiaHoje = 0, enviadosLembretesHoje = 0, enviadosReveillonHoje = 0 } = {}) {
  return Math.max(0, COTA_RESEND_DIA - enviadosSeuDiaHoje - enviadosLembretesHoje - enviadosReveillonHoje - FOLGA_DIARIA);
}

async function contarComFallback(sb, { tabela, coluna, inicio, fim }) {
  const { count, error } = await sb.from(tabela).select('*', { count: 'exact', head: true }).gte(coluna, inicio).lt(coluna, fim);
  if (error) {
    if (error.code !== '42703') console.error('[campanha2027Email] contar', tabela, coluna, error.message);
    return 0;
  }
  return count || 0;
}

/** Quanto a campanha do Réveillon já mandou hoje (analises + seu_dia_perfis), caso as janelas um dia se cruzem. */
export async function contarReveillonHoje(sb, hoje = diaBrasilia()) {
  const { inicio, fim } = limitesDoDia(hoje);
  const [a, p] = await Promise.all([
    contarComFallback(sb, { tabela: 'analises', coluna: 'reveillon2027_email_em', inicio, fim }),
    contarComFallback(sb, { tabela: 'seu_dia_perfis', coluna: 'reveillon2027_email_em', inicio, fim }),
  ]);
  return a + p;
}

export { contarSeuDiaHoje, contarLembretesHoje, limitesDoDia };

/**
 * Plano de envio: quantas pessoas por dia até zerar o total, a partir de
 * `dataInicio` (YYYY-MM-DD), supondo o mesmo orçamento todo dia (previsão
 * pra mostrar antes de ligar — o real do dia é recalculado na hora de enviar).
 * @returns {{ dia: string, quantidade: number, acumulado: number }[]}
 */
export function planoDeEnvio({ total, porDia, dataInicio }) {
  if (!total || !porDia) return [];
  const plano = [];
  let restante = total;
  let acumulado = 0;
  const [ano, mes, dia] = dataInicio.split('-').map(Number);
  let d = Date.UTC(ano, mes - 1, dia);
  while (restante > 0) {
    const quantidade = Math.min(porDia, restante);
    acumulado += quantidade;
    restante -= quantidade;
    plano.push({ dia: new Date(d).toISOString().slice(0, 10), quantidade, acumulado });
    d += 86400000;
  }
  return plano;
}

/** Link do Manual do Mapa da pessoa (ninguém nesta campanha pagou, então é sempre o paywall do /resultado). */
export function linkManual(base, analiseId) {
  return `${base}/resultado/${analiseId}?utm_source=email&utm_campaign=comece2027#comprar`;
}

/**
 * @param {{ nome?: string|null, anoPessoal: number, analiseId: string,
 *   base: string, createdAt: string, descadastro: string }} p
 */
export function montarEmailComece2027({ nome, anoPessoal, analiseId, base, createdAt, descadastro }) {
  const tema = corDoAnoPessoal(anoPessoal);
  if (!tema) throw new Error(`Ano Pessoal ${anoPessoal} sem tema na tabela`);
  const primeiroNome = String(nome || '').trim().split(/\s+/)[0] || '';
  const subject = primeiroNome ? `${primeiroNome}, o seu Ano Pessoal de 2027 é o ${anoPessoal}` : `O seu Ano Pessoal de 2027 é o ${anoPessoal}`;
  const ola = primeiroNome ? `${esc(primeiroNome)}, ` : '';

  const precoAtual = getPrecoManual(createdAt);
  const link = linkManual(base, analiseId);
  const rotulo = `Desbloquear o Manual do seu Mapa · ${brl(precoAtual)}`;

  const html = moldura({
    motivo: 'Você recebe este e-mail porque fez o seu mapa na Intuitive Concept.',
    descadastro,
    conteudo: `
    <p style="margin:0 0 10px;font-family:'Courier New',monospace;font-size:11px;letter-spacing:.24em;text-transform:uppercase;color:#f2c77b">Comece 2027</p>
    <h1 style="margin:0 0 14px;font-weight:400;font-size:34px;line-height:1.1;color:#f3e9da">${ola}o seu Ano Pessoal de 2027 é o <span style="color:#f2c77b">${anoPessoal}</span></h1>
    <p style="margin:0 0 22px;font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:#d9cbb8">${esc(tema.tema)}</p>
    <p style="margin:0 0 8px;padding-top:16px;border-top:1px solid rgba(242,199,123,.22);font-family:Arial,sans-serif;font-size:14px;line-height:1.6;color:#d9cbb8">O Manual do seu Mapa é o jeito de entrar no ano sabendo o seu padrão: onde fica o seu Ponto Cego, como você lida com Amor e com Dinheiro.</p>
    <p style="margin:0;font-family:Arial,sans-serif;font-size:14px;line-height:1.6;color:#b9a9c9">Pagamento único, não é assinatura — e vem com 30 dias do Intuitive Completo de bônus (Seu Dia, Previsão do Ano e Human Design), sem renovação automática.</p>
    ${botao(link, rotulo)}`,
  });

  const text = `${ola}o seu Ano Pessoal de 2027 é o ${anoPessoal}.\n${tema.tema}\n\nO Manual do seu Mapa é o jeito de entrar no ano sabendo o seu padrão: onde fica o seu Ponto Cego, como você lida com Amor e com Dinheiro.\n\nPagamento único, não é assinatura — e vem com 30 dias do Intuitive Completo de bônus (Seu Dia, Previsão do Ano e Human Design), sem renovação automática.\n\n${rotulo}: ${link}\n\n—\nNão quer mais receber? ${descadastro}`;

  return { subject, html, text, precoAtual, dentroDaJanela: dentroDaJanela(createdAt) };
}

/** Problemas de marca (vocabulário, contraste por negação, PROIBIDOS gerais) de um texto — usado nos testes e podia valer pra uma prévia futura. */
export function problemasDeMarca(texto) {
  return [...new Set([...problemasDeEstiloManual(texto), ...problemasDoTexto(texto)])];
}

export { PRECO_MANUAL_JANELA, PRECO_MANUAL_PADRAO, ANO_UNIVERSAL_2027, CORES_ANO_PESSOAL };
