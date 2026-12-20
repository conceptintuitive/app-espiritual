// Testes de lib/envioCota.js — npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  COTA_RESEND_DIA, FOLGA_DIARIA, limitesDoDia,
  contarSeuDiaHoje, contarPagantesHoje, contarLembretesHoje, contarCampanhasHoje,
  contarMesPessoalENutricaoHoje, contarEnviadosHoje, restanteHoje,
} from '../lib/envioCota.js';

// Supabase falso: cada tabela é uma lista de linhas; eq/gte/lt filtram em
// memória, e uma coluna em `colunasFaltando` simula 42703 (migração não
// rodou) em vez de aplicar o filtro. Mesmo padrão de
// tests/campanhaReveillonEmail.test.js.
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

test('limitesDoDia: início e fim do dia em Brasília (UTC-3), 24h de diferença', () => {
  const { inicio, fim } = limitesDoDia('2026-12-05');
  assert.equal(inicio, '2026-12-05T03:00:00.000Z');
  assert.equal(new Date(fim) - new Date(inicio), 86400000);
});

test('contarSeuDiaHoje: soma o diário de hoje + avisos do teste (d5/d7) de hoje', async () => {
  const hoje = '2026-12-10';
  const sb = fakeSb({
    seu_dia_perfis: [
      { email: 'a@x.com', email_diario_ultimo: hoje },
      { email: 'b@x.com', email_diario_ultimo: hoje },
      { email: 'd@x.com', email_teste_d5_em: '2026-12-10T08:00:00.000Z' },
      { email: 'e@x.com', email_teste_d7_em: '2026-12-10T09:00:00.000Z' },
    ],
  });
  assert.equal(await contarSeuDiaHoje(sb, hoje), 4);
});

test('contarPagantesHoje: soma avaliação + fim da cortesia (d25/d30) de hoje', async () => {
  const hoje = '2026-12-10';
  const sb = fakeSb({
    analises: [
      { id: '1', avaliacao_email_em: '2026-12-10T10:00:00.000Z' },
      { id: '2', cortesia_d25_em: '2026-12-10T11:00:00.000Z' },
      { id: '3', cortesia_d30_em: '2026-12-09T11:00:00.000Z' }, // outro dia, não conta
    ],
  });
  assert.equal(await contarPagantesHoje(sb, hoje), 2);
});

test('contarLembretesHoje: soma só 1h/24h de hoje', async () => {
  const hoje = '2026-12-10';
  const sb = fakeSb({
    analises: [
      { id: '1', reminder_1h_sent_at: '2026-12-10T08:00:00.000Z' },
      { id: '2', reminder_24h_sent_at: '2026-12-10T09:00:00.000Z' },
      { id: '3', reminder_1h_sent_at: '2026-12-09T09:00:00.000Z' }, // outro dia
    ],
  });
  assert.equal(await contarLembretesHoje(sb, hoje), 2);
});

test('contarCampanhasHoje: soma Réveillon (analises + perfis) e Comece2027 de hoje', async () => {
  const hoje = '2026-12-27';
  const sb = fakeSb({
    analises: [
      { id: '1', reveillon2027_email_em: '2026-12-27T08:00:00.000Z' },
      { id: '2', campanha2027_email_em: '2026-12-27T09:00:00.000Z' },
    ],
    seu_dia_perfis: [
      { email: 'a@x.com', reveillon2027_email_em: '2026-12-27T10:00:00.000Z' },
    ],
  });
  assert.equal(await contarCampanhasHoje(sb, hoje), 3);
});

test('contarMesPessoalENutricaoHoje: soma as 2 colunas novas da migração 0045', async () => {
  const hoje = '2026-12-03';
  const sb = fakeSb({
    analises: [
      { id: '1', tier2_mes_pessoal_email_em: '2026-12-03T08:00:00.000Z' },
      { id: '2', lead_nutricao_email_em: '2026-12-03T09:00:00.000Z' },
      { id: '3', lead_nutricao_email_em: '2026-12-02T09:00:00.000Z' }, // outro dia
    ],
  });
  assert.equal(await contarMesPessoalENutricaoHoje(sb, hoje), 2);
});

test('contarMesPessoalENutricaoHoje: sem a migração 0045, conta 0 (nunca derruba)', async () => {
  const sb = fakeSb({ analises: [{ id: '1' }] }, ['tier2_mes_pessoal_email_em', 'lead_nutricao_email_em']);
  assert.equal(await contarMesPessoalENutricaoHoje(sb, '2026-12-03'), 0);
});

test('contarEnviadosHoje: soma tudo (Seu Dia + pagantes + lembretes + campanhas + mês pessoal/nutrição)', async () => {
  const hoje = '2026-12-10';
  const sb = fakeSb({
    seu_dia_perfis: [{ email: 'a@x.com', email_diario_ultimo: hoje }],
    analises: [
      { id: '1', avaliacao_email_em: '2026-12-10T10:00:00.000Z' },
      { id: '2', reminder_1h_sent_at: '2026-12-10T08:00:00.000Z' },
      { id: '3', campanha2027_email_em: '2026-12-10T09:00:00.000Z' },
      { id: '4', tier2_mes_pessoal_email_em: '2026-12-10T09:00:00.000Z' },
    ],
  });
  const r = await contarEnviadosHoje(sb, hoje);
  assert.equal(r.seuDia, 1);
  assert.equal(r.pagantes, 1);
  assert.equal(r.lembretes, 1);
  assert.equal(r.campanhas, 1);
  assert.equal(r.mesNutricao, 1);
  assert.equal(r.total, 5);
});

test('restanteHoje: cota menos a folga menos o que já saiu hoje, nunca negativo', async () => {
  assert.equal(await restanteHoje(fakeSb({}), '2026-12-10'), COTA_RESEND_DIA - FOLGA_DIARIA);

  const sb = fakeSb({
    seu_dia_perfis: Array.from({ length: 95 }, (_, i) => ({ email: `p${i}@x.com`, email_diario_ultimo: '2026-12-10' })),
  });
  assert.equal(await restanteHoje(sb, '2026-12-10'), 0); // 95 já passa da cota com folga (90)
});
