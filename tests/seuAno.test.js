// Seção "Seu <ano>" do Manual: os dados que a IA recebe (lib/seuAno.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  anoAlvo, inicioDoAnoChines, dadosDoAno, blocoDoAnoParaIA, metaDoAno, rotuloDoMes,
  forcaNoAno, FORCA_NO_ANO, DEUS_DO_ANO, semPra, semPraForaDeAspas,
} from '../lib/seuAno.js';
import { DEZ_DEUSES } from '../lib/bazi.js';
import { problemasDeEstiloManual, acharContrastes } from '../lib/manualEstilo.js';
import { secaoSeuAno } from '../lib/seuAnoSecao.js';
import { capituloDaSecao, destaqueDaSecao, agruparEmCapitulos } from '../lib/manualLeitura.js';
import { buildSeuAnoCtx, seuAnoPendente } from '../lib/seuAnoServidor.js';
import { generateManual } from '../lib/manualgenerator.js';
import * as ia from '../lib/ia.js';

const PERFIL = { dataNascimento: '1994-12-21', hora: '07:25', tz: 'America/Sao_Paulo', lon: -40.31, ano: 2027 };

test('ano-alvo: até setembro é o ano corrente, de outubro em diante o seguinte (relógio de Brasília)', () => {
  assert.equal(anoAlvo(new Date('2026-12-13T12:00:00Z')), 2027);
  assert.equal(anoAlvo(new Date('2027-01-10T12:00:00Z')), 2027);
  assert.equal(anoAlvo(new Date('2027-09-30T12:00:00Z')), 2027);
  assert.equal(anoAlvo(new Date('2027-10-01T12:00:00Z')), 2028);
  // 30/09 às 22h em Brasília já é 01/10 em UTC: vale Brasília
  assert.equal(anoAlvo(new Date('2027-10-01T01:00:00Z')), 2027);
});

test('o ano chinês de 2027 começa na noite de 3 de fevereiro em Brasília (já é dia 4 na China)', () => {
  const i = inicioDoAnoChines(2027);
  assert.equal(i.dia, 3);
  assert.equal(i.mes, 2);
  assert.match(i.hora, /^22h4\d$/);
  assert.match(i.texto, /^3 de fevereiro, às 22h4\d \(horário de Brasília\)$/);
  assert.equal(inicioDoAnoChines(2028).dia, 4);
});

test('perfil de teste: Ano Pessoal, meses, Cabra de Fogo e as relações com o mapa', () => {
  const d = dadosDoAno(PERFIL);
  assert.equal(d.numerologia.anoPessoal, 8);
  assert.deepEqual(d.numerologia.meses.map((m) => m.numero), [9, 1, 11, 3, 4, 5, 6, 7, 8, 9, 1, 2]);
  assert.equal(d.numerologia.meses[11].aniversario, true);
  assert.ok(d.numerologia.meses.every((m) => m.titulo && m.contexto));

  assert.equal(d.bazi.diaMestre.nome, 'Metal Yin');
  assert.equal(d.bazi.pilar.apelido, 'Cabra de Fogo');
  assert.equal(d.bazi.pilar.oAnimal, 'a Cabra');
  assert.equal(d.bazi.deus.chave, 'seteMatancas');
  assert.equal(d.bazi.deusOculto.chave, 'recursoIndireto');
  assert.equal(d.bazi.combinaDiaMestre, null);
  assert.equal(d.bazi.florDePessego, false);
  const rel = Object.fromEntries(d.bazi.relacoes.map((r) => [r.pilar, r.tipos.map((t) => t.tipo)]));
  assert.deepEqual(rel, { ano: ['punicao'], mes: ['dano'], dia: [], hora: ['trio'] });
  const trio = d.bazi.relacoes.find((r) => r.pilar === 'hora').tipos[0];
  assert.equal(trio.elemento, 'Madeira');
  assert.match(trio.proDM, /dinheiro/);
  // janeiro ainda é o Cavalo de Fogo, que é a Flor de Pêssego dela
  assert.equal(d.bazi.janeiro.apelido, 'Cavalo de Fogo');
  assert.equal(d.bazi.janeiro.deus, 'Oficial Direto');
  assert.equal(d.bazi.janeiro.florDePessego, true);
});

