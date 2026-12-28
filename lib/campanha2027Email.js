// lib/campanha2027Email.js — campanha única de e-mail "Comece 2027 com o seu
// Manual" (dez/2026), pra quem fez o mapa (tabela `analises`) e não comprou o
// Manual. Mesmo esquema da campanha "Cor do Réveillon 2027"
// (lib/campanhaReveillonEmail.js): flag pra ligar/desligar, prévia antes de
// mandar, envio em lotes por dia, descadastro, nunca mandar 2x
// (campanha2027_email_em). O orçamento diário de verdade (quem usa o cron,
// app/api/cron/campanha-comece-2027/route.js) vem de `contarEnviadosHoje`/
// lib/envioCota.js desde dez/2026 (a contagem central de tudo que o site
// manda por Resend num dia). `orcamentoDoDia`/`contarReveillonHoje` aqui
// embaixo ficam só pros testes antigos e por quem ainda os chama direto —
// não são mais a fonte real do orçamento. Maioria pura: testada em
// tests/campanha2027Email.test.js (contarReveillonHoje é a única exceção —
// consulta o banco de propósito).
//
// Diferença de escopo pro Réveillon: esta campanha é só pra quem já fez o
// quiz (tabela `analises`), nunca pra quem só tem perfil do Seu Dia sem mapa
// — por isso combinarCandidatos aqui lê só `analises`, 1 linha por e-mail.
//
// Visual igual aos e-mails do Seu Dia/Réveillon: reusa moldura/botao de
// lib/seuDiaEmail.js.

import { calcularAnoPessoal } from './calculos.js';
import { getPrecoManual, PRECO_MANUAL_JANELA, PRECO_MANUAL_PADRAO } from './preco.js';
import { brl } from './planos.js';
import { emailValido } from './emailValidacao.js';
import { moldura, botao } from './seuDiaEmail.js';
import { problemasDeEstiloManual } from './manualEstilo.js';
import { problemasDoTexto } from './socialEditorial.js';
import { COTA_RESEND_DIA, FOLGA_DIARIA, contarSeuDiaHoje, contarLembretesHoje, limitesDoDia } from './campanhaReveillonEmail.js';
import { diaBrasilia } from './quizEtapas.js';

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Início do envio real: 26/12/2026 (decisão da Bianca) — se sobrepõe de
// propósito aos últimos dias do Réveillon (2026-12-03 a 2026-12-30). Nessa
// sobreposição o RÉVEILLON TEM PRIORIDADE na cota do Resend: contarReveillonHoje
// soma o que ele já mandou hoje e orcamentoDoDia desconta isso ANTES de
// sobrar orçamento pra esta campanha — por isso o cron desta campanha
// (app/api/cron/campanha-comece-2027) tem que rodar DEPOIS do cron do
// Réveillon (app/api/cron/campanha-reveillon) na agenda externa, senão a
// prioridade não vale (a campanha calcularia o orçamento antes do Réveillon
// ter mandado o lote do dia).
//
// **Base fixa, não "todo mundo que já fez o mapa até hoje" (dez/2026, 2ª
// correção da Bianca)**: a 1ª versão desta campanha tirou a data de fim fixa
// pra rodar "até a base acabar" — só que sem um corte de quem ENTRA, a base
// nunca acaba de verdade (gente nova faz o mapa todo dia). Quem faz o mapa a
// partir de `DATA_INICIO_CAMPANHA` já está coberto pela sequência de quem fez
// o mapa e não comprou (`lib/sequenciaMapa.js`, dias 2/4/6), então não deve
// receber esta campanha também. O corte é feito na QUERY (`app/api/cron/
// campanha-comece-2027` e `app/api/admin/campanha-comece-2027-previa`):
// `analises.created_at` tem que ser ANTERIOR à meia-noite de Brasília de
// `DATA_INICIO_CAMPANHA` (`limitesDoDia(DATA_INICIO_CAMPANHA).inicio`) — a
// base que já existia quando a campanha começou, fixa, nunca cresce.
// `combinarCandidatos` aqui embaixo não precisa saber disso: ela só recebe o
// que a query já filtrou.
//
// **`DATA_FIM_CAMPANHA` é trava de segurança, não o fim esperado**: com a
// base fixa acima, o esperado é que ela se esgote sozinha bem antes de
// fevereiro acabar (`combinarCandidatos` devolve `[]` → "Campanha
// concluída"). 28/02/2027 é só o backstop pra nunca ficar rodando
// indefinidamente se o orçamento diário andar mais devagar que o previsto —
// `campanhaAtiva` checa os dois limites.
//
// O gancho do e-mail (`montarEmailComece2027`) usa o Mês Pessoal e o nome do
// MÊS DO CALENDÁRIO em que cada envio realmente acontece (`mesCalendario`,
// `MES_NOME`) — quem recebe em fevereiro lê "fevereiro", não "janeiro"
// cravado. A prévia (`app/api/admin/campanha-comece-2027-previa`) estima
// quando a base fixa deve acabar (`planoDeEnvio`/`melhorCaso.termina`) e
// mostra a trava de segurança à parte (`travaSeguranca`) — os dois lado a
// lado, nunca uma promessa única de data.
export const DATA_INICIO_CAMPANHA = '2026-12-26';
export const DATA_FIM_CAMPANHA = '2027-02-28';

