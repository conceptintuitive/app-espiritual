// Testes de lib/pixAbandonado.js (e-mail de Pix abandonado) — npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { montarEmailPixAbandonado, processarLotePixAbandonado, JANELA_DESDE_MIN, JANELA_ATE_MIN } from '../lib/pixAbandonado.js';
import { problemasDoTexto } from '../lib/socialEditorial.js';
import { problemasDeEstiloManual } from '../lib/manualEstilo.js';

const MIN = 60_000;
const AGORA = Date.parse('2026-12-10T12:00:00Z');
const minutosAtras = (min) => new Date(AGORA - min * MIN).toISOString();

test('montarEmailPixAbandonado: assunto, link de volta pro #comprar, descadastro, e passa nas regras da marca', () => {
  const m = montarEmailPixAbandonado({ nome: 'Ana Paula', link: 'https://x.com/resultado/abc#comprar', descadastro: 'https://x.com/api/unsubscribe?id=abc' });
  assert.equal(m.subject, 'Ana, seu Pix não caiu');
  assert.match(m.html, /Ana, seu Pix não caiu/);
  assert.ok(m.html.includes('https://x.com/resultado/abc#comprar'));
  assert.ok(m.html.includes('https://x.com/api/unsubscribe?id=abc'));
  assert.ok(m.text.includes('https://x.com/resultado/abc#comprar'));

  for (const texto of [m.subject, 'O código que você gerou já venceu, mas o Manual do seu Mapa continua esperando. É só voltar e gerar um Pix novo, ou pagar no cartão.', 'Voltar e pagar']) {
    assert.deepEqual(problemasDoTexto(texto), [], texto);
    assert.deepEqual(problemasDeEstiloManual(texto), [], texto);
  }
});

test('montarEmailPixAbandonado: sem nome, saudação neutra', () => {
  const m = montarEmailPixAbandonado({ nome: '', link: 'https://x.com', descadastro: 'https://x.com/d' });
  assert.equal(m.subject, 'Seu Pix não caiu');
  assert.match(m.html, /^(?!.*,\s*,)/s); // nunca ", seu Pix" com vírgula solta
});

test('montarEmailPixAbandonado: dentro da janela de 24h, mostra o preço com o dia e a hora (Brasília) em que fecha', () => {
  const expiraJanelaEm = Date.parse('2026-12-11T11:00:00.000Z'); // 08:00 em Brasília (UTC-3), dia seguinte ao de AGORA
  const m = montarEmailPixAbandonado({ nome: 'Ana', link: 'https://x.com', descadastro: 'https://x.com/d', expiraJanelaEm, agora: AGORA });
  assert.match(m.html, /ainda está por R\$ 27 até amanhã, 8h\./);
  assert.match(m.text, /ainda está por R\$ 27 até amanhã, 8h\./);
  assert.deepEqual(problemasDoTexto('O Manual do seu Mapa ainda está por R$ 27 até amanhã, 8h.'), []);
  assert.deepEqual(problemasDeEstiloManual('O Manual do seu Mapa ainda está por R$ 27 até amanhã, 8h.'), []);
});

test('montarEmailPixAbandonado: mesmo dia (hoje), minuto não-zero formatado "HhMM"', () => {
  const expiraJanelaEm = Date.parse('2026-12-10T23:53:00.000Z'); // 20:53 em Brasília, mesmo dia de AGORA
  const m = montarEmailPixAbandonado({ nome: 'Ana', link: 'https://x.com', descadastro: 'https://x.com/d', expiraJanelaEm, agora: AGORA });
  assert.match(m.html, /ainda está por R\$ 27 até hoje, 20h53\./);
});

test('montarEmailPixAbandonado: sem expiraJanelaEm (já passou das 24h), não fala de preço', () => {
  const m = montarEmailPixAbandonado({ nome: 'Ana', link: 'https://x.com', descadastro: 'https://x.com/d' });
  assert.ok(!m.html.includes('R$'));
  assert.ok(!m.text.includes('R$'));
});

