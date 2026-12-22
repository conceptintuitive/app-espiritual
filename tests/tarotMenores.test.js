// Testes de lib/tarotMenores.js — npm test. Mesmas regras de estilo e
// repetição dos 22 Arcanos Maiores (tests/tarotTiragens.test.js), escaladas
// pra naipes de 14 cartas: nenhuma fórmula de abertura aparece em mais de 3
// das 14 cartas de um naipe, por campo (equivalente ao "máx. 3 de 22" dos
// Maiores, generoso o bastante pra não brigar com conectores naturais do
// português). Roda sobre QUALQUER naipe que já tenha conteúdo (Object.keys
// de CARTAS_MENORES com length > 0) — sem exigir que os 4 já existam.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NAIPES, CARTAS_MENORES, ORDEM_NUMERO, todasAsCartasMenores, cartaMenorPorSlug, vizinhosMenor, metaDoArcanoMenor } from '../lib/tarotMenores.js';
import { problemasDoTexto } from '../lib/socialEditorial.js';

const CAMPOS = ['significado', 'amor', 'trabalhoDinheiro', 'voce', 'conselho', 'sombra', 'essencia'];

function naipesComConteudo() {
  return Object.entries(CARTAS_MENORES).filter(([, cartas]) => cartas.length > 0);
}

test('NAIPES: os 4 naipes com elemento, símbolo e tema', () => {
  assert.deepEqual(Object.keys(NAIPES), ['copas', 'espadas', 'paus', 'ouros']);
  for (const n of Object.values(NAIPES)) {
    assert.ok(n.nome && n.elemento && n.simbolo && n.tema);
  }
});

test('ORDEM_NUMERO: 14 nomes, Ás a Rei', () => {
  assert.equal(ORDEM_NUMERO.length, 14);
  assert.equal(ORDEM_NUMERO[0], 'Ás');
  assert.deepEqual(ORDEM_NUMERO.slice(-4), ['Valete', 'Cavaleiro', 'Rainha', 'Rei']);
});

test('cada naipe com conteúdo tem exatamente 14 cartas, nome/slug/imagem derivados certo, sem campo vazio', () => {
  for (const [naipeKey, cartas] of naipesComConteudo()) {
    assert.equal(cartas.length, 14, naipeKey);
    cartas.forEach((c, i) => {
      assert.equal(c.numero, i + 1);
      assert.equal(c.naipe, naipeKey);
      assert.equal(c.nome, `${ORDEM_NUMERO[i]} de ${NAIPES[naipeKey].nome}`);
      assert.ok(c.slug.length > 0 && !/[^a-z0-9-]/.test(c.slug), c.slug);
      assert.ok(c.imagem.startsWith(`/tarot/1909/menores/${naipeKey}/`));
      for (const campo of CAMPOS) assert.ok(typeof c[campo] === 'string' && c[campo].trim().length > 0, `${c.nome}.${campo}`);
      assert.ok(!('significadoInvertido' in c), `${c.nome} não deveria ter significadoInvertido ainda`);
    });
    // slugs únicos dentro do naipe
    const slugs = cartas.map((c) => c.slug);
    assert.equal(new Set(slugs).size, slugs.length, `slugs duplicados em ${naipeKey}`);
  }
});

test('todas as cartas com conteúdo passam em problemasDoTexto (regras da marca)', () => {
  for (const c of todasAsCartasMenores()) {
    for (const campo of CAMPOS) {
      assert.deepEqual(problemasDoTexto(c[campo]), [], `${c.nome}.${campo}: ${c[campo]}`);
    }
  }
});

test('sem travessão em nenhum campo', () => {
  for (const c of todasAsCartasMenores()) {
    for (const campo of CAMPOS) {
      assert.doesNotMatch(c[campo], /[—–]/, `${c.nome}.${campo}`);
    }
  }
});