/** Se hoje está dentro da janela (início da base fixa até a trava de segurança — ver o cabeçalho do arquivo). */
export function campanhaAtiva(hoje = diaBrasilia()) {
  return hoje >= DATA_INICIO_CAMPANHA && hoje <= DATA_FIM_CAMPANHA;
}

/**
 * Corte da base fixa, em ISO: meia-noite de Brasília de `DATA_INICIO_CAMPANHA`
 * (via `limitesDoDia`, o mesmo cálculo de fuso do resto do projeto). Só quem
 * fez o mapa ANTES disso entra na campanha — `analises.created_at < corte`.
 * Função separada (em vez de inline nas rotas) só pra poder testar o valor
 * sem precisar montar a query inteira.
 */
export function corteCohortIso() {
  return limitesDoDia(DATA_INICIO_CAMPANHA).inicio;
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
 *
 * **Ordem por intenção de compra (dez/2026, pedido da Bianca)**: quem já
 * gerou um Pix em algum momento (`pix_gerado_em` não nulo em QUALQUER linha
 * da pessoa, mesmo que não seja a mais recente — ela tentou pagar, mesmo
 * que num mapa anterior) vai primeiro, ordenado pelo `pix_gerado_em` mais
 * recente; o resto segue pelo `created_at` mais recente primeiro, como já
 * era. ("Clicou em comprar" = etapa 7 do funil, `quiz_etapas`, NÃO entra
 * aqui: aquela tabela é anônima por design — chave é `sessao`, um id
 * aleatório por aba, sem e-mail nenhum guardado — não dá pra ligar a uma
 * pessoa. `pix_gerado_em`, gravado em `analises` toda vez que alguém cria um
 * Pix em `/api/pix-manual`, é o único sinal de intenção real que liga à
 * pessoa.)
 * @param {{ analises?: object[], agora?: number }} p
 * @returns {{ email, nome, dataNascimento, analiseId, createdAt, pixGeradoEm }[]}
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
    const pixTimestamps = linhas.map((r) => r.pix_gerado_em).filter(Boolean);
    const pixGeradoEm = pixTimestamps.length ? pixTimestamps.sort((a, b) => new Date(b) - new Date(a))[0] : null;
    lista.push({
      email,
      nome: maisRecente.nome || null,
      dataNascimento: maisRecente.data_nascimento,
      analiseId: maisRecente.id,
      createdAt: maisRecente.created_at,
      pixGeradoEm,
    });
  }
  lista.sort((a, b) => {
    if (a.pixGeradoEm && b.pixGeradoEm) return new Date(b.pixGeradoEm) - new Date(a.pixGeradoEm);
    if (a.pixGeradoEm) return -1;
    if (b.pixGeradoEm) return 1;
    return new Date(b.createdAt) - new Date(a.createdAt);
  });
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

// Nome do mês do calendário (dez/2026, pra o gancho acompanhar o mês real
// de cada envio — ver o cabeçalho do arquivo). Chave = `mesCalendario`
// (1–12) passado a `montarEmailComece2027`, nunca confundir com o NÚMERO do
// Mês Pessoal (1–9/11/22/33) usado por GANCHO_MES/TITULO_MES logo abaixo.
export const MES_NOME = {
  1: 'janeiro', 2: 'fevereiro', 3: 'março', 4: 'abril', 5: 'maio', 6: 'junho',
  7: 'julho', 8: 'agosto', 9: 'setembro', 10: 'outubro', 11: 'novembro', 12: 'dezembro',
};

