// lib/parceiras.js — sistema de parceiras (influenciadoras), dez/2026,
// autoatendimento desde a 2ª etapa. SÓ SERVIDOR (importa node:crypto via
// lib/seuDiaServidor.js) — nunca importe este arquivo num Client Component;
// páginas com formulário (app/parceiras) fazem a própria validação leve no
// navegador e mandam tudo pra API decidir de verdade.
//
// Fluxo: quem se inscreve pela página pública /parceiras entra como
// status='pendente' (inscreverParceira) e Bianca recebe um e-mail com
// Aprovar/Recusar (lib/parceirasEmail.js, tokens assinados, confirmação numa
// página própria — nunca executa no GET, só no POST, pra um robô de e-mail
// que pré-carrega links não aprovar nada). Aprovada (status='ativa'):
// recebe o link /p/<codigo> + o do painel (/parceira/<codigo>).
//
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
// O Manual de presente é pela 1ª venda, não só por se inscrever: a parceira
// precisa já ter pelo menos 1 venda confirmada pelo próprio link
// (parceiraTemVendaConfirmada) antes de ganhar o dela de graça. O e-mail
// cadastrado é comparado com o de cada análise nova (gerar-analise, best
// effort) e, se já tiver vendido, concederManualCortesiaParceira libera o
// Manual como 'cortesia' — 1x só (manual_cortesia_em trava). Sem venda ainda,
// não libera: ela pode refazer o quiz depois da 1ª venda. Pelo mesmo motivo,
// uma compra com o e-mail da própria parceira nunca entra na comissão dela
// nem conta como a venda que libera o presente (relatorioParceiras,
// parceiraTemVendaConfirmada) — ela pode comprar, só não conta como venda.
//
// Cadastro das parceiras na tabela `parceiras` (migrações 0037/0038); quem
// já existia antes do autoatendimento continua editável direto no Supabase
// (status nasce 'ativa' por padrão): código (igual ao /p/<codigo>), nome,
// instagram, seguidores, email, Pix, % de comissão (padrão
// COMISSAO_PADRAO_PCT, mudável por linha) e status. A comissão é sobre o
// valor_pago de verdade (% do que a pessoa de fato pagou, não do preço de
// tabela) — conta qualquer venda atribuída à parceira, com ou sem o preço
// especial ainda ativo, exceto a compra feita com o e-mail da própria
// parceira (ver relatorioParceiras).
//
// Testes em tests/parceiras.test.js.

import { getPrecoManual, PRECO_MANUAL_JANELA } from './preco.js';
import { buscarAtribuicao } from './ga4.js';
import { isTestEmail } from './testEmails.js';
import { diaBrasilia } from './quizEtapas.js';
import { emailValido } from './emailValidacao.js';
import { tokenEmail, emailDoToken } from './seuDiaServidor.js';

export const JANELA_PARCEIRA_DIAS = 7;
const JANELA_PARCEIRA_MS = JANELA_PARCEIRA_DIAS * 24 * 60 * 60 * 1000;
export const COMISSAO_PADRAO_PCT = 40;
export const STATUS_PARCEIRA = ['pendente', 'ativa', 'recusada'];

const CODIGO_RE = /^[a-z0-9-]{2,32}$/;
const INSTAGRAM_RE = /^[a-z0-9_.]{1,30}$/;

const normalizarEmail = (e) => String(e || '').trim().toLowerCase();

/** Código válido pro link (/p/<codigo>) e pra tabela: letras minúsculas, números e hífen, 2–32. */
export function codigoValido(codigo) {
  return typeof codigo === 'string' && CODIGO_RE.test(codigo);
}

/** Normaliza (minúsculas, sem espaço) e valida; null se não der pra usar. */
export function normalizarCodigo(bruto) {
  const c = String(bruto ?? '').trim().toLowerCase();
  return codigoValido(c) ? c : null;
}

/** Tira "@"/espaços e valida o @ do Instagram (letras, números, ponto e underline, 1–30); null se não der pra usar. */
export function normalizarInstagram(bruto) {
  const c = String(bruto ?? '').trim().toLowerCase().replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/\/.*$/, '');
  return INSTAGRAM_RE.test(c) ? c : null;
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

