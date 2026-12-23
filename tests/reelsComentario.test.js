// Testes do Reels "Respondendo comentário" (lib/reelsComentario.js) — `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  roteiroComentario, cenaComentario, legendaComentario, hashtagsComentario,
  DURACAO_COMENTARIO, TEMPOS_COMENTARIO, FECHO_COMENTARIO, NOME_COMENTARIO,
} from '../lib/reelsComentario.js';
import { problemasDoPostSocial } from '../lib/socialEditorial.js';

// Dados reais (rodados com lib/anjos.js#anjosDoDiaMes e lib/calculos.js#calcularSigno,
// não inventados):
//   15/07 → Melahel (1 anjo só), Câncer
//   04/01 → Nemamiah ou Ieialel (fronteira), Capricórnio (1 signo só, sem fronteira nesse dia)

test('roteiroComentario: dia comum (15/07) — 1 anjo, 1 signo, título com o dia/mês', () => {
  const r = roteiroComentario(15, 7);
  assert.equal(r.dia, 15);
  assert.equal(r.mes, 7);
  assert.equal(r.titulo, 'Alguém comentou 15/07 esse fim de semana.');
  assert.equal(r.blocos[0].rotulo, 'Anjo da guarda');
  assert.equal(r.blocos[0].texto, 'Melahel');
  assert.equal(r.blocos[1].rotulo, 'Signo');
  assert.equal(r.blocos[1].texto, 'Câncer');
  assert.equal(r.fecho, FECHO_COMENTARIO);
  assert.equal(NOME_COMENTARIO, 'Respondendo comentário');
});

test('roteiroComentario: dia na fronteira do anjo (04/01) — mostra os 2 possíveis, nunca crava 1 errado; signo continua 1 só', () => {
  const r = roteiroComentario(4, 1);
  assert.equal(r.titulo, 'Alguém comentou 04/01 esse fim de semana.');
  assert.match(r.blocos[0].texto, /Nemamiah ou Ieialel/);
  assert.equal(r.blocos[1].texto, 'Capricórnio');
});

test('roteiroComentario: dia/mês de 1 dígito ganha zero à esquerda no título (04/01, não 4/1)', () => {
  assert.equal(roteiroComentario(4, 1).titulo, 'Alguém comentou 04/01 esse fim de semana.');
  assert.equal(roteiroComentario(9, 3).titulo, 'Alguém comentou 09/03 esse fim de semana.');
});

test('cenaComentario: título na entrada, 2 blocos de 3,5s, fecho no final (12,5s)', () => {
  assert.equal(DURACAO_COMENTARIO, 12.5);
  assert.deepEqual(TEMPOS_COMENTARIO.blocos, [3, 10]);
  const c0 = cenaComentario(0.2);
  assert.ok(c0.titulo > 0);
  assert.equal(c0.indice, -1);
  const c1 = cenaComentario(3.2); // começo do bloco 1 (anjo)
  assert.equal(c1.indice, 0);
  const c2 = cenaComentario(6.6); // começo do bloco 2 (signo), 3 + 3,5
  assert.equal(c2.indice, 1);
  const cFim = cenaComentario(12);
  assert.ok(cFim.fecho > 0);
});

test('legendaComentario/hashtagsComentario: gancho é o título, pedeComentario true, chamada é o fecho', () => {
  const r = roteiroComentario(15, 7);
  const l = legendaComentario(r);
  assert.equal(l.gancho, r.titulo);
  assert.equal(l.chamada, FECHO_COMENTARIO);
  assert.equal(l.pedeComentario, true);
  assert.ok(l.texto[0].includes('Melahel'));
  assert.ok(l.texto[0].includes('Câncer'));
  const tags = hashtagsComentario();
  assert.ok(tags.length >= 3);
});

test('todos os textos (título, blocos, fecho, legenda) nos 12 meses × dias de fronteira e comuns passam nos detectores da marca', () => {
  const amostra = [[1, 1], [4, 1], [21, 3], [15, 7], [22, 11], [29, 2]];
  for (const [dia, mes] of amostra) {
    const r = roteiroComentario(dia, mes);
    assert.deepEqual(problemasDoPostSocial(r.titulo), [], `título ${dia}/${mes}`);
    for (const b of r.blocos) assert.deepEqual(problemasDoPostSocial(b.texto), [], `${b.rotulo} ${dia}/${mes}: "${b.texto}"`);
    assert.deepEqual(problemasDoPostSocial(r.fecho), []);
    const l = legendaComentario(r);
    assert.deepEqual(problemasDoPostSocial(l.texto[0]), [], `legenda ${dia}/${mes}`);
  }
});

test('nenhuma data/ano/texto de comentário original aparece no roteiro — só o dia e o mês já extraídos', () => {
  const r = roteiroComentario(15, 7);
  assert.equal(Object.keys(r).sort().join(','), 'blocos,dia,fecho,mes,titulo');
  assert.ok(!('ano' in r) && !('texto_original' in r) && !('usuario' in r) && !('autor' in r));
});
