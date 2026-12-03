// Testes de lib/parceiras.js — npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  JANELA_PARCEIRA_DIAS, COMISSAO_PADRAO_PCT, STATUS_PARCEIRA,
  codigoValido, normalizarCodigo, normalizarInstagram, linkQuiz, codigoDaAtribuicao,
  aindaNaJanelaParceira, avisoPrecoEspecial, comissaoDaVenda, dadosInscricaoValidos,
  limitesDoMes, mesesHistorico, buscarParceira, buscarParceiraAdmin, buscarParceiraPorEmail,
  inscreverParceira, aprovarParceira, recusarParceira, concederManualCortesiaParceira, concederManualCortesiaRetroativa,
  precoManualComParceira, registrarVisitaParceira, relatorioParceiras,
  tokenPainelParceira, codigoDoTokenPainel, tokenAprovacaoParceira, dadosDoTokenAprovacao,
} from '../lib/parceiras.js';
import { PRECO_MANUAL_JANELA, PRECO_MANUAL_PADRAO } from '../lib/preco.js';

/** lib/seuDiaServidor.js exige um segredo pra assinar/verificar — nenhum env de teste tem. */
function comSegredoDeTeste(fn) {
  return async (...args) => {
    const antes = process.env.SEU_DIA_SECRET;
    process.env.SEU_DIA_SECRET = 'segredo-de-teste';
    try {
      return await fn(...args);
    } finally {
      if (antes === undefined) delete process.env.SEU_DIA_SECRET; else process.env.SEU_DIA_SECRET = antes;
    }
  };
}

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

test('aindaNaJanelaParceira: dentro dos 7 dias, true; depois, false; sem data, false', () => {
  assert.equal(JANELA_PARCEIRA_DIAS, 7);
  const criado = Date.parse('2026-12-01T12:00:00Z');
  assert.equal(aindaNaJanelaParceira(criado, criado), true); // no instante
  assert.equal(aindaNaJanelaParceira(criado, criado + 6 * 86400000), true); // 6 dias depois
  assert.equal(aindaNaJanelaParceira(criado, criado + 7 * 86400000), true); // exatamente 7 dias, inclusive
  assert.equal(aindaNaJanelaParceira(criado, criado + 7 * 86400000 + 1000), false); // passou
  assert.equal(aindaNaJanelaParceira(criado, criado + 30 * 86400000), false);
  assert.equal(aindaNaJanelaParceira(null, criado), false);
  assert.equal(aindaNaJanelaParceira(undefined, criado), false);
});

test('avisoPrecoEspecial: "preço especial da <nome>"', () => {
  assert.equal(avisoPrecoEspecial('Ana'), 'preço especial da Ana');
});

