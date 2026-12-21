// lib/socialIA.js — a IA escreve os posts da automação social. SÓ SERVIDOR.
// Duas chamadas por dia de conteúdo (chamarClaude de lib/ia.js, a mesma do
// Manual):
//   1) gerar: guia editorial (lib/socialEditorial.js) + DADOS do dia
//      (dadosDoDia em lib/social.js) → carrossel, legenda, story e Reels;
//   2) revisar: o mesmo guia + checklist; aprova ou devolve reescrito.
// Depois, validarConteudo (checagem automática: formato, tamanho, palavras
// proibidas, número/signo/nota/citação batendo com os dados). Se nada passar,
// usa o texto de reserva das tabelas (reservaDoDia). Nunca publica texto da IA
// que não passou na checagem automática.

import { chamarClaude } from './ia.js';
import { GUIA_EDITORIAL, CHECKLIST_REVISAO, GUIA_REELS, CHECKLIST_REVISAO_REELS, GUIA_REMOTION, CHECKLIST_REVISAO_REMOTION, problemasDoPostSocial, ganchoEhPrevisao } from './socialEditorial.js';
import { normalizarRoteiroRemotion, validarRoteiroRemotion, contarPalavras as contarPalavrasRemotion, fechamentoDaSerie, limitesDaNarracao } from './reelsRemotion.js';
import { normalizarRoteiro, validarRoteiro, contarPalavras, textoNarrado, PALAVRAS_MIN, PALAVRAS_MAX, GANCHO_MAX_PALAVRAS } from './reelsRoteiro.js';
import { normalizarConteudo, validarConteudo, reservaDoDia, ehTelaChamada, hashtagsDoPost, TEMAS, TEMAS_FIXOS } from './social.js';

// O formato do post (o mesmo na geração e no campo "conteudo" da revisão).
const ESQUEMA_POST = `{
  "telas": [
    { "titulo": "…", "texto": "…" }
  ],
  "legenda": { "gancho": "…", "texto": ["…", "…"] },
  "story": { "titulo": "…", "frase": "…" },
  "reels": { "gancho": "…", "virada": "…" }
}`;

const REGRAS_POST = `Regras do formato (passou do tamanho, o post é descartado; conte os caracteres):
- "telas": exatamente 5 telas do carrossel, nesta ordem: 1) gancho de identificação (é a capa), 2) o mecanismo, 3) um exemplo concreto da vida real, 4) a virada que contradiz o senso comum, 5) a prática de 1 frase pra hoje. "titulo" até 80 caracteres. "texto" até 260 caracteres: 2 ou 3 frases curtas, é uma tela de celular. NÃO escreva a tela de chamada final: ela é fixa e entra sozinha.
- "legenda": "gancho" é a 1ª linha da legenda (até 150 caracteres, a frase que faz parar de rolar); "texto" tem de 2 a 4 linhas curtas. Não escreva hashtags nem a chamada: entram sozinhas.
- "story": o story "Energia de hoje", escrito a partir dos DADOS DE ENERGIA DO DIA (não do tema do carrossel). "titulo" com até 4 palavras; "frase" com 1 frase de até 140 caracteres, específica do dia.
- "reels": versão de 7 a 10 segundos do carrossel: "gancho" até 90 caracteres, "virada" até 140.`;

const REGRAS_SEMANA = `NESTE TEMA (CICLOS), muda só isto: "telas" tem exatamente 2 telas (1: gancho da semana; 2: o ciclo, usando Ano e Mês Universal e as fases da Lua), e entra também
  "dias": [ { "data": "AAAA-MM-DD", "conselho": "…" } ]
com os 7 dias dos DADOS, na ordem, cada conselho com até 110 caracteres, específico daquele dia (Lua, Kin e número universal do dia). "Lua entra em X" só no dia com lua_entra_no_signo: true; fase nova da Lua só no dia com muda_fase: true.`;

const formatoDoPost = (tema) => `${ESQUEMA_POST}\n${REGRAS_POST}${tema === 'semana' ? `\n${REGRAS_SEMANA}` : ''}`;

/** Pedido de geração: devolver o post. */
const FORMATO_GERAR = (tema) => `Responda SÓ com um JSON válido, sem texto antes ou depois, neste formato:\n${formatoDoPost(tema)}`;

/**
 * Pedido de revisão: devolver o veredito COM o post dentro. (Antes, o pedido
 * terminava com o formato do post e a IA devolvia só o post, sem "aprovado".)
 */
const FORMATO_REVISAR = (tema) => `Responda SÓ com um JSON válido, sem texto antes ou depois, neste formato:
{ "aprovado": true ou false, "problemas": ["…"], "conteudo": { …o post final… } }
O campo "conteudo" segue exatamente este formato e estas regras:
${formatoDoPost(tema)}`;

