// lib/socialComentarios.js — resposta automática a comentários com data de
// nascimento (o post de sábado pede isso). Puro: acha a data no texto, decide
// se responde e monta a resposta. Quem lê e responde no Instagram é
// lib/socialServidor.js (responderComentarios). Testes em
// tests/socialComentarios.test.js.
//
// No Reels INTERATIVO do dia (lib/reelsInterativo.js), responde também a
// escolha: "1", "2" ou "3" no "Escolhe uma carta" (significado, prática de
// hoje e uma pergunta de reflexão daquela carta da tiragem do dia,
// lib/tarotReflexao.js) e "1"–"9" no "Ache seu número" (o que o número diz; dia de
// nascimento inteiro, tipo "28", é reduzido na resposta). Só nesses Reels: em
// qualquer outro post um "2" solto não ganha resposta.
//
// "Comenta MAPA" (dez/2026): a chamada final dos posts pede o comentário
// "MAPA". Comentário curto com a palavra mapa (maiúscula ou não, com ou sem
// acento) ganha o link do /comecar no direct e uma frase curta em público
// ("a gente te mandou o link no direct"); se o direct falhar, a resposta
// pública vira "Seu mapa é grátis: link na bio." A data de nascimento continua
// com a resposta de sempre (tem prioridade).
//
// Dia/mês sem ano (dez/2026, bug achado em produção no Reels "Acha o seu
// número": "04/01" caía em "sem data" e ficava sem resposta): quando o
// comentário tem um dia/mês plausível mas nenhum ano, o bot pede o ano
// (PEDE_O_ANO, sem direct), uma vez só por pessoa por post — por isso
// `decidirResposta` recebe `comentariosDoAutor` (os outros comentários da
// MESMA pessoa nesse mesmo post, só id/texto, vindos do que
// `comentariosDaMidia` já traz; nada novo é guardado no banco). Se ela
// responder só com o ano ("1988"), o bot junta com o dia/mês do comentário
// anterior dela no mesmo post (`anoApenasNoComentario` +
// `dataParcialNoComentario`) e responde normal, como se tivesse mandado a
// data completa de uma vez.
//
// Um pedido de comentário por post (dez/2026): os posts que já pedem um
// comentário (data, número, carta) não pedem "MAPA" também. Por isso TODA
// resposta leva o link do mapa no direct: o direct vai primeiro, com a mesma
// leitura + o link do /comecar; em público, a leitura termina em "Mandamos o
// link do seu mapa grátis no direct." (ou na bio, se o direct falhar).
//
// Privacidade: a data só existe na memória durante a conta. No banco fica SÓ o
// id do comentário (social_respostas), pra nunca responder 2 vezes. Nem a
// data, nem o usuário, nem o texto do comentário são guardados ou logados.

import { createHash } from 'node:crypto';
import { calcularNumeroVida, calcularAnoPessoal, calcularSigno } from './calculos.js';
import { NUMERO_PROFUNDO } from './manualgenerator.js';
import { contaNumeroVida } from './social.js';
import { ARCANOS_MAIORES } from './tarot.js';
import { cartasDoDia, reduzirDia } from './reelsInterativo.js';
import { REFLEXAO_ARCANOS } from './tarotReflexao.js';
import { ANO_PESSOAL_2027 } from './anoPessoal2027.js';
import { calcularPsicomatriz } from './psicomatriz.js';
import { CASAS as CASAS_PSICOMATRIZ } from './psicomatrizTextos.js';
import { comUtm, utmDoPost } from './utmSocial.js';
import { calcularAnjos, anjosDoDiaMes, ANJOS } from './anjos.js';
import { TEXTO_ANJO } from './anjosTextos.js';
import { getCompatibilidade, SIGNOS as SIGNOS_COMPAT } from './compatibilidade.js';
import { brigaDoPar, parSlug } from './compatibilidadePares.js';
import { calcularBazi, RAMOS } from './bazi.js';

export const CTA_RESPOSTA = 'Seu mapa é grátis: link na bio.';
/** Fim da resposta pública quando o link já foi no direct (no lugar do CTA_RESPOSTA). */
export const CTA_NO_DIRETO = 'Mandamos o link do seu mapa grátis no direct.';
const BASE_URL = 'https://intuitiveconcept.com.br';

const MESES = {
  janeiro: 1, jan: 1, fevereiro: 2, fev: 2, marco: 3, mar: 3, abril: 4, abr: 4, maio: 5, mai: 5, junho: 6, jun: 6,
  julho: 7, jul: 7, agosto: 8, ago: 8, setembro: 9, set: 9, outubro: 10, out: 10, novembro: 11, nov: 11, dezembro: 12, dez: 12,
};

const semAcento = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const pad = (n) => String(n).padStart(2, '0');