test('comissaoDaVenda: % sobre o valor pago de verdade (não o de tabela), padrão 40%', () => {
  assert.equal(COMISSAO_PADRAO_PCT, 40);
  assert.equal(comissaoDaVenda(22.95), 9.18); // 40% padrão, arredondado ao centavo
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

test('mesesHistorico: os últimos N meses, do atual pro mais antigo, com a virada de ano', () => {
  assert.deepEqual(mesesHistorico('2026-12', 3), ['2026-12', '2026-11', '2026-10']);
  assert.deepEqual(mesesHistorico('2027-02', 4), ['2027-02', '2027-01', '2026-12', '2026-11']);
  assert.equal(mesesHistorico('2026-12').length, 12); // padrão
});

test('normalizarInstagram: tira @ e URL, valida o formato; null se não der', () => {
  assert.equal(normalizarInstagram('@Ana.Silva'), 'ana.silva');
  assert.equal(normalizarInstagram('ana_10'), 'ana_10');
  assert.equal(normalizarInstagram('https://instagram.com/ana.silva/'), 'ana.silva');
  assert.equal(normalizarInstagram('ana silva'), null); // espaço
  assert.equal(normalizarInstagram(''), null);
  assert.equal(normalizarInstagram(null), null);
});

test('STATUS_PARCEIRA: pendente, ativa, recusada', () => {
  assert.deepEqual(STATUS_PARCEIRA, ['pendente', 'ativa', 'recusada']);
});

test('dadosInscricaoValidos: devolve os dados limpos, ou { erro } campo por campo', () => {
  const base = { nome: 'Ana Silva', instagram: '@ana.silva', seguidores: '12000', email: 'ana@x.com', pix: 'ana@pix.com', codigo: 'Ana-10', aceite: true };
  assert.deepEqual(dadosInscricaoValidos(base), {
    nome: 'Ana Silva', instagram: 'ana.silva', seguidores: 12000, email: 'ana@x.com', pix: 'ana@pix.com', codigo: 'ana-10',
  });
  assert.match(dadosInscricaoValidos({ ...base, nome: 'A' }).erro, /nome/);
  assert.match(dadosInscricaoValidos({ ...base, instagram: 'a b' }).erro, /Instagram/);
  assert.match(dadosInscricaoValidos({ ...base, seguidores: 'muitos' }).erro, /seguidores/);
  assert.match(dadosInscricaoValidos({ ...base, email: 'não é email' }).erro, /e-mail/);
  assert.match(dadosInscricaoValidos({ ...base, pix: 'ab' }).erro, /Pix/);
  assert.match(dadosInscricaoValidos({ ...base, codigo: 'a' }).erro, /código/);
  assert.match(dadosInscricaoValidos({ ...base, aceite: false }).erro, /regras/);
  assert.match(dadosInscricaoValidos({ ...base, aceite: undefined }).erro, /regras/);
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
      let camposUpdate = null;
      let ordemColuna = null;
      let ordemAsc = true;
      let limiteN = null;
      const aplicarFiltro = (coluna, fn) => {
        if (colunasFaltando.includes(coluna)) { erro = { code: '42703', message: `column "${coluna}" does not exist` }; return; }
        filtros.push(fn);
      };
      const chain = {
        select() { return chain; },
        order(coluna, opts) { ordemColuna = coluna; ordemAsc = !(opts && opts.ascending === false); return chain; },
        limit(n) { limiteN = n; return chain; },
        eq(coluna, valor) { aplicarFiltro(coluna, (r) => pegar(r, coluna) === valor); return chain; },
        neq(coluna, valor) { aplicarFiltro(coluna, (r) => pegar(r, coluna) !== valor); return chain; },
        is(coluna, valor) { aplicarFiltro(coluna, (r) => pegar(r, coluna) === valor); return chain; },
        gte(coluna, valor) { aplicarFiltro(coluna, (r) => pegar(r, coluna) != null && pegar(r, coluna) >= valor); return chain; },
        lt(coluna, valor) { aplicarFiltro(coluna, (r) => pegar(r, coluna) != null && pegar(r, coluna) < valor); return chain; },
        filter(coluna, op, valor) {
          if (op === 'eq') aplicarFiltro(coluna, (r) => pegar(r, coluna) === valor);
          else if (op === 'in') aplicarFiltro(coluna, (r) => valor.includes(pegar(r, coluna)));
          return chain;
        },
        update(campos) { camposUpdate = campos; return chain; },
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
          let linhas = registros.filter((r) => filtros.every((f) => f(r)));
          if (camposUpdate) for (const r of linhas) Object.assign(r, camposUpdate);
          if (ordemColuna) {
            linhas = [...linhas].sort((a, b) => {
              const av = pegar(a, ordemColuna);
              const bv = pegar(b, ordemColuna);
              if (av < bv) return ordemAsc ? -1 : 1;
              if (av > bv) return ordemAsc ? 1 : -1;
              return 0;
            });
          }
          if (limiteN != null) linhas = linhas.slice(0, limiteN);
          return resolve({ data: linhas, error: null });
        },
      };
      return chain;
    },
  };
}

test('buscarParceira: só status=ativa; não encontrada, pendente, recusada ou sem a tabela devolve null', async () => {
  const sb = fakeSb({
    parceiras: [
      { codigo: 'ana', nome: 'Ana', comissao_pct: 30, status: 'ativa' },
      { codigo: 'bia', nome: 'Bia', comissao_pct: 40, status: 'pendente' },
      { codigo: 'cia', nome: 'Cia', comissao_pct: 40, status: 'recusada' },
    ],
  });
  assert.deepEqual(await buscarParceira(sb, 'ANA'), { codigo: 'ana', nome: 'Ana', comissaoPct: 30 });
  assert.equal(await buscarParceira(sb, 'bia'), null); // pendente
  assert.equal(await buscarParceira(sb, 'cia'), null); // recusada
  assert.equal(await buscarParceira(sb, 'carla'), null); // não existe
  assert.equal(await buscarParceira(sb, 'a'), null); // código inválido, nem consulta
  assert.equal(await buscarParceira(fakeSb({}, { semTabela: ['parceiras'] }), 'ana'), null);
});

test('buscarParceira: sem comissao_pct cai no padrão', async () => {
  const sb = fakeSb({ parceiras: [{ codigo: 'ana', nome: 'Ana', comissao_pct: null, status: 'ativa' }] });
  assert.deepEqual(await buscarParceira(sb, 'ana'), { codigo: 'ana', nome: 'Ana', comissaoPct: COMISSAO_PADRAO_PCT });
});

