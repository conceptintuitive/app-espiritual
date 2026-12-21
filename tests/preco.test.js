// Testes de lib/preco.js — npm test. Foco em quandoBrasilia (dez/2026);
// dentroDaJanela/getPrecoManual já são cobertos indiretamente por quem os usa
// (tests/pixManual.test.js, tests/campanha2027Email.test.js, tests/parceiras.test.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { quandoBrasilia } from '../lib/preco.js';

const AGORA = Date.parse('2026-12-10T12:00:00Z'); // 09:00 em Brasília, 10/12

test('quandoBrasilia: mesmo dia em Brasília -> "hoje"', () => {
  assert.equal(quandoBrasilia(Date.parse('2026-12-10T23:53:00.000Z'), AGORA), 'hoje, 20h53');
  assert.equal(quandoBrasilia(Date.parse('2026-12-10T12:00:00.000Z'), AGORA), 'hoje, 9h'); // o próprio instante de AGORA
});

test('quandoBrasilia: dia seguinte em Brasília -> "amanhã"', () => {
  assert.equal(quandoBrasilia(Date.parse('2026-12-11T11:00:00.000Z'), AGORA), 'amanhã, 8h');
  assert.equal(quandoBrasilia(Date.parse('2026-12-12T02:00:00.000Z'), AGORA), 'amanhã, 23h'); // 23h de Brasília no dia 11, perto da virada
});

test('quandoBrasilia: hora sem minutos usa "Hh"; com minutos usa "HhMM" (minuto sempre com 2 dígitos)', () => {
  assert.equal(quandoBrasilia(Date.parse('2026-12-10T15:00:00.000Z'), AGORA), 'hoje, 12h');
  assert.equal(quandoBrasilia(Date.parse('2026-12-10T15:05:00.000Z'), AGORA), 'hoje, 12h05');
  assert.equal(quandoBrasilia(Date.parse('2026-12-10T15:53:00.000Z'), AGORA), 'hoje, 12h53');
});

test('quandoBrasilia: hora sem zero à esquerda (ex. "1h53", não "01h53")', () => {
  assert.equal(quandoBrasilia(Date.parse('2026-12-11T04:53:00.000Z'), AGORA), 'amanhã, 1h53');
});

test('quandoBrasilia: mais longe que amanhã cai numa data por extenso, nunca trava', () => {
  assert.equal(quandoBrasilia(Date.parse('2026-12-20T15:00:00.000Z'), AGORA), 'dia 20/12, 12h');
});
