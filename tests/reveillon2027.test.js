// Testes de lib/reveillon2027.js — npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CORES_ANO_PESSOAL, ANOS_PESSOAIS, ANO_UNIVERSAL_2027, corDoAnoPessoal, metaReveillon } from '../lib/reveillon2027.js';
import { problemasDoTexto } from '../lib/socialEditorial.js';
import { calcularAnoPessoal } from '../lib/calculos.js';

test('tabela: 1–9, 11, 22 e 33, cada um com cor, hex válido e tema de 1 frase', () => {
  assert.deepEqual(ANOS_PESSOAIS, [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 22, 33]);
  for (const n of ANOS_PESSOAIS) {
    const c = CORES_ANO_PESSOAL[n];
    assert.ok(c, `Ano Pessoal ${n} tem entrada`);
    assert.ok(c.cor && typeof c.cor === 'string');
    assert.match(c.hex, /^#[0-9A-Fa-f]{6}$/, `${c.cor}: hex válido`);
    const frases = c.tema.split(/(?<=[.!?])\s+/).filter(Boolean);
    assert.equal(frases.length, 1, `${c.cor}: tema em 1 frase só (${c.tema})`);
  }
  assert.deepEqual([11, 22, 33].map((n) => !!CORES_ANO_PESSOAL[n].mestre), [true, true, true]);
  assert.equal(new Set(Object.values(CORES_ANO_PESSOAL).map((c) => c.cor)).size, ANOS_PESSOAIS.length, 'cores diferentes entre si');
});

test('cores batem com as pedidas: 1 vermelho … 9 branco, 11 prata, 22 dourado', () => {
  const esperado = { 1: 'vermelho', 2: 'laranja', 3: 'amarelo', 4: 'verde', 5: 'azul-claro', 6: 'azul-marinho', 7: 'violeta', 8: 'vinho', 9: 'branco', 11: 'prata', 22: 'dourado' };
  for (const [n, cor] of Object.entries(esperado)) assert.equal(CORES_ANO_PESSOAL[n].cor, cor);
});

test('regras da marca: sem promessa, sem "sorte"/"sortudo", sem hedge nem fatalismo', () => {
  for (const c of Object.values(CORES_ANO_PESSOAL)) {
    assert.deepEqual(problemasDoTexto(c.tema), [], c.tema);
    assert.doesNotMatch(c.tema, /\bsorte\b|\bsortud[ao]\b|\bazar\b/i, c.tema);
  }
});

test('2027 = Ano Universal 11 (2+0+2+7), prata', () => {
  assert.equal(ANO_UNIVERSAL_2027, 11);
  assert.equal(corDoAnoPessoal(11).cor, 'prata');
});

test('corDoAnoPessoal: devolve null pra número fora da tabela', () => {
  assert.equal(corDoAnoPessoal(10), null);
  assert.equal(corDoAnoPessoal(0), null);
});

test('calcularAnoPessoal em 2027 sempre cai num número da tabela (sanidade, 1955–2010)', () => {
  for (let ano = 1955; ano <= 2010; ano += 5) {
    for (const [mes, dia] of [[1, 15], [6, 30], [12, 1]]) {
      const n = calcularAnoPessoal(`${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`, 2027);
      assert.ok(CORES_ANO_PESSOAL[n], `Ano Pessoal ${n} (nasc. ${ano}-${mes}-${dia}) está na tabela`);
    }
  }
});

test('meta: title e description dentro do limite do Google, assunto antes da marca', () => {
  const { title, description, url } = metaReveillon();
  assert.ok(title.length <= 65, title);
  assert.ok(description.length <= 158, description);
  assert.match(title, /Intuitive Concept$/);
  assert.equal(url, 'https://intuitiveconcept.com.br/cor-do-reveillon-2027');
  assert.deepEqual(problemasDoTexto(description), []);
});
