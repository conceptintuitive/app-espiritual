// lib/reelsRoteiro.js — o Reels NARRADO (até 20s): roteiro, regras, e o tempo de
// cada palavra pra legenda. Puro (sem rede, sem banco), testado em
// tests/reels.test.js. Quem pede o texto à IA é lib/socialIA.js
// (gerarRoteiroReels); quem narra é lib/elevenlabs.js; quem filma é
// app/social/reels/[data] (modo narrado) pelo GitHub Actions.
//
// Formato fixo desde dez/2026, com virada desde 16/12/2026 (os roteiros
// estavam informativos e rasos — "Ano 7 significa..." — sem mudar como a
// pessoa enxerga a própria situação): no máximo 20s, a 1ª frase falada igual
// à capa, o elemento visual do tema na tela. O assunto é o número ou o signo
// do dia (temaDoNarrado em lib/social.js):
//   a) gancho        CONTRAINTUITIVO que NOMEIA o número ou o signo ("Ano 7
//                    pede desacelerar, não correr mais", "Quem tem Gêmeos no
//                    mapa pensa fundo, não é disperso"), até 12 palavras.
//                    Contradiz o senso comum sobre o tema, não só identifica.
//                    Entendido numa escuta só, sem reler. É a 1ª frase falada,
//                    a capa do Reels e a 1ª linha da legenda. Nunca pergunta,
//                    nunca previsão ("Hoje alguém vai…"). Evite o molde "não é
//                    X, é Y" aqui (ver b).
//   b) redefinição   a virada: 1 frase com uma IMAGEM CONCRETA do dia a dia
//                    (maré, panela, porta trancada — nunca uma comparação que
//                    exige conhecer outro sistema, tipo "igual Áries evita
//                    freio") que troca o jeito de ver o que o gancho nomeou.
//                    Nunca no molde "não é X, é Y" (o detector de contraste
//                    por negação do social proíbe; use "o que parece X é Y":
//                    "O que parece estagnação é maré baixa: o fundo
//                    aparece."). Cruzar com outro sistema (numerologia,
//                    astrologia, astrologia chinesa, anjo, Kin) é OPCIONAL,
//                    nunca obrigatório — e só vale se disser O QUE o outro
//                    sistema mostra de concreto. PROIBIDO "confirma"/"diz o
//                    mesmo" vazio ("o Kin confirma essa profundidade" não diz
//                    nada; checado em cruzamentoGenerico, mais embaixo). Esta
//                    é a "virada" que tinha saído em dez/2026 por não caber em
//                    20s: volta comprimida numa frase só, no lugar do antigo
//                    "porquê" (mecanismo + dado do dia).
//   c) prática       "Quando X, faça Y" (gatilho + ação de < 2 min), na MESMA
//                    direção da redefinição — resolve o que ela nomeou, nunca
//                    o oposto nem algo desconectado (ex.: se a redefinição diz
//                    que Touro trava por medo de decidir de novo, a prática
//                    ajuda a destravar a decisão, não a ir mais devagar).
//   d) fecho         "Comenta MAPA que a gente te manda o link." com o bot de
//                    comentários ligado (o mesmo pedido da legenda: um só por
//                    post); sem o bot, salvar / mandar pra alguém, por dia
// Total: 30 a 46 palavras (~2,5 palavras por segundo = 12–18s de fala + 1s).
// Roteiros de formato antigo (com "porque" no lugar de "redefinicao", ou com
// "virada" separada do formato pré-dez/2026) são refeitos (VERSAO_ROTEIRO).

export const VERSAO_ROTEIRO = 3;
export const PALAVRAS_MIN = 30;
export const PALAVRAS_MAX = 46;
export const PALAVRAS_POR_SEGUNDO = 2.5;
export const FOLGA_FINAL = 1; // s de vídeo depois do fim da fala
export const DURACAO_MAX_NARRADO = 20; // s de vídeo, no máximo
export const GANCHO_MAX_PALAVRAS = 12;

/** A chamada falada do "Comenta MAPA" (a mesma da legenda, CHAMADA_MAPA em lib/social.js). */
export const FALA_MAPA = 'Comenta MAPA que a gente te manda o link.';

export const FECHAMENTOS = {
  mapa: FALA_MAPA,
  salva: 'Salva pra lembrar hoje à noite.',
  manda: 'Manda pra quem precisa ouvir isso.',
};

