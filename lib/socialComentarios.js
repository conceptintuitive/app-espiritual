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
import { calcularNumeroVida, calcularAnoPessoal } from './calculos.js';
import { NUMERO_PROFUNDO } from './manualgenerator.js';
import { contaNumeroVida } from './social.js';
import { ARCANOS_MAIORES } from './tarot.js';
import { cartasDoDia, reduzirDia } from './reelsInterativo.js';
import { REFLEXAO_ARCANOS } from './tarotReflexao.js';
import { ANO_PESSOAL_2027 } from './anoPessoal2027.js';
import { calcularPsicomatriz } from './psicomatriz.js';
import { CASAS as CASAS_PSICOMATRIZ } from './psicomatrizTextos.js';
import { comUtm, utmDoPost } from './utmSocial.js';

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
  const responderComData = (dataISO) => {
    if (comentaFeed === 'comenta_ano' || comentaFeed === 'serie_ano') return respondeCom('ano', respostaParaAnoPessoal(dataISO, modelo));
    if (comentaFeed === 'comenta_psico') return respondeCom('psico', respostaParaPsicomatriz(dataISO, modelo));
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
