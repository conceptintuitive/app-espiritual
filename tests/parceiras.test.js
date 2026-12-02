// Testes de lib/parceiras.js — npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DESCONTO_PARCEIRA_PCT, COMISSAO_PADRAO_PCT,
  codigoValido, normalizarCodigo, linkQuiz, codigoDaAtribuicao,
  precoComDescontoCentavos, precoComDesconto, avisoDesconto, comissaoDaVenda,
  limitesDoMes, buscarParceira, precoManualComParceira, registrarVisitaParceira, relatorioParceiras,
} from '../lib/parceiras.js';

test('codigoValido / normalizarCodigo: minúsculas, números e hífen, 2–32', () => {
  assert.equal(codigoValido('ana'), true);
  assert.equal(codigoValido('ana-10'), true);
  assert.equal(codigoValido('a'), false); // curto demais
  assert.equal(codigoValido('Ana'), false); // maiúscula não passa direto
  assert.equal(codigoValido('ana 10'), false); // espaço
  assert.equal(codigoValido(''), false);
  assert.equal(codigoValido(null), false);
  assert.equal(normalizarCodigo(' ANA-10 '), 'ana-10');
  assert.equal(normalizarCodigo('a'), null);
  assert.equal(normalizarCodigo(undefined), null);
});

test('linkQuiz: abre o quiz com a UTM da parceira', () => {
  assert.equal(linkQuiz('https://intuitiveconcept.com.br', 'ana'), 'https://intuitiveconcept.com.br/?quiz=1&utm_source=parceira&utm_campaign=ana');
});

test('codigoDaAtribuicao: só quando utm_source é "parceira", código normalizado', () => {
  assert.equal(codigoDaAtribuicao({ utm_source: 'parceira', utm_campaign: 'Ana-10' }), 'ana-10');
  assert.equal(codigoDaAtribuicao({ utm_source: 'instagram', utm_campaign: 'ana' }), null);
  assert.equal(codigoDaAtribuicao({ utm_source: 'parceira', utm_campaign: 'a' }), null); // código inválido
  assert.equal(codigoDaAtribuicao({ utm_source: 'parceira' }), null); // sem campaign
  assert.equal(codigoDaAtribuicao(null), null);
});

test('precoComDesconto: 15% em centavos exatos, sem resto de float', () => {
  assert.equal(precoComDescontoCentavos(27), 2295);
  assert.equal(precoComDescontoCentavos(47), 3995);
  assert.equal(precoComDesconto(27), 22.95);
  assert.equal(precoComDesconto(47), 39.95);
  assert.equal(precoComDesconto(100, 10), 90);
  assert.equal(DESCONTO_PARCEIRA_PCT, 15);
});

test('avisoDesconto: "desconto da <nome>"', () => {
  assert.equal(avisoDesconto('Ana'), 'desconto da Ana');
});

test('comissaoDaVenda: % sobre o valor pago de verdade (não o de tabela), padrão 30%', () => {
  assert.equal(COMISSAO_PADRAO_PCT, 30);
  assert.equal(comissaoDaVenda(22.95), 6.89); // 30% padrão, arredondado ao centavo
  assert.equal(comissaoDaVenda(100, 30), 30);
  assert.equal(comissaoDaVenda(39.95, 50), 19.98);
  assert.equal(comissaoDaVenda(0), 0);
  assert.equal(comissaoDaVenda(null), 0);
});

test('limitesDoMes: início e fim do mês em Brasília, inclusive a virada de ano', () => {
  const dez = limitesDoMes('2026-12');
  assert.equal(dez.inicio, '2026-12-01T03:00:00.000Z');
  assert.equal(dez.fim, '2027-01-01T03:00:00.000Z');
  const jan = limitesDoMes('2026-01');
  assert.equal(jan.inicio, '2026-01-01T03:00:00.000Z');
  assert.equal(jan.fim, '2026-02-01T03:00:00.000Z');
});