function dataReal(d, m, y, hoje) {
  if (!(d >= 1 && d <= 31 && m >= 1 && m <= 12)) return null;
  const t = new Date(Date.UTC(y, m - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return null; // 31/02 etc.
  if (y < 1900 || t > hoje) return null;
  return `${y}-${pad(m)}-${pad(d)}`;
}

// Fevereiro permissivo (29): sem o ano ainda não dá pra saber se é bissexto,
// então aceita 29/02 aqui e só o ano decide de verdade (dataReal, já com o
// ano) quando a pessoa completar a data.
const DIAS_NO_MES = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const diaValidoNoMes = (d, m) => d >= 1 && m >= 1 && m <= 12 && d <= DIAS_NO_MES[m - 1];

/**
 * A 1ª data de nascimento do texto, "AAAA-MM-DD", ou null.
 * Aceita dd/mm/aaaa, dd/mm/aa, dd.mm.aaaa, dd-mm-aaaa, d/m/aaaa, com ou sem
 * espaço, e "14 de julho de 1990" / "14 jul 1990".
 */
export function dataNoComentario(texto, hoje = new Date()) {
  const t = semAcento(texto);
  const anoCurto = (aa) => {
    const n = Number(aa);
    const corte = hoje.getUTCFullYear() % 100;
    return n <= corte ? 2000 + n : 1900 + n;
  };
  for (const m of t.matchAll(/(?<!\d)(\d{1,2})\s*[/.\-]\s*(\d{1,2})\s*[/.\-]\s*(\d{4}|\d{2})(?!\d)/g)) {
    const y = m[3].length === 2 ? anoCurto(m[3]) : Number(m[3]);
    const iso = dataReal(Number(m[1]), Number(m[2]), y, hoje);
    if (iso) return iso;
  }
  for (const m of t.matchAll(/(?<!\d)(\d{1,2})\s*(?:de\s+)?([a-z]{3,9})\.?\s*(?:de\s+)?(\d{4})(?!\d)/g)) {
    const mes = MESES[m[2]];
    if (!mes) continue;
    const iso = dataReal(Number(m[1]), mes, Number(m[3]), hoje);
    if (iso) return iso;
  }
  return null;
}

/**
 * Dia e mês plausíveis no comentário, SEM ano ("04/01", "4/1", "04-01", "4 de
 * janeiro") — só quando `dataNoComentario` não achou uma data completa (os
 * dois são chamados em sequência por `decidirResposta`; não duplica a
 * checagem aqui). A mesma lookahead da data completa (não seguido de outro
 * separador + dígito) evita capturar o dia/mês de uma data que JÁ tem ano com
 * outro separador ("04/01 1990", sem barra entre o mês e o ano).
 */
export function dataParcialNoComentario(texto) {
  const t = semAcento(texto);
  for (const m of t.matchAll(/(?<!\d)(\d{1,2})\s*[/.\-]\s*(\d{1,2})(?!\s*[/.\-]?\s*\d)/g)) {
    const dia = Number(m[1]);
    const mes = Number(m[2]);
    if (diaValidoNoMes(dia, mes)) return { dia, mes };
  }
  for (const m of t.matchAll(/(?<!\d)(\d{1,2})\s*(?:de\s+)?([a-z]{3,9})\.?(?!\s*(?:de\s+)?\d)/g)) {
    const mes = MESES[m[2]];
    if (!mes) continue;
    const dia = Number(m[1]);
    if (diaValidoNoMes(dia, mes)) return { dia, mes };
  }
  return null;
}

// Além do ano, só palavras que não mudam o que a pessoa quis dizer ("nasci em
// 1988", "sou de 1988"): comentário com qualquer outra palavra, ou mais de um
// número de 4 dígitos, fica de fora — na dúvida, não junta.
const PALAVRAS_DE_ANO = new Set(['nasci', 'em', 'no', 'ano', 'sou', 'de', 'e', 'eu', 'minha', 'meu', 'data', 'a']);

/**
 * O ano de um comentário que é SÓ o ano ("1988", "nasci em 1988"), ou null.
 * Pensado pra combinar com um dia/mês sem ano que a mesma pessoa já comentou
 * nesse post (ver `decidirResposta`) — não é uma data sozinha, por isso fica
 * separado de `dataNoComentario`.
 */
export function anoApenasNoComentario(texto, hoje = new Date()) {
  const t = semAcento(texto).replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  if (!t || t.length > 40) return null;
  const palavras = t.split(' ');
  const anos = palavras.filter((p) => /^\d{4}$/.test(p));
  if (anos.length !== 1) return null;
  if (!palavras.every((p) => /^\d{4}$/.test(p) || PALAVRAS_DE_ANO.has(p))) return null;
  const n = Number(anos[0]);
  return n >= 1900 && n <= hoje.getUTCFullYear() ? n : null;
}

/** Pede a data completa pra quem comentou só dia e mês (sem direct: não é uma data de verdade ainda). */
export const PEDE_O_ANO = 'Pra achar o seu número falta o ano. Manda a data completa (tipo 04/01/1990) que a gente te responde.';

// Palavrão, ofensa, ataque ou spam: não responde (nem com número).
const OFENSIVOS = [
  'porra', 'caralho', 'merda', 'bosta', 'puta', 'puto', 'fdp', 'vtnc', 'vsf', 'pqp', 'cu', 'buceta', 'foder', 'fode', 'fodase',
  'idiota', 'otario', 'otaria', 'burro', 'burra', 'imbecil', 'retardado', 'retardada', 'lixo', 'nojento', 'nojenta', 'desgraca',
  'golpe', 'golpista', 'fraude', 'charlata', 'charlatao', 'charlatona', 'enganacao', 'mentirosa', 'mentiroso', 'satanas', 'demonio', 'macumbeira',
];
const RE_OFENSIVO = new RegExp(`\\b(${OFENSIVOS.join('|')})\\b`);

export function ehOfensivo(texto) {
  const t = semAcento(texto);
  return RE_OFENSIVO.test(t) || /https?:\/\/|www\./.test(t);
}

/** Modelo (0–3) pelo id do comentário: varia sem sortear. */
export function modeloDaResposta(idComentario) {
  return createHash('sha256').update(String(idComentario)).digest()[0] % 4;
}

/** Monta a resposta pra uma data "AAAA-MM-DD". */
export function respostaParaData(dataISO, modelo) {
  const n = calcularNumeroVida(dataISO);
  const t = NUMERO_PROFUNDO[n];
  const [y, m, d] = dataISO.split('-');
  const conta = contaNumeroVida(`${d}${m}${y}`).etapas.join(' → ');
  const mestre = n >= 11 ? ' (número mestre)' : '';
  const modelos = [
    `Seu número de vida é ${n}${mestre}: ${t.essencia}. ${CTA_RESPOSTA}`,
    `Deu ${n}${mestre}. Quem é ${n} tem força em ${t.forca}. ${CTA_RESPOSTA}`,
    `${conta}: número de vida ${n}${mestre}. ${t.essencia[0].toUpperCase()}${t.essencia.slice(1)}. ${CTA_RESPOSTA}`,
    `Número ${n}${mestre}! O caminho de quem é ${n}: ${t.cura}. ${CTA_RESPOSTA}`,
  ];
  return { numero: n, texto: modelos[((modelo % 4) + 4) % 4] };
}

/**
 * Uma coisa concreta pra fazer em cada Ano Pessoal de 2027, no estilo do
 * roteiro da série (lib/reelsRemotion.js): ação de agenda, nada abstrato.
 * Dez/2026: substituiu a carta do tarô na resposta do bot (o Arcano do Ano 5,
 * O Hierofante, contradizia o "ano da mudança"). Mesmas regras do post social
 * (testado com problemasDoPostSocial).
 */
export const ACAO_ANO_2027 = {
  1: 'Escolhe o projeto que você vem adiando e marca a data de começar.',
  2: 'Chama uma pessoa pra dividir um plano que hoje está só com você.',
  3: 'Mostra o que você faz: publica, apresenta, lança uma coisa por mês.',
  4: 'Escolhe um hábito e repete no mesmo horário, todos os dias.',
  5: 'Testa uma coisa nova por mês: um lugar, um curso, um jeito de trabalhar.',
  6: 'Separa um dia da semana pra casa e pra quem você ama.',
  7: 'Escolhe um assunto e estuda a fundo, com hora marcada na agenda.',
  8: 'Anota quanto você quer ganhar em 2027 e revisa o seu preço.',
  9: 'Lista o que está pela metade e termina ou encerra cada item até dezembro.',
  11: 'Escolhe uma parceria e combina por escrito o papel de cada pessoa.',
  22: 'Escolhe o projeto grande do ano e divide em etapas com data.',
};

const minuscula = (s) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);

/**
 * Monta a resposta pra uma data "AAAA-MM-DD" no formato do Ano Pessoal 2027
 * (post de sábado, lib/social.js#comenta_ano, e Reels da série). A resposta
 * pública termina no CTA_RESPOSTA, sem link (comentário não é clicável e link
 * em público parece spam): `comLinkNoDireto` troca pelo aviso do direct, e o
 * link da página do ano (`link`) vai só no direct.
 */
export function respostaParaAnoPessoal(dataISO, modelo) {
  return respostaDoAnoPessoal(calcularAnoPessoal(dataISO, 2027), modelo);
}

/** A mesma resposta a partir do número do Ano Pessoal de 2027 (1–9, 11 ou 22). */
export function respostaDoAnoPessoal(n, modelo) {
  const desc = ANO_PESSOAL_2027[n].titulo.split(': ')[1] || ANO_PESSOAL_2027[n].titulo;
  const acao = ACAO_ANO_2027[n];
  const link = `${BASE_URL}/ano-pessoal-2027/${n}`;
  const modelos = [
    `Seu Ano Pessoal em 2027 é o ${n}: ${desc}. ${acao} ${CTA_RESPOSTA}`,
    `Deu Ano ${n}. ${maiuscula(desc)}. Pra começar: ${minuscula(acao)} ${CTA_RESPOSTA}`,
    `Ano ${n}! ${maiuscula(desc)}. ${acao} ${CTA_RESPOSTA}`,
    `Em 2027 você está no Ano ${n}: ${desc}. O passo do ano: ${minuscula(acao)} ${CTA_RESPOSTA}`,
  ];
  return {
    numero: n,
    texto: modelos[((modelo % 4) + 4) % 4],
    link,
    linkDireto: `O seu Ano ${n} completo, com amor, trabalho e dinheiro:\n${link}`,
  };
}

/**
 * O Ano Pessoal que a pessoa comentou num Reels da série "Ano Pessoal 2027"
 * ("deu 5", "ano 7", "11"), ou null. Só 1–9, 11 e 22 (os que a conta dá);
 * "nasci dia 5" não conta (é dia, não o resultado da conta).
 */
export function anoPessoalComentado(texto) {
  if (/(^|[^\p{L}])(nasci|dia)(?![\p{L}])/iu.test(semAcento(texto || ''))) return null;
  const n = numeroEscolhido(texto, 22);
  return n && ANO_PESSOAL_2027[n] ? n : null;
}

/**
 * Monta a resposta pra uma data "AAAA-MM-DD" no formato da Psicomatriz (post
 * de terça, lib/social.js#comenta_psico), com o link pra grade completa
 * (/quadrado-de-pitagoras).
 */
export function respostaParaPsicomatriz(dataISO, modelo) {
  const r = calcularPsicomatriz(dataISO);
  let casaForte = 1;
  for (let n = 2; n <= 9; n++) if ((r.grade[n] || 0) > (r.grade[casaForte] || 0)) casaForte = n;
  const titulo = CASAS_PSICOMATRIZ[casaForte].titulo;
  const link = `${BASE_URL}/quadrado-de-pitagoras`;
  const modelos = [
    `Sua Psicomatriz: 1º número ${r.primeiro}, com ${titulo} em destaque na grade. ${CTA_RESPOSTA}`,
    `1º número: ${r.primeiro}. Na sua grade, ${titulo} é o que mais se repete. ${CTA_RESPOSTA}`,
    `Sua grade: 1º número ${r.primeiro}, ${titulo} puxando mais forte. ${CTA_RESPOSTA}`,
    `1º número ${r.primeiro}! ${titulo} se destaca na sua grade. ${CTA_RESPOSTA}`,
  ];
  return { numero: r.primeiro, texto: modelos[((modelo % 4) + 4) % 4], link, linkDireto: `A sua grade completa, com as 9 casas:\n${link}` };
}

// ── 3 formatos novos do Remotion (dez/2026): anjo da guarda, compatibilidade
// (com marcação) e animal chinês 2027. Os roteiros fixos ficam em
// lib/reelsRemotion.js (ASSUNTO_FIXO/ctaFixo/roteiroFixoDoTema); aqui só a
// resposta do bot a quem comenta.

/** Resposta com 1 anjo certo (a maioria dos casos). */
function respostaUmAnjo(guardiao, modelo) {
  const a = ANJOS[guardiao - 1];
  const dom = TEXTO_ANJO[guardiao].dom;
  const link = `${BASE_URL}/anjo-da-guarda/${a.slug}`;
  const modelos = [
    `Seu anjo da guarda é ${a.nome} (${guardiao} de 72): ${dom}. ${CTA_RESPOSTA}`,
    `Deu ${a.nome}. Quem tem esse anjo tem ${minuscula(dom)}. ${CTA_RESPOSTA}`,
    `${a.nome}! ${dom}. ${CTA_RESPOSTA}`,
    `Anjo ${guardiao}: ${a.nome}. O dom desse anjo é ${minuscula(dom)}. ${CTA_RESPOSTA}`,
  ];
  return { anjo: guardiao, texto: modelos[((modelo % 4) + 4) % 4], link, linkDireto: `O seu anjo completo, com o dom, a sombra e a prática:\n${link}` };
}

/** Resposta com 2 anjos possíveis (perto da troca): nunca crava um errado. */
function respostaDoisAnjosPossiveis(g1, g2) {
  const de = ANJOS[g1 - 1];
  const para = ANJOS[g2 - 1];
  const domDe = TEXTO_ANJO[g1].dom;
  const domPara = TEXTO_ANJO[g2].dom;
  return {
    anjo: null,
    texto: `No seu dia de nascimento o Sol passa de anjo: pode ser ${de.nome} ou ${para.nome}. ${CTA_RESPOSTA}`,
    link: null,
    linkDireto: `No seu dia, o Sol passa de um anjo pro outro: até certa hora é ${de.nome} (${domDe}), depois vira ${para.nome} (${domPara}). Com a hora exata do nascimento dá pra saber qual é o seu:\n${BASE_URL}/anjo-da-guarda`,
  };
}

/**
 * Monta a resposta pra uma data "AAAA-MM-DD" no formato do anjo da guarda
 * (Reels "anjo", lib/reelsRemotion.js). Igual ao `/anjo-da-guarda`: sem hora,
 * o dia pode ter troca de anjo no meio dele (`calcularAnjos#dependeDaHora`) —
 * nesse caso a resposta mostra os dois em vez de cravar um errado.
 */
export function respostaParaAnjo(dataISO, modelo) {
  const r = calcularAnjos({ data: dataISO });
  if (r.dependeDaHora) return respostaDoisAnjosPossiveis(r.trocaNoDia.de, r.trocaNoDia.para);
  return respostaUmAnjo(r.guardiao, modelo);
}

/**
 * Resposta pra quem deu só o dia e o mês de nascimento, sem o ano (dez/2026):
 * o roteiro do anjo pede "o dia e o mês", nunca "a data completa" — pedir o
 * ano travaria a conversa à toa na maioria dos dias, já que o grau do Sol
 * quase nunca muda de ano pra ano (`anjosDoDiaMes`, lib/anjos.js, testado em
 * 366 dias × 18 anos: nunca mais que 2 anjos possíveis pro mesmo dia/mês).
 * Com 2 possíveis, mesma resposta de `respostaParaAnjo#dependeDaHora`.
 */
export function respostaParaAnjoDiaMes(dia, mes, modelo) {
  const [primeiro, segundo] = anjosDoDiaMes(dia, mes);
  if (segundo) return respostaDoisAnjosPossiveis(primeiro, segundo);
  return respostaUmAnjo(primeiro, modelo);
}

/**
 * Resposta combinada anjo da guarda + signo, pro Reels "Respondendo
 * comentário" (lib/reelsComentario.js, dez/2026): como o "Anjo", nunca pede
 * o ano (dia e mês já bastam). Signo pela tabela fixa de datas
 * (`calcularSigno`, lib/calculos.js — a mesma simplificação que a
 * Compatibilidade Completa já usa), sem a amostragem multi-ano de
 * `anjosDoDiaMes`: a fronteira entre signos não precisa disso.
 */
export function respostaParaAnjoESignoDiaMes(dia, mes, modelo) {
  const signo = calcularSigno(dia, mes);
  const [g1, g2] = anjosDoDiaMes(dia, mes);
  if (g2) {
    const de = ANJOS[g1 - 1];
    const para = ANJOS[g2 - 1];
    return {
      anjo: null,
      texto: `Nesse dia o Sol passa de anjo: pode ser ${de.nome} ou ${para.nome}, dependendo da hora exata. E é signo de ${signo}. ${CTA_RESPOSTA}`,
      linkDireto: `No seu dia, o Sol passa de um anjo pro outro: até certa hora é ${de.nome}, depois vira ${para.nome}. Com a hora exata dá pra saber qual é o seu:\n${BASE_URL}/anjo-da-guarda\n\nE o seu signo é ${signo}.`,
    };
  }
  const a = ANJOS[g1 - 1];
  const dom = TEXTO_ANJO[g1].dom;
  const link = `${BASE_URL}/anjo-da-guarda/${a.slug}`;
  const modelos = [
    `Quem nasce nesse dia tem ${a.nome} (${g1} de 72) como anjo da guarda: ${dom}. E é signo de ${signo}. ${CTA_RESPOSTA}`,
    `Deu ${a.nome} e ${signo}. Quem tem esse anjo tem ${minuscula(dom)}. ${CTA_RESPOSTA}`,
    `${a.nome} e ${signo}! ${dom}. ${CTA_RESPOSTA}`,
    `Anjo ${g1}: ${a.nome}. Signo: ${signo}. O dom desse anjo é ${minuscula(dom)}. ${CTA_RESPOSTA}`,
  ];
  return { anjo: g1, texto: modelos[((modelo % 4) + 4) % 4], link, linkDireto: `O seu anjo completo, com o dom, a sombra e a prática:\n${link}` };
}

const SIGNO_NOME_POR_CHAVE = new Map(SIGNOS_COMPAT.map((s) => [semAcento(s.nome), s.nome]));
const MAX_PALAVRAS_SIGNOS = 12;

/**
 * Os dois signos citados num comentário curto ("leão e escorpião", "leão +
 * escorpião", "touro x gêmeos", com ou sem marcação de alguém junto), ou
 * null. Comentário comprido, sem nenhum signo ou com mais de 2 = null (na
 * dúvida, não responde). Não distingue "leão e leão" de "só achei leão" —
 * caso raro, fica de fora de propósito.
 */
export function parSignosNoComentario(texto) {
  const t = semAcento(texto);
  if (!t || t.split(/\s+/).filter(Boolean).length > MAX_PALAVRAS_SIGNOS) return null;
  const achados = [];
  for (const [chave, nome] of SIGNO_NOME_POR_CHAVE) {
    const m = new RegExp(`(^|[^\\p{L}])${chave}(?![\\p{L}])`, 'u').exec(t);
    if (m) achados.push({ nome, indice: m.index });
  }
  // na ordem em que apareceram no comentário (o 1º costuma ser o da pessoa
  // que comentou: "meu signo e o dela"), não a ordem do zodíaco.
  return achados.length === 2 ? achados.sort((a, b) => a.indice - b.indice).map((x) => x.nome) : null;
}

/**
 * Monta a resposta pros dois signos de um comentário (Reels "compatibilidade",
 * lib/reelsRemotion.js): a nota (lib/compatibilidade.js) + onde brigam
 * (lib/compatibilidadePares.js), com o link da página do par.
 */
export function respostaParaCompatibilidade(signoA, signoB, modelo) {
  const c = getCompatibilidade(signoA, signoB);
  if (!c) return null;
  const briga = brigaDoPar(signoA, signoB);
  const link = `${BASE_URL}/compatibilidade/${parSlug(signoA, signoB)}`;
  // c.headline (lib/compatibilidade.js) já vem com o próprio dois-pontos
  // ("Fogo e água: intensidade que pede calibragem"); nenhum modelo aqui pode
  // emendar outro dois-pontos antes dela, senão dá "51%: fogo e água: …" —
  // por isso sempre ponto final + frase própria, nunca minúscula (ela já
  // nasce com inicial maiúscula).
  const modelos = [
    `${signoA} e ${signoB} tiram ${c.score}% pelo Sol. ${c.headline}. ${CTA_RESPOSTA}`,
    `${c.score}%! ${c.headline}. ${CTA_RESPOSTA}`,
    `A nota de ${signoA} e ${signoB} é ${c.score}%. ${c.headline}. ${CTA_RESPOSTA}`,
    `Deu ${c.score}% pelo Sol. ${c.headline}. ${CTA_RESPOSTA}`,
  ];
  return {
    score: c.score,
    texto: modelos[((modelo % 4) + 4) % 4],
    link,
    linkDireto: `${signoA} e ${signoB} tiram ${c.score}% de compatibilidade pelo Sol. ${c.headline}. ${briga}.\n\nA página completa do par:\n${link}`,
  };
}

const ARTIGO_ANIMAL = {
  Rato: 'o', Boi: 'o', Tigre: 'o', Coelho: 'o', Dragão: 'o', Serpente: 'a',
  Cavalo: 'o', Cabra: 'a', Macaco: 'o', Galo: 'o', Cachorro: 'o', Porco: 'o',
};

/**
 * Uma coisa concreta que 2027 (Cabra de Fogo) pede de cada animal, calcada na
 * relação real do ramo com a Cabra (lib/bazi.js#relacoesRamos): Cavalo
 * combina, Coelho e Porco fazem trio, Boi tem choque e punição, Rato tem
 * dano, Cachorro tem punição; o resto não tem relação especial com a Cabra
 * (ritmo próprio). Nunca previsão de evento — sempre uma ação. A Cabra (o
 * próprio animal do ano) é tratada à parte em `respostaParaAnimalChines`.
 * Mesmas regras do post social (testado com problemasDoPostSocial).
 */
export const ACAO_CABRA_2027 = {
  Rato: 'dê atenção a um vínculo que anda desgastado',
  Boi: 'revise um combinado antigo que já não funciona do jeito que era',
  Tigre: 'mantenha o próprio ritmo, sem se comparar com o passo de ninguém',
  Coelho: 'aposte numa aliança de longo prazo, em vez de seguir sozinho',
  Dragão: 'escolha um projeto e vá até o fim dele, sem abrir muitas frentes',
  Serpente: 'confie na própria leitura das pessoas, mesmo sem explicar o porquê pros outros',
  Cavalo: 'aposte em parcerias e acordos',
  Macaco: 'escolha menos projetos e aprofunde mais cada um',
  Galo: 'relaxe um pouco o padrão de exigência, sem abrir mão da qualidade',
  Cachorro: 'resolva uma pendência de confiança que ficou mal resolvida',
  Porco: 'aposte numa parceria de longo prazo, com gente que já provou ser de confiança',
};

/**
 * Monta a resposta pra uma data "AAAA-MM-DD" no formato do animal chinês
 * (Reels "animal_chines", lib/reelsRemotion.js). O animal usa a MESMA regra
 * do mapa (Lichun, lib/bazi.js#calcularBazi) — não o Ano Novo Chinês popular
 * — pra nunca discordar do /astrologia-chinesa. Quem nasce entre o Lichun e o
 * fim de fevereiro ainda pertence ao ciclo do ano anterior; a resposta avisa
 * quando é o caso, em vez de só cravar o animal do ano civil.
 */
export function respostaParaAnimalChines(dataISO, modelo) {
  const mapa = calcularBazi({ data: dataISO });
  const animal = RAMOS[mapa.ano.ramo].animal;
  const link = `${BASE_URL}/astrologia-chinesa/animal/${RAMOS[mapa.ano.ramo].slug}`;
  const viradaAntes = mapa.anoChines !== Number(dataISO.slice(0, 4));
  const artigo = ARTIGO_ANIMAL[animal];
  const abre = viradaAntes
    ? `Sua data cai antes da virada do ano chinês, então o seu animal é ${artigo} ${animal}, do ciclo de ${mapa.anoChines}. `
    : `Seu animal é ${artigo} ${animal}. `;
  const pedido = animal === 'Cabra'
    ? '2027 é o ano da própria Cabra: pede protagonismo, não espera.'
    : `2027 pede que ${ARTIGO_ANIMAL[animal]} ${animal} ${ACAO_CABRA_2027[animal]}.`;
  // modelo 2: a mesma ideia sem repetir "2027" duas vezes nem emendar um
  // 2º dois-pontos depois do 1º (o "Cabra de Fogo):" de antes virava "…):
  // 2027 pede…", com "2027" duas vezes e dois dois-pontos na mesma frase).
  // "ano da Cabra de Fogo" entra como aposto logo depois do "2027" (uma vez
  // só), mantendo a mesma forma verbal de `pedido` (pede que + subjuntivo).
  const pedidoSemRepetirAno = animal === 'Cabra'
    ? pedido
    : `2027, ano da Cabra de Fogo, pede que ${ARTIGO_ANIMAL[animal]} ${animal} ${ACAO_CABRA_2027[animal]}.`;
  const modelos = [
    `${abre}${pedido} ${CTA_RESPOSTA}`,
    `${animal}! ${pedido} ${CTA_RESPOSTA}`,
    `${abre}${pedidoSemRepetirAno} ${CTA_RESPOSTA}`,
    `${abre}${pedido} ${CTA_RESPOSTA}`,
  ];
  return {
    animal,
    texto: modelos[((modelo % 4) + 4) % 4],
    link,
    linkDireto: `${abre}${pedido}\n\nMais sobre o seu animal:\n${link}`,
  };
}

// ── Reels interativo: a carta ou o número que a pessoa escolheu ───────────

const POR_EXTENSO = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9 };
// além do número, só palavras de escolha ("carta 2", "escolhi a dois", "sou 7", "nasci dia 28")
const PALAVRAS_DE_ESCOLHA = new Set(['carta', 'ano', 'a', 'o', 'escolhi', 'escolho', 'sou', 'numero', 'n', 'meu', 'minha', 'deu', 'peguei', 'e', 'eu', 'nasci', 'dia', 'no']);