test('essencia: frase curta (até 8 palavras) em toda carta', () => {
  for (const c of todasAsCartasMenores()) {
    const n = c.essencia.trim().split(/\s+/).length;
    assert.ok(n <= 8, `${c.nome}: essencia com ${n} palavras`);
  }
});

test('"mais do que" quase não aparece (máx. 1 por naipe, somando os 7 campos das 14 cartas)', () => {
  for (const [naipeKey, cartas] of naipesComConteudo()) {
    let total = 0;
    for (const c of cartas) for (const campo of CAMPOS) total += (c[campo].match(/mais do que/gi) || []).length;
    assert.ok(total <= 1, `${naipeKey}: "mais do que" aparece ${total}x`);
  }
});

test('amor/trabalhoDinheiro/voce não começam anunciando o tema ("No ", "Na ", "Nos ", "Quando o assunto")', () => {
  const RE = /^(No |Na |Nos |Quando o assunto)/i;
  for (const [naipeKey, cartas] of naipesComConteudo()) {
    for (const campo of ['amor', 'trabalhoDinheiro', 'voce']) {
      const n = cartas.filter((c) => RE.test(c[campo])).length;
      assert.ok(n <= 3, `${naipeKey}.${campo}: ${n}/14 começam anunciando o tema (máx. 3)`);
    }
  }
});

test('nenhuma fórmula de abertura repete em mais de 3 das 14 cartas de um naipe, por campo', () => {
  // Lista enxuta de aberturas comuns no tom da casa — não é exaustiva, é o
  // mesmo tipo de checagem de tests/tarotTiragens.test.js#semRepeticaoDemais,
  // adaptada pros Menores.
  const ABERTURAS = {
    sombra: ['Vale observar', 'Um ponto de cuidado', 'Repare em', 'Repare no', 'Repare numa', 'Cuidado com', 'Convém notar', 'O risco aqui é', 'Um detalhe que pode passar batido'],
    voce: ['O momento pede', 'O momento convida', 'O convite é', 'Isso tem a ver com', 'O chamado aqui é', 'O momento aponta'],
    conselho: ['Vale a pena', 'Ajuda', 'Costuma'],
  };
  for (const [naipeKey, cartas] of naipesComConteudo()) {
    for (const [campo, aberturas] of Object.entries(ABERTURAS)) {
      for (const sub of aberturas) {
        const n = cartas.filter((c) => c[campo].toLowerCase().includes(sub.toLowerCase())).length;
        assert.ok(n <= 3, `${naipeKey}.${campo}: "${sub}" aparece em ${n}/14 (máx. 3)`);
      }
    }
  }
});

test('vizinhosMenor: ordem circular dentro do naipe (o Rei volta pro Ás)', () => {
  for (const [naipeKey, cartas] of naipesComConteudo()) {
    const { anterior } = vizinhosMenor(naipeKey, 1); // Ás
    assert.equal(anterior.nome, cartas[13].nome); // Rei
    const { proximo } = vizinhosMenor(naipeKey, 14); // Rei
    assert.equal(proximo.nome, cartas[0].nome); // Ás
  }
});

test('cartaMenorPorSlug: acha pelo naipe e slug certos, null se não existir ou naipe errado', () => {
  for (const [naipeKey, cartas] of naipesComConteudo()) {
    const primeira = cartas[0];
    assert.equal(cartaMenorPorSlug(naipeKey, primeira.slug)?.nome, primeira.nome);
    assert.equal(cartaMenorPorSlug('naipe-que-nao-existe', primeira.slug), null);
    assert.equal(cartaMenorPorSlug(naipeKey, 'slug-que-nao-existe'), null);
  }
});

test('metaDoArcanoMenor: title com o nome da carta, description até 158 caracteres', () => {
  for (const c of todasAsCartasMenores()) {
    const { title, description } = metaDoArcanoMenor(c);
    assert.ok(title.includes(c.nome));
    assert.ok(description.length <= 158, `${c.nome}: description com ${description.length} caracteres`);
  }
});
