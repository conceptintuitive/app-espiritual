// Testes de lib/campanhaReveillonEmail.js — npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DATA_INICIO_CAMPANHA, DATA_FIM_CAMPANHA, COTA_RESEND_DIA, FOLGA_DIARIA,
  orcamentoDoDia, campanhaAtiva, planoDeEnvio, linkCalculadora, ganchoManual, montarEmailReveillonCor,
  combinarCandidatos, limitesDoDia, contarSeuDiaHoje, contarLembretesHoje,
} from '../lib/campanhaReveillonEmail.js';
import { ANOS_PESSOAIS, corDoAnoPessoal } from '../lib/reveillon2027.js';
import { problemasDoTexto } from '../lib/socialEditorial.js';

test('orcamentoDoDia: cai conforme Seu Dia e lembretes já usaram, com folga, nunca fica negativo', () => {
  assert.equal(orcamentoDoDia(), COTA_RESEND_DIA - FOLGA_DIARIA); // sem argumento, nada usado ainda
  assert.equal(orcamentoDoDia({}), COTA_RESEND_DIA - FOLGA_DIARIA);
  assert.equal(orcamentoDoDia({ enviadosSeuDiaHoje: 10 }), COTA_RESEND_DIA - 10 - FOLGA_DIARIA);
  assert.equal(orcamentoDoDia({ enviadosSeuDiaHoje: 10, enviadosLembretesHoje: 20 }), COTA_RESEND_DIA - 10 - 20 - FOLGA_DIARIA);
  assert.equal(orcamentoDoDia({ enviadosSeuDiaHoje: COTA_RESEND_DIA }), 0); // Seu Dia sozinho já estourou — nunca negativo
  assert.equal(orcamentoDoDia({ enviadosSeuDiaHoje: 50, enviadosLembretesHoje: 60 }), 0); // juntos passaram — nunca negativo
});

test('orcamentoDoDia: a campanha só preenche até o teto do dia, nunca passa dele — por isso o mês nunca passa de 3.000', () => {
  const tetoDiario = COTA_RESEND_DIA - FOLGA_DIARIA; // 90
  for (const enviadosSeuDiaHoje of [0, 20, 50, 100]) {
    for (const enviadosLembretesHoje of [0, 10, 30, 60]) {
      const usado = enviadosSeuDiaHoje + enviadosLembretesHoje;
      const campanha = orcamentoDoDia({ enviadosSeuDiaHoje, enviadosLembretesHoje });
      if (usado <= tetoDiario) assert.equal(campanha, tetoDiario - usado); // completa exatamente até o teto
      else assert.equal(campanha, 0); // já passou do teto sem a campanha — ela não soma mais nada
    }
  }
  assert.ok(tetoDiario * 31 < 3000, 'supondo Seu Dia+lembretes dentro do teto todo dia, o pior caso do mês (31 dias no teto) fica abaixo do limite mensal do Resend');
});

test('campanhaAtiva: só entre DATA_INICIO_CAMPANHA e DATA_FIM_CAMPANHA, inclusive', () => {
  assert.equal(campanhaAtiva('2026-12-02'), false); // antes de começar
  assert.equal(campanhaAtiva(DATA_INICIO_CAMPANHA), true);
  assert.equal(campanhaAtiva('2026-12-15'), true);
  assert.equal(campanhaAtiva(DATA_FIM_CAMPANHA), true);
  assert.equal(campanhaAtiva('2026-12-31'), false); // depois de parar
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
    assert.doesNotMatch(html, /Ano Universal \d+\s*—/, `Ano Pessoal ${anoPessoal}`); // travessão trocado por dois-pontos
    assert.match(html, /Ano Universal 11: prata/, `Ano Pessoal ${anoPessoal}`);
    assert.doesNotMatch(text, /Ano Universal \d+\s*—/, `Ano Pessoal ${anoPessoal} (text)`);
  }
});

