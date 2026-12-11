// Testes de lib/campanha2027Email.js — npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DATA_INICIO_CAMPANHA, DATA_FIM_CAMPANHA, COTA_RESEND_DIA, FOLGA_DIARIA,
  campanhaAtiva, reveillonRecente, combinarCandidatos, orcamentoDoDia, planoDeEnvio,
  linkManual, montarEmailComece2027, problemasDeMarca, contarReveillonHoje,
} from '../lib/campanha2027Email.js';
import { ANOS_PESSOAIS } from '../lib/reveillon2027.js';
import { PRECO_MANUAL_JANELA, PRECO_MANUAL_PADRAO } from '../lib/preco.js';

test('campanhaAtiva: só entre DATA_INICIO_CAMPANHA e DATA_FIM_CAMPANHA, inclusive', () => {
  assert.equal(campanhaAtiva('2026-12-25'), false); // antes de começar
  assert.equal(campanhaAtiva(DATA_INICIO_CAMPANHA), true);
  assert.equal(campanhaAtiva('2027-01-10'), true);
  assert.equal(campanhaAtiva(DATA_FIM_CAMPANHA), true);
  assert.equal(campanhaAtiva('2027-01-21'), false); // depois de parar
});

test('campanhaAtiva: se sobrepõe de propósito aos últimos dias do Réveillon (2026-12-03 a 2026-12-30) — nesses dias o Réveillon tem prioridade na cota (orcamentoDoDia)', () => {
  assert.equal(campanhaAtiva('2026-12-26'), true);
  assert.equal(campanhaAtiva('2026-12-30'), true);
});

test('reveillonRecente: true só dentro de 7 dias; null/undefined nunca conta', () => {
  const agora = new Date('2027-01-10T12:00:00Z').getTime();
  assert.equal(reveillonRecente(null, agora), false);
  assert.equal(reveillonRecente(undefined, agora), false);
  assert.equal(reveillonRecente('2027-01-09T12:00:00Z', agora), true); // 1 dia atrás
  assert.equal(reveillonRecente('2027-01-04T12:00:01Z', agora), true); // quase 6 dias atrás
  assert.equal(reveillonRecente('2027-01-03T12:00:00Z', agora), false); // exatamente 7 dias atrás (não conta mais)
  assert.equal(reveillonRecente('2026-12-01T00:00:00Z', agora), false); // muito antes
});

test('orcamentoDoDia: cai conforme Seu Dia, lembretes e Réveillon já usaram, com folga, nunca negativo', () => {
  assert.equal(orcamentoDoDia(), COTA_RESEND_DIA - FOLGA_DIARIA);
  assert.equal(orcamentoDoDia({ enviadosSeuDiaHoje: 10 }), COTA_RESEND_DIA - 10 - FOLGA_DIARIA);
  assert.equal(orcamentoDoDia({ enviadosSeuDiaHoje: 10, enviadosLembretesHoje: 20, enviadosReveillonHoje: 5 }), COTA_RESEND_DIA - 10 - 20 - 5 - FOLGA_DIARIA);
  assert.equal(orcamentoDoDia({ enviadosSeuDiaHoje: COTA_RESEND_DIA }), 0);
});

test('orcamentoDoDia: o Réveillon tem prioridade — se ele sozinho já usou a cota do dia, esta campanha fica com 0', () => {
  assert.equal(orcamentoDoDia({ enviadosReveillonHoje: COTA_RESEND_DIA }), 0);
  assert.equal(orcamentoDoDia({ enviadosReveillonHoje: COTA_RESEND_DIA - FOLGA_DIARIA }), 0);
  assert.equal(orcamentoDoDia({ enviadosReveillonHoje: COTA_RESEND_DIA - FOLGA_DIARIA - 1 }), 1); // sobra só o resto até o teto
});

test('planoDeEnvio: espalha por dias seguidos a partir da data de início, até zerar o total', () => {
  const plano = planoDeEnvio({ total: 95, porDia: 40, dataInicio: '2027-01-01' });
  assert.deepEqual(plano.map((p) => p.dia), ['2027-01-01', '2027-01-02', '2027-01-03']);
  assert.deepEqual(plano.map((p) => p.quantidade), [40, 40, 15]);
  assert.equal(plano.at(-1).acumulado, 95);
});

test('linkManual: aponta pro paywall do /resultado com a UTM da campanha (origem "email" no funil do quiz)', () => {
  const link = linkManual('https://intuitiveconcept.com.br', 'abc');
  assert.equal(link, 'https://intuitiveconcept.com.br/resultado/abc?utm_source=email&utm_campaign=comece2027#comprar');
});

