// lib/reveillon2027Conteudo.js — conteúdo especial de Réveillon (dez/2026):
// 1 carrossel de 7 telas + 1 Reel narrado, publicados uma vez cada (não é o
// rodízio diário). Texto fixo, escrito pela Bianca — não passa pela IA. Puro
// (sem rede, sem banco), testado em tests/reveillon2027Conteudo.test.js.
//
// Datas (sem formato interativo nelas, ver lib/reelsInterativo.js):
//   10/12/2026 (quinta)  Reel narrado
//   13/12/2026 (domingo) Carrossel
//   28/12/2026 (segunda) Story lembrete (sem a calculadora ainda ter sido usada)
//
// Emoji removido do texto que a Bianca mandou (👇 na legenda do carrossel e
// do Reel): proibido em todo post social, lib/socialEditorial.js#PROIBIDOS —
// avisado na entrega, não é uma troca silenciosa.
//
// Story com link: a API de Stories do Instagram não aceita figurinha de link
// (mesma limitação já documentada em lib/utmSocial.js) — o pedido de link é
// atendido como texto ("link na bio") na própria arte, não como link clicável
// de verdade.

import { CORES_ANO_PESSOAL } from './reveillon2027.js';
import { assinarImagem } from './social.js';
import { problemasDoPostSocial } from './socialEditorial.js';

// Nominal: só pra reaproveitar o esquema de assinatura de lib/social.js
// (assinarImagem/conferirAssinatura, que pedem uma "data"); este conteúdo
// não tem data de geração — é fixo.
const DATA_ASSINATURA = '2026-12-13';

/** URL assinada de uma arte do réveillon (rv1…rv7, storyrv). */
export function urlImagemReveillon(baseUrl, segredo, formato) {
  const t = assinarImagem({ data: DATA_ASSINATURA, formato }, segredo);
  return `${baseUrl}/api/social/imagem-reveillon/${formato}.jpg?t=${t}`;
}

export const DATA_REEL = '2026-12-10';
export const DATA_CARROSSEL = '2026-12-13';
export const DATA_STORY_LEMBRETE = '2026-12-28';

export const KICKER_CARROSSEL = 'Réveillon 2027';

/**
 * As 7 telas do carrossel. `titulo`+`texto` = texto normal; `anos` = lista de
 * Anos Pessoais pra tela da tabela de cores (telas 4 e 5).
 */
export const TELAS_CARROSSEL = [
  { titulo: 'A cor de 2027 e a sua cor pro réveillon', texto: 'Calculada pela sua data de nascimento.' },
  { titulo: '2027 é um Ano 11.', texto: '2+0+2+7 = 11. Ano mestre: intuição em alta e parcerias no centro. Cor do ano: prata.' },
  { titulo: 'Mas a sua cor vem do seu ano.', texto: 'Some o dia e o mês do seu nascimento + 2+0+2+7 e reduza até sobrar um número (11 e 22 ficam). Exemplo, 21/12: 2+1+1+2+2+0+2+7 = 17 → 8.' },
  { titulo: 'A cor de cada Ano Pessoal', anos: [1, 2, 3, 4, 5] },
  { titulo: 'A cor de cada Ano Pessoal', anos: [6, 7, 8, 9, 11, 22, 33] },
  { titulo: 'Não tem roupa dessa cor?', texto: 'Vale num detalhe: acessório, lingerie, vela, flor na mesa.' },
  { titulo: 'Salva e manda pra quem vai virar o ano com você.', texto: 'Calcule a sua cor no site: link na bio.' },
];

/** Legenda do carrossel — `semBio` troca "link na bio" por "link no perfil" (TikTok). */
export function legendaCarrossel({ semBio = false } = {}) {
  const linkFrase = semBio ? 'Calcule a sua no site: link no perfil.' : 'Calcule a sua no site: link na bio.';
  return [
    'Qual cor deu pra você?',
    '',
    'A cor do réveillon acompanha o tema do ano que você está começando. Faz a conta (tela 3), acha a sua cor e conta aqui embaixo.',
    '',
    linkFrase,
    '',
    '#reveillon2027 #numerologia #anopessoal',
  ].join('\n');
}

