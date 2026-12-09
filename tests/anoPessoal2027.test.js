// Testes de lib/anoPessoal2027.js — npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ANOS_PESSOAIS_2027, ANO_PESSOAL_2027, FRASE_MES_PESSOAL_2027, FAQ_ANO_PESSOAL_2027, MESTRE_ANO_PESSOAL_2027,
  mesesDoAno, resultadoAnoPessoal2027, metaPrincipal2027, metaDoAnoPessoal2027, exemploConta, EXEMPLO_DATA,
} from '../lib/anoPessoal2027.js';
import { problemasDoTexto } from '../lib/socialEditorial.js';

// Regra própria desta página (pedido da Bianca), além do PROIBIDOS geral:
// nunca "pra" (sempre "para") e nada de hedge "tende a" / "pode levar a" /
// "potencial".
const HEDGE_PROIBIDO = /\btende(m)? a\b|\bpode(m)? levar a\b|\bpotencial\b/i;
const PRA_SOLTO = /\bpra\b/i;

function camposDeTexto(obj) {
  return Object.values(obj).filter((v) => typeof v === 'string');
}

test('ANO_PESSOAL_2027: os 9 números, cada um com todos os campos', () => {
  assert.deepEqual(Object.keys(ANO_PESSOAL_2027).map(Number).sort((a, b) => a - b), ANOS_PESSOAIS_2027);
  for (const n of ANOS_PESSOAIS_2027) {
    const d = ANO_PESSOAL_2027[n];
    for (const campo of ['titulo', 'tema', 'significado', 'amor', 'trabalho', 'dinheiro', 'autocuidado']) {
      assert.ok(typeof d[campo] === 'string' && d[campo].length > 0, `Ano ${n}.${campo}`);
    }
  }
});

test('ANO_PESSOAL_2027: tema tem por volta de 80 palavras (60–110)', () => {
  for (const n of ANOS_PESSOAIS_2027) {
    const palavras = ANO_PESSOAL_2027[n].tema.split(/\s+/).filter(Boolean).length;
    assert.ok(palavras >= 60 && palavras <= 110, `Ano ${n}: ${palavras} palavras`);
  }
});

test('ANO_PESSOAL_2027: nenhum campo usa "pra" solto ou hedge proibido pela Bianca', () => {
  for (const n of ANOS_PESSOAIS_2027) {
    for (const texto of camposDeTexto(ANO_PESSOAL_2027[n])) {
      assert.doesNotMatch(texto, PRA_SOLTO, `Ano ${n}: "pra" em "${texto}"`);
      assert.doesNotMatch(texto, HEDGE_PROIBIDO, `Ano ${n}: hedge em "${texto}"`);
    }
  }
});

test('ANO_PESSOAL_2027: nenhum campo cai nos proibidos gerais do site (promessa, fatalismo, saúde, emoji...)', () => {
  for (const n of ANOS_PESSOAIS_2027) {
    for (const texto of camposDeTexto(ANO_PESSOAL_2027[n])) {
      assert.deepEqual(problemasDoTexto(texto), [], `Ano ${n}: "${texto}"`);
    }
  }
});

test('FRASE_MES_PESSOAL_2027: 9 frases (1–9), sem "pra", hedge ou proibidos gerais', () => {
  assert.deepEqual(Object.keys(FRASE_MES_PESSOAL_2027).map(Number).sort((a, b) => a - b), ANOS_PESSOAIS_2027);
  for (const n of ANOS_PESSOAIS_2027) {
    const texto = FRASE_MES_PESSOAL_2027[n];
    assert.doesNotMatch(texto, PRA_SOLTO, `Mês Pessoal ${n}`);
    assert.doesNotMatch(texto, HEDGE_PROIBIDO, `Mês Pessoal ${n}`);
    assert.deepEqual(problemasDoTexto(texto), [], `Mês Pessoal ${n}`);
  }
});

test('FAQ_ANO_PESSOAL_2027: exatamente 3 perguntas, sem "pra", hedge ou proibidos gerais', () => {
  assert.equal(FAQ_ANO_PESSOAL_2027.length, 3);
  for (const { p, r } of FAQ_ANO_PESSOAL_2027) {
    for (const texto of [p, r]) {
      assert.doesNotMatch(texto, PRA_SOLTO, texto);
      assert.doesNotMatch(texto, HEDGE_PROIBIDO, texto);
      assert.deepEqual(problemasDoTexto(texto), [], texto);
    }
  }
});

