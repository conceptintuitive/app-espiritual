// lib/tarotTiragens.js — tiragens de tarô (fase 2 de "transformar o /tarot no
// tarô mais completo em português, integrado ao mapa"): Sim ou não (1 carta),
// 3 cartas por tema (Amor, Trabalho e dinheiro, Você), Decisão (2 caminhos, 4
// cartas) e Relacionamento (4 cartas). Puro e client-safe (vai pro
// navegador, junto com lib/tarot.js). Sem IA.
//
// COMO O TEXTO DE CADA POSIÇÃO É MONTADO ("cada posição com texto próprio por
// carta"): cada posição (a situação, o que pede atenção, o conselho, você, a
// outra pessoa...) usa o significado JÁ existente e aprovado da carta
// (lib/tarot.js — o mesmo texto que aparece em "Tire a sua carta" e nas
// páginas /tarot/[slug]), resolvido pelo lado em que ela saiu (invertida ou
// não, a mesma convenção de app/tarot/TireSuaCarta.js), dentro de uma frase
// de conexão própria da posição (CONECTORES abaixo, fixas, uma por posição).
// O resultado NÃO é o mesmo texto repetido: cada carta tem o seu próprio
// significado, e cada posição pergunta uma coisa diferente dele ("o que isso
// diz sobre a situação" × "o que isso pede de atenção" × "qual o conselho"
// são perguntas diferentes, com respostas diferentes, sobre a mesma carta).
// `primeiraMinuscula` evita a costura malfeita "Rótulo: Frase." (dois pontos
// seguidos de maiúscula, como se fossem dois títulos colados): o significado
// citado entra com a 1ª letra minúscula, como continuação da mesma frase.
// Interino: quando os campos da fase 3 (amor/trabalhoDinheiro/voce/conselho,
// um por carta) chegarem, a posição "situação" (e similares) passa a usar o
// campo do tema escolhido direto, sem precisar da costura.
//
// A ÚNICA tabela com dado novo por carta é INCLINACAO_SIMNAO (Sim ou não):
// não dá pra derivar do significado se uma carta inclina mais pro "sim" ou
// pro "não" — isso é curadoria (a leitura mais citada desse uso do tarô).
// Sempre como reflexão, nunca como previsão garantida: "a carta inclina
// para", nunca "você vai" ou "vai acontecer".
//
// SÍNTESE ("O que as suas cartas dizem juntas", só nas 3 tiragens de mais de
// 1 carta — Sim ou não tira 1 carta só, não tem "juntas" pra sintetizar):
// 4 linhas por regras fixas, sem IA. (1) Peso: Arcanos Maiores × Menores na
// tiragem (hoje sempre 100% Maiores; a conta já lê `naipe` de cada carta,
// então funciona sozinha quando a fase 3 trouxer os Menores, que têm naipe).
// (2) Elemento dominante (ELEMENTO_ARCANO, correspondência tradicional da
// Golden Dawn — mesma fonte da fase 4 pros signos/planetas, documentada
// abaixo) e o que ele pede no tema (Amor/Trabalho e dinheiro/Você escolhido
// na tiragem de 3 cartas; sempre "Amor" no Relacionamento, que não tem
// seletor; genérico na Decisão, que ainda não tem seletor de tema — chega
// na fase 3 junto com os campos novos). (3) Relação entre duas posições por
// elemento (`compararElementos`: mesmo elemento = "combinam"; mesma
// polaridade ativa/passiva, ex. Fogo×Ar = "se completam"; polaridades
// diferentes = "se desafiam", a mesma lógica de polaridade dos signos do
// zodíaco): Relacionamento compara você × a outra pessoa, Decisão compara
// Caminho A × Caminho B (pelas cartas que abrem cada um), 3 cartas liga
// situação → conselho. (4) Fecho retomando o conselho (ou, na Decisão, que
// não tem posição de conselho, o que cada caminho pede).
//
// ELEMENTO_ARCANO / REGENTE_ARCANO: correspondência tradicional da Golden
// Dawn (a mesma citada em praticamente toda introdução a tarô e astrologia
// esotérica) — 4 Arcanos com elemento direto (O Louco=Ar, O Enforcado=Água,
// O Julgamento=Fogo, O Mundo=Terra), 12 com um signo do zodíaco (ex. A Força
// =Leão, A Justiça=Libra — pelo arquétipo da carta, não pelo número dela) e
// 6 com um planeta (O Mago=Mercúrio, A Sacerdotisa=Lua, A Imperatriz=Vênus,
// A Roda da Fortuna=Júpiter, A Torre=Marte, O Sol=Sol). O elemento de cada
// signo segue o zodíaco (Fogo: Áries/Leão/Sagitário; Terra: Touro/Virgem/
// Capricórnio; Ar: Gêmeos/Libra/Aquário; Água: Câncer/Escorpião/Peixes); o
// de cada planeta segue a associação mais citada nessa mesma tradição
// (Mercúrio=Ar, Lua=Água, Vênus=Terra, Júpiter=Fogo, Marte=Fogo, Sol=Fogo).
// REGENTE_ARCANO guarda o signo/planeta por carta pra reaproveitar na fase 4
// ("carta regida pelo signo solar ou lunar da pessoa").

