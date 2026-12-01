// Testes de lib/tarotNascimento.js — npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcularCartaDeNascimento, CARTA_NASCIMENTO_TEXTO, ganchoCartaNascimento } from '../lib/tarotNascimento.js';
import { ARCANOS_MAIORES } from '../lib/tarot.js';
import { problemasDoTexto } from '../lib/socialEditorial.js';

// "Tende a"/"tendem a" (hedge) e "você mesma/mesmo" (marca gênero) não pegam
// no problemasDoTexto sitewide de propósito (lib/blogPosts.js, lib/anjosTextos.js
// etc. usam "tende a" em contexto legítimo) — por isso o teste desta carta
// confere os dois à parte, só pro texto de lib/tarotNascimento.js.
const HEDGE_TENDE = /\btend(e|em) a\b/i;
const GENERO = /\bvocê (mesma|mesmo)\b/i;

test('calcularCartaDeNascimento: dia + mês + ano como números (método Mary K. Greer), reduz até <= 22', () => {
  // 14/07/1990 -> 14+7+1990 = 2011 -> 2+0+1+1 = 4 (O Imperador)
  assert.deepEqual(calcularCartaDeNascimento('1990-07-14'), { arcanoId: 4, conta: '14 + 7 + 1990 = 2011 → 2 + 0 + 1 + 1 = 4' });
  // 21/12/1994 -> 21+12+1994 = 2027 -> 2+0+2+7 = 11 (A Justiça)
  assert.equal(calcularCartaDeNascimento('1994-12-21').arcanoId, 11);
});

test('calcularCartaDeNascimento: soma dígito a dígito (método antigo) dava outra carta — confere que mudou', () => {
  // 10/10/1990: método antigo (todos os dígitos) dava 21 (O Mundo);
  // o método novo (dia+mês+ano) dá 10+10+1990=2010 -> 2+0+1+0=3 (A Imperatriz).
  assert.equal(calcularCartaDeNascimento('1990-10-10').arcanoId, 3);
});

test('calcularCartaDeNascimento: soma que já cabe em 1-22 não reduz de novo', () => {
  // 01/01/2000 -> 1+1+2000 = 2002 -> 2+0+0+2 = 4
  assert.equal(calcularCartaDeNascimento('2000-01-01').arcanoId, 4);
});

test('calcularCartaDeNascimento: soma 22 vira O Louco (id 0), nunca um id 22 inexistente', () => {
  let achou = false;
  for (let ano = 1950; ano <= 2026 && !achou; ano++) {
    for (let mes = 1; mes <= 12 && !achou; mes++) {
      for (let dia = 1; dia <= 28 && !achou; dia++) {
        const { arcanoId, conta } = calcularCartaDeNascimento(`${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`);
        if (conta.endsWith('= 22')) {
          assert.equal(arcanoId, 0, `${ano}-${mes}-${dia} reduz a 22 -> O Louco`);
          achou = true;
        }
      }
    }
  }
  assert.ok(achou, 'deveria existir pelo menos uma data de teste que reduz a 22');
});

test('calcularCartaDeNascimento: nunca devolve um id fora de 0-21', () => {
  for (let ano = 1930; ano <= 2026; ano += 3) {
    for (const [mes, dia] of [[1, 1], [6, 15], [12, 31]]) {
      const iso = `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
      const { arcanoId } = calcularCartaDeNascimento(iso);
      assert.ok(Number.isInteger(arcanoId) && arcanoId >= 0 && arcanoId <= 21, `${iso} -> ${arcanoId}`);
    }
  }
});

test('CARTA_NASCIMENTO_TEXTO: as 22 cartas têm parágrafo, cada uma citando o próprio nome', () => {
  assert.equal(Object.keys(CARTA_NASCIMENTO_TEXTO).length, 22);
  for (const a of ARCANOS_MAIORES) {
    const texto = CARTA_NASCIMENTO_TEXTO[a.id];
    assert.ok(texto, `Arcano ${a.id} (${a.nome}) tem texto`);
    assert.ok(texto.includes(a.nome), `texto da carta ${a.id} cita "${a.nome}"`);
  }
});

test('CARTA_NASCIMENTO_TEXTO: regras da marca (sem promessa, hedge, fatalismo, saúde, emoji, "sorte", "tende a", marca de gênero)', () => {
  for (const [id, texto] of Object.entries(CARTA_NASCIMENTO_TEXTO)) {
    assert.deepEqual(problemasDoTexto(texto), [], `Arcano ${id}: ${texto}`);
    assert.doesNotMatch(texto, /\bsorte\b|\bsortud[ao]\b|\bazar\b/i, `Arcano ${id}`);
    assert.doesNotMatch(texto, /não é .+, é /i, `Arcano ${id}: hedge "não é X, é Y"`);
    assert.doesNotMatch(texto, /não por .+, mas porque/i, `Arcano ${id}: hedge "não por X, mas porque Y"`);
    assert.doesNotMatch(texto, HEDGE_TENDE, `Arcano ${id}: hedge "tende a"`);
    assert.doesNotMatch(texto, GENERO, `Arcano ${id}: marca gênero "você mesma/mesmo"`);
  }
});

test('ganchoCartaNascimento: cita o nome da carta, sem IA, dentro das regras da marca', () => {
  for (const a of ARCANOS_MAIORES) {
    const g = ganchoCartaNascimento(a.nome);
    assert.ok(g.includes(a.nome), a.nome);
    assert.match(g, /seu Manual/);
    assert.deepEqual(problemasDoTexto(g), []);
    assert.doesNotMatch(g, HEDGE_TENDE);
    assert.doesNotMatch(g, GENERO);
  }
});
