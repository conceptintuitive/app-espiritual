// Testes de lib/campanha2027Email.js — npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DATA_INICIO_CAMPANHA, DATA_FIM_CAMPANHA, COTA_RESEND_DIA, FOLGA_DIARIA, JANELA_CAMPANHA_HORAS,
  campanhaAtiva, reveillonRecente, combinarCandidatos, orcamentoDoDia, planoDeEnvio,
  linkManual, montarEmailComece2027, problemasDeMarca, contarReveillonHoje, corteCohortIso,
  GANCHO_MES, LIGACAO_MANUAL, MES_NOME, aindaNaJanelaCampanha2027, precoManualComCampanha2027,
  buscarCampanha2027EmailEm, precoManualComCampanha2027PorId,
} from '../lib/campanha2027Email.js';
import { ANOS_PESSOAIS } from '../lib/reveillon2027.js';
import { PRECO_MANUAL_JANELA, PRECO_MANUAL_PADRAO } from '../lib/preco.js';

const MESES_PESSOAIS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 22, 33];

test('campanhaAtiva: só entre DATA_INICIO_CAMPANHA e DATA_FIM_CAMPANHA, inclusive (28/02/2027 é trava de segurança, não o fim esperado)', () => {
  assert.equal(campanhaAtiva('2026-12-25'), false); // antes de começar
  assert.equal(campanhaAtiva(DATA_INICIO_CAMPANHA), true);
  assert.equal(campanhaAtiva('2027-01-10'), true);
  assert.equal(campanhaAtiva('2027-01-21'), true); // passou da 1ª data de fim que a campanha teve (20/01) e continua ativa — a base é que decide, até a trava
  assert.equal(campanhaAtiva(DATA_FIM_CAMPANHA), true); // 28/02/2027, último dia da trava
  assert.equal(campanhaAtiva('2027-03-01'), false); // depois da trava de segurança
  assert.equal(campanhaAtiva('2027-06-01'), false);
});

