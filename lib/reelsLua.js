// lib/reelsLua.js — o Reels "Lua Cheia/Nova" (dez/2026, chave
// SOCIAL_REELS_LUA=on; OVERLAY, não é dia fixo da semana). Toda vez que cair
// uma Lua Cheia ou Lua Nova de verdade (~2x por lunação), este Reels assume o
// lugar do que sairia naquele dia — qualquer formato, inclusive o rodízio
// fixo do Remotion depois de 15/02/2027. Curto, sem voz (só a trilha) e sem
// IA, no mesmo motor de Reels que já existe (mesmo molde do "Por dentro do
// seu mapa" e do "Cada número quando…").
//
//   0,0–2,0s    título: "Lua Cheia em Câncer" / "Lua Nova em Áries"
//   2,0–12,0s   os 4 elementos (Fogo, Terra, Ar, Água), 2,5s cada: o que essa
//               Lua pede de cada um
//   12,0–14,0s  "Seu mapa é grátis: link na bio." (FECHO_MAPA)
//
// Conteúdo: 2 fases (Cheia/Nova) × 4 elementos reagindo de forma genérica
// (REACAO_GENERICA, 8 linhas) — pro elemento que É o elemento do signo da Lua
// naquele dia (ELEMENTO_SIGNO, lib/arquetipoBase.js), a linha genérica dá
// lugar a uma variante "essa Lua já fala a sua língua" (FALA_A_LINGUA, 1 por
// fase). Sem previsão de evento, sem travessão, sem imagem negativa.
//
// Prioridade (combinada pelo chamador, lib/socialServidor.js, em
// `lua: luaLigada() && luaDeHojeAssumeOReels(data)`; `formatoDoReel` só
// recebe o booleano já resolvido, pra não importar nada daqui de volta):
// a Lua NUNCA passa na frente das séries do Remotion — nenhum dia de Remotion
// (quarta/sexta, DIAS_REMOTION) antes de FIM_ANIMAL_CHINES (Ano Pessoal até
// 20/01, Animal Chinês até 15/02) pode virar Lua, mesmo que caia um evento de
// verdade nesse dia; esse ciclo da Lua é simplesmente pulado (a próxima Lua
// Cheia/Nova vem em ~2 semanas). Fora disso (incluindo o rodízio fixo do
// Remotion pós-15/02), a Lua assume normalmente.
//
// Puro: nada de rede, nada de banco — o roteiro do dia é só função da data.

import { luaDoDia } from './social.js';
import { ELEMENTO_SIGNO } from './arquetipoBase.js';
import { DIAS_REMOTION } from './reelsInterativo.js';
import { FIM_ANIMAL_CHINES } from './reelsRemotion.js';
import { FECHO_MAPA } from './reelsMapa.js';

export const SEGUNDOS_POR_ELEMENTO = 2.5;
export const INTRO_S = 2;
export const FECHO_S = 2;
export const ORDEM_ELEMENTOS = ['Fogo', 'Terra', 'Ar', 'Água'];
export const DURACAO_LUA = INTRO_S + ORDEM_ELEMENTOS.length * SEGUNDOS_POR_ELEMENTO + FECHO_S; // 14s
export const FECHO_LUA = FECHO_MAPA; // "Seu mapa é grátis: link na bio."
export const NOME_LUA = 'Lua Cheia/Nova';

// "Pro Fogo, …" / "Pra Terra, …" (concordância de "pro"/"pra" com o artigo do elemento).
export const ARTIGO_ELEMENTO = { Fogo: 'Pro Fogo', Terra: 'Pra Terra', Ar: 'Pro Ar', Água: 'Pra Água' };

