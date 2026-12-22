// Testes de lib/indicacao.js — npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  indicacaoAtiva, JANELA_INDICACAO_DIAS, linkIndicacao, analiseIndicadoraDaAtribuicao,
  aindaNaJanelaIndicacao, precoManualComIndicacao, precoManualComIndicacaoPorId,
  creditarIndicacao, montarEmailIndicacao, processarLoteIndicacaoEmail,
} from '../lib/indicacao.js';
import { PRECO_MANUAL_PADRAO, PRECO_MANUAL_INDICACAO } from '../lib/preco.js';
import { problemasDoTexto } from '../lib/socialEditorial.js';

const DIA = 24 * 60 * 60 * 1000;
const AGORA = Date.parse('2026-12-10T12:00:00Z');
const REF_ID = '11111111-2222-3333-4444-555555555555';
const NOVA_ID = '99999999-8888-7777-6666-555555555555';

function comFlag(fn) {
  const anterior = process.env.INDICACAO;
  process.env.INDICACAO = 'on';
  try { return fn(); } finally {
    if (anterior === undefined) delete process.env.INDICACAO;
    else process.env.INDICACAO = anterior;
  }
}

async function comFlagAsync(fn) {
  const anterior = process.env.INDICACAO;
  process.env.INDICACAO = 'on';
  try { return await fn(); } finally {
    if (anterior === undefined) delete process.env.INDICACAO;
    else process.env.INDICACAO = anterior;
  }
}

test('indicacaoAtiva: só "on" liga', () => {
  const anterior = process.env.INDICACAO;
  delete process.env.INDICACAO;
  assert.equal(indicacaoAtiva(), false);
  process.env.INDICACAO = 'on';
  assert.equal(indicacaoAtiva(), true);
  process.env.INDICACAO = 'qualquercoisa';
  assert.equal(indicacaoAtiva(), false);
  if (anterior === undefined) delete process.env.INDICACAO;
  else process.env.INDICACAO = anterior;
});

test('linkIndicacao: ?ref=<id da análise>', () => {
  assert.equal(linkIndicacao('https://x.com', REF_ID), `https://x.com/?ref=${REF_ID}`);
});

test('analiseIndicadoraDaAtribuicao: só com utm_source=indicacao e id UUID', () => {
  assert.equal(analiseIndicadoraDaAtribuicao({ utm_source: 'indicacao', utm_campaign: REF_ID }), REF_ID);
  assert.equal(analiseIndicadoraDaAtribuicao({ utm_source: 'parceira', utm_campaign: REF_ID }), null);
  assert.equal(analiseIndicadoraDaAtribuicao({ utm_source: 'indicacao', utm_campaign: 'não-é-uuid' }), null);
  assert.equal(analiseIndicadoraDaAtribuicao(null), null);
  assert.equal(analiseIndicadoraDaAtribuicao({}), null);
});

test('aindaNaJanelaIndicacao: 7 dias a partir de indicacao_recompensa_em', () => {
  assert.equal(JANELA_INDICACAO_DIAS, 7);
  assert.equal(aindaNaJanelaIndicacao(null, AGORA), false);
  assert.equal(aindaNaJanelaIndicacao(new Date(AGORA - 6 * DIA).toISOString(), AGORA), true);
  assert.equal(aindaNaJanelaIndicacao(new Date(AGORA - 7 * DIA - 1000).toISOString(), AGORA), false);
});

test('precoManualComIndicacao: R$17 dentro da janela (com a flag ligada), preço normal fora dela ou com a flag desligada', () => {
  const analiseDentro = { created_at: new Date(AGORA - 2 * DIA).toISOString(), indicacao_recompensa_em: new Date(AGORA - 1 * DIA).toISOString() };
  comFlag(() => {
    const r = precoManualComIndicacao(analiseDentro, AGORA);
    assert.equal(r.preco, PRECO_MANUAL_INDICACAO);
    assert.equal(r.ativa, true);
    assert.ok(r.expiraEm);
  });
  // Flag desligada: mesmo com a janela de indicação aberta, cai no preço normal
  // de lib/preco.js (2 dias desde created_at, já fora das 24h de lançamento).
  const r2 = precoManualComIndicacao(analiseDentro, AGORA);
  assert.equal(r2.ativa, false);
  assert.equal(r2.preco, PRECO_MANUAL_PADRAO);

  // Sem indicacao_recompensa_em: preço normal (24h/47 conforme created_at).
  comFlag(() => {
    const r3 = precoManualComIndicacao({ created_at: new Date(AGORA - 2 * DIA).toISOString() }, AGORA);
    assert.equal(r3.ativa, false);
    assert.equal(r3.preco, PRECO_MANUAL_PADRAO);
  });
});

// ── Supabase falso (select/eq/is/not/order/limit/maybeSingle/update) ───────