test('montarEmailReveillonCor: o nome da cor no título usa um tom claro (não a cor de verdade, ilegível em cor escura no fundo preto); a bolinha continua com a cor real', () => {
  const gancho = ganchoManual({ base: 'https://intuitiveconcept.com.br', analiseId: null, pago: false });
  for (const anoPessoal of ANOS_PESSOAIS) {
    const minha = corDoAnoPessoal(anoPessoal);
    const { html } = montarEmailReveillonCor({ nome: 'Ana', anoPessoal, linkVer: 'x', gancho, descadastro: 'y' });
    // título: nome da cor sempre no dourado do kicker/dos links, nunca na cor de verdade
    assert.match(html, new RegExp(`<span style="color:#f2c77b">${minha.cor}</span>`), `Ano Pessoal ${anoPessoal}`);
    assert.doesNotMatch(html, new RegExp(`<span style="color:${minha.hex}">`), `Ano Pessoal ${anoPessoal}`);
    // bolinha (swatch) da pessoa continua com a cor real
    assert.match(html, new RegExp(`background:${minha.hex};`), `Ano Pessoal ${anoPessoal}`);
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

// Supabase falso: cada tabela é uma lista de linhas; eq/gte/lt filtram em
// memória, e uma coluna em `colunasFaltando` simula 42703 (migração não
// rodou) em vez de aplicar o filtro.
function fakeSb(tabelas, colunasFaltando = []) {
  return {
    from(nomeTabela) {
      const registros = tabelas[nomeTabela] || [];
      const filtros = [];
      let erro = null;
      const chain = {
        select() { return chain; },
        eq(coluna, valor) {
          if (colunasFaltando.includes(coluna)) { erro = { code: '42703', message: `column "${coluna}" does not exist` }; return chain; }
          filtros.push((r) => r[coluna] === valor);
          return chain;
        },
        gte(coluna, valor) {
          if (colunasFaltando.includes(coluna)) { erro = { code: '42703', message: `column "${coluna}" does not exist` }; return chain; }
          filtros.push((r) => r[coluna] != null && r[coluna] >= valor);
          return chain;
        },
        lt(coluna, valor) {
          if (colunasFaltando.includes(coluna)) { erro = { code: '42703', message: `column "${coluna}" does not exist` }; return chain; }
          filtros.push((r) => r[coluna] != null && r[coluna] < valor);
          return chain;
        },
        then(resolve) {
          if (erro) return resolve({ count: null, error: erro });
          const count = registros.filter((r) => filtros.every((f) => f(r))).length;
          return resolve({ count, error: null });
        },
      };
      return chain;
    },
  };
}

test('contarSeuDiaHoje: soma o diário de hoje + avisos do teste (d5/d7) de hoje', async () => {
  const hoje = '2026-12-10';
  const sb = fakeSb({
    seu_dia_perfis: [
      { email: 'a@x.com', email_diario_ultimo: hoje },
      { email: 'b@x.com', email_diario_ultimo: hoje },
      { email: 'c@x.com', email_diario_ultimo: '2026-12-09' }, // outro dia, não conta
      { email: 'd@x.com', email_teste_d5_em: '2026-12-10T08:00:00.000Z' },
      { email: 'e@x.com', email_teste_d7_em: '2026-12-10T09:00:00.000Z' },
      { email: 'f@x.com', email_teste_d5_em: '2026-12-09T08:00:00.000Z' }, // outro dia
    ],
  });
  assert.equal(await contarSeuDiaHoje(sb, hoje), 4); // 2 diário + 1 d5 + 1 d7
});

test('contarSeuDiaHoje: sem as colunas do teste (migração 0022 não rodou), conta só o diário', async () => {
  const hoje = '2026-12-10';
  const sb = fakeSb({ seu_dia_perfis: [{ email: 'a@x.com', email_diario_ultimo: hoje }] }, ['email_teste_d5_em', 'email_teste_d7_em']);
  assert.equal(await contarSeuDiaHoje(sb, hoje), 1);
});

test('contarLembretesHoje: soma 1h/24h/avaliação/cortesia de hoje; dias 1-5 do mês somam +30 (reserva do mês pessoal)', async () => {
  const hoje = '2026-12-10'; // dia 10: sem reserva do mês pessoal
  const sb = fakeSb({
    analises: [
      { id: '1', reminder_1h_sent_at: '2026-12-10T08:00:00.000Z' },
      { id: '2', reminder_24h_sent_at: '2026-12-10T09:00:00.000Z' },
      { id: '3', avaliacao_email_em: '2026-12-10T10:00:00.000Z' },
      { id: '4', cortesia_d25_em: '2026-12-10T11:00:00.000Z' },
      { id: '5', cortesia_d30_em: '2026-12-09T11:00:00.000Z' }, // outro dia, não conta
    ],
  });
  assert.equal(await contarLembretesHoje(sb, hoje), 4);
});

test('contarLembretesHoje: reserva fixa de 30 nos dias 1-5 do mês (Mês Pessoal não tem timestamp exato)', async () => {
  const sb = fakeSb({ analises: [] });
  assert.equal(await contarLembretesHoje(sb, '2026-12-05'), 30);
  assert.equal(await contarLembretesHoje(sb, '2026-12-06'), 0);
});

test('contarLembretesHoje: colunas que faltam (migrações não rodaram) contam como 0, nunca derrubam a conta', async () => {
  const sb = fakeSb({ analises: [{ id: '1', avaliacao_email_em: '2026-12-10T10:00:00.000Z' }] }, ['cortesia_d25_em', 'cortesia_d30_em']);
  assert.equal(await contarLembretesHoje(sb, '2026-12-10'), 1);
});
