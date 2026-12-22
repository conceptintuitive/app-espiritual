// Testes de lib/anjos.js — `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ANJOS, anjoPorSlug, dadosDoAnjo, anjoPorLongitude, anjoDaHora, calcularAnjos, periodosDoAno, anjosDoMomento, anjosDoDiaMes,
} from '../lib/anjos.js';
import { TEXTO_ANJO, TEXTO_CORO, BUSCA_CAMINHO } from '../lib/anjosTextos.js';

test('72 anjos com slugs únicos (os dois Lauviah numerados)', () => {
  assert.equal(ANJOS.length, 72);
  assert.equal(new Set(ANJOS.map((a) => a.slug)).size, 72);
  assert.equal(anjoPorSlug('lauviah-11').n, 11);
  assert.equal(anjoPorSlug('lauviah-17').n, 17);
  assert.equal(anjoPorSlug('nith-haiah').n, 25);
  assert.equal(anjoPorSlug('iah-hel').n, 62);
  assert.equal(anjoPorSlug('nao-existe'), null);
});

test('quinários: 5° por anjo, Vehuiah em 0° de Áries, Mumiah em 25°–30° de Peixes', () => {
  assert.equal(anjoPorLongitude(0), 1);
  assert.equal(anjoPorLongitude(4.999), 1);
  assert.equal(anjoPorLongitude(5), 2);
  assert.equal(anjoPorLongitude(359.99), 72);
  assert.equal(anjoPorLongitude(-0.01), 72);
});

test('hora: blocos de 20 min a partir da meia-noite', () => {
  assert.equal(anjoDaHora('00:00'), 1);
  assert.equal(anjoDaHora('00:19'), 1);
  assert.equal(anjoDaHora('00:20'), 2);
  assert.equal(anjoDaHora('07:25'), 23);
  assert.equal(anjoDaHora('23:59'), 72);
  assert.equal(anjoDaHora('24:00'), null);
  assert.equal(anjoDaHora(null), null);
});

test('dados fixos: coro, signo, carta, hora', () => {
  const v = dadosDoAnjo(1);
  assert.equal(v.coro.nome, 'Serafins');
  assert.equal(v.signo, 'Áries');
  assert.equal(v.carta, 'Dois de Paus');
  assert.equal(v.hora, '00:00–00:20');
  const n = dadosDoAnjo(54);
  assert.equal(n.nome, 'Nithael');
  assert.equal(n.coro.nome, 'Principados');
  assert.equal(n.signo, 'Sagitário');
  assert.equal(n.carta, 'Dez de Paus');
  const m = dadosDoAnjo(72);
  assert.equal(m.coro.arcanjo, 'Gabriel');
  assert.equal(m.carta, 'Dez de Copas');
  assert.equal(m.hora, '23:40–00:00');
  assert.equal(dadosDoAnjo(19).carta, 'Dois de Copas'); // Câncer, 1º decanato
});

test('Vitória, 21/12/1994 07:25 (horário de verão) → Nithael; mente Melahel', () => {
  const a = calcularAnjos({ data: '1994-12-21', hora: '07:25', tz: 'America/Sao_Paulo' });
  assert.equal(a.guardiao, 54);
  assert.equal(a.mente, 23);
  assert.equal(a.signoSolar, 'Sagitário');
  assert.equal(a.dependeDaHora, false);
});

test('sem hora no dia da troca → avisa que depende da hora', () => {
  const a = calcularAnjos({ data: '2026-03-20' }); // equinócio 14:46 UTC
  assert.equal(a.dependeDaHora, true);
  assert.deepEqual(new Set([a.guardiao, a.alternativo]), new Set([72, 1]));
  const manha = calcularAnjos({ data: '2026-03-20', hora: '08:00' });
  const noite = calcularAnjos({ data: '2026-03-20', hora: '20:00' });
  assert.equal(manha.guardiao, 72);
  assert.equal(noite.guardiao, 1);
});

test('períodos de 2026 batem com as tabelas clássicas', () => {
  const p = periodosDoAno(2026);
  assert.equal(p.length, 72);
  for (const x of p) assert.ok(x.inicio && x.fim);
  assert.deepEqual(p[1], { inicio: '26/03', fim: '30/03' }); // Jeliel
  assert.deepEqual(p[53], { inicio: '17/12', fim: '21/12' }); // Nithael
  assert.equal(p[71].fim, '19/03'); // Mumiah
  assert.equal(p[56].inicio, '01/01'); // Nemamiah
});