function fakeSupabase(linhas) {
  return {
    from() {
      const q = { filtros: [], modo: 'select', valores: null, single: false };
      const api = {
        select() { return api; },
        update(v) { q.modo = 'update'; q.valores = v; return api; },
        eq(c, v) { q.filtros.push((r) => r[c] === v); return api; },
        is(c, v) { q.filtros.push((r) => (r[c] ?? null) === v); return api; },
        not(c, _op, v) { q.filtros.push((r) => (r[c] ?? null) !== v); return api; },
        order() { return api; },
        limit() { return api; },
        maybeSingle() { q.single = true; return api; },
        then(res) {
          const alvo = linhas.filter((r) => q.filtros.every((f) => f(r)));
          if (q.modo === 'update') {
            alvo.forEach((r) => Object.assign(r, q.valores));
            return Promise.resolve({ data: alvo.map((r) => ({ id: r.id })), error: null }).then(res);
          }
          if (q.single) return Promise.resolve({ data: alvo[0] ? { ...alvo[0] } : null, error: null }).then(res);
          return Promise.resolve({ data: alvo.map((r) => ({ ...r })), error: null }).then(res);
        },
      };
      return api;
    },
  };
}

test('buscarIndicacaoRecompensaEm/precoManualComIndicacaoPorId: lê do banco', async () => {
  // Sem `agora` pra passar, a função usa Date.now() por dentro — por isso aqui
  // (diferente dos outros testes, que fixam AGORA) o recompensa_em precisa ser
  // de verdade recente, não uma data fixa no passado.
  const linhas = [{ id: REF_ID, created_at: new Date(AGORA - 2 * DIA).toISOString(), indicacao_recompensa_em: new Date().toISOString() }];
  const sb = fakeSupabase(linhas);
  await comFlagAsync(async () => {
    const r = await precoManualComIndicacaoPorId(sb, { id: REF_ID, created_at: linhas[0].created_at });
    assert.equal(r.ativa, true);
    assert.equal(r.preco, PRECO_MANUAL_INDICACAO);
  });
  // Flag desligada: nem consulta o banco, preço normal direto.
  const r2 = await precoManualComIndicacaoPorId(sb, { id: REF_ID, created_at: linhas[0].created_at });
  assert.equal(r2.ativa, false);
});

test('creditarIndicacao: grava indicado_por na nova e estende indicacao_recompensa_em em quem indicou', async () => {
  const linhas = [
    { id: REF_ID, email: 'ana@x.com', indicado_por: null, indicacao_recompensa_em: null },
    { id: NOVA_ID, email: 'bia@x.com', indicado_por: null, indicacao_recompensa_em: null },
  ];
  const sb = fakeSupabase(linhas);
  await comFlagAsync(async () => {
    const r = await creditarIndicacao(sb, {
      novaAnaliseId: NOVA_ID, novoEmail: 'bia@x.com',
      atribuicao: { utm_source: 'indicacao', utm_campaign: REF_ID },
      agora: new Date(AGORA),
    });
    assert.equal(r.ok, true);
    assert.equal(r.referrerId, REF_ID);
  });
  assert.equal(linhas.find((l) => l.id === NOVA_ID).indicado_por, REF_ID);
  assert.equal(linhas.find((l) => l.id === REF_ID).indicacao_recompensa_em, new Date(AGORA).toISOString());
});

test('creditarIndicacao: nunca credita auto-indicação (mesmo e-mail)', async () => {
  const linhas = [
    { id: REF_ID, email: 'ana@x.com', indicado_por: null, indicacao_recompensa_em: null },
    { id: NOVA_ID, email: 'ANA@x.com', indicado_por: null, indicacao_recompensa_em: null }, // mesmo e-mail, caixa diferente
  ];
  const sb = fakeSupabase(linhas);
  await comFlagAsync(async () => {
    const r = await creditarIndicacao(sb, {
      novaAnaliseId: NOVA_ID, novoEmail: 'ANA@x.com',
      atribuicao: { utm_source: 'indicacao', utm_campaign: REF_ID },
    });
    assert.equal(r.ok, false);
  });
  assert.equal(linhas.find((l) => l.id === NOVA_ID).indicado_por, null);
});

test('creditarIndicacao: sem atribuição de indicação, ou referrer inexistente, ou flag desligada — não credita, nunca lança', async () => {
  const linhas = [{ id: NOVA_ID, email: 'bia@x.com', indicado_por: null }];
  const sb = fakeSupabase(linhas);
  await comFlagAsync(async () => {
    assert.equal((await creditarIndicacao(sb, { novaAnaliseId: NOVA_ID, novoEmail: 'bia@x.com', atribuicao: null })).ok, false);
    assert.equal((await creditarIndicacao(sb, { novaAnaliseId: NOVA_ID, novoEmail: 'bia@x.com', atribuicao: { utm_source: 'google' } })).ok, false);
    assert.equal((await creditarIndicacao(sb, { novaAnaliseId: NOVA_ID, novoEmail: 'bia@x.com', atribuicao: { utm_source: 'indicacao', utm_campaign: '00000000-0000-0000-0000-000000000000' } })).ok, false); // UUID válido, mas sem análise com esse id
  });
  // Flag desligada: nem tenta.
  assert.equal((await creditarIndicacao(sb, { novaAnaliseId: NOVA_ID, novoEmail: 'bia@x.com', atribuicao: { utm_source: 'indicacao', utm_campaign: REF_ID } })).ok, false);
});

