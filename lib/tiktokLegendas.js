// lib/tiktokLegendas.js — a legenda do TikTok, separada da do Instagram
// (dez/2026). O post vai pra caixa de entrada do TikTok e lá a legenda não
// vai junto (regra do TikTok): a Bianca cola à mão, copiando de
// /admin/tiktok. Puro (sem rede, sem banco), testado em
// tests/tiktokLegendas.test.js.
//
// Sem IA e nada inventado: tudo sai do que o post do dia já tem.
//   carrossel  a legenda do Instagram do dia (social_conteudos.conteudo,
//              gerada e revisada pela IA) com "link no perfil" e as hashtags
//              do TikTok
//   carta      as 3 cartas do vídeo (cartasDoDia) com o significado de
//              lib/tarotReflexao.js (central) e 1 das 3 perguntas de reflexão
//              (sorteada pela data, sempre a mesma no dia)
//   pausa,     o mesmo roteiro do vídeo (roteiroInterativo), com a lista que
//   numero,    aparece na tela
//   frase
//   narrado    a legenda do roteiro (social_reels_narrados.roteiro.legenda)
//   remotion   a legenda do TikTok do roteiro (social_reels_remotion, curta + pergunta)
//   card       a do carrossel (o card de 9s usa a legenda do carrossel no
//              Instagram também)
//   mapa       a do "Por dentro do seu mapa" (legendaMapa de lib/reelsMapa.js,
//              com a contagem real de mapas), passada pronta em fontes.mapa
//
// No TikTok a chamada é "<frase do tema> Link no perfil." (ctaTikTok; sem a
// frase, CTA_PERFIL), nunca "link na bio" nem "Comenta MAPA" (não há bot de
// direct lá), e no máximo 5 hashtags (MAX_HASHTAGS_TIKTOK): as do post, que já
// são do tema e rodam por dia, completadas com as do nicho só se faltarem.
// Guardado em social_conteudos.tiktok_legendas (migração 0043) por
// garantirLegendasTikTok (lib/socialServidor.js).

import { cartasDoDia, roteiroInterativo, semente, CTA_PERFIL, NOME_FORMATO, hashtagsDoInterativo, CHAMADA_INTERATIVO } from './reelsInterativo.js';
import { REFLEXAO_ARCANOS } from './tarotReflexao.js';
import {
  problemasDoTexto, problemasDeGeneroSocial, problemasDeTravessaoSocial, problemasDeCertezaSocial, acharContrasteSocial,
} from './socialEditorial.js';

/** Sobe quando o formato das legendas muda: as guardadas com versão antiga são refeitas. */
export const VERSAO_LEGENDAS_TIKTOK = 3; // 2 (dez/2026): chamada do tema + hashtags do post sem bloco fixo; 3: versão sem bot nos temas que pedem comentário (conteudo.tiktok)
export const MAX_HASHTAGS_TIKTOK = 5;

// Hashtags do vídeo por formato: o "Por dentro do seu mapa" usa estas pra
// completar as do item; os interativos rodam por dia (hashtagsDoInterativo),
// a carta com o #pickacard do TikTok na frente.
export const HASHTAGS_TIKTOK_VIDEO = {
  carta: ['#tarot', '#escolhaumacarta', '#pickacard', '#tarotdodia', '#autoconhecimento'],
  numero: ['#numerologia', '#numerodevida', '#caminhodevida', '#autoconhecimento'],
  pausa: ['#pausaovideo', '#energiadodia', '#autoconhecimento'],
  frase: ['#frasedodia', '#reflexao', '#autoconhecimento'],
  mapa: ['#mapaastral', '#numerologia', '#signos', '#autoconhecimento'],
};

// Hashtags do tema (TEMAS de lib/social.js; repetidas aqui pra este arquivo
// não importar o lib/social.js inteiro) + as do nicho no TikTok.
const HASHTAGS_DO_TEMA = {
  numero: ['#numerodevida', '#caminhodevida'],
  ponto_cego: ['#zodiaco', '#sombra'],
  mente: ['#psicologia', '#neurociencia'],
  compat: ['#compatibilidade', '#relacionamento'],
  pensador: ['#desenvolvimentopessoal', '#filosofia'],
  comenta_ano: ['#anopessoal2027', '#numerologia'],
  comenta_psico: ['#psicomatriz', '#numerologia'],
  semana: ['#luadodia', '#kinmaia'],
  carta: ['#tarot', '#escolhaumacarta'],
  acha_numero: ['#numerologia', '#numerodevida'],
};
const NICHO_DO_TEMA = {
  numero: ['#numerologia', '#autoconhecimento'],
  ponto_cego: ['#signos', '#astrologia'],
  mente: ['#autoconhecimento'],
  compat: ['#signos', '#astrologia'],
  pensador: ['#autoconhecimento'],
  comenta_ano: ['#autoconhecimento'],
  comenta_psico: ['#autoconhecimento'],
  semana: ['#astrologia', '#autoconhecimento'],
  carta: ['#tarotdodia', '#autoconhecimento'],
  acha_numero: ['#caminhodevida', '#autoconhecimento'],
};

