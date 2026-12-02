// Testes de lib/campanhaReveillonEmail.js — npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ORCAMENTO_CAMPANHA_POR_DIA, MARGEM_OUTROS_LOTES, COTA_RESEND_DIA,
  orcamentoDoDia, planoDeEnvio, linkCalculadora, ganchoManual, montarEmailReveillonCor,
  combinarCandidatos, limitesDoDia,
} from '../lib/campanhaReveillonEmail.js';
import { ANOS_PESSOAIS } from '../lib/reveillon2027.js';
import { problemasDoTexto } from '../lib/socialEditorial.js';

test('orcamentoDoDia: cai conforme o Seu Dia já usou, nunca passa do teto nem fica negativo', () => {
  assert.equal(orcamentoDoDia(0), ORCAMENTO_CAMPANHA_POR_DIA);
  assert.equal(orcamentoDoDia(10), ORCAMENTO_CAMPANHA_POR_DIA); // ainda sobra o bastante
  assert.equal(orcamentoDoDia(COTA_RESEND_DIA - MARGEM_OUTROS_LOTES), 0);
  assert.equal(orcamentoDoDia(COTA_RESEND_DIA), 0); // Seu Dia sozinho já estourou — nunca negativo
  assert.equal(orcamentoDoDia(90), 0); // sobrou menos que a margem: nunca negativo
  assert.equal(orcamentoDoDia(30), Math.min(ORCAMENTO_CAMPANHA_POR_DIA, 100 - 30 - MARGEM_OUTROS_LOTES));
});

test('planoDeEnvio: espalha por dias seguidos a partir da data de início, até zerar o total', () => {
  const plano = planoDeEnvio({ total: 95, porDia: 40, dataInicio: '2026-12-05' });
  assert.deepEqual(plano.map((p) => p.dia), ['2026-12-05', '2026-12-06', '2026-12-07']);
  assert.deepEqual(plano.map((p) => p.quantidade), [40, 40, 15]);
  assert.equal(plano.at(-1).acumulado, 95);
});

test('planoDeEnvio: total que cabe num dia só dá 1 linha; total ou porDia zero dá vazio', () => {
  assert.deepEqual(planoDeEnvio({ total: 30, porDia: 40, dataInicio: '2026-12-05' }), [{ dia: '2026-12-05', quantidade: 30, acumulado: 30 }]);
  assert.deepEqual(planoDeEnvio({ total: 0, porDia: 40, dataInicio: '2026-12-05' }), []);
  assert.deepEqual(planoDeEnvio({ total: 10, porDia: 0, dataInicio: '2026-12-05' }), []);
});

test('linkCalculadora: aponta pra /cor-do-reveillon-2027 com a UTM da campanha', () => {
  const link = linkCalculadora('https://intuitiveconcept.com.br');
  assert.equal(link, 'https://intuitiveconcept.com.br/cor-do-reveillon-2027?utm_source=email&utm_campaign=reveillon2027');
});

