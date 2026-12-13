// O bloco dos outros sistemas no Amor e no Dinheiro do Manual
// (lib/manualCruzadoFoco.js, dez/2026, Fase 1 item 3).

import test from 'node:test';
import assert from 'node:assert/strict';
import { focoAmor, focoDinheiro, linhaFlor, focosDaSecao, LINHA_HD_AMOR, FLOR_NO_PILAR } from '../lib/manualCruzadoFoco.js';
import { dadosCruzados, blocoCruzadoParaIA, FOCO_CRUZADO } from '../lib/manualCruzado.js';
import { cruzadoDaLinha } from '../lib/manualCruzadoServidor.js';
import { calcularHumanDesign } from '../lib/humanDesign.js';
import { calcularPsicomatriz } from '../lib/psicomatriz.js';
import { CASAS } from '../lib/psicomatrizTextos.js';
import { ANO_TEMA } from '../lib/transitos12meses.js';
import { DIA_MESTRE, ANIMAIS } from '../lib/baziTextos.js';
import { RAMOS } from '../lib/bazi.js';
import { acharContrastes, problemasDeEstiloManual } from '../lib/manualEstilo.js';
import * as ia from '../lib/ia.js';
import * as mg from '../lib/manualgenerator.js';

const PESSOA = { dataNascimento: '1994-12-21', hora: '07:25', tz: 'America/Sao_Paulo', lon: -40.3 };

test('dadosCruzados devolve os índices do BaZi (sem texto) pro foco do Amor', () => {
  const d = dadosCruzados(PESSOA);
  assert.equal(typeof d.bazi.diaMestre, 'number');
  for (const p of ['ano', 'mes', 'dia', 'hora']) assert.equal(typeof d.bazi.ramos[p], 'number', p);
  assert.equal(dadosCruzados({ ...PESSOA, hora: null }).bazi.ramos.hora, null);
});

test('linhaFlor: no pilar, em mais de um, fora do mapa, sem hora', () => {
  // Ramo do dia = Rato (0), trio da Água: Flor de Pêssego = Galo (9).
  assert.match(linhaFlor({ ano: 9, mes: 2, dia: 0, hora: 4 }), /ramo do Galo.*aparece no pilar do ano\. Magnetismo e charme de nascença, visível na primeira impressão/);
  assert.match(linhaFlor({ ano: 1, mes: 9, dia: 0, hora: 4 }), /pilar do mês\. .*ambiente de trabalho/);
  assert.match(linhaFlor({ ano: 1, mes: 2, dia: 0, hora: 9 }), /pilar da hora\. .*maturidade/);
  assert.match(linhaFlor({ ano: 9, mes: 9, dia: 0, hora: 4 }), /aparece nos pilares do ano e do mês\. Magnetismo forte/);
  assert.match(linhaFlor({ ano: 1, mes: 2, dia: 0, hora: 4 }), /fora dos pilares do mapa\. A conexão nasce mais da convivência/);
  const semHora = linhaFlor({ ano: 1, mes: 2, dia: 0, hora: null });
  assert.match(semHora, /sem a hora de nascimento, o pilar da hora não entra/);
  assert.doesNotMatch(semHora, /convivência/);
  // Os 4 trios: Madeira → Rato, Fogo → Coelho, Metal → Cavalo.
  assert.match(linhaFlor({ ano: 1, mes: 2, dia: 3, hora: 4 }), /ramo do Rato/);
  assert.match(linhaFlor({ ano: 1, mes: 2, dia: 6, hora: 4 }), /ramo do Coelho/);
  assert.match(linhaFlor({ ano: 1, mes: 2, dia: 9, hora: 4 }), /ramo do Cavalo/);
});

