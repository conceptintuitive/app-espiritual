// Testes de lib/socialAuditoria.js — npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dadosDoDia, reservaDoDia } from '../lib/social.js';
import { ultimosDias, problemasDoPost, relatorioMarkdown } from '../lib/socialAuditoria.js';

test('ultimosDias: os últimos N dias, do mais recente ao mais antigo, incluindo hoje e a virada de mês/ano', () => {
  assert.deepEqual(ultimosDias('2026-12-03', 3), ['2026-12-03', '2026-12-02', '2026-12-01']);
  assert.deepEqual(ultimosDias('2026-12-02', 4), ['2026-12-02', '2026-12-01', '2026-11-30', '2026-11-29']);
  assert.deepEqual(ultimosDias('2027-01-01', 2), ['2027-01-01', '2026-12-31']);
  assert.equal(ultimosDias('2026-12-03').length, 14); // padrão
});

test('problemasDoPost: recalcula os dados exatos (tema + índice) e roda a checagem de hoje', () => {
  const dados = dadosDoDia('2026-12-03', 6, 'numero'); // número 7
  const limpo = { data: '2026-12-03', tema: 'numero', indice: 6, item: '7', conteudo: reservaDoDia(dados) };
  assert.deepEqual(problemasDoPost(limpo), []);

  // Conteúdo com jargão que a reserva não tem.
  const comJargao = {
    ...limpo,
    conteudo: { ...limpo.conteudo, telas: limpo.conteudo.telas.map((t, i) => (i === 1 ? { ...t, texto: 'Isso te tira do eixo quando a modalidade pesa.' } : t)) },
  };
  const problemas = problemasDoPost(comJargao);
  assert.ok(problemas.some((p) => p.includes('jargão (eixo)')), problemas.join('; '));
  assert.ok(problemas.some((p) => p.includes('jargão (modalidade)')), problemas.join('; '));
});

test('problemasDoPost: nota de compatibilidade em formato "X de Y" é pega mesmo em post antigo', () => {
  const dados = dadosDoDia('2026-12-03', 0, 'compat');
  const { signo_a: a, signo_b: b, compatibilidade_pct: pct } = dados.fatos;
  const base = reservaDoDia(dados);
  const comFormatoAntigo = {
    data: '2026-12-03', tema: 'compat', indice: 0, item: `${a} × ${b}`,
    conteudo: { ...base, telas: base.telas.map((t, i) => (i === 0 ? { ...t, titulo: `${a} × ${b}: nota ${pct} de 94` } : t)) },
  };
  const problemas = problemasDoPost(comFormatoAntigo);
  assert.ok(problemas.some((p) => p.includes('"X de Y"')), problemas.join('; '));
});

test('problemasDoPost: linha antiga/quebrada (tema ou índice que não dá pra recalcular) não lança — confere o texto puro', () => {
  const quebrada = { data: '2026-01-01', tema: 'nao-existe', indice: null, item: null, conteudo: { telas: [{ titulo: 'Você atrai isso sempre.', texto: 'x' }], legenda: { gancho: 'g', texto: ['a'] } } };
  assert.doesNotThrow(() => problemasDoPost(quebrada));
  assert.ok(problemasDoPost(quebrada).some((p) => p.includes('mística absoluta')));
});

test('relatorioMarkdown: 1 seção por dia, ordenado do mais recente, com OK/PROBLEMA e a contagem', () => {
  const dadosOk = dadosDoDia('2026-12-01', 0, 'numero');
  const dadosRuim = dadosDoDia('2026-12-02', 6, 'numero');
  const linhas = [
    { data: '2026-12-01', tema: 'numero', indice: 0, item: '1', conteudo: reservaDoDia(dadosOk) },
    {
      data: '2026-12-02', tema: 'numero', indice: 6, item: '7',
      conteudo: { ...reservaDoDia(dadosRuim), telas: reservaDoDia(dadosRuim).telas.map((t, i) => (i === 0 ? { ...t, texto: 'Isso não é coincidência.' } : t)) },
    },
  ];
  const md = relatorioMarkdown(linhas);
  assert.match(md, /^# Auditoria dos posts sociais/);
  assert.match(md, /2 dias revisados, 1 com algum problema/);
  assert.match(md, /## 2026-12-02 — Padrões \(7\)/);
  assert.match(md, /\*\*PROBLEMA/);
  assert.match(md, /## 2026-12-01 — Padrões \(1\)/);
  assert.match(md, /\*\*OK\*\*/);
  // Mais recente primeiro.
  assert.ok(md.indexOf('2026-12-02') < md.indexOf('2026-12-01'));
});