/**
 * O número que a pessoa escolheu num comentário curto, de 1 a `max`, ou null.
 * Comentário longo, com outras palavras ou com mais de um número (uma data,
 * "1 ou 2") = null: na dúvida, não responde.
 */
export function numeroEscolhido(texto, max) {
  const t = semAcento(texto).replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  if (!t || t.length > 30) return null;
  const palavras = t.split(' ');
  const digitos = palavras.filter((p) => /^\d+$/.test(p));
  const extenso = palavras.filter((p) => POR_EXTENSO[p]);
  if (digitos.length + extenso.length !== 1) return null;
  if (/\d/.test(palavras.filter((p) => !/^\d+$/.test(p)).join(''))) return null; // "2a", "1x"
  if (!palavras.every((p) => /^\d+$/.test(p) || POR_EXTENSO[p] || PALAVRAS_DE_ESCOLHA.has(p))) return null;
  const n = digitos.length ? Number(digitos[0]) : POR_EXTENSO[extenso[0]];
  return n >= 1 && n <= max ? n : null;
}

const maiuscula = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/** As 5 aberturas da resposta da carta: o mesmo recado não sai idêntico em todo comentário. */
export const ABERTURAS_CARTA = [
  (n, nome) => `A sua foi ${nome}.`,
  (n, nome) => `Você tirou ${nome}.`,
  (n, nome) => `Carta ${n}: ${nome}.`,
  (n, nome) => `Deu ${nome} pra você.`,
  (n, nome) => `A ${n} é ${nome}.`,
];

