// lib/manualEstilo.js — regras de estilo que valem pra todas as seções do
// Manual (lib/ia.js) e o detector do contraste por negação. Puro: roda nos
// testes e na rota temporária de antes/depois.

// Contraste por negação ("não é X, é Y", "não por X, mas porque Y"): virou
// cacoete do texto gerado e faz todo Manual soar igual. Proibido em todas as
// seções, como o hedge ("tende a", "pode levar a").
export const REGRA_SEM_CONTRASTE = `
REGRA DE CONSTRUÇÃO (vale pra todos os campos): nunca monte a frase negando uma coisa pra depois afirmar outra. Proibido: "não é X, é Y", "não é X: é Y", "não é X. É Y.", "isso não é X, mas Y", "não por X, mas porque Y", "não X, e sim Y", "você não X: você Y" (ex.: "você não briga: desaparece"), "não se trata de X". Diga direto o que é. Em vez de "Não é falta de vontade: é excesso de critério", escreva "O que te trava é excesso de critério". Em vez de "Você não confronta: vai se afastando", escreva "Você vai se afastando em silêncio".`;

// Diagnóstico e Leitura integrada: cada afirmação diz de onde vem no mapa.
// Comportamento primeiro, sistema depois, como prova.
export const REGRA_DE_CITACAO = `
REGRA DE CITAÇÃO (o Manual cruza sistemas e mostra onde eles concordam): toda afirmação central sobre a pessoa diz de onde vem no mapa. Pelo menos uma citação por parágrafo; parágrafo sem citação está ERRADO.
• Forma: o comportamento primeiro, a fonte logo depois, numa frase curta. Ex.: "Isso aparece no seu Sol em Sagitário e de novo no seu número 11." / "Três sistemas dizem a mesma coisa aqui: o seu signo, a sua astrologia chinesa e o seu Kin." / "Quem mostra isso é a sua Lua em Câncer."
• Fontes que valem (só as que estão nos DADOS desta pessoa): Sol (signo), Lua, Vênus, Marte, Ascendente, Nodo Norte, número de vida, número da alma, número da expressão, ano pessoal, astrologia chinesa, anjo da guarda, anjo da mente, Kin Maia, Human Design.
• Só cite um sistema pra uma afirmação que os DADOS dele sustentam: a linha daquele sistema, ou a lista "O QUE MAIS DE UM SISTEMA REPETE" (os sistemas entre parênteses votaram naquele tema), ou "ONDE OS SISTEMAS PUXAM PRA LADOS OPOSTOS" (cada lado com os seus). Nunca atribua a um sistema algo que a linha dele não diz.
• Quando mais de um sistema sustenta a mesma coisa, cite os que concordam (no máximo 3 por frase): mostrar a concordância é o ponto.
• Nunca explique o que o sistema é, nunca abra o parágrafo pelo sistema ("Seu signo traz…") e nunca use jargão solto ("Day Master", "Autoridade", "Kin" sem o nome): "a sua astrologia chinesa", "o seu anjo da guarda, Nithael", "o seu Kin, Terra Ressonante".
• A frase-resumo curta ("frase_diagnostico", quando existir) fica sem citação.`;

// Human Design e Kin Maia são sistemas modernos. Vale pro Manual (bloco dos
// outros sistemas), pros posts das redes (GUIA_EDITORIAL) e pro Oráculo.
// O Sincronário da Paz (Kin) aparece entre 1987 e 1990 conforme a fonte, por
// isso "fim dos anos 1980" e não um ano exato.
export const REGRA_SISTEMAS_MODERNOS = 'Human Design (criado em 1987) e o Kin Maia do Sincronário da Paz (criado por José Argüelles no fim dos anos 1980) são sistemas modernos: nunca chame nenhum dos dois de milenar, antigo ou ancestral.';