import { ARCANOS_MAIORES, slugDoArcano, imagemDaCarta } from './tarot.js';
import { diaBrasilia } from './quizEtapas.js';

export const TEMAS_TIRAGEM = ['amor', 'trabalhoDinheiro', 'voce'];

export const TIRAGENS = {
  simnao: {
    titulo: 'Sim ou não',
    pergunta: 'Pense numa pergunta de sim ou não e tire uma carta.',
    posicoes: [{ id: 'inclinacao', rotulo: 'A resposta da carta' }],
  },
  tema: {
    titulo: '3 cartas',
    pergunta: 'Escolha o tema e tire 3 cartas: a situação, o que pede atenção e o conselho.',
    posicoes: [
      { id: 'situacao', rotulo: 'A situação' },
      { id: 'atencao', rotulo: 'O que pede atenção' },
      { id: 'conselho', rotulo: 'O conselho' },
    ],
  },
  decisao: {
    titulo: 'Decisão',
    pergunta: 'Pense nos dois caminhos e tire 4 cartas: o que cada um abre e o que cada um pede.',
    posicoes: [
      { id: 'caminho_a_abre', rotulo: 'O que abre', grupo: 'Caminho A' },
      { id: 'caminho_a_pede', rotulo: 'O que pede', grupo: 'Caminho A' },
      { id: 'caminho_b_abre', rotulo: 'O que abre', grupo: 'Caminho B' },
      { id: 'caminho_b_pede', rotulo: 'O que pede', grupo: 'Caminho B' },
    ],
  },
  relacionamento: {
    titulo: 'Relacionamento',
    pergunta: 'Pense na relação e tire 4 cartas: você, a outra pessoa, a relação e o conselho.',
    posicoes: [
      { id: 'voce', rotulo: 'Você' },
      { id: 'outra_pessoa', rotulo: 'A outra pessoa' },
      { id: 'relacao', rotulo: 'A relação' },
      { id: 'conselho', rotulo: 'O conselho' },
    ],
  },
};

function primeiraMinuscula(texto) {
  return texto.charAt(0).toLowerCase() + texto.slice(1);
}

const CONECTORES = {
  situacao: (sig) => `A situação tem a marca desta carta: ${primeiraMinuscula(sig)}`,
  atencao: (sig) => `Isto pede atenção agora: ${primeiraMinuscula(sig)}`,
  conselho: (sig) => `O conselho que a carta traz: ${primeiraMinuscula(sig)}`,
  voce: (sig) => `Do seu lado: ${primeiraMinuscula(sig)}`,
  outra_pessoa: (sig) => `Do lado da outra pessoa: ${primeiraMinuscula(sig)}`,
  relacao: (sig) => `No que une vocês dois: ${primeiraMinuscula(sig)}`,
  caminho_a_abre: (sig) => `Esse caminho abre isto: ${primeiraMinuscula(sig)}`,
  caminho_a_pede: (sig) => `Esse caminho pede isto: ${primeiraMinuscula(sig)}`,
  caminho_b_abre: (sig) => `Esse caminho abre isto: ${primeiraMinuscula(sig)}`,
  caminho_b_pede: (sig) => `Esse caminho pede isto: ${primeiraMinuscula(sig)}`,
};

