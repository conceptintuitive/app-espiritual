// Testes de lib/tarotTiragens.js — npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TIRAGENS, TEMAS_TIRAGEM, INCLINACAO_SIMNAO, textoDaPosicao, tirarLeitura, ctaDaTiragem, CTA_TIRAGEM_TEXTO,
} from '../lib/tarotTiragens.js';
import { ARCANOS_MAIORES } from '../lib/tarot.js';
import { problemasDoTexto } from '../lib/socialEditorial.js';
import { problemasDeEstiloManual } from '../lib/manualEstilo.js';

const HEDGE_TENDE = /\btend(e|em) a\b/i;
const GENERO = /\bvocê (mesma|mesmo)\b/i;
const TRAVESSAO = /[–—]/;

function semProblemas(texto, contexto) {
  assert.deepEqual(problemasDoTexto(texto), [], `${contexto}: problemasDoTexto`);
  assert.deepEqual(problemasDeEstiloManual(texto), [], `${contexto}: problemasDeEstiloManual`);
  assert.doesNotMatch(texto, TRAVESSAO, `${contexto}: travessão`);
  assert.doesNotMatch(texto, HEDGE_TENDE, `${contexto}: hedge "tende a"`);
  assert.doesNotMatch(texto, GENERO, `${contexto}: marca gênero "você mesma/mesmo"`);
}

test('TIRAGENS: 4 tipos, com o número de posições certo', () => {
  assert.equal(Object.keys(TIRAGENS).length, 4);
  assert.equal(TIRAGENS.simnao.posicoes.length, 1);
  assert.equal(TIRAGENS.tema.posicoes.length, 3);
  assert.equal(TIRAGENS.decisao.posicoes.length, 4);
  assert.equal(TIRAGENS.relacionamento.posicoes.length, 4);
});

test('TEMAS_TIRAGEM: amor, trabalho, dinheiro', () => {
  assert.deepEqual(TEMAS_TIRAGEM, ['amor', 'trabalho', 'dinheiro']);
});

test('INCLINACAO_SIMNAO: as 22 cartas, só sim/não/depende', () => {
  assert.equal(Object.keys(INCLINACAO_SIMNAO).length, 22);
  for (const lean of Object.values(INCLINACAO_SIMNAO)) assert.ok(['sim', 'nao', 'depende'].includes(lean));
});

test('textoDaPosicao: usa o significado certo (upright x invertida) e muda por posição', () => {
  const upright = textoDaPosicao(1, false, 'situacao');
  const invertida = textoDaPosicao(1, true, 'situacao');
  assert.ok(upright.includes(ARCANOS_MAIORES[1].significado));
  assert.ok(invertida.includes(ARCANOS_MAIORES[1].significadoInvertido));
  assert.notEqual(upright, invertida);
  const comoConselho = textoDaPosicao(1, false, 'conselho');
  assert.notEqual(upright, comoConselho, 'posições diferentes dão textos diferentes pra mesma carta');
});

test('textoDaPosicao: inclinação nomeia o lado certo (sim/não/depende)', () => {
  for (const [id, lean] of Object.entries(INCLINACAO_SIMNAO)) {
    const texto = textoDaPosicao(Number(id), false, 'inclinacao');
    if (lean === 'sim') assert.match(texto, /inclina para o sim/);
    if (lean === 'nao') assert.match(texto, /inclina para o não/);
    if (lean === 'depende') assert.match(texto, /mais clareza/);
  }
});

test('tirarLeitura: sorteia o número certo de cartas, sem repetir, com posição e texto', () => {
  for (const tipo of Object.keys(TIRAGENS)) {
    const tema = tipo === 'tema' ? 'amor' : null;
    const leitura = tirarLeitura(tipo, { tema });
    assert.equal(leitura.tipo, tipo);
    assert.equal(leitura.tema, tema);
    assert.ok(leitura.dia);
    assert.equal(leitura.cartas.length, TIRAGENS[tipo].posicoes.length);
    const ids = leitura.cartas.map((c) => c.id);
    assert.equal(new Set(ids).size, ids.length, 'sem carta repetida na mesma tiragem');
    for (const c of leitura.cartas) {
      assert.ok(c.nome);
      assert.ok(c.imagem.startsWith('/tarot/1909/'));
      assert.ok(c.texto.length > 10);
      assert.equal(typeof c.invertida, 'boolean');
    }
  }
});

test('tirarLeitura: tipo desconhecido devolve null', () => {
  assert.equal(tirarLeitura('nao-existe'), null);
});

test('ctaDaTiragem: ligado ao tema certo pra "tema", fixo pros outros 3 tipos', () => {
  assert.equal(ctaDaTiragem('tema', 'amor'), CTA_TIRAGEM_TEXTO.tema_amor);
  assert.equal(ctaDaTiragem('tema', 'trabalho'), CTA_TIRAGEM_TEXTO.tema_trabalho);
  assert.equal(ctaDaTiragem('tema', 'dinheiro'), CTA_TIRAGEM_TEXTO.tema_dinheiro);
  assert.equal(ctaDaTiragem('simnao'), CTA_TIRAGEM_TEXTO.simnao);
  assert.equal(ctaDaTiragem('decisao'), CTA_TIRAGEM_TEXTO.decisao);
  assert.equal(ctaDaTiragem('relacionamento'), CTA_TIRAGEM_TEXTO.relacionamento);
});

test('regras da marca: todo texto de toda posição, pras 22 cartas (upright e invertida), passa no detector', () => {
  for (const carta of ARCANOS_MAIORES) {
    for (const invertida of [false, true]) {
      for (const tipo of Object.keys(TIRAGENS)) {
        for (const pos of TIRAGENS[tipo].posicoes) {
          const texto = textoDaPosicao(carta.id, invertida, pos.id);
          semProblemas(texto, `${carta.nome} ${invertida ? 'invertida' : ''} / ${pos.id}`);
        }
      }
    }
  }
});

test('regras da marca: os convites finais (CTA_TIRAGEM_TEXTO) passam no detector', () => {
  for (const [chave, texto] of Object.entries(CTA_TIRAGEM_TEXTO)) semProblemas(texto, chave);
});