// Vocabulário (dez/2026): estende pro Manual as regras que já valiam pros
// posts sociais (lib/socialEditorial.js) — sem gênero marcado, sem "você
// veio pra", sem hedge, sem promessa de cura/sorte, sem linguagem de
// diagnóstico de saúde mental. Substitui o antigo "REGRA DE GÊNERO: use
// sempre o feminino como padrão" que estava em todos os prompts de
// lib/ia.js — um bug real: o Manual de um homem sempre saía com
// "sobrecarregada"/"perdida"/"vista" (achado ao escrever esta regra).
// Roda também depois da geração, dentro de chamarClaude (lib/ia.js, ver
// problemasDeEstiloManual abaixo): achou problema, gera de novo 1 vez; se
// continuar, salva do mesmo jeito e registra no log do servidor.
export const REGRA_VOCABULARIO = `
REGRA DE GÊNERO: você não sabe o gênero de quem lê. Nunca marque gênero em adjetivo ou particípio que descreve a pessoa ("sobrecarregada"/"sobrecarregado", "perdida"/"perdido", "vista"/"visto", "sozinha"/"sozinho"). Reformule pra não precisar do adjetivo flexionado: "você carrega peso demais" em vez de "você está sobrecarregada"; "você perde o rumo" em vez de "você fica perdida"; "os outros te veem como…" em vez de "você é vista como…"; "a sós" ou "por conta própria" em vez de "sozinha"/"sozinho". Nome de arquétipo não leva artigo marcado de gênero (nunca "A Guardiã"/"O Guardião": descreva o papel, ou use um nome que funcione nos dois).

REGRA DE DESTINO: proibido "você veio pra", "você está aqui pra" e qualquer frase que prometa destino ou missão de vida como fato garantido. A leitura é de padrão, nunca causa certa de um efeito.

REGRA DE HEDGE: proibido "tende a", "pode levar a", "costuma" como saída fácil pra não comprometer com uma afirmação específica. Diga o comportamento concreto desta combinação, nunca a média de qualquer pessoa.

REGRA DE PROMESSA: proibido prometer cura, sorte ou mudança de destino como fato garantido ("isso vai curar", "sua sorte vai mudar", "o universo vai conspirar a seu favor"). Descreva o padrão e o ajuste possível, nunca o resultado garantido.

REGRA DE SAÚDE: proibido linguagem de diagnóstico clínico de saúde mental ("ansiedade", "depressão", "trauma", "transtorno") — a leitura é simbólica e comportamental, nunca um diagnóstico. Troque o rótulo clínico pelo comportamento concreto: em vez de "isso gera ansiedade", escreva o que a pessoa faz ("verifica de novo", "revisa sem parar").`;

// ── Detector ────────────────────────────────────────────────────────────────
// Pega as formas mais comuns do contraste por negação. Não é exaustivo (a
// regra no prompt é o que segura); serve pra medir antes/depois e pra
// garantir que os exemplos dos próprios prompts não ensinam o vício.
// \b do JavaScript só enxerga ASCII ("é" não é letra pra ele): as bordas
// de palavra aqui são feitas à mão.
const L = 'a-zA-Zà-úÀ-Ú0-9_';
const INI = `(?<![${L}])`;
const FIM = `(?![${L}])`;
const SER = `(?:é|era|foi|são|está|estava)`;
const PADROES = [
  // não é X, é Y · não é X: é Y · não é X. É Y · não é X — é Y · não era X; era Y
  new RegExp(`${INI}n[ãa]o ${SER}${FIM}[^.!?\\n]{1,80}?[,:;.—–]\\s+${SER}${FIM}`, 'gi'),
  // isso não é X, mas Y · você não é X, só Y
  new RegExp(`${INI}n[ãa]o ${SER}${FIM}[^.!?\\n:;]{1,80}?,?\\s+(?:mas|só|apenas)${FIM}`, 'gi'),
  // não um X, mas Y
  new RegExp(`${INI}n[ãa]o (?:um|uma|o|a|os|as)${FIM}[^.!?\\n]{1,60}?,\\s*mas${FIM}`, 'gi'),
  // não por X, mas porque Y
  new RegExp(`${INI}n[ãa]o (?:por|porque)${FIM}[^.!?\\n]{1,80}?${INI}mas${FIM}`, 'gi'),
  // não X, e sim Y
  new RegExp(`${INI}n[ãa]o${FIM}[^.!?\\n]{1,60}?,\\s*e sim${FIM}`, 'gi'),
  // você não X: (você) Y — negação curta seguida de dois-pontos
  new RegExp(`${INI}n[ãa]o [a-zà-ú]+(?: [a-zà-ú]+)?\\s*:\\s+(?:você\\s+)?[a-zà-ú]`, 'gi'),
  // não se trata de X
  new RegExp(`${INI}n[ãa]o se trata de${FIM}`, 'gi'),
];

