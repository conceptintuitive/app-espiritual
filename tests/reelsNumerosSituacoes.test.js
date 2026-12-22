// Testes do Reels "Cada número quando…" (lib/reelsNumerosSituacoes.js) — `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SITUACOES, situacaoDaSemana, roteiroNumerosSituacoes, cenaNumerosSituacoes, legendaNumerosSituacoes, hashtagsNumerosSituacoes,
  SEGUNDOS_POR_NUMERO, INTRO_S, FECHO_S, DURACAO_NUMEROS_SITUACOES, FECHO_NUMEROS_SITUACOES, TEMPOS_NUMEROS_SITUACOES,
} from '../lib/reelsNumerosSituacoes.js';
import { ehDiaDeNumerosSituacoes, DIA_NUMEROS_SITUACOES, NOME_FORMATO } from '../lib/reelsInterativo.js';
import { problemasDoPostSocial } from '../lib/socialEditorial.js';

const somarDias = (d, n) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
// 2026-12-21 é segunda (conferido: DIA_NUMEROS_SITUACOES = 1 = getUTCDay()).
const SEGUNDAS = Array.from({ length: 12 }, (_, k) => somarDias('2026-12-21', k * 7));

test('o banco tem 6 situações, cada uma com exatamente 9 frases (1 a 9, nunca os mestres)', () => {
  assert.equal(SITUACOES.length, 6);
  for (const s of SITUACOES) {
    assert.equal(s.frases.length, 9);
    assert.match(s.slug, /^[a-z]+$/);
    assert.ok(s.titulo.startsWith('Cada número'));
  }
});

test('situacaoDaSemana: determinístico, dá a volta no banco inteiro sem repetir antes de 6 semanas', () => {
  const seq = SEGUNDAS.map((d) => situacaoDaSemana(d).slug);
  // as 6 primeiras semanas passam pelas 6 situações, sem repetir nenhuma
  assert.equal(new Set(seq.slice(0, 6)).size, 6);
  // o ciclo de 12 semanas repete o de 6 em 6
  assert.deepEqual(seq.slice(0, 6), seq.slice(6, 12));
  // puro: a mesma data sempre dá a mesma situação
  assert.equal(situacaoDaSemana(SEGUNDAS[3]).slug, situacaoDaSemana(SEGUNDAS[3]).slug);
});

test('roteiroNumerosSituacoes: 9 números na ordem certa, fecho fixo', () => {
  const r = roteiroNumerosSituacoes(SEGUNDAS[0]);
  assert.equal(r.situacao.slug, situacaoDaSemana(SEGUNDAS[0]).slug);
  assert.deepEqual(r.numeros.map((n) => n.numero), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  for (let i = 0; i < 9; i++) assert.equal(r.numeros[i].frase, r.situacao.frases[i]);
  assert.equal(r.fecho, FECHO_NUMEROS_SITUACOES);
  assert.equal(r.fecho, 'Comenta o seu número.');
});

test('todas as 54 frases (6 situações × 9 números) passam nos detectores da marca (gênero, travessão, certeza, contraste, proibidos)', () => {
  for (const s of SITUACOES) {
    for (const frase of s.frases) {
      const prob = problemasDoPostSocial(frase);
      assert.deepEqual(prob, [], `"${frase}" (${s.slug}): ${JSON.stringify(prob)}`);
    }
    assert.deepEqual(problemasDoPostSocial(s.titulo), []);
  }
});

test('duração: 2,5s por número (9×) + intro + fecho = 27s', () => {
  assert.equal(SEGUNDOS_POR_NUMERO, 2.5);
  assert.equal(DURACAO_NUMEROS_SITUACOES, INTRO_S + 9 * 2.5 + FECHO_S);
  assert.equal(DURACAO_NUMEROS_SITUACOES, 27);
  assert.deepEqual(TEMPOS_NUMEROS_SITUACOES.numeros, [INTRO_S, INTRO_S + 22.5]);
});

test('cenaNumerosSituacoes: título antes do 1º número, 9 números em ordem a 2,5s cada, fecho no final', () => {
  assert.equal(cenaNumerosSituacoes(0).indice, -1);
  assert.equal(cenaNumerosSituacoes(0).titulo, 0); // fade-in começa em 0 exatamente em t=0
  assert.ok(cenaNumerosSituacoes(0.5).titulo > 0 && cenaNumerosSituacoes(1).titulo === 1);
  // cada número aparece exatamente na sua janela de 2,5s
  for (let i = 0; i < 9; i++) {
    const t = INTRO_S + i * SEGUNDOS_POR_NUMERO + 0.3; // dentro da janela, depois da entrada
    assert.equal(cenaNumerosSituacoes(t).indice, i, `t=${t}`);
  }
  // nunca passa de 8 (o 9º número, índice 8) mesmo além da janela dos números
  assert.equal(cenaNumerosSituacoes(INTRO_S + 9 * SEGUNDOS_POR_NUMERO + 1).indice, 8);
  assert.equal(cenaNumerosSituacoes(0).fecho, 0);
  assert.ok(cenaNumerosSituacoes(DURACAO_NUMEROS_SITUACOES - 0.1).fecho > 0);
  // nunca fica negativo nem passa de 1
  for (let t = 0; t <= DURACAO_NUMEROS_SITUACOES; t += 0.37) {
    const c = cenaNumerosSituacoes(t);
    assert.ok(c.entrada >= 0 && c.entrada <= 1, `entrada em t=${t}`);
    assert.ok(c.saida >= 0 && c.saida <= 1, `saida em t=${t}`);
    assert.ok(c.fecho >= 0 && c.fecho <= 1, `fecho em t=${t}`);
  }
});

test('legendaNumerosSituacoes: gancho é o título da situação, termina convidando o comentário, 4 hashtags válidas', () => {
  const r = roteiroNumerosSituacoes(SEGUNDAS[1]);
  const leg = legendaNumerosSituacoes(r);
  assert.equal(leg.gancho, r.situacao.titulo);
  assert.ok(leg.texto.includes('Comenta o seu número.'));
  assert.ok(leg.chamada.length > 10);
  const tags = hashtagsNumerosSituacoes(r.situacao);
  assert.equal(tags.length, 4);
  for (const t of tags) assert.match(t, /^#[a-z0-9]+$/);
  assert.deepEqual(tags.slice(0, 2), ['#numerologia', '#numerodevida']);
  for (const prop of [leg.gancho, ...leg.texto, leg.chamada]) assert.deepEqual(problemasDoPostSocial(prop), []);
});

test('ehDiaDeNumerosSituacoes: só segunda-feira', () => {
  assert.equal(DIA_NUMEROS_SITUACOES, 1);
  for (const d of SEGUNDAS) assert.equal(ehDiaDeNumerosSituacoes(d), true, d);
  for (let k = 1; k < 7; k++) assert.equal(ehDiaDeNumerosSituacoes(somarDias(SEGUNDAS[0], k)), false);
});

test('NOME_FORMATO tem a entrada nova', () => {
  assert.equal(NOME_FORMATO.numeros_situacoes, 'Cada número quando…');
});