// Supabase falso: só o que o lote usa. `unsubscribed.is.null,unsubscribed.eq.false`
// é o único filtro `or()` usado no projeto pra essa coluna — tratado à parte.
function fakeSupabase(linhas) {
  const updates = [];
  return {
    updates,
    from() {
      const q = { filtros: [], modo: 'select', valores: null, erro: null };
      const api = {
        select() { return api; },
        update(v) { q.modo = 'update'; q.valores = v; return api; },
        eq(c, v) { q.filtros.push((r) => r[c] === v); return api; },
        neq(c, v) { q.filtros.push((r) => r[c] !== v); return api; },
        is(c, v) { q.filtros.push((r) => (r[c] ?? null) === v); return api; },
        not(c, _op, v) { q.filtros.push((r) => (r[c] ?? null) !== v); return api; },
        or(expr) {
          if (expr === 'unsubscribed.is.null,unsubscribed.eq.false') {
            q.filtros.push((r) => r.unsubscribed == null || r.unsubscribed === false);
          }
          return api;
        },
        gte(c, v) { q.filtros.push((r) => r[c] != null && r[c] >= v); return api; },
        lte(c, v) { q.filtros.push((r) => r[c] != null && r[c] <= v); return api; },
        limit() { return api; },
        then(res) {
          if (q.erro) return Promise.resolve({ data: null, error: q.erro }).then(res);
          const alvo = linhas.filter((r) => q.filtros.every((f) => f(r)));
          if (q.modo === 'update') {
            alvo.forEach((r) => Object.assign(r, q.valores));
            updates.push({ ...q.valores, n: alvo.length });
            return Promise.resolve({ data: alvo.map((r) => ({ id: r.id })), error: null }).then(res);
          }
          return Promise.resolve({ data: alvo.map((r) => ({ ...r })), error: null }).then(res);
        },
      };
      return api;
    },
  };
}

test('lote: manda só pra quem gerou Pix há 55-70 min, não pagou, sem e-mail anterior, sem descadastro', async () => {
  const linhas = [
    { id: 'a1', nome: 'Ana', email: 'ana@x.com', payment_status: 'pending', pix_gerado_em: minutosAtras(60), pix_abandonado_email_em: null, unsubscribed: false },
    { id: 'a2', nome: 'Bia', email: 'bia@x.com', payment_status: 'paid', pix_gerado_em: minutosAtras(60), pix_abandonado_email_em: null, unsubscribed: false }, // já pagou
    { id: 'a3', nome: 'Cris', email: 'cris@x.com', payment_status: 'pending', pix_gerado_em: minutosAtras(60), pix_abandonado_email_em: '2026-12-10T10:00:00.000Z', unsubscribed: false }, // já recebeu
    { id: 'a4', nome: 'Duda', email: 'duda@x.com', payment_status: 'pending', pix_gerado_em: minutosAtras(10), pix_abandonado_email_em: null, unsubscribed: false }, // cedo demais
    { id: 'a5', nome: 'Eva', email: 'eva@x.com', payment_status: 'pending', pix_gerado_em: minutosAtras(60), pix_abandonado_email_em: null, unsubscribed: true }, // descadastrada
    { id: 'a6', nome: 'Fla', email: 'fla@x.com', payment_status: 'pending', pix_gerado_em: null, pix_abandonado_email_em: null, unsubscribed: false }, // nunca gerou Pix
  ];
  const sb = fakeSupabase(linhas);
  const enviados = [];
  const resend = { emails: { send: async (m) => { enviados.push(m); return { error: null }; } } };
  const r = await processarLotePixAbandonado({ supabase: sb, resend, baseUrl: 'https://x.com', agora: AGORA });
  assert.equal(r.enviados, 1);
  assert.deepEqual(enviados.map((m) => m.to), ['ana@x.com']);
  assert.ok(enviados[0].html.includes('https://x.com/resultado/a1#comprar'));
  assert.ok(linhas.find((l) => l.id === 'a1').pix_abandonado_email_em);
});

test('lote: dentro das 24h desde created_at, o e-mail mostra o preço até a hora certa', async () => {
  const linhas = [{
    id: 'a1', nome: 'Ana', email: 'ana@x.com', payment_status: 'pending',
    pix_gerado_em: minutosAtras(60), pix_abandonado_email_em: null, unsubscribed: false,
    created_at: new Date(AGORA - 60 * MIN).toISOString(), // 1h atrás -> dentro da janela de 24h
  }];
  const enviados = [];
  const resend = { emails: { send: async (m) => { enviados.push(m); return { error: null }; } } };
  await processarLotePixAbandonado({ supabase: fakeSupabase(linhas), resend, baseUrl: 'https://x.com', agora: AGORA });
  assert.match(enviados[0].html, /ainda está por R\$ 27 até amanhã, 8h\./);
});