/**
 * Trechos do texto com contraste por negação.
 * @param {string} texto
 * @returns {string[]}
 */
export function acharContrastes(texto) {
  const t = String(texto || '');
  const achados = [];
  for (const re of PADROES) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(t))) {
      const ini = Math.max(0, t.lastIndexOf(' ', Math.max(0, m.index - 30)));
      achados.push({ i: m.index, trecho: t.slice(ini, m.index + m[0].length + 25).trim() });
    }
  }
  // Um trecho pego por dois padrões conta uma vez.
  return achados.sort((a, b) => a.i - b.i)
    .filter((a, k, xs) => k === 0 || a.i - xs[k - 1].i > 10)
    .map((a) => a.trecho);
}

// Nomes de sistema que contam como citação (pra rota de antes/depois).
const CITACAO = /\b(Sol em|Lua em|Vênus em|Marte em|Ascendente em|Nodo Norte|n[úu]mero (de vida|da alma|da expressão|\d{1,2})|ano pessoal|astrologia chinesa|anjo da (guarda|mente)|Kin\b|Human Design|seu signo|seu Sol)\b/gi;

/** Quantas vezes o texto cita um sistema pelo nome. */
export function contarCitacoes(texto) {
  return (String(texto || '').match(CITACAO) || []).length;
}

// ── Detector do REGRA_VOCABULARIO (dez/2026) ───────────────────────────────
// Roda na saída da IA (chamarClaude, lib/ia.js) antes de salvar. Não é
// exaustivo (como o acharContrastes acima) — pega as formas mais comuns pra
// medir antes/depois e pra disparar a regeneração de 1 tentativa.

// Gênero marcado perto de "você"/"sua"/"seu": mesma ideia do GENERO_SOCIAL
// de lib/socialEditorial.js, com a lista de palavras que realmente apareciam
// nos prompts/exemplos do Manual (a antiga REGRA DE GÊNERO as citava direto).
// Janela maior que a do social (60 ao em vez de 25): frases do Manual são
// mais longas.
const PERTO_DE_VOCE_MANUAL = `${INI}(?:voc[êe]|sua|seu)[^.!?\\n]{0,60}?`;
const RAIZES_GENERO_MANUAL = [
  'sobrecarregad', 'perdid', 'vist', 'sozinh', 'desprevenid', 'travad',
  'confus', 'insegur', 'pront', 'esgotad', 'r[áa]pid', 'azarad', 'rejeitad', 'expost', 'cansad', 'pres',
];
const GENERO_MANUAL_RE = RAIZES_GENERO_MANUAL.map((raiz) => new RegExp(`${PERTO_DE_VOCE_MANUAL}\\b${raiz}[oa]s?\\b`, 'i'));

// Certeza de destino: mesmas 2 frases do CERTEZA_SOCIAL (lib/socialEditorial.js),
// detector próprio aqui pra não cruzar import entre os dois módulos de estilo.
const DESTINO_RE = [
  /\bvoc[êe] veio\s+(?:pra|para)\b/i,
  /\bvoc[êe] est[áa] aqui\s+(?:pra|para)\b/i,
];