// ── E-mail de aviso ──────────────────────────────────────────────────────

test('montarEmailIndicacao: assunto com e sem nome, preço e link, passa nas regras da marca', () => {
  const comNome = montarEmailIndicacao({ nome: 'Ana Paula', link: 'https://x.com/resultado/abc#comprar', preco: 17, expiraEm: new Date(AGORA).toISOString(), descadastro: 'https://x.com/d' });
  assert.equal(comNome.subject, 'Ana, alguém fez o mapa pelo seu link');
  assert.ok(comNome.html.includes('R$17'));
  assert.ok(comNome.html.includes('https://x.com/resultado/abc#comprar'));
  assert.ok(comNome.html.includes('https://x.com/d'));
  assert.ok(comNome.text.includes('R$17'));

  const semNome = montarEmailIndicacao({ nome: '', link: 'https://x.com', preco: 17, expiraEm: new Date(AGORA).toISOString(), descadastro: 'https://x.com/d' });
  assert.equal(semNome.subject, 'Alguém fez o mapa pelo seu link');

  for (const texto of [comNome.subject, comNome.html, comNome.text]) {
    assert.deepEqual(problemasDoTexto(texto), [], texto);
  }
});

// ── Lote do cron de lembretes ────────────────────────────────────────────

test('processarLoteIndicacaoEmail: avisa quem indicou, 1x por evento, só quando a janela está ativa', async () => {
  const linhas = [
    { id: REF_ID, nome: 'Ana', email: 'ana@x.com', created_at: new Date(AGORA - 2 * DIA).toISOString(), indicacao_recompensa_em: new Date(AGORA - 1 * DIA).toISOString() },
    { id: NOVA_ID, nome: 'Bia', email: 'bia@x.com', created_at: new Date(AGORA - 1 * DIA).toISOString(), indicado_por: REF_ID, indicacao_email_em: null },
  ];
  const sb = fakeSupabase(linhas);
  const enviados = [];
  const resend = { emails: { send: async (m) => { enviados.push(m); return { error: null }; } } };
  await comFlagAsync(async () => {
    const r = await processarLoteIndicacaoEmail({ supabase: sb, resend, baseUrl: 'https://x.com', agora: AGORA });
    assert.equal(r.enviados, 1);
    assert.deepEqual(enviados.map((m) => m.to), ['ana@x.com']);
    assert.ok(enviados[0].html.includes('https://x.com/resultado/11111111-2222-3333-4444-555555555555#comprar'));
  });
  assert.ok(linhas.find((l) => l.id === NOVA_ID).indicacao_email_em);
});

test('processarLoteIndicacaoEmail: trava evita reenvio pro mesmo evento', async () => {
  const linhas = [
    { id: REF_ID, nome: 'Ana', email: 'ana@x.com', created_at: new Date(AGORA - 2 * DIA).toISOString(), indicacao_recompensa_em: new Date(AGORA - 1 * DIA).toISOString() },
    { id: NOVA_ID, nome: 'Bia', email: 'bia@x.com', created_at: new Date(AGORA - 1 * DIA).toISOString(), indicado_por: REF_ID, indicacao_email_em: null },
  ];
  const sb = fakeSupabase(linhas);
  const enviados = [];
  const resend = { emails: { send: async (m) => { enviados.push(m); return { error: null }; } } };
  await comFlagAsync(async () => {
    await processarLoteIndicacaoEmail({ supabase: sb, resend, baseUrl: 'https://x.com', agora: AGORA });
    await processarLoteIndicacaoEmail({ supabase: sb, resend, baseUrl: 'https://x.com', agora: AGORA });
  });
  assert.equal(enviados.length, 1);
});

test('processarLoteIndicacaoEmail: desligada ou sem orçamento não manda nada', async () => {
  const linhas = [{ id: NOVA_ID, indicado_por: REF_ID, indicacao_email_em: null }];
  const sb = fakeSupabase(linhas);
  const resend = { emails: { send: async () => ({ error: null }) } };
  const r1 = await processarLoteIndicacaoEmail({ supabase: sb, resend, baseUrl: 'https://x.com' });
  assert.equal(r1.motivo, 'desligada');
  await comFlagAsync(async () => {
    const r2 = await processarLoteIndicacaoEmail({ supabase: sb, resend, baseUrl: 'https://x.com', limite: 0 });
    assert.equal(r2.motivo, 'sem orçamento hoje');
  });
});

test('processarLoteIndicacaoEmail: coluna faltando (sem migração 0051) pula sem derrubar', async () => {
  const encadeia = () => api;
  const api = { select: encadeia, is: encadeia, not: encadeia, order: encadeia, limit: () => Promise.resolve({ data: null, error: { code: '42703' } }) };
  const sb = { from: () => api };
  await comFlagAsync(async () => {
    const r = await processarLoteIndicacaoEmail({ supabase: sb, resend: {}, baseUrl: 'https://x.com' });
    assert.equal(r.pulado, true);
  });
});