test('ANO_PESSOAL_2027: só o Ano 2 e o Ano 4 têm a seção de número mestre (11 e 22)', () => {
  assert.deepEqual(Object.keys(ANO_PESSOAL_2027).filter((n) => ANO_PESSOAL_2027[n].secaoMestre).map(Number).sort(), [2, 4]);
  for (const [n, texto] of [[2, ANO_PESSOAL_2027[2].secaoMestre], [4, ANO_PESSOAL_2027[4].secaoMestre]]) {
    assert.ok(texto.titulo && texto.texto, `Ano ${n}.secaoMestre`);
    for (const campo of [texto.titulo, texto.texto]) {
      assert.doesNotMatch(campo, PRA_SOLTO, `Ano ${n}.secaoMestre: "pra" em "${campo}"`);
      assert.doesNotMatch(campo, HEDGE_PROIBIDO, `Ano ${n}.secaoMestre: hedge em "${campo}"`);
      assert.deepEqual(problemasDoTexto(campo), [], `Ano ${n}.secaoMestre: "${campo}"`);
    }
  }
  assert.match(ANO_PESSOAL_2027[2].secaoMestre.titulo, /11/);
  assert.match(ANO_PESSOAL_2027[4].secaoMestre.titulo, /22/);
});

test('MESTRE_ANO_PESSOAL_2027: 11 -> base 2, 22 -> base 4, frases sem "pra", hedge ou proibidos', () => {
  assert.equal(MESTRE_ANO_PESSOAL_2027[11].base, 2);
  assert.equal(MESTRE_ANO_PESSOAL_2027[22].base, 4);
  for (const n of [11, 22]) {
    const { frase } = MESTRE_ANO_PESSOAL_2027[n];
    assert.match(frase, new RegExp(`Seu ano é ${n}`));
    assert.doesNotMatch(frase, PRA_SOLTO);
    assert.doesNotMatch(frase, HEDGE_PROIBIDO);
    assert.deepEqual(problemasDoTexto(frase), []);
  }
});

test('mesesDoAno: 12 meses com nome, número (1–9) e frase correspondente', () => {
  const meses = mesesDoAno(5);
  assert.equal(meses.length, 12);
  assert.equal(meses[0].nome, 'Janeiro');
  assert.equal(meses[11].nome, 'Dezembro');
  for (const m of meses) {
    assert.ok(m.numero >= 1 && m.numero <= 9);
    assert.equal(m.frase, FRASE_MES_PESSOAL_2027[m.numero]);
  }
});

test('resultadoAnoPessoal2027: junta número + conteúdo + meses a partir de uma data', () => {
  const r = resultadoAnoPessoal2027(EXEMPLO_DATA.iso);
  assert.equal(r.numero, 3);
  assert.equal(r.mestre, null);
  assert.equal(r.mestreFrase, null);
  assert.equal(r.titulo, ANO_PESSOAL_2027[3].titulo);
  assert.equal(r.meses.length, 12);
});

test('resultadoAnoPessoal2027: quando passa por 22, devolve mestre 22 e a frase (numero final 4)', () => {
  const r = resultadoAnoPessoal2027('1990-02-09');
  assert.equal(r.numero, 4);
  assert.equal(r.mestre, 22);
  assert.equal(r.mestreFrase, MESTRE_ANO_PESSOAL_2027[22].frase);
  assert.equal(r.titulo, ANO_PESSOAL_2027[4].titulo);
});

test('resultadoAnoPessoal2027: quando passa por 11, devolve mestre 11 e a frase (numero final 2)', () => {
  const r = resultadoAnoPessoal2027('1990-07-29');
  assert.equal(r.numero, 2);
  assert.equal(r.mestre, 11);
  assert.equal(r.mestreFrase, MESTRE_ANO_PESSOAL_2027[11].frase);
  assert.equal(r.titulo, ANO_PESSOAL_2027[2].titulo);
});

test('resultadoAnoPessoal2027: data inválida devolve null', () => {
  assert.equal(resultadoAnoPessoal2027(''), null);
  assert.equal(resultadoAnoPessoal2027('xyz'), null);
});

test('metaPrincipal2027 e metaDoAnoPessoal2027: title/description sem "pra"', () => {
  const principal = metaPrincipal2027();
  assert.match(principal.title, /^Ano Pessoal 2027: calcule o seu grátis/);
  assert.doesNotMatch(principal.title, PRA_SOLTO);
  assert.doesNotMatch(principal.description, PRA_SOLTO);

  for (const n of ANOS_PESSOAIS_2027) {
    const m = metaDoAnoPessoal2027(n);
    assert.match(m.title, new RegExp(`^Ano Pessoal ${n} em 2027: significado e previsão`));
    assert.doesNotMatch(m.title, PRA_SOLTO);
    assert.doesNotMatch(m.description, PRA_SOLTO);
    assert.equal(m.url, `https://intuitiveconcept.com.br/ano-pessoal-2027/${n}`);
  }
  assert.equal(metaDoAnoPessoal2027(10), null);
});

test('exemploConta: bate com a data de exemplo fixa (25/12 + 2027 -> 3)', () => {
  const c = exemploConta();
  assert.equal(c.soma, 21);
  assert.equal(c.resultado, 3);
});
