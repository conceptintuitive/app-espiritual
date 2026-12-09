// Testes de lib/psicomatrizTextos.js — npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CASAS, LINHAS_TEXTOS, tierDaLinha, chaveDaCasa, metaPsicomatriz, ORIGEM_TEXTO, NOTA_VARIANTE_2000, EXEMPLO_DATA,
} from '../lib/psicomatrizTextos.js';
import { LINHAS } from '../lib/psicomatriz.js';
import { problemasDeEstiloManual } from '../lib/manualEstilo.js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

test('CASAS: as 9 casas, cada uma com os 6 textos (0 a 5)', () => {
  assert.deepEqual(Object.keys(CASAS).map(Number).sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  for (const n of Object.keys(CASAS)) {
    const casa = CASAS[n];
    assert.ok(casa.titulo, `casa ${n} sem título`);
    for (const q of ['0', '1', '2', '3', '4', '5']) {
      assert.ok(typeof casa.textos[q] === 'string' && casa.textos[q].length > 0, `casa ${n}.textos.${q}`);
    }
  }
});

test('LINHAS_TEXTOS: as 8 linhas batem com lib/psicomatriz.js#LINHAS, cada uma com os 4 textos', () => {
  assert.deepEqual(Object.keys(LINHAS_TEXTOS).sort(), Object.keys(LINHAS).sort());
  for (const chave of Object.keys(LINHAS_TEXTOS)) {
    const linha = LINHAS_TEXTOS[chave];
    assert.deepEqual(linha.casas, LINHAS[chave], `casas de ${chave} não batem com lib/psicomatriz.js`);
    assert.ok(linha.titulo);
    for (const tier of ['vazia', 'baixa', 'media', 'alta']) {
      assert.ok(typeof linha.textos[tier] === 'string' && linha.textos[tier].length > 0, `${chave}.textos.${tier}`);
    }
  }
});

test('tierDaLinha: 0 vazia, 1-2 baixa, 3-4 media, 5+ alta', () => {
  assert.equal(tierDaLinha(0), 'vazia');
  assert.equal(tierDaLinha(1), 'baixa');
  assert.equal(tierDaLinha(2), 'baixa');
  assert.equal(tierDaLinha(3), 'media');
  assert.equal(tierDaLinha(4), 'media');
  assert.equal(tierDaLinha(5), 'alta');
  assert.equal(tierDaLinha(12), 'alta');
});

test('chaveDaCasa: 0 a 4 batem exato, 5 ou mais vira "5"', () => {
  assert.equal(chaveDaCasa(0), '0');
  assert.equal(chaveDaCasa(4), '4');
  assert.equal(chaveDaCasa(5), '5');
  assert.equal(chaveDaCasa(9), '5');
  assert.equal(chaveDaCasa(undefined), '0');
});

test('Todos os textos (casas + linhas + origem + nota) passam no detector de regras da marca', () => {
  const todos = [
    ...Object.values(CASAS).flatMap((c) => Object.values(c.textos)),
    ...Object.values(LINHAS_TEXTOS).flatMap((l) => Object.values(l.textos)),
    ORIGEM_TEXTO,
    NOTA_VARIANTE_2000,
  ];
  for (const texto of todos) {
    assert.deepEqual(problemasDeEstiloManual(texto), [], `problema em: "${texto}"`);
  }
});

test('Origem: as casas e linhas nunca trazem milenar/Pitágoras (só a nota de origem, e lá sempre negado)', () => {
  // Casas e linhas não falam de origem do método — não deviam mencionar isso.
  for (const [nome, texto] of [...Object.entries(CASAS).map(([n, c]) => [`CASAS.${n}`, JSON.stringify(c)]), ...Object.entries(LINHAS_TEXTOS).map(([n, l]) => [`LINHAS_TEXTOS.${n}`, JSON.stringify(l)])]) {
    assert.doesNotMatch(texto, /milenar|pit[áa]goras/i, `${nome} não devia mencionar milenar/Pitágoras: "${texto}"`);
  }
  // ORIGEM_TEXTO é o único lugar que fala nisso, e sempre negando.
  assert.match(ORIGEM_TEXTO, /m[ée]todo moderno/i);
  assert.match(ORIGEM_TEXTO, /n[ãa]o [ée][^.]*milenar/i, 'tem que negar explicitamente ser milenar');
  assert.match(ORIGEM_TEXTO, /(?:n[ãa]o|nem) foi criado por pit[áa]goras/i, 'tem que negar explicitamente ter sido criado por Pitágoras');
});

test('NOTA_VARIANTE_2000: o texto exato pedido pela Bianca', () => {
  assert.equal(
    NOTA_VARIANTE_2000,
    'Usamos a fórmula original do método, igual para qualquer ano de nascimento. Alguns sites somam 19 pra quem nasceu depois de 2000; essa variante não faz parte do método original.',
  );
});

test('metaPsicomatriz: title/description pra "quadrado de Pitágoras numerologia" e "psicomatriz"', () => {
  const { title, description, url } = metaPsicomatriz();
  assert.match(title, /Quadrado de Pit[áa]goras/i);
  assert.match(title, /Psicomatriz/i);
  assert.match(description, /Psicomatriz|Quadrado de Pit[áa]goras/i);
  assert.equal(url, 'https://intuitiveconcept.com.br/quadrado-de-pitagoras');
});

test('lib/psicomatrizTextos.js: sem travessão e sem contraste invertido ", não " (pedido da Bianca, dez/2026)', () => {
  const caminho = fileURLToPath(new URL('../lib/psicomatrizTextos.js', import.meta.url));
  const conteudo = readFileSync(caminho, 'utf8');
  assert.ok(!conteudo.includes('—'), 'o arquivo não pode ter travessão (—) — reescreve como afirmação direta');
  assert.ok(!conteudo.includes(', não '), 'o arquivo não pode ter o contraste invertido ", não " (ex.: "agendado, não esperado")');
  assert.ok(!conteudo.includes('costumam'), 'o arquivo não pode usar "costumam"');
});

test('EXEMPLO_DATA: bate com o exemplo de referência (21/12/1994)', () => {
  assert.equal(EXEMPLO_DATA.iso, '1994-12-21');
  assert.equal(EXEMPLO_DATA.rotulo, '21/12/1994');
});
