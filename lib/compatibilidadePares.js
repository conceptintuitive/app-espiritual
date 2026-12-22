// lib/compatibilidadePares.js
// Dados das 78 páginas de compatibilidade por par de signos
// (/compatibilidade/[par]): as 66 combinações entre os 12 signos + os 12
// "o mesmo signo com ele mesmo". Sem IA: a nota e o texto geral (headline +
// corpo) já existem em lib/compatibilidade.js (elemento decide os dois).
// Daqui sai só o parágrafo único de cada página — amor, onde brigam, dica —
// montado de 2 tabelas pequenas: o lado do amor por combinação de elemento
// (10, AMOR_ELEMENTO) e a briga + a dica por combinação de modalidade (como
// os dois lidam com começar e mudar, 6, MODALIDADE_BRIGA_DICA). Nenhuma
// nomeia o signo pelo lado da modalidade (a briga/dica são genéricas: "quem
// inicia"/"quem sustenta"), então não precisam saber qual signo é qual —
// só o amor, por elemento, usa os nomes. Puro, testado em
// tests/compatibilidadePares.test.js (problemasDoPostSocial em todo par).
//
// Os regentes saíram (dez/2026): "o regente de X é Y" era só um fato solto,
// sem explicar o que os dois juntos significam — por ora, fora da página.

// Import só por caminho relativo (nunca "@/lib/..."): este arquivo é testado
// direto por tests/compatibilidadePares.test.js, que roda em `node --test`
// puro, sem o alias do bundler do Next.
import { SIGNOS, getCompatibilidade } from './compatibilidade.js';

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

// O lado do amor, por combinação de elemento (10, mesma matriz do score e do
// headline/corpo de lib/compatibilidade.js) — como os dois se sentem um
// perto do outro, não só como convivem no geral (isso já é o corpo).
const AMOR_ELEMENTO = {
  'Fogo|Fogo': (a, b) => `No amor, ${a} e ${b} vivem uma atração imediata, cheia de vontade de viver junto o que os dois sentem`,
  'Fogo|Ar': (a, b) => `No amor, ${a} e ${b} criam uma ligação leve e estimulante, com espaço pra cada um continuar sendo quem é`,
  'Fogo|Terra': (a, b) => `No amor, ${a} se sente atraído pelo chão que ${b} oferece, e ${b} se anima com o entusiasmo que ${a} traz pra relação`,
  'Fogo|Água': (a, b) => `No amor, ${a} se encanta com a profundidade de ${b}, e ${b} se sente convidado a sair da própria concha pelo calor de ${a}`,
  'Terra|Terra': (a, b) => `No amor, ${a} e ${b} constroem segurança aos poucos, com gestos concretos que valem mais que palavras`,
  'Terra|Água': (a, b) => `No amor, ${a} dá a estrutura que ${b} precisa pra sentir sem medo, e ${b} dá a ${a} uma intimidade que vai além do prático`,
  'Terra|Ar': (a, b) => `No amor, ${a} busca estabilidade e ${b} busca variedade, e os dois aprendem um pouco da língua do outro com o tempo`,
  'Ar|Ar': (a, b) => `No amor, ${a} e ${b} se encontram pela conversa e pela troca de ideias, com liberdade pra ir e vir sem cobrança`,
  'Ar|Água': (a, b) => `No amor, ${a} oferece clareza pro que ${b} sente, e ${b} oferece profundidade pro que ${a} pensa`,
  'Água|Água': (a, b) => `No amor, ${a} e ${b} se entendem por um canal que dispensa explicação, com empatia natural um pelo outro`,
};

function amorDoPar(signoA, signoB, a, b) {
  const key1 = `${a.elemento}|${b.elemento}`;
  const key2 = `${b.elemento}|${a.elemento}`;
  const fn = AMOR_ELEMENTO[key1] || AMOR_ELEMENTO[key2];
  const [x, y] = AMOR_ELEMENTO[key1] ? [signoA, signoB] : [signoB, signoA];
  return fn(x, y);
}

