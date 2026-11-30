// lib/youtubeTextos.js — título e descrição do Short do YouTube, gerados pela
// IA a partir do que o Reels do dia já fala (mesmo guia editorial da
// automação social). Geração mais simples que o post do Instagram
// (lib/socialIA.js): 1 chamada, sem rodada de revisão — é metadado de apoio
// (título/descrição), não o conteúdo principal do vídeo. Nunca lança: cai
// numa reserva (feita a partir da legenda que já existe) se a IA falhar ou
// devolver algo com problema.
//
// A chamada final não é "link na bio" (isso é do Instagram/TikTok,
// lib/socialEditorial.js): é "link no perfil", porque link em descrição de
// Short não é clicável no feed vertical (diferente de vídeo longo) — o link
// de verdade, com UTM, fica no perfil do canal (app/yt/route.js), igual ao
// /ig e ao /tt. Também sem "comenta que a gente te responde": não existe bot
// de comentário no YouTube.

import { chamarClaude } from './ia.js';
import { GUIA_EDITORIAL, problemasDoTexto } from './socialEditorial.js';

export const LIMITE_TITULO_YOUTUBE = 70; // pedido dela; sobra espaço pro " #shorts" fixo
const SUFIXO_TITULO = ' #shorts';
export const CTA_YOUTUBE = '✨ Faça seu Mapa grátis: link no perfil';

const SISTEMA = `${GUIA_EDITORIAL}

Agora você está escrevendo o TÍTULO e a DESCRIÇÃO de um YouTube Short (não o post do Instagram). Diferenças:
- Não escreva link nenhum: link em descrição de Short não é clicável. A chamada ("link no perfil") entra sozinha, depois do que você escrever.
- Não peça comentário nem prometa resposta: não existe bot de comentário no YouTube (diferente do Instagram).
- Responda só um JSON, sem texto antes ou depois: { "titulo": "…", "descricao": "…" }
- "titulo": até ${LIMITE_TITULO_YOUTUBE - SUFIXO_TITULO.length} caracteres, chamativo, sem aspas, sem "#shorts" (entra sozinho no final).
- "descricao": 2 linhas curtas sobre o que o vídeo fala hoje, sem link, sem hashtag, sem chamada (entram sozinhos depois).`;

function pedido(tema, resumo) {
  return `TEMA DE HOJE: ${tema}\n\nO QUE O VÍDEO FALA (use isso, não invente dado novo):\n${resumo}\n\nResponda só o JSON pedido.`;
}

/**
 * @param {{ tema: string, legenda: { gancho: string, texto?: string[] }, hashtags?: string[] }} args
 * @returns {Promise<{ titulo: string, descricao: string }>}
 */
export async function gerarTextoYoutubeShort({ tema, legenda, hashtags = ['#numerologia', '#astrologia'] }, { chamar = chamarClaude } = {}) {
  const resumo = [legenda?.gancho, ...(legenda?.texto || [])].filter(Boolean).join('\n');
  let base = null;
  try {
    const resp = await chamar(SISTEMA, pedido(tema, resumo), { maxTokens: 512 });
    const tit = String(resp?.titulo || '').trim();
    const desc = String(resp?.descricao || '').trim();
    if (tit && desc && tit.length <= LIMITE_TITULO_YOUTUBE && !problemasDoTexto(tit).length && !problemasDoTexto(desc).length) {
      base = { titulo: tit, descricao: desc };
    }
  } catch { /* cai na reserva abaixo */ }
  if (!base) base = { titulo: (legenda?.gancho || tema).slice(0, LIMITE_TITULO_YOUTUBE - SUFIXO_TITULO.length), descricao: legenda?.texto?.[0] || legenda?.gancho || tema };

  const titulo = `${base.titulo.slice(0, LIMITE_TITULO_YOUTUBE - SUFIXO_TITULO.length)}${SUFIXO_TITULO}`;
  const tresHashtags = [...hashtags.slice(0, 2), '#autoconhecimento'].join(' ');
  const descricao = `${base.descricao}\n\n${CTA_YOUTUBE}\n\n${tresHashtags}`;
  return { titulo, descricao };
}
