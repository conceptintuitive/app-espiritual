// Testes de lib/tarotAnoPessoal2027.js — npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ARCANO_DO_ANO_PESSOAL_2027, TEXTO_CARTA_ANO_2027, cartaDoAnoPessoal2027 } from '../lib/tarotAnoPessoal2027.js';
import { ARCANOS_MAIORES } from '../lib/tarot.js';
import { ANOS_PESSOAIS_2027 } from '../lib/anoPessoal2027.js';
import { calcularCartaDeNascimento } from '../lib/tarotNascimento.js';
import { problemasDoTexto } from '../lib/socialEditorial.js';
import { problemasDeEstiloManual } from '../lib/manualEstilo.js';

const HEDGE_TENDE = /\btend(e|em) a\b/i;
const GENERO = /\bvocê (mesma|mesmo)\b/i;

test('ARCANO_DO_ANO_PESSOAL_2027: cobre exatamente os valores que calcularAnoPessoal devolve (1-9, 11, 22)', () => {
  assert.deepEqual(Object.keys(ARCANO_DO_ANO_PESSOAL_2027).map(Number).sort((a, b) => a - b), ANOS_PESSOAIS_2027);
});

test('ARCANO_DO_ANO_PESSOAL_2027: 1-9 apontam pro Arcano do mesmo número romano', () => {
  for (let n = 1; n <= 9; n++) assert.equal(ARCANO_DO_ANO_PESSOAL_2027[n], n);
});

test('ARCANO_DO_ANO_PESSOAL_2027: 11 e 22 (mestres) seguem a mesma regra da carta de nascimento — 11 usa a própria carta XI, 22 usa O Louco (id 0)', () => {
  assert.equal(ARCANO_DO_ANO_PESSOAL_2027[11], 11);
  assert.equal(ARCANO_DO_ANO_PESSOAL_2027[22], 0);
});

test('cartaDoAnoPessoal2027: devolve a carta certa, com mestre marcado só em 11 e 22', () => {
  assert.deepEqual(cartaDoAnoPessoal2027(1), { arcanoId: 1, nome: 'O Mago', mestre: false, texto: TEXTO_CARTA_ANO_2027[1] });
  const onze = cartaDoAnoPessoal2027(11);
  assert.equal(onze.nome, 'A Justiça');
  assert.equal(onze.mestre, true);
  const vinteDois = cartaDoAnoPessoal2027(22);
  assert.equal(vinteDois.nome, 'O Louco');
  assert.equal(vinteDois.mestre, true);
});

test('mestres (11 e 22): a mesma carta que a carta de nascimento (lib/tarotNascimento.js) dá pra uma soma igual', () => {
  // calcularCartaDeNascimento soma dia+mês+ano e reduz até sobrar ≤ 22; uma
  // soma de 11 vira a carta XI, uma soma de 22 vira O Louco (id 0, "sem
  // número" no baralho) — a mesma regra que ARCANO_DO_ANO_PESSOAL_2027 usa
  // pros números mestres do Ano Pessoal. Procura datas reais que cheguem a
  // cada uma das duas somas e confere que a carta bate.
  let somouOnze = false;
  let somouVinteDois = false;
  for (let ano = 1950; ano <= 1999 && !(somouOnze && somouVinteDois); ano++) {
    for (let mes = 1; mes <= 12 && !(somouOnze && somouVinteDois); mes++) {
      const iso = `${ano}-${String(mes).padStart(2, '0')}-15`;
      const { arcanoId } = calcularCartaDeNascimento(iso);
      if (arcanoId === 11) somouOnze = true;
      if (arcanoId === 0) somouVinteDois = true;
    }
  }
  assert.ok(somouOnze, 'existe data de nascimento cuja soma dá 11');
  assert.ok(somouVinteDois, 'existe data de nascimento cuja soma dá 22 (O Louco)');
  assert.equal(ARCANO_DO_ANO_PESSOAL_2027[11], 11);
  assert.equal(ARCANO_DO_ANO_PESSOAL_2027[22], 0);
});

test('cartaDoAnoPessoal2027: número fora do domínio (0, 10, 33...) devolve null', () => {
  for (const n of [0, 10, 33, 100, null, undefined]) assert.equal(cartaDoAnoPessoal2027(n), null);
});

test('TEXTO_CARTA_ANO_2027: as 11 entradas citam o nome do Arcano certo', () => {
  assert.equal(Object.keys(TEXTO_CARTA_ANO_2027).length, 11);
  for (const numero of ANOS_PESSOAIS_2027) {
    const arcanoId = ARCANO_DO_ANO_PESSOAL_2027[numero];
    const nome = ARCANOS_MAIORES[arcanoId].nome;
    assert.ok(TEXTO_CARTA_ANO_2027[numero].includes(nome), `Ano ${numero} cita "${nome}"`);
  }
});

test('TEXTO_CARTA_ANO_2027: regras da marca (sem promessa, hedge, fatalismo, saúde, emoji, travessão, "tende a", marca de gênero)', () => {
  for (const [numero, texto] of Object.entries(TEXTO_CARTA_ANO_2027)) {
    assert.deepEqual(problemasDoTexto(texto), [], `Ano ${numero}: ${texto}`);
    assert.deepEqual(problemasDeEstiloManual(texto), [], `Ano ${numero}: ${texto}`);
    assert.doesNotMatch(texto, /[–—]/, `Ano ${numero}: travessão`);
    assert.doesNotMatch(texto, /não é .+, é /i, `Ano ${numero}: hedge "não é X, é Y"`);
    assert.doesNotMatch(texto, HEDGE_TENDE, `Ano ${numero}: hedge "tende a"`);
    assert.doesNotMatch(texto, GENERO, `Ano ${numero}: marca gênero "você mesma/mesmo"`);
  }
});