// 2 fases × 4 elementos: o que cada elemento é convidado a fazer com essa
// Lua. Cheia = culminação/expressão do que já estava em curso; Nova = começo/
// intenção. Frases já revisadas: sem gênero marcado, sem travessão, sem
// imagem negativa (nada de "se afogar/se perder/se afundar").
export const REACAO_GENERICA = {
  Cheia: {
    Fogo: 'desacelerar sem culpa',
    Terra: 'cuidar de quem está perto',
    Ar: 'sentir antes de explicar',
    Água: 'dizer em voz alta o que já é claro por dentro',
  },
  Nova: {
    Fogo: 'acender um começo pequeno, sem precisar de mais que isso',
    Terra: 'plantar uma rotina nova, sem pressa pra colher',
    Ar: 'escrever a intenção antes de falar dela',
    Água: 'sentir o que quer nascer, sem precisar nomear ainda',
  },
};

// Quando o elemento bate com o elemento do signo da Lua naquele dia, a linha
// genérica dá lugar a esta (uma por elemento × fase, pra cada elemento soar
// como ele mesmo quando é o especial — "sentir fundo" só faz sentido pra
// Água, por exemplo; não dá pra usar a mesma frase pros 4). Já é uma frase
// inteira (não leva "é hora de"/"de" na frente — ver `linhasDosElementos`).
export const FALA_A_LINGUA = {
  Cheia: {
    Fogo: 'essa Lua já fala a sua língua: brilhar não precisa de desculpa agora.',
    Terra: 'essa Lua já fala a sua língua: colher o que já estava maduro é o passo certo.',
    Ar: 'essa Lua já fala a sua língua: é hora da conversa que faltava.',
    Água: 'essa Lua já fala a sua língua: sentir fundo é natural agora.',
  },
  Nova: {
    Fogo: 'essa Lua já fala a sua língua: a faísca de hoje já é suficiente.',
    Terra: 'essa Lua já fala a sua língua: o primeiro tijolo já é suficiente.',
    Ar: 'essa Lua já fala a sua língua: a ideia de hoje merece virar palavra.',
    Água: 'essa Lua já fala a sua língua: o que você sente agora é a semente.',
  },
};

const faseCurta = (fase) => (fase === 'Lua Cheia' ? 'Cheia' : fase === 'Lua Nova' ? 'Nova' : null);

/**
 * A linha de um elemento. O 1º elemento genérico da lista (em `ORDEM_ELEMENTOS`)
 * recebe "é hora de X.", pra montar o início da frase; os genéricos seguintes
 * recebem só "de Y."; o elemento especial (fala a sua língua) é uma frase
 * inteira, em qualquer posição. Assim a frase sempre lê bem, não importa qual
 * dos 4 elementos for o especial do dia.
 */
function linhasDosElementos(fase, elementoEspecial) {
  let primeiroGenericoDito = false;
  return ORDEM_ELEMENTOS.map((elemento) => {
    if (elemento === elementoEspecial) return { elemento, texto: FALA_A_LINGUA[fase][elemento] };
    const reacao = REACAO_GENERICA[fase][elemento];
    const texto = primeiroGenericoDito ? `de ${reacao}.` : `é hora de ${reacao}.`;
    primeiroGenericoDito = true;
    return { elemento, texto };
  });
}

/**
 * Roteiro do dia, ou null se hoje não é dia exato de Lua Cheia/Nova (não
 * decide a prioridade — isso é `luaDeHojeAssumeOReels`).
 * @returns {{ fase: 'Cheia'|'Nova', signo: string, titulo: string, elementos: Array<{elemento, texto}>, fecho: string } | null}
 */
export function roteiroLua(dataISO) {
  const lua = luaDoDia(dataISO);
  const fase = faseCurta(lua.fase);
  if (!lua.diaDaFase || !fase) return null;
  const signo = lua.desde.signo;
  const elementoEspecial = ELEMENTO_SIGNO[signo] || null;
  return {
    fase,
    signo,
    elementoEspecial,
    titulo: `Lua ${fase === 'Cheia' ? 'Cheia' : 'Nova'} em ${signo}`,
    elementos: linhasDosElementos(fase, elementoEspecial),
    fecho: FECHO_LUA,
  };
}