test('sem hora: o pilar da hora fica de fora e a IA é avisada', () => {
  const d = dadosDoAno({ ...PERFIL, hora: null });
  assert.equal(d.bazi.temHora, false);
  assert.ok(!d.bazi.relacoes.some((r) => r.pilar === 'hora'));
  assert.match(blocoDoAnoParaIA(d), /Sem hora de nascimento: o pilar da hora não existe/);
});

test('combinação de troncos e o ano do próprio animal aparecem quando existem', () => {
  // Ren (Água Yang) combina com o Ding de 2027; 1991 é ano da Cabra
  const ren = dadosDoAno({ dataNascimento: '1991-03-03', hora: null, ano: 2027 });
  assert.equal(ren.bazi.relacoes[0].mesmoAnimal, true);
  const algumRen = Array.from({ length: 60 }, (_, i) => {
    const dia = new Date(Date.UTC(1990, 0, 1 + i)).toISOString().slice(0, 10);
    return dadosDoAno({ dataNascimento: dia, hora: null, ano: 2027 });
  }).find((d) => d.bazi.diaMestre.pinyin === 'Ren');
  assert.ok(algumRen.bazi.combinaDiaMestre);
  assert.equal(algumRen.bazi.combinaDiaMestre.elemento, 'Madeira');
  assert.match(blocoDoAnoParaIA(algumRen), /Combinação de troncos/);
});

test('força do Day Master só muda a leitura quando faz diferença', () => {
  assert.equal(forcaNoAno('equilibrado', 'seteMatancas'), null);
  assert.equal(forcaNoAno('forte', 'seteMatancas'), FORCA_NO_ANO.forteComPeso);
  assert.equal(forcaNoAno('fraco', 'riquezaDireta'), FORCA_NO_ANO.fracoComPeso);
  assert.equal(forcaNoAno('fraco', 'recursoDireto'), FORCA_NO_ANO.fracoComApoio);
  assert.equal(forcaNoAno('forte', 'amigo'), FORCA_NO_ANO.forteComApoio);
});

test('os 10 Deuses têm texto de ano completo', () => {
  assert.deepEqual(Object.keys(DEUS_DO_ANO).sort(), Object.keys(DEZ_DEUSES).sort());
  for (const [k, v] of Object.entries(DEUS_DO_ANO)) {
    for (const campo of ['curto', 'clima', 'bemUsado', 'cuidado']) assert.ok(v[campo], `${k}.${campo}`);
  }
});

test('meta e rótulo do mês: o que a seção guarda pra desenhar sem recalcular', () => {
  const meta = metaDoAno(dadosDoAno(PERFIL));
  assert.equal(meta.ano, 2027);
  assert.equal(meta.anoPessoal, 8);
  assert.equal(meta.pilar, 'Cabra de Fogo');
  assert.equal(meta.meses.length, 12);
  assert.equal(rotuloDoMes(meta.meses[0]), 'Janeiro · Mês 9, fechamento');
});

test('o bloco da IA passa nas regras do Manual em 3 mil mapas (com e sem hora, 2027 e 2028)', () => {
  const ruins = [];
  for (let i = 0; i < 1500; i++) {
    const dia = new Date(Date.UTC(1950, 0, 1) + i * 13 * 86400000).toISOString().slice(0, 10);
    for (const [hora, ano] of [[null, 2027], [`${String(i % 24).padStart(2, '0')}:${String((i * 7) % 60).padStart(2, '0')}`, 2028]]) {
      const b = blocoDoAnoParaIA(dadosDoAno({ dataNascimento: dia, hora, tz: 'America/Sao_Paulo', lon: -46.6, ano }));
      const p = [...problemasDeEstiloManual(b), ...acharContrastes(b).map(() => 'contraste')];
      if (b.includes('—')) p.push('travessão');
      if (p.length) ruins.push(`${dia} ${hora} ${ano}: ${p.join(', ')}`);
    }
  }
  assert.deepEqual(ruins.slice(0, 5), []);
});