/**
 * Valida os dados do formulário de /parceiras. Devolve os dados limpos
 * (prontos pra gravar) ou { erro } com uma mensagem pra mostrar na tela.
 * Não consulta o banco (código único é conferido na hora de gravar).
 */
export function dadosInscricaoValidos(body) {
  const nome = String(body?.nome ?? '').trim().slice(0, 80);
  if (nome.length < 2) return { erro: 'Digite o seu nome.' };

  const instagram = normalizarInstagram(body?.instagram);
  if (!instagram) return { erro: 'Digite o @ do seu Instagram (sem espaço ou acento).' };

  const seguidores = Number(body?.seguidores);
  if (!Number.isInteger(seguidores) || seguidores < 0 || seguidores > 100_000_000) {
    return { erro: 'Digite quantos seguidores você tem (só o número).' };
  }

  const email = normalizarEmail(body?.email);
  if (!emailValido(email)) return { erro: 'Digite um e-mail válido.' };

  const pix = String(body?.pix ?? '').trim().slice(0, 140);
  if (pix.length < 4) return { erro: 'Digite uma chave Pix válida.' };

  const codigo = normalizarCodigo(body?.codigo);
  if (!codigo) return { erro: 'O código do link precisa ter 2 a 32 letras minúsculas, números ou hífen, sem espaço ou acento.' };

  if (body?.aceite !== true) return { erro: 'Você precisa aceitar as regras do programa pra continuar.' };

  return { nome, instagram, seguidores, email, pix, codigo };
}

// ── Servidor (consultam o banco) ───────────────────────────────────────────

/** Parceira ATIVA pelo código (ou null — não encontrada/pendente/recusada/sem a tabela). Usada pro desconto e pro redirect. */
export async function buscarParceira(sb, codigoBruto) {
  const codigo = normalizarCodigo(codigoBruto);
  if (!codigo || !sb) return null;
  try {
    const { data, error } = await sb.from('parceiras').select('codigo, nome, comissao_pct, status').eq('codigo', codigo).maybeSingle();
    if (error || !data || data.status !== 'ativa') return null;
    return { codigo: data.codigo, nome: data.nome, comissaoPct: Number(data.comissao_pct) || COMISSAO_PADRAO_PCT };
  } catch {
    return null;
  }
}

/** A linha inteira pelo código, qualquer status (admin/painel; null se não existir). */
export async function buscarParceiraAdmin(sb, codigoBruto) {
  const codigo = normalizarCodigo(codigoBruto);
  if (!codigo || !sb) return null;
  const { data, error } = await sb.from('parceiras')
    .select('codigo, nome, instagram, seguidores, email, pix, comissao_pct, status, criado_em').eq('codigo', codigo).maybeSingle();
  if (error || !data) return null;
  return { ...data, comissaoPct: Number(data.comissao_pct) || COMISSAO_PADRAO_PCT };
}

/** A parceira pelo e-mail dela (qualquer status), pra cortesia/exclusão de comissão. */
export async function buscarParceiraPorEmail(sb, emailBruto) {
  const email = normalizarEmail(emailBruto);
  if (!email || !sb) return null;
  const { data, error } = await sb.from('parceiras').select('codigo, email, status, manual_cortesia_em').eq('email', email).maybeSingle();
  if (error || !data) return null;
  return data;
}

/**
 * Inscrição pendente (status='pendente'; código e e-mail precisam ser
 * únicos — erro claro se já existirem). Não manda e-mail nenhum: quem chama
 * (a rota) decide o que fazer com o sucesso.
 */
export async function inscreverParceira(sb, dados) {
  const { error } = await sb.from('parceiras').insert({
    codigo: dados.codigo, nome: dados.nome, instagram: dados.instagram,
    seguidores: dados.seguidores, email: dados.email, pix: dados.pix, status: 'pendente',
  });
  if (error) {
    if (error.code === '23505') return { ok: false, erro: /codigo/.test(error.message) ? 'Esse código já está em uso. Escolha outro.' : 'Esse e-mail já está inscrito no programa.' };
    return { ok: false, erro: 'Não foi possível gravar a inscrição.', detalhe: error.message };
  }
  return { ok: true };
}

/** Aprova (status='ativa') só se ainda estiver 'pendente' — idempotente, 2º clique não faz nada. */
export async function aprovarParceira(sb, codigo) {
  const { data } = await sb.from('parceiras').update({ status: 'ativa' }).eq('codigo', codigo).eq('status', 'pendente').select('codigo, nome, email');
  return data?.[0] || null;
}