const PEDIDO_DO_TEMA = {
  numero: (f) => `TEMA DE HOJE: PADRÕES. O que se repete na vida de quem tem número de vida ${f.numero_de_vida}${f.numero_mestre ? ' (número mestre)' : ''}. Comece com "Se você é ${f.numero_de_vida}, …".`,
  ponto_cego: (f) => `TEMA DE HOJE: SOMBRA. O ponto cego de ${f.signo} (vale pra ${f.vale_para}). Mostre de onde ele nasce (o motor do signo) e por que é difícil de ver de dentro.`,
  mente: (f) => `TEMA DE HOJE: MENTE E CIÊNCIA. Explique "${f.mecanismo}" e ligue a ${f.simbolo_ligado}. Seja honesta: diga só o que o campo "o_que_a_pesquisa_sustenta" diz, com o mesmo tamanho de certeza. O "rascunho" é um ponto de partida: escreva melhor, sem perder a honestidade.`,
  compat: (f) => `TEMA DE HOJE: RELAÇÕES. O par é ${f.signo_a} e ${f.signo_b} — a 1ª frase do post (a capa, o gancho da legenda) tem que dizer os dois nomes por extenso, porque ninguém vai entender só com "você" ou "esse par". A compatibilidade é ${f.compatibilidade_pct}% (a mesma conta do /compatibilidade do site): se usar o número, escreva sempre em porcentagem — nunca "nota X de Y" — e use o valor exato. Explique o PORQUÊ pelo elemento de cada signo (${f.elemento_a}, ${f.elemento_b}) em linguagem simples; nunca use as palavras "eixo" ou "modalidade". Nada de "você atrai" ou "não é coincidência": é leitura simbólica, não um fato sobre o que vai acontecer. A última linha do "texto" da legenda tem que ser exatamente: "${f.cta_extra}"`,
  pensador: (f) => `TEMA DE HOJE: PENSADORES. ${f.autor}: "${f.ideia}". A ideia central em linguagem simples e como aplicar hoje. Separe com clareza o que é crença ou linguagem simbólica do que a pesquisa sustenta (campo "o_que_e_crenca_e_o_que_a_pesquisa_sustenta"). ${f.citacao ? `Se citar, use SÓ esta citação, palavra por palavra, com o autor: "${f.citacao.texto}" (${f.citacao.fonte}).` : 'Não há citação nos dados: não cite.'} Nada que sugira que o autor recomenda o site.`,
  comenta_ano: (f) => `TEMA DE HOJE: INTERAÇÃO. O post convida a comentar a data de nascimento pra receber o Ano Pessoal de 2027 (a conta responde sozinha nos comentários). Use o exemplo (${f.exemplo_de_data} → Ano Pessoal ${f.numero_do_exemplo}: ${f.tema_do_exemplo}) exatamente como está nos DADOS. O perfil fala "a gente", nunca "eu". ${f.vigencia} — nunca diga que o Ano Pessoal começa, muda ou é contado a partir do aniversário da pessoa: é sempre o ano civil.`,
  comenta_psico: (f) => `TEMA DE HOJE: INTERAÇÃO. O post convida a comentar a data de nascimento pra montar o Quadrado de Pitágoras (Psicomatriz; a conta responde sozinha nos comentários). É esse o nome que as pessoas buscam: "Quadrado de Pitágoras" na 1ª tela/gancho, "Psicomatriz" só como explicação a mais. Use o exemplo (${f.exemplo_de_data} → 1º número ${f.primeiro_numero_do_exemplo}, casa mais forte ${f.casa_forte_do_exemplo}) exatamente como está nos DADOS. O perfil fala "a gente", nunca "eu".`,
  semana: (f) => `TEMA DE HOJE: CICLOS. A energia da semana ${f.semana}.`,
};

function pedidoDeGeracao(dados) {
  const { energia, fatos } = dados;
  return [
    PEDIDO_DO_TEMA[dados.tema](fatos),
    '',
    'DADOS DO POST (use só estes fatos; não invente número, data, nota, estudo, porcentagem nem citação):',
    JSON.stringify(fatos, null, 2),
    '',
    'DADOS DE ENERGIA DO DIA (só pro story):',
    JSON.stringify(energia, null, 2),
    '',
    FORMATO_GERAR(dados.tema),
  ].join('\n');
}

const SISTEMA_GERAR = `${GUIA_EDITORIAL}\n\nVocê está escrevendo o post de hoje da série "${'{TEMA}'}". Escreva como quem conhece o assunto a fundo e respeita quem lê.`;

