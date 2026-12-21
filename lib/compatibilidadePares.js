// lib/compatibilidadePares.js
// Dados das 78 páginas de compatibilidade por par de signos
// (/compatibilidade/[par]): as 66 combinações entre os 12 signos + os 12
// "o mesmo signo com ele mesmo". Sem IA: reaproveita lib/compatibilidade.js
// (elemento + modalidade decidem a nota; o texto do elemento já existe ali)
// e acrescenta só o que falta — um texto por combinação de modalidade (como
// os dois lidam com começar e mudar, 6 combinações) e os regentes de cada
// um (lib/manualgenerator.js#REGENTE_SIGNO, a mesma tabela do /signos/[signo]).
// Puro, testado em tests/compatibilidadePares.test.js.

// Import só por caminho relativo (nunca "@/lib/..."): este arquivo é testado
// direto por tests/compatibilidadePares.test.js, que roda em `node --test`
// puro, sem o alias do bundler do Next — lib/seoConteudo.js importa
// manualgenerator.js com "@/" e quebraria aqui.
import { SIGNOS, getCompatibilidade } from './compatibilidade.js';
import { REGENTE_SIGNO } from './manualgenerator.js';

const ORDEM = SIGNOS.map((s) => s.nome); // ordem zodiacal, mesma de lib/compatibilidade.js

function porNome(nome) {
  return SIGNOS.find((s) => s.nome === nome) || null;
}

// Mesmos slugs de lib/seoConteudo.js (as páginas /signos/[signo]), duplicados
// aqui de propósito pelo motivo do comentário acima.
const SIGNO_SLUG = {
  'Áries': 'aries', 'Touro': 'touro', 'Gêmeos': 'gemeos', 'Câncer': 'cancer',
  'Leão': 'leao', 'Virgem': 'virgem', 'Libra': 'libra', 'Escorpião': 'escorpiao',
  'Sagitário': 'sagitario', 'Capricórnio': 'capricornio', 'Aquário': 'aquario', 'Peixes': 'peixes',
};

export function signoSlug(signo) {
  return SIGNO_SLUG[signo] || '';
}

export function parSlug(signoA, signoB) {
  return `${signoSlug(signoA)}-e-${signoSlug(signoB)}`;
}

/**
 * As 78 combinações possíveis, cada uma só 1x (a de ordem zodiacal mais cedo
 * sempre primeiro no par — "aries-e-touro" existe, "touro-e-aries" não).
 */
export const PARES = (() => {
  const lista = [];
  for (let i = 0; i < ORDEM.length; i++) {
    for (let j = i; j < ORDEM.length; j++) {
      lista.push({ a: ORDEM[i], b: ORDEM[j], slug: parSlug(ORDEM[i], ORDEM[j]) });
    }
  }
  return lista;
})();

export function parPorSlug(slug) {
  return PARES.find((p) => p.slug === slug) || null;
}

/** Os 12 pares que envolvem este signo (incluindo ele com ele mesmo), na ordem zodiacal do outro lado. */
export function paresDoSigno(signo) {
  return ORDEM.map((outro) => {
    const [a, b] = ORDEM.indexOf(signo) <= ORDEM.indexOf(outro) ? [signo, outro] : [outro, signo];
    return { outro, slug: parSlug(a, b) };
  });
}

// Modalidade: como cada signo lida com começar e mudar (Cardinal inicia,
// Fixo sustenta, Mutável adapta) — 6 combinações possíveis, simétricas.
const MODALIDADE_TEXTO = {
  'Cardinal|Cardinal': (a, b) => `${a} e ${b} são dois pontos de partida: os dois gostam de decidir e começar. Combinam quando dividem o comando por área da vida; disputam quando os dois tentam liderar a mesma coisa ao mesmo tempo.`,
  'Cardinal|Fixo': (a, b) => `${a} inicia, ${b} segura até o fim. Juntos cobrem as duas pontas de qualquer plano: o começo que ${a} dá e a constância que só ${b} sustenta.`,
  'Cardinal|Mutável': (a, b) => `${a} decide o rumo, ${b} ajusta o caminho conforme anda. Funciona bem quando ${a} aceita o ajuste e ${b} aceita que alguém puxe primeiro.`,
  'Fixo|Fixo': (a, b) => `${a} e ${b} não largam o que começam: cada um sustenta a própria posição com a mesma firmeza. O ganho é uma lealdade rara; o risco é nenhum dos dois ceder primeiro.`,
  'Fixo|Mutável': (a, b) => `${a} quer estabilidade, ${b} quer variar. A combinação funciona quando ${a} dá o chão que ${b} precisa pra mudar com segurança, e ${b} traz o ar que ${a} sozinho não costuma buscar.`,
  'Mutável|Mutável': (a, b) => `${a} e ${b} se adaptam com facilidade um ao outro, com poucos atritos de ego. O ponto de atenção é nenhum dos dois segurar a direção na hora de decidir algo junto.`,
};

function textoModalidade(signoA, signoB) {
  const a = porNome(signoA);
  const b = porNome(signoB);
  if (!a || !b) return null;
  const key1 = `${a.modalidade}|${b.modalidade}`;
  const key2 = `${b.modalidade}|${a.modalidade}`;
  const fn = MODALIDADE_TEXTO[key1] || MODALIDADE_TEXTO[key2];
  const [x, y] = MODALIDADE_TEXTO[key1] ? [a, b] : [b, a];
  return { modalidadeA: a.modalidade, modalidadeB: b.modalidade, texto: fn(x.nome, y.nome) };
}

/** Linha dos regentes — "o regente de X" evita ter que flexionar "regido/regida" pelo gênero do nome do signo. */
function textoRegentes(signoA, signoB, regenteA, regenteB) {
  if (signoA === signoB) return `O regente de ${signoA} é ${regenteA}.`;
  return `O regente de ${signoA} é ${regenteA}. O regente de ${signoB} é ${regenteB}.`;
}

/**
 * Todos os dados de um par, prontos pra página: nota, texto do elemento (já
 * existia), texto da modalidade (novo) e a linha dos regentes (novo).
 */
export function dadosDoPar(signoA, signoB) {
  const compat = getCompatibilidade(signoA, signoB);
  const a = porNome(signoA);
  const b = porNome(signoB);
  if (!compat || !a || !b) return null;
  const regenteA = REGENTE_SIGNO[signoA];
  const regenteB = REGENTE_SIGNO[signoB];
  return {
    ...compat,
    mesmoSigno: signoA === signoB,
    tracoA: a.traco,
    tracoB: b.traco,
    regenteA,
    regenteB,
    textoRegentes: textoRegentes(signoA, signoB, regenteA, regenteB),
    modalidade: textoModalidade(signoA, signoB),
  };
}

function cortar(s, max) {
  if (s.length <= max) return s;
  const corte = s.slice(0, max - 1);
  return `${corte.slice(0, corte.lastIndexOf(' '))}…`;
}

/** <title> e description de um par (Google mostra ~60 e ~155 caracteres: o assunto vem antes da marca). */
export function metaDoPar(signoA, signoB, dados) {
  const nomes = signoA === signoB ? `${signoA} com ${signoA}` : `${signoA} e ${signoB}`;
  return {
    title: `${nomes}: compatibilidade | Intuitive Concept`,
    description: cortar(`${nomes}, ${dados.score}% pelo Sol: ${dados.headline.toLowerCase()}. ${dados.corpo}`, 158),
  };
}

export function signoPorSlug(slug) {
  const entry = Object.entries(SIGNO_SLUG).find(([, s]) => s === slug);
  return entry ? entry[0] : null;
}
