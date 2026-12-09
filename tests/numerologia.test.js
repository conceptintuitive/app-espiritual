// Testes de lib/numerologia.js — npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { anoPessoal2027, contaAnoPessoal2027, mesPessoal2027, mesesPessoais2027 } from '../lib/numerologia.js';

test('anoPessoal2027: soma dia + mês + 2027, reduzido, sem passar por mestre', () => {
  // 25/12 + 2027: "25122027" -> 2+5+1+2+2+0+2+7 = 21 -> 2+1 = 3 (nunca 11/22 no caminho)
  assert.deepEqual(anoPessoal2027('1990-12-25'), { numero: 3, mestre: null });
  // 01/01 + 2027: "112027" -> 1+1+2+0+2+7 = 13 -> 1+3 = 4
  assert.deepEqual(anoPessoal2027('1995-01-01'), { numero: 4, mestre: null });
});

test('anoPessoal2027: marca mestre 22 quando a primeira soma já dá 22 (base 4)', () => {
  // 09/02 + 2027: "922027" -> 9+2+2+0+2+7 = 22 (mestre) -> 2+2 = 4
  const r = anoPessoal2027('1990-02-09');
  assert.deepEqual(r, { numero: 4, mestre: 22 });
});

test('anoPessoal2027: marca mestre 11 quando a soma passa por ele no meio da redução (base 2)', () => {
  // 29/07 + 2027: "2972027" -> 2+9+7+2+0+2+7 = 29 -> 2+9 = 11 (mestre) -> 1+1 = 2
  const r = anoPessoal2027('1990-07-29');
  assert.deepEqual(r, { numero: 2, mestre: 11 });
});

test('anoPessoal2027: o ano de nascimento não entra na conta', () => {
  assert.deepEqual(anoPessoal2027('1980-03-10'), anoPessoal2027('2005-03-10'));
  assert.deepEqual(anoPessoal2027('1950-07-04'), anoPessoal2027('2010-07-04'));
});

test('anoPessoal2027: numero final sempre 1–9, mestre sempre 11, 22 ou null', () => {
  for (let mes = 1; mes <= 12; mes++) {
    for (let dia = 1; dia <= 28; dia++) {
      const d = `1990-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
      const r = anoPessoal2027(d);
      assert.ok(Number.isInteger(r.numero) && r.numero >= 1 && r.numero <= 9, `${d} => ${r.numero}`);
      assert.ok(r.mestre === null || r.mestre === 11 || r.mestre === 22, `${d} => mestre ${r.mestre}`);
    }
  }
});

test('anoPessoal2027: data ausente ou inválida devolve null', () => {
  assert.equal(anoPessoal2027(''), null);
  assert.equal(anoPessoal2027(null), null);
  assert.equal(anoPessoal2027('data-invalida'), null);
  assert.equal(anoPessoal2027('1990-13-40'), null);
});

test('contaAnoPessoal2027: dígitos e soma batem com o resultado final (já 1–9)', () => {
  const c = contaAnoPessoal2027('1990-12-25');
  assert.deepEqual(c.digitos, ['2', '5', '1', '2', '2', '0', '2', '7']);
  assert.equal(c.soma, 21);
  assert.equal(c.resultado, 3);
  assert.equal(c.resultado, anoPessoal2027('1990-12-25').numero);
});

test('contaAnoPessoal2027: resultado final continua 1–9 mesmo passando por mestre', () => {
  assert.equal(contaAnoPessoal2027('1990-02-09').resultado, 4);
  assert.equal(contaAnoPessoal2027('1990-07-29').resultado, 2);
});

test('contaAnoPessoal2027: data inválida devolve null', () => {
  assert.equal(contaAnoPessoal2027('xyz'), null);
});

test('mesPessoal2027: Ano Pessoal + número do mês, reduzido a 1–9', () => {
  assert.equal(mesPessoal2027(9, 3), 3); // 12 -> 3
  assert.equal(mesPessoal2027(9, 9), 9); // 18 -> 9
  assert.equal(mesPessoal2027(5, 7), 3); // 12 -> 3
  assert.equal(mesPessoal2027(1, 1), 2);
});

test('mesPessoal2027: entrada inválida devolve null', () => {
  assert.equal(mesPessoal2027(null, 3), null);
  assert.equal(mesPessoal2027(5, 13), null);
  assert.equal(mesPessoal2027(5, 0), null);
});

test('mesesPessoais2027: 12 meses em ordem, cada um 1–9', () => {
  const meses = mesesPessoais2027(7);
  assert.equal(meses.length, 12);
  assert.deepEqual(meses.map((m) => m.mes), Array.from({ length: 12 }, (_, i) => i + 1));
  for (const m of meses) assert.ok(m.numero >= 1 && m.numero <= 9);
  assert.equal(meses[0].numero, mesPessoal2027(7, 1));
  assert.equal(meses[11].numero, mesPessoal2027(7, 12));
});

test('mesesPessoais2027: Ano Pessoal inválido devolve lista vazia', () => {
  assert.deepEqual(mesesPessoais2027(null), []);
});