// ── Gancho: o que o Mês Pessoal do mês de envio pede (dez/2026) ────────────
// Uma frase por Mês Pessoal (mesmas 12 chaves de MES_TEMA em
// lib/transitos12meses.js, cujo `titulo` também aparece no e-mail), escrita
// pra completar "<Mês> pede ". Texto próprio (não um recorte de MES_TEMA,
// que é longo demais pra um gancho de e-mail).
export const GANCHO_MES = {
  1: 'o primeiro passo, mesmo sem ter todas as respostas.',
  2: 'companhia: o que você começa por conta própria rende mais em dupla.',
  3: 'que você mostre o que está construindo.',
  4: 'rotina: o que for bem organizado agora evita retrabalho depois.',
  5: 'flexibilidade pra testar um caminho novo, mesmo sem controlar tudo.',
  6: 'atenção pra casa, família e pra quem depende de você.',
  7: 'mais reflexão e menos pressa pra decidir.',
  8: 'que você negocie e cuide dos números de perto.',
  9: 'que você solte o que já cumpriu o papel.',
  11: 'que você confie no que sente antes de conseguir explicar.',
  22: 'um plano que aguenta o tempo, não uma solução rápida.',
  33: 'que você ensine e cuide sem se esquecer de descansar.',
};

// Título de cada Mês Pessoal (mesmas chaves de MES_TEMA.titulo em
// lib/transitos12meses.js) — copiado aqui, não importado, pra não levar a
// lib inteira da Previsão do Ano (tabelas grandes) pro e-mail.
const TITULO_MES = {
  1: 'Começos', 2: 'Parcerias', 3: 'Expressão', 4: 'Fundação', 5: 'Mudança', 6: 'Cuidado',
  7: 'Introspecção', 8: 'Resultado', 9: 'Fechamento', 11: 'Intuição amplificada', 22: 'Construção em grande escala', 33: 'Entrega',
};

// ── Ligação do Ano Pessoal com uma seção do Manual (dez/2026) ──────────────
// Uma frase por Ano Pessoal (as mesmas 12 chaves de ANOS_PESSOAIS em
// lib/reveillon2027.js), ligando o tema do ano a uma seção real do Manual
// (Ponto Cego, Amor, Dinheiro ou Plano de 7 dias) em vez da frase genérica
// de antes. Pedido da Bianca cobria 1 a 9 e 11/22; 33 entrou também, pelo
// mesmo padrão, pra não travar o e-mail de quem tem Ano Pessoal 33 (existe
// de verdade no sistema, só é raro).
export const LIGACAO_MANUAL = {
  1: { secao: 'Plano de 7 dias', texto: 'Esse é o ano de dar o primeiro passo, e o Plano de 7 dias do seu Manual mostra por onde começar.' },
  2: { secao: 'Amor', texto: 'Esse é o ano das parcerias e dos acordos, e a seção de Amor do seu Manual mostra o seu padrão quando precisa contar com alguém.' },
  3: { secao: 'Ponto Cego', texto: 'Esse é o ano de se mostrar, e o Ponto Cego do seu Manual aponta o que ainda te segura antes de aparecer.' },
  4: { secao: 'Plano de 7 dias', texto: 'Esse é o ano de rotina e método, e o Plano de 7 dias do seu Manual transforma isso em passos concretos pra esta semana.' },
  5: { secao: 'Ponto Cego', texto: 'Esse é o ano de testar caminhos novos, e o Ponto Cego do seu Manual mostra o que te prende ao controle.' },
  6: { secao: 'Amor', texto: 'Esse é o ano de cuidar de quem você ama, e a seção de Amor do seu Manual mostra o padrão por trás do seu jeito de cuidar.' },
  7: { secao: 'Ponto Cego', texto: 'Esse é o ano de olhar pra dentro, e o Ponto Cego do seu Manual é onde essa reflexão fica concreta.' },
  8: { secao: 'Dinheiro', texto: 'Esse é o ano de colher o que foi construído, e a seção de Dinheiro do seu Manual mostra o seu padrão com negociação e reconhecimento.' },
  9: { secao: 'Ponto Cego', texto: 'Esse é o ano de soltar o que já cumpriu o papel, e o Ponto Cego do seu Manual mostra o que ainda te prende a isso.' },
  11: { secao: 'Ponto Cego', texto: 'Esse é um ano pra confiar no que você sente, e o Ponto Cego do seu Manual mostra onde essa percepção falha.' },
  22: { secao: 'Plano de 7 dias', texto: 'Esse é um ano pra planejar algo grande, e o Plano de 7 dias do seu Manual dá o primeiro passo real pra isso sair do papel.' },
  33: { secao: 'Amor', texto: 'Esse é um ano fértil pra ensinar e cuidar de outras pessoas, e a seção de Amor do seu Manual mostra o seu padrão nesse tipo de entrega.' },
};

