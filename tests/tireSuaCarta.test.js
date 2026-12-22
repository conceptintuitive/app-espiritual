// "Tire a sua carta" (app/tarot/TireSuaCarta.js) — componente client, sem
// setup de DOM neste projeto, então o teste aqui é no nível da fonte: confere
// que o resultado usa os campos novos dos Arcanos (voce/conselho/sombra,
// dez/2026) e não o significado/significadoInvertido antigo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

function fonte() {
  return readFileSync(new URL('../app/tarot/TireSuaCarta.js', import.meta.url), 'utf8');
}

test('carta normal mostra voce + conselho; invertida mostra sombra; nada de significado/significadoInvertido', () => {
  const src = fonte();
  assert.doesNotMatch(src, /\bcarta\.significado\b/, 'ainda usa carta.significado');
  assert.doesNotMatch(src, /\bcarta\.significadoInvertido\b/, 'ainda usa carta.significadoInvertido');
  assert.match(src, /\bcarta\.voce\b/, 'não usa carta.voce');
  assert.match(src, /\bcarta\.conselho\b/, 'não usa carta.conselho');
  assert.match(src, /\bcarta\.sombra\b/, 'não usa carta.sombra');
  assert.match(src, /sorteio\.invertida\s*\?[\s\S]*?carta\.sombra/, 'sombra não está ligada à condição de invertida');
});
