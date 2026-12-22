// Testes de lib/compatibilidadePares.js — `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SIGNOS } from '../lib/compatibilidade.js';
import {
  PARES, parSlug, parPorSlug, paresDoSigno, dadosDoPar, metaDoPar,
} from '../lib/compatibilidadePares.js';
import { problemasDoPostSocial } from '../lib/socialEditorial.js';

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
  // a ordem inversa não existe como página própria (next.config.js redireciona pra esta)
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

test('dadosDoPar: nota, headline/corpo e o parágrafo único (amor/briga/dica) presentes pra todo par', () => {
  for (const { a, b } of PARES) {
    const d = dadosDoPar(a, b);
    assert.ok(d, `${a}-${b}`);
    assert.ok(d.score >= 40 && d.score <= 97, `${a}-${b}`);
    assert.ok(d.headline && d.corpo, `${a}-${b}`);
    assert.ok(d.paragrafo, `${a}-${b}`);
    assert.match(d.paragrafo, /^No amor, /, `${a}-${b}: ${d.paragrafo}`);
    assert.match(d.paragrafo, /A briga mais comum/, `${a}-${b}: ${d.paragrafo}`);
    assert.match(d.paragrafo, /A dica é/, `${a}-${b}: ${d.paragrafo}`);
    assert.equal(d.mesmoSigno, a === b);
  }
});

test('dadosDoPar: par de signos diferentes nomeia os dois no lado do amor', () => {
  const d = dadosDoPar('Áries', 'Leão');
  assert.equal(d.mesmoSigno, false);
  assert.match(d.paragrafo, /Áries/);
  assert.match(d.paragrafo, /Leão/);
});

test('dadosDoPar: o mesmo signo com ele mesmo não duplica o nome sem necessidade no lado do amor', () => {
  const d = dadosDoPar('Touro', 'Touro');
  assert.equal(d.mesmoSigno, true);
  assert.match(d.paragrafo, /^No amor, Touro e Touro /);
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

test('o parágrafo (amor + briga + dica) e a description passam nas regras do post social em todo par', () => {
  for (const { a, b } of PARES) {
    const d = dadosDoPar(a, b);
    assert.deepEqual(problemasDoPostSocial(d.paragrafo), [], `${a}-${b}: ${d.paragrafo}`);
    const m = metaDoPar(a, b, d);
    assert.deepEqual(problemasDoPostSocial(m.description), [], m.description);
  }
});

test('as 6 combinações de briga/dica por modalidade existem e não se repetem entre si', () => {
  const brigas = new Set();
  const dicas = new Set();
  for (const { a, b } of PARES) {
    const d = dadosDoPar(a, b);
    // amor, briga e dica são cada um uma frase só (sem ponto interno), então
    // o parágrafo "amor. briga. dica." sempre separa certinho em 3 partes.
    const partes = d.paragrafo.split('. ');
    assert.equal(partes.length, 3, d.paragrafo);
    brigas.add(partes[1]);
    dicas.add(partes[2]);
  }
  assert.equal(brigas.size, 6, [...brigas].join('\n'));
  assert.equal(dicas.size, 6, [...dicas].join('\n'));
});
