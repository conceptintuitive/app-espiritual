// Textos da home (/): regras da marca e promessa honesta (dez/2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  todosOsTextos, NO_MAPA_GRATIS, noManual, faqsDaHome, textoMapasHome, anoDoManual, ROTULO_CTA, PRECO_TEXTO,
} from '../lib/homeTextos.js';
import { problemasDoPostSocial } from '../lib/socialEditorial.js';
import { problemasDeEstiloManual } from '../lib/manualEstilo.js';
import { PRECO_MANUAL_JANELA, PRECO_MANUAL_PADRAO } from '../lib/preco.js';

// As regras pedidas pra home, além dos detectores do site.
const REGRAS_HOME = [
  [/[—–]/, 'travessão'],
  [/\beixo\b/i, '"eixo"'],
  [/\breg(e|em)\b/i, '"rege"'],
  [/\bnão (só|apenas|somente)\b/i, '"não só X, Y"'],
  [/\bsem misticismo\b/i, '"sem misticismo"'],
];
const problemasDaHome = (t) => REGRAS_HOME.filter(([re]) => re.test(t)).map(([, nome]) => nome);

test('home: todo texto passa nas regras da home e nos detectores do social e do Manual', () => {
  const datas = [new Date('2026-09-15T12:00:00Z'), new Date('2026-12-13T12:00:00Z')];
  for (const agora of datas) {
    for (const t of todosOsTextos({ agora })) {
      assert.ok(typeof t === 'string' && t.length, 'texto vazio');
      assert.deepEqual(problemasDaHome(t), [], t);
      assert.deepEqual(problemasDoPostSocial(t), [], t);
      assert.deepEqual(problemasDeEstiloManual(t), [], t);
    }
  }
});

test('home: o código da página não tem travessão, "eixo", "rege" nem "não só" fora dos comentários', () => {
  const fonte = readFileSync(new URL('../app/page.js', import.meta.url), 'utf8')
    .replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, '') // {/* … */} do JSX
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')
    .replace(/\s\/\/ .*$/gm, '');
  assert.deepEqual(problemasDaHome(fonte.replace(/sem misticismo/gi, '')), []);

  assert.doesNotMatch(fonte, /\bdefine você/i, 'determinismo no topo da home');
});

test('home: o mapa grátis só promete o que o /resultado mostra de graça', () => {
  const PAGO = /\b(bloqueio|plano|ritua|ponto cego|amor|dinheiro|dire[cç][aã]o pr[aá]tica)/i;
  const gratis = [NO_MAPA_GRATIS.titulo, NO_MAPA_GRATIS.sub, ...NO_MAPA_GRATIS.itens.flatMap((i) => [i.titulo, i.texto])].join(' ');
  assert.doesNotMatch(gratis, PAGO);
  for (const camada of ['signo', 'número', 'astrologia chinesa', 'anjo', 'Kin']) assert.match(gratis, new RegExp(camada, 'i'));
  for (const teste of [true, false]) {
    const f = faqsDaHome({ teste });
    assert.doesNotMatch(f.find((x) => x.q === 'O que eu recebo de graça?').a, PAGO);
  }
});

test('home: o Manual traz o que é pago, com o preço de lib/preco.js, e o FAQ explica o que é pago', () => {
  const m = noManual(new Date('2026-12-13T12:00:00Z'));
  const titulos = m.itens.map((i) => i.titulo);
  for (const t of ['Ponto cego', 'Amor', 'Dinheiro', 'Bloqueios', 'Plano de 7 dias e rituais', 'Seu 2027']) assert.ok(titulos.includes(t), t);
  assert.equal(m.preco, PRECO_TEXTO);
  assert.match(PRECO_TEXTO, new RegExp(`R\\$ ${PRECO_MANUAL_JANELA} nas primeiras 24h`));
  assert.match(PRECO_TEXTO, new RegExp(`R\\$ ${PRECO_MANUAL_PADRAO} depois`));

  const f = faqsDaHome({ teste: true, agora: new Date('2026-12-13T12:00:00Z') });
  const pago = f.find((x) => x.q === 'Tem algo pago?');
  assert.ok(pago, 'falta a pergunta "Tem algo pago?"');
  assert.match(pago.a, /Manual do seu Mapa/);
  assert.match(pago.a, /Seu Dia Completo é uma assinatura opcional de R\$ 19,90 por mês/);
  assert.match(pago.a, /Seu 2027/);

  const como = f.find((x) => x.q === 'Como funciona o mapa?').a;
  for (const s of ['astrologia', 'numerologia', 'astrologia chinesa', 'anjo da guarda', 'Kin Maia']) assert.match(como, new RegExp(s));
  assert.doesNotMatch(como, /padrões comportamentais|misticismo/i);
  assert.doesNotMatch(ROTULO_CTA, /[—–]/);
});

test('home: prova social arredonda pra baixo na centena e some sem número', () => {
  assert.equal(textoMapasHome(1734), 'Mais de 1.700 mapas feitos');
  assert.equal(textoMapasHome(100), 'Mais de 100 mapas feitos');
  assert.equal(textoMapasHome(99), null);
  assert.equal(textoMapasHome(null), null);
  assert.equal(textoMapasHome(undefined), null);
});

test('home: o ano do "Seu <ano>" segue a regra do Manual (outubro em diante = ano seguinte, Brasília)', () => {
  assert.equal(anoDoManual(new Date('2026-09-30T12:00:00Z')), 2026);
  assert.equal(anoDoManual(new Date('2026-10-01T02:00:00Z')), 2026, '23h de 30/09 em Brasília');
  assert.equal(anoDoManual(new Date('2026-10-01T12:00:00Z')), 2027);
  assert.equal(anoDoManual(new Date('2026-12-13T12:00:00Z')), 2027);
});