const SISTEMA_REVISAR = `${GUIA_EDITORIAL}\n\n${CHECKLIST_REVISAO}\n\nVocê é a editora-chefe. Sua resposta é sempre o veredito com o post dentro: { "aprovado", "problemas", "conteudo" }.
Se aprovado, "conteudo" é o rascunho sem mudança. Se reprovado, "conteudo" é o post reescrito corrigindo TODOS os problemas (inclusive os da checagem automática), mantendo os dados exatos.`;

/**
 * Lê a resposta da revisão. Aceita o veredito completo e também o caso em que
 * a IA devolve só o post reescrito (sem "aprovado"): vale como reescrita.
 */
export function lerRevisao(rev) {
  if (!rev || typeof rev !== 'object') return null;
  if (typeof rev.aprovado === 'boolean') {
    return { aprovado: rev.aprovado, problemas: Array.isArray(rev.problemas) ? rev.problemas.slice(0, 10) : [], conteudo: rev.conteudo?.telas ? rev.conteudo : null };
  }
  if (Array.isArray(rev.telas)) return { aprovado: null, problemas: [], conteudo: rev };
  if (rev.conteudo?.telas) return { aprovado: null, problemas: [], conteudo: rev.conteudo };
  return null;
}

const RODADAS_DE_REVISAO = 2;
// Remotion: reescritas da roteirista com o motivo, depois que a revisão reprovou.
const REESCRITAS_REMOTION = 2;
const ultimosProblemas = (rev) => { const r = [...rev.rodadas].reverse().find((x) => x && typeof x === 'object'); return r?.problemas || []; };

/** Sem a tela de chamada e sem campos internos: o formato que a IA conhece. */
function paraIA(c) {
  const telas = c.telas.filter((t) => !t.dias && !ehTelaChamada(t)).map(({ titulo, texto }) => ({ titulo, texto }));
  // hashtags ficam de fora: são fixas (tema/autor/signo), a IA não escolhe nem revisa
  const out = { telas, legenda: { gancho: c.legenda.gancho, texto: c.legenda.texto }, story: c.story, reels: c.reels };
  if (c.dias) out.dias = c.dias.map((d) => ({ data: d.data, conselho: d.conselho }));
  return out;
}

/**
 * Conteúdo final do dia: IA gerada + revisada e aprovada na checagem
 * automática, ou a reserva. Nunca lança.
 * @returns {Promise<{ conteudo, revisao }>}
 */
export async function gerarConteudoDoDia(dados, { chamar = chamarClaude } = {}) {
  // Quarta interativa (carta, acha_numero): sai inteira das tabelas, sem IA.
  if (TEMAS_FIXOS.includes(dados.tema)) return { conteudo: reservaDoDia(dados), revisao: { fixo: true } };
  const revisao = { geracao: null, revisao: null, checagem: null };
  try {
    const sistema = SISTEMA_GERAR.replace('{TEMA}', TEMAS[dados.tema].rotulo);
    const rascunho = await chamar(sistema, pedidoDeGeracao(dados), { maxTokens: 4096 });
    if (!rascunho || !Array.isArray(rascunho.telas)) {
      revisao.geracao = 'a IA não devolveu um JSON válido';
      return { conteudo: reservaDoDia(dados), revisao };
    }
    const c1 = normalizarConteudo(rascunho, dados, 'ia');
    const v1 = validarConteudo(c1, dados);

    // Revisão: até 2 rodadas. Se a reescrita ainda falhar na checagem
    // automática (ex.: texto longo), ela volta pra revisão com os problemas.
    let atual = c1;
    let vAtual = v1;
    const rodadas = [];
    for (let rodada = 1; rodada <= RODADAS_DE_REVISAO; rodada++) {
      const pedidoRevisao = [
        'DADOS (a verdade):', JSON.stringify({ tema: TEMAS[dados.tema].rotulo, ...dados.fatos }, null, 2),
        '', 'DADOS DE ENERGIA DO DIA (pro story):', JSON.stringify(dados.energia, null, 2),
        '', 'RASCUNHO:', JSON.stringify(paraIA(atual), null, 2),
        '', vAtual.ok ? 'A checagem automática não achou problema de formato.' : `A checagem automática achou (corrija todos, é obrigatório): ${vAtual.problemas.join('; ')}.`,
        '', FORMATO_REVISAR(dados.tema),
      ].join('\n');
      const lido = lerRevisao(await chamar(SISTEMA_REVISAR, pedidoRevisao, { maxTokens: 4096 }));
      if (!lido) {
        rodadas.push('a revisão não devolveu um JSON válido');
        break;
      }
      rodadas.push({ aprovado: lido.aprovado, problemas: lido.problemas });
      if (lido.aprovado === true && vAtual.ok) {
        revisao.revisao = rodadas.length === 1 ? rodadas[0] : rodadas;
        return { conteudo: atual, revisao };
      }
      if (!lido.conteudo) break;
      atual = normalizarConteudo(lido.conteudo, dados, 'ia-revisada');
      vAtual = validarConteudo(atual, dados);
      if (vAtual.ok) {
        revisao.revisao = rodadas.length === 1 ? rodadas[0] : rodadas;
        return { conteudo: atual, revisao };
      }
    }
    revisao.revisao = rodadas.length === 1 ? rodadas[0] : rodadas;
    // Sem revisão que funcionasse, o rascunho só sai se passou na checagem automática.
    if (rodadas[0] === 'a revisão não devolveu um JSON válido' && v1.ok) return { conteudo: c1, revisao };
    revisao.checagem = vAtual.problemas;
    return { conteudo: reservaDoDia(dados), revisao };
  } catch (err) {
    revisao.geracao = `erro: ${String(err?.message || err).slice(0, 200)}`;
    return { conteudo: reservaDoDia(dados), revisao };
  }
}

