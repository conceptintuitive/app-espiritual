// lib/parceiras.js — sistema simples de parceiras (influenciadoras), dez/2026.
// Link curto /p/<codigo> (app/p/[codigo]/route.js) manda pro quiz com
// utm_source=parceira&utm_campaign=<codigo> — o resto do site já sabe
// guardar isso (CapturaAtribuicao → localStorage ic_atrib) e gravar na
// análise (analises.atribuicao, migração 0023, igual a qualquer UTM). Quem
// chega assim não ganha desconto: o preço de lançamento (R$27, PRECO_MANUAL_JANELA)
// fica garantido por JANELA_PARCEIRA_DIAS (7 dias) em vez das 24h normais —
// nunca mais caro que o normal, nunca mais barato que R$27 (não existe
// número menor na tabela). Aplicado nos 3 checkouts (precoManualComParceira,
// chamada por criar-checkout-mp, criar-checkout e pix-manual) e mostrado no
// /resultado com o aviso "preço especial da <nome>" enquanto durar — passados
// os 7 dias, preço normal e sem aviso, igual pra todo mundo.
//
// Cadastro das parceiras na tabela `parceiras` (migração 0037), editado
// direto no Supabase: código (igual ao /p/<codigo>), nome, Pix, % de
// comissão (padrão COMISSAO_PADRAO_PCT, mudável por linha) e ativa. A
// comissão é sobre o valor_pago de verdade (% do que a pessoa de fato pagou,
// não do preço de tabela) — conta qualquer venda atribuída à parceira, com
// ou sem o preço especial ainda ativo (ver relatorioParceiras).
//
// Puro, menos as funções marcadas "— servidor" (consultam o banco de
// propósito: o redirect, os 3 checkouts e a prévia precisam sempre bater o
// mesmo número). Testes em tests/parceiras.test.js.

import { getPrecoManual, PRECO_MANUAL_JANELA } from './preco.js';
import { buscarAtribuicao } from './ga4.js';
import { isTestEmail } from './testEmails.js';
import { diaBrasilia } from './quizEtapas.js';

export const JANELA_PARCEIRA_DIAS = 7;
const JANELA_PARCEIRA_MS = JANELA_PARCEIRA_DIAS * 24 * 60 * 60 * 1000;
export const COMISSAO_PADRAO_PCT = 40;

const CODIGO_RE = /^[a-z0-9-]{2,32}$/;

/** Código válido pro link (/p/<codigo>) e pra tabela: letras minúsculas, números e hífen, 2–32. */
export function codigoValido(codigo) {
  return typeof codigo === 'string' && CODIGO_RE.test(codigo);
}

/** Normaliza (minúsculas, sem espaço) e valida; null se não der pra usar. */
export function normalizarCodigo(bruto) {
  const c = String(bruto ?? '').trim().toLowerCase();
  return codigoValido(c) ? c : null;
}

/** Link do quiz com a UTM da parceira (o que /p/<codigo> redireciona pra, e o que ela pode divulgar direto). */
export function linkQuiz(base, codigo) {
  return `${base}/?quiz=1&utm_source=parceira&utm_campaign=${codigo}`;
}

/** Dado o que já está salvo em analises.atribuicao, o código da parceira (ou null). */
export function codigoDaAtribuicao(atribuicao) {
  if (!atribuicao || atribuicao.utm_source !== 'parceira') return null;
  return normalizarCodigo(atribuicao.utm_campaign);
}

/** Se `createdAt` ainda está dentro dos JANELA_PARCEIRA_DIAS (7 dias) do preço especial. */
export function aindaNaJanelaParceira(createdAt, agora = Date.now()) {
  if (!createdAt) return false;
  return agora - new Date(createdAt).getTime() <= JANELA_PARCEIRA_MS;
}

/** Aviso mostrado no /resultado enquanto o preço especial da parceira estiver ativo. */
export function avisoPrecoEspecial(nomeParceira) {
  return `preço especial da ${nomeParceira}`;
}

/** Comissão da parceira sobre o que foi de fato pago (não sobre o preço de tabela). */
export function comissaoDaVenda(valorPago, comissaoPct = COMISSAO_PADRAO_PCT) {
  return Math.round(Math.round((Number(valorPago) || 0) * 100) * comissaoPct / 100) / 100;
}

// ── Servidor (consultam o banco) ───────────────────────────────────────────

/** Parceira ativa pelo código (ou null — não encontrada/inativa/sem a tabela). */
export async function buscarParceira(sb, codigoBruto) {
  const codigo = normalizarCodigo(codigoBruto);
  if (!codigo || !sb) return null;
  try {
    const { data, error } = await sb.from('parceiras').select('codigo, nome, comissao_pct, ativa').eq('codigo', codigo).maybeSingle();
    if (error || !data || data.ativa === false) return null;
    return { codigo: data.codigo, nome: data.nome, comissaoPct: Number(data.comissao_pct) || COMISSAO_PADRAO_PCT };
  } catch {
    return null;
  }
}

/**
 * Preço do Manual pra esta análise: o normal de sempre (lib/preco.js), ou o
 * de lançamento (R$27) garantido por JANELA_PARCEIRA_DIAS se ela veio de um
 * link de parceira ativa e ainda está dentro desses 7 dias — nunca mais caro
 * que o normal. Passados os 7 dias, preço normal e `parceira: null` (nada de
 * especial pra mostrar). Lida de analises.atribuicao, não do que o navegador
 * manda agora — é o mesmo valor usado pro aviso no /resultado, nunca diverge
 * entre o que a pessoa vê e o que é cobrado. Usada pelos 3 checkouts.
 */