// ── Supabase falso (mesmo padrão de tests/campanhaReveillonEmail.test.js) ──
function pegar(registro, caminho) {
  const m = caminho.match(/^(\w+)->>(\w+)$/);
  if (m) return registro[m[1]] ? registro[m[1]][m[2]] : undefined;
  return registro[caminho];
}
function fakeSb(tabelas, { colunasFaltando = [], semTabela = [] } = {}) {
  return {
    from(nome) {
      if (semTabela.includes(nome)) {
        const erro = { code: '42P01', message: `relation "${nome}" does not exist` };
        const chain = {
          select() { return chain; }, eq() { return chain; }, gte() { return chain; }, lt() { return chain; },
          order() { return chain; }, limit() { return chain; }, filter() { return chain; },
          single() { return Promise.resolve({ data: null, error: erro }); },
          maybeSingle() { return Promise.resolve({ data: null, error: erro }); },
          insert() { return Promise.resolve({ data: null, error: erro }); },
          then(resolve) { return resolve({ data: null, error: erro }); },
        };
        return chain;
      }
      const registros = tabelas[nome] || [];
      const filtros = [];
      let erro = null;
      const aplicarFiltro = (coluna, fn) => {
        if (colunasFaltando.includes(coluna)) { erro = { code: '42703', message: `column "${coluna}" does not exist` }; return; }
        filtros.push(fn);
      };
      const chain = {
        select() { return chain; },
        order() { return chain; },
        limit() { return chain; },
        eq(coluna, valor) { aplicarFiltro(coluna, (r) => pegar(r, coluna) === valor); return chain; },
        gte(coluna, valor) { aplicarFiltro(coluna, (r) => pegar(r, coluna) != null && pegar(r, coluna) >= valor); return chain; },
        lt(coluna, valor) { aplicarFiltro(coluna, (r) => pegar(r, coluna) != null && pegar(r, coluna) < valor); return chain; },
        filter(coluna, op, valor) {
          if (op === 'eq') aplicarFiltro(coluna, (r) => pegar(r, coluna) === valor);
          else if (op === 'in') aplicarFiltro(coluna, (r) => valor.includes(pegar(r, coluna)));
          return chain;
        },
        single() { return chain.maybeSingle(); },
        maybeSingle() {
          if (erro) return Promise.resolve({ data: null, error: erro });
          const linha = registros.filter((r) => filtros.every((f) => f(r)))[0] || null;
          return Promise.resolve({ data: linha, error: null });
        },
        insert(linha) {
          if (erro) return Promise.resolve({ data: null, error: erro });
          registros.push(linha);
          return Promise.resolve({ data: [linha], error: null });
        },
        then(resolve) {
          if (erro) return resolve({ data: null, error: erro });
          return resolve({ data: registros.filter((r) => filtros.every((f) => f(r))), error: null });
        },
      };
      return chain;
    },
  };
}

test('buscarParceira: só ativa; não encontrada, inativa ou sem a tabela devolve null', async () => {
  const sb = fakeSb({
    parceiras: [
      { codigo: 'ana', nome: 'Ana', comissao_pct: 30, ativa: true },
      { codigo: 'bia', nome: 'Bia', comissao_pct: 40, ativa: false },
    ],
  });
  assert.deepEqual(await buscarParceira(sb, 'ANA'), { codigo: 'ana', nome: 'Ana', comissaoPct: 30 });
  assert.equal(await buscarParceira(sb, 'bia'), null); // inativa
  assert.equal(await buscarParceira(sb, 'carla'), null); // não existe
  assert.equal(await buscarParceira(sb, 'a'), null); // código inválido, nem consulta
  assert.equal(await buscarParceira(fakeSb({}, { semTabela: ['parceiras'] }), 'ana'), null);
});

test('buscarParceira: sem comissao_pct cai no padrão', async () => {
  const sb = fakeSb({ parceiras: [{ codigo: 'ana', nome: 'Ana', comissao_pct: null, ativa: true }] });
  assert.deepEqual(await buscarParceira(sb, 'ana'), { codigo: 'ana', nome: 'Ana', comissaoPct: COMISSAO_PADRAO_PCT });
});

test('precoManualComParceira: com atribuição de parceira ativa, desconta; sem, preço normal', async () => {
  const analise = { id: 'a1', created_at: '2020-01-01T00:00:00Z' }; // fora da janela de 24h → preço padrão (47)
  const sbComParceira = fakeSb({
    analises: [{ id: 'a1', atribuicao: { utm_source: 'parceira', utm_campaign: 'ana' } }],
    parceiras: [{ codigo: 'ana', nome: 'Ana', comissao_pct: 30, ativa: true }],
  });
  const r1 = await precoManualComParceira(sbComParceira, analise);
  assert.deepEqual(r1, { preco: 39.95, precoBase: 47, parceira: { codigo: 'ana', nome: 'Ana', comissaoPct: 30 } });

  const sbSemAtribuicao = fakeSb({ analises: [{ id: 'a1', atribuicao: null }], parceiras: [] });
  const r2 = await precoManualComParceira(sbSemAtribuicao, analise);
  assert.deepEqual(r2, { preco: 47, precoBase: 47, parceira: null });

  const sbOutraOrigem = fakeSb({
    analises: [{ id: 'a1', atribuicao: { utm_source: 'instagram', utm_campaign: 'ana' } }],
    parceiras: [{ codigo: 'ana', nome: 'Ana', comissao_pct: 30, ativa: true }],
  });
  assert.deepEqual((await precoManualComParceira(sbOutraOrigem, analise)).parceira, null);
});

