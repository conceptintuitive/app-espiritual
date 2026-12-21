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

// Palavras que não podem ficar penduradas no fim de um bloco da legenda
// (artigo, preposição, contração, conjunção): "responde no" | "dia seguinte?" não.
export const PALAVRAS_DE_LIGACAO = new Set(['a', 'o', 'as', 'os', 'um', 'uma', 'uns', 'umas', 'de', 'do', 'da', 'dos', 'das', 'em', 'no', 'na', 'nos', 'nas', 'num', 'numa', 'ao', 'aos', 'à', 'às', 'por', 'pelo', 'pela', 'pelos', 'pelas', 'pra', 'pro', 'pras', 'pros', 'para', 'com', 'sem', 'sobre', 'até', 'entre', 'e', 'ou', 'mas', 'que', 'se', 'nem', 'quem', 'é']);
const limpa = (texto) => String(texto || '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
// Palavras que abrem uma ideia: bom lugar pra começar o bloco seguinte
const ABRE_IDEIA = new Set(['antes', 'depois', 'quando', 'porque', 'como', 'enquanto', 'mesmo']);
export const abreIdeia = (texto) => PALAVRAS_DE_LIGACAO.has(limpa(texto)) || ABRE_IDEIA.has(limpa(texto));
export const ehLigacao = (texto) => PALAVRAS_DE_LIGACAO.has(limpa(texto)) && !/[.!?…,;:]$/.test(String(texto));

/**
 * Blocos da legenda, por ideia: primeiro corta em fim de frase (e em vírgula
 * quando os dois lados têm 2+ palavras); cada ideia com mais de `max` palavras
 * vira pedaços de tamanho parecido, e o corte nunca deixa artigo, preposição ou
 * conjunção no fim do bloco (anda o corte pra perto, de preferência logo antes
 * de uma palavra de ligação, que abre o bloco seguinte).
 * Cada bloco: { ini, fim, de, ate } (índices das palavras, `ate` exclusivo).
 */
export function blocosDaLegenda(palavras, max = 4) {
  const ideias = [];
  let de = 0;
  for (let i = 0; i < palavras.length; i++) {
    const t = String(palavras[i].texto || '');
    const fim = i === palavras.length - 1;
    const virgula = pausaLeve(t) && i - de + 1 >= 2 && palavras.length - i - 1 >= 2;
    if (fim || fimDeFrase(t) || virgula) { ideias.push([de, i + 1]); de = i + 1; }
  }
  const blocos = [];
  for (const [a, b] of ideias) {
    const n = b - a;
    const k = n <= max + 1 ? 1 : Math.ceil(n / max);
    const cortes = [a];
    for (let j = 1; j < k; j++) {
      const alvo = a + Math.round((j * n) / k);
      const valido = (x) => x > cortes[cortes.length - 1] + 1 && x < b && !ehLigacao(palavras[x - 1].texto);
      // melhor corte perto do alvo: nunca com ligação no fim; de preferência
      // logo antes de uma ligação (o próximo bloco começa a ideia: "| de número…")
      const ant = cortes[cortes.length - 1];
      const nota = (x) => Math.abs(x - alvo) - (abreIdeia(palavras[x].texto) ? 1.2 : 0) + (x - ant < 3 ? 0.6 : 0) + (b - x < 2 ? 0.6 : 0);
      // empate: o corte mais cedo ("Isso tem cara | de número de vida 7.")
      const c = [alvo - 1, alvo, alvo + 1, alvo + 2].filter(valido).sort((x, y) => nota(x) - nota(y) || x - y)[0] ?? alvo;
      cortes.push(c);
    }
    cortes.push(b);
    for (let j = 0; j < cortes.length - 1; j++) {
      const [x, y] = [cortes[j], cortes[j + 1]];
      if (y > x) blocos.push({ de: x, ate: y, ini: palavras[x].ini, fim: palavras[y - 1].fim });
    }
  }
  return blocos;
}

/**
 * Linhas de um bloco da legenda. Cabe numa linha: uma só. Não cabe: 2 linhas
 * equilibradas, e a última nunca fica com uma palavra sozinha ("de número de
 * vida / 7." não). Sem corte bom, diminui a fonte (até 70%) e tenta de novo.
 * `medir(texto, tamanho)` devolve a largura em px (injetado: no vídeo é o
 * measureText do Remotion, com a fonte de verdade).
 * Devolve { linhas: [[índices]], tamanho }.
 */
export function linhasDoBloco(textos, { largura, tamanho, medir, minimo = 0.7 }) {
  const idx = textos.map((_, i) => i);
  const larg = (a, b, t) => medir(textos.slice(a, b).join(' '), t);
  for (let t = tamanho; t >= tamanho * minimo - 0.01; t -= tamanho * 0.05) {
    if (larg(0, textos.length, t) <= largura) return { linhas: [idx], tamanho: t };
    let melhor = null;
    for (let k = 1; k < textos.length; k++) {
      if (textos.length - k < 2 || k < 2) continue; // nenhuma linha com 1 palavra só
      if (ehLigacao(textos[k - 1])) continue; // nem artigo/preposição no fim da 1ª linha ("Comenta o / seu número.")
      const a = larg(0, k, t);
      const b = larg(k, textos.length, t);
      if (a > largura || b > largura) continue;
      const nota = Math.max(a, b);
      if (!melhor || nota < melhor.nota) melhor = { k, nota };
    }
    if (melhor) return { linhas: [idx.slice(0, melhor.k), idx.slice(melhor.k)], tamanho: t };
    // passou de 85% sem corte bom: aceita 1 palavra na 1ª linha no tamanho
    // que ainda couber, antes de encolher mais ("Comenta / o seu número.")
    if (t <= tamanho * 0.85 + 0.01) {
      for (let t2 = tamanho; t2 >= t - 0.01; t2 -= tamanho * 0.05) {
        if (textos.length >= 3 && !ehLigacao(textos[0]) && larg(0, 1, t2) <= largura && larg(1, textos.length, t2) <= largura) {
          return { linhas: [idx.slice(0, 1), idx.slice(1)], tamanho: t2 };
        }
      }
    }
  }
  // não coube de jeito nenhum: 2 linhas no tamanho mínimo. A última linha
  // nunca fica com 1 palavra só e a 1ª nunca termina em artigo/preposição; a
  // 1ª pode ter 1 palavra ("Comenta / o seu número.").
  const t = tamanho * minimo;
  let melhor = null;
  for (let k = 1; k <= textos.length - 2; k++) {
    if (ehLigacao(textos[k - 1])) continue;
    const nota = Math.max(larg(0, k, t), larg(k, textos.length, t));
    if (!melhor || nota < melhor.nota) melhor = { k, nota };
  }
  const k = melhor ? melhor.k : Math.max(1, Math.ceil(textos.length / 2));
  return { linhas: [idx.slice(0, k), idx.slice(k)].filter((l) => l.length), tamanho: t };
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
    // a conta animada (Ano Pessoal) é uma cena contínua: sem cortes extras no meio
    const n = !c.conta && vao > max ? Math.ceil(vao / alvo) : 1;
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
