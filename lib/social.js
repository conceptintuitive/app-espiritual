// lib/social.js — conteúdo diário automático do Instagram e do TikTok.
// SÓ SERVIDOR (importa o manualgenerator). Puro: sem banco, sem rede, sem
// relógio escondido (toda função recebe a data "YYYY-MM-DD" de Brasília).
// Testes em tests/social.test.js.
//
// Nada aqui é pessoal: tudo é igual pra todo mundo no dia, calculado pelas
// mesmas contas do site.
//
// Desde dez/2026 os TEXTOS são escritos pela IA (lib/socialIA.js, guia em
// lib/socialEditorial.js) a partir dos DADOS daqui (dadosDoDia), e ficam
// prontos na tabela social_conteudos (o cron de domingo gera a semana). Se a
// IA falhar, reservaDoDia monta o mesmo formato com os textos das tabelas.
//
// Temas do feed (carrossel de 6 telas: gancho → mecanismo → exemplo → virada →
// prática → chamada), em temaDoDia:
//   seg PADRÕES      número de vida, em série (1…9, 11, 22, 33)
//   ter SOMBRA       o ponto cego de um signo, em série (SIGNOS)
//   qua INTERAÇÃO    carrossel interativo, alternando por semana (dez/2026, no
//                    lugar do MENTE E CIÊNCIA): "Escolhe uma carta" (as 3 do dia,
//                    cartasDoDia) e "Acha o seu número" (dia de nascimento → 1–9).
//                    Sem IA (tabelas do site); o bot responde "1/2/3" e "1–9".
//   qui RELAÇÕES     compatibilidade entre signos, em série de pares (PARES_SIGNOS)
//   sex INTERAÇÃO    "comenta sua data" (Psicomatriz, com a resposta automática)
//   sáb INTERAÇÃO    "comenta sua data" (Ano Pessoal 2027, com a resposta automática)
//   dom CICLOS       a semana que vem: Lua, Kin, Ano/Mês/Dia Universal, 1 conselho por dia
// Story "Energia de hoje" todo dia; Reels com o gancho + a virada do carrossel.
//
// Chamada final (dez/2026): uma frase do tema (chamadaDoTema) + "Comenta MAPA
// que a gente te manda o link" (o bot de comentários manda o /comecar no
// direct, lib/socialComentarios.js). Um pedido de comentário por post: nos
// temas que já pedem data, número ou carta (TEMAS_COM_PEDIDO), "O link vai no
// seu direct junto com a resposta." no lugar do "Comenta MAPA". Sem o bot
// (SOCIAL_RESPOSTAS), "Link na bio." Hashtags: 3 a 5 do tema e do item do
// dia, em rodízio (hashtagsDoPost).
//
// Séries: o banco guarda, por série, o próximo índice ABSOLUTO (social_series.
// proximo). Item = índice % tamanho; como o índice só cresce, nada repete
// antes de a série dar a volta.

import { createHmac, timingSafeEqual } from 'node:crypto';
import { SIGNO_PROFUNDO, NUMERO_PROFUNDO } from './manualgenerator.js';
import { calcularPlanetas, calcularAnoPessoal } from './calculos.js';
import { ANO_PESSOAL_2027 } from './anoPessoal2027.js';
import { calcularPsicomatriz } from './psicomatriz.js';
import { CASAS as CASAS_PSICOMATRIZ } from './psicomatrizTextos.js';
import { kinDaData, nomeDoKin, seloDoKin, tomDoKin } from './kin.js';
import { TEXTO_SELO, TEXTO_TOM } from './kinTextos.js';
import { anjoPorLongitude, dadosDoAnjo } from './anjos.js';
import { TEXTO_ANJO } from './anjosTextos.js';
import { longitudeSolar } from './bazi.js';
import { LUA_NO_SIGNO, DIA_PESSOAL } from './seuDiaTextos.js';
import { SIGNOS as SIGNOS_COMPAT, getCompatibilidade } from './compatibilidade.js';
import { luaNoCeu } from './blogCapa.js';
import { julianDay } from './sky.js';
import { ARCANOS_MAIORES } from './tarot.js';
import { REFLEXAO_ARCANOS } from './tarotReflexao.js';
import { cartasDoDia, reduzirDia, exemploDoDia, numerosDoSite } from './reelsInterativo.js';
import {
  MECANISMOS, PENSADORES, PARES_SIGNOS, GANCHO_SOMBRA,
  problemasDoTexto, problemasDeClarezaSocial, problemasDeGeneroSocial, problemasDeTravessaoSocial, problemasDeCertezaSocial, problemasDeFatoSocial,
  problemasDeDeterminismoSocial, acharContrasteSocial, contrasteSocialBrutos,
} from './socialEditorial.js';

export const SITE = 'intuitiveconcept.com.br';
export { INSTAGRAM_URL, INSTAGRAM_HANDLE } from './instagramPublico.js';
// Chamada do feed (dez/2026): a frase do tema (chamadaDoTema) + CHAMADA_MAPA.
// Sem o bot de comentários ligado, CTA_SEM_BOT no lugar (ninguém responderia
// o "MAPA"). CTA_FEED = a chamada de quando o post não tem frase do tema.
export const CHAMADA_MAPA = 'Comenta MAPA que a gente te manda o link.';
export const CTA_SEM_BOT = 'Link na bio.';
export const CHAMADA_PADRAO = 'Quer o seu mapa grátis?';
export const CTA_FEED = `${CHAMADA_PADRAO} ${CHAMADA_MAPA}`;
// Um pedido de comentário por post (dez/2026): nos temas em que o próprio
// formato pede um comentário (data, número, carta), a legenda não pede "MAPA"
// também. O bot responde a esse comentário e manda o link do mapa no direct
// (lib/socialComentarios.js#comLinkNoDireto); a chamada só avisa isso.
export const TEMAS_COM_PEDIDO = ['comenta_ano', 'comenta_psico', 'carta', 'acha_numero'];
export const CHAMADA_DIRETO = 'O link vai no seu direct junto com a resposta.';
export const CTA_STORY = 'Seu dia completo, lido pelo seu mapa: link na bio';

export const SIGNOS = ['Áries', 'Touro', 'Gêmeos', 'Câncer', 'Leão', 'Virgem', 'Libra', 'Escorpião', 'Sagitário', 'Capricórnio', 'Aquário', 'Peixes'];
export const GLIFO_SIGNO = ['♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓'];
const SLUG_SIGNO = ['aries', 'touro', 'gemeos', 'cancer', 'leao', 'virgem', 'libra', 'escorpiao', 'sagitario', 'capricornio', 'aquario', 'peixes'];
export const NUMEROS_VIDA = [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 22, 33];

/** As séries e os itens de cada uma, na ordem em que saem. */
export const SERIES = {
  numero: NUMEROS_VIDA,
  ponto_cego: SIGNOS,
  mente: MECANISMOS.map((m) => m.id),
  compat: PARES_SIGNOS.map(([a, b]) => `${a}|${b}`),
  pensador: PENSADORES.map((p) => p.id),
};

/** Tema → rótulo da série e as 1–2 hashtags fixas do tema (o rodízio está em HASHTAGS_RODIZIO). */
export const TEMAS = {
  numero: { rotulo: 'Padrões', hashtags: ['#numerodevida', '#caminhodevida'] },
  ponto_cego: { rotulo: 'Sombra', hashtags: ['#zodiaco', '#sombra'] },
  mente: { rotulo: 'Mente e ciência', hashtags: ['#psicologia', '#neurociencia'] },
  compat: { rotulo: 'Relações', hashtags: ['#compatibilidade', '#relacionamento'] },
  // a 1ª hashtag de sexta é a do autor (#carljung…), vinda do slug; a de tema vale pros 8
  pensador: { rotulo: 'Pensadores', hashtags: ['#desenvolvimentopessoal', '#filosofia'] },
  comenta_ano: { rotulo: 'Interação', hashtags: ['#anopessoal2027', '#numerologia'] },
  comenta_psico: { rotulo: 'Interação', hashtags: ['#psicomatriz', '#numerologia'] },
  semana: { rotulo: 'Ciclos', hashtags: ['#luadodia', '#kinmaia'] },
  // quarta, alternando por semana (temaDaQuarta); sem IA, sem série
  carta: { rotulo: 'Escolhe uma carta', hashtags: ['#tarot', '#escolhaumacarta'] },
  acha_numero: { rotulo: 'Acha o seu número', hashtags: ['#numerologia', '#numerodevida'] },
};

/** Temas que saem sempre das tabelas do site (sem IA): os carrosséis interativos da quarta. */
export const TEMAS_FIXOS = ['carta', 'acha_numero'];

// Hashtags (dez/2026, revisão dos posts): 3 a 5 por post, todas do tema do
// dia, nunca o mesmo bloco fixo. Por post: as do item (o signo, os dois
// signos do par, o autor) + as fixas do tema (TEMAS) + o rodízio do tema,
// andando um passo por dia. Antes ia um bloco de 6 genéricas em todo post, e
// o Reels narrado (outro assunto) herdava as do carrossel do dia: a Sombra de
// Gêmeos saiu com #compatibilidade.
export const HASHTAGS_RODIZIO = {
  numero: ['#numerologia', '#autoconhecimento', '#mapanumerologico', '#numeros'],
  ponto_cego: ['#signos', '#sombra', '#astrologia', '#mapaastral', '#autoconhecimento'],
  mente: ['#comportamento', '#autoconhecimento', '#mente', '#psicologiapositiva'],
  compat: ['#signos', '#relacionamento', '#astrologia', '#amor'],
  pensador: ['#autoconhecimento', '#reflexao', '#filosofiadevida'],
  comenta_ano: ['#anopessoal', '#numerologia2027', '#autoconhecimento'],
  comenta_psico: ['#quadradodepitagoras', '#pitagoras', '#autoconhecimento'],
  semana: ['#fasesdalua', '#astrologia', '#energiadasemana', '#lua'],
  carta: ['#tarotdodia', '#arcanosmaiores', '#cartadodia', '#autoconhecimento'],
  acha_numero: ['#caminhodevida', '#numerododia', '#autoconhecimento', '#numeros'],
};
const HASHTAGS_RESERVA = ['#autoconhecimento', '#numerologia', '#astrologia'];
const MAX_HASHTAGS = 5;
const MIN_HASHTAGS = 3;
const diaAbsoluto = (dataISO) => Math.floor(Date.parse(`${dataISO}T12:00:00Z`) / 86400000);
const hashtagValida = (h) => /^#[\p{L}\p{N}_]+$/u.test(h);

/** Rótulos das telas de conteúdo do carrossel (a 1ª é o gancho/capa). */
export const ROTULOS_TELAS = ['', 'O mecanismo', 'Na vida real', 'A virada', 'Pra hoje'];