/** Abertura, pergunta e a frase pública (dez/2026) pelo id do comentário (bytes diferentes do hash): varia sem sortear de verdade. */
export function variacaoDaCarta(idComentario) {
  const h = createHash('sha256').update(`carta:${idComentario}`).digest();
  return { abertura: h[0] % ABERTURAS_CARTA.length, pergunta: h[1] % 3, publica: h[2] % 3 };
}

// Resposta PÚBLICA de "Escolhe uma carta" (dez/2026, achado em produção: a
// leitura inteira — nome da carta, significado, prática e pergunta — saía em
// público, então quem lia os comentários descobria a carta sem precisar
// comentar). Só a direct leva a leitura (respostaInterativa, sem mudança);
// em público, 1 destas 3 frases fixas, sem nada da carta. Sem emoji (regra
// geral do site: PROIBIDOS, lib/socialEditorial.js).
export const CARTA_PUBLICAS = [
  'Prontinho, sua carta está no direct. Se não aparecer, olha em Solicitações.',
  'Sua carta já está no seu direct. Se não achar, olha em Solicitações.',
  'Te mandei sua leitura no direct. Se não aparecer, olha em Solicitações.',
];
/** Resposta pública se o direct falhar: sem a leitura e sem "link na bio" (a carta só existe no direct). */
export const CARTA_SEM_DIRETO = 'Me chama no direct que eu te mando a sua carta.';

