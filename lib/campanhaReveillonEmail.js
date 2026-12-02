// lib/campanhaReveillonEmail.js — campanha única de e-mail "Cor do Réveillon
// 2027" (dez/2026), pra toda a base (quiz + Seu Dia) que aceita e-mail e não
// se descadastrou. Maioria pura: testado em tests/campanhaReveillonEmail.test.js
// (as duas exceções, contarSeuDiaHoje/contarLembretesHoje, consultam o banco
// de propósito — só existem pra o cron e a prévia nunca mostrarem números
// diferentes do orçamento real). O cron (app/api/cron/campanha-reveillon/route.js)
// é quem consulta o banco, reserva e envia; a prévia
// (app/api/admin/campanha-reveillon-previa/route.js) usa as mesmas funções
// pra mostrar a conta e o e-mail antes de ligar.
//
// Visual igual aos e-mails do Seu Dia: reusa moldura/botao de lib/seuDiaEmail.js.

import { CORES_ANO_PESSOAL, ANO_UNIVERSAL_2027, corDoAnoPessoal } from './reveillon2027.js';
import { moldura, botao } from './seuDiaEmail.js';
import { diaBrasilia } from './quizEtapas.js';

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Janela do envio real: começa em DATA_INICIO_CAMPANHA, para em DATA_FIM_CAMPANHA
// mesmo que ainda sobre gente (combinado com a Bianca — a base de 1.347
// pessoas não cabia a tempo com um teto fixo de 40/dia; ver orcamentoDoDia).
export const DATA_INICIO_CAMPANHA = '2026-12-03';
export const DATA_FIM_CAMPANHA = '2026-12-30';

/**
 * Junta os candidatos de `analises` (quiz) e `seu_dia_perfis` (Seu Dia), um
 * por e-mail: nome/data de nascimento da linha mais recente de `analises`
 * (ou do perfil, se a pessoa só tem perfil); `pago`/`analiseId` preferem uma
 * linha PAGA se existir entre as análises da pessoa, mesmo que não seja a
 * mais recente (refez o quiz depois de comprar não devia perder o Manual).
 * Cada lado já deve vir filtrado (e-mail, sem descadastro, com data de
 * nascimento) — esta função só junta e ordena, não filtra.
 * @returns {{ email, nome, dataNascimento, analiseId, pago, prioridade }[]} mais recente primeiro
 */
export function combinarCandidatos({ analises = [], perfis = [] }) {
  const porEmailAnalises = new Map();
  for (const r of analises) {
    const email = String(r.email || '').trim().toLowerCase();
    if (!email) continue;
    if (!porEmailAnalises.has(email)) porEmailAnalises.set(email, []);
    porEmailAnalises.get(email).push(r);
  }
  const porEmailPerfil = new Map();
  for (const r of perfis) {
    const email = String(r.email || '').trim().toLowerCase();
    if (email) porEmailPerfil.set(email, r);
  }

  const lista = [];
  for (const email of new Set([...porEmailAnalises.keys(), ...porEmailPerfil.keys()])) {
    const linhas = (porEmailAnalises.get(email) || []).slice().sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    const maisRecente = linhas[0] || null;
    const paga = linhas.find((r) => r.payment_status === 'paid') || null;
    const perfil = porEmailPerfil.get(email) || null;
    const dataNascimento = maisRecente?.data_nascimento || perfil?.data_nascimento || null;
    if (!dataNascimento) continue;
    const analisePraLink = paga || maisRecente;
    lista.push({
      email,
      nome: maisRecente?.nome || perfil?.nome || null,
      dataNascimento,
      analiseId: analisePraLink?.id || null,
      pago: !!paga,
      prioridade: new Date(maisRecente?.created_at || perfil?.criado_em || 0).getTime(),
    });
  }
  lista.sort((a, b) => b.prioridade - a.prioridade);
  return lista;
}

/** Início/fim (ISO, exclusivo) do dia de Brasília de um candidato, pra range query. */
export function limitesDoDia(hoje = diaBrasilia()) {
  const inicio = new Date(`${hoje}T00:00:00-03:00`);
  const fim = new Date(inicio.getTime() + 86400000);
  return { inicio: inicio.toISOString(), fim: fim.toISOString() };
}