test('corteCohortIso: meia-noite de Brasília (UTC-3) de DATA_INICIO_CAMPANHA', () => {
  assert.equal(corteCohortIso(), new Date(`${DATA_INICIO_CAMPANHA}T00:00:00-03:00`).toISOString());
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

// ── Ordem por intenção de compra (dez/2026, pedido da Bianca) ───────────────
// Quem já gerou Pix em algum momento (`pix_gerado_em`, migração 0047) vai
// primeiro, mesmo com `created_at` mais antigo — "clicou em comprar" (etapa 7
// do quiz_etapas) não entra aqui, de propósito: aquela tabela é anônima, sem
// e-mail, não dá pra ligar a ninguém (ver o comentário de combinarCandidatos).
test('combinarCandidatos: quem gerou Pix vem primeiro, mesmo com created_at bem mais antigo', () => {
  const analises = [
    { id: 'nova', email: 'nova@x.com', nome: 'Nova', data_nascimento: '1990-01-01', created_at: '2027-01-05', payment_status: 'pending' },
    { id: 'pix-antiga', email: 'pix@x.com', nome: 'Pix', data_nascimento: '1991-01-01', created_at: '2026-01-01', payment_status: 'pending', pix_gerado_em: '2026-12-28T00:00:00Z' },
  ];
  const lista = combinarCandidatos({ analises });
  assert.equal(lista[0].email, 'pix@x.com');
  assert.equal(lista[1].email, 'nova@x.com');
});

test('combinarCandidatos: entre 2 pessoas com Pix, a do pix_gerado_em mais recente vem primeiro', () => {
  const analises = [
    { id: 'a', email: 'a@x.com', nome: 'A', data_nascimento: '1990-01-01', created_at: '2026-01-01', payment_status: 'pending', pix_gerado_em: '2026-12-26T00:00:00Z' },
    { id: 'b', email: 'b@x.com', nome: 'B', data_nascimento: '1990-01-01', created_at: '2026-01-01', payment_status: 'pending', pix_gerado_em: '2026-12-29T00:00:00Z' },
  ];
  const lista = combinarCandidatos({ analises });
  assert.equal(lista[0].email, 'b@x.com'); // pix mais recente
  assert.equal(lista[1].email, 'a@x.com');
});

test('combinarCandidatos: 2 análises da mesma pessoa, só a mais antiga com Pix — ela ainda entra no grupo prioritário', () => {
  const analises = [
    { id: 'recente-sem-pix', email: 'ana@x.com', nome: 'Ana', data_nascimento: '1990-01-01', created_at: '2027-01-05', payment_status: 'pending' },
    { id: 'antiga-com-pix', email: 'ana@x.com', nome: 'Ana', data_nascimento: '1990-01-01', created_at: '2026-01-01', payment_status: 'pending', pix_gerado_em: '2026-12-27T00:00:00Z' },
    { id: 'sem-pix', email: 'bia@x.com', nome: 'Bia', data_nascimento: '1990-01-01', created_at: '2027-01-10', payment_status: 'pending' },
  ];
  const lista = combinarCandidatos({ analises });
  assert.equal(lista[0].email, 'ana@x.com', 'tem pix_gerado_em numa das linhas, mesmo não sendo a mais recente usada pro e-mail');
  assert.equal(lista[0].pixGeradoEm, '2026-12-27T00:00:00Z');
  assert.equal(lista[0].analiseId, 'recente-sem-pix', 'a linha usada pro e-mail continua sendo a mais recente');
  assert.equal(lista[1].email, 'bia@x.com');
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

// ── Preço garantido (72h a partir do envio) ─────────────────────────────────

test('aindaNaJanelaCampanha2027: true só dentro de 72h; sem timestamp nunca conta', () => {
  const agora = new Date('2027-01-10T12:00:00Z').getTime();
  assert.equal(aindaNaJanelaCampanha2027(null, agora), false);
  assert.equal(aindaNaJanelaCampanha2027('2027-01-10T00:00:00Z', agora), true); // 12h atrás
  assert.equal(aindaNaJanelaCampanha2027('2027-01-07T12:00:00Z', agora), true); // exatamente 72h atrás
  assert.equal(aindaNaJanelaCampanha2027('2027-01-07T11:59:59Z', agora), false); // 72h e 1s atrás
});

test('precoManualComCampanha2027: dentro das 72h é sempre R$27, mesmo pra uma análise bem antiga (sem janela de 24h aberta)', () => {
  const agora = new Date('2027-01-10T12:00:00Z').getTime();
  const r = precoManualComCampanha2027({ created_at: '2020-01-01T00:00:00Z', campanha2027_email_em: '2027-01-09T00:00:00Z' }, agora);
  assert.equal(r.ativa, true);
  assert.equal(r.preco, PRECO_MANUAL_JANELA);
  assert.equal(r.expiraEm, new Date(new Date('2027-01-09T00:00:00Z').getTime() + JANELA_CAMPANHA_HORAS * 3600000).toISOString());
});

test('precoManualComCampanha2027: fora da janela (ou nunca recebeu) cai no preço normal de getPrecoManual', () => {
  const agora = new Date('2027-01-10T12:00:00Z').getTime();
  const semEmail = precoManualComCampanha2027({ created_at: '2020-01-01T00:00:00Z', campanha2027_email_em: null }, agora);
  assert.equal(semEmail.ativa, false);
  assert.equal(semEmail.preco, PRECO_MANUAL_PADRAO); // análise de 2020, muito fora das 24h normais
  assert.equal(semEmail.expiraEm, null);

  const janelaVencida = precoManualComCampanha2027({ created_at: '2020-01-01T00:00:00Z', campanha2027_email_em: '2026-01-01T00:00:00Z' }, agora);
  assert.equal(janelaVencida.ativa, false);
  assert.equal(janelaVencida.preco, PRECO_MANUAL_PADRAO);
});

test('buscarCampanha2027EmailEm: lê a coluna numa consulta própria; erro (sem migração, id inexistente) vira null, nunca lança', async () => {
  const sbOk = { from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { campanha2027_email_em: '2027-01-09T00:00:00Z' }, error: null }) }) }) }) };
  assert.equal(await buscarCampanha2027EmailEm(sbOk, 'abc'), '2027-01-09T00:00:00Z');

  const sbErro = { from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: null, error: { code: '42703', message: 'coluna não existe' } }) }) }) }) };
  assert.equal(await buscarCampanha2027EmailEm(sbErro, 'abc'), null);

  assert.equal(await buscarCampanha2027EmailEm(null, 'abc'), null);
  assert.equal(await buscarCampanha2027EmailEm({}, null), null);
});

test('precoManualComCampanha2027PorId: junta a consulta própria com a regra de preço', async () => {
  const sb = { from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { campanha2027_email_em: new Date().toISOString() }, error: null }) }) }) }) };
  const r = await precoManualComCampanha2027PorId(sb, { id: 'abc', created_at: '2020-01-01' });
  assert.equal(r.ativa, true);
  assert.equal(r.preco, PRECO_MANUAL_JANELA);
});

// ── Conteúdo do e-mail ──────────────────────────────────────────────────────