/** Sim ou não, por id de ARCANOS_MAIORES: 'sim' | 'nao' | 'depende'. */
export const INCLINACAO_SIMNAO = {
  0: 'sim', 1: 'sim', 2: 'depende', 3: 'sim', 4: 'sim', 5: 'depende', 6: 'depende',
  7: 'sim', 8: 'sim', 9: 'depende', 10: 'depende', 11: 'depende', 12: 'nao', 13: 'nao',
  14: 'depende', 15: 'nao', 16: 'nao', 17: 'sim', 18: 'nao', 19: 'sim', 20: 'depende', 21: 'sim',
};

const FRASE_INCLINACAO = {
  sim: 'A carta inclina para o sim.',
  nao: 'A carta inclina para o não.',
  depende: 'A carta pede mais clareza antes de decidir.',
};

/** Texto de uma posição, pra uma carta já sorteada (id + invertida). */
export function textoDaPosicao(cartaId, invertida, posicaoId) {
  const carta = ARCANOS_MAIORES[cartaId];
  const sig = invertida ? carta.significadoInvertido : carta.significado;
  if (posicaoId === 'inclinacao') {
    const lean = INCLINACAO_SIMNAO[cartaId];
    return `${FRASE_INCLINACAO[lean]} ${sig}`;
  }
  return CONECTORES[posicaoId](sig);
}

// ── Elemento tradicional de cada Arcano Maior (Golden Dawn) ─────────────────

/** id → { tipo: 'elemento'|'planeta'|'signo', nome } — pra reaproveitar na fase 4. */
export const REGENTE_ARCANO = {
  0: { tipo: 'elemento', nome: 'Ar' },
  1: { tipo: 'planeta', nome: 'Mercúrio' },
  2: { tipo: 'planeta', nome: 'Lua' },
  3: { tipo: 'planeta', nome: 'Vênus' },
  4: { tipo: 'signo', nome: 'Áries' },
  5: { tipo: 'signo', nome: 'Touro' },
  6: { tipo: 'signo', nome: 'Gêmeos' },
  7: { tipo: 'signo', nome: 'Câncer' },
  8: { tipo: 'signo', nome: 'Leão' },
  9: { tipo: 'signo', nome: 'Virgem' },
  10: { tipo: 'planeta', nome: 'Júpiter' },
  11: { tipo: 'signo', nome: 'Libra' },
  12: { tipo: 'elemento', nome: 'Água' },
  13: { tipo: 'signo', nome: 'Escorpião' },
  14: { tipo: 'signo', nome: 'Sagitário' },
  15: { tipo: 'signo', nome: 'Capricórnio' },
  16: { tipo: 'planeta', nome: 'Marte' },
  17: { tipo: 'signo', nome: 'Aquário' },
  18: { tipo: 'signo', nome: 'Peixes' },
  19: { tipo: 'planeta', nome: 'Sol' },
  20: { tipo: 'elemento', nome: 'Fogo' },
  21: { tipo: 'elemento', nome: 'Terra' },
};

/** id → 'fogo'|'agua'|'ar'|'terra', derivado de REGENTE_ARCANO. */
export const ELEMENTO_ARCANO = {
  0: 'ar', 1: 'ar', 2: 'agua', 3: 'terra', 4: 'fogo', 5: 'terra', 6: 'ar', 7: 'agua',
  8: 'fogo', 9: 'terra', 10: 'fogo', 11: 'ar', 12: 'agua', 13: 'agua', 14: 'fogo',
  15: 'terra', 16: 'fogo', 17: 'ar', 18: 'agua', 19: 'fogo', 20: 'fogo', 21: 'terra',
};

const NOME_ELEMENTO = { fogo: 'Fogo', agua: 'Água', ar: 'Ar', terra: 'Terra' };
const POLARIDADE_ELEMENTO = { fogo: 'ativo', ar: 'ativo', agua: 'passivo', terra: 'passivo' };

/** 'mesmo' | 'completam' (mesma polaridade ativa/passiva) | 'desafiam' (polaridades diferentes). */
function compararElementos(a, b) {
  if (a === b) return 'mesmo';
  return POLARIDADE_ELEMENTO[a] === POLARIDADE_ELEMENTO[b] ? 'completam' : 'desafiam';
}