// ── Orçamento diário (Resend: 100 e-mails/dia, somando TUDO que o site manda) ─
// Dinâmico (ajuste de dez/2026 — um teto fixo de 40/dia não dava tempo de
// alcançar a base de 1.347 pessoas antes de DATA_FIM_CAMPANHA): a campanha usa
// o que sobra depois do Seu Dia (sempre prioridade) e dos lotes do cron de
// lembretes já enviados hoje, com uma folga de segurança. A nutrição
// quinzenal fica pausada enquanto a campanha estiver no ar (ver
// app/api/cron/lembretes/route.js#processarLoteLeadsSemanal), então ela entra
// com 0 nessa conta. A campanha nunca soma mais do que falta pro teto do dia
// (COTA_RESEND_DIA - FOLGA_DIARIA = 90): se Seu Dia + lembretes já usaram 90
// ou mais, ela manda 0. Então, contanto que Seu Dia + lembretes continuem
// dentro desse teto por conta própria (como sempre foram, com os limites
// próprios de cada lote), o dia inteiro nunca passa de 90 e-mails e o mês
// (até 31 dias) nunca passa de 90 × 31 = 2.790, dentro do limite mensal de
// 3.000 do plano grátis do Resend, sem precisar de uma conta separada.
export const COTA_RESEND_DIA = 100;
export const FOLGA_DIARIA = 10;

/** Quanto esta campanha pode mandar HOJE, dado o que o Seu Dia e os lembretes já mandaram hoje. */
export function orcamentoDoDia({ enviadosSeuDiaHoje = 0, enviadosLembretesHoje = 0 } = {}) {
  return Math.max(0, COTA_RESEND_DIA - enviadosSeuDiaHoje - enviadosLembretesHoje - FOLGA_DIARIA);
}

/** Se hoje está dentro da janela de envio (início a fim, inclusive); fora dela, a nutrição quinzenal volta sozinha. */
export function campanhaAtiva(hoje = diaBrasilia()) {
  return hoje >= DATA_INICIO_CAMPANHA && hoje <= DATA_FIM_CAMPANHA;
}

// ── Contagem do que os outros sistemas já mandaram hoje (pro orçamento acima) ─
// Usadas tanto pelo cron real quanto pela prévia, pra nunca mostrarem um
// número diferente do que o envio de verdade vai calcular. Colunas opcionais
// contam como 0 (42703) em vez de derrubar a chamada.

async function contarComFallback(sb, { tabela, coluna, inicio, fim }) {
  const { count, error } = await sb.from(tabela).select('*', { count: 'exact', head: true }).gte(coluna, inicio).lt(coluna, fim);
  if (error) {
    if (error.code !== '42703') console.error('[campanhaReveillonEmail] contar', tabela, coluna, error.message);
    return 0;
  }
  return count || 0;
}

/** Quanto o Seu Dia (diário de sempre + avisos do teste dos dias 5 e 7) já mandou hoje. */
export async function contarSeuDiaHoje(sb, hoje = diaBrasilia()) {
  const { inicio, fim } = limitesDoDia(hoje);
  const { count: diario, error } = await sb.from('seu_dia_perfis').select('email', { count: 'exact', head: true }).eq('email_diario_ultimo', hoje);
  if (error) console.error('[campanhaReveillonEmail] contarSeuDiaHoje diario', error.message);
  const [d5, d7] = await Promise.all([
    contarComFallback(sb, { tabela: 'seu_dia_perfis', coluna: 'email_teste_d5_em', inicio, fim }),
    contarComFallback(sb, { tabela: 'seu_dia_perfis', coluna: 'email_teste_d7_em', inicio, fim }),
  ]);
  return (diario || 0) + d5 + d7;
}

/**
 * Quanto o cron de lembretes já mandou hoje. 1h/24h/avaliação/cortesia têm
 * timestamp exato por dia; a nutrição quinzenal fica pausada por completo
 * durante a campanha (processarLoteLeadsSemanal) e entra com 0; o Mês Pessoal
 * só roda nos dias 1–5 do mês e não grava timestamp exato por dia, então
 * ganha uma reserva fixa (bate com o limit de 30 do lote) só nesses dias.
 */
export async function contarLembretesHoje(sb, hoje = diaBrasilia()) {
  const { inicio, fim } = limitesDoDia(hoje);
  const colunas = ['reminder_1h_sent_at', 'reminder_24h_sent_at', 'avaliacao_email_em', 'cortesia_d25_em', 'cortesia_d30_em'];
  const contagens = await Promise.all(colunas.map((coluna) => contarComFallback(sb, { tabela: 'analises', coluna, inicio, fim })));
  let total = contagens.reduce((a, b) => a + b, 0);
  const diaDoMes = Number(hoje.slice(8, 10));
  if (diaDoMes <= 5) total += 30;
  return total;
}

