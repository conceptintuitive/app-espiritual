// lib/reelsNumerosSituacoes.js — o Reels semanal "Cada número quando…" (dez/2026,
// chave SOCIAL_REELS_NUMEROS_SITUACOES=on; segunda, no lugar do "numero" de
// sempre — Ache seu número). 27s, sem voz (só a trilha), no mesmo motor de
// Reels que já existe (página filmada quadro a quadro pelo GitHub Actions,
// mesmo molde do "Por dentro do seu mapa", lib/reelsMapa.js).
//
//   0,0–2,0s    título da situação da semana ("Cada número no grupo de
//               WhatsApp")
//   2,0–24,5s   os 9 números (1 a 9), 2,5s cada: número gigante + 1 frase
//               curta de como esse número reage na situação
//   24,5–27,0s  "Comenta o seu número."
//
// Banco de 6 situações (SITUACOES), uma por semana, rodízio determinístico
// pela semana (sem repetir antes de dar a volta no banco inteiro — mesma
// técnica de `escolherItemDoMapa` em lib/reelsMapa.js: não é o número ISO de
// semana do calendário, é só um contador de blocos de 7 dias desde a época,
// simples e já testado no site). Texto 100% fixo (sem IA): nada de gênero
// marcado nas frases (checado com problemasDoPostSocial em
// tests/reelsNumerosSituacoes.test.js).
//
// Puro: nada de rede, nada de banco — o roteiro do dia é só função da data.

import { semente } from './reelsInterativo.js';

export const SEGUNDOS_POR_NUMERO = 2.5;
export const INTRO_S = 2;
export const FECHO_S = 2.5;
export const DURACAO_NUMEROS_SITUACOES = INTRO_S + 9 * SEGUNDOS_POR_NUMERO + FECHO_S; // 27s
export const FECHO_NUMEROS_SITUACOES = 'Comenta o seu número.';
export const NOME_NUMEROS_SITUACOES = 'Cada número quando…';