test('combinarCandidatos: 1 linha por e-mail (case-insensitive), mais recente primeiro', () => {
  const analises = [
    { id: 'a1', email: 'Ana@X.com', nome: 'Ana', data_nascimento: '1990-01-01', created_at: '2026-01-01', payment_status: 'pending' },
    { id: 'b1', email: 'bia@x.com', nome: 'Bia', data_nascimento: '1991-02-02', created_at: '2026-06-01', payment_status: 'pending' },
  ];
  const lista = combinarCandidatos({ analises });
  assert.equal(lista.length, 2);
  assert.equal(lista[0].email, 'bia@x.com');
  assert.equal(lista[1].email, 'ana@x.com');
});

test('combinarCandidatos: quem já pagou (qualquer linha) fica de fora inteiro, mesmo que a mais recente não esteja paga', () => {
  const analises = [
    { id: 'velha-paga', email: 'ana@x.com', nome: 'Ana', data_nascimento: '1990-01-01', created_at: '2026-01-01', payment_status: 'paid' },
    { id: 'nova-pendente', email: 'ana@x.com', nome: 'Ana', data_nascimento: '1990-01-01', created_at: '2026-06-01', payment_status: 'pending' },
  ];
  assert.deepEqual(combinarCandidatos({ analises }), []);
});

test('combinarCandidatos: origem teste/cortesia em qualquer linha tira o e-mail inteiro', () => {
  const base = { email: 'ana@x.com', nome: 'Ana', data_nascimento: '1990-01-01', created_at: '2026-01-01', payment_status: 'pending' };
  assert.deepEqual(combinarCandidatos({ analises: [{ ...base, id: '1', origem: 'teste' }] }), []);
  assert.deepEqual(combinarCandidatos({ analises: [{ ...base, id: '2', origem: 'cortesia' }] }), []);
  assert.equal(combinarCandidatos({ analises: [{ ...base, id: '3', origem: null }] }).length, 1);
});

test('combinarCandidatos: quem recebeu o Réveillon há menos de 7 dias fica de fora', () => {
  const agora = new Date('2027-01-10T12:00:00Z').getTime();
  const base = { email: 'ana@x.com', nome: 'Ana', data_nascimento: '1990-01-01', created_at: '2026-01-01', payment_status: 'pending' };
  const recente = combinarCandidatos({ analises: [{ ...base, id: '1', reveillon2027_email_em: '2027-01-09T00:00:00Z' }], agora });
  assert.deepEqual(recente, []);
  const antigo = combinarCandidatos({ analises: [{ ...base, id: '2', reveillon2027_email_em: '2026-12-01T00:00:00Z' }], agora });
  assert.equal(antigo.length, 1);
});

test('combinarCandidatos: e-mail inválido não entra', () => {
  const analises = [{ id: '1', email: 'não-é-email', nome: 'X', data_nascimento: '1990-01-01', created_at: '2026-01-01', payment_status: 'pending' }];
  assert.deepEqual(combinarCandidatos({ analises }), []);
});

test('combinarCandidatos: sem data de nascimento não entra (não dá pra calcular o Ano Pessoal)', () => {
  const analises = [{ id: '1', email: 'sem@x.com', nome: 'Sem Data', data_nascimento: null, created_at: '2026-01-01', payment_status: 'pending' }];
  assert.deepEqual(combinarCandidatos({ analises }), []);
});

test('montarEmailComece2027: assunto com e sem nome, cita o Ano Pessoal', () => {
  const comNome = montarEmailComece2027({ nome: 'Bianca Silva', anoPessoal: 4, analiseId: 'abc', base: 'https://x.com', createdAt: '2020-01-01', descadastro: 'y' });
  assert.equal(comNome.subject, 'Bianca, o seu Ano Pessoal de 2027 é o 4');
  const semNome = montarEmailComece2027({ nome: null, anoPessoal: 4, analiseId: 'abc', base: 'https://x.com', createdAt: '2020-01-01', descadastro: 'y' });
  assert.equal(semNome.subject, 'O seu Ano Pessoal de 2027 é o 4');
});

test('montarEmailComece2027: preço fora da janela de 24h é sempre R$47 — nunca promete R$27 pra quem já passou da janela', () => {
  const { precoAtual, dentroDaJanela, html, text } = montarEmailComece2027({
    nome: 'Ana', anoPessoal: 1, analiseId: 'abc', base: 'https://x.com', createdAt: '2020-01-01T00:00:00Z', descadastro: 'y',
  });
  assert.equal(dentroDaJanela, false);
  assert.equal(precoAtual, PRECO_MANUAL_PADRAO);
  assert.match(html, /R\$\s*47/);
  assert.match(text, /R\$\s*47/);
  assert.doesNotMatch(html, /R\$\s*27/);
});