export async function precoManualComParceira(sb, analise, agora = Date.now()) {
  const precoNormal = getPrecoManual(analise.created_at, agora);
  const atribuicao = await buscarAtribuicao(sb, analise.id);
  const codigo = codigoDaAtribuicao(atribuicao);
  const parceira = codigo ? await buscarParceira(sb, codigo) : null;
  if (!parceira || !aindaNaJanelaParceira(analise.created_at, agora)) return { preco: precoNormal, parceira: null };
  return { preco: PRECO_MANUAL_JANELA, parceira };
}

/** 1 visita no link (melhor esforço — nunca atrapalha o redirect). */
export async function registrarVisitaParceira(sb, codigo, agora = Date.now()) {
  if (!sb || !codigo) return;
  try {
    const { error } = await sb.from('parceiras_visitas').insert({ codigo, dia: diaBrasilia(agora) });
    if (error) console.error('[parceiras] registrarVisitaParceira', codigo, error.message);
  } catch (e) {
    console.error('[parceiras] registrarVisitaParceira', codigo, e?.message);
  }
}

/** Início/fim (ISO, exclusivo) de um mês em Brasília, pra range query. "2026-12" → dezembro inteiro. */
export function limitesDoMes(mes) {
  const [ano, m] = mes.split('-').map(Number);
  const inicio = new Date(`${mes}-01T00:00:00-03:00`);
  const fimAno = m === 12 ? ano + 1 : ano;
  const fimMes = m === 12 ? 1 : m + 1;
  const fim = new Date(`${fimAno}-${String(fimMes).padStart(2, '0')}-01T00:00:00-03:00`);
  return { inicio: inicio.toISOString(), fim: fim.toISOString() };
}

/**
 * Relatório por parceira num mês (Brasília): visitas (parceiras_visitas),
 * quizzes (analises com essa atribuição, pelo created_at), vendas do Manual
 * pagas NO MÊS (pelo paid_at — pode ter feito o quiz num mês e comprado no
 * outro) com o valor vendido e a comissão (valor vendido × comissao_pct da
 * parceira). Compras de teste (TEST_EMAILS/origem='teste') ficam fora. Cada
 * consulta que falhar vira um aviso, sem derrubar as outras.
 */
export async function relatorioParceiras({ supabase, mes = diaBrasilia().slice(0, 7), limite = 5000 }) {
  const avisos = [];
  const { inicio, fim } = limitesDoMes(mes);

  const { data: linhasParceiras, error: eParceiras } = await supabase.from('parceiras')
    .select('codigo, nome, pix, comissao_pct, ativa').order('nome');
  if (eParceiras) return { mes, linhas: [], avisos: [`Parceiras: ${eParceiras.message} (migração 0037?)`] };

  const porCodigo = new Map((linhasParceiras || []).map((p) => [p.codigo, {
    codigo: p.codigo, nome: p.nome, pix: p.pix || null, ativa: p.ativa !== false,
    comissaoPct: Number(p.comissao_pct) || COMISSAO_PADRAO_PCT,
    visitas: 0, quizzes: 0, vendas: 0, valorVendido: 0,
  }]));
  if (!porCodigo.size) return { mes, linhas: [], avisos };

  {
    const { data, error } = await supabase.from('parceiras_visitas').select('codigo')
      .gte('dia', inicio.slice(0, 10)).lt('dia', fim.slice(0, 10)).limit(limite);
    if (error) avisos.push(`Visitas: ${error.message}`);
    for (const v of data || []) { const p = porCodigo.get(v.codigo); if (p) p.visitas += 1; }
  }

  {
    const { data, error } = await supabase.from('analises').select('email, created_at, origem, atribuicao')
      .gte('created_at', inicio).lt('created_at', fim)
      .filter('atribuicao->>utm_source', 'eq', 'parceira').limit(limite);
    if (error) avisos.push(`Quizzes: ${error.message}`);
    for (const a of data || []) {
      if (isTestEmail(a.email) || a.origem === 'teste') continue;
      const p = porCodigo.get(normalizarCodigo(a.atribuicao?.utm_campaign));
      if (p) p.quizzes += 1;
    }
  }

  {
    const { data, error } = await supabase.from('analises').select('email, valor_pago, paid_at, origem, atribuicao')
      .eq('payment_status', 'paid').gte('paid_at', inicio).lt('paid_at', fim)
      .filter('atribuicao->>utm_source', 'eq', 'parceira').limit(limite);
    if (error) avisos.push(`Vendas: ${error.message}`);
    for (const a of data || []) {
      if (isTestEmail(a.email) || a.origem === 'teste') continue;
      const p = porCodigo.get(normalizarCodigo(a.atribuicao?.utm_campaign));
      if (!p) continue;
      p.vendas += 1;
      p.valorVendido += Number(a.valor_pago) || 0;
    }
  }

  const linhas = [...porCodigo.values()]
    .map((p) => ({ ...p, valorVendido: Math.round(p.valorVendido * 100) / 100, comissao: comissaoDaVenda(p.valorVendido, p.comissaoPct) }))
    .sort((a, b) => b.valorVendido - a.valorVendido || a.nome.localeCompare(b.nome));
  return { mes, linhas, avisos };
}