/** Sorteia `n` cartas distintas (sem repetir), cada uma com 30% de chance de sair invertida. */
function sortearSemRepeticao(n) {
  const ids = ARCANOS_MAIORES.map((c) => c.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids.slice(0, n).map((id) => ({ id, invertida: Math.random() < 0.3 }));
}

/**
 * Tira uma leitura completa: sorteia as cartas das posições do tipo e monta
 * o texto de cada uma.
 * @param {'simnao'|'tema'|'decisao'|'relacionamento'} tipo
 * @param {{ tema?: 'amor'|'trabalhoDinheiro'|'voce' }} [opcoes]
 */
export function tirarLeitura(tipo, { tema = null } = {}) {
  const config = TIRAGENS[tipo];
  if (!config) return null;
  const sorteio = sortearSemRepeticao(config.posicoes.length);
  const cartas = config.posicoes.map((pos, i) => {
    const { id, invertida } = sorteio[i];
    const carta = ARCANOS_MAIORES[id];
    return {
      posicaoId: pos.id,
      rotulo: pos.rotulo,
      grupo: pos.grupo || null,
      id,
      nome: carta.nome,
      simbolo: carta.simbolo,
      slug: slugDoArcano(carta.nome),
      imagem: imagemDaCarta(id),
      invertida,
      naipe: carta.naipe ?? null, // Arcano Maior = sem naipe; Arcano Menor (fase 3) terá
      elemento: ELEMENTO_ARCANO[id] ?? carta.elemento ?? null,
      texto: textoDaPosicao(id, invertida, pos.id),
    };
  });
  return { tipo, tema, dia: diaBrasilia(), cartas };
}

// ── Síntese: "O que as suas cartas dizem juntas" ────────────────────────────
// Só nas tiragens de mais de 1 carta (tema, decisao, relacionamento).

export const PESO_SINTESE = {
  so_maiores: 'As {n} cartas desta tiragem são Arcanos Maiores: o tema pede atenção a uma questão grande, não a um detalhe isolado do dia a dia.',
  maioria_maiores: 'A maior parte das cartas desta tiragem são Arcanos Maiores: o peso está mais numa questão grande do que no detalhe do dia a dia.',
  equilibrado: 'Entre Arcanos Maiores e Menores, esta tiragem mistura uma questão grande com os detalhes do dia a dia.',
  maioria_menores: 'A maior parte das cartas desta tiragem são Arcanos Menores: o tema está mais no dia a dia do que numa virada grande de vida.',
  so_menores: 'As {n} cartas desta tiragem são Arcanos Menores: o tema é sobre o dia a dia, não sobre uma virada grande de vida.',
};

export const ELEMENTO_SINTESE = {
  fogo: {
    amor: 'O Fogo domina esta tiragem: no amor, o tema pede iniciativa, dizer o que sente e dar o primeiro passo.',
    trabalhoDinheiro: 'O Fogo domina esta tiragem: no trabalho e no dinheiro, o tema pede ação concreta, mais do que mais planejamento parado.',
    voce: 'O Fogo domina esta tiragem: por dentro, o tema pede decidir e agir, sem ficar só pensando.',
    generico: 'O Fogo domina esta tiragem: o tema pede ação e iniciativa, mais do que planejamento parado.',
  },
  agua: {
    amor: 'A Água domina esta tiragem: no amor, o tema pede escuta e sensibilidade, mais do que respostas rápidas.',
    trabalhoDinheiro: 'A Água domina esta tiragem: no trabalho e no dinheiro, o tema pede intuição e paciência com o tempo das coisas.',
    voce: 'A Água domina esta tiragem: por dentro, o tema pede espaço pra sentir antes de decidir.',
    generico: 'A Água domina esta tiragem: o tema pede sensibilidade e tempo pra sentir antes de agir.',
  },
  ar: {
    amor: 'O Ar domina esta tiragem: no amor, o tema pede clareza na comunicação, dizer o que está pensando de verdade.',
    trabalhoDinheiro: 'O Ar domina esta tiragem: no trabalho e no dinheiro, o tema pede organizar as ideias antes do próximo passo.',
    voce: 'O Ar domina esta tiragem: por dentro, o tema pede clareza mental, colocar os pensamentos em ordem.',
    generico: 'O Ar domina esta tiragem: o tema pede clareza de pensamento antes do próximo passo.',
  },
  terra: {
    amor: 'A Terra domina esta tiragem: no amor, o tema pede constância, construir aos poucos pesa mais do que esperar um salto.',
    trabalhoDinheiro: 'A Terra domina esta tiragem: no trabalho e no dinheiro, o tema pede método e paciência com o processo.',
    voce: 'A Terra domina esta tiragem: por dentro, o tema pede estabilidade, um passo de cada vez.',
    generico: 'A Terra domina esta tiragem: o tema pede constância e um passo de cada vez.',
  },
};

export const RELACAO_SINTESE = {
  relacionamento: {
    mesmo: (el) => `Você e a outra pessoa saem no mesmo elemento (${el}): um jeito parecido de lidar com a situação.`,
    completam: (a, b) => `O seu elemento (${a}) e o da outra pessoa (${b}) se completam: jeitos diferentes que podem se equilibrar.`,
    desafiam: (a, b) => `O seu elemento (${a}) e o da outra pessoa (${b}) se desafiam: jeitos bem diferentes de lidar com a mesma situação.`,
  },
  decisao: {
    mesmo: (el) => `Os dois caminhos saem no mesmo elemento (${el}): a diferença entre eles está mais no destino do que no tipo de energia que pedem.`,
    completam: (a, b) => `O Caminho A é de ${a} e o Caminho B é de ${b}: energias que se completam, cada uma com um jeito próprio de sustentar a escolha.`,
    desafiam: (a, b) => `O Caminho A é de ${a} e o Caminho B é de ${b}: energias que se desafiam, vale sentir qual delas já é mais familiar agora.`,
  },
  tema: {
    mesmo: (el) => `A situação e o conselho saem no mesmo elemento (${el}): o caminho sugerido já está na mesma linha de energia da situação atual.`,
    completam: (a, b) => `A situação é de ${a} e o conselho é de ${b}: o conselho traz um tipo de energia que completa o que a situação já tem.`,
    desafiam: (a, b) => `A situação é de ${a} e o conselho é de ${b}: o conselho pede um tipo de energia diferente do que a situação está trazendo agora.`,
  },
};

export const FECHO_SINTESE = {
  comConselho: (nomeConselho) => `Para o próximo passo, vale voltar ao conselho: o que ${nomeConselho} já mostrou.`,
  decisao: (nomeA, nomeB) => `Para decidir, pesa o que cada caminho pede: ${nomeA} de um lado, ${nomeB} do outro.`,
};

const PARES_RELACAO = {
  tema: ['situacao', 'conselho'],
  relacionamento: ['voce', 'outra_pessoa'],
  decisao: ['caminho_a_abre', 'caminho_b_abre'],
};

function linhaPeso(cartas) {
  const menores = cartas.filter((c) => c.naipe != null).length;
  const maiores = cartas.length - menores;
  let chave;
  if (menores === 0) chave = 'so_maiores';
  else if (maiores === 0) chave = 'so_menores';
  else if (maiores > menores) chave = 'maioria_maiores';
  else if (menores > maiores) chave = 'maioria_menores';
  else chave = 'equilibrado';
  return PESO_SINTESE[chave].replace('{n}', String(cartas.length));
}

function elementoDominante(cartas) {
  const contagem = {};
  for (const c of cartas) if (c.elemento) contagem[c.elemento] = (contagem[c.elemento] || 0) + 1;
  let max = null;
  let maxN = 0;
  for (const el of ['fogo', 'agua', 'ar', 'terra']) {
    if ((contagem[el] || 0) > maxN) { max = el; maxN = contagem[el]; }
  }
  return max;
}

function linhaElemento(elemento, temaEfetivo) {
  if (!elemento) return null;
  const porTema = ELEMENTO_SINTESE[elemento];
  return (temaEfetivo && porTema[temaEfetivo]) || porTema.generico;
}

function linhaRelacao(tipo, cartas) {
  const par = PARES_RELACAO[tipo];
  if (!par) return null;
  const c1 = cartas.find((c) => c.posicaoId === par[0]);
  const c2 = cartas.find((c) => c.posicaoId === par[1]);
  if (!c1?.elemento || !c2?.elemento) return null;
  const cmp = compararElementos(c1.elemento, c2.elemento);
  const fns = RELACAO_SINTESE[tipo];
  return cmp === 'mesmo' ? fns.mesmo(NOME_ELEMENTO[c1.elemento]) : fns[cmp](NOME_ELEMENTO[c1.elemento], NOME_ELEMENTO[c2.elemento]);
}

function linhaFecho(tipo, cartas) {
  if (tipo === 'decisao') {
    const a = cartas.find((c) => c.posicaoId === 'caminho_a_pede');
    const b = cartas.find((c) => c.posicaoId === 'caminho_b_pede');
    return a && b ? FECHO_SINTESE.decisao(a.nome, b.nome) : null;
  }
  const conselho = cartas.find((c) => c.posicaoId === 'conselho');
  return conselho ? FECHO_SINTESE.comConselho(conselho.nome) : null;
}

/**
 * "O que as suas cartas dizem juntas": 3-4 linhas por regras fixas (peso,
 * elemento dominante, relação entre duas posições, fecho). null pro Sim ou
 * não (1 carta só, não tem "juntas" pra sintetizar).
 * @returns {string[] | null}
 */
export function sinteseDaLeitura(leitura) {
  if (!leitura || leitura.tipo === 'simnao') return null;
  const { tipo, tema, cartas } = leitura;
  const linhas = [linhaPeso(cartas)];
  const elemento = elementoDominante(cartas);
  const temaEfetivo = tipo === 'relacionamento' ? 'amor' : tipo === 'tema' ? tema : null;
  const linhaEl = linhaElemento(elemento, temaEfetivo);
  if (linhaEl) linhas.push(linhaEl);
  const linhaRel = linhaRelacao(tipo, cartas);
  if (linhaRel) linhas.push(linhaRel);
  const fecho = linhaFecho(tipo, cartas);
  if (fecho) linhas.push(fecho);
  return linhas;
}

// ── Guardar a tiragem do dia no aparelho ────────────────────────────────────

function chave(tipo, tema) {
  return `ic_tarot_tiragem_${tipo}${tema ? `_${tema}` : ''}`;
}

/** A tiragem já feita hoje pra esse tipo (+tema), ou null (ainda não tirou / já virou o dia). */
export function lerTiragemDoDia(tipo, tema = null) {
  try {
    const raw = window.localStorage.getItem(chave(tipo, tema));
    if (!raw) return null;
    const leitura = JSON.parse(raw);
    if (leitura?.dia !== diaBrasilia()) return null;
    return leitura;
  } catch {
    return null;
  }
}

export function salvarTiragemDoDia(leitura) {
  try { window.localStorage.setItem(chave(leitura.tipo, leitura.tema), JSON.stringify(leitura)); } catch {}
}

/** Texto do convite final, ligado ao tema/tipo da tiragem (sem IA). O botão em si é o <CtaMapa />, que já resolve sozinho sem mapa/com mapa/com Manual. */
export const CTA_TIRAGEM_TEXTO = {
  simnao: 'Essa é uma leitura pontual. No seu mapa grátis dá pra ver o padrão de fundo, não só o momento.',
  decisao: 'A carta mostra um recorte. No seu mapa grátis dá pra ver o que já é seu de costume nessas escolhas.',
  relacionamento: 'Essa leitura é sobre hoje. No seu mapa grátis dá pra ver o seu jeito de se relacionar, o pano de fundo.',
  tema_amor: 'Quer ver o que o seu mapa diz sobre amor, além desta leitura? É grátis.',
  tema_trabalhoDinheiro: 'Quer ver o que o seu mapa diz sobre trabalho e dinheiro, além desta leitura? É grátis.',
  tema_voce: 'Quer ver o que o seu mapa diz sobre você, além desta leitura? É grátis.',
};

export function ctaDaTiragem(tipo, tema) {
  return CTA_TIRAGEM_TEXTO[tipo === 'tema' ? `tema_${tema}` : tipo];
}