test('buscarParceiraAdmin: a linha inteira, qualquer status; null se não existir', async () => {
  const sb = fakeSb({ parceiras: [{ codigo: 'ana', nome: 'Ana', instagram: 'ana.silva', seguidores: 100, email: 'ana@x.com', pix: 'ana@pix', comissao_pct: 30, status: 'pendente', criado_em: '2026-12-01' }] });
  assert.deepEqual(await buscarParceiraAdmin(sb, 'ana'), { codigo: 'ana', nome: 'Ana', instagram: 'ana.silva', seguidores: 100, email: 'ana@x.com', pix: 'ana@pix', comissao_pct: 30, status: 'pendente', criado_em: '2026-12-01', comissaoPct: 30 });
  assert.equal(await buscarParceiraAdmin(sb, 'carla'), null);
});

test('buscarParceiraPorEmail: pelo e-mail, qualquer status; null se não existir', async () => {
  const sb = fakeSb({ parceiras: [{ codigo: 'ana', email: 'ana@x.com', status: 'ativa', manual_cortesia_em: null }] });
  assert.deepEqual(await buscarParceiraPorEmail(sb, 'ANA@X.com'), { codigo: 'ana', email: 'ana@x.com', status: 'ativa', manual_cortesia_em: null });
  assert.equal(await buscarParceiraPorEmail(sb, 'carla@x.com'), null);
  assert.equal(await buscarParceiraPorEmail(sb, ''), null);
});