/**
 * Resposta a quem comentou a escolha no Reels interativo do dia, ou null.
 * Carta: abertura (5) + significado central + o que a carta pede hoje + 1 das
 * 3 perguntas de reflexão (lib/tarotReflexao.js) + a chamada; abertura e
 * pergunta saem do id do comentário (15 combinações por carta, a mesma
 * resposta se o mesmo comentário for processado de novo). Número: o que
 * lib/manualgenerator.js diz do número (essência, força, caminho).
 * @param {{ formato: 'carta'|'numero'|'pausa', dataISO: string, texto: string, id?: string, modelo?: number }} p
 */
export function respostaInterativa({ formato, dataISO, texto, id = '', modelo = 0 }) {
  const m = ((modelo % 4) + 4) % 4;
  if (formato === 'carta') {
    const n = numeroEscolhido(texto, 3);
    if (!n) return null;
    const c = cartasDoDia(dataISO, ARCANOS_MAIORES)[n - 1];
    const r = REFLEXAO_ARCANOS[c.id];
    const v = variacaoDaCarta(id);
    return `${ABERTURAS_CARTA[v.abertura](n, c.nome)} ${r.central} ${r.pratica} ${r.perguntas[v.pergunta]} ${CTA_RESPOSTA}`;
  }
  if (formato === 'numero') {
    const bruto = numeroEscolhido(texto, 31);
    if (!bruto) return null;
    const { numero: n, passos } = reduzirDia(bruto);
    const conta = passos.length ? `${passos.map(([de, soma]) => `${String(de).split('').join(' + ')} = ${soma}`).join(', ')}. ` : '';
    const t = NUMERO_PROFUNDO[n];
    return conta + [
      `Número ${n}: ${t.essencia}. ${CTA_RESPOSTA}`,
      `Quem é ${n} tem força em ${t.forca}. ${CTA_RESPOSTA}`,
      `Número ${n}! ${maiuscula(t.essencia)}. O caminho: ${t.cura}. ${CTA_RESPOSTA}`,
      `Deu ${n}: ${t.essencia}. A força de quem é ${n}: ${t.forca}. ${CTA_RESPOSTA}`,
    ][m];
  }
  return null;
}

