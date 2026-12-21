// Testes de lib/sequenciaMapa.js — npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  sequenciaAtiva, JANELA_DIAS, JANELA_SEQUENCIA_D6_HORAS,
  montarEmailDia2, montarEmailDia4, montarEmailDia6, problemasDeMarca,
  aindaNaJanelaSequencia, precoManualComSequencia, buscarSequenciaD6EmailEm, precoManualComSequenciaPorId,
  processarLoteSequenciaDia2, processarLoteSequenciaDia4, processarLoteSequenciaDia6,
} from '../lib/sequenciaMapa.js';
import { PRECO_MANUAL_JANELA, PRECO_MANUAL_PADRAO } from '../lib/preco.js';
import { cartaDoAnoPessoal2027 } from '../lib/tarotAnoPessoal2027.js';
import { ARCANOS_MAIORES } from '../lib/tarot.js';

const MIN = 60_000;
const DIA = 24 * 60 * MIN;
const AGORA = Date.parse('2026-12-10T12:00:00Z');
const diasAtras = (dias) => new Date(AGORA - dias * DIA).toISOString();

test('sequenciaAtiva: só "on" liga', () => {
  const anterior = process.env.SEQUENCIA_MAPA_EMAIL;
  delete process.env.SEQUENCIA_MAPA_EMAIL;
  assert.equal(sequenciaAtiva(), false);
  process.env.SEQUENCIA_MAPA_EMAIL = 'on';
  assert.equal(sequenciaAtiva(), true);
  process.env.SEQUENCIA_MAPA_EMAIL = 'qualquercoisa';
  assert.equal(sequenciaAtiva(), false);
  if (anterior === undefined) delete process.env.SEQUENCIA_MAPA_EMAIL;
  else process.env.SEQUENCIA_MAPA_EMAIL = anterior;
});

// ── Conteúdo dos 3 e-mails ───────────────────────────────────────────────

test('montarEmailDia2: assunto com e sem nome, trecho do amor citado, link e descadastro, passa nas regras da marca', () => {
  const excerto = 'Você busca segurança nas pequenas rotinas antes de se abrir pra qualquer mudança grande.';
  const comNome = montarEmailDia2({ nome: 'Ana Paula', excerto, link: 'https://x.com/resultado/abc', descadastro: 'https://x.com/d' });
  assert.equal(comNome.subject, 'Ana, um trecho do seu Amor');
  assert.ok(comNome.html.includes(excerto));
  assert.ok(comNome.html.includes('https://x.com/resultado/abc'));
  assert.ok(comNome.html.includes('https://x.com/d'));
  assert.ok(comNome.text.includes(excerto));

  const semNome = montarEmailDia2({ nome: '', excerto, link: 'https://x.com', descadastro: 'https://x.com/d' });
  assert.equal(semNome.subject, 'Um trecho do seu Amor');

  for (const texto of [comNome.subject, comNome.html, comNome.text]) {
    assert.deepEqual(problemasDeMarca(texto), [], texto);
  }
});

test('montarEmailDia4: Ano Pessoal + nome da carta + voce/conselho do Arcano + gancho do Manual, sem o parêntese técnico, até 80 palavras no corpo', () => {
  const voce = 'O momento pede direção clara: escolher um rumo e seguir mesmo sem ter certeza do resultado.';
  const conselho = 'Vale manter o foco num só caminho por vez, sem se deixar puxar por duas direções ao mesmo tempo.';
  const m = montarEmailDia4({
    nome: 'Duda', anoPessoal: 7, nomeCarta: 'O Carro', voce, conselho,
    link: 'https://x.com/resultado/abc', descadastro: 'https://x.com/d',
  });
  assert.equal(m.subject, 'Duda, o que 2027 pede de você');
  assert.ok(m.html.includes('Ano Pessoal em 2027 é o'));
  assert.ok(m.html.includes('7'));
  assert.ok(m.html.includes('O Carro'));
  assert.ok(m.html.includes(voce));
  assert.ok(m.html.includes(conselho));
  assert.ok(m.html.includes('O seu 2027 mês a mês, com o ano chinês diante do seu mapa, está no Manual.'));
  assert.ok(!m.html.includes('Arcano sem número'));
  assert.ok(!m.html.includes('tabelas de numerologia'));

  const corpo = `${voce} ${conselho} O seu 2027 mês a mês, com o ano chinês diante do seu mapa, está no Manual.`;
  assert.ok(corpo.trim().split(/\s+/).length <= 80, `corpo com ${corpo.trim().split(/\s+/).length} palavras`);

  const semNome = montarEmailDia4({ nome: null, anoPessoal: 1, nomeCarta: 'O Mago', voce: 'O momento pede ação.', conselho: 'Comece pelo que já está à mão.', link: 'https://x.com', descadastro: 'https://x.com/d' });
  assert.equal(semNome.subject, 'O que 2027 pede de você');

  for (const texto of [m.subject, m.html, m.text]) {
    assert.deepEqual(problemasDeMarca(texto), [], texto);
  }
});