test('focoAmor: elemento no amor, palácio do cônjuge, Flor de Pêssego e, com hora, o Perfil', () => {
  const hd = calcularHumanDesign('1994-12-21', '07:25', -2);
  const d = dadosCruzados({ ...PESSOA, hd });
  const linhas = focoAmor(d);
  assert.equal(linhas.length, 4);
  assert.ok(linhas[0].includes(DIA_MESTRE[d.bazi.diaMestre].amor), 'amor do Day Master');
  assert.ok(linhas[1].includes(ANIMAIS[d.bazi.ramos.dia].intimo), 'vida íntima do animal do dia');
  assert.ok(linhas[1].includes(RAMOS[d.bazi.ramos.dia].animal));
  assert.match(linhas[2], /^Flor de Pêssego/);
  const [l1, l2] = hd.perfil.split('/');
  assert.equal(linhas[3], `Human Design, Perfil ${hd.perfil}, no amor: ${LINHA_HD_AMOR[l1]} ${LINHA_HD_AMOR[l2]}`);

  const semHora = focoAmor(dadosCruzados({ ...PESSOA, hora: null }));
  assert.equal(semHora.length, 3);
  assert.ok(semHora.every((l) => !l.includes('Human Design')));
  assert.deepEqual(focoAmor(null), []);
});

test('focoDinheiro: linha da Vida material + casas 4, 5 e 6 (pela grade) + Ano Pessoal', () => {
  const pm = calcularPsicomatriz('1994-12-21');
  const linhas = focoDinheiro({ dataNascimento: '1994-12-21', anoPessoal: 5 });
  assert.equal(linhas.length, 5);
  assert.match(linhas[0], /^Psicomatriz \(método moderno de numerologia pela data\), linha da Vida material e dinheiro: /);
  for (const [i, n] of [4, 5, 6].entries()) {
    const q = pm.grade[n] || 0;
    assert.ok(linhas[i + 1].startsWith(`Casa ${n}, ${CASAS[n].titulo} (`), linhas[i + 1]);
    assert.ok(linhas[i + 1].includes(CASAS[n].textos[String(Math.min(q, 5))]), `casa ${n}`);
  }
  assert.equal(linhas[4], `Ano Pessoal 5, o ciclo atual (${ANO_TEMA[5].titulo.toLowerCase()}): ${ANO_TEMA[5].texto}`);
  assert.match(focoDinheiro({ dataNascimento: '1994-12-21', anoPessoal: 11 }).at(-1), /^Ano Pessoal 11, /);
  assert.equal(focoDinheiro({ dataNascimento: '1994-12-21' }).length, 4, 'sem Ano Pessoal, sem a linha');
  assert.deepEqual(focoDinheiro({ dataNascimento: 'x' }), []);
});

test('textos novos nas regras do Manual', () => {
  for (const t of [...Object.values(LINHA_HD_AMOR), ...Object.values(FLOR_NO_PILAR)]) {
    assert.deepEqual(problemasDeEstiloManual(t), [], t);
    assert.deepEqual(acharContrastes(t), [], t);
    assert.doesNotMatch(t, /[—–]/, t);
  }
});

test('cruzadoDaLinha monta os focos (Ano Pessoal da linha); o bloco do Amor e do Dinheiro traz "SÓ PARA ESTA SEÇÃO"', () => {
  const row = { data_nascimento: '1994-12-21', hora_nascimento: '07:25:00', longitude: '-40.3', utc_offset_nascimento: -2, ano_pessoal: 5 };
  const d = cruzadoDaLinha(row);
  assert.deepEqual(d.focos, focosDaSecao(d, { dataNascimento: '1994-12-21', anoPessoal: 5 }));
  const amor = blocoCruzadoParaIA(d, 'amor');
  assert.match(amor, /SÓ PARA ESTA SEÇÃO:\nAstrologia chinesa, o seu elemento por dentro/);
  assert.match(amor, /Human Design, Perfil /);
  assert.match(amor, /Não cite nenhum desses sistemas pelo nome/);
  assert.match(amor, new RegExp(FOCO_CRUZADO.amor.foco.slice(0, 40).replace(/[()]/g, '\\$&')));
  const dinheiro = blocoCruzadoParaIA(d, 'dinheiro');
  assert.match(dinheiro, /SÓ PARA ESTA SEÇÃO:\nPsicomatriz/);
  assert.match(dinheiro, /Ano Pessoal 5, o ciclo atual/);
  assert.match(dinheiro, /nunca chame de milenar nem atribua a Pitágoras/);
  // As outras seções não recebem as linhas a mais.
  for (const secao of ['diagnostico', 'tipoPessoa', 'pontoCego', 'leitura', 'fechamento']) {
    assert.doesNotMatch(blocoCruzadoParaIA(d, secao), /SÓ PARA ESTA SEÇÃO/, secao);
  }
  // No browser (dadosCruzados sem focos) o bloco segue funcionando, sem as linhas.
  assert.doesNotMatch(blocoCruzadoParaIA(dadosCruzados(PESSOA), 'amor'), /SÓ PARA ESTA SEÇÃO/);
  // Sem ano_pessoal na linha, o Dinheiro sai sem o Ano Pessoal.
  assert.doesNotMatch(blocoCruzadoParaIA(cruzadoDaLinha({ ...row, ano_pessoal: null }), 'dinheiro'), /Ano Pessoal \d/);
});