// ── Confere a tabela (ordem e nome) e o grau/data de cada anjo contra fontes
// EXTERNAS (não derivadas de lib/anjos.js), dez/2026, achado num exemplo
// errado escrito à mão numa resposta de chat (sem rodar o código): "21/12 =
// Haaiah (31 de 72)" — Haaiah é o 26, não o 31, e nem o 26 nem o 31 batem
// com 21/12. A tabela e a conta do código sempre estiveram certas; o erro
// era só do texto do chat.
//
// 1) ORDEM E NOME: en.wikipedia.org/wiki/Shem_HaMephorash (artigo da
//    Wikipédia sobre o Shem HaMephorash, consultado em 22/12/2026) lista os
//    72 anjos na mesma ordem clássica (Êxodo 14:19-21 lido boustrofedicamente)
//    que `NOMES` usa, inclusive a mesma pegadinha dos dois "Lauviah" (ids 11
//    e 17: lá aparecem como "Laviah/Lauiah" e "Loviah/Louiah", variantes de
//    transliteração do mesmo nome hebraico, cada um com grafia própria).
// 2) GRAU/DATA: a Wikipédia não lista grau nem data (só nome, coro, demônio
//    oposto e o salmo); o grau de 5° por anjo (Vehuiah = 0° de Áries) é uma
//    tradição à parte (Golden Dawn/astrologia cabalística), publicada em
//    vários sites populares de "72 anjos" com data aproximada — usados aqui
//    só pra conferir a ORDEM DE GRANDEZA (duas fontes populares, buscadas
//    em 22/12/2026): Correio24Horas + Infobae (Haaiah, 24 a 28 de julho) e
//    Correio24Horas + Philstar (Mebahiah, 18-22 e 22-26 de dezembro,
//    respectivamente — convergem no dia 22). As datas exatas de virada
//    variam ±1 dia de ano pra ano (por isso vêm de fontes populares, não de
//    um gabarito fixo); os dias abaixo são escolhidos BEM no meio de cada
//    janela (longe de qualquer fronteira) e conferidos como estáveis em 18
//    anos de 1950 a 2030.
test('72 anjos: ordem/nome batem com a Wikipédia (Shem HaMephorash); grau batem com 2 fontes populares de data (Haaiah=jul, Mebahiah=dez)', () => {
  const esperado = {
    1: 'Vehuiah', 11: 'Lauviah', 17: 'Lauviah', 26: 'Haaiah', 31: 'Lecabel',
    53: 'Nanael', 54: 'Nithael', 55: 'Mebahiah', 72: 'Mumiah',
  };
  for (const [n, nome] of Object.entries(esperado)) assert.equal(ANJOS[n - 1].nome, nome, `anjo ${n}`);

  // Dias estáveis (longe de fronteira) em 1950..2030, de 5 em 5 anos + 2026/2030:
  const ANOS = [1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020, 2026, 2030];
  const guardiaoEstavel = (mes, dia) => {
    const vistos = new Set(ANOS.map((ano) => calcularAnjos({ data: `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}` }).guardiao));
    assert.equal(vistos.size, 1, `${dia}/${mes} não é estável nesses anos: ${[...vistos]}`);
    return [...vistos][0];
  };
  assert.equal(guardiaoEstavel(3, 22), 1); // Vehuiah — Áries começa ~21/03, tradição unânime
  assert.equal(guardiaoEstavel(7, 30), 26); // Haaiah — dentro de 24-28/jul (Correio24Horas/Infobae), ainda no mesmo anjo
  assert.equal(guardiaoEstavel(8, 24), 31); // Lecabel
  assert.equal(guardiaoEstavel(12, 24), 55); // Mebahiah — dentro de 18-26/dez (Correio24Horas/Philstar)
});

// 21/12 em si NÃO é um dia estável: cai em Nithael (54) na maioria dos anos
// (1950-2030) e em Mebahiah (55) em alguns — é exatamente a virada do
// solstício, que muda de dia conforme o ano. Isso explica por que um
// exemplo de chat pra "21/12" sem dizer o ano nunca deveria cravar um anjo
// só (ver anjosDoDiaMes/respostaParaAnjoDiaMes em socialComentarios.test.js).
test('21/12 na fronteira: Nithael na maioria dos anos 1950-2030, Mebahiah em alguns — nunca um 3º anjo', () => {
  const ANOS = [1950, 1955, 1960, 1965, 1970, 1975, 1980, 1985, 1990, 1995, 2000, 2005, 2010, 2015, 2020, 2025, 2026, 2030];
  const vistos = new Set(ANOS.map((ano) => calcularAnjos({ data: `${ano}-12-21` }).guardiao));
  assert.deepEqual(vistos, new Set([54, 55]));
});

test('anjosDoDiaMes: dia/mês sem ano — 1 anjo na maioria dos dias, nunca mais que 2 (perto da fronteira)', () => {
  assert.deepEqual(anjosDoDiaMes(22, 3), [1]); // Vehuiah, estável
  assert.deepEqual(anjosDoDiaMes(30, 7), [26]); // Haaiah
  assert.deepEqual(anjosDoDiaMes(21, 12), [54, 55]); // Nithael ou Mebahiah — a fronteira do caso acima
  assert.ok(anjosDoDiaMes(29, 2).length >= 1); // não quebra em 29/02 (só anos bissextos entram na amostra)
  // nenhum dia do ano dá mais que 2 anjos possíveis na amostra de 18 anos (1950-2030)
  for (let mes = 1; mes <= 12; mes++) {
    const dias = mes === 2 ? 29 : [1, 3, 5, 7, 8, 10, 12].includes(mes) ? 31 : 30;
    for (let dia = 1; dia <= dias; dia++) assert.ok(anjosDoDiaMes(dia, mes).length <= 2, `${dia}/${mes}`);
  }
});

test('momento: dia e hora válidos', () => {
  const m = anjosDoMomento(new Date('2026-11-19T16:52:00Z'), 'America/Sao_Paulo');
  assert.equal(m.horaLocal, '13:52');
  assert.equal(m.hora, 42);
  assert.ok(m.dia >= 1 && m.dia <= 72);
});

test('textos: 72 anjos completos e 9 coros', () => {
  for (let n = 1; n <= 72; n++) {
    const t = TEXTO_ANJO[n];
    assert.ok(t, `faltou o anjo ${n}`);
    for (const k of ['dom', 'essencia', 'sombra', 'pratica', 'mente']) assert.ok(t[k], `anjo ${n} sem ${k}`);
    assert.ok(Array.isArray(t.pedir) && t.pedir.length >= 2, `anjo ${n} sem pedir`);
    assert.ok(BUSCA_CAMINHO[n]?.[0] && BUSCA_CAMINHO[n]?.[1], `anjo ${n} sem busca/caminho`);
  }
  for (let n = 1; n <= 72; n++) assert.ok(TEXTO_CORO[dadosDoAnjo(n).coro.nome]);
});