const DIVISAO_TESTE = {
  titulo: 'O que você sente × O que você faz',
  frase: 'Você quer voar e quer cuidar de quem ama.',
  origem: 'O que você sente vem do seu signo solar (Peixes). O que você faz vem do seu número de vida (4).',
  cta: 'O que fazer com essa divisão está no Manual.',
};

test('montarEmailDia6: bloco igual ao /resultado (título com as duas forças, frase, de onde vem cada força), garantia, sem preço quando não reaberto, link pro #comprar, passa nas regras da marca', () => {
  const semPreco = montarEmailDia6({ nome: 'Ana', divisao: DIVISAO_TESTE, link: 'https://x.com/resultado/abc#comprar', descadastro: 'https://x.com/d' });
  assert.equal(semPreco.subject, 'Ana, onde você se divide');
  assert.ok(semPreco.html.includes(DIVISAO_TESTE.titulo));
  assert.ok(semPreco.html.includes(DIVISAO_TESTE.frase));
  assert.ok(semPreco.html.includes(DIVISAO_TESTE.origem));
  assert.ok(semPreco.html.includes('O que fazer com essa divisão está no Manual.'));
  assert.ok(semPreco.html.includes('Garantia de 7 dias'));
  assert.ok(semPreco.html.includes('https://x.com/resultado/abc#comprar'));
  assert.ok(!semPreco.html.includes('R$'));

  for (const texto of [semPreco.subject, semPreco.html, semPreco.text]) {
    assert.deepEqual(problemasDeMarca(texto), [], texto);
  }
});

test('montarEmailDia6: sem tensão (fallback da convergência), sem título nem "de onde vem", cta genérico', () => {
  const divisao = { titulo: null, frase: 'Seu signo e seu número concordam: você constrói com paciência.', origem: null, cta: 'O que fazer com isso está no Manual.' };
  const m = montarEmailDia6({ nome: 'Ana', divisao, link: 'https://x.com#comprar', descadastro: 'https://x.com/d' });
  assert.ok(m.html.includes(divisao.frase));
  assert.ok(m.html.includes('O que fazer com isso está no Manual.'));
  assert.ok(!m.html.includes('<h2'));
});

test('montarEmailDia6: com expiraEm, mostra o preço reaberto no formato dia/hora de Brasília', () => {
  const agora = Date.parse('2026-12-10T12:00:00Z');
  const expiraEm = Date.parse('2026-12-12T02:00:00.000Z'); // 23h de Brasília no dia 11, um dia depois de AGORA
  const m = montarEmailDia6({ nome: 'Ana', divisao: DIVISAO_TESTE, link: 'https://x.com#comprar', descadastro: 'https://x.com/d', expiraEm, agora });
  assert.match(m.html, /reabre por R\$ 27 até amanhã, 23h\./);
  assert.deepEqual(problemasDeMarca(m.html), []);
});

test('montarEmailDia6: sem nome, saudação neutra', () => {
  const m = montarEmailDia6({ nome: '', divisao: DIVISAO_TESTE, link: 'https://x.com', descadastro: 'https://x.com/d' });
  assert.equal(m.subject, 'Onde você se divide');
});

// ── Preço reaberto do dia 6 ──────────────────────────────────────────────

test('aindaNaJanelaSequencia: true só dentro de 48h; sem timestamp nunca conta', () => {
  const agora = Date.parse('2027-01-10T12:00:00Z');
  assert.equal(aindaNaJanelaSequencia(null, agora), false);
  assert.equal(aindaNaJanelaSequencia('2027-01-09T00:00:00Z', agora), true); // 36h atrás
  assert.equal(aindaNaJanelaSequencia('2027-01-08T12:00:00Z', agora), true); // exatamente 48h atrás
  assert.equal(aindaNaJanelaSequencia('2027-01-08T11:59:59Z', agora), false); // 48h e 1s atrás
});

