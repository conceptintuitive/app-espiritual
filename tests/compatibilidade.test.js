// Testes de lib/compatibilidade.js — `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SIGNOS, getCompatibilidade, getTopMatches } from '../lib/compatibilidade.js';
import { problemasDoPostSocial } from '../lib/socialEditorial.js';

const NOMES = SIGNOS.map((s) => s.nome);

test('getCompatibilidade: nota entre 40 e 97, headline e corpo presentes pra todo par (incluindo o mesmo signo 2x)', () => {
  for (const a of NOMES) {
    for (const b of NOMES) {
      const r = getCompatibilidade(a, b);
      assert.ok(r, `${a}-${b}`);
      assert.ok(r.score >= 40 && r.score <= 97, `${a}-${b}: ${r.score}`);
      assert.ok(r.headline && r.corpo, `${a}-${b}`);
    }
  }
});

test('sem o typo antigo ("quereM") e sem o framing fatalista antigo ("ou apagam, ou evaporam")', () => {
  for (const a of NOMES) {
    for (const b of NOMES) {
      const r = getCompatibilidade(a, b);
      assert.ok(!/quereM/.test(r.corpo), `${a}-${b}: ${r.corpo}`);
      assert.ok(!/ou apagam, ou evaporam/i.test(r.headline), `${a}-${b}: ${r.headline}`);
    }
  }
});

test('headline e corpo de todo par passam nas regras do post social (sem travessão, sem contraste por negação, sem fatalismo)', () => {
  for (const a of NOMES) {
    for (const b of NOMES) {
      const r = getCompatibilidade(a, b);
      assert.deepEqual(problemasDoPostSocial(r.headline), [], `${a}-${b} headline: ${r.headline}`);
      assert.deepEqual(problemasDoPostSocial(r.corpo), [], `${a}-${b} corpo: ${r.corpo}`);
    }
  }
});

test('getTopMatches continua funcionando depois da limpeza de texto', () => {
  const top = getTopMatches('Áries', 3);
  assert.equal(top.length, 3);
  for (const t of top) assert.deepEqual(problemasDoPostSocial(t.corpo), [], t.corpo);
});
