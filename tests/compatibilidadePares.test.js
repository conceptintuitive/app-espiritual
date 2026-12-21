// Testes de lib/compatibilidadePares.js — `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SIGNOS } from '../lib/compatibilidade.js';
import {
  PARES, parSlug, parPorSlug, paresDoSigno, dadosDoPar, metaDoPar,
} from '../lib/compatibilidadePares.js';
import { problemasDoTexto } from '../lib/socialEditorial.js';

const NOMES = SIGNOS.map((s) => s.nome);

test('78 pares (66 combinações + 12 do mesmo signo), slugs únicos', () => {
  assert.equal(PARES.length, 78);
  assert.equal(new Set(PARES.map((p) => p.slug)).size, 78);
  for (const p of PARES) {
    assert.match(p.slug, /^[a-z]+-e-[a-z]+$/, p.slug);
  }
  assert.equal(PARES.filter((p) => p.a === p.b).length, 12);
});

test('parSlug e parPorSlug fazem o caminho de ida e volta; ordem zodiacal fixa no slug', () => {
  assert.equal(parSlug('Áries', 'Touro'), 'aries-e-touro');
  assert.equal(parPorSlug('aries-e-touro').a, 'Áries');
  assert.equal(parPorSlug('aries-e-touro').b, 'Touro');
  // a ordem inversa não existe como página própria (evita conteúdo duplicado)
  assert.equal(parPorSlug('touro-e-aries'), null);
  assert.equal(parPorSlug('nao-existe'), null);
});

test('paresDoSigno: 12 pares por signo (incluindo ele com ele mesmo), 1 por outro signo', () => {
  for (const nome of NOMES) {
    const pares = paresDoSigno(nome);
    assert.equal(pares.length, 12);
    assert.equal(new Set(pares.map((p) => p.slug)).size, 12);
    assert.ok(pares.some((p) => p.outro === nome)); // ele com ele mesmo está na lista
    for (const p of pares) {
      assert.ok(PARES.some((par) => par.slug === p.slug), p.slug);
    }
  }
});

test('dadosDoPar: nota, texto do elemento, modalidade e regentes presentes pra todo par', () => {
  for (const { a, b } of PARES) {
    const d = dadosDoPar(a, b);
    assert.ok(d, `${a}-${b}`);
    assert.ok(d.score >= 40 && d.score <= 97, `${a}-${b}`);
    assert.ok(d.headline && d.corpo, `${a}-${b}`);
    assert.ok(d.modalidade?.texto, `${a}-${b}`);
    assert.ok(d.textoRegentes, `${a}-${b}`);
    assert.equal(d.mesmoSigno, a === b);
  }
});

test('dadosDoPar: par de signos diferentes', () => {
  const d = dadosDoPar('Áries', 'Leão');
  assert.equal(d.mesmoSigno, false);
  assert.equal(d.tracoA, 'iniciativa e impulso');
  assert.equal(d.tracoB, 'brilho e lealdade');
  assert.equal(d.regenteA, 'Marte');
  assert.equal(d.regenteB, 'Sol');
  assert.equal(d.textoRegentes, 'O regente de Áries é Marte. O regente de Leão é Sol.');
  assert.match(d.modalidade.texto, /Áries/);
  assert.match(d.modalidade.texto, /Leão/);
});

test('dadosDoPar: o mesmo signo com ele mesmo não repete a linha do regente', () => {
  const d = dadosDoPar('Touro', 'Touro');
  assert.equal(d.mesmoSigno, true);
  assert.equal(d.textoRegentes, 'O regente de Touro é Vênus.');
  assert.equal((d.textoRegentes.match(/Touro/g) || []).length, 1);
});

test('metaDoPar: título e description dentro do limite, com o nome dos dois signos', () => {
  for (const { a, b } of PARES) {
    const d = dadosDoPar(a, b);
    const m = metaDoPar(a, b, d);
    assert.ok(m.title.length <= 80, m.title);
    assert.ok(m.description.length <= 158, m.description);
    assert.ok(m.title.includes(a), m.title);
    if (a !== b) assert.ok(m.title.includes(b), m.title);
  }
});

test('textos novos (modalidade + regentes) passam nas regras da marca em todo par', () => {
  for (const { a, b } of PARES) {
    const d = dadosDoPar(a, b);
    assert.deepEqual(problemasDoTexto(d.modalidade.texto), [], `${a}-${b}: ${d.modalidade.texto}`);
    assert.deepEqual(problemasDoTexto(d.textoRegentes), [], `${a}-${b}: ${d.textoRegentes}`);
    const m = metaDoPar(a, b, d);
    assert.deepEqual(problemasDoTexto(m.description), [], m.description);
  }
});

test('as 6 combinações de modalidade existem e não têm texto repetido entre si', () => {
  const textos = new Set();
  for (const { a, b } of PARES) {
    const d = dadosDoPar(a, b);
    // ignora o nome dos signos pra comparar só o "molde" da frase
    const molde = d.modalidade.texto.replaceAll(a, '§').replaceAll(b, '§');
    textos.add(molde);
  }
  assert.equal(textos.size, 6);
});
