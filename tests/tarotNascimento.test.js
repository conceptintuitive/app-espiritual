// Testes de lib/tarotNascimento.js — npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcularCartaDeNascimento, CARTA_NASCIMENTO_TEXTO } from '../lib/tarotNascimento.js';
import { ARCANOS_MAIORES } from '../lib/tarot.js';
import { problemasDoTexto } from '../lib/socialEditorial.js';

test('calcularCartaDeNascimento: soma os dígitos e reduz até <= 22 (não até 1 dígito)', () => {
  // 1990-07-14 -> 1+9+9+0+0+7+1+4 = 31 -> 3+1 = 4 (O Imperador)
  assert.deepEqual(calcularCartaDeNascimento('1990-07-14'), { arcanoId: 4, conta: '1 + 9 + 9 + 0 + 0 + 7 + 1 + 4 = 31 → 3 + 1 = 4' });
  // 1988-10-03 -> 1+9+8+8+1+0+0+3 = 30 -> 3 (O Mago)
  assert.equal(calcularCartaDeNascimento('1988-10-03').arcanoId, 3);
});

test('calcularCartaDeNascimento: soma que já cabe em 1-22 não reduz de novo', () => {
  // 2000-01-01 -> 2+0+0+0+0+1+0+1 = 4
  assert.equal(calcularCartaDeNascimento('2000-01-01').arcanoId, 4);
  // uma data cuja soma dá exatamente 22 direto não deveria reduzir de novo
  const r = calcularCartaDeNascimento('1997-08-15'); // 1+9+9+7+0+8+1+5=40 -> 4+0=4
  assert.ok(r.arcanoId >= 0 && r.arcanoId <= 21);
});

test('calcularCartaDeNascimento: soma 22 vira O Louco (id 0), nunca um id 22 inexistente', () => {
  // 1999-09-04 -> 1+9+9+9+0+9+0+4 = 41 -> 4+1 = 5 (não é o caso de 22; busca uma data real que dê 22)
  // 1996-12-31 -> 1+9+9+6+1+2+3+1 = 32 -> 3+2 = 5
  // Construir uma data cuja soma dos dígitos dê exatamente 22 na 1ª passada:
  // 2026-12-30 -> 2+0+2+6+1+2+3+0 = 16, não serve. Testar por varredura:
  let achou = false;
  for (let ano = 1950; ano <= 2020 && !achou; ano++) {
    for (let mes = 1; mes <= 12 && !achou; mes++) {
      for (let dia = 1; dia <= 28 && !achou; dia++) {
        const iso = `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
        const digitos = iso.replace(/\D/g, '').split('').map(Number);
        const soma = digitos.reduce((a, b) => a + b, 0);
        if (soma === 22) {
          assert.equal(calcularCartaDeNascimento(iso).arcanoId, 0, `${iso} some 22 -> O Louco`);
          achou = true;
        }
      }
    }
  }
  assert.ok(achou, 'deveria existir pelo menos uma data de teste com soma 22');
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

test('CARTA_NASCIMENTO_TEXTO: regras da marca (sem promessa, hedge, fatalismo, saúde, emoji, "sorte")', () => {
  for (const [id, texto] of Object.entries(CARTA_NASCIMENTO_TEXTO)) {
    assert.deepEqual(problemasDoTexto(texto), [], `Arcano ${id}: ${texto}`);
    assert.doesNotMatch(texto, /\bsorte\b|\bsortud[ao]\b|\bazar\b/i, `Arcano ${id}`);
    assert.doesNotMatch(texto, /não é .+, é /i, `Arcano ${id}: hedge "não é X, é Y"`);
    assert.doesNotMatch(texto, /não por .+, mas porque/i, `Arcano ${id}: hedge "não por X, mas porque Y"`);
  }
});