test('blocos do Amor e do Dinheiro nas regras do Manual em 300 mapas (com e sem hora)', () => {
  for (let i = 0; i < 300; i++) {
    const data = new Date(Date.UTC(1955, 0, 1) + i * 61.3 * 86400000).toISOString().slice(0, 10);
    const hora = i % 2 ? `${String(i % 24).padStart(2, '0')}:${String((i * 7) % 60).padStart(2, '0')}` : null;
    const d = cruzadoDaLinha({ data_nascimento: data, hora_nascimento: hora, longitude: -46.6, utc_offset_nascimento: -3, ano_pessoal: (i % 9) + 1 });
    for (const secao of ['amor', 'dinheiro']) {
      const b = blocoCruzadoParaIA(d, secao);
      assert.match(b, /SÓ PARA ESTA SEÇÃO/, `${data} ${secao}`);
      assert.deepEqual(problemasDeEstiloManual(b), [], `${data} ${hora} ${secao}`);
      assert.deepEqual(acharContrastes(b), [], `${data} ${hora} ${secao}`);
      assert.doesNotMatch(b, /—/, `${data} ${secao}: sem travessão`);
      assert.ok(b.length < 5200, `${data} ${secao}: ${b.length} caracteres`);
    }
  }
});

// ── Nas perguntas da IA ──────────────────────────────────────────────────────

async function capturarPergunta(fn) {
  const antes = { fetch: globalThis.fetch, key: process.env.ANTHROPIC_API_KEY };
  let corpo = null;
  process.env.ANTHROPIC_API_KEY = 'teste';
  globalThis.fetch = async (_url, opc) => {
    corpo = JSON.parse(opc.body);
    return { ok: true, json: async () => ({ content: [{ text: '{}' }] }) };
  };
  try { await fn(); } finally {
    globalThis.fetch = antes.fetch;
    if (antes.key === undefined) delete process.env.ANTHROPIC_API_KEY; else process.env.ANTHROPIC_API_KEY = antes.key;
  }
  return corpo?.messages?.[0]?.content || '';
}

test('Amor e Dinheiro: o bloco entra na pergunta (antes do de Júpiter e Saturno); sem __cruzado, como antes', async () => {
  const LINHA = {
    id: 'x', nome: 'Rafael Lima', data_nascimento: '1985-06-12', hora_nascimento: null, longitude: -43.2,
    signo: 'Gêmeos', numero_vida: 5, ano_pessoal: 9, signo_lua: 'Libra', signo_venus: 'Touro', signo_marte: 'Gêmeos',
    objetivo_principal: 'Dinheiro e Abundância', relacao_status: 'Casado', trabalho_status: 'CLT', __resumoAnterior: '',
  };
  const linha = { ...LINHA, __cruzado: cruzadoDaLinha(LINHA) };
  const amor = await capturarPergunta(() => ia.gerarAmorIA(mg.buildAmorCtx(linha)));
  assert.ok(amor.endsWith(blocoCruzadoParaIA(linha.__cruzado, 'amor')));
  const dinheiro = await capturarPergunta(() => ia.gerarDinheiroIA(mg.buildDinheiroCtx(linha)));
  assert.ok(dinheiro.endsWith(blocoCruzadoParaIA(linha.__cruzado, 'dinheiro')));
  assert.match(dinheiro, /Ano Pessoal 9, o ciclo atual/);

  const semCruzado = await capturarPergunta(() => ia.gerarDinheiroIA(mg.buildDinheiroCtx(LINHA)));
  assert.doesNotMatch(semCruzado, /OUTROS SISTEMAS DO MAPA/);
});