/** Recusa (status='recusada') só se ainda estiver 'pendente'. */
export async function recusarParceira(sb, codigo) {
  const { data } = await sb.from('parceiras').update({ status: 'recusada' }).eq('codigo', codigo).eq('status', 'pendente').select('codigo, nome');
  return data?.[0] || null;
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

/**
 * Se a parceira já teve pelo menos 1 venda confirmada do Manual pelo próprio
 * link (sem contar compra feita com o e-mail dela nem origem='teste') — é
 * essa venda que libera o Manual de presente (ver concederManualCortesiaParceira).
 */
export async function parceiraTemVendaConfirmada(sb, codigo, emailParceira) {
  const { data, error } = await sb.from('analises').select('email, origem')
    .eq('payment_status', 'paid')
    .filter('atribuicao->>utm_source', 'eq', 'parceira')
    .filter('atribuicao->>utm_campaign', 'eq', codigo)
    .limit(20);
  if (error || !data) return false;
  const emailP = normalizarEmail(emailParceira);
  return data.some((a) => a.origem !== 'teste' && !isTestEmail(a.email) && normalizarEmail(a.email) !== emailP);
}

/**
 * A parceira faz o próprio quiz pra ganhar o Manual: se o e-mail da análise
 * for o e-mail de uma parceira ATIVA que já teve pelo menos 1 venda confirmada
 * pelo link dela (parceiraTemVendaConfirmada — o presente é por vender, não só
 * por se inscrever) e ainda não usou a cortesia, libera o Manual dessa análise
 * (payment_status='paid', origem='cortesia', valor_pago=0) e trava
 * manual_cortesia_em pra nunca liberar 2x. Sem venda ainda: não libera agora —
 * ela pode refazer o quiz depois da 1ª venda pra ganhar. Best effort (chamada
 * em after() de gerar-analise) — qualquer falha só não libera nada.
 */
export async function concederManualCortesiaParceira(sb, emailBruto, analiseId) {
  const parceira = await buscarParceiraPorEmail(sb, emailBruto);
  if (!parceira || parceira.status !== 'ativa' || parceira.manual_cortesia_em) return { ok: false };
  if (!(await parceiraTemVendaConfirmada(sb, parceira.codigo, parceira.email))) return { ok: false };

  const { data: claim } = await sb.from('parceiras')
    .update({ manual_cortesia_em: new Date().toISOString() })
    .eq('codigo', parceira.codigo).is('manual_cortesia_em', null).select('codigo');
  if (!claim?.length) return { ok: false }; // outra execução já liberou

  const { error } = await sb.from('analises')
    .update({ payment_status: 'paid', origem: 'cortesia', paid_at: new Date().toISOString(), valor_pago: 0 })
    .eq('id', analiseId);
  if (error) {
    await sb.from('parceiras').update({ manual_cortesia_em: null }).eq('codigo', parceira.codigo);
    return { ok: false };
  }
  return { ok: true, codigo: parceira.codigo };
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

/** Os últimos `n` meses (AAAA-MM), do mais recente ao mais antigo, incluindo `mesAtual`. */
export function mesesHistorico(mesAtual, n = 12) {
  const [ano, mes] = mesAtual.split('-').map(Number);
  const out = [];
  for (let i = 0; i < n; i++) {
    const d = new Date(Date.UTC(ano, mes - 1 - i, 1));
    out.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`);
  }
  return out;
}

/**
 * Relatório por parceira num mês (Brasília): visitas (parceiras_visitas),
 * quizzes (analises com essa atribuição, pelo created_at), vendas do Manual
 * pagas NO MÊS (pelo paid_at — pode ter feito o quiz num mês e comprado no
 * outro) com o valor vendido e a comissão (valor vendido × comissao_pct da
 * parceira). Fora da conta: compra de teste (TEST_EMAILS/origem='teste') e
 * compra feita com o e-mail da própria parceira (ela pode comprar, só não
 * conta como venda dela). `codigo` opcional filtra pra 1 parceira só (painel
 * dela); sem ele, todas (prévia da Bianca). Cada consulta que falhar vira um
 * aviso, sem derrubar as outras.
 */
export async function relatorioParceiras({ supabase, mes = diaBrasilia().slice(0, 7), codigo = null, limite = 5000 }) {
  const avisos = [];
  const { inicio, fim } = limitesDoMes(mes);

  let consultaParceiras = supabase.from('parceiras').select('codigo, nome, pix, comissao_pct, status, email').order('nome');
  if (codigo) consultaParceiras = consultaParceiras.eq('codigo', codigo);
  const { data: linhasParceiras, error: eParceiras } = await consultaParceiras;
  if (eParceiras) return { mes, linhas: [], avisos: [`Parceiras: ${eParceiras.message} (migração 0037/0038?)`] };

  const porCodigo = new Map((linhasParceiras || []).map((p) => [p.codigo, {
    codigo: p.codigo, nome: p.nome, pix: p.pix || null, status: p.status || 'ativa', email: p.email || null,
    comissaoPct: Number(p.comissao_pct) || COMISSAO_PADRAO_PCT,
    visitas: 0, quizzes: 0, vendas: 0, valorVendido: 0,
  }]));
  if (!porCodigo.size) return { mes, linhas: [], avisos };

  {
    let q = supabase.from('parceiras_visitas').select('codigo').gte('dia', inicio.slice(0, 10)).lt('dia', fim.slice(0, 10)).limit(limite);
    if (codigo) q = q.eq('codigo', codigo);
    const { data, error } = await q;
    if (error) avisos.push(`Visitas: ${error.message}`);
    for (const v of data || []) { const p = porCodigo.get(v.codigo); if (p) p.visitas += 1; }
  }

  {
    const { data, error } = await supabase.from('analises').select('email, created_at, origem, atribuicao')
      .gte('created_at', inicio).lt('created_at', fim)
      .filter('atribuicao->>utm_source', 'eq', 'parceira').limit(limite);
    if (error) avisos.push(`Quizzes: ${error.message}`);
    for (const a of data || []) {
      if (isTestEmail(a.email)) continue;
      const p = porCodigo.get(normalizarCodigo(a.atribuicao?.utm_campaign));
      if (!p) continue;
      if (p.email && normalizarEmail(a.email) === p.email) continue; // a própria parceira
      p.quizzes += 1;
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
      if (p.email && normalizarEmail(a.email) === p.email) continue; // a própria parceira não conta comissão
      p.vendas += 1;
      p.valorVendido += Number(a.valor_pago) || 0;
    }
  }

  const linhas = [...porCodigo.values()]
    .map(({ email, ...p }) => ({ ...p, valorVendido: Math.round(p.valorVendido * 100) / 100, comissao: comissaoDaVenda(p.valorVendido, p.comissaoPct) }))
    .sort((a, b) => b.valorVendido - a.valorVendido || a.nome.localeCompare(b.nome));
  return { mes, linhas, avisos };
}

// ── Tokens assinados (links de e-mail, sem login) ──────────────────────────
// Reusa o HMAC genérico de lib/seuDiaServidor.js (mesmo segredo/algoritmo do
// login do Seu Dia e do descadastro — nenhuma env nova).

const PAINEL_MS = 10 * 365 * 86400 * 1000; // o link do painel não expira na prática
const APROVACAO_MS = 30 * 86400 * 1000; // 30 dias é tempo de sobra pra Bianca ver o e-mail

/** Token do link do painel (/parceira/<codigo>?t=…). */
export const tokenPainelParceira = (codigo) => tokenEmail(codigo, 'parceira-painel', PAINEL_MS);
export const codigoDoTokenPainel = (t) => emailDoToken(t, 'parceira-painel');

/** Token dos links Aprovar/Recusar do e-mail pra Bianca — já carrega a ação, não dá pra trocar no meio do caminho. */
export const tokenAprovacaoParceira = (codigo, acao) => tokenEmail(`${codigo}:${acao}`, 'parceira-admin', APROVACAO_MS);
export function dadosDoTokenAprovacao(t) {
  const v = emailDoToken(t, 'parceira-admin');
  if (!v) return null;
  const i = v.indexOf(':');
  if (i < 0) return null;
  const codigo = v.slice(0, i);
  const acao = v.slice(i + 1);
  if (acao !== 'aprovar' && acao !== 'recusar') return null;
  return { codigo, acao };
}