/** Hoje é dia exato de Lua Cheia ou Lua Nova (sem decidir prioridade). */
export function luaCheiaOuNovaHoje(dataISO) {
  return roteiroLua(dataISO) != null;
}

const diaDaSemana = (dataISO) => new Date(`${dataISO}T12:00:00Z`).getUTCDay();

/**
 * A Lua pode assumir o Reels do dia? Não, se hoje for um dia de Remotion
 * (quarta/sexta) dentro da janela protegida das séries (Ano Pessoal até
 * 20/01/2027, Animal Chinês até 15/02/2027) — nesse período o dia é sempre do
 * Remotion, sem exceção. Fora disso (incluindo o rodízio fixo do Remotion
 * depois de 15/02), sim.
 */
export function luaPodeAssumir(dataISO) {
  const emDiaDeRemotionProtegido = DIAS_REMOTION.includes(diaDaSemana(dataISO)) && dataISO < FIM_ANIMAL_CHINES;
  return !emDiaDeRemotionProtegido;
}

/** A Lua assume o Reels de hoje: é dia exato de Cheia/Nova E não está numa quarta/sexta protegida pela série. */
export function luaDeHojeAssumeOReels(dataISO) {
  return luaCheiaOuNovaHoje(dataISO) && luaPodeAssumir(dataISO);
}

// ── Linha do tempo (o estado da tela no instante t) ────────────────────────

export const TEMPOS_LUA = {
  titulo: [0, INTRO_S],
  elementos: [INTRO_S, INTRO_S + ORDEM_ELEMENTOS.length * SEGUNDOS_POR_ELEMENTO],
  fecho: [INTRO_S + ORDEM_ELEMENTOS.length * SEGUNDOS_POR_ELEMENTO, DURACAO_LUA],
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

/** O que a tela mostra em t: o título (fase 1), qual elemento está em foco (0–3, ou -1/4 fora) e o fecho (fase 3). */
export function cenaLua(t) {
  const [e0] = TEMPOS_LUA.elementos;
  const bruto = Math.floor((t - e0) / SEGUNDOS_POR_ELEMENTO);
  const indice = t < e0 ? -1 : Math.min(ORDEM_ELEMENTOS.length - 1, bruto);
  const local = indice >= 0 ? limita(((t - e0) - indice * SEGUNDOS_POR_ELEMENTO) / SEGUNDOS_POR_ELEMENTO) : 0;
  return {
    titulo: presenca(t, TEMPOS_LUA.titulo),
    indice,
    entrada: arred(limita(local / 0.25)),
    saida: arred(limita((local - 0.85) / 0.15)),
    fecho: presenca(t, TEMPOS_LUA.fecho, { sai: false }),
  };
}

// ── Legenda do post ────────────────────────────────────────────────────────

const HASHTAGS_FIXAS = ['#luacheia', '#luanova', '#astrologia'];
const HASHTAG_POR_ELEMENTO = { Fogo: '#signosdefogo', Terra: '#signosdeterra', Ar: '#signosdear', Água: '#signosdeagua' };

/** 4 hashtags: as 3 fixas + a do elemento especial do dia. */
export function hashtagsLua(roteiro) {
  return [...HASHTAGS_FIXAS, HASHTAG_POR_ELEMENTO[roteiro.elementoEspecial] || '#astrologia'];
}

/**
 * Legenda ({ gancho, texto[], hashtags[], chamada }, o formato de montarLegenda).
 * Sem pedido de comentário — este formato não tem bot (não está em nenhuma
 * tabela de Reels interativos), então "Seu mapa é grátis: link na bio." vai
 * direto, como no "Por dentro do seu mapa".
 */
export function legendaLua(roteiro) {
  return {
    gancho: roteiro.titulo,
    texto: [
      `Pro Fogo, pra Terra, pro Ar e pra Água, essa Lua pede uma coisa diferente de cada um.`,
      roteiro.fecho,
    ],
    hashtags: hashtagsLua(roteiro),
    chamada: null,
  };
}