// ── Reels narrado (até 20s): roteiro falado ────────────────────────────────
// Mesmo esquema do post: a IA escreve com os DADOS do dia, uma 2ª chamada
// revisa (CHECKLIST_REVISAO_REELS) e escolhe o gancho mais específico dos 3,
// em até 2 rodadas; a checagem local (validarRoteiro) tem a palavra final.
// Nada passou → roteiro null e o Reels sai no card antigo de 9s.

const ESQUEMA_ROTEIRO = `{
  "ganchos": ["…", "…", "…"],
  "redefinicao": "…",
  "pratica": "Quando …, …",
  "legenda": { "texto": ["…", "…"] }
}`;

/** Como o gancho tem que nomear o assunto: o número (algarismo ou por extenso) ou o signo. */
const EXTENSO = { 1: 'um', 2: 'dois', 3: 'três', 4: 'quatro', 5: 'cinco', 6: 'seis', 7: 'sete', 8: 'oito', 9: 'nove', 11: 'onze', 22: 'vinte e dois', 33: 'trinta e três' };
export function assuntoDoRoteiro(dados) {
  if (dados.tema === 'numero') return [String(dados.fatos.numero_de_vida), EXTENSO[dados.fatos.numero_de_vida]].filter(Boolean);
  if (dados.tema === 'ponto_cego') return [dados.fatos.signo];
  return [];
}

const regrasRoteiro = (fechamento, dados) => `Regras (passou do tamanho, o roteiro é descartado; conte as palavras). O vídeo tem no máximo 20 segundos. Antes de escrever, defina a ideia central numa frase contraintuitiva sobre ${dados.tema === 'numero' ? `o número ${dados.fatos.numero_de_vida}` : dados.tema === 'ponto_cego' ? `o signo ${dados.fatos.signo}` : 'o assunto'}: se ela serviria pra qualquer número ou signo, está fraca.
- "ganchos": exatamente 3 opções DIFERENTES de gancho, cada uma com até ${GANCHO_MAX_PALAVRAS} palavras, dizendo ${dados.tema === 'numero' ? `o número ${dados.fatos.numero_de_vida}` : dados.tema === 'ponto_cego' ? `o signo ${dados.fatos.signo}` : 'o assunto'} com todas as letras E contradizendo o senso comum sobre ele (não só identificação: "Se você é…" sozinho não basta). Nunca pergunta, nunca previsão ("Hoje alguém vai…", "Hoje você vai…"), nunca no molde "não é X, é Y". O gancho escolhido é a 1ª frase falada, a capa do Reels e a 1ª linha da legenda.
- "redefinicao": de 12 a 18 palavras. 1 frase com uma IMAGEM CONCRETA do dia a dia (nada que exija conhecer outro sistema, tipo comparar com outro signo) que troca o jeito de ver o que o gancho nomeou (a virada); nunca no molde "não é X, é Y" (use "o que parece X é Y"). Cruzar com outro sistema dos DADOS DO TEMA (numerologia, astrologia, astrologia chinesa, anjo, Kin) é OPCIONAL: só faça se disser O QUE esse sistema mostra de concreto. PROIBIDO "confirma"/"diz o mesmo" sem dizer o quê. Deixe claro quando é leitura simbólica.
- "pratica": de 10 a 14 palavras, começando com "Quando", "Na próxima vez que" ou "Sempre que", com vírgula separando o gatilho da ação; a ação RESOLVE o que a redefinição nomeou, na mesma direção dela (nunca o oposto, nunca um conselho genérico desconectado).
- O fechamento é fixo e entra sozinho no fim: "${fechamento.texto}" (${contarPalavras(fechamento.texto)} palavras). NÃO escreva outro.
- Total falado (gancho + redefinicao + pratica + fechamento): de ${PALAVRAS_MIN} a ${PALAVRAS_MAX} palavras.
- "legenda": o resto da legenda escrita (a 1ª linha é o gancho, entra sozinha). "texto" com 2 a 3 linhas curtas que resumem a redefinição e a prática. Sem hashtags e sem a chamada final (entram sozinhas).`;