test('data inválida devolve null', () => {
  assert.equal(dadosDoAno({ dataNascimento: '21/12/1994', ano: 2027 }), null);
  assert.equal(dadosDoAno({ dataNascimento: '1994-12-21', ano: '2027' }), null);
  assert.equal(blocoDoAnoParaIA(null), '');
});

// ── A seção no Manual ────────────────────────────────────────────────────────

const RESPOSTA_IA = {
  frase: '2027 pede posição: preço, prazo e assinatura.',
  ano: 'Texto do ano.\n\nSegundo parágrafo.',
  mapa: 'Texto do mapa.',
  meses: Array.from({ length: 12 }, (_, i) => ({ mes: 12 - i, texto: `Texto do mês ${12 - i}.` })),
  praticas: ['Prática um.', 'Prática dois.', 'Prática três.', 'Prática quatro.'],
};

async function comIAFalsa(resposta, fn) {
  const antes = { fetch: globalThis.fetch, key: process.env.ANTHROPIC_API_KEY };
  process.env.ANTHROPIC_API_KEY = 'teste';
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ content: [{ text: JSON.stringify(resposta) }] }) });
  try { return await fn(); } finally {
    globalThis.fetch = antes.fetch;
    if (antes.key === undefined) delete process.env.ANTHROPIC_API_KEY; else process.env.ANTHROPIC_API_KEY = antes.key;
  }
}

const LINHA = {
  nome: 'Mariana Souza', data_nascimento: '1994-12-21', hora_nascimento: '07:25', longitude: -40.31,
  fuso_iana: 'America/Sao_Paulo', signo: 'Sagitário', numero_vida: 11, objetivo_principal: 'Amor e Relacionamentos',
};

test('gerarSeuAnoIA: ordena os meses, corta em 3 práticas e guarda a meta', async () => {
  const ctx = buildSeuAnoCtx(LINHA, new Date('2026-12-13T12:00:00Z'));
  assert.equal(ctx.firstName, 'Mariana');
  assert.equal(ctx.dados.ano, 2027);
  const r = await comIAFalsa(RESPOSTA_IA, () => ia.gerarSeuAnoIA(ctx));
  assert.deepEqual(r.meses.map((m) => m.mes), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  assert.equal(r.meses[0].texto, 'Texto do mês 1.');
  assert.equal(r.praticas.length, 3);
  assert.equal(r.meta.ano, 2027);
  assert.equal(r.meta.pilar, 'Cabra de Fogo');
});

test('gerarSeuAnoIA: resposta sem os 12 meses ou sem o texto do ano = null (não salva)', async () => {
  const ctx = buildSeuAnoCtx(LINHA, new Date('2026-12-13T12:00:00Z'));
  assert.equal(await comIAFalsa({ ...RESPOSTA_IA, meses: RESPOSTA_IA.meses.slice(0, 11) }, () => ia.gerarSeuAnoIA(ctx)), null);
  assert.equal(await comIAFalsa({ ...RESPOSTA_IA, ano: '' }, () => ia.gerarSeuAnoIA(ctx)), null);
  assert.equal(await ia.gerarSeuAnoIA({ ...ctx, dados: null }), null);
});

test('secaoSeuAno: monta a seção a partir do salvo; o que veio quebrado some', async () => {
  const ctx = buildSeuAnoCtx(LINHA, new Date('2026-12-13T12:00:00Z'));
  const salvo = JSON.stringify(await comIAFalsa(RESPOSTA_IA, () => ia.gerarSeuAnoIA(ctx)));
  const s = secaoSeuAno(salvo);
  assert.equal(s.type, 'ano');
  assert.equal(s.title.trim(), 'Seu 2027');
  assert.equal(s.blocos[0].titulo, 'O ano: Ano Pessoal 8 e Cabra de Fogo');
  assert.equal(s.blocos[1].titulo, 'Onde a Cabra toca o seu mapa');
  assert.equal(s.meses[0].rotulo, 'Janeiro · Mês 9, fechamento');
  assert.equal(s.meses.length, 12);
  assert.equal(capituloDaSecao(s), 'pratica');
  assert.equal(destaqueDaSecao(s), RESPOSTA_IA.frase);
  assert.equal(secaoSeuAno(null), null);
  assert.equal(secaoSeuAno('{quebrado'), null);
  assert.equal(secaoSeuAno(JSON.stringify({ ...JSON.parse(salvo), meta: null })), null);
});

test('no Manual: entra no capítulo Prática, antes do Plano de 7 dias; preparando enquanto gera; sem nada, some', async () => {
  const ctx = buildSeuAnoCtx(LINHA, new Date('2026-12-13T12:00:00Z'));
  const salvo = JSON.stringify(await comIAFalsa(RESPOSTA_IA, () => ia.gerarSeuAnoIA(ctx)));
  const base = { nome: 'Mariana Souza', signo: 'Sagitário', numeroVida: 11, dataNascimentoISO: '1994-12-21' };
  const titulos = (man) => agruparEmCapitulos(man.sections).find((c) => c.id === 'pratica').secoes.map((x) => x.titulo);

  const pronto = titulos(generateManual({ ...base, seuAnoGerado: salvo }));
  assert.equal(pronto[0], 'Seu 2027');
  assert.equal(pronto[1], 'Plano de 7 dias');

  const gerando = generateManual({ ...base, pendingFields: new Set(['seu_ano_gerado']) }).sections.find((x) => /Seu \d{4}/.test(x.title || ''));
  assert.equal(gerando.type, 'preparando');
  assert.equal(capituloDaSecao(gerando), 'pratica');

  assert.ok(!generateManual(base).sections.some((x) => /Seu \d{4}/.test(x.title || '')));
});

test('seuAnoPendente: só gera com a coluna existindo e vazia (sem a migração 0044, nunca)', async () => {
  const fake = (resultado) => ({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => resultado }) }) }) });
  assert.equal(await seuAnoPendente(fake({ data: { seu_ano_gerado: null }, error: null }), 'x'), true);
  assert.equal(await seuAnoPendente(fake({ data: { seu_ano_gerado: '{"a":1}' }, error: null }), 'x'), false);
  assert.equal(await seuAnoPendente(fake({ data: null, error: { message: 'column analises.seu_ano_gerado does not exist' } }), 'x'), false);
});