// ── Preço garantido de R$27 por 72h pra quem recebeu este e-mail (dez/2026) ─
// Mesmo mecanismo de "preço garantido" da parceira (lib/parceiras.js:
// aindaNaJanelaParceira/precoManualComParceira — nunca mais caro que o preço
// normal, nunca mais barato que R$27), só que o gatilho aqui é o timestamp
// de quando ESTE e-mail foi mandado (analises.campanha2027_email_em, já
// gravado pelo cron ao enviar), não um código de parceira — por isso dá pra
// ser síncrono e puro, sem consulta ao banco. Usado pelos 3 checkouts
// (criar-checkout-mp, criar-checkout, pix-manual, mesmo padrão de
// precoManualComParceira) e por /api/campanha2027-da-analise, que o
// /resultado/[id] chama pra mostrar o preço e a contagem certos — nunca
// cobra diferente do que foi mostrado.
export const JANELA_CAMPANHA_HORAS = 72;
const JANELA_CAMPANHA_MS = JANELA_CAMPANHA_HORAS * 60 * 60 * 1000;

/** Se `campanha2027EmailEm` ainda está dentro das 72h do preço especial. */
export function aindaNaJanelaCampanha2027(campanha2027EmailEm, agora = Date.now()) {
  if (!campanha2027EmailEm) return false;
  return agora - new Date(campanha2027EmailEm).getTime() <= JANELA_CAMPANHA_MS;
}

/**
 * Preço do Manual pra quem recebeu o e-mail desta campanha: R$27 garantido
 * por 72h a partir do envio, nunca mais caro que o preço normal. Fora da
 * janela (ou nunca recebeu o e-mail), cai no preço normal de sempre
 * (getPrecoManual, pela janela de 24h de `created_at`).
 * @param {{ created_at: string, campanha2027_email_em?: string|null }} analise
 * @returns {{ preco: number, ativa: boolean, expiraEm: string|null }}
 */
export function precoManualComCampanha2027(analise, agora = Date.now()) {
  const precoNormal = getPrecoManual(analise.created_at, agora);
  if (!aindaNaJanelaCampanha2027(analise.campanha2027_email_em, agora)) return { preco: precoNormal, ativa: false, expiraEm: null };
  const expiraEm = new Date(new Date(analise.campanha2027_email_em).getTime() + JANELA_CAMPANHA_MS).toISOString();
  return { preco: PRECO_MANUAL_JANELA, ativa: true, expiraEm };
}

/**
 * Lê `campanha2027_email_em` numa consulta SEPARADA (nunca junto de outras
 * colunas no select crítico de um checkout: sem a migração 0042, um select
 * com uma coluna inexistente derruba a consulta inteira — mesma convenção
 * de `buscarAtribuicao`/`buscarOffsetNascimento`). Falhou (sem a 0042,
 * análise não encontrada, etc.) → null, como se não tivesse recebido o
 * e-mail; o checkout segue com o preço normal.
 */
export async function buscarCampanha2027EmailEm(sb, analiseId) {
  if (!sb || !analiseId) return null;
  try {
    const { data, error } = await sb.from('analises').select('campanha2027_email_em').eq('id', analiseId).single();
    if (error) return null;
    return data?.campanha2027_email_em || null;
  } catch {
    return null;
  }
}

/**
 * Preço do Manual já considerando a campanha "Comece 2027", a partir só do
 * id da análise (consulta própria e separada via buscarCampanha2027EmailEm,
 * nunca derruba o checkout sem a migração 0042). Usada pelos 3 checkouts.
 * @returns {{ preco: number, ativa: boolean, expiraEm: string|null }}
 */
export async function precoManualComCampanha2027PorId(sb, analise) {
  const campanha2027_email_em = await buscarCampanha2027EmailEm(sb, analise.id);
  return precoManualComCampanha2027({ created_at: analise.created_at, campanha2027_email_em });
}

/**
 * @param {{ nome?: string|null, anoPessoal: number, mesPessoal: number,
 *   mesCalendario: number, analiseId: string, base: string, descadastro: string }} p
 */