const SISTEMA_ROTEIRO = `${GUIA_EDITORIAL}\n\n${GUIA_REELS}\n\nVocê está escrevendo o roteiro falado do Reels de hoje da série "{TEMA}".`;

const SISTEMA_REVISAR_ROTEIRO = `${GUIA_EDITORIAL}\n\n${GUIA_REELS}\n\n${CHECKLIST_REVISAO_REELS}\n\nVocê é a editora-chefe. Sua resposta é sempre o veredito com o roteiro dentro: { "aprovado", "problemas", "gancho_escolhido", "conteudo" }.
Se aprovado, "conteudo" é o rascunho sem mudança. Se reprovado, "conteudo" é o roteiro reescrito corrigindo TODOS os problemas (inclusive os da checagem automática), mantendo os dados exatos.`;

function dadosDoRoteiro(dados, fechamento) {
  return [
    'DADOS DO TEMA (use só estes fatos; não invente número, data, nota, estudo, porcentagem nem citação; é também o material pra cruzar sistemas na redefinição):',
    JSON.stringify({ tema: TEMAS[dados.tema].rotulo, ...dados.fatos }, null, 2),
    '',
    'DADOS DE ENERGIA DO DIA (contexto opcional; não precisa citar):',
    JSON.stringify(dados.energia, null, 2),
    '',
    `FECHAMENTO FIXO: ${fechamento.texto}`,
  ].join('\n');
}

/** Lê a revisão do roteiro (veredito completo, ou só o roteiro reescrito). */
export function lerRevisaoRoteiro(rev) {
  if (!rev || typeof rev !== 'object') return null;
  const g = rev.gancho_escolhido;
  const esc = g !== null && g !== undefined && g !== '' && Number.isInteger(Number(g)) ? Number(g) : null;
  if (typeof rev.aprovado === 'boolean') {
    return { aprovado: rev.aprovado, problemas: Array.isArray(rev.problemas) ? rev.problemas.slice(0, 10) : [], escolhido: esc, conteudo: Array.isArray(rev.conteudo?.ganchos) ? rev.conteudo : null };
  }
  if (Array.isArray(rev.ganchos)) return { aprovado: null, problemas: [], escolhido: esc, conteudo: rev };
  if (Array.isArray(rev.conteudo?.ganchos)) return { aprovado: null, problemas: [], escolhido: esc, conteudo: rev.conteudo };
  return null;
}

const paraIARoteiro = (r) => ({ ganchos: r.ganchos, redefinicao: r.redefinicao, pratica: r.pratica, legenda: { texto: r.legenda?.texto || [] } });

/**
 * Roteiro do Reels narrado do dia. Nunca lança.
 * @param {object} dados  dadosDoDia(data, indice) de lib/social.js
 * @param {{ chamar?: Function, fechamento: { tipo: string, texto: string } }} opcoes
 * @returns {Promise<{ roteiro: object|null, revisao: object }>}
 */