// ── "Comenta MAPA" ─────────────────────────────────────────────────────────
const MAX_PALAVRAS_MAPA = 8;
/** Comentário curto pedindo o mapa ("MAPA", "mapa!", "quero o mapa"). */
export function pedeMapa(texto) {
  const t = semAcento(texto).replace(/[^\p{L}\p{N}\s]/gu, ' ').trim();
  if (!/(^|\s)mapas?(\s|$)/.test(t)) return false;
  return t.split(/\s+/).filter(Boolean).length <= MAX_PALAVRAS_MAPA;
}

/** Link do /comecar com a UTM do comentário (formato do post: 'carrossel' ou o do Reels). */
export function linkDoMapa(formatoPost = null) {
  return comUtm(`${BASE_URL}/comecar`, utmDoPost({ rede: 'instagram', tipo: 'comentario', formato: formatoPost }));
}

/** Mensagem do direct, com o link. */
export function diretoDoMapa(formatoPost = null) {
  return [
    'Aqui está o seu mapa grátis, é só abrir:',
    linkDoMapa(formatoPost),
    'Você só precisa do nome e da data de nascimento. A hora ajuda, mas é opcional.',
  ].join('\n');
}

/** Resposta pública depois do direct enviado (4 modelos, pelo id do comentário). */
export const RESPOSTAS_MAPA = [
  'A gente te mandou o link no direct. É só abrir.',
  'Link enviado no seu direct. O mapa é grátis.',
  'Mandamos o link no direct. O mapa sai pela sua data de nascimento.',
  'Tá no seu direct: o link do seu mapa grátis.',
];