/**
 * Hashtags do post no TikTok: as do próprio post (3 a 5 do tema, em rodízio,
 * desde dez/2026) e, só quando vierem menos de 3 (conteúdo antigo), as do
 * tema e do nicho pra completar.
 */
function tagsDoPost(proprias, tema) {
  const base = hashtagsTikTok(proprias || []);
  return base.length >= 3 ? base : hashtagsTikTok(base, HASHTAGS_DO_TEMA[tema] || [], NICHO_DO_TEMA[tema] || ['#autoconhecimento']);
}

/** A chamada final: a frase do tema + "Link no perfil." (sem frase, a de sempre). */
export const ctaTikTok = (chamada) => (String(chamada || '').trim() ? `${String(chamada).trim()} Link no perfil.` : CTA_PERFIL);

/** Junta as listas na ordem, sem repetir, só hashtag válida, no máximo 5. */
export function hashtagsTikTok(...listas) {
  const out = [];
  for (const tag of listas.flat()) {
    const t = String(tag || '').trim().toLowerCase();
    if (/^#[a-z0-9]+$/.test(t) && !out.includes(t)) out.push(t);
  }
  return out.slice(0, MAX_HASHTAGS_TIKTOK);
}

/** "link na bio" → "link no perfil" (o termo do TikTok). */
export const paraTikTok = (s) => String(s || '').replace(/\blink na bio\b/gi, 'link no perfil').trim();

/** Blocos separados por linha em branco; bloco = string ou lista de linhas. */
function juntar(blocos) {
  return blocos
    .map((b) => (Array.isArray(b) ? b.map(paraTikTok).filter(Boolean).join('\n') : paraTikTok(b)))
    .filter(Boolean)
    .join('\n\n');
}

// Lá não tem bot de comentários: nada que prometa resposta ou direct. Pega a
// promessa ("a gente te responde", "a resposta vem…", "Comenta … que a gente
// …"), o direct e o "Comenta MAPA". Pedir comentário sem prometer resposta
// ("Comenta qual você escolheu.") pode.
export const MENCIONA_BOT = [
  /\ba gente (?:te )?respond/i,
  /\bte respond/i,
  /\bresposta vem\b/i,
  /\bdirect\b/i,
  /\bcomenta mapa\b/i,
  /\ba gente te manda\b/i,
  /\bcomenta\b[^.!?]*\bque a gente\b/i,
];
export const mencionaBot = (s) => MENCIONA_BOT.some((r) => r.test(String(s || '')));

/**
 * Legenda do carrossel do dia (e do card de 9s, que usa o mesmo texto). Nos
 * temas que pedem comentário, a base é a versão sem o bot (`conteudo.tiktok`,
 * versaoTikTok em lib/social.js); nos outros, a do Instagram.
 */
export function legendaTikTokCarrossel({ conteudo, tema }) {
  const leg = conteudo?.tiktok?.legenda || conteudo?.legenda;
  if (!leg?.gancho) return null;
  return juntar([leg.gancho, leg.texto || [], ctaTikTok(leg.chamada), tagsDoPost(leg.hashtags, tema).join(' ')]);
}

/** A pergunta de reflexão da carta no dia (1 das 3, sempre a mesma na mesma data). */
export const perguntaDoDia = (dataISO, id, perguntas) => perguntas[semente(`pergunta:${dataISO}:${id}`) % perguntas.length];

/** "Escolhe uma carta": as 3 cartas com o significado de tarotReflexao e a pergunta de reflexão. */
export function legendaTikTokCarta(dataISO, { arcanos, reflexao = REFLEXAO_ARCANOS }) {
  const cartas = cartasDoDia(dataISO, arcanos).map((c) => {
    const r = reflexao[c.id];
    if (!r) throw new Error(`carta ${c.id} (${c.nome}) sem texto em lib/tarotReflexao.js`);
    return [`Carta ${c.posicao}: ${c.nome}`, r.central, `Pra refletir: ${perguntaDoDia(dataISO, c.id, r.perguntas)}`];
  });
  const tags = hashtagsTikTok(['#pickacard'], hashtagsDoInterativo({ formato: 'carta', cena: { cartas: cartasDoDia(dataISO, arcanos).map((c) => c.id) } }));
  return juntar([
    'Escolhe uma carta: 1, 2 ou 3. Vai na primeira que te chamou e só depois lê a sua aqui embaixo.',
    ...cartas,
    'Comenta qual você escolheu.',
    ctaTikTok(CHAMADA_INTERATIVO.carta),
    tags.join(' '),
  ]);
}

/** Legenda do vídeo num formato, ou null quando falta o dado (narrado sem roteiro). */
export function legendaTikTokVideo({ data, formato, conteudo, tema, roteiroNarrado = null, temaNarrado = null, fontes }) {
  if (formato === 'card') return legendaTikTokCarrossel({ conteudo, tema });
  if (formato === 'narrado') {
    const leg = roteiroNarrado?.legenda;
    if (!leg?.gancho) return null;
    return juntar([leg.gancho, leg.texto || [], ctaTikTok(roteiroNarrado.chamada), tagsDoPost(roteiroNarrado.hashtags, temaNarrado).join(' ')]);
  }
  if (formato === 'carta') return legendaTikTokCarta(data, fontes);
  // Reels em Remotion (Fase 2): a legenda curta do roteiro, já com a pergunta e as hashtags
  if (formato === 'remotion') return fontes?.remotion?.legenda || null;
  if (formato === 'mapa') {
    // fontes.mapa = { legenda } (legendaMapa); sem ela (item da semana ainda não calculado), null
    const leg = fontes?.mapa?.legenda;
    if (!leg?.gancho) return null;
    return juntar([leg.gancho, (leg.texto || []).map(paraTikTok), ctaTikTok(leg.chamada), hashtagsTikTok(leg.hashtags || [], HASHTAGS_TIKTOK_VIDEO.mapa).join(' ')]);
  }
  const r = roteiroInterativo(data, formato, fontes);
  if (formato === 'pausa') {
    return juntar([
      'Pausa o vídeo na frase que te chamar.',
      `São ${r.cena.mensagens.length} práticas pra hoje, tiradas do Seu Dia. A que você pegou é a sua: faz antes de dormir.`,
      r.cena.mensagens.map((m) => `- ${m}`),
      'Comenta qual você pegou.',
      ctaTikTok(CHAMADA_INTERATIVO.pausa),
      hashtagsDoInterativo(r).join(' '),
    ]);
  }
  if (formato === 'numero') {
    const { dia, numero, passos } = r.cena.exemplo;
    const conta = passos.map(([de, soma]) => `${String(de).split('').join(' + ')} = ${soma}`).join(' → ');
    return juntar([
      'Acha o seu número em 5 segundos.',
      `Soma os algarismos do dia em que você nasceu até sobrar um só. Exemplo, dia ${dia}: ${conta}. Número ${numero}.`,
      r.cena.numeros.map((x) => `${x.numero}: ${x.curta}.`),
      'Comenta o seu número.',
      ctaTikTok(CHAMADA_INTERATIVO.numero),
      hashtagsDoInterativo(r).join(' '),
    ]);
  }
  if (formato === 'frase') {
    // crédito sem o travessão do card ("— Autor, Livro" → "Autor, Livro.")
    const credito = String(r.cena.credito || '').replace(/^\s*[—–]\s*/, '').replace(/[.\s]*$/, '.');
    return juntar([[`“${r.cena.frase}”`, credito], r.cena.hoje, ctaTikTok(CHAMADA_INTERATIVO.frase), hashtagsDoInterativo(r).join(' ')]);
  }
  throw new Error(`formato de vídeo desconhecido: ${formato}`);
}

/**
 * O formato que o Reels do dia deve ter, pelas chaves (o mesmo caminho de
 * trabalhoDoReels em lib/socialServidor.js): interativo → narrado → card.
 * `formatoDoReel` = formatoDoReel(data, { frase }) de lib/reelsInterativo.js.
 */
export function formatoPrevistoDoVideo(formatoDoReel, { interativo = false, narrado = false, frase = false } = {}) {
  if (formatoDoReel === 'mapa') return 'mapa'; // formatoDoReel só devolve 'mapa' com a chave ligada
  if (formatoDoReel === 'remotion') return 'remotion'; // idem, com SOCIAL_REELS_REMOTION
  if (formatoDoReel === 'frase' && frase) return 'frase';
  if (['carta', 'pausa', 'numero'].includes(formatoDoReel) && interativo) return formatoDoReel;
  return narrado || interativo ? 'narrado' : 'card';
}

/** Os formatos de vídeo que nunca vão pro TikTok (pedem o bot de comentário do Instagram; ver publicarReelsDoArquivo). */
export const VIDEO_FORA_DO_TIKTOK = ['pausa', 'numero'];

/**
 * As legendas do dia, completando as que faltam nas guardadas (guardada =
 * não muda; só a versão do conteúdo ou do formato das legendas manda refazer).
 * @returns {{ legendas: object, mudou: boolean }}
 */
export function legendasTikTokDoDia({
  data, conteudo, tema, versaoConteudo = '', roteiroNarrado = null, temaNarrado = null,
  formatoPrevisto, formatoReal = null, fontes, guardadas = null, agora = new Date(),
}) {
  const base = guardadas?.versao === VERSAO_LEGENDAS_TIKTOK && guardadas.versao_conteudo === (versaoConteudo || '') ? guardadas : null;
  // "Por dentro do seu mapa": o item da semana (numero:7, signo:Câncer) pode
  // ter mudado desde a legenda guardada (dia da série gerado depois): refaz
  const mapaItem = fontes?.mapa?.item || null;
  const legendas = {
    versao: VERSAO_LEGENDAS_TIKTOK,
    versao_conteudo: versaoConteudo || '',
    gerado_em: base?.gerado_em || new Date(agora).toISOString(),
    carrossel: base?.carrossel || legendaTikTokCarrossel({ conteudo, tema }),
    video: { ...(base?.video || {}) },
    ...((mapaItem || base?.mapa_item) && { mapa_item: mapaItem || base.mapa_item }),
    formato_previsto: formatoPrevisto || base?.formato_previsto || 'card',
    formato_real: formatoReal || base?.formato_real || null,
  };
  if (mapaItem && base?.mapa_item !== mapaItem) delete legendas.video.mapa;
  const formatos = [...new Set([legendas.formato_previsto, legendas.formato_real, 'card', roteiroNarrado ? 'narrado' : null].filter(Boolean))];
  for (const f of formatos) {
    if (legendas.video[f]) continue;
    const t = legendaTikTokVideo({ data, formato: f, conteudo, tema, roteiroNarrado, temaNarrado, fontes });
    if (t) legendas.video[f] = t;
  }
  const semData = (l) => (l ? JSON.stringify({ ...l, gerado_em: null }) : '');
  return { legendas, mudou: !guardadas || semData(guardadas) !== semData(legendas) };
}

/** O que mostrar no /admin/tiktok: formato do vídeo (o que saiu, senão o previsto) e o texto. */
export function videoDoDia(legendas, formatoPublicado = null) {
  const formato = formatoPublicado || legendas?.formato_real || legendas?.formato_previsto || 'card';
  return {
    formato,
    nome: NOME_FORMATO[formato] || (formato === 'card' ? 'Card de 9s' : formato),
    texto: legendas?.video?.[formato] || legendas?.video?.card || legendas?.carrossel || null,
    vaiProTikTok: !VIDEO_FORA_DO_TIKTOK.includes(formato),
  };
}

/** Regras da marca na legenda pronta (as mesmas do post social) + limite de hashtags. */
export function problemasDaLegendaTikTok(texto) {
  const t = String(texto || '');
  const corpo = t.replace(/#[a-z0-9]+/gi, '');
  const tags = t.match(/#[a-z0-9]+/gi) || [];
  // citação literal entre aspas (a frase do dia, de lib/frases.js) é do autor,
  // não texto nosso: fica fora da checagem de contraste
  const semCitacao = corpo.replace(/“[^”]*”/g, '“”');
  return [
    ...problemasDoTexto(corpo), ...problemasDeGeneroSocial(corpo), ...problemasDeTravessaoSocial(corpo), ...problemasDeCertezaSocial(corpo),
    ...acharContrasteSocial(semCitacao).map((x) => `contraste por negação: "${x}"`),
    ...(tags.length > MAX_HASHTAGS_TIKTOK ? [`${tags.length} hashtags (máximo ${MAX_HASHTAGS_TIKTOK})`] : []),
    ...(/\blink na bio\b/i.test(corpo) ? ['"link na bio" (no TikTok é "link no perfil")'] : []),
    ...(mencionaBot(corpo) ? ['fala do bot de comentários ("a gente te responde", "direct", "Comenta MAPA"): no TikTok não tem bot'] : []),
  ];
}