// ── "para" por extenso (revisão de dez/2026) ─────────────────────────────────

const CONTRACAO = /(?<![a-zA-Zà-úÀ-Ú])(pras?|pros?)(?![a-zA-Zà-úÀ-Ú-])/i;
/** Texto sem o que está entre aspas (frase proibida citada nas regras). */
const foraDeAspas = (t) => String(t).replace(/"[^"\n]*"|“[^”\n]*”/g, '""');

test('semPra: pra/pras/pro/pros por extenso, com a maiúscula do começo', () => {
  assert.equal(semPra('Volte pra casa e pros vínculos.'), 'Volte para casa e para os vínculos.');
  assert.equal(semPra('Pra hoje: pro trabalho, pras contas.'), 'Para hoje: para o trabalho, para as contas.');
  // palavra que só começa igual fica
  assert.equal(semPra('praticar, prazo, prova, próximo, pró-ativo, compra'), 'praticar, prazo, prova, próximo, pró-ativo, compra');
  assert.equal(semPraForaDeAspas('proibido "você veio pra" e vale pra tudo'), 'proibido "você veio pra" e vale para tudo');
});

test('o bloco da IA sai sem "pra" em 3 mil mapas (as tabelas de fora usam, a seção não)', () => {
  const com = [];
  for (let i = 0; i < 1500 && com.length < 5; i++) {
    const dia = new Date(Date.UTC(1950, 0, 1) + i * 13 * 86400000).toISOString().slice(0, 10);
    for (const [hora, ano] of [[null, 2027], ['07:30', 2028]]) {
      const b = blocoDoAnoParaIA(dadosDoAno({ dataNascimento: dia, hora, tz: 'America/Sao_Paulo', lon: -46.6, ano }));
      const linha = b.split('\n').find((l) => CONTRACAO.test(l));
      if (linha) com.push(`${dia} ${ano}: ${linha.slice(0, 120)}`);
    }
  }
  assert.deepEqual(com, []);
});