test('lote: depois das 24h desde created_at, o e-mail não fala de preço', async () => {
  const linhas = [{
    id: 'a1', nome: 'Ana', email: 'ana@x.com', payment_status: 'pending',
    pix_gerado_em: minutosAtras(60), pix_abandonado_email_em: null, unsubscribed: false,
    created_at: new Date(AGORA - 25 * 60 * MIN).toISOString(), // 25h atrás -> fora da janela
  }];
  const enviados = [];
  const resend = { emails: { send: async (m) => { enviados.push(m); return { error: null }; } } };
  await processarLotePixAbandonado({ supabase: fakeSupabase(linhas), resend, baseUrl: 'https://x.com', agora: AGORA });
  assert.ok(!enviados[0].html.includes('R$'));
});

test('lote: trava evita reenvio — 2ª execução não manda de novo pra quem já recebeu', async () => {
  const linhas = [{ id: 'a1', nome: 'Ana', email: 'ana@x.com', payment_status: 'pending', pix_gerado_em: minutosAtras(60), pix_abandonado_email_em: null, unsubscribed: false }];
  const sb = fakeSupabase(linhas);
  const enviados = [];
  const resend = { emails: { send: async (m) => { enviados.push(m); return { error: null }; } } };
  await processarLotePixAbandonado({ supabase: sb, resend, baseUrl: 'https://x.com', agora: AGORA });
  assert.equal(enviados.length, 1);
  await processarLotePixAbandonado({ supabase: sb, resend, baseUrl: 'https://x.com', agora: AGORA });
  assert.equal(enviados.length, 1); // não mandou de novo
});

test('lote: falha no envio devolve a vaga (não trava) pra próxima execução', async () => {
  const linhas = [{ id: 'a1', nome: 'Ana', email: 'ana@x.com', payment_status: 'pending', pix_gerado_em: minutosAtras(60), pix_abandonado_email_em: null, unsubscribed: false }];
  const resend = { emails: { send: async () => ({ error: { message: 'limite' } }) } };
  const r = await processarLotePixAbandonado({ supabase: fakeSupabase(linhas), resend, baseUrl: 'https://x.com', agora: AGORA });
  assert.equal(r.enviados, 0);
  assert.equal(linhas[0].pix_abandonado_email_em, null);
});

test('lote: limite 0 (sem orçamento hoje) não consulta nada e não manda', async () => {
  const linhas = [{ id: 'a1', nome: 'Ana', email: 'ana@x.com', payment_status: 'pending', pix_gerado_em: minutosAtras(60), pix_abandonado_email_em: null, unsubscribed: false }];
  const enviados = [];
  const resend = { emails: { send: async (m) => { enviados.push(m); return { error: null }; } } };
  const r = await processarLotePixAbandonado({ supabase: fakeSupabase(linhas), resend, baseUrl: 'https://x.com', agora: AGORA, limite: 0 });
  assert.equal(r.enviados, 0);
  assert.equal(enviados.length, 0);
});

test('lote: sem a migração 0047 (coluna ausente), pula sem derrubar o cron', async () => {
  const sbComErro = {
    from() {
      const api = {
        select() { return api; }, neq() { return api; }, not() { return api; }, is() { return api; },
        or() { return api; }, gte() { return api; }, lte() { return api; }, limit() { return api; },
        then(res) { return Promise.resolve({ data: null, error: { code: '42703', message: 'column "pix_gerado_em" does not exist' } }).then(res); },
      };
      return api;
    },
  };
  const resend = { emails: { send: async () => ({ error: null }) } };
  const r = await processarLotePixAbandonado({ supabase: sbComErro, resend, baseUrl: 'https://x.com', agora: AGORA });
  assert.equal(r.pulado, true);
});

test('janelas: 55 a 70 minutos, com folga pra cobrir o intervalo entre execuções (mesma do lote1h)', () => {
  assert.equal(JANELA_DESDE_MIN, 55);
  assert.equal(JANELA_ATE_MIN, 70);
});