test('precoManualComSequencia: dentro das 48h é R$27, mesmo pra uma análise bem antiga', () => {
  const agora = Date.parse('2027-01-10T12:00:00Z');
  const r = precoManualComSequencia({ created_at: '2020-01-01T00:00:00Z', sequencia_d6_email_em: '2027-01-09T00:00:00Z' }, agora);
  assert.equal(r.preco, PRECO_MANUAL_JANELA);
  assert.equal(r.ativa, true);
  assert.equal(r.expiraEm, new Date(Date.parse('2027-01-09T00:00:00Z') + JANELA_SEQUENCIA_D6_HORAS * 3600000).toISOString());
});

test('precoManualComSequencia: fora da janela (ou nunca recebeu) cai no preço normal de getPrecoManual', () => {
  const agora = Date.parse('2027-01-10T12:00:00Z');
  const semEmail = precoManualComSequencia({ created_at: '2020-01-01T00:00:00Z', sequencia_d6_email_em: null }, agora);
  assert.equal(semEmail.preco, PRECO_MANUAL_PADRAO);
  assert.equal(semEmail.ativa, false);

  const janelaVencida = precoManualComSequencia({ created_at: '2020-01-01T00:00:00Z', sequencia_d6_email_em: '2027-01-01T00:00:00Z' }, agora);
  assert.equal(janelaVencida.preco, PRECO_MANUAL_PADRAO);
  assert.equal(janelaVencida.ativa, false);
});

test('buscarSequenciaD6EmailEm: lê a coluna numa consulta própria; erro (sem migração, id inexistente) vira null, nunca lança', async () => {
  const sbOk = { from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { sequencia_d6_email_em: '2027-01-09T00:00:00Z' }, error: null }) }) }) }) };
  assert.equal(await buscarSequenciaD6EmailEm(sbOk, 'abc'), '2027-01-09T00:00:00Z');

  const sbErro = { from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: null, error: { code: '42703', message: 'coluna não existe' } }) }) }) }) };
  assert.equal(await buscarSequenciaD6EmailEm(sbErro, 'abc'), null);

  assert.equal(await buscarSequenciaD6EmailEm(null, 'abc'), null);
  assert.equal(await buscarSequenciaD6EmailEm({}, null), null);
});

test('precoManualComSequenciaPorId: junta a consulta própria com a regra de preço', async () => {
  const sb = { from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { sequencia_d6_email_em: new Date().toISOString() }, error: null }) }) }) }) };
  const r = await precoManualComSequenciaPorId(sb, { id: 'abc', created_at: '2020-01-01' });
  assert.equal(r.ativa, true);
  assert.equal(r.preco, PRECO_MANUAL_JANELA);
});

// ── Lotes do cron ────────────────────────────────────────────────────────

// Supabase falso: mesmo padrão de tests/pixAbandonado.test.js.
function fakeSupabase(linhas) {
  return {
    from() {
      const q = { filtros: [], modo: 'select', valores: null };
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
          const alvo = linhas.filter((r) => q.filtros.every((f) => f(r)));
          if (q.modo === 'update') {
            alvo.forEach((r) => Object.assign(r, q.valores));
            return Promise.resolve({ data: alvo.map((r) => ({ id: r.id })), error: null }).then(res);
          }
          return Promise.resolve({ data: alvo.map((r) => ({ ...r })), error: null }).then(res);
        },
      };
      return api;
    },
  };
}

const AMOR_OK = JSON.stringify({ headline: 'Padrão no amor', pattern: 'Você busca segurança nas pequenas rotinas antes de se abrir pra qualquer mudança grande. Isso aparece mais forte quando a relação muda de fase.' });