/** "Florence Scovel Shinn" → "florencescovelshinn" (hashtag sem acento nem espaço). */
export const slugHashtag = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');


const DIAS_CURTOS = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
const maiuscula = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const semPonto = (s) => String(s || '').trim().replace(/[.\s]+$/, '');
// lib/compatibilidade.js usa travessão nos textos do /compatibilidade (fora
// do escopo desta correção); nos posts sociais, travessão vira dois-pontos.
const semTravessao = (s) => String(s || '').replace(/\s*[—–]\s*/g, ': ');
/** 1ª frase; se ainda passar de `max`, corta na última palavra inteira. */
function curta(texto, max) {
  const t = String(texto || '').trim();
  if (t.length <= max) return t;
  const m = /^(.+?[.!?])(\s|$)/.exec(t);
  if (m && m[1].length <= max) return m[1];
  return `${t.slice(0, max - 1).replace(/\s+\S*$/, '')}…`;
}

// ── Datas ──────────────────────────────────────────────────────────────────

/** 0 = domingo … 6 = sábado (aritmética de calendário, sem fuso). */
export function diaDaSemana(dataISO) {
  const [y, m, d] = dataISO.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function somarDias(dataISO, n) {
  const [y, m, d] = dataISO.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

export function dataCurta(dataISO) {
  const [, m, d] = dataISO.split('-');
  return `${d}/${m}`;
}

export const rotuloDia = (dataISO) => `${DIAS_CURTOS[diaDaSemana(dataISO)]} ${dataCurta(dataISO)}`;

/** Data de hoje em Brasília. */
export function hojeBrasilia(agora = new Date()) {
  return agora.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
}

/** A segunda-feira seguinte (a semana que o cron de domingo gera). */
export function proximaSegunda(dataISO) {
  const dow = diaDaSemana(dataISO);
  return somarDias(dataISO, ((8 - dow) % 7) || 7);
}

/** Meio-dia de Brasília (15h UTC) da data: o instante de referência do dia. */
const meioDia = (dataISO) => Date.parse(`${dataISO}T15:00:00Z`);

// ── Rotação por dia da semana ──────────────────────────────────────────────

// dez/2026: dois dias de "comenta sua data", pra divulgar o Ano Pessoal 2027
// e a Psicomatriz (ambos lançados neste mês) — terça (antes "ponto_cego") e
// sábado (antes "comenta", número de vida; o número de vida continua na
// segunda, série "numero"). Ver lib/socialComentarios.js#comentaFeedPublicado:
// o bot sabe em qual dos dois posts cada comentário caiu e responde o sistema certo.
// Quarta (null aqui) = carrossel interativo, alternando por semana (temaDaQuarta).
const TEMA_POR_DIA = ['semana', 'numero', 'ponto_cego', null, 'compat', 'comenta_psico', 'comenta_ano'];

/** Quarta: "Escolhe uma carta" numa semana, "Acha o seu número" na outra. */
export const temaDaQuarta = (dataISO) => TEMAS_FIXOS[Math.floor(diaAbsoluto(dataISO) / 7) % 2];

/** Tema do post do feed no dia (todo dia tem post desde dez/2026). */
export const temaDoDia = (dataISO) => TEMA_POR_DIA[diaDaSemana(dataISO)] || temaDaQuarta(dataISO);

// Tema do Reels NARRADO (nov/2026): nunca o mesmo do carrossel do dia, pra
// quem vê os dois posts não receber o mesmo assunto duas vezes e cada dia
// testar dois ganchos. Os interativos (carta, pausa, número) já tinham
// conteúdo próprio. Desde dez/2026 só número e signo: o narrado mostra o
// elemento visual do tema na tela (o número grande ou o glifo do signo), e
// o "Mente e ciência" não tem um. dom ciclos → número · seg número → sombra ·
// ter sombra → número · qua interativo → sombra · qui relações → número ·
// sex psicomatriz → sombra · sáb ano pessoal → sombra.
const TEMA_NARRADO_POR_DIA = ['numero', 'ponto_cego', 'numero', 'ponto_cego', 'numero', 'ponto_cego', 'ponto_cego'];

/** Tema do Reels narrado no dia (sempre diferente de temaDoDia). */
export const temaDoNarrado = (dataISO) => TEMA_NARRADO_POR_DIA[diaDaSemana(dataISO)];

/**
 * Índice do item do narrado na série: longe de onde o carrossel está (metade
 * da série à frente do próximo índice do banco) e com o dia da semana somado,
 * pra dois dias com o mesmo tema na semana não repetirem o item.
 */
export function indiceDoNarrado(dataISO, tema, proximoDaSerie = 0) {
  const total = SERIES[tema]?.length || 1;
  return (proximoDaSerie ?? 0) + Math.floor(total / 2) + diaDaSemana(dataISO);
}

/** Série que o tema consome (sábado e domingo não têm). */
export const serieDoTema = (tema) => (tema && SERIES[tema] ? tema : null);

/** Item da série no índice absoluto, e em que volta ela está. */
export function itemDaSerie(serie, indice) {
  const lista = SERIES[serie];
  if (!lista) return null;
  const i = ((indice % lista.length) + lista.length) % lista.length;
  return { item: lista[i], posicao: i + 1, total: lista.length, volta: Math.floor(indice / lista.length) + 1 };
}

/**
 * Plano de n dias a partir de `inicio`, andando as séries a partir do estado
 * do banco ({ numero: 3, mente: 10, … } = próximo índice de cada série).
 * Não muda `estado`.
 */
export function planoDosDias(inicio, n, estado = {}) {
  const prox = { ...estado };
  const dias = [];
  for (let k = 0; k < n; k++) {
    const data = somarDias(inicio, k);
    const tema = temaDoDia(data);
    const serie = serieDoTema(tema);
    let indice = null;
    if (serie) {
      indice = prox[serie] ?? 0;
      prox[serie] = indice + 1;
    }
    dias.push({ data, tema, serie, indice });
  }
  return dias;
}

// ── Numerologia universal ──────────────────────────────────────────────────

/** Soma dos dígitos até um algarismo (11, 22, 33 param), com as etapas. Mesma regra de calcularNumeroVida. */
export function contaNumeroVida(dataBR) {
  const digitos = dataBR.replace(/\D/g, '').split('').map(Number);
  let soma = digitos.reduce((a, b) => a + b, 0);
  const etapas = [`${digitos.join('+')} = ${soma}`];
  while (soma > 9 && ![11, 22, 33].includes(soma)) {
    const ds = String(soma).split('').map(Number);
    soma = ds.reduce((a, b) => a + b, 0);
    etapas.push(`${ds.join('+')} = ${soma}`);
  }
  return { numero: soma, etapas };
}

const reduzir = (digitos) => contaNumeroVida(digitos).numero;

/** Ano, Mês e Dia Universal (soma dos dígitos da data, mestres preservados). */
export function universais(dataISO) {
  const [y, m, d] = dataISO.split('-');
  return { ano: reduzir(y), mes: reduzir(`${y}${m}`), dia: reduzir(`${y}${m}${d}`) };
}

// ── Lua do dia ─────────────────────────────────────────────────────────────

/**
 * Fase em 4 nomes, na convenção dos calendários brasileiros: vale a última
 * fase principal que já aconteceu. Idade = graus da Lua à frente do Sol.
 */
export function nomeDaFase(idade) {
  if (idade < 90) return 'Lua Nova';
  if (idade < 180) return 'Lua Crescente';
  if (idade < 270) return 'Lua Cheia';
  return 'Lua Minguante';
}

// Termos principais da longitude da Lua (Meeus, tabela 47.A): [D, M, M', F, 1e-6 grau].
const TERMOS_LUA = [
  [0, 0, 1, 0, 6288774], [2, 0, -1, 0, 1274027], [2, 0, 0, 0, 658314], [0, 0, 2, 0, 213618],
  [0, 1, 0, 0, -185116], [0, 0, 0, 2, -114332], [2, 0, -2, 0, 58793], [2, -1, -1, 0, 57066],
  [2, 0, 1, 0, 53322], [2, -1, 0, 0, 45758], [0, 1, -1, 0, -40923], [1, 0, 0, 0, -34720],
  [0, 1, 1, 0, -30383], [2, 0, 0, -2, 15327], [0, 0, 1, 2, -12528], [0, 0, 1, -2, 10980],
  [4, 0, -1, 0, 10675], [0, 0, 3, 0, 10034], [4, 0, -2, 0, 8548], [2, 1, -1, 0, -7888],
  [2, 1, 0, 0, -6766], [1, 0, -1, 0, -5163], [1, 1, 0, 0, 4987], [2, -1, 1, 0, 4036],
  [2, 0, 2, 0, 3994], [4, 0, 0, 0, 3861], [2, 0, -3, 0, 3665], [0, 1, -2, 0, -2689],
  [2, 0, -1, 2, -2602], [2, -1, -2, 0, 2390], [1, 0, 1, 0, -2348], [2, -2, 0, 0, 2236],
  [0, 1, 2, 0, -2120], [0, 2, 0, 0, -2069],
];

/**
 * Graus da Lua à frente do Sol (0 = Nova, 180 = Cheia) num instante (ms UTC),
 * com precisão de ~0,01° (≈ 1 min no horário da fase). A conta da capa
 * (luaNoCeu, ~0,2°) errava o dia das fases que caem perto da meia-noite.
 */
export function idadeDaLua(ms) {
  const T = (ms / 86400000 + 2440587.5 + 69 / 86400 - 2451545.0) / 36525; // TT ≈ UTC + 69s
  const r = Math.PI / 180;
  const Lm = 218.3164477 + 481267.88123421 * T;
  const D = 297.8501921 + 445267.1114034 * T;
  const M = 357.5291092 + 35999.0502909 * T;
  const Mm = 134.9633964 + 477198.8675055 * T;
  const F = 93.2720950 + 483202.0175233 * T;
  const E = 1 - 0.002516 * T;
  let soma = 0;
  for (const [d, m, mm, f, c] of TERMOS_LUA) soma += c * (m ? E ** Math.abs(m) : 1) * Math.sin((d * D + m * M + mm * Mm + f * F) * r);
  const lua = Lm + soma / 1e6;
  const C = (1.914602 - 0.004817 * T) * Math.sin(M * r) + (0.019993 - 0.000101 * T) * Math.sin(2 * M * r) + 0.000289 * Math.sin(3 * M * r);
  const sol = 280.46646 + 36000.76983 * T + C - 0.00569; // aberração; a nutação cancela
  return (((lua - sol) % 360) + 360) % 360;
}

/** Graus da Lua à frente do Sol às 23h59 de Brasília do dia. */
function idadeNoFimDoDia(dataISO) {
  return idadeDaLua(Date.parse(`${dataISO}T02:59:00Z`) + 86400000);
}

/**
 * Signo da Lua (mesma conta do Seu Dia: meio-dia, UTC−3) e fase.
 *
 * `fase` segue a convenção de 4 fases (a Cheia vale até a Minguante), mas o
 * signo é o do dia: "Lua Cheia em Câncer" dois dias depois da Cheia em Gêmeos
 * é errado. Por isso `rotulo` só junta fase e signo no dia em que a fase
 * acontece ("Lua Cheia em Gêmeos"); nos outros dias é "Lua em Câncer".
 * `desde` = dia e signo em que a fase atual começou.
 */
export function luaDoDia(dataISO) {
  const signo = calcularPlanetas(dataISO, '12:00', -3)?.signoLua || null;
  const { iluminada } = luaNoCeu(julianDay(meioDia(dataISO)));
  // Fase pelo fim do dia (23h59 de Brasília): o dia da cheia já é "Lua Cheia".
  const idade = idadeNoFimDoDia(dataISO);
  const fase = nomeDaFase(idade);
  // Dia em que a fase atual começou (cada fase dura ~7 dias).
  let inicio = dataISO;
  for (let i = 0; i < 9 && nomeDaFase(idadeNoFimDoDia(somarDias(inicio, -1))) === fase; i++) inicio = somarDias(inicio, -1);
  const diaDaFase = inicio === dataISO;
  // Signo no momento exato da fase (a Cheia de 23/12/2026 é às 22h, já em Câncer; ao meio-dia a Lua ainda está em Gêmeos).
  const signoDaFase = calcularPlanetas(inicio, horaDaFase(inicio, fase), -3)?.signoLua || null;
  const rotulo = signo ? (diaDaFase ? `${fase} em ${signoDaFase}` : `Lua em ${signo}`) : fase;
  return { signo, fase, rotulo, diaDaFase, desde: { data: inicio, signo: signoDaFase }, iluminada, crescente: idade < 180, idade };
}

/** "HH:MM" (Brasília) em que a fase começa no dia, por bisseção (erro < 1 min). */
function horaDaFase(dataISO, fase) {
  const t0 = Date.parse(`${dataISO}T03:00:00Z`); // 00h de Brasília
  const naFase = (t) => nomeDaFase(idadeDaLua(t)) === fase;
  let a = t0, b = t0 + 86400000 - 60000;
  if (naFase(a)) return '00:00';
  while (b - a > 60000) { const m = (a + b) / 2; if (naFase(m)) b = m; else a = m; }
  const local = new Date(b - 3 * 3600000);
  return `${String(local.getUTCHours()).padStart(2, '0')}:${String(local.getUTCMinutes()).padStart(2, '0')}`;
}

/** "Lua Cheia desde 24/11, em Gêmeos" — contexto pra IA não juntar fase e signo errado. */
function contextoDaLua(lua) {
  if (lua.diaDaFase) return `${lua.fase} hoje${lua.signo ? `, em ${lua.signo}` : ''}`;
  const [, m, d] = lua.desde.data.split('-');
  return `${lua.fase} desde ${d}/${m}${lua.desde.signo ? `, em ${lua.desde.signo}` : ''}; hoje a Lua está em ${lua.signo}, ${Math.round(lua.iluminada * 100)}% iluminada e ${lua.crescente ? 'crescendo' : 'minguando'}. Nunca escreva "${lua.fase} em ${lua.signo}"`;
}

// ── Story "Energia de hoje" ────────────────────────────────────────────────

/** "Dia de nutrir: cuide do corpo…" → { titulo: 'Dia de nutrir', frase: 'Cuide do corpo…' } */
function partirHoje(texto) {
  const i = texto.indexOf(':');
  if (i < 0) return { titulo: 'Energia de hoje', frase: texto };
  return { titulo: texto.slice(0, i).trim(), frase: maiuscula(texto.slice(i + 1).trim()) };
}

/**
 * O dia (dados) + o texto de reserva do story. `story` (da IA) troca título e
 * frase; as linhas de dados são sempre as calculadas.
 */
export function energiaDoDia(dataISO, story = null) {
  const lua = luaDoDia(dataISO);
  const kin = kinDaData(dataISO);
  const selo = seloDoKin(kin);
  const tom = tomDoKin(kin);
  const anjo = dadosDoAnjo(anjoPorLongitude(longitudeSolar(meioDia(dataISO))));
  const reserva = partirHoje(TEXTO_SELO[selo.codigo].hoje);

  return {
    data: dataISO,
    kicker: `Energia de hoje · ${rotuloDia(dataISO)}`,
    titulo: story?.titulo || reserva.titulo,
    frase: story?.frase || reserva.frase,
    lua,
    linhas: [
      { rotulo: 'Lua', valor: lua.rotulo, nota: lua.signo ? maiuscula(LUA_NO_SIGNO[lua.signo].clima) : '' },
      { rotulo: 'Kin do dia', valor: nomeDoKin(kin), nota: maiuscula(TEXTO_TOM[tom.numero].hoje) },
      { rotulo: 'Anjo destes dias', valor: anjo.nome, nota: maiuscula(TEXTO_ANJO[anjo.n].dom) },
    ],
    cta: CTA_STORY,
    // dados pra IA escrever o story
    fatos: {
      lua: lua.rotulo,
      fase_da_lua: contextoDaLua(lua),
      clima_da_lua: lua.signo ? LUA_NO_SIGNO[lua.signo].clima : null,
      kin: nomeDoKin(kin),
      kin_hoje: TEXTO_SELO[selo.codigo].hoje,
      palavras_do_selo: TEXTO_SELO[selo.codigo].palavras,
      tom_hoje: TEXTO_TOM[tom.numero].hoje,
      anjo_destes_dias: anjo.nome,
      dom_do_anjo: TEXTO_ANJO[anjo.n].dom,
      dia_universal: universais(dataISO).dia,
    },
    kin, anjo: anjo.nome,
  };
}

// ── Dados do dia (o que a IA recebe; nada aqui é inventado) ────────────────

function exemploDeData(dataISO) {
  const [, mm, dd] = dataISO.split('-');
  const ano = 1985 + (Math.floor(Date.parse(`${dataISO}T00:00:00Z`) / (7 * 86400000)) % 20);
  return `${dd}/${mm}/${ano}`;
}

function diasDaSemanaSeguinte(dataISO) {
  const hoje = luaDoDia(dataISO);
  let faseAnterior = hoje.fase;
  let signoAnterior = hoje.signo;
  return Array.from({ length: 7 }, (_, k) => {
    const d = somarDias(dataISO, k + 1);
    const lua = luaDoDia(d);
    const kin = kinDaData(d);
    const u = universais(d).dia;
    const muda = lua.fase !== faseAnterior;
    // A Lua troca de signo a cada ~2,5 dias; sem esse campo a IA não podia
    // escrever "Lua entra em Libra" (a revisão reprovava como dado inventado).
    const entraNoSigno = Boolean(lua.signo && lua.signo !== signoAnterior);
    faseAnterior = lua.fase;
    signoAnterior = lua.signo;
    return {
      data: d, rotulo: rotuloDia(d),
      lua: lua.signo ? `Lua em ${lua.signo}` : lua.fase,
      lua_entra_no_signo: entraNoSigno,
      fase: lua.fase, muda_fase: muda,
      kin: nomeDoKin(kin), kin_hoje: TEXTO_SELO[seloDoKin(kin).codigo].hoje,
      dia_universal: u, dia_universal_palavra: DIA_PESSOAL[u]?.palavra || null,
    };
  });
}

/**
 * Tudo que o post do dia pode afirmar. `indice` = índice absoluto da série do
 * tema (ignorado em sábado e domingo).
 */
export function dadosDoDia(dataISO, indice = 0, temaForcado = null) {
  const tema = temaForcado || temaDoDia(dataISO);
  const serie = serieDoTema(tema);
  const s = serie ? itemDaSerie(serie, indice ?? 0) : null;
  const base = {
    data: dataISO, tema, rotuloTema: TEMAS[tema].rotulo, serie,
    indice: serie ? (indice ?? 0) : null, posicao: s?.posicao ?? null, total: s?.total ?? null,
  };
  let p;

  if (tema === 'numero') {
    const n = s.item;
    const t = NUMERO_PROFUNDO[n];
    p = {
      item: String(n), grande: String(n), kicker: `Padrões · número ${n}`,
      fatos: { numero_de_vida: n, numero_mestre: n >= 11, essencia: t.essencia, forca: t.forca, sombra: t.sombra, caminho: t.cura },
    };
  } else if (tema === 'ponto_cego') {
    const signo = s.item;
    const i = SIGNOS.indexOf(signo);
    const t = SIGNO_PROFUNDO[signo];
    const c = SIGNOS_COMPAT[i];
    p = {
      item: signo, grande: GLIFO_SIGNO[i], kicker: `Sombra · ${signo}`, slug: SLUG_SIGNO[i],
      fatos: { signo, elemento: c.elemento, modalidade: c.modalidade, motor: t.motor, ponto_cego: t.risco, virada: t.chave, frase_da_casa: t.frase, vale_para: `Sol, Lua ou Ascendente em ${signo}`, gancho: GANCHO_SOMBRA[signo].texto, destaque: GANCHO_SOMBRA[signo].destaque },
    };
  } else if (tema === 'mente') {
    const m = MECANISMOS.find((x) => x.id === s.item);
    p = {
      item: m.nome, grande: null, kicker: `Mente e ciência · ${m.nome}`,
      fatos: { mecanismo: m.nome, o_que_a_pesquisa_sustenta: m.ciencia, simbolo_ligado: m.simbolo, rascunho: { gancho: m.gancho, mecanismo: m.mecanismo, exemplo: m.exemplo, virada: m.virada, pratica: m.pratica } },
    };
  } else if (tema === 'compat') {
    const [a, b] = s.item.split('|');
    const r = getCompatibilidade(a, b);
    const ia = SIGNOS.indexOf(a);
    const ib = SIGNOS.indexOf(b);
    p = {
      item: a === b ? `${a} × ${a}` : `${a} × ${b}`, grande: `${GLIFO_SIGNO[ia]} ${GLIFO_SIGNO[ib]}`, kicker: `Relações · ${a} × ${b}`,
      marca: { a, b },
      fatos: {
        // Já é 0-100 (igual ao /compatibilidade, que mostra "{score}%"): mostre
        // sempre como porcentagem ("81%"), nunca como "nota 81 de 94".
        signo_a: a, signo_b: b, compatibilidade_pct: r.score,
        elemento_a: r.signoA.elemento, elemento_b: r.signoB.elemento, modalidade_a: r.signoA.modalidade, modalidade_b: r.signoB.modalidade,
        traco_a: semTravessao(r.signoA.traco), traco_b: semTravessao(r.signoB.traco),
        leitura_do_par: semTravessao(r.headline), texto_do_site: semTravessao(r.corpo),
        cta_extra: `É de ${a}? Marca quem é de ${b}.`,
      },
    };
  } else if (tema === 'pensador') {
    const x = PENSADORES.find((y) => y.id === s.item);
    p = {
      item: `${x.autor}: ${x.ideia}`, grande: x.autor, kicker: `Pensadores · ${x.autor}`, slug: slugHashtag(x.autor),
      fatos: { autor: x.autor, ideia: x.ideia, resumo: x.resumo, como_aplicar: x.aplicar, o_que_e_crenca_e_o_que_a_pesquisa_sustenta: x.cuidado, citacao: x.citacao || null, gancho: x.gancho, destaque: x.ganchoDestaque },
    };
  } else if (tema === 'comenta_ano') {
    const exemplo = exemploDeData(dataISO);
    const [dd, mm, yyyy] = exemplo.split('/');
    const numero = calcularAnoPessoal(`${yyyy}-${mm}-${dd}`, 2027);
    const tituloDoExemplo = ANO_PESSOAL_2027[numero].titulo.split(': ')[1] || ANO_PESSOAL_2027[numero].titulo;
    p = {
      item: exemplo, grande: '?', kicker: 'Interação · Ano Pessoal 2027',
      fatos: {
        pedido: 'Comenta sua data de nascimento que a gente te diz o seu Ano Pessoal de 2027',
        exemplo_de_data: exemplo, numero_do_exemplo: numero, tema_do_exemplo: tituloDoExemplo,
        regra: 'soma o dia e o mês do seu nascimento com os dígitos de 2027 (2+0+2+7) e reduz até um algarismo; 11 e 22 não se reduzem (números mestres)',
        // Sem a palavra "aniversário" aqui de propósito: isso viraria DADO e
        // passaria pela exceção do próprio detector que criamos pra pegar
        // exatamente essa confusão (ver problemasDeFatoSocial). A instrução
        // completa ("nunca diga que o Ano Pessoal começa no aniversário")
        // mora no pedido da IA (lib/socialIA.js), que não entra em `dados`.
        vigencia: 'o Ano Pessoal de 2027 vale o ano civil inteiro: começa em 1º de janeiro e vai até 31 de dezembro de 2027, igual pra todo mundo',
        resposta: 'a conta responde nos comentários com o Ano Pessoal de 2027 de quem comentar, com o link pro resultado completo no site',
      },
    };
  } else if (tema === 'comenta_psico') {
    const exemplo = exemploDeData(dataISO);
    const [dd, mm, yyyy] = exemplo.split('/');
    const r = calcularPsicomatriz(`${yyyy}-${mm}-${dd}`);
    let casaForte = 1;
    for (let n = 2; n <= 9; n++) if ((r.grade[n] || 0) > (r.grade[casaForte] || 0)) casaForte = n;
    p = {
      item: exemplo, grande: '?', kicker: 'Interação · Psicomatriz',
      fatos: {
        pedido: 'Comenta sua data de nascimento que a gente monta o seu Quadrado de Pitágoras (Psicomatriz)',
        exemplo_de_data: exemplo, primeiro_numero_do_exemplo: r.primeiro, casa_forte_do_exemplo: CASAS_PSICOMATRIZ[casaForte].titulo,
        regra: 'soma todos os dígitos da data de nascimento (1º número) e segue os passos do método pra montar a grade de 9 casas',
        resposta: 'a conta responde nos comentários com a casa mais forte da grade de quem comentar, com o link pra Psicomatriz completa no site',
      },
    };
  } else if (tema === 'carta') {
    // As 3 do dia (a mesma tiragem do Reels "Escolhe uma carta" e do bot), com o
    // significado central e a prática de lib/tarotReflexao.js.
    const cartas = cartasDoDia(dataISO, ARCANOS_MAIORES).map((c) => {
      const r = REFLEXAO_ARCANOS[c.id] || {};
      return { posicao: c.posicao, id: c.id, nome: c.nome, romano: c.romano, central: r.central || c.frase, pratica: r.pratica || null };
    });
    p = {
      item: cartas.map((c) => c.nome).join(' · '), grande: null, visual: 'cartas', kicker: 'Interação · Escolhe uma carta',
      cartas,
      fatos: { pedido: 'Escolhe uma carta: 1, 2 ou 3, e comenta o número', cartas: cartas.map(({ posicao, nome, central }) => ({ posicao, nome, central })) },
    };
  } else if (tema === 'acha_numero') {
    // O mesmo "Ache seu número" do Reels: o dia do nascimento reduzido a 1–9.
    const dia = exemploDoDia(dataISO);
    const exemplo = { dia, ...reduzirDia(dia) };
    const numeros = numerosDoSite(NUMERO_PROFUNDO).map(({ numero, curta: c }) => ({ numero, curta: c }));
    p = {
      item: `dia ${dia} → ${exemplo.numero}`, grande: null, visual: 'numeros', kicker: 'Interação · Acha o seu número',
      exemplo, numeros,
      fatos: { pedido: 'Soma os algarismos do dia em que você nasceu até sobrar um, e comenta o número', exemplo_dia: dia, exemplo_numero: exemplo.numero, numeros },
    };
  } else {
    const dias = diasDaSemanaSeguinte(dataISO);
    const u = universais(dias[0].data);
    p = {
      item: `${dataCurta(dias[0].data)}–${dataCurta(dias[6].data)}`, grande: null, kicker: `Ciclos · ${dataCurta(dias[0].data)} a ${dataCurta(dias[6].data)}`,
      dias,
      fatos: {
        semana: `${dataCurta(dias[0].data)} a ${dataCurta(dias[6].data)}`,
        ano_universal: u.ano, ano_universal_palavra: DIA_PESSOAL[u.ano]?.palavra,
        mes_universal: u.mes, mes_universal_palavra: DIA_PESSOAL[u.mes]?.palavra,
        dias,
      },
    };
  }

  const energia = energiaDoDia(dataISO);
  return { ...base, ...p, energia: energia.fatos };
}

// ── Conteúdo (formato único, da IA ou da reserva) ──────────────────────────
// { telas: [{ rotulo, titulo, texto, dias? }] (6), legenda: { gancho, texto[], hashtags[] },
//   story: { titulo, frase }, reels: { gancho, virada }, dias?: [{ data, conselho }] }

// ── Chamada final (dez/2026) ───────────────────────────────────────────────
// Uma frase do tema (chamadaDoTema) + "Comenta MAPA que a gente te manda o
// link": o bot (lib/socialComentarios.js) responde em público e manda o
// /comecar no direct. Na arte, a última tela diz "Comenta MAPA"; o TikTok
// (sem bot) recebe a variante "Faz o seu mapa grátis · link no perfil"
// (formato ctt). Sem o bot ligado, "Faz o seu mapa grátis · link na bio".
const SISTEMAS_DO_MAPA = 'número, signo, anjo e Kin';
const CHAMADAS = {
  numero: (d) => `Quer saber se o seu número de vida é o ${d.fatos.numero_de_vida}? O mapa grátis calcula pela sua data.`,
  ponto_cego: (d) => `${d.fatos.signo} é uma parte. Quer ver o resto? O mapa grátis cruza o signo com número, anjo e Kin.`,
  compat: () => 'Quer ir além do signo? O mapa grátis cruza o seu signo com número, anjo e Kin.',
  mente: () => `Quer ver como isso aparece em você? O mapa grátis junta ${SISTEMAS_DO_MAPA}, pela sua data.`,
  pensador: () => `Quer levar isso pro seu caso? O mapa grátis junta ${SISTEMAS_DO_MAPA}, pela sua data.`,
  comenta_ano: () => `Quer o mapa inteiro, além do Ano Pessoal? Ele junta ${SISTEMAS_DO_MAPA}, pela sua data.`,
  comenta_psico: () => `Quer o mapa inteiro, além da grade? Ele junta ${SISTEMAS_DO_MAPA}, pela sua data.`,
  semana: () => 'Quer ver como cada dia bate no seu mapa? Começa pelo mapa grátis, feito pela sua data.',
  carta: () => `Quer ver o que mais fala de você? O mapa grátis junta ${SISTEMAS_DO_MAPA}, pela sua data.`,
  acha_numero: () => 'Esse é o número do dia em que você nasceu. Quer o da data inteira, o número de vida? Ele sai no mapa grátis.',
};

/** A frase do tema que abre a chamada final (legenda e última tela). */
export function chamadaDoTema(dados) {
  return (CHAMADAS[dados?.tema] || (() => CHAMADA_PADRAO))(dados);
}

/**
 * A linha da chamada na legenda: frase do tema + "Comenta MAPA…" (ou "Link na
 * bio." sem o bot). `pedeComentario` = o post já pede outro comentário (data,
 * número, carta): aí, no lugar do "Comenta MAPA", o aviso de que o link vai no
 * direct junto com a resposta.
 */
export function ctaDaLegenda(chamada, { respostas = false, pedeComentario = false } = {}) {
  const fim = !respostas ? CTA_SEM_BOT : pedeComentario ? CHAMADA_DIRETO : CHAMADA_MAPA;
  return `${chamada || CHAMADA_PADRAO} ${fim}`;
}

/** Última tela do carrossel: Instagram (com ou sem o bot) e a variante do TikTok. */
export function telaChamada(dados, { respostas = true } = {}) {
  const chamada = chamadaDoTema(dados);
  // o post já pede data, número ou carta: a última tela não pede "MAPA" também
  const mapa = respostas && !TEMAS_COM_PEDIDO.includes(dados?.tema);
  return {
    rotulo: 'Seu mapa', chamada: true,
    titulo: mapa ? 'Comenta MAPA' : 'Faz o seu mapa grátis',
    texto: mapa ? `${chamada} A gente te manda o link.` : respostas ? `${chamada} ${CHAMADA_DIRETO}` : chamada,
    rodape: respostas ? SITE : `Link na bio · ${SITE}`,
    tiktok: { titulo: 'Faz o seu mapa grátis', texto: chamada, rodape: `Link no perfil · ${SITE}` },
  };
}

// ── TikTok (dez/2026): lá não tem bot de comentários ───────────────────────
// Nos temas que pedem data, carta ou número (TEMAS_COM_PEDIDO), o carrossel do
// TikTok é a versão da tabela sem o bot (reservaDoDia com respostas: false):
// nada de "a gente te responde", "a resposta vem nos comentários" ou "direct".
// Nos outros temas, as telas são as do Instagram (o texto não fala do bot) e
// só a última muda pra "link no perfil" (telaChamada().tiktok). As telas do
// TikTok saem nos formatos t1…t7 da arte; a legenda, de lib/tiktokLegendas.js.
export function versaoTikTok(dados) {
  if (!TEMAS_COM_PEDIDO.includes(dados?.tema)) return null;
  const r = reservaDoDia(dados, { respostas: false });
  return { telas: r.telas, legenda: r.legenda };
}

/** O conteúdo que sai com a versão do TikTok junto (`tiktok`), quando o tema pede. */
export function comVersaoTikTok(conteudo, dados) {
  if (!conteudo) return conteudo;
  const tiktok = versaoTikTok(dados);
  return tiktok ? { ...conteudo, tiktok } : conteudo;
}

/** As telas do carrossel que vão pro TikTok (a versão própria, ou as do Instagram). */
export const telasDoTikTok = (conteudo) => conteudo?.tiktok?.telas || conteudo?.telas || [];

/** A legenda-base do carrossel no TikTok (a versão própria, ou a do Instagram). */
export const legendaDoTikTok = (conteudo) => conteudo?.tiktok?.legenda || conteudo?.legenda;

/** A tela é a chamada final? (a marca nova, ou o texto das versões antigas) */
export const ehTelaChamada = (t) => !!t && (t.chamada === true || /mapa grátis|comenta mapa/i.test(t.titulo || ''));

/**
 * 3 a 5 hashtags do tema do dia: as do item (signo, os dois signos do par,
 * autor, número mestre) + as fixas do tema + o rodízio do tema, que anda um
 * passo por dia (o mesmo tema volta 7 dias depois com outra combinação e
 * outra quantidade). Nunca o bloco genérico de antes.
 */
export function hashtagsDoPost(dados) {
  const doItem = [];
  if (dados.tema === 'compat' && dados.marca) doItem.push(`#${slugHashtag(dados.marca.a)}`, `#${slugHashtag(dados.marca.b)}`);
  else if (dados.slug) doItem.push(`#${dados.slug}`);
  if (dados.tema === 'numero' && dados.fatos?.numero_mestre) doItem.push('#numeromestre');
  const fixas = TEMAS[dados.tema]?.hashtags || [];
  const rod = HASHTAGS_RODIZIO[dados.tema] || [];
  const d = diaAbsoluto(dados.data || '2026-01-01');
  const giro = rod.map((_, k) => rod[(d + k) % rod.length]);
  const lista = [...new Set([...doItem, ...fixas, ...giro, ...HASHTAGS_RESERVA])].filter(hashtagValida);
  // as do item e as fixas do tema entram sempre; o rodízio completa de 3 a 5
  const alvo = Math.min(MAX_HASHTAGS, Math.max(MIN_HASHTAGS + (d % 3), doItem.length + fixas.length));
  return lista.slice(0, alvo);
}

/** Tira o "link na bio" que a IA (ou um texto antigo) deixou no meio do post: a chamada entra sozinha. */
export function semLinkNaBio(s) {
  return String(s ?? '')
    .replace(/\s*(?:[:,]\s*|\(\s*)?(?:o\s+)?link\s+(?:est[áa]\s+|fica\s+)?na\s+bio\)?\s*([.!]?)/gi, '$1')
    .replace(/\s{2,}/g, ' ').replace(/\s+([.!?,])/g, '$1').trim();
}

const temChamadaRepetida = (s) => /link\s+na\s+bio|comenta\s+mapa/i.test(String(s || ''));

/**
 * Texto de reserva (tabelas do site) no mesmo formato da IA. Na quarta
 * (carta, acha_numero) é o texto de sempre, não uma reserva: os dois temas
 * saem só das tabelas. `respostas` = o bot de comentários está ligado (só aí o
 * post diz que a gente responde).
 */
export function reservaDoDia(dados, { respostas = true } = {}) {
  const f = dados.fatos;
  const e = partirHoje(dados.energia.kin_hoje);
  let telas; let legenda; let reels; let dias;

  if (dados.tema === 'numero') {
    const n = f.numero_de_vida;
    telas = [
      { titulo: `Se você é ${n}, isso se repete na sua vida`, texto: `${maiuscula(f.essencia)}.` },
      { titulo: 'Por que acontece', texto: `A mesma força que te move (${f.forca}) é a que, sem freio, vira ${f.sombra}.` },
      { titulo: 'Repare', texto: `Quando o ${n} se sente pressionado, a sombra aparece antes da força: ${f.sombra}.` },
      { titulo: 'O caminho', texto: `O caminho do ${n}: ${f.caminho}, com a mesma força de sempre.` },
      { titulo: 'Hoje', texto: `Escolha uma situação de hoje e responda a ela pelo caminho do ${n}: ${f.caminho}.` },
    ];
    legenda = { gancho: `Se você é ${n}, isso se repete na sua vida.`, texto: [`Força: ${f.forca}.`, `Sombra: ${f.sombra}.`, `O caminho: ${f.caminho}.`], hashtags: TEMAS.numero.hashtags };
  } else if (dados.tema === 'ponto_cego') {
    telas = [
      { titulo: `O ponto cego de ${f.signo}`, texto: `Vale pra quem tem ${f.vale_para}.` },
      { titulo: 'De onde vem', texto: `${maiuscula(f.motor)} é a força de ${f.signo}. Sem consciência, ela vira o ponto cego.` },
      { titulo: 'Como aparece', texto: `${maiuscula(f.ponto_cego)}.` },
      { titulo: 'A virada', texto: `${maiuscula(f.virada)}. "${f.frase_da_casa}"` },
      { titulo: 'Hoje', texto: `Antes de reagir hoje, pergunte: isso é ${f.virada}?` },
    ];
    legenda = { gancho: `O ponto cego de ${f.signo}.`, texto: [`${maiuscula(f.ponto_cego)}.`, `A virada: ${f.virada}.`, `Vale pra ${f.vale_para}.`], hashtags: [`#${dados.slug}`, '#zodiaco'] };
  } else if (dados.tema === 'mente') {
    const r = f.rascunho;
    telas = [
      { titulo: r.gancho, texto: `${f.mecanismo}.` },
      { titulo: 'O mecanismo', texto: r.mecanismo },
      { titulo: 'Na vida real', texto: r.exemplo },
      { titulo: 'A virada', texto: r.virada },
      { titulo: 'Pra hoje', texto: r.pratica },
    ];
    legenda = { gancho: r.gancho, texto: [r.mecanismo, `O que a pesquisa sustenta: ${f.o_que_a_pesquisa_sustenta}`, r.pratica], hashtags: TEMAS.mente.hashtags };
  } else if (dados.tema === 'compat') {
    const mesmo = f.signo_a === f.signo_b;
    const porque = `${f.elemento_a} com ${f.elemento_b}: ${f.texto_do_site}`;
    telas = [
      { titulo: `${f.signo_a} e ${f.signo_b}: ${f.compatibilidade_pct}% de compatibilidade`, texto: `${f.leitura_do_par}.` },
      { titulo: 'Por que funciona assim', texto: porque.slice(0, 300) },
      { titulo: 'Na vida real', texto: mesmo ? `Duas pessoas de ${f.signo_a}: ${f.traco_a} em dobro, pros dois lados.` : `${f.signo_a} chega com ${f.traco_a}. ${f.signo_b}, com ${f.traco_b}.` },
      { titulo: 'A virada', texto: 'A porcentagem mostra onde o casal precisa de mais acordo. Com acordo, qualquer par encontra o próprio ritmo.' },
      { titulo: 'Hoje', texto: `Pergunte a quem é de ${mesmo ? f.signo_a : f.signo_b} o que faz essa pessoa se sentir cuidada, e faça.` },
    ];
    legenda = { gancho: `${f.signo_a} e ${f.signo_b}: ${f.compatibilidade_pct}% de compatibilidade.`, texto: [`${f.leitura_do_par}.`, porque.slice(0, 260), f.cta_extra], hashtags: TEMAS.compat.hashtags };
  } else if (dados.tema === 'pensador') {
        // 4 telas + a chamada (5 no total): sem exemplo inventado na reserva.
    telas = [
      { titulo: `${f.autor}: ${f.ideia.toLowerCase()}`, texto: f.citacao ? `"${f.citacao.texto}"` : 'A ideia central, em linguagem simples.' },
      { titulo: 'A ideia', texto: f.resumo.slice(0, 300) },
      { titulo: 'O que é crença e o que a pesquisa diz', texto: f.o_que_e_crenca_e_o_que_a_pesquisa_sustenta.slice(0, 300) },
      { titulo: 'Pra hoje', texto: f.como_aplicar },
    ];
    legenda = { gancho: `${f.autor}: ${f.ideia.toLowerCase()}, em linguagem simples.`, texto: [f.resumo, f.citacao ? `"${f.citacao.texto}" (${f.citacao.fonte})` : f.como_aplicar, f.o_que_e_crenca_e_o_que_a_pesquisa_sustenta], hashtags: TEMAS.pensador.hashtags };
  } else if (dados.tema === 'comenta_ano' && !respostas) {
    // sem o bot (e sempre no TikTok, versaoTikTok): a pessoa faz a conta, ninguém promete responder
    telas = [
      { titulo: 'Calcula o seu Ano Pessoal de 2027 em 10 segundos.', texto: 'Só com o dia e o mês do seu nascimento. Arrasta pro lado.' },
      { titulo: 'Como se calcula', texto: 'Soma o dia e o mês do seu nascimento com os dígitos de 2027 (2+0+2+7), e reduz até sobrar um algarismo.' },
      { titulo: `Exemplo: ${f.exemplo_de_data}`, texto: `Ano Pessoal ${f.numero_do_exemplo}: ${f.tema_do_exemplo}.` },
      { titulo: 'Números mestres', texto: '11 e 22 carregam a força do ano com mais intensidade, sem se reduzir.' },
      { titulo: 'Agora é você', texto: 'Faz a conta com a sua data. O resultado completo (amor, trabalho, dinheiro, autocuidado) está no site.' },
    ];
    legenda = { gancho: 'Calcula o seu Ano Pessoal de 2027 em 10 segundos.', texto: ['Soma o dia e o mês do seu nascimento com 2+0+2+7 e reduz até sobrar um algarismo.', `Exemplo: ${f.exemplo_de_data} → Ano Pessoal ${f.numero_do_exemplo}: ${f.tema_do_exemplo}.`, 'O resultado completo (amor, trabalho, dinheiro, autocuidado) está no site.'], hashtags: TEMAS.comenta_ano.hashtags };
  } else if (dados.tema === 'comenta_ano') {
    telas = [
      { titulo: 'Comenta sua data de nascimento que a gente te diz o seu Ano Pessoal de 2027.', texto: 'Dia, mês e ano. A resposta vem aqui nos comentários.' },
      { titulo: 'Como se calcula', texto: 'Soma o dia e o mês do seu nascimento com os dígitos de 2027 (2+0+2+7), e reduz até sobrar um algarismo.' },
      { titulo: `Exemplo: ${f.exemplo_de_data}`, texto: `Ano Pessoal ${f.numero_do_exemplo}: ${f.tema_do_exemplo}.` },
      { titulo: 'Números mestres', texto: '11 e 22 carregam a força do ano com mais intensidade, sem se reduzir.' },
      { titulo: 'Agora é você', texto: 'Escreve a sua data completa, com o ano, aqui embaixo (dia/mês/ano).' },
    ];
    legenda = { gancho: 'Comenta sua data de nascimento que a gente te diz o seu Ano Pessoal de 2027.', texto: ['Escreve a sua data completa, com o ano, aqui embaixo (dia/mês/ano).', `Exemplo: ${f.exemplo_de_data} → Ano Pessoal ${f.numero_do_exemplo}: ${f.tema_do_exemplo}.`, 'O resultado completo (amor, trabalho, dinheiro, autocuidado) está no site.'], hashtags: TEMAS.comenta_ano.hashtags };
  } else if (dados.tema === 'comenta_psico' && !respostas) {
    telas = [
      { titulo: 'O seu Quadrado de Pitágoras sai da sua data de nascimento.', texto: 'Uma grade de 9 casas. Arrasta pro lado pra ver como ela é montada.' },
      { titulo: 'O que é a Psicomatriz', texto: 'O Quadrado de Pitágoras: uma grade de 9 casas montada com os números da sua data de nascimento.' },
      { titulo: `Exemplo: ${f.exemplo_de_data}`, texto: `1º número: ${f.primeiro_numero_do_exemplo}, a soma de todos os dígitos da data. É o primeiro passo da conta.` },
      { titulo: 'O que a grade mostra', texto: `Cada casa (1 a 9) tem um tema: caráter, energia, trabalho e mais. Na grade do exemplo, ${f.casa_forte_do_exemplo} aparece mais.` },
      { titulo: 'Agora é você', texto: 'A grade completa, com as 9 casas e as 8 linhas, sai pela sua data no site.' },
    ];
    legenda = { gancho: 'O seu Quadrado de Pitágoras sai da sua data de nascimento.', texto: ['Uma grade de 9 casas, montada com os números da data.', `Exemplo: ${f.exemplo_de_data} → 1º número ${f.primeiro_numero_do_exemplo}.`, 'A grade completa, com as 9 casas e as 8 linhas, está no site.'], hashtags: TEMAS.comenta_psico.hashtags };
  } else if (dados.tema === 'comenta_psico') {
    telas = [
      { titulo: 'Comenta sua data de nascimento que a gente monta o seu Quadrado de Pitágoras.', texto: 'Dia, mês e ano. A resposta vem aqui nos comentários.' },
      { titulo: 'O que é a Psicomatriz', texto: 'O Quadrado de Pitágoras: uma grade de 9 casas montada com os números da sua data de nascimento.' },
      { titulo: `Exemplo: ${f.exemplo_de_data}`, texto: `1º número: ${f.primeiro_numero_do_exemplo}. É o primeiro passo da conta.` },
      { titulo: 'O que a grade mostra', texto: `Cada casa (1 a 9) tem um tema: caráter, energia, trabalho e mais. Na grade do exemplo, ${f.casa_forte_do_exemplo} aparece mais.` },
      { titulo: 'Agora é você', texto: 'Escreve a sua data completa, com o ano, aqui embaixo (dia/mês/ano).' },
    ];
    legenda = { gancho: 'Comenta sua data de nascimento que a gente monta o seu Quadrado de Pitágoras.', texto: ['Escreve a sua data completa, com o ano, aqui embaixo (dia/mês/ano).', `Exemplo: ${f.exemplo_de_data} → 1º número ${f.primeiro_numero_do_exemplo}.`, 'A grade completa, com as 9 casas e as 8 linhas, está no site.'], hashtags: TEMAS.comenta_psico.hashtags };
  } else if (dados.tema === 'carta') {
    telas = [
      { titulo: 'Escolhe uma carta: 1, 2 ou 3.', texto: 'Vai na primeira que te chamou, antes de pensar. Depois, arrasta pro lado pra ver a sua.' },
      ...dados.cartas.map((c) => ({ rotulo: `Carta ${c.posicao} · ${c.romano}`, titulo: `Carta ${c.posicao}: ${c.nome}`, texto: c.central })),
      { rotulo: 'Agora é você', titulo: 'Comenta o número da sua carta.', texto: respostas ? 'A gente te responde com o que ela pede hoje e uma pergunta pra refletir.' : 'Repara no que ela pede de você hoje.' },
    ];
    legenda = {
      gancho: 'Escolhe uma carta: 1, 2 ou 3.',
      texto: [
        'Vai na primeira que te chamou, antes de pensar. Arrasta pro lado pra ver o que ela diz.',
        respostas ? 'Comenta o número da sua carta que a gente te responde com o que ela pede hoje.' : 'Comenta o número da sua carta.',
      ],
      hashtags: [],
    };
  } else if (dados.tema === 'acha_numero') {
    const { dia, numero, passos } = dados.exemplo;
    const conta = passos.map(([de, soma]) => `${String(de).split('').join(' + ')} = ${soma}`).join(', depois ');
    const curtaDe = Object.fromEntries(dados.numeros.map((x) => [x.numero, x.curta]));
    const grupo = (g) => ({ rotulo: 'Os números', titulo: `${g[0]}, ${g[1]} e ${g[2]}`, texto: g.map((n) => `${n}: ${curtaDe[n]}.`).join(' ') });
    telas = [
      { titulo: 'Acha o seu número: soma os algarismos do dia em que você nasceu.', texto: 'Só o dia, sem o mês e o ano, até sobrar um algarismo. Depois, arrasta pro lado.' },
      { rotulo: 'Exemplo', titulo: `Nasceu no dia ${dia}?`, texto: `${conta}. Número ${numero}.` },
      grupo([1, 2, 3]), grupo([4, 5, 6]), grupo([7, 8, 9]),
      {
        rotulo: 'Agora é você',
        titulo: 'Comenta o seu número.',
        texto: respostas
          ? 'Ou o dia em que você nasceu. Pra saber o seu número de vida, comenta a data completa, com o ano.'
          : 'Ou o dia em que você nasceu.',
      },
    ];
    legenda = {
      gancho: 'Acha o seu número em 5 segundos.',
      texto: [
        `Soma os algarismos do dia em que você nasceu até sobrar um só. Exemplo, dia ${dia}: ${conta}. Número ${numero}.`,
        respostas
          ? 'Comenta o seu número, o dia em que nasceu, ou a data completa (com o ano) pra saber o seu número de vida.'
          : 'Comenta o seu número.',
      ],
      hashtags: [],
    };
  } else {
    dias = dados.dias.map((d) => ({ data: d.data, conselho: maiuscula(d.kin_hoje.split(':').slice(1).join(':').trim() || d.kin_hoje) }));
    telas = [
      { titulo: 'A energia da sua semana', texto: `${f.semana}. Lua, Kin e o número universal de cada dia, com um conselho.` },
      { titulo: 'O ciclo', texto: `Ano Universal ${f.ano_universal} (${f.ano_universal_palavra}), mês ${f.mes_universal} (${f.mes_universal_palavra}). É o pano de fundo coletivo da semana.` },
    ];
    legenda = { gancho: `A energia da sua semana: ${f.semana}.`, texto: ['Lua, Kin Maia e número universal de cada dia, com um conselho. Salva pra consultar.', `Ano Universal ${f.ano_universal}, mês ${f.mes_universal}.`, 'Como cada dia bate no SEU mapa, o Seu Dia te mostra às 7h.'], hashtags: TEMAS.semana.hashtags };
  }

  // reels.gancho: pensador e ponto_cego têm frase própria pro Reels/capa (não
  // repete "Autor: Ideia" nem "O ponto cego de Signo" — isso é o rótulo da
  // tela do carrossel, telas[0].titulo, não um gancho de fato; ver GANCHO_SOMBRA
  // e PENSADORES[].gancho em lib/socialEditorial.js).
  const ganchoReels = (dados.tema === 'pensador' || dados.tema === 'ponto_cego') && f.gancho ? f.gancho : telas[0].titulo;
  reels = { gancho: curta(ganchoReels, 110), virada: curta((dados.tema === 'pensador' ? telas[3] : telas[3] || telas[1]).texto, 160) };
  const fonte = TEMAS_FIXOS.includes(dados.tema) ? 'tabela' : 'reserva';
  return normalizarConteudo({ telas, legenda, story: { titulo: e.titulo, frase: e.frase }, reels, dias }, dados, fonte, { respostas });
}

/**
 * Deixa o conteúdo (da IA ou da reserva) no formato final: rótulos das telas,
 * telas dos dias no domingo, tela de chamada no fim, hashtags do tema e a
 * linha "Marca quem é…" na quinta. Os fixos (chamada, hashtags, sem
 * travessão, sem "link na bio" no meio) saem de fixosDoPost.
 */
export function normalizarConteudo(c, dados, fonte = 'ia', { respostas = true } = {}) {
  const limpa = (s) => String(s ?? '').trim();
  let telas = (c.telas || []).filter((t) => t && (t.titulo || t.texto)).map((t, k) => ({
    rotulo: limpa(t.rotulo) || ROTULOS_TELAS[k] || '', titulo: limpa(t.titulo), texto: limpa(t.texto),
  }));
  // a IA às vezes já põe a tela de chamada: tira, a nossa é fixa
  telas = telas.filter((t, k) => k === 0 || !(ehTelaChamada(t) || /mapa grátis/i.test(t.texto)));

  let dias = null;
  if (dados.tema === 'semana') {
    const conselhos = Object.fromEntries((c.dias || []).map((d) => [d.data, limpa(d.conselho)]));
    dias = dados.dias.map((d) => ({ ...d, conselho: conselhos[d.data] || maiuscula(d.kin_hoje.split(':').slice(1).join(':').trim()) }));
    telas = telas.slice(0, 2);
    telas[0].rotulo = '';
    if (telas[1]) telas[1].rotulo = 'O ciclo';
    telas.push({ rotulo: 'A semana', titulo: '', texto: '', dias: dias.slice(0, 2) });
    telas.push({ rotulo: 'A semana', titulo: '', texto: '', dias: dias.slice(2, 4) });
    telas.push({ rotulo: 'A semana', titulo: '', texto: '', dias: dias.slice(4, 7) });
  } else {
    telas = telas.slice(0, 6);
  }

  const leg = c.legenda || {};
  const texto = (Array.isArray(leg.texto) ? leg.texto : [leg.texto]).map(limpa).filter(Boolean).slice(0, 4);
  if (dados.tema === 'compat' && !texto.some((l) => /marca quem/i.test(l))) {
    if (texto.length >= 4) texto.pop();
    texto.push(dados.fatos.cta_extra);
  }
  return fixosDoPost({
    fonte,
    telas,
    legenda: { gancho: limpa(leg.gancho) || telas[0].titulo, texto },
    story: { titulo: limpa(c.story?.titulo), frase: limpa(c.story?.frase) },
    reels: {
      // Mesma exceção da reserva (ver reservaDoDia): se a IA não mandar o
      // gancho do Reels, cai no gancho fixo (pensador/ponto_cego) antes do
      // rótulo da tela 1, que repetiria "Autor: Ideia"/"O ponto cego de Signo".
      gancho: limpa(c.reels?.gancho) || (dados.fatos?.gancho) || telas[0].titulo,
      virada: limpa(c.reels?.virada) || (telas[3]?.texto || ''),
    },
    dias,
  }, dados, { respostas, interno: true });
}

/**
 * O que é fixo no post, recalculado do dado (no fim da normalização e, no
 * servidor, toda vez que um conteúdo guardado vai sair: garantirConteudoDoDia
 * e conteudoParaArte): a tela de chamada (com ou sem o bot), a frase do tema,
 * as hashtags, nenhum travessão e nenhum "link na bio" no meio do texto.
 * Determinístico: a arte e a legenda saem iguais nos dois caminhos. Na quarta
 * (carta, acha_numero), o post inteiro sai da tabela.
 */
export function fixosDoPost(c, dados, { respostas = true, interno = false } = {}) {
  if (!c) return c;
  if (TEMAS_FIXOS.includes(dados.tema) && !interno) return reservaDoDia(dados, { respostas });
  // sem o bot, post que pede a data não promete resposta: sai a versão "faz a conta" da tabela
  if (TEMAS_COM_PEDIDO.includes(dados.tema) && !respostas && !interno) return reservaDoDia(dados, { respostas: false });
  const limpo = (s) => semLinkNaBio(semTravessao(s ?? '')).replace(/^:\s*/, '');
  const telas = (c.telas || []).slice();
  if (telas.length && ehTelaChamada(telas[telas.length - 1])) telas.pop();
  const telasLimpas = telas.map((t) => (t.dias
    ? { ...t, dias: t.dias.map((d) => ({ ...d, conselho: limpo(d.conselho) })) }
    : { rotulo: t.rotulo || '', titulo: limpo(t.titulo), texto: limpo(t.texto) }));
  telasLimpas.push(telaChamada(dados, { respostas }));
  const leg = c.legenda || {};
  return {
    ...c,
    telas: telasLimpas,
    legenda: {
      gancho: limpo(leg.gancho),
      texto: (leg.texto || []).map(limpo).filter(Boolean),
      hashtags: hashtagsDoPost(dados),
      chamada: chamadaDoTema(dados),
      pedeComentario: TEMAS_COM_PEDIDO.includes(dados.tema),
    },
    story: { titulo: limpo(c.story?.titulo), frase: limpo(c.story?.frase) },
    reels: { gancho: limpo(c.reels?.gancho), virada: limpo(c.reels?.virada) },
    dias: c.dias ? c.dias.map((d) => ({ ...d, conselho: limpo(d.conselho) })) : c.dias,
  };
}

/** Confere o conteúdo final contra o guia (formato, tamanho, proibidos, dados). */
export function validarConteudo(c, dados) {
  const prob = [];
  const telas = c?.telas || [];
  if (telas.length < 5 || telas.length > 7) prob.push(`carrossel com ${telas.length} telas (quero 5 a 7)`);
  if (!ehTelaChamada(telas[telas.length - 1])) prob.push('última tela sem a chamada');
  // a chamada entra sozinha no fim (legenda e última tela): no meio, repete
  const semChamada = [...telas.slice(0, -1).flatMap((t) => [t.titulo, t.texto]), c?.legenda?.gancho, ...(c?.legenda?.texto || [])];
  if (semChamada.some(temChamadaRepetida)) prob.push('chamada no meio do post ("link na bio" ou "Comenta MAPA"): ela entra sozinha no fim');
  for (const [k, t] of telas.entries()) {
    if (t.dias) continue;
    if (!t.titulo) prob.push(`tela ${k + 1} sem título`);
    if (t.titulo.length > 120) prob.push(`título da tela ${k + 1} longo (${t.titulo.length} caracteres; máximo 120)`);
    if (t.texto.length > 300) prob.push(`texto da tela ${k + 1} longo (${t.texto.length} caracteres; máximo 300, encurte pra até 260)`);
  }
  const leg = c?.legenda || {};
  if (!leg.gancho || leg.gancho.length > 160) prob.push(`gancho da legenda vazio ou longo (${leg.gancho?.length || 0} caracteres; máximo 160)`);
  if (!leg.texto || leg.texto.length < 2 || leg.texto.length > 4) prob.push('legenda com menos de 2 ou mais de 4 linhas');
  if (!c?.story?.titulo || c.story.titulo.length > 40) prob.push(`título do story vazio ou longo (${c?.story?.titulo?.length || 0} caracteres; máximo 40)`);
  if (!c?.story?.frase || c.story.frase.length > 160) prob.push(`frase do story vazia ou longa (${c?.story?.frase?.length || 0} caracteres; máximo 160)`);
  if (!c?.reels?.gancho || c.reels.gancho.length > 110) prob.push(`gancho do Reels vazio ou longo (${c?.reels?.gancho?.length || 0} caracteres; máximo 110)`);
  if (!c?.reels?.virada || c.reels.virada.length > 160) prob.push(`virada do Reels vazia ou longa (${c?.reels?.virada?.length || 0} caracteres; máximo 160)`);

  const tudo = [
    ...telas.flatMap((t) => [t.titulo, t.texto, ...(t.dias || []).map((d) => d.conselho)]),
    leg.gancho, ...(leg.texto || []), c?.story?.titulo, c?.story?.frase, c?.reels?.gancho, c?.reels?.virada,
  ].join('\n');
  // Palavra "proibida" que já está nos próprios dados do site (ex.: o 33 tem
  // "cura" na essência, ou um texto do Kin/anjo do dia em dados.energia) não
  // conta: é o dado, não uma promessa da IA. dados inteiro (não só .fatos),
  // porque energia/dias também viram texto do post (story, legenda do domingo).
  const dadosTexto = JSON.stringify(dados);
  const doDado = new Set(problemasDoTexto(dadosTexto));
  for (const m of problemasDoTexto(tudo)) if (!doDado.has(m)) prob.push(`proibido: ${m}`);
  // Mesma regra: palavra que já está nos dados (ex.: "eixo" com o sentido comum
  // de "centro", no 2 do número) não conta — só quando a IA mesmo escreve.
  // "modalidade"/"modalidade_a"/"modalidade_b" são rótulos internos (a CHAVE
  // já contém a palavra "modalidade", e o VALOR de compat/ponto_cego é
  // literalmente "Cardinal"/"Fixo"/"Mutável"): sem tirar esses campos antes,
  // a exceção perdoaria a própria IA escrevendo o jargão nesses temas.
  const { modalidade, modalidade_a, modalidade_b, ...fatosSemRotulos } = dados.fatos;
  const dadosTextoJargao = JSON.stringify({ ...dados, fatos: fatosSemRotulos });
  const doDadoJargao = new Set(problemasDeClarezaSocial(dadosTextoJargao));
  for (const m of problemasDeClarezaSocial(tudo)) if (!doDadoJargao.has(m)) prob.push(`proibido: ${m}`);
  // Gênero: mesma exceção por categoria (ex.: um exemplo de rascunho que já
  // usa "certa" nos próprios DADOS não é a IA inventando).
  const doDadoGenero = new Set(problemasDeGeneroSocial(dadosTexto));
  for (const m of problemasDeGeneroSocial(tudo)) if (!doDadoGenero.has(m)) prob.push(`proibido: ${m}`);
  // Travessão: sem exceção (dez/2026). Antes, um travessão em QUALQUER dado do
  // dia (os textos do Kin e do anjo têm) perdoava todo travessão da IA: foi
  // assim que o post do Ano Pessoal saiu com um. normalizarConteudo e
  // fixosDoPost já trocam por dois-pontos; isto pega o que escapar.
  for (const m of problemasDeTravessaoSocial(tudo)) prob.push(`proibido: ${m}`);
  // Determinismo ("o seu número define…"): a frase igual nos dados não conta
  for (const m of problemasDeDeterminismoSocial(tudo, dadosTexto)) prob.push(`proibido: ${m}`);
  const doDadoCerteza = new Set(problemasDeCertezaSocial(dadosTexto));
  for (const m of problemasDeCertezaSocial(tudo)) if (!doDadoCerteza.has(m)) prob.push(`proibido: ${m}`);
  const doDadoFato = new Set(problemasDeFatoSocial(dadosTexto));
  for (const m of problemasDeFatoSocial(tudo)) if (!doDadoFato.has(m)) prob.push(`proibido: ${m}`);
  // Contraste por negação ("não é X, é Y", "não porque X, mas porque Y"):
  // detector PRÓPRIO do social (acharContrasteSocial em socialEditorial.js),
  // mais estreito que o do Manual — negação factual comum escrita com
  // dois-pontos ("11, 22 e 33 não se reduzem: são números mestres") não entra
  // aqui de propósito. Só reprova o trecho achado no post se o MESMO trecho
  // casado pelo regex (sem o contexto ao redor) não vier dos DADOS.
  const contrastesDoDado = new Set(contrasteSocialBrutos(dadosTexto));
  for (const trecho of acharContrasteSocial(tudo)) {
    const bruto = contrasteSocialBrutos(trecho)[0];
    if (bruto && contrastesDoDado.has(bruto)) continue;
    prob.push(`contraste por negação: "${trecho}"`);
  }

  // dados: o post tem que falar do item certo
  const f = dados.fatos;
  const capa = `${telas[0]?.titulo} ${telas[0]?.texto} ${leg.gancho}`;
  if (dados.tema === 'numero' && !new RegExp(`\\b${f.numero_de_vida}\\b`).test(capa)) prob.push(`a capa não fala do número ${f.numero_de_vida}`);
  if (dados.tema === 'ponto_cego' && !capa.includes(f.signo)) prob.push(`a capa não fala de ${f.signo}`);
  if (dados.tema === 'compat') {
    if (!capa.includes(f.signo_a) || !capa.includes(f.signo_b)) prob.push('a capa não traz os dois signos');
    // Nunca "nota 81 de 94": ou aparece em porcentagem (certa), ou não aparece.
    if (/\bnota\D{0,12}\d{1,3}\D{0,6}de\D{0,6}\d{1,3}\b/i.test(tudo)) prob.push('nota em formato "X de Y": use porcentagem ou não mostre a nota');
    const pcts = [...tudo.matchAll(/(\d{1,3})\s*%/g)].map((m) => Number(m[1]));
    if (pcts.some((x) => x !== f.compatibilidade_pct)) prob.push(`porcentagem errada (o certo é ${f.compatibilidade_pct}%)`);
  }
  if (dados.tema === 'pensador' && !tudo.includes(f.autor)) prob.push(`não cita o autor (${f.autor})`);
  // citação entre aspas: só a dos dados, palavra por palavra
  // (campo a campo, pra não casar a aspa de um texto com a de outro; aspas
  // curtas ou que já estão nos dados, como os exemplos dos mecanismos, valem)
  const campos = tudo.split('\n');
  const citadas = campos.flatMap((campo) => [...campo.matchAll(/["“]([^"”]{40,})["”]/g)].map((m) => m[1].trim()));
  const permitidas = [f.citacao?.texto, f.frase_da_casa].filter(Boolean);
  for (const q of citadas) {
    if (permitidas.some((p) => p.includes(q) || q.includes(p)) || dadosTexto.includes(q)) continue;
    prob.push(`citação que não está nos dados: "${q.slice(0, 40)}…"`);
  }
  if (dados.tema === 'semana') {
    if (!c.dias || c.dias.length !== 7 || c.dias.some((d) => !d.conselho)) prob.push('faltou o conselho de algum dia');
    // A fase da Lua que a legenda/as telas livres citam tem que bater com os
    // DIAS reais da semana (não com o conselho de cada dia, que já vem do
    // dado certo) — pegou "começa com Lua Cheia" na legenda e "a semana
    // inteira Minguante" numa tela que não existe nos dias reais.
    const diasReais = dados.dias || [];
    const textoLivre = [...telas.filter((t) => !t.dias).flatMap((t) => [t.titulo, t.texto]), leg.gancho, ...(leg.texto || [])].filter(Boolean).join(' ');
    const FASES = ['Nova', 'Crescente', 'Cheia', 'Minguante'];
    const alt = FASES.join('|');
    let m = new RegExp(`\\b(?:come[çc]a|abre|inicia)(?:\\s+\\S+){0,3}?\\s+(?:com|em)\\s+\\b(?:Lua\\s+)?(${alt})\\b`, 'i').exec(textoLivre);
    if (m && diasReais[0]) {
      const dita = `Lua ${maiuscula(m[1].toLowerCase())}`;
      if (diasReais[0].fase !== dita) prob.push(`fase da Lua errada: diz que a semana "começa" em ${dita}, mas no 1º dia (${diasReais[0].data}) a Lua está em ${diasReais[0].fase}`);
    }
    m = new RegExp(`\\b(?:semana (?:inteira|toda)|toda a semana)\\b[^.!?\\n]{0,30}?\\b(?:Lua\\s+)?(${alt})\\b`, 'i').exec(textoLivre);
    if (m && diasReais.length) {
      const dita = `Lua ${maiuscula(m[1].toLowerCase())}`;
      if (!diasReais.every((d) => d.fase === dita)) prob.push(`fase da Lua errada: diz que a semana inteira é de ${dita}, mas os dias reais são: ${[...new Set(diasReais.map((d) => d.fase))].join(', ')}`);
    }
    for (const fase of FASES) {
      const nome = `Lua ${fase}`;
      if (diasReais.length && new RegExp(`\\b${nome}\\b`, 'i').test(textoLivre) && !diasReais.some((d) => d.fase === nome)) {
        prob.push(`fase da Lua errada: cita "${nome}", mas nenhum dia da semana está em ${nome} (dias reais: ${[...new Set(diasReais.map((d) => d.fase))].join(', ')})`);
      }
    }
  }
  // a arte do domingo põe 2 ou 3 dias por tela: conselho longo estoura
  for (const d of c?.dias || []) if (d.conselho && d.conselho.length > 130) prob.push(`conselho de ${d.data} longo (${d.conselho.length} caracteres; máximo 130, encurte pra até 110)`);

  return { ok: prob.length === 0, problemas: prob };
}

/**
 * Legenda pronta: gancho, texto, chamada e 3 a 5 hashtags (as do post; sem o
 * bloco genérico de antes). A chamada = a frase do tema (`chamada`) + "Comenta
 * MAPA que a gente te manda o link." com o bot ligado (`respostas`), ou "Link
 * na bio." sem ele. `cta` troca a chamada inteira (ex.: "link no perfil" no
 * TikTok, lib/reelsInterativo.js e lib/tiktokLegendas.js).
 */
export function montarLegenda({ gancho, texto, hashtags = [], cta = null, chamada = null, pedeComentario = false }, { respostas = false } = {}) {
  const fim = cta || ctaDaLegenda(chamada, { respostas, pedeComentario });
  const tags = [...new Set(hashtags)].filter(hashtagValida).slice(0, MAX_HASHTAGS);
  for (const h of HASHTAGS_RESERVA) if (tags.length < MIN_HASHTAGS && !tags.includes(h)) tags.push(h);
  return [gancho, '', ...texto, '', fim, '', tags.join(' ')].join('\n');
}

/** Título curto pro TikTok (limite de 90 caracteres). */
export function tituloCurto(gancho, max = 90) {
  const g = semPonto(gancho);
  return g.length <= max ? g : `${g.slice(0, max - 1).replace(/\s+\S*$/, '')}…`;
}

// ── Assinatura das URLs das imagens ────────────────────────────────────────
// O Instagram, o TikTok e o Creatomate baixam as imagens por URL pública. A URL
// leva data, formato, item da série e versão do conteúdo, assinados com HMAC:
// ninguém gera arte de graça no nosso servidor nem troca o conteúdo pela URL.
//   story          1080x1920 JPEG   story do dia
//   c1 … c7        1080x1350 JPEG   telas do carrossel
//   ceu            1080x1920 JPEG   só o céu (fundo do Reels)
//   r1 … r3        1080x1920 PNG    textos do Reels (transparentes)

export const FORMATOS = {
  story: { width: 1080, height: 1920, ext: 'jpg' },
  frase: { width: 1080, height: 1920, ext: 'jpg' }, // Story da frase do dia (21h, lib/frases.js)
  feed: { width: 1080, height: 1350, ext: 'jpg' },
  ceu: { width: 1080, height: 1920, ext: 'jpg' },
  // Capa do Reels (cover_url da Graph API, dez/2026): alto contraste, com o
  // gancho do Reels do dia — 9:16 exato, então a Meta nunca precisa cortar.
  capa: { width: 1080, height: 1920, ext: 'jpg' },
  ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((n) => [`c${n}`, { width: 1080, height: 1350, ext: 'jpg' }])),
  // a última tela do carrossel na versão do TikTok (sem bot: "link no perfil");
  // ficou pras URLs antigas: desde dez/2026 o TikTok usa t1…t7 (telasDoTikTok)
  ctt: { width: 1080, height: 1350, ext: 'jpg' },
  ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((n) => [`t${n}`, { width: 1080, height: 1350, ext: 'jpg' }])),
  ...Object.fromEntries([1, 2, 3].map((n) => [`r${n}`, { width: 1080, height: 1920, ext: 'png' }])),
};

const chaveAssinatura = (segredo) => `social-img:${segredo}`;

/**
 * `texto` (dez/2026, só o formato 'capa'): o gancho a desenhar, quando é
 * diferente do dia base (Reels narrado/interativo, que falam de outro
 * assunto de propósito — ver lib/reelsInterativo.js). Opcional, assinado
 * junto; sem ele, a capa usa o gancho do carrossel do dia (conteudo.reels.gancho).
 */
export function assinarImagem({ data, formato, indice = null, v = '', texto = '', visual = '' }, segredo) {
  const msg = `${data}|${formato}|${indice ?? ''}|${v || ''}|${texto || ''}|${visual || ''}`;
  return createHmac('sha256', chaveAssinatura(segredo)).update(msg).digest('hex').slice(0, 32);
}

export function conferirAssinatura({ data, formato, indice = null, v = '', texto = '', visual = '', t }, segredo) {
  if (!segredo || typeof t !== 'string' || t.length !== 32) return false;
  const esperado = assinarImagem({ data, formato, indice, v, texto, visual }, segredo);
  try {
    return timingSafeEqual(Buffer.from(esperado), Buffer.from(t));
  } catch {
    return false;
  }
}

/** Caminho da imagem (relativo), já assinado. `v` = versão do conteúdo (muda o cache). `visual` = elemento visual extra da capa ("cartas" ou "numero:N", ver Capa em respostaArte.js). */
export function caminhoImagem({ data, formato, indice = null, v = '', texto = '', visual = '' }, segredo) {
  const t = assinarImagem({ data, formato, indice, v, texto, visual }, segredo);
  const q = new URLSearchParams();
  if (indice != null) q.set('i', String(indice));
  if (v) q.set('v', v);
  if (texto) q.set('texto', texto);
  if (visual) q.set('visual', visual);
  q.set('t', t);
  return `/api/social/imagem/${data}/${formato}.${FORMATOS[formato]?.ext || 'jpg'}?${q.toString()}`;
}

/** Versão curta do conteúdo (pro cache das imagens mudar quando o texto muda). */
export function versaoConteudo(conteudo) {
  return createHmac('sha256', 'v').update(JSON.stringify(conteudo || {})).digest('hex').slice(0, 10);
}

export const dataValida = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));

// ── Chaves liga/desliga ────────────────────────────────────────────────────
// SOCIAL_AUTOMACAO: vazio/"off" = desligada; "on" = Instagram e TikTok;
// "instagram" ou "tiktok" = só aquela rede (lista separada por vírgula vale).
export function redesLigadas(valor) {
  const v = String(valor || '').trim().toLowerCase();
  if (!v || ['off', '0', 'false', 'nao', 'não', 'desligada'].includes(v)) return [];
  if (['on', '1', 'true', 'sim', 'ligada', 'todas'].includes(v)) return ['instagram', 'tiktok'];
  return ['instagram', 'tiktok'].filter((r) => v.split(/[,\s]+/).includes(r));
}

/** SOCIAL_REELS, SOCIAL_RESPOSTAS, TIKTOK_DIRECT_POST: só "on" (ou sim/1/true) liga. */
export const chaveLigada = (valor) => ['on', '1', 'true', 'sim', 'ligada'].includes(String(valor || '').trim().toLowerCase());