async function capturarPergunta(ctx) {
  const antes = { fetch: globalThis.fetch, key: process.env.ANTHROPIC_API_KEY };
  process.env.ANTHROPIC_API_KEY = 'teste';
  let corpo;
  globalThis.fetch = async (_url, opts) => {
    corpo = JSON.parse(opts.body);
    return { ok: true, json: async () => ({ content: [{ text: JSON.stringify(RESPOSTA_IA) }] }) };
  };
  try { await ia.gerarSeuAnoIA(ctx); } finally {
    globalThis.fetch = antes.fetch;
    if (antes.key === undefined) delete process.env.ANTHROPIC_API_KEY; else process.env.ANTHROPIC_API_KEY = antes.key;
  }
  const system = typeof corpo.system === 'string' ? corpo.system : corpo.system.map((b) => b.text).join('\n');
  const user = corpo.messages.map((m) => (typeof m.content === 'string' ? m.content : m.content.map((c) => c.text).join('\n'))).join('\n');
  return { system, user };
}

test('a pergunta pede "para" por extenso; os dados e a instrução da seção não usam "pra"', async () => {
  // O system leva as regras gerais do Manual iguais às outras seções (com "pra"
  // no texto corrido); o texto próprio da seção, antes delas, não usa.
  for (const linha of [LINHA, { ...LINHA, nome: 'Rafael Lima', data_nascimento: '1985-06-12', hora_nascimento: null, longitude: -43.2 }]) {
    const { system, user } = await capturarPergunta(buildSeuAnoCtx(linha, new Date('2026-12-13T12:00:00Z')));
    assert.match(system, /Escreva sempre "para" por extenso: nunca "pra"/);
    const proprio = system.slice(0, system.indexOf('REGRA DE GÊNERO'));
    assert.ok(proprio.length > 1000);
    assert.ok(!CONTRACAO.test(foraDeAspas(proprio)));
    assert.ok(!CONTRACAO.test(foraDeAspas(user)), foraDeAspas(user).match(CONTRACAO)?.input?.slice(0, 80));
  }
});

test('o que a IA escrever com "pra" é salvo com "para"', async () => {
  const ctx = buildSeuAnoCtx(LINHA, new Date('2026-12-13T12:00:00Z'));
  const comPra = {
    ...RESPOSTA_IA,
    frase: 'Um ano pra ocupar o seu lugar.',
    ano: 'Pra começar, volte pros números.',
    meses: RESPOSTA_IA.meses.map((m) => ({ ...m, texto: `Separe uma tarde pra revisar o mês ${m.mes}.` })),
    praticas: ['Ligue pras pessoas certas.', 'Anote pro mês seguinte.', 'Guarde pra reserva.'],
  };
  const r = await comIAFalsa(comPra, () => ia.gerarSeuAnoIA(ctx));
  const tudo = [r.frase, r.ano, r.mapa, ...r.meses.map((m) => m.texto), ...r.praticas].join('\n');
  assert.ok(!CONTRACAO.test(tudo), tudo);
  assert.equal(r.frase, 'Um ano para ocupar o seu lugar.');
  assert.equal(r.ano, 'Para começar, volte para os números.');
  assert.equal(r.praticas[0], 'Ligue para as pessoas certas.');
});

test('pelo menos 3 meses ligados ao objetivo, sem forçar; sem objetivo, a regra some', async () => {
  const { user } = await capturarPergunta(buildSeuAnoCtx(LINHA, new Date('2026-12-13T12:00:00Z')));
  assert.match(user, /Pelo menos 3 dos 12 meses ligam a prática ao objetivo principal da pessoa \(Amor e Relacionamentos\)/);
  assert.match(user, /nos outros, não force a ligação/);
  const sem = await capturarPergunta(buildSeuAnoCtx({ ...LINHA, objetivo_principal: '' }, new Date('2026-12-13T12:00:00Z')));
  assert.doesNotMatch(sem.user, /Pelo menos 3 dos 12 meses/);
});
