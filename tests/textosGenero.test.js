// Textos fixos do BaZi e do Seu Dia sem gênero marcado (dez/2026).
// O site não sabe o gênero de quem lê: adjetivo ou particípio que descreve a
// pessoa não pode vir flexionado ("segura", "sozinha", "generosa",
// "desvalorizada", "apoiado"), nem a leitura pode se dividir por gênero
// ("Para mulheres, …"). Mesma regra do REGRA_VOCABULARIO de lib/manualEstilo.js.
//
// O detector do Manual (problemasDeEstiloManual) só olha um punhado de
// palavras logo depois de "você"; aqui a lista é maior e o contexto também:
// depois de verbo de ligação ("é", "fica", "se sente", "parece"…), no começo
// de frase ("Intensa, aberta e leal.") e perto de "você". Adjetivo que
// concorda com um substantivo ("ruptura criativa", "vínculo profundo") passa.
// Texto novo nesses arquivos que cair aqui: reescreva com substantivo ou verbo
// ("generosidade", "tem intuição", "por conta própria").

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { problemasDeEstiloManual } from '../lib/manualEstilo.js';

// lib/seuAno.js: os textos fixos da seção "Seu <ano>" do Manual, que vão pra pergunta da IA.
// lib/astroNatal.js e lib/manualCruzadoFoco.js: também vão pra pergunta da IA do Manual.
// lib/seuDiaManual.js: as pontes da linha "Do seu Manual" do Seu Dia.
const ARQUIVOS = ['lib/baziTextos.js', 'lib/seuDiaTextos.js', 'lib/baziCompatTextos.js', 'lib/seuAno.js', 'lib/astroNatal.js', 'lib/manualCruzadoFoco.js', 'lib/seuDiaManual.js'];