test('processarLoteSequenciaDia2: manda só no dia 2 (±1h), sem pagar, com amor_gerado pronto, sem e-mail anterior, sem descadastro', async () => {
  const linhas = [
    { id: 'a1', nome: 'Ana', email: 'ana@x.com', payment_status: 'pending', amor_gerado: AMOR_OK, sequencia_d2_email_em: null, unsubscribed: false, created_at: diasAtras(2) },
    { id: 'a2', nome: 'Bia', email: 'bia@x.com', payment_status: 'paid', amor_gerado: AMOR_OK, sequencia_d2_email_em: null, unsubscribed: false, created_at: diasAtras(2) }, // já pagou
    { id: 'a3', nome: 'Cris', email: 'cris@x.com', payment_status: 'pending', amor_gerado: AMOR_OK, sequencia_d2_email_em: '2026-12-01T00:00:00Z', unsubscribed: false, created_at: diasAtras(2) }, // já recebeu
    { id: 'a4', nome: 'Duda', email: 'duda@x.com', payment_status: 'pending', amor_gerado: AMOR_OK, sequencia_d2_email_em: null, unsubscribed: false, created_at: diasAtras(1) }, // cedo demais (dia 1)
    { id: 'a5', nome: 'Eva', email: 'eva@x.com', payment_status: 'pending', amor_gerado: AMOR_OK, sequencia_d2_email_em: null, unsubscribed: true, created_at: diasAtras(2) }, // descadastrada
    { id: 'a6', nome: 'Fla', email: 'fla@x.com', payment_status: 'pending', amor_gerado: null, sequencia_d2_email_em: null, unsubscribed: false, created_at: diasAtras(2) }, // amor_gerado ainda não existe
  ];
  const sb = fakeSupabase(linhas);
  const enviados = [];
  const resend = { emails: { send: async (m) => { enviados.push(m); return { error: null }; } } };
  const r = await processarLoteSequenciaDia2({ supabase: sb, resend, baseUrl: 'https://x.com', agora: AGORA });
  assert.equal(r.enviados, 1);
  assert.deepEqual(enviados.map((m) => m.to), ['ana@x.com']);
  assert.ok(enviados[0].html.includes('https://x.com/resultado/a1'));
  assert.ok(linhas.find((l) => l.id === 'a1').sequencia_d2_email_em);
  assert.equal(linhas.find((l) => l.id === 'a6').sequencia_d2_email_em, null); // pulou sem travar
});

test('processarLoteSequenciaDia2: trava evita reenvio', async () => {
  const linhas = [{ id: 'a1', nome: 'Ana', email: 'ana@x.com', payment_status: 'pending', amor_gerado: AMOR_OK, sequencia_d2_email_em: null, unsubscribed: false, created_at: diasAtras(2) }];
  const sb = fakeSupabase(linhas);
  const enviados = [];
  const resend = { emails: { send: async (m) => { enviados.push(m); return { error: null }; } } };
  await processarLoteSequenciaDia2({ supabase: sb, resend, baseUrl: 'https://x.com', agora: AGORA });
  await processarLoteSequenciaDia2({ supabase: sb, resend, baseUrl: 'https://x.com', agora: AGORA });
  assert.equal(enviados.length, 1);
});

test('processarLoteSequenciaDia2: falha no envio devolve a vaga (não trava)', async () => {
  const linhas = [{ id: 'a1', nome: 'Ana', email: 'ana@x.com', payment_status: 'pending', amor_gerado: AMOR_OK, sequencia_d2_email_em: null, unsubscribed: false, created_at: diasAtras(2) }];
  const resend = { emails: { send: async () => ({ error: { message: 'limite' } }) } };
  const r = await processarLoteSequenciaDia2({ supabase: fakeSupabase(linhas), resend, baseUrl: 'https://x.com', agora: AGORA });
  assert.equal(r.enviados, 0);
  assert.equal(linhas[0].sequencia_d2_email_em, null);
});

test('processarLoteSequenciaDia2: limite 0 não manda nada', async () => {
  const linhas = [{ id: 'a1', nome: 'Ana', email: 'ana@x.com', payment_status: 'pending', amor_gerado: AMOR_OK, sequencia_d2_email_em: null, unsubscribed: false, created_at: diasAtras(2) }];
  const enviados = [];
  const resend = { emails: { send: async (m) => { enviados.push(m); return { error: null }; } } };
  const r = await processarLoteSequenciaDia2({ supabase: fakeSupabase(linhas), resend, baseUrl: 'https://x.com', agora: AGORA, limite: 0 });
  assert.equal(r.enviados, 0);
  assert.equal(enviados.length, 0);
});

test('processarLoteSequenciaDia2: coluna faltando (sem migração 0050) pula sem derrubar', async () => {
  const encadeia = () => api;
  const api = {
    select: encadeia, neq: encadeia, is: encadeia, not: encadeia, or: encadeia, gte: encadeia, lte: encadeia,
    limit: () => Promise.resolve({ data: null, error: { code: '42703' } }),
  };
  const sb = { from: () => api };
  const r = await processarLoteSequenciaDia2({ supabase: sb, resend: {}, baseUrl: 'https://x.com', agora: AGORA });
  assert.equal(r.pulado, true);
});