test('ganchoManual: 3 estados (pago, mapa sem pagar, sem mapa) com link e UTM corretos', () => {
  const base = 'https://intuitiveconcept.com.br';
  const pago = ganchoManual({ base, analiseId: 'abc', pago: true });
  assert.match(pago.link, /^https:\/\/intuitiveconcept\.com\.br\/manual\/abc\?utm_source=email&utm_campaign=reveillon2027#projecao-12-meses$/);

  const semPagar = ganchoManual({ base, analiseId: 'abc', pago: false });
  assert.match(semPagar.link, /^https:\/\/intuitiveconcept\.com\.br\/resultado\/abc\?utm_source=email&utm_campaign=reveillon2027#comprar$/);

  const semMapa = ganchoManual({ base, analiseId: null, pago: false });
  assert.match(semMapa.link, /^https:\/\/intuitiveconcept\.com\.br\/\?quiz=1&utm_source=email&utm_campaign=reveillon2027$/);
});

test('montarEmailReveillonCor: assunto com e sem nome', () => {
  const gancho = ganchoManual({ base: 'https://intuitiveconcept.com.br', analiseId: null, pago: false });
  const comNome = montarEmailReveillonCor({ nome: 'Bianca', anoPessoal: 4, linkVer: 'x', gancho, descadastro: 'y' });
  assert.equal(comNome.subject, 'Bianca, a sua cor pra virada de 2027');
  const semNome = montarEmailReveillonCor({ nome: null, anoPessoal: 4, linkVer: 'x', gancho, descadastro: 'y' });
  assert.equal(semNome.subject, 'A sua cor pra virada de 2027');
});

test('montarEmailReveillonCor: cita a cor da pessoa, a cor do ano (prata, Ano 11), o link e o descadastro, pras 12 entradas da tabela', () => {
  const gancho = ganchoManual({ base: 'https://intuitiveconcept.com.br', analiseId: null, pago: false });
  for (const anoPessoal of ANOS_PESSOAIS) {
    const { subject, html, text } = montarEmailReveillonCor({
      nome: 'Ana', anoPessoal, linkVer: 'https://intuitiveconcept.com.br/cor-do-reveillon-2027?x=1', gancho, descadastro: 'https://x/unsub',
    });
    assert.ok(subject);
    for (const corpo of [html, text]) {
      assert.match(corpo, /Ano Universal 11/);
      assert.match(corpo, /prata/);
      assert.match(corpo, /cor-do-reveillon-2027/);
      assert.match(corpo, /unsub/);
    }
    assert.deepEqual(problemasDoTexto(html), [], `Ano Pessoal ${anoPessoal}`);
    assert.doesNotMatch(html, /\bsorte\b|\bsortud[ao]\b|\bazar\b/i, `Ano Pessoal ${anoPessoal}`);
  }
});

test('montarEmailReveillonCor: erra claramente pra um Ano Pessoal fora da tabela', () => {
  const gancho = ganchoManual({ base: 'https://intuitiveconcept.com.br', analiseId: null, pago: false });
  assert.throws(() => montarEmailReveillonCor({ nome: 'Ana', anoPessoal: 10, linkVer: 'x', gancho, descadastro: 'y' }));
});

test('combinarCandidatos: 1 linha por e-mail (case-insensitive), mais recente primeiro', () => {
  const analises = [
    { id: 'a1', email: 'Ana@X.com', nome: 'Ana', data_nascimento: '1990-01-01', created_at: '2026-01-01', payment_status: 'pending' },
    { id: 'b1', email: 'bia@x.com', nome: 'Bia', data_nascimento: '1991-02-02', created_at: '2026-06-01', payment_status: 'pending' },
  ];
  const lista = combinarCandidatos({ analises, perfis: [] });
  assert.equal(lista.length, 2);
  assert.equal(lista[0].email, 'bia@x.com'); // mais recente primeiro
  assert.equal(lista[1].email, 'ana@x.com'); // normalizado em minúsculas
});

test('combinarCandidatos: 2 análises da mesma pessoa — usa a mais recente pro nome, mas a PAGA pro link/pago mesmo não sendo a mais recente', () => {
  const analises = [
    { id: 'velha-paga', email: 'ana@x.com', nome: 'Ana Antiga', data_nascimento: '1990-01-01', created_at: '2026-01-01', payment_status: 'paid' },
    { id: 'nova-pendente', email: 'ana@x.com', nome: 'Ana Nova', data_nascimento: '1990-01-01', created_at: '2026-06-01', payment_status: 'pending' },
  ];
  const [c] = combinarCandidatos({ analises, perfis: [] });
  assert.equal(c.nome, 'Ana Nova'); // nome da mais recente
  assert.equal(c.analiseId, 'velha-paga'); // mas o link usa a que está paga
  assert.equal(c.pago, true);
});

test('combinarCandidatos: só perfil do Seu Dia (sem análise) entra com os dados do perfil', () => {
  const perfis = [{ email: 'carla@x.com', nome: 'Carla', data_nascimento: '1985-05-05', criado_em: '2026-03-01' }];
  const [c] = combinarCandidatos({ analises: [], perfis });
  assert.equal(c.email, 'carla@x.com');
  assert.equal(c.analiseId, null);
  assert.equal(c.pago, false);
});

test('combinarCandidatos: sem data de nascimento em lugar nenhum não entra (não dá pra calcular o Ano Pessoal)', () => {
  const analises = [{ id: 'x', email: 'sem@x.com', nome: 'Sem Data', data_nascimento: null, created_at: '2026-01-01', payment_status: 'pending' }];
  assert.deepEqual(combinarCandidatos({ analises, perfis: [] }), []);
});

test('limitesDoDia: início e fim do dia em Brasília (UTC-3), 24h de diferença', () => {
  const { inicio, fim } = limitesDoDia('2026-12-05');
  assert.equal(inicio, '2026-12-05T03:00:00.000Z');
  assert.equal(new Date(fim) - new Date(inicio), 86400000);
});