/**
 * A resposta com o link do mapa no direct, a partir da resposta pública de
 * sempre (`textoSemDireto`, que termina no CTA_RESPOSTA). `texto` = a pública
 * quando o direct sai; `direto` = a mesma leitura + `extraDireto` (o link da
 * página do Ano Pessoal ou da Psicomatriz, quando houver) + o link do /comecar.
 */
export function comLinkNoDireto(textoSemDireto, formatoPost = null, extraDireto = null) {
  const fim = ` ${CTA_RESPOSTA}`;
  const temCta = textoSemDireto.endsWith(fim);
  const corpo = temCta ? textoSemDireto.slice(0, -fim.length) : textoSemDireto;
  return {
    texto: temCta ? `${corpo} ${CTA_NO_DIRETO}` : textoSemDireto,
    textoSemDireto,
    direto: [corpo, extraDireto, diretoDoMapa(formatoPost)].filter(Boolean).join('\n\n'),
  };
}

/**
 * Decide o que fazer com um comentário. { responder: false, motivo } ou
 * { responder: true, tipo, modelo, texto, textoSemDireto, direto }.
 * `proprio` = comentário da própria conta.
 * `interativo` = { formato, data } quando o comentário é no Reels interativo
 * daquele dia: aí "1/2/3" (carta) e "1–9" (número) também ganham resposta.
 * `comentaFeed` (dez/2026) = 'comenta_ano' | 'comenta_psico' | null, quando o
 * comentário é no CARROSSEL do dia de um desses dois temas (lib/social.js):
 * troca a resposta padrão (número de vida) pela do sistema daquele post
 * específico (ver lib/socialServidor.js#comentaFeedPublicado). Sem isso
 * (null, o padrão em qualquer outro post), data de nascimento completa
 * sempre responde com o número de vida (inclusive nos interativos acima).
 * 'serie_ano' (dez/2026) = Reels da série "Ano Pessoal 2027" (Remotion,
 * lib/reelsRemotion.js): a data vira o Ano Pessoal de 2027 (dia + mês + 2027,
 * nunca o número de vida) e um número comentado ("deu 5") vira o que é o
 * Ano 5 em 2027, com uma ação concreta pro ano (ACAO_ANO_2027).
 * 'serie_anjo'/'serie_animal' (dez/2026) = os Reels fixos "anjo" e
 * "animal_chines" do rodízio do Remotion depois de 20/01 (lib/reelsRemotion.js,
 * roteiroFixoDoTema): a data vira o anjo da guarda (respostaParaAnjo) ou o
 * animal chinês de 2027 pela regra do Lichun (respostaParaAnimalChines), nunca
 * o número de vida. No "anjo", o DIA E O MÊS já bastam — ao contrário dos
 * outros formatos, não pede o ano quando falta (respostaParaAnjoDiaMes,
 * checado ANTES do "pede o ano" genérico): o roteiro pede só "o dia e o mês
 * em que você nasceu" de propósito, porque o grau do Sol quase nunca muda de
 * ano pra ano nesse dia/mês (anjosDoDiaMes, lib/anjos.js). 'serie_compat' = o
 * Reels fixo "compatibilidade": não pede data, pede os dois signos
 * (`parSignosNoComentario`) — checado ANTES do fluxo de data, então só
 * responde a par de signos nesse Reels específico.
 * 'comentario_data' (dez/2026) = o Reels "Respondendo comentário"
 * (lib/reelsComentario.js, segunda condicional): mesma regra do "Anjo" — dia
 * e mês já bastam, nunca pede o ano — mas responde com o anjo da guarda E o
 * signo juntos (respostaParaAnjoESignoDiaMes), nunca o número de vida.
 * Nenhuma resposta pública leva link: o da página do ano/da grade vai no direct.
 * Toda resposta leva o link do mapa no direct (`direto`, com a UTM do
 * formato do post, `formatoPost`: 'carrossel' ou o do Reels): `texto` é a
 * resposta pública se o direct sair, `textoSemDireto` se não.
 * `comentariosDoAutor` (dez/2026) = os outros comentários da MESMA pessoa
 * nesse mesmo post (`[{ texto }]`, sem id nem data — só o texto, pra achar
 * dia/mês sem ano ou juntar com um ano que ela mande depois). Vem de
 * `lib/socialServidor.js#responderComentarios`, que já busca todos os
 * comentários recentes da mídia; nada novo é guardado no banco por causa
 * disso.
 */
