// Testes de lib/parceirasEmail.js — npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { montarEmailNovaInscricao, montarEmailAprovada } from '../lib/parceirasEmail.js';
import { problemasDoTexto } from '../lib/socialEditorial.js';
import { acharContrastes } from '../lib/manualEstilo.js';

const DADOS_INSCRICAO = {
  nome: 'Ana Souza <script>', instagram: 'anasouza', seguidores: 12000,
  email: 'ana@exemplo.com', pix: 'ana@exemplo.com', codigo: 'anasouza',
  linkAprovar: 'https://intuitiveconcept.com.br/admin/parceiras/decidir?t=abc',
  linkRecusar: 'https://intuitiveconcept.com.br/admin/parceiras/decidir?t=def',
};

test('montarEmailNovaInscricao: assunto, botões e dados no corpo', () => {
  const { subject, html, text } = montarEmailNovaInscricao(DADOS_INSCRICAO);
  assert.match(subject, /Ana Souza/);
  assert.match(html, /@anasouza/);
  assert.match(html, /12\.000/); // toLocaleString pt-BR
  assert.match(html, /\/p\/anasouza/);
  assert.ok(html.includes(DADOS_INSCRICAO.linkAprovar));
  assert.ok(html.includes(DADOS_INSCRICAO.linkRecusar));
  assert.ok(text.includes(DADOS_INSCRICAO.linkAprovar));
  assert.ok(text.includes(DADOS_INSCRICAO.linkRecusar));
});

test('montarEmailNovaInscricao: escapa HTML nos campos (nome, e-mail, pix)', () => {
  const { html } = montarEmailNovaInscricao(DADOS_INSCRICAO);
  assert.ok(!html.includes('<script>'));
  assert.match(html, /Ana Souza &lt;script&gt;/);
});

test('montarEmailAprovada: usa o primeiro nome e inclui os dois links', () => {
  const { subject, html, text } = montarEmailAprovada({
    nome: 'Ana Souza', linkParceira: 'https://intuitiveconcept.com.br/?quiz=1&utm_source=parceira&utm_campaign=anasouza',
    linkPainel: 'https://intuitiveconcept.com.br/parceira/anasouza?t=xyz',
  });
  assert.match(subject, /pronto/);
  assert.match(html, /Ana, seu link já está pronto/);
  assert.ok(html.includes('utm_source=parceira'));
  assert.ok(html.includes('/parceira/anasouza'));
  assert.ok(text.includes('utm_source=parceira'));
  assert.ok(text.includes('/parceira/anasouza'));
});

test('montarEmailAprovada: sem nome não quebra (sem "undefined," no começo)', () => {
  const { html, text } = montarEmailAprovada({ nome: '', linkParceira: 'https://x.com/a', linkPainel: 'https://x.com/b' });
  assert.ok(!html.includes('undefined'));
  assert.ok(!text.includes('undefined'));
});

test('regras da marca: os dois e-mails passam em problemasDoTexto/acharContrastes', () => {
  const emails = [
    montarEmailNovaInscricao(DADOS_INSCRICAO),
    montarEmailAprovada({ nome: 'Ana Souza', linkParceira: 'https://x.com/a', linkPainel: 'https://x.com/b' }),
  ];
  for (const { text } of emails) {
    assert.deepEqual(problemasDoTexto(text), [], text);
    assert.deepEqual(acharContrastes(text), [], text);
  }
});

test('nenhum dos e-mails tem link de descadastro (são operacionais, não marketing)', () => {
  const { html: h1 } = montarEmailNovaInscricao(DADOS_INSCRICAO);
  const { html: h2 } = montarEmailAprovada({ nome: 'Ana', linkParceira: 'https://x.com/a', linkPainel: 'https://x.com/b' });
  assert.ok(!/descadastr|unsubscribe/i.test(h1));
  assert.ok(!/descadastr|unsubscribe/i.test(h2));
});