const HEDGE_RE = /\b(?:tende a|pode levar a)\b/i;

const PROMESSA_RE = [
  /\bvai (?:te )?curar\b/i,
  /\bsua sorte vai mudar\b/i,
  /\bo universo vai conspirar\b/i,
  /\bvai mudar (?:o seu destino|seu destino)\b/i,
];

const SAUDE_RE = /\b(?:ansiedade|depress[ãa]o|trauma|transtorno)s?\b/i;

/** Anda recursivamente por uma string, array ou objeto, juntando toda string. */
function todasAsStrings(valor, saida = []) {
  if (typeof valor === 'string') saida.push(valor);
  else if (Array.isArray(valor)) for (const v of valor) todasAsStrings(v, saida);
  else if (valor && typeof valor === 'object') for (const v of Object.values(valor)) todasAsStrings(v, saida);
  return saida;
}

/**
 * Problemas do REGRA_VOCABULARIO numa string, ou em qualquer objeto/array de
 * strings (a saída inteira de chamarClaude): contraste por negação (já
 * coberto pelo acharContrastes), gênero marcado, certeza de destino, hedge,
 * promessa de cura/sorte e linguagem de diagnóstico de saúde. Cada tipo de
 * problema conta 1x, não importa em quantos campos apareça.
 * @param {unknown} valor
 * @returns {string[]}
 */
export function problemasDeEstiloManual(valor) {
  const problemas = new Set();
  for (const texto of todasAsStrings(valor)) {
    if (acharContrastes(texto).length) problemas.add('contraste por negação (não é X, é Y)');
    if (GENERO_MANUAL_RE.some((re) => re.test(texto))) problemas.add('gênero marcado');
    if (DESTINO_RE.some((re) => re.test(texto))) problemas.add('certeza de destino (você veio pra)');
    if (HEDGE_RE.test(texto)) problemas.add('hedge (tende a / pode levar a)');
    if (PROMESSA_RE.some((re) => re.test(texto))) problemas.add('promessa de cura/sorte como fato');
    if (SAUDE_RE.test(texto)) problemas.add('linguagem de diagnóstico de saúde');
  }
  return [...problemas];
}

// ── Resumo das regenerações por estilo (migração 0040, dez/2026) ──────────
// Puro: recebe as linhas já lidas (lib/manualEstiloServidor.js busca no
// Supabase), devolve o resumo por seção pra prévia (/api/social/previa).

/**
 * Resumo de `ia_estilo_regeneracoes` por seção: quantas regeneraram, quantas
 * ficaram resolvidas na 2ª tentativa e quantas salvaram com problema mesmo
 * assim. Ordenado pela seção com mais regenerações primeiro.
 * @param {{ secao: string, resolvido: boolean }[]} linhas
 * @returns {{ linhas: { secao: string, total: number, resolvido: number, naoResolvido: number }[], total: { secao: 'total', total: number, resolvido: number, naoResolvido: number } }}
 */
export function resumoEstiloIA(linhas) {
  const porSecao = new Map();
  for (const l of linhas || []) {
    const s = l?.secao || 'desconhecida';
    if (!porSecao.has(s)) porSecao.set(s, { secao: s, total: 0, resolvido: 0, naoResolvido: 0 });
    const r = porSecao.get(s);
    r.total++;
    if (l.resolvido) r.resolvido++; else r.naoResolvido++;
  }
  const linhasOrdenadas = [...porSecao.values()].sort((a, b) => b.total - a.total || a.secao.localeCompare(b.secao));
  const total = {
    secao: 'total',
    total: linhasOrdenadas.reduce((s, l) => s + l.total, 0),
    resolvido: linhasOrdenadas.reduce((s, l) => s + l.resolvido, 0),
    naoResolvido: linhasOrdenadas.reduce((s, l) => s + l.naoResolvido, 0),
  };
  return { linhas: linhasOrdenadas, total };
}