const NUMERO_POR_EXTENSO = { 1: 'um', 2: 'dois', 3: 'tres', 4: 'quatro', 5: 'cinco', 6: 'seis', 7: 'sete', 8: 'oito', 9: 'nove', 11: 'onze', 22: 'vinte e dois', 33: 'trinta e tres' };

const semAcento = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const limpa = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().replace(/^["“”']+|["“”']+$/g, '').trim();
const comPonto = (s) => (!s || /[.!?…]$/.test(s) ? s : `${s}.`);

/** Palavras de um texto falado (tokens com letra ou número). */
export function contarPalavras(texto) {
  return String(texto || '').split(/\s+/).filter((p) => /[\p{L}\p{N}]/u.test(p)).length;
}

const diaDoAno = (dataISO) => Math.floor(Date.parse(`${dataISO}T12:00:00Z`) / 86400000);

/**
 * Fechamento do dia. Com a resposta automática a comentários ligada
 * (SOCIAL_RESPOSTAS), sempre "Comenta MAPA" (dez/2026: o mesmo pedido da
 * legenda, um só por post). Sem ela ninguém responderia: salvar ou mandar
 * pra alguém, em rodízio.
 * @returns {{ tipo: 'mapa'|'salva'|'manda', texto: string }}
 */
export function fechamentoDoDia(dataISO, { comentarios = false } = {}) {
  if (comentarios) return { tipo: 'mapa', texto: FECHAMENTOS.mapa };
  const lista = ['salva', 'manda'];
  const tipo = lista[diaDoAno(dataISO) % lista.length];
  return { tipo, texto: FECHAMENTOS[tipo] };
}

/**
 * Âncoras do dia (dado real que o site calcula; nada inventado). Usada pelo
 * formato antigo do roteiro (porquê com dado do dia); a redefinição (virada)
 * não exige mais citar uma, mas a função fica pra quem ainda quiser checar.
 * @param {{ dia_universal?: number, lua?: string, kin?: string, anjo_destes_dias?: string }} energia
 * @returns {Array<{ rotulo: string, testa: (texto: string) => boolean }>}
 */
export function ancorasDoDia(energia = {}) {
  const out = [];
  if (energia.dia_universal) {
    const n = energia.dia_universal;
    // "dia universal 7", "o dia universal de hoje é 7", "dia universal sete"
    const num = `(${n}|${NUMERO_POR_EXTENSO[n] || n})`;
    const re = new RegExp(`\\b(dia|numero) universal(\\s+\\S+){0,3}?\\s+${num}\\b`);
    out.push({ rotulo: `dia universal ${n}`, testa: (t) => re.test(semAcento(t)) });
  }
  if (energia.lua) {
    const [fase, signo] = String(energia.lua).split(' em ');
    out.push({ rotulo: energia.lua, testa: (t) => semAcento(t).includes(semAcento(fase)) || (signo ? semAcento(t).includes(`lua em ${semAcento(signo)}`) : false) });
  }
  if (energia.kin) out.push({ rotulo: `Kin ${energia.kin}`, testa: (t) => semAcento(t).includes(semAcento(energia.kin).split(' ').slice(0, 2).join(' ')) });
  if (energia.anjo_destes_dias) out.push({ rotulo: energia.anjo_destes_dias, testa: (t) => semAcento(t).includes(semAcento(energia.anjo_destes_dias)) });
  return out;
}

const GATILHO = /^(quando|na pr[oó]xima vez que|sempre que|assim que|toda vez que|no momento em que)\b/i;

/** "Quando X acontecer hoje, faça Y": gatilho no começo, vírgula, ação concreta depois. */
export function praticaTemGatilho(pratica) {
  const p = limpa(pratica);
  if (!GATILHO.test(p)) return false;
  const i = p.indexOf(',');
  if (i < 0) return false;
  return contarPalavras(p.slice(i + 1)) >= 3 && contarPalavras(p.slice(0, i)) >= 3;
}

/** O texto que vai pro ElevenLabs (e vira a legenda): gancho, redefinição (a virada), prática, fecho. */
export function textoNarrado(r) {
  return [r.gancho, r.redefinicao, r.pratica, r.fechamento].map((x) => comPonto(limpa(x))).filter(Boolean).join(' ');
}

/**
 * Normaliza o que a IA devolveu. `escolhido` = índice do gancho que a revisão
 * escolheu (o mais específico); sem ele, o 1º.
 */
export function normalizarRoteiro(bruto, { fechamento, escolhido = 0 }) {
  const semTraco = (x) => limpa(x).replace(/\s*[—–]\s*/g, ': ');
  const ganchos = (Array.isArray(bruto?.ganchos) ? bruto.ganchos : [bruto?.gancho]).map(semTraco).filter(Boolean).slice(0, 3);
  const i = Number.isInteger(escolhido) && escolhido >= 0 && escolhido < ganchos.length ? escolhido : 0;
  const leg = bruto?.legenda || {};
  const gancho = comPonto(ganchos[i] || '');
  return {
    versao: VERSAO_ROTEIRO,
    ganchos,
    escolhido: i,
    gancho,
    redefinicao: comPonto(semTraco(bruto?.redefinicao)),
    pratica: comPonto(semTraco(bruto?.pratica)),
    fechamento: fechamento.texto,
    fechamentoTipo: fechamento.tipo,
    legenda: {
      // a 1ª linha da legenda é o gancho falado (e a capa): uma frase só nos três lugares
      gancho,
      texto: (Array.isArray(leg.texto) ? leg.texto : [leg.texto]).map(semTraco).filter(Boolean).slice(0, 5),
    },
  };
}

const escapar = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** O gancho nomeia o assunto? (`assunto` = jeitos de escrever: ['7', 'sete'], ['Gêmeos']) */
export function ganchoNomeiaAssunto(gancho, assunto = []) {
  if (!assunto.length) return true;
  const g = semAcento(gancho);
  return assunto.some((a) => new RegExp(`(^|[^\\p{L}\\p{N}])${escapar(semAcento(a))}($|[^\\p{L}\\p{N}])`, 'u').test(g));
}

/**
 * Regra do gancho do vídeo novo (Remotion): a 1ª frase é comportamento, sem o
 * assunto; a 2ª revela o assunto. Devolve a lista de problemas ([] = ok).
 * Ainda não usada pelo narrado (ver GUIA_GANCHO_COMPORTAMENTO).
 */
export function ganchoPorComportamento(texto, assunto = []) {
  const frases = String(texto || '').match(/[^.!?…]+[.!?…]+|[^.!?…]+$/g)?.map((f) => f.trim()).filter(Boolean) || [];
  const prob = [];
  if (frases.length < 2) return ['quero pelo menos 2 frases (comportamento, depois o assunto)'];
  if (assunto.length && ganchoNomeiaAssunto(frases[0], assunto)) prob.push(`a 1ª frase já diz o assunto (${assunto.join(' / ')}): ela é só o comportamento`);
  if (assunto.length && !ganchoNomeiaAssunto(frases[1], assunto)) prob.push(`a 2ª frase não revela o assunto (${assunto.join(' / ')})`);
  if (!/(^|[^a-z])voce([^a-z]|$)/.test(semAcento(frases[0]))) prob.push('a 1ª frase não fala direto com a pessoa ("você…")');
  return prob;
}

// Cruzar sistema na redefinição é opcional (16/12/2026): quando aparece, tem
// que dizer O QUE o outro sistema mostra de concreto. "Confirma"/"diz o
// mesmo" sem conteúdo é preguiça de escrita, não cruzamento de verdade.
const CRUZAMENTO_GENERICO_RE = /\bconfirma(m)?\b|\bdiz(em)? o mesmo\b|\bmostra(m)? o mesmo\b|\bapont(a|am)(\s+(o mesmo|na mesma dire[cç][ãa]o))\b/i;

/** O texto cruza sistema de forma vazia ("X confirma", "diz o mesmo") sem dizer o que o sistema mostra? */
export function cruzamentoGenerico(texto) {
  return CRUZAMENTO_GENERICO_RE.test(String(texto || ''));
}

/**
 * Confere o roteiro normalizado. Devolve { ok, problemas, palavras }.
 * `problemasDoTexto` (lib/socialEditorial.js) entra injetado, pra este arquivo
 * ficar sem dependência.
 */
export function validarRoteiro(r, { problemasDoTexto = () => [], assunto = [], ehPrevisao = () => false } = {}) {
  const prob = [];
  if ((r?.ganchos || []).length < 3) prob.push('quero 3 ganchos');
  for (const [k, g] of (r?.ganchos || []).entries()) {
    if (/\?\s*$/.test(g)) prob.push(`gancho ${k + 1} é pergunta (quero uma frase de identificação)`);
    if (ehPrevisao(g)) prob.push(`gancho ${k + 1} é previsão ("Hoje alguém vai…"): quero identificação com o número ou o signo`);
    if (!ganchoNomeiaAssunto(g, assunto)) prob.push(`gancho ${k + 1} não diz o assunto (${assunto.join(' / ')})`);
    if (contarPalavras(g) > GANCHO_MAX_PALAVRAS) prob.push(`gancho ${k + 1} longo (${contarPalavras(g)} palavras; máximo ${GANCHO_MAX_PALAVRAS})`);
  }
  for (const campo of ['redefinicao', 'pratica']) if (!r?.[campo] || contarPalavras(r[campo]) < 4) prob.push(`faltou ${campo}`);
  if (r?.pratica && !praticaTemGatilho(r.pratica)) prob.push('prática sem gatilho + ação ("Quando X acontecer, faça Y")');
  if (cruzamentoGenerico(r?.redefinicao)) prob.push('cruzamento de sistema genérico na redefinição ("confirma"/"diz o mesmo" sem dizer o que o sistema mostra)');
  const texto = textoNarrado(r || {});
  const palavras = contarPalavras(texto);
  if (palavras < PALAVRAS_MIN || palavras > PALAVRAS_MAX) prob.push(`${palavras} palavras no total (quero de ${PALAVRAS_MIN} a ${PALAVRAS_MAX})`);
  prob.push(...problemasDoTexto(texto).map((m) => `${m} no texto falado`));
  if (!r?.legenda?.gancho || r.legenda.gancho.length > 160) prob.push('gancho da legenda vazio ou longo');
  if (!r?.legenda?.texto?.length || r.legenda.texto.length < 2) prob.push('legenda com menos de 2 linhas');
  const textoLegenda = [r?.legenda?.gancho, ...(r?.legenda?.texto || [])].join('\n');
  prob.push(...problemasDoTexto(textoLegenda).map((m) => `${m} na legenda`));
  if (cruzamentoGenerico(textoLegenda)) prob.push('cruzamento de sistema genérico na legenda ("confirma"/"diz o mesmo" sem dizer o que o sistema mostra)');
  return { ok: prob.length === 0, problemas: [...new Set(prob)], palavras };
}

// ── Tempo de cada palavra (alinhamento do ElevenLabs) ──────────────────────

/**
 * Do alinhamento por caractere do ElevenLabs (/with-timestamps) pro tempo de
 * cada palavra: começo = 1º caractere, fim = último. A pontuação fica grudada
 * na palavra (é o que aparece na legenda).
 * @param {{ characters: string[], character_start_times_seconds: number[], character_end_times_seconds: number[] }} al
 * @returns {Array<{ texto: string, ini: number, fim: number }>}
 */
export function palavrasDoAlinhamento(al) {
  const chars = al?.characters || [];
  const ini = al?.character_start_times_seconds || [];
  const fim = al?.character_end_times_seconds || [];
  const out = [];
  let atual = null;
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    if (/\s/.test(c)) {
      if (atual) out.push(atual);
      atual = null;
      continue;
    }
    if (!atual) atual = { texto: '', ini: Number(ini[i]) || 0, fim: Number(fim[i]) || 0 };
    atual.texto += c;
    atual.fim = Number(fim[i]) || atual.fim;
  }
  if (atual) out.push(atual);
  const arred = (x) => Math.round(x * 1000) / 1000;
  return out.filter((p) => /[\p{L}\p{N}]/u.test(p.texto) || out.length === 1).map((p) => ({ texto: p.texto, ini: arred(p.ini), fim: arred(p.fim) }));
}

/** Duração do vídeo: fim da fala + ~1s, arredondado pra cima no quadro. */
export function duracaoDoVideo(palavras, fps = 30) {
  const fala = palavras?.length ? palavras[palavras.length - 1].fim : 0;
  return Math.ceil((fala + FOLGA_FINAL) * fps) / fps;
}

/**
 * Agrupa as palavras em blocos de legenda (o que fica na tela de cada vez):
 * até `maxPalavras` palavras e `maxCaracteres` letras, quebrando depois de
 * pontuação. Cada bloco vale do começo da 1ª palavra até o começo do próximo.
 * @returns {Array<{ de: number, ate: number, ini: number, fim: number }>} de/ate = índices (inclusive)
 */
export function blocosDaLegenda(palavras, { maxPalavras = 4, maxCaracteres = 24, quebraEm = /[.!?:;,…]$/, equilibrar = false } = {}) {
  if (equilibrar) return comTempos(palavras, blocosEquilibrados(palavras, { maxPalavras, maxCaracteres, quebraEm }));
  const blocos = [];
  let de = 0;
  let letras = 0;
  for (let i = 0; i < palavras.length; i++) {
    const tam = palavras[i].texto.length;
    const n = i - de + 1;
    if (n > 1 && (n > maxPalavras || letras + 1 + tam > maxCaracteres)) {
      blocos.push({ de, ate: i - 1 });
      de = i;
      letras = 0;
    }
    letras += (letras ? 1 : 0) + tam;
    if (quebraEm.test(palavras[i].texto)) {
      blocos.push({ de, ate: i });
      de = i + 1;
      letras = 0;
    }
  }
  if (de < palavras.length) blocos.push({ de, ate: palavras.length - 1 });
  return comTempos(palavras, blocos);
}

function comTempos(palavras, blocos) {
  return blocos.map((b, k) => ({
    ...b,
    ini: palavras[b.de].ini,
    fim: k + 1 < blocos.length ? palavras[blocos[k + 1].de].ini : palavras[b.ate].fim + FOLGA_FINAL,
  }));
}

/**
 * Blocos equilibrados (Reels narrado): cada frase vira o MENOR número de
 * blocos que cabe nos limites, com tamanhos parecidos e, quando dá, a quebra
 * depois de vírgula. Assim uma frase de 10 palavras sai 5 + 5, nunca 9 + 1
 * (uma palavra sozinha na tela).
 */
function blocosEquilibrados(palavras, { maxPalavras, maxCaracteres, quebraEm }) {
  const frases = [];
  let de = 0;
  for (let i = 0; i < palavras.length; i++) {
    if (quebraEm.test(palavras[i].texto) || i === palavras.length - 1) { frases.push([de, i]); de = i + 1; }
  }
  const letras = (a, b) => palavras.slice(a, b + 1).reduce((s, p, k) => s + p.texto.length + (k ? 1 : 0), 0);
  const cabe = (a, b) => a === b || (b - a + 1 <= maxPalavras && letras(a, b) <= maxCaracteres);
  const blocos = [];
  for (const [a, b] of frases) {
    // melhor[i] = melhor jeito de partir palavras[a..i-1]: menos blocos, depois mais equilibrado
    const melhor = Array(b - a + 2).fill(null);
    melhor[0] = { custo: 0, cortes: [] };
    for (let i = 1; i <= b - a + 1; i++) {
      for (let j = 0; j < i; j++) {
        if (!melhor[j] || !cabe(a + j, a + i - 1)) continue;
        const fimDeFrase = i === b - a + 1;
        const virgula = !fimDeFrase && /[,;:]$/.test(palavras[a + i - 1].texto) ? 150 : 0;
        const custo = melhor[j].custo + 100000 + letras(a + j, a + i - 1) ** 2 - virgula;
        if (!melhor[i] || custo < melhor[i].custo) melhor[i] = { custo, cortes: [...melhor[j].cortes, [a + j, a + i - 1]] };
      }
    }
    for (const [x, y] of melhor[b - a + 1].cortes) blocos.push({ de: x, ate: y });
  }
  return blocos;
}

/**
 * Blocos do Reels narrado desde dez/2026: texto grande, 2 a 3 linhas por vez
 * (até 9 palavras / 44 letras), quebrando no fim da frase (vírgula fica
 * dentro do bloco) e dividindo a frase longa em partes parecidas.
 */
export const BLOCOS_NARRADO = { maxPalavras: 9, maxCaracteres: 44, quebraEm: /[.!?…]$/, equilibrar: true };

/**
 * O que está na tela no instante t: o bloco (índice, -1 antes da 1ª fala) e a
 * palavra falada (índice global, -1 se nenhuma ainda). Depois da última
 * palavra, o último bloco fica, com a última palavra acesa.
 */
export function legendaNoTempo(blocos, palavras, t) {
  let b = -1;
  for (let k = 0; k < blocos.length; k++) if (t >= blocos[k].ini) b = k;
  if (b < 0) return { bloco: -1, palavra: -1 };
  let p = -1;
  for (let i = blocos[b].de; i <= blocos[b].ate; i++) if (t >= palavras[i].ini) p = i;
  return { bloco: b, palavra: p };
}