test('montarEmailComece2027: dentro da janela de 24h, o preço mostrado é R$27', () => {
  const agora = Date.now();
  const { precoAtual, dentroDaJanela, html } = montarEmailComece2027({
    nome: 'Ana', anoPessoal: 1, analiseId: 'abc', base: 'https://x.com', createdAt: new Date(agora - 3600000).toISOString(), descadastro: 'y',
  });
  assert.equal(dentroDaJanela, true);
  assert.equal(precoAtual, PRECO_MANUAL_JANELA);
  assert.match(html, /R\$\s*27/);
});

test('montarEmailComece2027: link pro /resultado#comprar, descadastro e as 3 seções do Manual citadas, pras 12 entradas da tabela', () => {
  for (const anoPessoal of ANOS_PESSOAIS) {
    const { html, text, subject } = montarEmailComece2027({
      nome: 'Ana', anoPessoal, analiseId: 'xyz', base: 'https://intuitiveconcept.com.br', createdAt: '2020-01-01', descadastro: 'https://x/unsub',
    });
    assert.ok(subject);
    for (const corpo of [html, text]) {
      assert.match(corpo, /resultado\/xyz\?utm_source=email&(?:amp;)?utm_campaign=comece2027#comprar/, `Ano Pessoal ${anoPessoal}`);
      assert.match(corpo, /unsub/, `Ano Pessoal ${anoPessoal}`);
      assert.match(corpo, /Ponto Cego/, `Ano Pessoal ${anoPessoal}`);
      assert.match(corpo, /Amor/, `Ano Pessoal ${anoPessoal}`);
      assert.match(corpo, /Dinheiro/, `Ano Pessoal ${anoPessoal}`);
      assert.match(corpo, /Pagamento único/, `Ano Pessoal ${anoPessoal}`);
      assert.match(corpo, /30 dias do Intuitive Completo/, `Ano Pessoal ${anoPessoal}`);
    }
  }
});

test('montarEmailComece2027: erra claramente pra um Ano Pessoal fora da tabela', () => {
  assert.throws(() => montarEmailComece2027({ nome: 'Ana', anoPessoal: 10, analiseId: 'x', base: 'https://x.com', createdAt: '2020-01-01', descadastro: 'y' }));
});

test('montarEmailComece2027: regras de marca — sem gênero marcado, sem promessa, sem "você veio pra", sem hedge, sem "não é X, é Y", pras 12 entradas', () => {
  for (const anoPessoal of ANOS_PESSOAIS) {
    const { html, text } = montarEmailComece2027({
      nome: 'Ana', anoPessoal, analiseId: 'xyz', base: 'https://intuitiveconcept.com.br', createdAt: '2020-01-01', descadastro: 'https://x/unsub',
    });
    assert.deepEqual(problemasDeMarca(html), [], `Ano Pessoal ${anoPessoal} (html)`);
    assert.deepEqual(problemasDeMarca(text), [], `Ano Pessoal ${anoPessoal} (text)`);
  }
});

// Supabase falso (mesmo padrão de tests/campanhaReveillonEmail.test.js).
function fakeSb(tabelas) {
  return {
    from(nomeTabela) {
      const registros = tabelas[nomeTabela] || [];
      const filtros = [];
      const chain = {
        select() { return chain; },
        gte(coluna, valor) { filtros.push((r) => r[coluna] != null && r[coluna] >= valor); return chain; },
        lt(coluna, valor) { filtros.push((r) => r[coluna] != null && r[coluna] < valor); return chain; },
        then(resolve) {
          const count = registros.filter((r) => filtros.every((f) => f(r))).length;
          return resolve({ count, error: null });
        },
      };
      return chain;
    },
  };
}

test('contarReveillonHoje: soma analises + seu_dia_perfis de hoje', async () => {
  const hoje = '2027-01-05';
  const sb = fakeSb({
    analises: [{ id: '1', reveillon2027_email_em: '2027-01-05T08:00:00.000Z' }, { id: '2', reveillon2027_email_em: '2027-01-04T08:00:00.000Z' }],
    seu_dia_perfis: [{ email: 'a@x.com', reveillon2027_email_em: '2027-01-05T09:00:00.000Z' }],
  });
  assert.equal(await contarReveillonHoje(sb, hoje), 2);
});