// ── Reel narrado (~25s) ─────────────────────────────────────────────────────
// Roteiro fixo (não gerado pela IA). Segmentado só pra narração (ElevenLabs
// grava em 1 trecho só; os `marcos` abaixo são usados pra trocar de cena na
// linha do tempo, por fração aproximada da fala, não por palavra exata — o
// texto não muda, então os cortes foram ajustados a mão ouvindo o roteiro).
export const ROTEIRO_REEL = 'Qual cor você vai usar na virada? Soma o dia e o mês em que você nasceu, mais dois, zero, dois, sete. Reduz até sobrar um número. Esse é o seu Ano Pessoal de 2027, e cada um tem a sua cor. E a cor do ano pra todo mundo? Prata. 2027 é um Ano 11. A calculadora tá no link.';

// Frações do tempo total (0–1) em que cada cena começa. A 1ª cena começa em 0.
export const CENAS_REEL = [
  { id: 'pergunta', inicio: 0 }, // "Qual cor você vai usar na virada?"
  { id: 'conta', inicio: 0.14 }, // soma o dia e o mês... reduz até sobrar um número
  { id: 'exemplo', inicio: 0.52 }, // 21/12 → 17 → 8 → vinho (exemplo fixo, mesma conta da tela 3)
  { id: 'ano', inicio: 0.72 }, // a cor do ano pra todo mundo: prata, Ano 11
  { id: 'tabela', inicio: 0.86 }, // a tabela inteira passando rápido
];
export const EXEMPLO_REEL = { data: '21/12', passos: '2+1+1+2+2+0+2+7', soma: 17, reduzido: 8 };

/** Legenda do Reel — `semBio` troca "link na bio" por "link no perfil" (TikTok); `semComenta` tira o pedido de comentário (sem bot de resposta). */
export function legendaReel({ semBio = false, semComenta = false } = {}) {
  const linkFrase = semBio ? 'A conta tá no vídeo, e a calculadora no link do perfil.' : 'A conta tá no vídeo, e a calculadora no link da bio.';
  const linhas = ['Qual a sua cor pra virada de 2027?', '', linkFrase];
  if (!semComenta) linhas.push('', 'Comenta a cor que deu pra você.');
  linhas.push('', '#reveillon2027 #anopessoal2027');
  return linhas.join('\n');
}

// ── Story lembrete (28/12) ──────────────────────────────────────────────────
export const STORY_LEMBRETE = {
  titulo: 'Ainda não sabe a sua cor da virada?',
  cta: 'Calcule: link na bio.',
};

export { CORES_ANO_PESSOAL };

// ── Conferência antes de publicar (dez/2026) ────────────────────────────────
// O carrossel saiu com "não é sorte, é intenção" porque este texto fixo não
// passava por nenhum detector. Agora cada publicação do Réveillon
// (lib/socialServidor.js) roda o mesmo detector dos posts sociais
// (problemasDoPostSocial) e, se achar algo, não publica e avisa por e-mail.

/** Todo texto que aparece numa peça do Réveillon: 'reel', 'carrossel' ou 'story'. */
export function textosDoReveillon(peca) {
  if (peca === 'reel') return [ROTEIRO_REEL, legendaReel(), legendaReel({ semBio: true, semComenta: true })];
  if (peca === 'carrossel') {
    const temas = TELAS_CARROSSEL.flatMap((t) => (t.anos || []).map((n) => CORES_ANO_PESSOAL[n]?.tema));
    return [KICKER_CARROSSEL, ...TELAS_CARROSSEL.flatMap((t) => [t.titulo, t.texto]), ...temas, legendaCarrossel(), legendaCarrossel({ semBio: true })];
  }
  if (peca === 'story') return [STORY_LEMBRETE.titulo, STORY_LEMBRETE.cta];
  return [];
}

/** Problemas do detector na peça (lista vazia = pode publicar). */
export function problemasDoReveillon(peca) {
  return [...new Set(textosDoReveillon(peca).filter(Boolean).flatMap((t) => problemasDoPostSocial(t)))];
}