export function montarEmailComece2027({ nome, anoPessoal, mesPessoal, mesCalendario, analiseId, base, descadastro }) {
  const ligacao = LIGACAO_MANUAL[anoPessoal];
  const ganchoMes = GANCHO_MES[mesPessoal];
  const tituloMes = TITULO_MES[mesPessoal];
  const nomeMes = MES_NOME[mesCalendario];
  if (!ligacao) throw new Error(`Ano Pessoal ${anoPessoal} sem ligação com o Manual na tabela`);
  if (!ganchoMes) throw new Error(`Mês Pessoal ${mesPessoal} sem gancho na tabela`);
  if (!nomeMes) throw new Error(`mesCalendario ${mesCalendario} inválido (esperado 1-12)`);
  const nomeMesMaiusculo = nomeMes[0].toUpperCase() + nomeMes.slice(1);
  const primeiroNome = String(nome || '').trim().split(/\s+/)[0] || '';
  const subject = primeiroNome ? `${primeiroNome}, o que ${nomeMes} pede de você` : `O que ${nomeMes} pede de você`;
  const ola = primeiroNome ? `${esc(primeiroNome)}, ` : '';

  const link = linkManual(base, analiseId);
  const rotulo = `Desbloquear o Manual do seu Mapa · ${brl(PRECO_MANUAL_JANELA)}`;

  const html = moldura({
    motivo: 'Você recebe este e-mail porque fez o seu mapa na Intuitive Concept.',
    descadastro,
    conteudo: `
    <p style="margin:0 0 10px;font-family:'Courier New',monospace;font-size:11px;letter-spacing:.24em;text-transform:uppercase;color:#f2c77b">Comece 2027</p>
    <h1 style="margin:0 0 14px;font-weight:400;font-size:34px;line-height:1.1;color:#f3e9da">${ola}o que ${esc(nomeMes)} pede de você</h1>
    <p style="margin:0 0 10px;font-family:'Courier New',monospace;font-size:12px;letter-spacing:.08em;color:#b9a9c9">Mês Pessoal de ${esc(nomeMes)}: <span style="color:#f2c77b">${mesPessoal}</span> · ${esc(tituloMes)}</p>
    <p style="margin:0 0 22px;font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:#d9cbb8">${esc(nomeMesMaiusculo)} pede ${esc(ganchoMes)}</p>
    <p style="margin:0 0 8px;padding-top:16px;border-top:1px solid rgba(242,199,123,.22);font-family:Arial,sans-serif;font-size:14px;line-height:1.6;color:#d9cbb8">Seu Ano Pessoal de 2027 é o ${anoPessoal}. ${esc(ligacao.texto)}</p>
    <p style="margin:0 0 8px;font-family:Arial,sans-serif;font-size:14px;line-height:1.6;color:#b9a9c9">Pagamento único. Não é assinatura. E vem com 30 dias do Intuitive Completo de bônus (Seu Dia, Previsão do Ano e Human Design), sem renovação automática.</p>
    <p style="margin:0;font-family:Arial,sans-serif;font-size:14px;line-height:1.6;color:#f2c77b">R$ ${PRECO_MANUAL_JANELA} por 72 horas a partir deste e-mail. Depois disso, volta a R$ ${PRECO_MANUAL_PADRAO}.</p>
    ${botao(link, rotulo)}`,
  });

  const text = `${ola}o que ${nomeMes} pede de você.\nMês Pessoal de ${nomeMes}: ${mesPessoal} (${tituloMes}). ${nomeMesMaiusculo} pede ${ganchoMes}\n\nSeu Ano Pessoal de 2027 é o ${anoPessoal}. ${ligacao.texto}\n\nPagamento único. Não é assinatura. E vem com 30 dias do Intuitive Completo de bônus (Seu Dia, Previsão do Ano e Human Design), sem renovação automática.\n\nR$ ${PRECO_MANUAL_JANELA} por 72 horas a partir deste e-mail. Depois disso, volta a R$ ${PRECO_MANUAL_PADRAO}.\n\n${rotulo}: ${link}\n\nNão quer mais receber? ${descadastro}`;

  return { subject, html, text };
}

/** Problemas de marca (vocabulário, contraste por negação, PROIBIDOS gerais) de um texto — usado nos testes e podia valer pra uma prévia futura. */
export function problemasDeMarca(texto) {
  return [...new Set([...problemasDeEstiloManual(texto), ...problemasDoTexto(texto)])];
}