test('inscreverParceira: grava pendente; código ou e-mail repetido devolve erro claro', async () => {
  const dados = { codigo: 'ana', nome: 'Ana', instagram: 'ana.silva', seguidores: 100, email: 'ana@x.com', pix: 'ana@pix' };
  const dbOk = { parceiras: [] };
  const r1 = await inscreverParceira(fakeSb(dbOk), dados);
  assert.deepEqual(r1, { ok: true });
  assert.equal(dbOk.parceiras[0].status, 'pendente');

  const sbCodigoRepetido = { from: () => ({ insert: () => Promise.resolve({ data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint "parceiras_pkey" (codigo)' } }) }) };
  assert.match((await inscreverParceira(sbCodigoRepetido, dados)).erro, /código/);

  const sbEmailRepetido = { from: () => ({ insert: () => Promise.resolve({ data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint "parceiras_email_idx"' } }) }) };
  assert.match((await inscreverParceira(sbEmailRepetido, dados)).erro, /e-mail/);
});

test('aprovarParceira / recusarParceira: só a partir de "pendente"; 2º clique não faz nada (idempotente)', async () => {
  const db = { parceiras: [{ codigo: 'ana', nome: 'Ana', email: 'ana@x.com', status: 'pendente' }] };
  const sb = fakeSb(db);
  const aprovado = await aprovarParceira(sb, 'ana');
  assert.equal(aprovado?.codigo, 'ana');
  assert.equal(aprovado?.nome, 'Ana');
  assert.equal(aprovado?.email, 'ana@x.com');
  assert.equal(db.parceiras[0].status, 'ativa');
  assert.equal(await aprovarParceira(sb, 'ana'), null); // já não está mais pendente

  const db2 = { parceiras: [{ codigo: 'bia', nome: 'Bia', status: 'pendente' }] };
  const sb2 = fakeSb(db2);
  const recusado = await recusarParceira(sb2, 'bia');
  assert.equal(recusado?.codigo, 'bia');
  assert.equal(recusado?.nome, 'Bia');
  assert.equal(db2.parceiras[0].status, 'recusada');
  assert.equal(await recusarParceira(sb2, 'bia'), null);
});

test('concederManualCortesiaParceira: libera 1x; não libera de novo, se não for ativa, ou se a análise não gravar', async () => {
  const db = { parceiras: [{ codigo: 'ana', email: 'ana@x.com', status: 'ativa', manual_cortesia_em: null }], analises: [{ id: 'a1' }] };
  const sb = fakeSb(db);
  const r1 = await concederManualCortesiaParceira(sb, 'ANA@X.com', 'a1');
  assert.deepEqual(r1, { ok: true, codigo: 'ana' });
  assert.equal(db.analises[0].payment_status, 'paid');
  assert.equal(db.analises[0].origem, 'cortesia');
  assert.equal(db.analises[0].valor_pago, 0);
  assert.ok(db.parceiras[0].manual_cortesia_em);

  // 2ª vez: já usou a cortesia.
  assert.deepEqual(await concederManualCortesiaParceira(sb, 'ana@x.com', 'a2'), { ok: false });

  // Parceira pendente: nunca libera.
  const dbPendente = { parceiras: [{ codigo: 'bia', email: 'bia@x.com', status: 'pendente', manual_cortesia_em: null }], analises: [{ id: 'b1' }] };
  assert.deepEqual(await concederManualCortesiaParceira(fakeSb(dbPendente), 'bia@x.com', 'b1'), { ok: false });

  // E-mail sem parceira nenhuma.
  assert.deepEqual(await concederManualCortesiaParceira(fakeSb({ parceiras: [] }), 'ninguem@x.com', 'c1'), { ok: false });
});

test('concederManualCortesiaRetroativa: libera a análise mais recente não paga com o e-mail dela, no momento da aprovação', async () => {
  const db = {
    parceiras: [{ codigo: 'ana', email: 'ana@x.com', status: 'ativa', manual_cortesia_em: null }],
    analises: [
      { id: 'velha', email: 'ana@x.com', payment_status: 'pending', created_at: '2026-11-01T00:00:00Z' },
      { id: 'recente', email: 'ana@x.com', payment_status: 'pending', created_at: '2026-12-01T00:00:00Z' },
      { id: 'ja-paga', email: 'ana@x.com', payment_status: 'paid', created_at: '2026-12-02T00:00:00Z' },
    ],
  };
  const r = await concederManualCortesiaRetroativa(fakeSb(db), 'ANA@X.com');
  assert.deepEqual(r, { ok: true, codigo: 'ana' });
  const recente = db.analises.find((a) => a.id === 'recente');
  assert.equal(recente.payment_status, 'paid');
  assert.equal(recente.origem, 'cortesia');
  const velha = db.analises.find((a) => a.id === 'velha');
  assert.equal(velha.payment_status, 'pending'); // não mexeu na mais antiga

  // Sem nenhuma análise com esse e-mail: não libera.
  const dbSemQuiz = { parceiras: [{ codigo: 'bia', email: 'bia@x.com', status: 'ativa', manual_cortesia_em: null }], analises: [] };
  assert.deepEqual(await concederManualCortesiaRetroativa(fakeSb(dbSemQuiz), 'bia@x.com'), { ok: false });

  // Só análise já paga: não libera de novo.
  const dbSoPaga = { parceiras: [{ codigo: 'cia', email: 'cia@x.com', status: 'ativa', manual_cortesia_em: null }], analises: [{ id: 'x1', email: 'cia@x.com', payment_status: 'paid' }] };
  assert.deepEqual(await concederManualCortesiaRetroativa(fakeSb(dbSoPaga), 'cia@x.com'), { ok: false });
});

test('precoManualComParceira: dentro dos 7 dias garante R$27 (mesmo passadas as 24h normais); depois, preço normal sem aviso', async () => {
  const criado = Date.parse('2026-12-01T00:00:00Z');
  const analise = { id: 'a1', created_at: new Date(criado).toISOString() };
  const sbComParceira = fakeSb({
    analises: [{ id: 'a1', atribuicao: { utm_source: 'parceira', utm_campaign: 'ana' } }],
    parceiras: [{ codigo: 'ana', nome: 'Ana', comissao_pct: 30, status: 'ativa' }],
  });

  // 3 dias depois: já passou das 24h normais (preço normal seria 47), mas
  // ainda dentro dos 7 dias de parceira → continua R$27.
  const r1 = await precoManualComParceira(sbComParceira, analise, criado + 3 * 86400000);
  assert.deepEqual(r1, { preco: PRECO_MANUAL_JANELA, parceira: { codigo: 'ana', nome: 'Ana', comissaoPct: 30 } });

  // 10 dias depois: passou dos 7 dias de parceira → preço normal (47), sem aviso.
  const r2 = await precoManualComParceira(sbComParceira, analise, criado + 10 * 86400000);
  assert.deepEqual(r2, { preco: PRECO_MANUAL_PADRAO, parceira: null });

  // Sem atribuição nenhuma: preço normal de sempre (lib/preco.js), nunca mais caro que o normal.
  const sbSemAtribuicao = fakeSb({ analises: [{ id: 'a1', atribuicao: null }], parceiras: [] });
  const r3 = await precoManualComParceira(sbSemAtribuicao, analise, criado + 3 * 86400000);
  assert.deepEqual(r3, { preco: PRECO_MANUAL_PADRAO, parceira: null });

  // Atribuição de outra origem (não "parceira") — fora, preço normal.
  const sbOutraOrigem = fakeSb({
    analises: [{ id: 'a1', atribuicao: { utm_source: 'instagram', utm_campaign: 'ana' } }],
    parceiras: [{ codigo: 'ana', nome: 'Ana', comissao_pct: 30, status: 'ativa' }],
  });
  assert.deepEqual((await precoManualComParceira(sbOutraOrigem, analise, criado + 3 * 86400000)).parceira, null);

  // Parceira pendente/recusada: mesmo dentro da janela, sem preço especial.
  const sbInativa = fakeSb({
    analises: [{ id: 'a1', atribuicao: { utm_source: 'parceira', utm_campaign: 'ana' } }],
    parceiras: [{ codigo: 'ana', nome: 'Ana', comissao_pct: 30, status: 'pendente' }],
  });
  const r4 = await precoManualComParceira(sbInativa, analise, criado + 3 * 86400000);
  assert.deepEqual(r4, { preco: PRECO_MANUAL_PADRAO, parceira: null });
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

test('relatorioParceiras: junta visitas, quizzes e vendas do mês por parceira, com a comissão; a própria parceira não conta', async () => {
  const antes = process.env.TEST_EMAILS;
  process.env.TEST_EMAILS = 'teste@x.com';
  try {
    const db = {
      parceiras: [
        { codigo: 'ana', nome: 'Ana', pix: 'ana@pix', comissao_pct: 30, status: 'ativa', email: 'ana@x.com' },
        { codigo: 'bia', nome: 'Bia', pix: 'bia@pix', comissao_pct: 50, status: 'ativa', email: null },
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
        // a própria Ana fazendo o quiz e "comprando" pelo próprio link — não conta nem como quiz nem como venda
        { email: 'ANA@X.com', created_at: '2026-12-06T12:00:00Z', payment_status: 'paid', valor_pago: 27, paid_at: '2026-12-06T12:00:00Z', origem: 'cortesia', atribuicao: { utm_source: 'parceira', utm_campaign: 'ana' } },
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
    assert.deepEqual(ana, { codigo: 'ana', nome: 'Ana', pix: 'ana@pix', status: 'ativa', comissaoPct: 30, visitas: 2, quizzes: 1, vendas: 1, valorVendido: 22.95, comissao: 6.89 });
    assert.deepEqual(bia, { codigo: 'bia', nome: 'Bia', pix: 'bia@pix', status: 'ativa', comissaoPct: 50, visitas: 1, quizzes: 0, vendas: 0, valorVendido: 0, comissao: 0 });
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

test('relatorioParceiras: com `codigo`, filtra pra 1 parceira só (painel dela)', async () => {
  const db = {
    parceiras: [
      { codigo: 'ana', nome: 'Ana', pix: 'ana@pix', comissao_pct: 30, status: 'ativa', email: null },
      { codigo: 'bia', nome: 'Bia', pix: 'bia@pix', comissao_pct: 50, status: 'ativa', email: null },
    ],
    parceiras_visitas: [{ codigo: 'ana', dia: '2026-12-05' }, { codigo: 'bia', dia: '2026-12-05' }],
    analises: [],
  };
  const { linhas } = await relatorioParceiras({ supabase: fakeSb(db), mes: '2026-12', codigo: 'ana' });
  assert.equal(linhas.length, 1);
  assert.equal(linhas[0].codigo, 'ana');
  assert.equal(linhas[0].visitas, 1);
});

test('tokens: painel (codigo) e aprovação (codigo+ação) assinam e verificam; token errado ou de outro tipo falha', comSegredoDeTeste(async () => {
  const tPainel = tokenPainelParceira('ana');
  assert.equal(codigoDoTokenPainel(tPainel), 'ana');
  assert.equal(codigoDoTokenPainel('token-invalido'), null);
  assert.equal(codigoDoTokenPainel(tokenAprovacaoParceira('ana', 'aprovar')), null); // tipo errado

  const tAprovar = tokenAprovacaoParceira('ana', 'aprovar');
  assert.deepEqual(dadosDoTokenAprovacao(tAprovar), { codigo: 'ana', acao: 'aprovar' });
  const tRecusar = tokenAprovacaoParceira('ana', 'recusar');
  assert.deepEqual(dadosDoTokenAprovacao(tRecusar), { codigo: 'ana', acao: 'recusar' });
  assert.equal(dadosDoTokenAprovacao('token-invalido'), null);
  assert.equal(dadosDoTokenAprovacao(tPainel), null); // tipo errado
}));