// ── O banco de situações ────────────────────────────────────────────────────
// 9 frases por situação (números 1 a 9, nunca os mestres 11/22/33), já
// revisadas contra gênero marcado: nada de "sozinho/sozinha",
// "animado/animada", "é o/a primeiro/a a…" — sempre verbo em primeira ação,
// sem precisar de artigo/adjetivo concordando com a pessoa.
export const SITUACOES = [
  {
    slug: 'whatsapp',
    titulo: 'Cada número no grupo de WhatsApp',
    frases: [
      'Manda a mensagem decisiva e já parte pra próxima conversa.',
      'Pergunta "tá tudo bem?" assim que alguém some do grupo.',
      'Manda 10 áudios engraçados antes de alguém responder o primeiro.',
      'Organiza a votação, a planilha e o resumo do que ficou decidido.',
      'Muda de assunto três vezes antes do grupo decidir algo.',
      'Lembra o aniversário de todo mundo sem checar o calendário.',
      'Lê tudo, não comenta nada, manda uma mensagem só às 23h.',
      'Entra já com a solução pronta e resolve antes de alguém perguntar.',
      'Some do grupo por semanas e volta perguntando como todo mundo está.',
    ],
  },
  {
    slug: 'briga',
    titulo: 'Cada número depois de uma briga',
    frases: [
      'Manda a primeira mensagem, mesmo sem saber exatamente o que dizer.',
      'Passa a noite pensando em como consertar antes de agir.',
      'Transforma a mágoa numa piada pra aliviar o clima.',
      'Quer resolver com uma conversa com começo, meio e fim.',
      'Precisa de espaço antes de voltar a falar sobre o assunto.',
      'Já está cuidando do outro antes de cuidar de si.',
      'Se fecha em silêncio pra entender o que sentiu primeiro.',
      'Quer o acordo prático: o que muda a partir de agora.',
      'Perdoa rápido, mas carrega a lembrança por mais tempo.',
    ],
  },
  {
    slug: 'encontro',
    titulo: 'Cada número no primeiro encontro',
    frases: [
      'Escolhe o lugar, marca a hora e chega no horário.',
      'Pergunta sobre a vida do outro antes de falar da própria.',
      'Conta a história engraçada antes da entrada do prato principal.',
      'Já imagina como seria um segundo encontro, com plano.',
      'Sugere mudar de lugar no meio do encontro, só pra variar.',
      'Pergunta se o outro já comeu, se está confortável, se precisa de algo.',
      'Observa mais do que fala nos primeiros vinte minutos.',
      'Decide em cinco minutos se vale continuar a conversa.',
      'Sai do encontro já pensando em como ajudar o outro com algo.',
    ],
  },
  {
    slug: 'viagem',
    titulo: 'Cada número organizando uma viagem',
    frases: [
      'Decide o destino por conta própria e avisa o grupo depois.',
      'Pergunta a opinião de todo mundo antes de fechar qualquer coisa.',
      'Monta o roteiro mais pelo que parece divertido do que pelo que é prático.',
      'Chega com a planilha pronta um mês antes de todo mundo.',
      'Muda o itinerário pelo menos uma vez antes da viagem começar.',
      'Leva remédio, carregador extra e o número de todo mundo anotado.',
      'Pesquisa a história do lugar antes de pensar no passeio.',
      'Já sabe exatamente quanto vai custar e onde economizar.',
      'Escolhe o destino pensando em quem mais vai gostar daquilo.',
    ],
  },
  {
    slug: 'festa',
    titulo: 'Cada número na festa',
    frases: [
      'Chega, cumprimenta todo mundo rápido e já puxa o assunto.',
      'Passa a festa inteira de olho pra ninguém ficar sozinho num canto.',
      'Vira o centro da roda sem nem perceber como aconteceu.',
      'Ajuda a organizar e só relaxa depois que tudo está no lugar.',
      'Chega com energia e desaparece assim que a festa começa a esfriar.',
      'Pergunta se todo mundo já comeu antes de servir o próprio prato.',
      'Fica vinte minutos e já está pensando em ir embora.',
      'Fecha um plano pro próximo final de semana antes da festa acabar.',
      'Dança com todo mundo e termina a noite ouvindo a história de alguém.',
    ],
  },
  {
    slug: 'familia',
    titulo: 'Cada número no grupo da família',
    frases: [
      'Decide onde vai ser o Natal sem perguntar pra ninguém.',
      'Faz a ponte entre quem não se fala há meses.',
      'Conta a mesma piada de sempre e todo mundo ri de novo.',
      'Organiza quem leva o quê pra ceia com três semanas de antecedência.',
      'Chega depois que já começou e sai antes da sobremesa.',
      'Pergunta sobre a saúde de todo mundo antes de falar da própria.',
      'Observa a dinâmica da mesa toda sem dizer muita coisa.',
      'Paga a conta antes de alguém pedir a palavra.',
      'Sai mais cedo pra visitar quem não conseguiu ir.',
    ],
  },
];

const SEMANA_MS = 7 * 86400000;
/** Bloco de 7 dias desde a época (mesma técnica de escolherItemDoMapa). */
const semanaDe = (dataISO) => Math.floor(Date.parse(`${dataISO}T12:00:00Z`) / SEMANA_MS);

/** A situação da semana (segunda a domingo): rodízio determinístico, dá a volta no banco inteiro antes de repetir. */
export function situacaoDaSemana(dataISO) {
  const i = ((semanaDe(dataISO) % SITUACOES.length) + SITUACOES.length) % SITUACOES.length;
  return SITUACOES[i];
}

/**
 * Tudo que o vídeo mostra. Puro: dataISO decide a situação, nada mais.
 * @returns {{ situacao: {slug, titulo, frases}, numeros: Array<{numero:number, frase:string}>, fecho: string }}
 */
export function roteiroNumerosSituacoes(dataISO) {
  const situacao = situacaoDaSemana(dataISO);
  return {
    situacao,
    numeros: situacao.frases.map((frase, i) => ({ numero: i + 1, frase })),
    fecho: FECHO_NUMEROS_SITUACOES,
  };
}

