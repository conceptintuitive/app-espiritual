// Faixa "Presente de última hora" (dez/2026) — npm test.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  CORTE_PRESENTE_NATAL,
  presenteNatalAtivo,
  marcarIntencaoPresente,
  intencaoPresenteAtiva,
  consumirIntencaoPresente,
  limparIntencaoPresente,
} from '../lib/presenteNatal.js';

test('presenteNatalAtivo: true até 25/12 23h59 de Brasília, false depois — some sozinha, sem deploy', () => {
  assert.equal(CORTE_PRESENTE_NATAL, '2026-12-25T23:59:59-03:00');
  assert.equal(presenteNatalAtivo(new Date('2026-12-21T12:00:00Z')), true);
  assert.equal(presenteNatalAtivo(new Date('2026-12-25T23:00:00-03:00')), true, 'ainda dentro do dia 25/12');
  assert.equal(presenteNatalAtivo(new Date('2026-12-25T23:59:59-03:00')), true, 'exatamente no corte');
  assert.equal(presenteNatalAtivo(new Date('2026-12-26T00:00:01-03:00')), false, 'virou o dia 26/12');
  assert.equal(presenteNatalAtivo(new Date('2027-01-01T12:00:00Z')), false);
});

// localStorage mínimo pra rodar fora do browser (node --test).
function instalarLocalStorageFalso() {
  let dados = {};
  globalThis.window = {
    localStorage: {
      getItem: (k) => (k in dados ? dados[k] : null),
      setItem: (k, v) => { dados[k] = String(v); },
      removeItem: (k) => { delete dados[k]; },
    },
  };
  return () => { dados = {}; };
}
const limparDados = instalarLocalStorageFalso();

beforeEach(() => { limparDados(); });

test('intencaoPresenteAtiva: false sem marcar, true depois de marcar, sem consumir', () => {
  assert.equal(intencaoPresenteAtiva(), false);
  marcarIntencaoPresente();
  assert.equal(intencaoPresenteAtiva(), true);
  assert.equal(intencaoPresenteAtiva(), true, 'peek não consome — o quiz chama em toda etapa');
});

test('consumirIntencaoPresente: true 1x, depois false (apagou) — usado pelo /resultado da análise nova', () => {
  marcarIntencaoPresente();
  assert.equal(consumirIntencaoPresente(), true);
  assert.equal(consumirIntencaoPresente(), false, 'já consumiu, não vale de novo');
  assert.equal(intencaoPresenteAtiva(), false);
});

test('limparIntencaoPresente: desliga sem consumir — fechar o quiz sem terminar não deixa rastro', () => {
  marcarIntencaoPresente();
  limparIntencaoPresente();
  assert.equal(intencaoPresenteAtiva(), false);
  assert.equal(consumirIntencaoPresente(), false);
});

test('intencaoPresenteAtiva: expira depois de 1h (sem Date.now mockado, confere a validade pela marca antiga)', () => {
  const UMA_HORA_E_MEIO_MS = 90 * 60 * 1000;
  window.localStorage.setItem('ic_presente_intencao', JSON.stringify({ v: 1, ts: Date.now() - UMA_HORA_E_MEIO_MS }));
  assert.equal(intencaoPresenteAtiva(), false);
  assert.equal(consumirIntencaoPresente(), false);
});