/**
 * Plano de envio: quantas pessoas por dia até zerar o total, a partir de
 * `dataInicio` (YYYY-MM-DD), supondo o mesmo orçamento todo dia (o real do
 * dia é recalculado na hora de enviar — isto é só a previsão pra mostrar
 * antes de ligar).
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

/** Link da calculadora, com a UTM da campanha. */
export function linkCalculadora(base) {
  return `${base}/cor-do-reveillon-2027?utm_source=email&utm_campaign=reveillon2027`;
}

/**
 * A linha + o link pro Manual, pelo que a pessoa já tem:
 *   pago     → link direto pra Projeção de 12 Meses dentro do Manual
 *   com mapa, sem pagar → link pro paywall do Manual
 *   sem mapa → link pro quiz
 */
export function ganchoManual({ base, analiseId, pago }) {
  const utm = 'utm_source=email&utm_campaign=reveillon2027';
  if (analiseId && pago) {
    return { texto: 'O seu 2027 mês a mês está no seu Manual.', link: `${base}/manual/${analiseId}?${utm}#projecao-12-meses`, rotulo: 'Ver meu 2027 mês a mês' };
  }
  if (analiseId) {
    return { texto: 'O seu 2027 mês a mês está no Manual do seu Mapa.', link: `${base}/resultado/${analiseId}?${utm}#comprar`, rotulo: 'Desbloquear o Manual do meu Mapa' };
  }
  return { texto: 'Faça o seu mapa grátis pra ver o seu 2027 mês a mês no Manual.', link: `${base}/?quiz=1&${utm}`, rotulo: 'Fazer meu mapa grátis' };
}

/**
 * @param {{ nome?: string|null, anoPessoal: number, linkVer: string,
 *   gancho: { texto: string, link: string, rotulo: string }, descadastro: string }} p
 */
export function montarEmailReveillonCor({ nome, anoPessoal, linkVer, gancho, descadastro }) {
  const minha = corDoAnoPessoal(anoPessoal);
  if (!minha) throw new Error(`Ano Pessoal ${anoPessoal} sem cor na tabela`);
  const doAno = CORES_ANO_PESSOAL[ANO_UNIVERSAL_2027];
  const primeiroNome = String(nome || '').trim().split(/\s+/)[0] || '';
  const subject = primeiroNome ? `${primeiroNome}, a sua cor pra virada de 2027` : 'A sua cor pra virada de 2027';
  const ola = primeiroNome ? `${esc(primeiroNome)}, ` : '';

  const swatch = (hex) => `<span style="display:inline-block;width:14px;height:14px;border-radius:50%;background:${esc(hex)};vertical-align:middle;margin-right:8px"></span>`;

  const html = moldura({
    motivo: 'Você recebe este e-mail porque fez o seu mapa ou está na Minha Área.',
    descadastro,
    conteudo: `
    <p style="margin:0 0 10px;font-family:'Courier New',monospace;font-size:11px;letter-spacing:.24em;text-transform:uppercase;color:#f2c77b">Réveillon 2027</p>
    <h1 style="margin:0 0 14px;font-weight:400;font-size:34px;line-height:1.1;color:#f3e9da">${ola}a sua cor pra virada é <span style="color:${esc(minha.hex)}">${esc(minha.cor)}</span></h1>
    <p style="margin:0 0 18px;font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:#d9cbb8">${swatch(minha.hex)}${esc(minha.tema)}</p>
    <p style="margin:0;padding-top:16px;border-top:1px solid rgba(242,199,123,.22);font-family:Arial,sans-serif;font-size:14px;line-height:1.6;color:#b9a9c9">${swatch(doAno.hex)}Pra todo mundo, 2027 é Ano Universal ${ANO_UNIVERSAL_2027} — ${esc(doAno.cor)}. ${esc(doAno.tema)}</p>
    ${botao(linkVer, 'Ver o meu 2027')}
    <p style="margin:26px 0 0;padding-top:16px;border-top:1px solid rgba(242,199,123,.22);font-family:Arial,sans-serif;font-size:14px;line-height:1.6;color:#d9cbb8">
      ${esc(gancho.texto)} <a href="${esc(gancho.link)}" style="color:#ffdca0">${esc(gancho.rotulo)} →</a>
    </p>`,
  });

  const text = `${ola}a sua cor pra virada é ${minha.cor}.\n${minha.tema}\n\nPra todo mundo, 2027 é Ano Universal ${ANO_UNIVERSAL_2027} — ${doAno.cor}. ${doAno.tema}\n\nVer o meu 2027: ${linkVer}\n\n${gancho.texto} ${gancho.rotulo}: ${gancho.link}\n\n—\nNão quer mais receber? ${descadastro}`;

  return { subject, html, text };
}