// ── Linha do tempo (o estado da tela no instante t) ────────────────────────

export const TEMPOS_NUMEROS_SITUACOES = {
  titulo: [0, INTRO_S],
  numeros: [INTRO_S, INTRO_S + 9 * SEGUNDOS_POR_NUMERO],
  fecho: [INTRO_S + 9 * SEGUNDOS_POR_NUMERO, DURACAO_NUMEROS_SITUACOES],
};

const limita = (x) => Math.min(1, Math.max(0, x));
const arred = (x) => Math.round(x * 1000) / 1000;
const TRANSICAO = 0.25;
/** Opacidade de uma cena que entra e sai com fade de TRANSICAO. */
function presenca(t, [ini, fim], { entra = true, sai = true } = {}) {
  if (t < ini || t > fim) return 0;
  const a = entra ? limita((t - ini) / TRANSICAO) : 1;
  const b = sai ? limita((fim - t) / TRANSICAO) : 1;
  return arred(Math.min(a, b));
}

/**
 * O que a tela mostra em t: o título (fase 1), qual número está em foco
 * (0–8, ou -1 antes de começar / 9 depois do último) e o fecho (fase 3).
 */
export function cenaNumerosSituacoes(t) {
  const [n0] = TEMPOS_NUMEROS_SITUACOES.numeros;
  const bruto = Math.floor((t - n0) / SEGUNDOS_POR_NUMERO);
  const indice = t < n0 ? -1 : Math.min(8, bruto);
  const local = indice >= 0 ? limita(((t - n0) - indice * SEGUNDOS_POR_NUMERO) / SEGUNDOS_POR_NUMERO) : 0;
  return {
    titulo: presenca(t, TEMPOS_NUMEROS_SITUACOES.titulo),
    indice,
    entrada: arred(limita(local / 0.25)), // cada número entra deslizando/subindo
    saida: arred(limita((local - 0.85) / 0.15)), // sai um pouco antes do próximo
    fecho: presenca(t, TEMPOS_NUMEROS_SITUACOES.fecho, { sai: false }),
  };
}

// ── Legenda do post ────────────────────────────────────────────────────────

const HASHTAGS_FIXAS = ['#numerologia', '#numerodevida'];
const HASHTAG_POR_SITUACAO = {
  whatsapp: '#grupodewhatsapp', briga: '#relacionamentos', encontro: '#primeiroencontro',
  viagem: '#viagem', festa: '#festa', familia: '#familia',
};
/** 3 a 4 hashtags: as fixas de numerologia + a da situação + 1 do rodízio geral. */
export function hashtagsNumerosSituacoes(situacao) {
  const rodizio = ['#autoconhecimento', '#caminhodevida', '#humor'];
  const k = semente(`tags:numerosSituacoes:${situacao.slug}`);
  return [...HASHTAGS_FIXAS, HASHTAG_POR_SITUACAO[situacao.slug] || '#autoconhecimento', rodizio[k % rodizio.length]];
}

/** A frase do tema antes do "Comenta MAPA"/"Link na bio" que o montarLegenda acrescenta. */
export const CHAMADA_NUMEROS_SITUACOES = 'Quer saber o seu número de vida de verdade? Ele sai no mapa grátis, pela sua data completa.';

/**
 * Legenda ({ gancho, texto[], hashtags[], chamada }, o formato de montarLegenda).
 * Sem pedeComentario/promessa de resposta — "Comenta o seu número." aqui é
 * engajamento, igual ao "Comenta qual você pegou." da pausa sem o bot; este
 * formato não está em social_reels_interativos, então não tem bot de direct.
 */
export function legendaNumerosSituacoes(roteiro) {
  return {
    gancho: roteiro.situacao.titulo,
    texto: [
      'Os 9 números reagem diferente nessa situação. É só ler e comentar o que é você.',
      roteiro.fecho,
    ],
    hashtags: hashtagsNumerosSituacoes(roteiro.situacao),
    chamada: CHAMADA_NUMEROS_SITUACOES,
  };
}