test('registrarVisitaParceira: grava 1 linha com o dia em Brasília; sem sb/código ou sem a tabela não lança', async () => {
  const db = { parceiras_visitas: [] };
  const sb = fakeSb(db);
  await registrarVisitaParceira(sb, 'ana', Date.parse('2026-12-10T02:00:00Z')); // 09/12 em Brasília
  assert.deepEqual(db.parceiras_visitas, [{ codigo: 'ana', dia: '2026-12-09' }]);
  await assert.doesNotReject(() => registrarVisitaParceira(null, 'ana'));
  await assert.doesNotReject(() => registrarVisitaParceira(sb, null));
  await assert.doesNotReject(() => registrarVisitaParceira(fakeSb({}, { semTabela: ['parceiras_visitas'] }), 'ana'));
});

test('relatorioParceiras: junta visitas, quizzes e vendas do mês por parceira, com a comissão', async () => {
  const antes = process.env.TEST_EMAILS;
  process.env.TEST_EMAILS = 'teste@x.com';
  try {
    const db = {
      parceiras: [
        { codigo: 'ana', nome: 'Ana', pix: 'ana@pix', comissao_pct: 30, ativa: true },
        { codigo: 'bia', nome: 'Bia', pix: 'bia@pix', comissao_pct: 50, ativa: true },
      ],
      parceiras_visitas: [
        { codigo: 'ana', dia: '2026-12-05' },
        { codigo: 'ana', dia: '2026-12-10' },
        { codigo: 'ana', dia: '2026-11-30' }, // fora do mês
        { codigo: 'bia', dia: '2026-12-01' },
      ],
      analises: [
        // quiz da Ana em dezembro (ainda não pagou)
        { email: 'c1@x.com', created_at: '2026-12-05T12:00:00Z', payment_status: 'pending', valor_pago: null, paid_at: null, origem: 'quiz', atribuicao: { utm_source: 'parceira', utm_campaign: 'ana' } },
        // venda da Ana paga em dezembro (quiz pode ter sido antes, não importa pra venda)
        { email: 'c2@x.com', created_at: '2026-11-20T12:00:00Z', payment_status: 'paid', valor_pago: 22.95, paid_at: '2026-12-02T12:00:00Z', origem: 'venda', atribuicao: { utm_source: 'parceira', utm_campaign: 'ana' } },
        // quiz + venda de teste da própria autora (TEST_EMAILS) — fora da conta nos dois
        { email: 'teste@x.com', created_at: '2026-12-03T12:00:00Z', payment_status: 'paid', valor_pago: 22.95, paid_at: '2026-12-03T12:00:00Z', origem: 'teste', atribuicao: { utm_source: 'parceira', utm_campaign: 'ana' } },
        // quiz sem atribuição de parceira — fora
        { email: 'c3@x.com', created_at: '2026-12-05T12:00:00Z', payment_status: 'pending', valor_pago: null, paid_at: null, origem: 'quiz', atribuicao: { utm_source: 'instagram' } },
      ],
    };
    const sb = fakeSb(db);
    const { mes, linhas, avisos } = await relatorioParceiras({ supabase: sb, mes: '2026-12' });
    assert.equal(mes, '2026-12');
    assert.deepEqual(avisos, []);
    const ana = linhas.find((l) => l.codigo === 'ana');
    const bia = linhas.find((l) => l.codigo === 'bia');
    assert.deepEqual(ana, { codigo: 'ana', nome: 'Ana', pix: 'ana@pix', ativa: true, comissaoPct: 30, visitas: 2, quizzes: 1, vendas: 1, valorVendido: 22.95, comissao: 6.89 });
    assert.deepEqual(bia, { codigo: 'bia', nome: 'Bia', pix: 'bia@pix', ativa: true, comissaoPct: 50, visitas: 1, quizzes: 0, vendas: 0, valorVendido: 0, comissao: 0 });
  } finally {
    if (antes === undefined) delete process.env.TEST_EMAILS; else process.env.TEST_EMAILS = antes;
  }
});

test('relatorioParceiras: sem a tabela parceiras, devolve vazio com aviso; sem parceiras cadastradas, vazio sem aviso', async () => {
  const semTabela = await relatorioParceiras({ supabase: fakeSb({}, { semTabela: ['parceiras'] }), mes: '2026-12' });
  assert.deepEqual(semTabela.linhas, []);
  assert.match(semTabela.avisos[0], /0037/);

  const semCadastro = await relatorioParceiras({ supabase: fakeSb({ parceiras: [] }), mes: '2026-12' });
  assert.deepEqual(semCadastro, { mes: '2026-12', linhas: [], avisos: [] });
});