export function decidirResposta({ id, texto, proprio = false, interativo = null, comentaFeed = null, formatoPost = null, comentariosDoAutor = [] }, hoje = new Date()) {
  if (proprio) return { responder: false, motivo: 'da própria conta' };
  if (!texto || ehOfensivo(texto)) return { responder: false, motivo: 'ofensivo ou spam' };
  const modelo = modeloDaResposta(id);
  const responde = (tipo, publica, extraDireto = null) => ({ responder: true, tipo, modelo, ...comLinkNoDireto(publica, formatoPost, extraDireto) });
  const respondeCom = (tipo, r) => responde(tipo, r.texto, r.linkDireto);

  // Reels "Compatibilidade" (Remotion, lib/reelsRemotion.js): pede os dois
  // signos, nunca uma data — comentaFeed isola esse Reels dos outros posts,
  // então uma data comentada noutro lugar nunca cai aqui por engano.
  if (comentaFeed === 'serie_compat') {
    const par = parSignosNoComentario(texto);
    return par ? respondeCom('compat', respostaParaCompatibilidade(par[0], par[1], modelo)) : { responder: false, motivo: 'sem par de signos' };
  }

  const responderComData = (dataISO) => {
    if (comentaFeed === 'comenta_ano' || comentaFeed === 'serie_ano') return respondeCom('ano', respostaParaAnoPessoal(dataISO, modelo));
    if (comentaFeed === 'comenta_psico') return respondeCom('psico', respostaParaPsicomatriz(dataISO, modelo));
    if (comentaFeed === 'serie_anjo') return respondeCom('anjo', respostaParaAnjo(dataISO, modelo));
    if (comentaFeed === 'serie_animal') return respondeCom('animal', respostaParaAnimalChines(dataISO, modelo));
    if (comentaFeed === 'comentario_data') {
      const [, mAno, dAno] = dataISO.split('-');
      return respondeCom('comentario_data', respostaParaAnjoESignoDiaMes(Number(dAno), Number(mAno), modelo));
    }
    return responde('data', respostaParaData(dataISO, modelo).texto);
  };
  const data = dataNoComentario(texto, hoje);
  if (data) return responderComData(data);

  // Só o ano ("1988"): junta com o dia/mês de um comentário anterior dela
  // nesse mesmo post (se tiver mais de um, pega o 1º que der uma data real).
  const ano = anoApenasNoComentario(texto, hoje);
  if (ano) {
    for (const outro of comentariosDoAutor) {
      const parcial = dataParcialNoComentario(outro.texto);
      if (!parcial) continue;
      const iso = dataReal(parcial.dia, parcial.mes, ano, hoje);
      if (iso) return responderComData(iso);
    }
  }

  // Reels "Anjo" (Remotion): o dia e o mês já bastam (ver respostaParaAnjoDiaMes)
  // — ao contrário dos outros formatos, não pede o ano, porque na maioria dos
  // dias o ano não muda o resultado; checado ANTES do "pede o ano" genérico.
  if (comentaFeed === 'serie_anjo') {
    const parcial = dataParcialNoComentario(texto);
    if (parcial) return respondeCom('anjo', respostaParaAnjoDiaMes(parcial.dia, parcial.mes, modelo));
  }

  // Reels "Respondendo comentário" (dez/2026): mesma regra do "Anjo" — dia e
  // mês já bastam, nunca pede o ano (nem o anjo nem o signo mudam de ano pra
  // ano na maioria dos dias).
  if (comentaFeed === 'comentario_data') {
    const parcial = dataParcialNoComentario(texto);
    if (parcial) return respondeCom('comentario_data', respostaParaAnjoESignoDiaMes(parcial.dia, parcial.mes, modelo));
  }

  // Dia/mês sem ano: pede o ano, sem direct (ainda não é uma data de
  // verdade), uma vez só por pessoa por post — se ela já comentou outro
  // dia/mês sem ano antes nesse post, não pede de novo.
  if (dataParcialNoComentario(texto)) {
    const jaPediu = comentariosDoAutor.some((outro) => dataParcialNoComentario(outro.texto));
    if (jaPediu) return { responder: false, motivo: 'já pedimos o ano' };
    return { responder: true, tipo: 'pede_ano', modelo, texto: PEDE_O_ANO, textoSemDireto: PEDE_O_ANO };
  }

  // "Comenta MAPA": o link vai no direct (lib/socialServidor.js manda o direct
  // primeiro); `texto` é a frase pública se o direct sair, `textoSemDireto` se não.
  if (pedeMapa(texto)) {
    return { responder: true, tipo: 'mapa', modelo, texto: RESPOSTAS_MAPA[modelo], textoSemDireto: CTA_RESPOSTA, direto: diretoDoMapa(formatoPost) };
  }
  if (comentaFeed === 'serie_ano') {
    const n = anoPessoalComentado(texto);
    if (n) return respondeCom('ano', respostaDoAnoPessoal(n, modelo));
  }
  if (interativo) {
    const r = respostaInterativa({ formato: interativo.formato, dataISO: interativo.data, texto, id, modelo });
    if (!r) return { responder: false, motivo: 'sem escolha' };
    // "Escolhe uma carta" (dez/2026): a leitura (nome, significado, prática,
    // pergunta) vai só no direct — em público, uma das 3 frases fixas, pra
    // não entregar a carta pra quem só lê os comentários. Os outros formatos
    // (número, data, ano, psicomatriz) continuam pela via genérica (responde).
    if (interativo.formato === 'carta') {
      const fimCta = ` ${CTA_RESPOSTA}`;
      const leitura = r.endsWith(fimCta) ? r.slice(0, -fimCta.length) : r;
      return {
        responder: true,
        tipo: 'carta',
        modelo,
        texto: CARTA_PUBLICAS[variacaoDaCarta(id).publica],
        textoSemDireto: CARTA_SEM_DIRETO,
        direto: [leitura, diretoDoMapa(formatoPost)].filter(Boolean).join('\n\n'),
      };
    }
    return responde(interativo.formato, r);
  }
  return { responder: false, motivo: 'sem data' };
}