export async function gerarRoteiroReels(dados, { chamar = chamarClaude, fechamento }) {
  const revisao = { geracao: null, rodadas: [], checagem: null };
  // o detector inteiro dos posts (gênero, travessão, contraste, determinismo…)
  const ctx = { problemasDoTexto: (t) => problemasDoPostSocial(t), assunto: assuntoDoRoteiro(dados), ehPrevisao: ganchoEhPrevisao };
  try {
    const sistema = SISTEMA_ROTEIRO.replace('{TEMA}', TEMAS[dados.tema].rotulo);
    const pedido = [dadosDoRoteiro(dados, fechamento), '', `Responda SÓ com um JSON válido, sem texto antes ou depois, neste formato:\n${ESQUEMA_ROTEIRO}\n${regrasRoteiro(fechamento, dados)}`].join('\n');
    const bruto = await chamar(sistema, pedido, { maxTokens: 2500 });
    if (!Array.isArray(bruto?.ganchos)) {
      revisao.geracao = 'a IA não devolveu um JSON válido';
      return { roteiro: null, revisao };
    }
    const r1 = normalizarRoteiro(bruto, { fechamento });
    const v1 = validarRoteiro(r1, ctx);

    let atual = r1;
    let vAtual = v1;
    for (let rodada = 1; rodada <= RODADAS_DE_REVISAO; rodada++) {
      const pedidoRev = [
        dadosDoRoteiro(dados, fechamento),
        '', 'RASCUNHO:', JSON.stringify(paraIARoteiro(atual), null, 2),
        '', `Contagem atual (com o gancho ${atual.escolhido + 1} e o fechamento): ${contarPalavras(textoNarrado(atual))} palavras.`,
        vAtual.ok ? 'A checagem automática não achou problema.' : `A checagem automática achou (corrija todos, é obrigatório): ${vAtual.problemas.join('; ')}.`,
        '', `Responda SÓ com um JSON válido, sem texto antes ou depois, neste formato:
{ "aprovado": true ou false, "problemas": ["…"], "gancho_escolhido": 0, 1 ou 2, "conteudo": { …o roteiro final… } }
"gancho_escolhido" é a posição (começando em 0) do gancho mais específico dentro de "conteudo.ganchos". O campo "conteudo" segue exatamente este formato e estas regras:
${ESQUEMA_ROTEIRO}
${regrasRoteiro(fechamento, dados)}`,
      ].join('\n');
      const lido = lerRevisaoRoteiro(await chamar(SISTEMA_REVISAR_ROTEIRO, pedidoRev, { maxTokens: 3000 }));
      if (!lido) {
        revisao.rodadas.push('a revisão não devolveu um JSON válido');
        break;
      }
      revisao.rodadas.push({ aprovado: lido.aprovado, problemas: lido.problemas, gancho_escolhido: lido.escolhido });
      const escolhido = lido.escolhido ?? atual.escolhido;
      const reescrito = Boolean(lido.conteudo);
      atual = normalizarRoteiro(lido.conteudo || paraIARoteiro(atual), { fechamento, escolhido });
      vAtual = validarRoteiro(atual, ctx);
      if (vAtual.ok && (lido.aprovado === true || reescrito)) {
        return { roteiro: { ...atual, fonte: lido.aprovado === true && rodada === 1 ? 'ia' : 'ia-revisada', palavras: vAtual.palavras }, revisao };
      }
      if (!reescrito && lido.aprovado !== true) break;
    }
    // Sem revisão que funcionasse, o rascunho só sai se passou na checagem local.
    if (revisao.rodadas[0] === 'a revisão não devolveu um JSON válido' && v1.ok) return { roteiro: { ...r1, fonte: 'ia', palavras: v1.palavras }, revisao };
    revisao.checagem = vAtual.problemas;
    return { roteiro: null, revisao };
  } catch (err) {
    revisao.geracao = `erro: ${String(err?.message || err).slice(0, 200)}`;
    return { roteiro: null, revisao };
  }
}

// ── Reels em Remotion (Fase 2, dez/2026) ──────────────────────────────────
// O GUIA_EDITORIAL entra pelo tom e pelas proibições da marca; a chamada fixa
// dele ("Comenta MAPA") NÃO vale aqui: o pedido de ação é o do dia (ctaDoDia).

const SISTEMA_REMOTION = `${GUIA_EDITORIAL}\n\n${GUIA_REMOTION}\n\nNESTE FORMATO a chamada fixa do guia geral não vale: a última frase é o pedido de ação que vem nos DADOS.`;
const SISTEMA_REVISAR_REMOTION = `${SISTEMA_REMOTION}\n\n${CHECKLIST_REVISAO_REMOTION}\n\nVocê é a editora-chefe. Sua resposta é sempre o veredito com o roteiro dentro: { "aprovado", "problemas", "conteudo" }. Se aprovado, "conteudo" é o rascunho sem mudança; se reprovado, é o roteiro reescrito corrigindo TODOS os problemas (inclusive os da checagem automática).`;

export const ESQUEMA_REMOTION = `{
  "formato": "identificacao",
  "gancho": "a 1ª frase da narração, igual",
  "narracao": "o texto falado inteiro, de 35 a 55 palavras",
  "cenas": [{ "texto_tela": "palavra gigante ou vazio", "visual": "uma das ilustrações" }],
  "legenda_instagram": ["linha 1", "linha 2", "linha 3 (opcional)"],
  "legenda_tiktok": "frase curta terminando em pergunta?"
}`;

/**
 * Hashtags do Remotion: as do tema (hashtagsDoPost, as mesmas regras dos
 * outros posts) + #numeroN no número. A IA não escolhe: na 1ª prévia ela
 * inventou #numero1vida e repetiu o assunto.
 */