/** Strings literais do arquivo (aspas simples, duplas e crase), sem comentários. */
function literais(caminho) {
  const src = fs.readFileSync(new URL(`../${caminho}`, import.meta.url), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
  return [...src.matchAll(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g)]
    .map((m) => m[0].slice(1, -1))
    .filter((s) => /[a-zà-ú]{3,}\s/i.test(s)); // só texto corrido, não chave nem nome curto
}

const L = 'a-zA-Zà-úÀ-Ú0-9_';
const INI = `(?<![${L}])`;
const FIM = `(?![${L}])`;

// Adjetivos que descrevem gente. Forma masculina e feminina contam igual.
const RAIZES = [
  'generos', 'expansiv', 'caloros', 'intens', 'abert', 'romântic', 'atent', 'profund', 'cuidados',
  'dedicad', 'seletiv', 'curios', 'aventureir', 'intuitiv', 'imaginativ', 'devotad', 'misterios',
  'delicad', 'espert', 'charmos', 'teimos', 'corajos', 'magnétic', 'impulsiv', 'diplomátic', 'refinad',
  'ambicios', 'carismátic', 'visionári', 'orgulhos', 'sábi', 'discret', 'enérgic', 'apaixonad', 'criativ',
  'engenhos', 'divertid', 'competitiv', 'sincer', 'desconfiad', 'segur', 'quiet', 'vist',
  'arranhad', 'apoiad', 'cobrad', 'pront', 'cansad', 'travad', 'perdid', 'insegur', 'sobrecarregad',
  'esgotad', 'rápid', 'expost', 'confus', 'viv', 'diret', 'ocupad', 'focad', 'preparad', 'animad',
  'tranquil', 'produtiv', 'determinad', 'decidid', 'protegid', 'amad', 'valorizad', 'reconhecid',
  'irritad', 'nervos', 'carinhos', 'ciument', 'possessiv', 'fechad', 'estratégic', 'observador',
  'protetor', 'cuidador', 'trabalhador', 'poupador', 'conselheir',
];
const ADJ = `(?:${RAIZES.join('|')})(?:o|a|os|as|es)?`;
const LIGACAO = '(?:é|era|foi|está|estava|fica|ficar|fique|se sente|se sentir|parece|sai|ser|estar|vira|virar|se torna|nasceu)';
const INTENSIDADE = '(?:(?:mais|muito|tão|bem|meio|pouco)\\s+)?';
// Com artigo ou possessivo antes, é substantivo ("a calma", "a crítica", "o seu jeito direto").
const SEM_ARTIGO = `(?<!${INI}(?:a|o|as|os|um|uma|da|do|na|no|à|sua|seu|jeito)\\s)`;

const PADROES = [
  { motivo: 'adjetivo de pessoa depois de verbo de ligação', re: new RegExp(`${INI}${LIGACAO}\\s+${INTENSIDADE}${ADJ}${FIM}`, 'i') },
  // "Intensa, aberta e leal." / "Precisa, observadora, elegante": até 3 palavras da lista antes.
  { motivo: 'adjetivo de pessoa no começo da frase', re: new RegExp(`(?:^|[.!?:;—–]\\s*)(?:[a-zà-ú]+,\\s*){0,3}${ADJ}${FIM}`, 'i') },
  { motivo: 'adjetivo de pessoa perto de "você"', re: new RegExp(`${INI}voc[êe]${FIM}[^.!?;:]{0,40}?${INI}${SEM_ARTIGO}${ADJ}${FIM}|${INI}${SEM_ARTIGO}${ADJ}${FIM}[^.!?;:]{0,40}?${INI}voc[êe]${FIM}`, 'i') },
  { motivo: 'sozinho/sozinha', re: new RegExp(`${INI}sozinh[oa]s?${FIM}`, 'i') },
  { motivo: 'particípio que descreve a pessoa', re: new RegExp(`${INI}(?:moldad|encurralad|desvalorizad|enganad)[oa]s?${FIM}`, 'i') },
  { motivo: 'leitura dividida por gênero', re: new RegExp(`${INI}(?:mulher|mulheres|homem|homens)${FIM}`, 'i') },
  { motivo: 'flexão entre parênteses', re: /[a-zà-ú]\((?:a|o|as|os)\)/i },
];

/** Problemas de gênero num texto: [] quando está limpo. */
function generoMarcado(texto) {
  return PADROES.filter((p) => p.re.test(texto)).map((p) => p.motivo);
}

test('o detector pega as formas que existiam e deixa passar a concordância com substantivo', () => {
  for (const ruim of [
    'Romântica, atenta aos detalhes, cria vínculo profundo.',
    'Você é generosa, expansiva, calorosa e impossível de não notar.',
    'Você se sente mais segura e independente.',
    'Faça sozinha o que depende só de você.',
    'Quando se sente desvalorizada, esfria sem avisar.',
    'quem responde com orgulho sai arranhada.',
    'Precisa, observadora, elegante e exigente.',
    'Para mulheres, é a estrela clássica do parceiro.',
    'Você é Sábio(a) por natureza.',
    'Ana se sente apoiado e cresce perto de Bia.',
  ]) assert.ok(generoMarcado(ruim).length, `devia reprovar: ${ruim}`);
  for (const bom of [
    'Ano de ruptura criativa: você questiona chefe, regra e estrutura.',
    'Romantismo e atenção aos detalhes: cria vínculo profundo.',
    'A Madeira dá ao seu animal crescimento, generosidade e visão — uma versão mais cooperativa e idealista.',
    'Faça por conta própria o que depende só de você.',
    'Atração intensa, cheia de desafio.',
  ]) assert.deepEqual(generoMarcado(bom), [], `devia passar: ${bom}`);
});

for (const arquivo of ARQUIVOS) {
  test(`${arquivo}: nenhum texto marca o gênero de quem lê`, () => {
    const achados = literais(arquivo)
      .map((t) => ({ t, p: generoMarcado(t) }))
      .filter((x) => x.p.length)
      .map((x) => `${x.p.join(', ')}: "${x.t.slice(0, 140)}"`);
    assert.deepEqual(achados, []);
  });

  test(`${arquivo}: passa nas regras de estilo do Manual (contraste, destino, hedge, promessa, saúde)`, () => {
    const achados = literais(arquivo)
      .map((t) => ({ t, p: problemasDeEstiloManual(t) }))
      .filter((x) => x.p.length)
      .map((x) => `${x.p.join(', ')}: "${x.t.slice(0, 140)}"`);
    assert.deepEqual(achados, []);
  });
}

test('a extração de textos enxerga os arquivos inteiros', () => {
  // Trava contra o teste passar "vazio" se a leitura dos literais quebrar.
  assert.ok(literais('lib/baziTextos.js').length > 150);
  assert.ok(literais('lib/seuDiaTextos.js').length > 100);
  assert.ok(literais('lib/baziCompatTextos.js').length > 30);
  assert.ok(literais('lib/seuAno.js').length > 30);
});
