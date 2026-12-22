// Testes de lib/resultadoManual.js e lib/seuDiaRepasse.js (/resultado) — `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { secoesReveladas, rotuloContador, faqResultado, textoProvaSocial } from '../lib/resultadoManual.js';
import { salvarEmailSeuDia, consumirEmailSeuDia, CHAVE_EMAIL_SEU_DIA } from '../lib/seuDiaRepasse.js';
import { problemasDeEstiloManual } from '../lib/manualEstilo.js';

function semComentarios(fonte) {
  return fonte
    .replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')
    .replace(/\s\/\/ .*$/gm, '');
}

test('resultado: o código da página não tem "não é assinatura" (dez/2026: virou "Pagamento único, sem mensalidade")', () => {
  const fonte = semComentarios(readFileSync(new URL('../app/resultado/[id]/page.js', import.meta.url), 'utf8'));
  assert.doesNotMatch(fonte, /não é assinatura/i);
});

test('resultado: bloco de Indicação some pra quem já pagou o Manual, com a nota revisada (dez/2026)', () => {
  const fonte = semComentarios(readFileSync(new URL('../app/resultado/[id]/page.js', import.meta.url), 'utf8'));
  assert.match(fonte, /indicacaoLigada\s*&&\s*!pago\s*&&/);
  assert.match(fonte, /Quando alguém fizer o mapa grátis pelo seu link, o Manual do seu Mapa sai por R\$ \{PRECO_MANUAL_INDICACAO\} pra você nos 7 dias seguintes\./);
  assert.doesNotMatch(fonte, /Quando a pessoa fizer o próprio mapa grátis pelo seu link, você ganha 7 dias/);
});

test('secoesReveladas: ponto cego e dinheiro com título do signo/número; amor real da IA, cortado', () => {
  const pattern = 'Primeira frase do padrão. Segunda frase do padrão. ' + 'Resto bem longo do padrão no amor que continua. '.repeat(10).trim();
  const r = secoesReveladas({ signo: 'Sagitário', numero: 11, amor: { headline: 'Você ama no futuro', pattern } });
  assert.equal(r.length, 3);
  const por = Object.fromEntries(r.map((x) => [x.chave, x]));
  assert.equal(por.ponto_cego.titulo, 'O que Sagitário com número 11 repete sem perceber');
  assert.ok(por.ponto_cego.texto.length > 0 && por.ponto_cego.borrado.length > 0);
  assert.equal(por.dinheiro.titulo, 'O bloqueio financeiro do número 11');
  assert.equal(por.amor.titulo, 'Você ama no futuro');
  assert.equal(por.amor.texto, 'Primeira frase do padrão.');
  assert.ok(por.amor.borrado.length > 0 && por.amor.borrado.length <= 90, 'o resto vem cortado, não o texto inteiro');
  assert.ok(pattern.includes(por.amor.borrado.replace(/[,;:.\s]+$/, '')), 'o corte é texto real, não inventado');
});

test('secoesReveladas: sem amor_gerado (só o quiz, IA ainda não voltou), cai na descrição da seção', () => {
  const por = Object.fromEntries(secoesReveladas({ signo: 'Leão', numero: 7 }).map((x) => [x.chave, x]));
  assert.equal(por.amor.titulo, 'Como Leão ama, e onde se perde');
  assert.match(por.amor.texto, /clichê do seu signo/);
  assert.deepEqual(problemasDeEstiloManual(por.amor.texto), [], 'teaser do Padrão no Amor: sem contraste por negação');
  assert.equal(por.ponto_cego.titulo, 'O que Leão com número 7 repete sem perceber');
});

test('rotuloContador e FAQ', () => {
  assert.equal(rotuloContador(null), null);
  assert.equal(rotuloContador(3661), '01:01:01');
  assert.equal(rotuloContador(-5), '00:00:00');
  assert.match(faqResultado({ testeAtivo: true })[3].a, /7 dias do Seu Dia Completo/);
  assert.doesNotMatch(faqResultado({ testeAtivo: false })[3].a, /7 dias do Seu Dia Completo/);
  assert.match(faqResultado({ testeAtivo: true })[2].a, /Garantia de 7 dias/);
});

test('repasse do e-mail pro /seu-dia: 1 leitura, vence em 24h', () => {
  const mem = new Map();
  globalThis.window = { localStorage: { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) } };
  salvarEmailSeuDia(' bianca@x.com ');
  assert.equal(consumirEmailSeuDia(), 'bianca@x.com');
  assert.equal(consumirEmailSeuDia(), '');
  salvarEmailSeuDia('a@x.com');
  assert.equal(consumirEmailSeuDia(Date.now() + 25 * 3600 * 1000), '');
  assert.equal(mem.has(CHAVE_EMAIL_SEU_DIA), false);
  delete globalThis.window;
});

test('textoProvaSocial: só com 10+ pessoas, arredondado pra baixo', () => {
  assert.equal(textoProvaSocial({ pessoas: 9, bate: 9 }), null);
  assert.equal(textoProvaSocial({ pessoas: 10, bate: 8 }), '8 de cada 10 pessoas disseram que o Manual bate com elas');
  assert.equal(textoProvaSocial({ pessoas: 37, bate: 32 }), '8 de cada 10 pessoas disseram que o Manual bate com elas'); // 8,6 → 8
  assert.equal(textoProvaSocial({ pessoas: 20, bate: 1 }), null);
  assert.equal(textoProvaSocial(null), null);
});
