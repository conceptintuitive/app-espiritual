// Testes de lib/anoPessoal2027.js — npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  ANOS_PESSOAIS_2027, ANO_PESSOAL_2027, FRASE_MES_PESSOAL_2027, FAQ_ANO_PESSOAL_2027,
  mesesDoAno, resultadoAnoPessoal2027, metaPrincipal2027, metaDoAnoPessoal2027, exemploConta, EXEMPLO_DATA,
} from '../lib/anoPessoal2027.js';
import { problemasDoTexto } from '../lib/socialEditorial.js';
import { problemasDeEstiloManual } from '../lib/manualEstilo.js';

// Regra própria desta página (pedido da Bianca), além do PROIBIDOS geral:
// nunca "pra" (sempre "para") e nada de hedge "tende a" / "pode levar a" /
// "potencial".
const HEDGE_PROIBIDO = /\btende(m)? a\b|\bpode(m)? levar a\b|\bpotencial\b/i;
const PRA_SOLTO = /\bpra\b/i;

function camposDeTexto(obj) {
  return Object.values(obj).filter((v) => typeof v === 'string');
}

test('ANO_PESSOAL_2027: os 11 números (1-9, 11, 22), cada um com todos os campos', () => {
  assert.deepEqual(Object.keys(ANO_PESSOAL_2027).map(Number).sort((a, b) => a - b), ANOS_PESSOAIS_2027);
  assert.deepEqual(ANOS_PESSOAIS_2027, [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 22]);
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

test('ANO_PESSOAL_2027: nenhum campo cai nas regras da marca (gênero, contraste, hedge, saúde)', () => {
  for (const n of ANOS_PESSOAIS_2027) {
    for (const campo of ['tema', 'significado', 'amor', 'trabalho', 'dinheiro', 'autocuidado']) {
      assert.deepEqual(problemasDeEstiloManual(ANO_PESSOAL_2027[n][campo]), [], `Ano ${n}.${campo}`);
    }
  }
});

test('FRASE_MES_PESSOAL_2027: 1-9, 11, 22 e 33 (o Mês Pessoal pode ser mestre mesmo num Ano comum), sem "pra", hedge ou proibidos', () => {
  assert.deepEqual(Object.keys(FRASE_MES_PESSOAL_2027).map(Number).sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 22, 33]);
  for (const texto of Object.values(FRASE_MES_PESSOAL_2027)) {
    assert.doesNotMatch(texto, PRA_SOLTO, texto);
    assert.doesNotMatch(texto, HEDGE_PROIBIDO, texto);
    assert.deepEqual(problemasDoTexto(texto), [], texto);
    assert.deepEqual(problemasDeEstiloManual(texto), [], texto);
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

test('FAQ_ANO_PESSOAL_2027: "como calcular" explica a exceção dos números mestres (11 e 22 não reduzem)', () => {
  const r = FAQ_ANO_PESSOAL_2027.find((f) => /como calcular/i.test(f.p)).r;
  assert.match(r, /11 ou 22/);
  assert.match(r, /mestres/i);
});

test('ANO_PESSOAL_2027: só o Ano 2 e o Ano 4 têm a seção de número mestre, linkando pro Ano 11/22', () => {
  assert.deepEqual(Object.keys(ANO_PESSOAL_2027).filter((n) => ANO_PESSOAL_2027[n].secaoMestre).map(Number).sort((a, b) => a - b), [2, 4]);
  for (const [n, href] of [[2, '/ano-pessoal-2027/11'], [4, '/ano-pessoal-2027/22']]) {
    const sec = ANO_PESSOAL_2027[n].secaoMestre;
    assert.ok(sec.titulo && sec.texto && sec.label, `Ano ${n}.secaoMestre`);
    assert.equal(sec.href, href);
    for (const campo of [sec.titulo, sec.texto, sec.label]) {
      assert.doesNotMatch(campo, PRA_SOLTO, `Ano ${n}.secaoMestre: "pra" em "${campo}"`);
      assert.doesNotMatch(campo, HEDGE_PROIBIDO, `Ano ${n}.secaoMestre: hedge em "${campo}"`);
      assert.deepEqual(problemasDoTexto(campo), [], `Ano ${n}.secaoMestre: "${campo}"`);
    }
  }
});

test('mesesDoAno: 12 meses com nome, número e frase correspondente, a partir só do Ano Pessoal', () => {
  const meses = mesesDoAno(5);
  assert.equal(meses.length, 12);
  assert.equal(meses[0].nome, 'Janeiro');
  assert.equal(meses[11].nome, 'Dezembro');
  for (const m of meses) {
    assert.ok([1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 22, 33].includes(m.numero), `mes ${m.mes} -> ${m.numero}`);
    assert.equal(m.frase, FRASE_MES_PESSOAL_2027[m.numero]);
  }
});

test('mesesDoAno: funciona pros 11 Anos Pessoais, inclusive 11 e 22 (mestres)', () => {
  for (const n of ANOS_PESSOAIS_2027) {
    const meses = mesesDoAno(n);
    assert.equal(meses.length, 12, `Ano ${n}`);
    for (const m of meses) assert.ok(m.numero, `Ano ${n}, mes ${m.mes} sem número`);
  }
});

test('resultadoAnoPessoal2027: junta número + conteúdo + meses a partir de uma data', () => {
  const r = resultadoAnoPessoal2027(EXEMPLO_DATA.iso);
  assert.equal(r.numero, 3);
  assert.equal(r.titulo, ANO_PESSOAL_2027[3].titulo);
  assert.equal(r.meses.length, 12);
});

test('resultadoAnoPessoal2027: quando a soma passa por 22, o resultado final É 22 (não reduz a 4)', () => {
  // 09/02 + 2027: "922027" -> 9+2+2+0+2+7 = 22 (mestre, não reduz mais)
  const r = resultadoAnoPessoal2027('1990-02-09');
  assert.equal(r.numero, 22);
  assert.equal(r.titulo, ANO_PESSOAL_2027[22].titulo);
});

test('resultadoAnoPessoal2027: quando a soma passa por 11, o resultado final É 11 (não reduz a 2)', () => {
  // 29/07 + 2027: "2972027" -> 2+9+7+2+0+2+7 = 29 -> 2+9 = 11 (mestre, não reduz mais)
  const r = resultadoAnoPessoal2027('1990-07-29');
  assert.equal(r.numero, 11);
  assert.equal(r.titulo, ANO_PESSOAL_2027[11].titulo);
});

test('resultadoAnoPessoal2027: data inválida devolve null', () => {
  assert.equal(resultadoAnoPessoal2027(''), null);
  assert.equal(resultadoAnoPessoal2027('xyz'), null);
});

test('metaPrincipal2027 e metaDoAnoPessoal2027: title/description sem "pra", inclusive pro 11 e 22', () => {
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
  assert.equal(metaDoAnoPessoal2027(33), null);
});

test('exemploConta: bate com a data de exemplo fixa (25/12 + 2027 -> 3)', () => {
  const c = exemploConta();
  assert.equal(c.soma, 21);
  assert.equal(c.resultado, 3);
});

test('lib/anoPessoal2027.js: sem travessão e sem contraste invertido ", não " (mesmo teste de tests/psicomatrizTextos.test.js, dez/2026)', () => {
  const caminho = fileURLToPath(new URL('../lib/anoPessoal2027.js', import.meta.url));
  const conteudo = readFileSync(caminho, 'utf8');
  assert.ok(!conteudo.includes('—'), 'o arquivo não pode ter travessão (reescreve como afirmação direta)');
  assert.ok(!conteudo.includes(', não '), 'o arquivo não pode ter o contraste invertido ", não "');
  assert.ok(!conteudo.includes('costuma'), 'o arquivo não pode usar "costuma"/"costumam"');
});