test('montarEmailComece2027: assunto com e sem nome, nomeia o mês do calendário real (mesCalendario), não sempre janeiro', () => {
  const comNomeJan = montarEmailComece2027({ nome: 'Bianca Silva', anoPessoal: 4, mesPessoal: 4, mesCalendario: 1, analiseId: 'abc', base: 'https://x.com', descadastro: 'y' });
  assert.equal(comNomeJan.subject, 'Bianca, o que janeiro pede de você');
  const semNomeJan = montarEmailComece2027({ nome: null, anoPessoal: 4, mesPessoal: 4, mesCalendario: 1, analiseId: 'abc', base: 'https://x.com', descadastro: 'y' });
  assert.equal(semNomeJan.subject, 'O que janeiro pede de você');

  // Mesmo Ano/Mês Pessoal, mas enviado em fevereiro: o assunto (e o resto do
  // e-mail) tem que falar "fevereiro", nunca "janeiro" cravado.
  const comNomeFev = montarEmailComece2027({ nome: 'Bianca Silva', anoPessoal: 4, mesPessoal: 4, mesCalendario: 2, analiseId: 'abc', base: 'https://x.com', descadastro: 'y' });
  assert.equal(comNomeFev.subject, 'Bianca, o que fevereiro pede de você');
  assert.doesNotMatch(comNomeFev.html, /janeiro/i);
  assert.doesNotMatch(comNomeFev.text, /janeiro/i);
});

test('montarEmailComece2027: mesCalendario inválido (fora de 1-12) erra claramente', () => {
  assert.throws(() => montarEmailComece2027({ nome: 'Ana', anoPessoal: 4, mesPessoal: 4, mesCalendario: 13, analiseId: 'x', base: 'https://x.com', descadastro: 'y' }));
  assert.throws(() => montarEmailComece2027({ nome: 'Ana', anoPessoal: 4, mesPessoal: 4, mesCalendario: 0, analiseId: 'x', base: 'https://x.com', descadastro: 'y' }));
});

test('montarEmailComece2027: o preço mostrado é sempre R$27 (garantido por 72h), nunca R$47, e nunca tem travessão', () => {
  let mesCalendario = 1;
  for (const anoPessoal of ANOS_PESSOAIS) {
    for (const mesPessoal of MESES_PESSOAIS) {
      const { html, text } = montarEmailComece2027({ nome: 'Ana', anoPessoal, mesPessoal, mesCalendario, analiseId: 'xyz', base: 'https://intuitiveconcept.com.br', descadastro: 'https://x/unsub' });
      for (const corpo of [html, text]) {
        assert.match(corpo, /R\$\s*27/, `Ano ${anoPessoal} Mês ${mesPessoal}`);
        assert.doesNotMatch(corpo, /—/, `Ano ${anoPessoal} Mês ${mesPessoal} (travessão)`);
      }
      mesCalendario = mesCalendario === 12 ? 1 : mesCalendario + 1;
    }
  }
});

