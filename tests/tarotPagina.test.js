// Texto fixo de app/tarot/page.js (fora dos componentes interativos, que já
// têm teste próprio) — regras da marca, mesmo padrão de tests/homeTextos.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { problemasDoTexto } from '../lib/socialEditorial.js';

function fonteSemComentarios(caminho) {
  return readFileSync(new URL(`../${caminho}`, import.meta.url), 'utf8')
    .replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, '') // {/* … */} do JSX
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
}

test('/tarot: o texto fixo não tem travessão, nem o contraste "entretenimento de corte, não oráculo"', () => {
  const fonte = fonteSemComentarios('app/tarot/page.js');
  assert.doesNotMatch(fonte, /[—–]/, 'travessão em app/tarot/page.js');
  assert.doesNotMatch(fonte, /entretenimento de corte/i, 'o contraste antigo ainda está lá');
  assert.doesNotMatch(fonte, /, n[ãa]o or[áa]culo\b/i, 'contraste "não oráculo"');
  assert.deepEqual(problemasDoTexto(fonte), []);
});

test('/tarot: o subtítulo do topo cita as tiragens', () => {
  const fonte = fonteSemComentarios('app/tarot/page.js');
  const subMatch = fonte.match(/<p className=\{b\.sub\}>([\s\S]*?)<\/p>/);
  assert.ok(subMatch, 'subtítulo do topo não encontrado');
  assert.match(subMatch[1], /tiragem/i, 'subtítulo não cita as tiragens');
});