// Onde brigam e a dica, por combinação de modalidade (6; Cardinal inicia,
// Fixo sustenta, Mutável adapta). Nomeiam os dois signos do par (dez/2026:
// antes era "quem inicia"/"quem sustenta", genérico demais) — menos no mesmo
// signo (mesmoSigno), onde nomear duas vezes seguidas fica estranho numa
// frase longa e "os dois" já deixa claro de quem se fala.
const MODALIDADE_BRIGA_DICA = {
  'Cardinal|Cardinal': (a, b, mesmoSigno) => (mesmoSigno ? {
    briga: 'A briga mais comum é pela liderança: os dois querem decidir e puxar o próximo passo ao mesmo tempo',
    dica: 'A dica é dividir o comando por área da vida, em vez de disputar a mesma frente',
  } : {
    briga: `A briga mais comum é pela liderança: ${a} e ${b} querem decidir e puxar o próximo passo ao mesmo tempo`,
    dica: `A dica é ${a} e ${b} dividirem o comando por área da vida, em vez de disputar a mesma frente`,
  }),
  'Cardinal|Fixo': (a, b) => ({
    briga: `A briga mais comum aparece quando ${a} pede pressa e ${b} pede tempo pra se acomodar`,
    dica: `A dica é combinar prazos juntos, com espaço pra ${b} se adaptar no próprio ritmo`,
  }),
  'Cardinal|Mutável': (a, b) => ({
    briga: `A briga mais comum é quando ${a} não aceita o ajuste que ${b} propõe no meio do caminho`,
    dica: `A dica é tratar o ajuste como parte natural do plano, combinado entre ${a} e ${b}`,
  }),
  'Fixo|Fixo': (a, b, mesmoSigno) => (mesmoSigno ? {
    briga: 'A briga mais comum é um impasse: nenhum dos dois cede primeiro, e a discussão emperra na teimosia dos dois lados',
    dica: 'A dica é combinar, antes do impasse, quem cede em cada tipo de discussão',
  } : {
    briga: `A briga mais comum é um impasse: nem ${a} nem ${b} cedem primeiro, e a discussão emperra na teimosia dos dois lados`,
    dica: `A dica é ${a} e ${b} combinarem, antes do impasse, quem cede em cada tipo de discussão`,
  }),
  'Fixo|Mutável': (a, b) => ({
    briga: `A briga mais comum é quando a vontade de estabilidade de ${a} esbarra na vontade de variar de ${b}`,
    dica: `A dica é reservar um tempo certo da semana pra ${b} experimentar o novo, no ritmo dos dois`,
  }),
  'Mutável|Mutável': (a, b, mesmoSigno) => (mesmoSigno ? {
    briga: 'A briga mais comum é a falta de direção: os dois se adaptam tanto que ninguém decide o próximo passo',
    dica: 'A dica é combinar, juntos, alguns momentos certos pra decidir, mesmo com o resto do caminho em aberto',
  } : {
    briga: `A briga mais comum é a falta de direção: ${a} e ${b} se adaptam tanto que ninguém decide o próximo passo`,
    dica: `A dica é ${a} e ${b} combinarem, juntos, alguns momentos certos pra decidir, mesmo com o resto do caminho em aberto`,
  }),
};

/** Só "onde brigam" do par, pelos nomes (resposta do bot, lib/socialComentarios.js). */
export function brigaDoPar(signoA, signoB) {
  const a = porNome(signoA);
  const b = porNome(signoB);
  if (!a || !b) return null;
  return brigaDicaDoPar(signoA, signoB, a, b, signoA === signoB).briga;
}

function brigaDicaDoPar(signoA, signoB, a, b, mesmoSigno) {
  const key1 = `${a.modalidade}|${b.modalidade}`;
  const key2 = `${b.modalidade}|${a.modalidade}`;
  const fn = MODALIDADE_BRIGA_DICA[key1] || MODALIDADE_BRIGA_DICA[key2];
  const [x, y] = MODALIDADE_BRIGA_DICA[key1] ? [signoA, signoB] : [signoB, signoA];
  return fn(x, y, mesmoSigno);
}

/** O parágrafo único da página: amor, onde brigam, dica — nessa ordem, em 3 frases. */
function paragrafoPar(signoA, signoB, a, b) {
  const mesmoSigno = signoA === signoB;
  const amor = amorDoPar(signoA, signoB, a, b);
  const { briga, dica } = brigaDicaDoPar(signoA, signoB, a, b, mesmoSigno);
  return `${amor}. ${briga}. ${dica}.`;
}

/**
 * Todos os dados de um par, prontos pra página: nota e headline/corpo (já
 * existiam em lib/compatibilidade.js) + o parágrafo único (novo, amor/onde
 * brigam/dica).
 */
export function dadosDoPar(signoA, signoB) {
  const compat = getCompatibilidade(signoA, signoB);
  const a = porNome(signoA);
  const b = porNome(signoB);
  if (!compat || !a || !b) return null;
  return {
    ...compat,
    mesmoSigno: signoA === signoB,
    paragrafo: paragrafoPar(signoA, signoB, a, b),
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
    description: cortar(`${nomes} têm ${dados.score}% de compatibilidade pelo Sol. ${dados.headline}. ${dados.corpo}`, 158),
  };
}

export function signoPorSlug(slug) {
  const entry = Object.entries(SIGNO_SLUG).find(([, s]) => s === slug);
  return entry ? entry[0] : null;
}
