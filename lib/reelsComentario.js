// lib/reelsComentario.js — o Reels "Respondendo comentário" (dez/2026, chave
// SOCIAL_REELS_COMENTARIO=on; segunda, CONDICIONAL: só entra se achar 1
// comentário de data completa (dia/mês/ano) feito no fim de semana num post
// recente — ver lib/socialServidor.js#comentarioDoFimDeSemana, que faz essa
// busca e descarta o ano e o autor NA HORA. A partir daqui só existe
// { dia, mes }: este arquivo nunca vê texto, usuário ou ano do comentário
// original. Sem comentário qualificado, a segunda cai pra "Cada número
// quando…"/"numero" de sempre (lib/socialServidor.js#trabalhoDoReels).
//
//   0,0–3,0s    título: "Alguém comentou {dia}/{mes} esse fim de semana."
//   3,0–10,0s   anjo da guarda (3,5s) → signo (3,5s), pela mesma técnica de
//               dia/mês sem ano que o Reels "Anjo" já usa (anjosDoDiaMes,
//               lib/anjos.js); o signo vem da tabela fixa de datas
//               (calcularSigno, lib/calculos.js — a mesma simplificação que
//               a Compatibilidade Completa já usa, sem amostragem multi-ano:
//               a fronteira entre signos não muda de ano pra ano o
//               suficiente pra precisar disso)
//   10,0–12,5s  "Comenta o seu dia e o seu mês que a gente te diz o seu."
//
// Sem voz (só a trilha) e sem IA, no mesmo motor de Reels que já existe
// (mesmo molde do "Por dentro do seu mapa"/"Cada número quando…"/"Lua
// Cheia/Nova"). Diferente deles: este PEDE comentário de verdade — a
// resposta mora em lib/socialComentarios.js#respostaParaAnjoESignoDiaMes,
// acionada pela tag 'comentario_data' que lib/socialServidor.js grava nesse
// Reels publicado (mesmo padrão de TAG_POR_TEMA_REMOTION).
//
// Puro: nada de rede, nada de banco — o roteiro é só função de { dia, mes }.

import { anjosDoDiaMes, ANJOS } from './anjos.js';
import { calcularSigno } from './calculos.js';

export const SEGUNDOS_POR_BLOCO = 3.5;
export const INTRO_S = 3;
export const FECHO_S = 2.5;
export const DURACAO_COMENTARIO = INTRO_S + 2 * SEGUNDOS_POR_BLOCO + FECHO_S; // 12,5s
export const NOME_COMENTARIO = 'Respondendo comentário';
export const FECHO_COMENTARIO = 'Comenta o seu dia e o seu mês que a gente te diz o seu.';

const pad = (n) => String(n).padStart(2, '0');

/** "Nomeia do Anjo" ou "Nomeia1 ou Nomeia2 (depende da hora)" perto da fronteira. */
function textoDoAnjo(dia, mes) {
  const [g1, g2] = anjosDoDiaMes(dia, mes);
  if (!g2) return ANJOS[g1 - 1].nome;
  return `${ANJOS[g1 - 1].nome} ou ${ANJOS[g2 - 1].nome}, dependendo da hora exata`;
}

/**
 * Roteiro do dia a partir de { dia, mes } já extraídos (sem ano, sem autor).
 * @returns {{ dia: number, mes: number, titulo: string, blocos: Array<{rotulo:string, texto:string}>, fecho: string }}
 */
export function roteiroComentario(dia, mes) {
  const signo = calcularSigno(dia, mes);
  return {
    dia, mes,
    titulo: `Alguém comentou ${pad(dia)}/${pad(mes)} esse fim de semana.`,
    blocos: [
      { rotulo: 'Anjo da guarda', texto: textoDoAnjo(dia, mes) },
      { rotulo: 'Signo', texto: signo },
    ],
    fecho: FECHO_COMENTARIO,
  };
}

// ── Linha do tempo (o estado da tela no instante t) ────────────────────────

export const TEMPOS_COMENTARIO = {
  titulo: [0, INTRO_S],
  blocos: [INTRO_S, INTRO_S + 2 * SEGUNDOS_POR_BLOCO],
  fecho: [INTRO_S + 2 * SEGUNDOS_POR_BLOCO, DURACAO_COMENTARIO],
};

const limita = (x) => Math.min(1, Math.max(0, x));
const arred = (x) => Math.round(x * 1000) / 1000;
const TRANSICAO = 0.25;
function presenca(t, [ini, fim], { entra = true, sai = true } = {}) {
  if (t < ini || t > fim) return 0;
  const a = entra ? limita((t - ini) / TRANSICAO) : 1;
  const b = sai ? limita((fim - t) / TRANSICAO) : 1;
  return arred(Math.min(a, b));
}

/** O que a tela mostra em t: o título (fase 1), qual bloco está em foco (0/1, ou -1/2 fora) e o fecho (fase 3). */
export function cenaComentario(t) {
  const [b0] = TEMPOS_COMENTARIO.blocos;
  const bruto = Math.floor((t - b0) / SEGUNDOS_POR_BLOCO);
  const indice = t < b0 ? -1 : Math.min(1, bruto);
  const local = indice >= 0 ? limita(((t - b0) - indice * SEGUNDOS_POR_BLOCO) / SEGUNDOS_POR_BLOCO) : 0;
  return {
    titulo: presenca(t, TEMPOS_COMENTARIO.titulo),
    indice,
    entrada: arred(limita(local / 0.25)),
    saida: arred(limita((local - 0.85) / 0.15)),
    fecho: presenca(t, TEMPOS_COMENTARIO.fecho, { sai: false }),
  };
}

// ── Legenda do post ────────────────────────────────────────────────────────

const HASHTAGS_FIXAS = ['#anjodaguarda', '#numerologia', '#astrologia', '#autoconhecimento'];
export function hashtagsComentario() {
  return HASHTAGS_FIXAS;
}

/**
 * Legenda ({ gancho, texto[], hashtags[], chamada, pedeComentario }, o
 * formato de montarLegenda em lib/social.js). `pedeComentario: true` faz
 * `ctaDaLegenda` completar `chamada` com "O link vai no seu direct junto com
 * a resposta." (bot ligado) ou "Link na bio." (desligado) — a resposta de
 * verdade mora em lib/socialComentarios.js#respostaParaAnjoESignoDiaMes.
 */
export function legendaComentario(roteiro) {
  return {
    gancho: roteiro.titulo,
    texto: [
      `Nesse dia, quem nasce tem ${roteiro.blocos[0].texto} como anjo da guarda. E é signo de ${roteiro.blocos[1].texto}.`,
    ],
    hashtags: hashtagsComentario(),
    chamada: roteiro.fecho,
    pedeComentario: true,
  };
}