test('processarLoteSequenciaDia4: manda no dia 4 (±1h), com Ano Pessoal + carta calculados', async () => {
  const linhas = [
    { id: 'a1', nome: 'Duda', email: 'duda@x.com', payment_status: 'pending', data_nascimento: '1995-03-10', sequencia_d4_email_em: null, unsubscribed: false, created_at: diasAtras(4) },
    { id: 'a2', nome: 'Eva', email: 'eva@x.com', payment_status: 'paid', data_nascimento: '1995-03-10', sequencia_d4_email_em: null, unsubscribed: false, created_at: diasAtras(4) }, // já pagou
  ];
  const sb = fakeSupabase(linhas);
  const enviados = [];
  const resend = { emails: { send: async (m) => { enviados.push(m); return { error: null }; } } };
  const r = await processarLoteSequenciaDia4({ supabase: sb, resend, baseUrl: 'https://x.com', agora: AGORA });
  assert.equal(r.enviados, 1);
  assert.ok(enviados[0].html.includes('Ano Pessoal em 2027 é o'));
  assert.ok(linhas.find((l) => l.id === 'a1').sequencia_d4_email_em);
});

test('processarLoteSequenciaDia6: manda no dia 6 (±1h), com a tensão calculada + preço reaberto por 48h', async () => {
  const linhas = [{
    id: 'a1', nome: 'Flávia', email: 'flavia@x.com', payment_status: 'pending',
    data_nascimento: '1995-03-10', hora_nascimento: null, fuso_iana: null, longitude: null,
    sequencia_d6_email_em: null, unsubscribed: false, created_at: diasAtras(6),
  }];
  const sb = fakeSupabase(linhas);
  const enviados = [];
  const resend = { emails: { send: async (m) => { enviados.push(m); return { error: null }; } } };
  const r = await processarLoteSequenciaDia6({ supabase: sb, resend, baseUrl: 'https://x.com', agora: AGORA });
  assert.equal(r.enviados, 1);
  assert.ok(enviados[0].html.includes('#comprar'));
  assert.ok(enviados[0].html.includes('Garantia de 7 dias'));
  const marcado = linhas.find((l) => l.id === 'a1').sequencia_d6_email_em;
  assert.ok(marcado);
  // o preço reaberto pelo dia 6 vale por 48h a partir do envio
  const { ativa, preco } = precoManualComSequencia({ created_at: linhas[0].created_at, sequencia_d6_email_em: marcado }, AGORA + 1000);
  assert.equal(ativa, true);
  assert.equal(preco, PRECO_MANUAL_JANELA);
});

test('JANELA_DIAS: dias 2, 4 e 6', () => {
  assert.deepEqual(JANELA_DIAS, { d2: 2, d4: 4, d6: 6 });
});

// Os 11 Ano Pessoal possíveis (1-9, 11, 22) com a carta e o voce/conselho
// reais de lib/tarot.js — confere o limite de 80 palavras no corpo e as
// regras da marca com o texto de verdade, não só o fixture da unidade acima.
test('montarEmailDia4: os 11 Anos Pessoais possíveis ficam até 80 palavras no corpo e passam nas regras da marca', () => {
  for (const anoPessoal of [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 22]) {
    const carta = cartaDoAnoPessoal2027(anoPessoal);
    const arcano = ARCANOS_MAIORES[carta.arcanoId];
    const m = montarEmailDia4({ nome: 'Ana', anoPessoal, nomeCarta: carta.nome, voce: arcano.voce, conselho: arcano.conselho, link: 'https://x.com', descadastro: 'https://x.com/d' });
    const corpo = `${arcano.voce} ${arcano.conselho} O seu 2027 mês a mês, com o ano chinês diante do seu mapa, está no Manual.`;
    const palavras = corpo.trim().split(/\s+/).length;
    assert.ok(palavras <= 80, `Ano Pessoal ${anoPessoal} (${carta.nome}): ${palavras} palavras`);
    assert.deepEqual(problemasDeMarca(m.html), [], `Ano Pessoal ${anoPessoal} (${carta.nome})`);
  }
});
