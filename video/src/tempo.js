// Tempo do Reels em Remotion: puro, sem React (testado em tests/videoTempo.test.js).
// Recebe as palavras no formato que o site já guarda pro narrado
// (lib/elevenlabs.js → palavrasDoAlinhamento: [{ texto, ini, fim }], em segundos,
// tiradas do endpoint /with-timestamps do ElevenLabs).

export const FPS = 30;
export const LARGURA = 1080;
export const ALTURA = 1920;
export const DURACAO_MIN = 12;
export const DURACAO_MAX = 20;
// nunca mais que isso com a mesma composição (além do zoom do fundo)
export const MAX_SEM_MUDAR = 2;
// alvo de cada corte quando uma cena longa é dividida (1,5 a 2s)
export const ALVO_CORTE = 1.7;

/** Duração do vídeo: fim da última palavra + respiro, entre 12 e 20s, em quadros inteiros. */
export function duracaoDoVideo(palavras, { respiro = 0.6 } = {}) {
  const fim = palavras?.length ? Number(palavras[palavras.length - 1].fim) || 0 : 0;
  const s = Math.min(DURACAO_MAX, Math.max(DURACAO_MIN, fim + respiro));
  return Math.ceil(s * FPS) / FPS;
}

const fimDeFrase = (texto) => /[.!?…]$/.test(texto);
const pausaLeve = (texto) => /[,;:]$/.test(texto);

/**
 * Blocos da legenda: até `max` palavras, quebrando em fim de frase sempre e em
 * vírgula quando o bloco já tem 2+ palavras. Cada bloco: { ini, fim, de, ate }
 * (índices das palavras, `ate` exclusivo).
 */
export function blocosDaLegenda(palavras, max = 4) {
  const blocos = [];
  let de = 0;
  for (let i = 0; i < palavras.length; i++) {
    const n = i - de + 1;
    const t = String(palavras[i].texto || '');
    if (n >= max || fimDeFrase(t) || (pausaLeve(t) && n >= 2) || i === palavras.length - 1) {
      blocos.push({ de, ate: i + 1, ini: palavras[de].ini, fim: palavras[i].fim });
      de = i + 1;
    }
  }
  return blocos;
}

/**
 * Qual bloco aparece no instante t e qual palavra está sendo falada.
 * Antes da primeira palavra (frame 0), já mostra o 1º bloco inteiro: o
 * gancho tem que estar na tela desde o primeiro quadro. Entre dois blocos,
 * fica o anterior até o próximo começar.
 */
export function legendaNoTempo(blocos, palavras, t) {
  if (!blocos.length) return { bloco: -1, palavra: -1 };
  let b = 0;
  for (let k = 0; k < blocos.length; k++) if (t >= blocos[k].ini) b = k;
  let palavra = -1;
  for (let i = blocos[b].de; i < blocos[b].ate; i++) if (t >= palavras[i].ini) palavra = i;
  return { bloco: b, palavra };
}

/**
 * Divide as cenas longas em cortes de ~1,5–2s: a mesma cena volta com outro
 * enquadramento (`variante` 1, 2…), um corte seco a mais. Assim nenhuma
 * composição fica mais que MAX_SEM_MUDAR na tela. Cada item ganha:
 *   variante (0 = entrada da cena), sub (true nos cortes extras),
 *   inicioDaCena (pra o zoom contínuo do número não recomeçar no corte).
 */
export function cenasComRitmo(cenas, duracao, { max = MAX_SEM_MUDAR, alvo = ALVO_CORTE } = {}) {
  const ord = [...cenas].map((c) => ({ ...c, ini: Number(c.ini) || 0 })).sort((a, b) => a.ini - b.ini);
  const saida = [];
  ord.forEach((c, i) => {
    const fim = i + 1 < ord.length ? ord[i + 1].ini : duracao;
    const vao = fim - c.ini;
    const n = vao > max ? Math.ceil(vao / alvo) : 1;
    for (let k = 0; k < n; k++) {
      saida.push({ ...c, ini: +(c.ini + (vao * k) / n).toFixed(3), variante: k, sub: k > 0, inicioDaCena: c.ini, fimDaCena: fim });
    }
  });
  return saida;
}

/** A cena (elemento grande) no instante t: a última com ini <= t. */
export function cenaNoTempo(cenas, t) {
  let k = 0;
  for (let i = 0; i < cenas.length; i++) if (t >= cenas[i].ini) k = i;
  return k;
}

/**
 * Pulsos de luz onde a próxima troca demora mais que `max` (sobra da 1ª
 * versão; com cenasComRitmo, só aparece em vídeo sem cenas).
 * Devolve [{ t, tipo: 'cena'|'pulso' }].
 */
export function batidas(cenas, duracao, max = MAX_SEM_MUDAR) {
  const trocas = cenas.map((c) => Number(c.ini) || 0).filter((t) => t > 0 && t < duracao).sort((a, b) => a - b);
  const marcos = [0, ...trocas, duracao];
  const saida = trocas.map((t) => ({ t, tipo: 'cena' }));
  for (let i = 0; i < marcos.length - 1; i++) {
    const vao = marcos[i + 1] - marcos[i];
    const n = Math.ceil(vao / max) - 1;
    for (let k = 1; k <= n; k++) saida.push({ t: +(marcos[i] + (vao * k) / (n + 1)).toFixed(3), tipo: 'pulso' });
  }
  return saida.sort((a, b) => a.t - b.t);
}

/** Maior intervalo sem mudança (pra conferir a regra dos 2s). */
export function maiorVao(lista, duracao) {
  const ts = [0, ...lista.map((b) => b.t), duracao].sort((a, b) => a - b);
  let maior = 0;
  for (let i = 1; i < ts.length; i++) maior = Math.max(maior, ts[i] - ts[i - 1]);
  return maior;
}

/**
 * Movimento do fundo que fecha o ciclo: no último quadro volta exatamente ao
 * primeiro (o Reels emenda em loop). Zoom 100→112→100% e giro de ±5°.
 */
export function movimentoDoFundo(t, duracao) {
  const fase = (2 * Math.PI * t) / duracao;
  return { escala: 1.06 - 0.06 * Math.cos(fase), giro: 5 * Math.sin(fase) };
}