export function hashtagsDoRemotion(dados, assunto) {
  if (assunto?.tipo === 'ano_pessoal') return ['#anopessoal2027', `#anopessoal${assunto.valor}`, '#anopessoal', '#numerologia2027', '#numerologia'];
  const doNumero = assunto?.tipo === 'numero' ? [`#numero${assunto.valor}`] : [];
  return [...new Set([...doNumero, ...hashtagsDoPost(dados)])].slice(0, 5);
}

function dadosDoRemotion(dados, { assunto, cta }) {
  return [
    ...(assunto.tipo === 'ano_pessoal' ? [
      `ASSUNTO: Ano Pessoal ${assunto.valor} em 2027 (série "Ano Pessoal 2027"; o vídeo é pra todo mundo fazer a conta).`,
      'SÉRIE ANO PESSOAL 2027, roteiro nesta ordem, uma frase cada:',
      '1. Gancho que convida TODO MUNDO a fazer a conta, sem o número: "Faz essa conta antes de 2027 começar." (pode variar as palavras, sempre convidando todos).',
      '2. A conta, exatamente: "Soma o dia e o mês do seu aniversário com 2027." (nunca soletre 2, 0, 2, 7: a conta detalhada aparece animada na tela).',
      `3. "Deu ${assunto.valor}?" sozinha.`,
      '4. Uma coisa CONCRETA pra fazer em 2027, tirada do tema do ano nos DADOS (uma ação que a pessoa consegue imaginar fazendo: "Escolhe um projeto e marca a data de começar."). Nada abstrato ("parado incomoda", "em movimento rende", "energia").',
      '5. Uma coisa CONCRETA pra evitar, começando com "Evita" ("Evita pedir a opinião de todo mundo antes de dar o primeiro passo.").',
      `6. Fechamento fixo, igual: "${fechamentoDaSerie(assunto.valor).join(' ')}"`,
      `Tamanho: de ${limitesDaNarracao(assunto).min} a ${limitesDaNarracao(assunto).max} palavras no total (a voz tem 20 segundos). Frases 4 e 5 curtas, até 7 palavras cada.`,
      `Cenas: a 1ª com texto_tela curto do gancho (ex. "2027"), a do "Deu ${assunto.valor}?" com texto_tela "Ano ${assunto.valor}"; a da conta sem texto_tela. Legenda do Instagram: diz que é o Ano Pessoal ${assunto.valor} e o que ele pede, e termina pedindo pra salvar ou mandar pra alguém. Legenda do TikTok: "Qual número deu pra você?" ou parecida.`,
    ] : [`ASSUNTO: ${assunto.tipo === 'numero' ? `número de vida ${assunto.valor}` : `signo de ${assunto.valor}`} (escreva ${assunto.jeitos.map((j) => `"${j}"`).join(' ou ')} na 2ª frase; nunca na 1ª).`]),
    ...(assunto.tipo === 'ano_pessoal' ? [] : [`PEDIDO DE AÇÃO DO DIA (a última frase, pode adaptar as palavras mas mantenha o pedido): "${cta.exemplo}"`]),
    '',
    'DADOS DO TEMA (use só estes fatos; não invente número, nota, estudo nem citação):',
    JSON.stringify({ tema: TEMAS[dados.tema]?.rotulo || (dados.tema === 'ano_pessoal' ? 'Ano Pessoal 2027' : undefined), ...dados.fatos }, null, 2),
  ].join('\n');
}

/** Lê a revisão (veredito completo, ou só o roteiro reescrito). */
export function lerRevisaoRemotion(rev) {
  if (!rev || typeof rev !== 'object') return null;
  if (typeof rev.aprovado === 'boolean') return { aprovado: rev.aprovado, problemas: Array.isArray(rev.problemas) ? rev.problemas.slice(0, 10) : [], conteudo: rev.conteudo?.narracao ? rev.conteudo : null };
  if (rev.narracao) return { aprovado: null, problemas: [], conteudo: rev };
  return null;
}

/**
 * Roteiro do Reels em Remotion. Nunca lança: sem roteiro bom, devolve
 * { roteiro: null, revisao } e quem chama cai no gerador atual.
 * @param {object} dados  dadosDoDia(data, indice, tema) de lib/social.js
 * @param {{ assunto: object, cta: object, chamar?: Function }} opcoes
 */
