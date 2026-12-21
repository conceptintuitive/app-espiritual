// Faixa "Presente de última hora" (dez/2026) — npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CORTE_PRESENTE_NATAL, presenteNatalAtivo } from '../lib/presenteNatal.js';

test('presenteNatalAtivo: true até 25/12 23h59 de Brasília, false depois — some sozinha, sem deploy', () => {
  assert.equal(CORTE_PRESENTE_NATAL, '2026-12-25T23:59:59-03:00');
  assert.equal(presenteNatalAtivo(new Date('2026-12-21T12:00:00Z')), true);
  assert.equal(presenteNatalAtivo(new Date('2026-12-25T23:00:00-03:00')), true, 'ainda dentro do dia 25/12');
  assert.equal(presenteNatalAtivo(new Date('2026-12-25T23:59:59-03:00')), true, 'exatamente no corte');
  assert.equal(presenteNatalAtivo(new Date('2026-12-26T00:00:01-03:00')), false, 'virou o dia 26/12');
  assert.equal(presenteNatalAtivo(new Date('2027-01-01T12:00:00Z')), false);
});
