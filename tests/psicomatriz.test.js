// Testes de lib/psicomatriz.js — npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcularNumeros, calcularGrade, calcularPsicomatriz, somaLinha, LINHAS } from '../lib/psicomatriz.js';

test('calcularNumeros: exemplo de referência 21/12/1994 → 29, 11, 25, 7', () => {
  const n = calcularNumeros('1994-12-21');
  assert.equal(n.primeiro, 29);
  assert.equal(n.segundo, 11);
  assert.equal(n.terceiro, 25);
  assert.equal(n.quarto, 7);
  assert.equal(n.terceiroNegativo, false);
});

test('calcularGrade: exemplo de referência 21/12/1994 → 11111 / 2222 / vazio / 4 / 5 / vazio / 7 / vazio / 999', () => {
  const g = calcularGrade('1994-12-21');
  assert.deepEqual(g, { 1: 5, 2: 4, 3: 0, 4: 1, 5: 1, 6: 0, 7: 1, 8: 0, 9: 3 });
});

test('calcularNumeros: data inválida ou ausente devolve null', () => {
  assert.equal(calcularNumeros(''), null);
  assert.equal(calcularNumeros('lixo'), null);
  assert.equal(calcularNumeros('1994-13-40'), null);
  assert.equal(calcularGrade('lixo'), null);
});

// Nascido em 2000+: a mesma fórmula do 3º número pode dar negativo (o ano
// contribui com algarismos pequenos) — usamos o valor absoluto. 09/01/2000:
// 1º = 9+1+2+0+0+0 = 12; "primeiro algarismo do dia" de um dia de 1 dígito
// (9) é o próprio 9; 3º bruto = 12 − 2×9 = −6 → |−6| = 6.
test('calcularNumeros: nascido em 2000+ pode dar 3º número negativo antes do valor absoluto (09/01/2000)', () => {
  const n = calcularNumeros('2000-01-09');
  assert.equal(n.primeiro, 12);
  assert.equal(n.segundo, 3);
  assert.equal(n.terceiroNegativo, true, 'o bruto (12 − 18 = −6) é negativo antes do valor absoluto');
  assert.equal(n.terceiro, 6, 'valor absoluto: |−6| = 6');
  assert.equal(n.quarto, 6);
});

test('calcularGrade: mesma data de 2000+ (09/01/2000), com os dígitos do 3º/4º já em valor absoluto', () => {
  const g = calcularGrade('2000-01-09');
  assert.deepEqual(g, { 1: 2, 2: 2, 3: 1, 4: 0, 5: 0, 6: 2, 7: 0, 8: 0, 9: 1 });
});

// Guarda contra dia/mês invertidos: com dia ≤ 12 (poderia ser lido como mês),
// só o 1º número (soma de todos os dígitos) é igual nos dois casos — ele não
// muda de ordem porque é só uma soma. O 3º número, que usa especificamente o
// primeiro algarismo do DIA, é o que desmascararia a troca: 5 de novembro de
// 1990 dá 3º = 16; se o código trocasse e lesse como 11 de maio, daria 24.
test('calcularNumeros: dia ≤ 12 com mês diferente não inverte dia/mês (05/11/1990)', () => {
  const correto = calcularNumeros('1990-11-05'); // 5 de novembro
  assert.equal(correto.primeiro, 26);
  assert.equal(correto.segundo, 8);
  assert.equal(correto.terceiro, 16);
  assert.equal(correto.quarto, 7);
  const comoSeFosseTrocado = calcularNumeros('1990-05-11'); // hipótese: 11 de maio
  assert.notEqual(correto.terceiro, comoSeFosseTrocado.terceiro, 'se trocasse dia/mês o 3º número seria outro (24)');
});

test('primeiro algarismo do dia: dia de 1 dígito é ele mesmo; dia de 2 dígitos é a dezena', () => {
  assert.equal(calcularNumeros('1990-01-05').terceiroNegativo, false);
  // dia 5: primeiro algarismo = 5 (não 0) — confirmado batendo o 3º número à mão.
  const n5 = calcularNumeros('1996-03-05'); // "5"+"3"+"1996" = 5+3+1+9+9+6=33; 33-2*5=23
  assert.equal(n5.primeiro, 33);
  assert.equal(n5.terceiro, 23);
  const n21 = calcularNumeros('1996-03-21'); // dia 21: primeiro algarismo = 2
  assert.equal(n21.terceiro, n21.primeiro - 4);
});

test('somaLinha e LINHAS: colunas 1-2-3/4-5-6/7-8-9, linhas e diagonais corretas', () => {
  assert.deepEqual(LINHAS.linha1, [1, 2, 3]);
  assert.deepEqual(LINHAS.coluna2, [2, 5, 8]);
  assert.deepEqual(LINHAS.diagonal1, [1, 5, 9]);
  assert.deepEqual(LINHAS.diagonal2, [3, 5, 7]);
  const grade = { 1: 5, 2: 4, 3: 0, 4: 1, 5: 1, 6: 0, 7: 1, 8: 0, 9: 3 };
  assert.equal(somaLinha(grade, LINHAS.linha1), 9); // 5+4+0
  assert.equal(somaLinha(grade, LINHAS.coluna1), 7); // 5+1+1
  assert.equal(somaLinha(grade, LINHAS.diagonal1), 9); // 5+1+3
  assert.equal(somaLinha(null, LINHAS.linha1), 0);
});

test('calcularPsicomatriz: junta números + grade + as 8 linhas', () => {
  const r = calcularPsicomatriz('1994-12-21');
  assert.equal(r.primeiro, 29);
  assert.deepEqual(r.grade, { 1: 5, 2: 4, 3: 0, 4: 1, 5: 1, 6: 0, 7: 1, 8: 0, 9: 3 });
  assert.equal(Object.keys(r.linhas).length, 8);
  assert.equal(r.linhas.linha1, somaLinha(r.grade, LINHAS.linha1));
  assert.equal(calcularPsicomatriz('lixo'), null);
});