export async function gerarRoteiroRemotion(dados, { assunto, cta, chamar = chamarClaude }) {
  const revisao = { geracao: null, rodadas: [], checagem: null };
  const ctx = { assunto, cta, problemasDoTexto: (t) => problemasDoPostSocial(t) };
  const pedidoBase = dadosDoRemotion(dados, { assunto, cta });
  const tags = hashtagsDoRemotion(dados, assunto);
  const normalizar = (bruto) => ({ ...normalizarRoteiroRemotion(bruto), hashtags: tags });
  try {
    const bruto = await chamar(SISTEMA_REMOTION, `${pedidoBase}\n\nResponda SÓ com um JSON válido, sem texto antes ou depois, neste formato:\n${ESQUEMA_REMOTION}`, { maxTokens: 2000 });
    if (!bruto?.narracao) {
      revisao.geracao = 'a IA não devolveu um JSON válido';
      return { roteiro: null, revisao };
    }
    const r1 = normalizar(bruto);
    const v1 = validarRoteiroRemotion(r1, ctx);
    let atual = r1;
    let vAtual = v1;
    for (let rodada = 1; rodada <= RODADAS_DE_REVISAO; rodada++) {
      const pedidoRev = [
        pedidoBase, '', 'RASCUNHO:', JSON.stringify(atual, null, 2),
        '', `Contagem atual da narração: ${contarPalavrasRemotion(atual.narracao)} palavras.`,
        vAtual.ok ? 'A checagem automática não achou problema.' : `A checagem automática achou (corrija todos, é obrigatório): ${vAtual.problemas.join('; ')}.`,
        '', `Responda SÓ com um JSON válido: { "aprovado": true ou false, "problemas": ["…"], "conteudo": { …o roteiro final… } }, com "conteudo" neste formato:\n${ESQUEMA_REMOTION}`,
      ].join('\n');
      const lido = lerRevisaoRemotion(await chamar(SISTEMA_REVISAR_REMOTION, pedidoRev, { maxTokens: 2500 }));
      if (!lido) { revisao.rodadas.push('a revisão não devolveu um JSON válido'); break; }
      revisao.rodadas.push({ aprovado: lido.aprovado, problemas: lido.problemas });
      const reescrito = Boolean(lido.conteudo);
      if (reescrito) atual = normalizar(lido.conteudo);
      vAtual = validarRoteiroRemotion(atual, ctx);
      if (vAtual.ok && (lido.aprovado === true || reescrito)) {
        return { roteiro: { ...atual, fonte: lido.aprovado === true && rodada === 1 ? 'ia' : 'ia-revisada', palavras: vAtual.palavras }, revisao };
      }
      if (!reescrito && lido.aprovado !== true) break;
    }
    if (revisao.rodadas[0] === 'a revisão não devolveu um JSON válido' && v1.ok) return { roteiro: { ...r1, fonte: 'ia', palavras: v1.palavras }, revisao };
    // Reprovado na revisão: a roteirista reescreve com o motivo, até 2 vezes, antes de desistir.
    revisao.reescritas = [];
    for (let k = 1; k <= REESCRITAS_REMOTION; k++) {
      const motivos = [...new Set([...vAtual.problemas, ...ultimosProblemas(revisao)])];
      const pedidoReescrita = [
        pedidoBase, '', 'ESTE ROTEIRO FOI REPROVADO:', JSON.stringify(atual, null, 2),
        '', (() => { const { min, max } = limitesDaNarracao(assunto); return `Contagem da narração: ${contarPalavrasRemotion(atual.narracao)} palavras (quero de ${min} a ${max}).`; })(),
        ...(() => { const n = contarPalavrasRemotion(atual.narracao); const { min, max } = limitesDaNarracao(assunto); const alvo = Math.round((min + max) / 2); if (n > max) return [`CORTE PELO MENOS ${n - alvo} PALAVRAS: mire em ${alvo}. Tire a frase menos importante inteira em vez de encurtar todas.`]; if (n < min) return [`ACRESCENTE PELO MENOS ${alvo - n} PALAVRAS: mire em ${alvo}.`]; return []; })(),
        `MOTIVOS DA REPROVAÇÃO (corrija todos; mantenha o que já estava certo): ${motivos.join('; ') || 'a revisão não aprovou'}.`,
        '', `Reescreva o roteiro inteiro. Responda SÓ com um JSON válido, sem texto antes ou depois, neste formato:\n${ESQUEMA_REMOTION}`,
      ].join('\n');
      const novo = await chamar(SISTEMA_REMOTION, pedidoReescrita, { maxTokens: 2000 });
      if (!novo?.narracao) { revisao.reescritas.push('a reescrita não devolveu um JSON válido'); continue; }
      atual = normalizar(novo);
      vAtual = validarRoteiroRemotion(atual, ctx);
      revisao.reescritas.push({ motivos, problemas: vAtual.problemas });
      if (vAtual.ok) return { roteiro: { ...atual, fonte: 'ia-reescrita', palavras: vAtual.palavras }, revisao };
    }
    revisao.checagem = vAtual.problemas;
    return { roteiro: null, revisao };
  } catch (err) {
    revisao.geracao = `erro: ${String(err?.message || err).slice(0, 200)}`;
    return { roteiro: null, revisao };
  }
}