test('montarEmailComece2027: cita o Mês Pessoal, o Ano Pessoal, a seção do Manual ligada a ele, o link, o descadastro, os 72h e o mês do calendário certo, pras 12x12 combinações (ciclando o mesCalendario pra não deixar "janeiro" escondido)', () => {
  let mesCalendario = 1;
  for (const anoPessoal of ANOS_PESSOAIS) {
    for (const mesPessoal of MESES_PESSOAIS) {
      const nomeMesEsperado = MES_NOME[mesCalendario];
      const { html, text, subject } = montarEmailComece2027({
        nome: 'Ana', anoPessoal, mesPessoal, mesCalendario, analiseId: 'xyz', base: 'https://intuitiveconcept.com.br', descadastro: 'https://x/unsub',
      });
      assert.ok(subject);
      const ligacao = LIGACAO_MANUAL[anoPessoal];
      for (const corpo of [html, text]) {
        assert.match(corpo, /resultado\/xyz\?utm_source=email&(?:amp;)?utm_campaign=comece2027#comprar/, `Ano ${anoPessoal} Mês ${mesPessoal} cal ${mesCalendario}`);
        assert.match(corpo, /unsub/, `Ano ${anoPessoal} Mês ${mesPessoal} cal ${mesCalendario}`);
        assert.match(corpo, new RegExp(`Mês Pessoal de ${nomeMesEsperado}.{0,80}${mesPessoal}`), `Ano ${anoPessoal} Mês ${mesPessoal} cal ${mesCalendario}`);
        assert.match(corpo, new RegExp(`Ano Pessoal de 2027 é o ${anoPessoal}\\b`), `Ano ${anoPessoal} Mês ${mesPessoal} cal ${mesCalendario}`);
        assert.match(corpo, new RegExp(ligacao.secao.replace(/\s+/g, '\\s+')), `Ano ${anoPessoal} Mês ${mesPessoal} (seção ${ligacao.secao})`);
        // Mês do calendário que NÃO é o de verdade nunca pode aparecer, pra
        // não deixar "janeiro" cravado escondido atrás de outro mês.
        for (const outroMes of Object.values(MES_NOME)) {
          if (outroMes !== nomeMesEsperado) assert.doesNotMatch(corpo, new RegExp(outroMes, 'i'), `Ano ${anoPessoal} Mês ${mesPessoal} cal ${mesCalendario} vazou "${outroMes}"`);
        }
        // Nem todo mundo recebeu o e-mail do Réveillon (dez/2026, pedido da
        // Bianca) — o e-mail não pode afirmar isso.
        assert.doesNotMatch(corpo, /Réveillon/, `Ano ${anoPessoal} Mês ${mesPessoal}`);
        assert.match(corpo, /Pagamento único/, `Ano ${anoPessoal} Mês ${mesPessoal}`);
        assert.match(corpo, /30 dias do Intuitive Completo/, `Ano ${anoPessoal} Mês ${mesPessoal}`);
        assert.match(corpo, /72 horas/, `Ano ${anoPessoal} Mês ${mesPessoal}`);
      }
      mesCalendario = mesCalendario === 12 ? 1 : mesCalendario + 1;
    }
  }
});

test('montarEmailComece2027: erra claramente pra um Ano Pessoal ou Mês Pessoal fora da tabela', () => {
  assert.throws(() => montarEmailComece2027({ nome: 'Ana', anoPessoal: 10, mesPessoal: 1, mesCalendario: 1, analiseId: 'x', base: 'https://x.com', descadastro: 'y' }));
  assert.throws(() => montarEmailComece2027({ nome: 'Ana', anoPessoal: 1, mesPessoal: 10, mesCalendario: 1, analiseId: 'x', base: 'https://x.com', descadastro: 'y' }));
});

test('montarEmailComece2027: regras de marca — sem gênero marcado, sem promessa, sem "você veio pra", sem hedge, sem "não é X, é Y", pras 12x12 combinações (ciclando o mesCalendario)', () => {
  let mesCalendario = 1;
  for (const anoPessoal of ANOS_PESSOAIS) {
    for (const mesPessoal of MESES_PESSOAIS) {
      const { html, text } = montarEmailComece2027({
        nome: 'Ana', anoPessoal, mesPessoal, mesCalendario, analiseId: 'xyz', base: 'https://intuitiveconcept.com.br', descadastro: 'https://x/unsub',
      });
      assert.deepEqual(problemasDeMarca(html), [], `Ano ${anoPessoal} Mês ${mesPessoal} cal ${mesCalendario} (html)`);
      assert.deepEqual(problemasDeMarca(text), [], `Ano ${anoPessoal} Mês ${mesPessoal} cal ${mesCalendario} (text)`);
      mesCalendario = mesCalendario === 12 ? 1 : mesCalendario + 1;
    }
  }
});

// Regra própria deste e-mail (dez/2026, pedido da Bianca): "costuma" (hedge
// que o detector geral não pega) e ", não só" (forma de contraste que o
// acharContrastes geral não cobre) ficam proibidos aqui.
test('montarEmailComece2027: proibido "costuma" e ", não só", pras 12x12 combinações (ciclando o mesCalendario)', () => {
  let mesCalendario = 1;
  for (const anoPessoal of ANOS_PESSOAIS) {
    for (const mesPessoal of MESES_PESSOAIS) {
      const { html, text } = montarEmailComece2027({
        nome: 'Ana', anoPessoal, mesPessoal, mesCalendario, analiseId: 'xyz', base: 'https://intuitiveconcept.com.br', descadastro: 'https://x/unsub',
      });
      for (const corpo of [html, text]) {
        assert.doesNotMatch(corpo, /costuma/i, `Ano ${anoPessoal} Mês ${mesPessoal}`);
        assert.doesNotMatch(corpo, /, não só/i, `Ano ${anoPessoal} Mês ${mesPessoal}`);
      }
      mesCalendario = mesCalendario === 12 ? 1 : mesCalendario + 1;
    }
  }
});

test('GANCHO_MES e LIGACAO_MANUAL: as 12 chaves de ANOS_PESSOAIS, cada frase mencionando a seção certa do Manual, sem travessão', () => {
  for (const n of ANOS_PESSOAIS) {
    assert.ok(GANCHO_MES[n], `GANCHO_MES deveria ter ${n}`);
    assert.doesNotMatch(GANCHO_MES[n], /—/, `GANCHO_MES[${n}] com travessão`);
    const l = LIGACAO_MANUAL[n];
    assert.ok(l, `LIGACAO_MANUAL deveria ter ${n}`);
    assert.ok(['Ponto Cego', 'Amor', 'Dinheiro', 'Plano de 7 dias'].includes(l.secao), `seção inválida pro Ano ${n}: ${l.secao}`);
    assert.ok(l.texto.includes(l.secao), `texto do Ano ${n} não cita a própria seção (${l.secao})`);
    assert.doesNotMatch(l.texto, /—/, `LIGACAO_MANUAL[${n}] com travessão`);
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
