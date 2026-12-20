// Testes de lib/tarotTiragens.js — npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TIRAGENS, TEMAS_TIRAGEM, INCLINACAO_SIMNAO, textoDaPosicao, tirarLeitura, ctaDaTiragem, CTA_TIRAGEM_TEXTO,
  REGENTE_ARCANO, ELEMENTO_ARCANO, PESO_SINTESE, ELEMENTO_SINTESE, RELACAO_SINTESE, FECHO_SINTESE, sinteseDaLeitura,
} from '../lib/tarotTiragens.js';
import { ARCANOS_MAIORES } from '../lib/tarot.js';
import { problemasDoTexto } from '../lib/socialEditorial.js';
import { problemasDeEstiloManual } from '../lib/manualEstilo.js';

const HEDGE_TENDE = /\btend(e|em) a\b/i;
const GENERO = /\bvocê (mesma|mesmo)\b/i;
const TRAVESSAO = /[–—]/;
const CONTRASTE_ADICIONAL = [
  { nome: 'em vez de', re: /em vez de/i },
  { nome: ', não do', re: /,\s*não do\b/i },
  { nome: ', não da', re: /,\s*não da\b/i },
  { nome: ', não só', re: /,\s*não só\b/i },
  { nome: 'não o que', re: /não o que\b/i },
];
const COSTURA_RUIM = /:\s+[A-ZÀ-Ú]/;

function semProblemas(texto, contexto) {
  assert.deepEqual(problemasDoTexto(texto), [], `${contexto}: problemasDoTexto`);
  assert.deepEqual(problemasDeEstiloManual(texto), [], `${contexto}: problemasDeEstiloManual`);
  assert.doesNotMatch(texto, TRAVESSAO, `${contexto}: travessão`);
  assert.doesNotMatch(texto, HEDGE_TENDE, `${contexto}: hedge "tende a"`);
  assert.doesNotMatch(texto, GENERO, `${contexto}: marca gênero "você mesma/mesmo"`);
  for (const c of CONTRASTE_ADICIONAL) assert.doesNotMatch(texto, c.re, `${contexto}: contraste "${c.nome}"`);
}

test('TIRAGENS: 4 tipos, com o número de posições certo', () => {
  assert.equal(Object.keys(TIRAGENS).length, 4);
  assert.equal(TIRAGENS.simnao.posicoes.length, 1);
  assert.equal(TIRAGENS.tema.posicoes.length, 3);
  assert.equal(TIRAGENS.decisao.posicoes.length, 4);
  assert.equal(TIRAGENS.relacionamento.posicoes.length, 4);
});

test('TEMAS_TIRAGEM: amor, trabalhoDinheiro, voce', () => {
  assert.deepEqual(TEMAS_TIRAGEM, ['amor', 'trabalhoDinheiro', 'voce']);
});

test('INCLINACAO_SIMNAO: as 22 cartas, só sim/não/depende', () => {
  assert.equal(Object.keys(INCLINACAO_SIMNAO).length, 22);
  for (const lean of Object.values(INCLINACAO_SIMNAO)) assert.ok(['sim', 'nao', 'depende'].includes(lean));
});

test('REGENTE_ARCANO / ELEMENTO_ARCANO: as 22 cartas, elemento derivado do regente bate', () => {
  assert.equal(Object.keys(REGENTE_ARCANO).length, 22);
  assert.equal(Object.keys(ELEMENTO_ARCANO).length, 22);
  const ELEMENTO_DO_SIGNO = {
    Áries: 'fogo', Leão: 'fogo', Sagitário: 'fogo',
    Touro: 'terra', Virgem: 'terra', Capricórnio: 'terra',
    Gêmeos: 'ar', Libra: 'ar', Aquário: 'ar',
    Câncer: 'agua', Escorpião: 'agua', Peixes: 'agua',
  };
  const ELEMENTO_DO_PLANETA = { Mercúrio: 'ar', Lua: 'agua', Vênus: 'terra', Júpiter: 'fogo', Marte: 'fogo', Sol: 'fogo' };
  const ELEMENTO_PURO = { Ar: 'ar', Água: 'agua', Fogo: 'fogo', Terra: 'terra' };
  for (const [id, regente] of Object.entries(REGENTE_ARCANO)) {
    const esperado = regente.tipo === 'signo' ? ELEMENTO_DO_SIGNO[regente.nome]
      : regente.tipo === 'planeta' ? ELEMENTO_DO_PLANETA[regente.nome]
      : ELEMENTO_PURO[regente.nome];
    assert.ok(esperado, `${id}: regente "${regente.nome}" (${regente.tipo}) sem elemento mapeado no teste`);
    assert.equal(ELEMENTO_ARCANO[id], esperado, `${id}: ${ARCANOS_MAIORES[id].nome}`);
  }
  for (const el of Object.values(ELEMENTO_ARCANO)) assert.ok(['fogo', 'agua', 'ar', 'terra'].includes(el));
});

test('textoDaPosicao: usa o significado certo (upright x invertida) e muda por posição', () => {
  const upright = textoDaPosicao(1, false, 'situacao');
  const invertida = textoDaPosicao(1, true, 'situacao');
  assert.ok(upright.toLowerCase().includes(ARCANOS_MAIORES[1].significado.toLowerCase()));
  assert.ok(invertida.toLowerCase().includes(ARCANOS_MAIORES[1].significadoInvertido.toLowerCase()));
  assert.notEqual(upright, invertida);
  const comoConselho = textoDaPosicao(1, false, 'conselho');
  assert.notEqual(upright, comoConselho, 'posições diferentes dão textos diferentes pra mesma carta');
});

test('textoDaPosicao: sem a costura "Rótulo: Maiúscula" (dois pontos seguidos de maiúscula)', () => {
  for (const carta of ARCANOS_MAIORES) {
    for (const invertida of [false, true]) {
      for (const tipo of Object.keys(TIRAGENS)) {
        for (const pos of TIRAGENS[tipo].posicoes) {
          if (pos.id === 'inclinacao') continue; // não usa dois-pontos
          const texto = textoDaPosicao(carta.id, invertida, pos.id);
          assert.doesNotMatch(texto, COSTURA_RUIM, `${carta.nome} ${invertida ? 'invertida' : ''} / ${pos.id}: ${texto}`);
        }
      }
    }
  }
});

test('textoDaPosicao: inclinação nomeia o lado certo (sim/não/depende)', () => {
  for (const [id, lean] of Object.entries(INCLINACAO_SIMNAO)) {
    const texto = textoDaPosicao(Number(id), false, 'inclinacao');
    if (lean === 'sim') assert.match(texto, /inclina para o sim/);
    if (lean === 'nao') assert.match(texto, /inclina para o não/);
    if (lean === 'depende') assert.match(texto, /mais clareza/);
  }
});

test('tirarLeitura: sorteia o número certo de cartas, sem repetir, com posição, elemento e texto', () => {
  for (const tipo of Object.keys(TIRAGENS)) {
    const tema = tipo === 'tema' ? 'amor' : null;
    const leitura = tirarLeitura(tipo, { tema });
    assert.equal(leitura.tipo, tipo);
    assert.equal(leitura.tema, tema);
    assert.ok(leitura.dia);
    assert.equal(leitura.cartas.length, TIRAGENS[tipo].posicoes.length);
    const ids = leitura.cartas.map((c) => c.id);
    assert.equal(new Set(ids).size, ids.length, 'sem carta repetida na mesma tiragem');
    for (const c of leitura.cartas) {
      assert.ok(c.nome);
      assert.ok(c.imagem.startsWith('/tarot/1909/'));
      assert.ok(c.texto.length > 10);
      assert.equal(typeof c.invertida, 'boolean');
      assert.equal(c.naipe, null, 'Arcano Maior não tem naipe (fase 3 trará Menores com naipe)');
      assert.ok(['fogo', 'agua', 'ar', 'terra'].includes(c.elemento));
    }
  }
});

test('tirarLeitura: tipo desconhecido devolve null', () => {
  assert.equal(tirarLeitura('nao-existe'), null);
});

test('ctaDaTiragem: ligado ao tema certo pra "tema", fixo pros outros 3 tipos', () => {
  assert.equal(ctaDaTiragem('tema', 'amor'), CTA_TIRAGEM_TEXTO.tema_amor);
  assert.equal(ctaDaTiragem('tema', 'trabalhoDinheiro'), CTA_TIRAGEM_TEXTO.tema_trabalhoDinheiro);
  assert.equal(ctaDaTiragem('tema', 'voce'), CTA_TIRAGEM_TEXTO.tema_voce);
  assert.equal(ctaDaTiragem('simnao'), CTA_TIRAGEM_TEXTO.simnao);
  assert.equal(ctaDaTiragem('decisao'), CTA_TIRAGEM_TEXTO.decisao);
  assert.equal(ctaDaTiragem('relacionamento'), CTA_TIRAGEM_TEXTO.relacionamento);
});

test('sinteseDaLeitura: null pro Sim ou não (1 carta, sem "juntas" pra sintetizar)', () => {
  const leitura = tirarLeitura('simnao');
  assert.equal(sinteseDaLeitura(leitura), null);
});

test('sinteseDaLeitura: 3 a 4 linhas nas tiragens de mais de 1 carta, peso sempre "só Maiores" (sem a fase 3 ainda)', () => {
  for (const tipo of ['tema', 'decisao', 'relacionamento']) {
    const tema = tipo === 'tema' ? 'amor' : null;
    const leitura = tirarLeitura(tipo, { tema });
    const sintese = sinteseDaLeitura(leitura);
    assert.ok(Array.isArray(sintese));
    assert.ok(sintese.length >= 3 && sintese.length <= 4, `${tipo}: ${sintese.length} linhas`);
    assert.match(sintese[0], /Arcanos Maiores/);
  }
});

test('sinteseDaLeitura: elemento dominante usa o tema certo (amor no Relacionamento, escolhido em "3 cartas", genérico na Decisão)', () => {
  // Monta leituras fixas (sem sorteio) pra forçar um elemento dominante conhecido.
  const cartaPorElemento = { fogo: 4, agua: 2, ar: 0, terra: 3 };
  function leituraFixa(tipo, tema, idsPorPosicao) {
    const cartas = TIRAGENS[tipo].posicoes.map((pos, i) => {
      const id = idsPorPosicao[i];
      const carta = ARCANOS_MAIORES[id];
      return { posicaoId: pos.id, id, nome: carta.nome, naipe: null, elemento: ELEMENTO_ARCANO[id], texto: 'x' };
    });
    return { tipo, tema, dia: 'x', cartas };
  }
  const idsFogo = [cartaPorElemento.fogo, cartaPorElemento.fogo, cartaPorElemento.fogo];
  for (const [tema, chaveEsperada] of [['amor', 'amor'], ['trabalhoDinheiro', 'trabalhoDinheiro'], ['voce', 'voce']]) {
    const sintese = sinteseDaLeitura(leituraFixa('tema', tema, idsFogo));
    assert.equal(sintese[1], ELEMENTO_SINTESE.fogo[chaveEsperada]);
  }
  const relLeitura = leituraFixa('relacionamento', null, [cartaPorElemento.fogo, cartaPorElemento.fogo, cartaPorElemento.fogo, cartaPorElemento.fogo]);
  assert.equal(sinteseDaLeitura(relLeitura)[1], ELEMENTO_SINTESE.fogo.amor, 'Relacionamento sempre usa o sabor "amor"');
  const decLeitura = leituraFixa('decisao', null, [cartaPorElemento.fogo, cartaPorElemento.fogo, cartaPorElemento.fogo, cartaPorElemento.fogo]);
  assert.equal(sinteseDaLeitura(decLeitura)[1], ELEMENTO_SINTESE.fogo.generico, 'Decisão ainda não tem seletor de tema (fase 3)');
});

test('sinteseDaLeitura: relação entre posições (mesmo elemento, completam, desafiam)', () => {
  // Só p1/p2 (o par comparado por tipo) importam pro resultado; as outras
  // posições recebem qualquer carta (não entram na comparação).
  const PARES = { tema: ['situacao', 'conselho'], relacionamento: ['voce', 'outra_pessoa'], decisao: ['caminho_a_abre', 'caminho_b_abre'] };
  function leituraFixa(tipo, idA, idB) {
    const [p1, p2] = PARES[tipo];
    const cartas = TIRAGENS[tipo].posicoes.map((pos) => {
      const id = pos.id === p1 ? idA : pos.id === p2 ? idB : 5; // 5 = O Hierofante, carta neutra de preenchimento
      const carta = ARCANOS_MAIORES[id];
      return { posicaoId: pos.id, id, nome: carta.nome, naipe: null, elemento: ELEMENTO_ARCANO[id], texto: 'x' };
    });
    return { tipo, tema: null, dia: 'x', cartas };
  }
  // O Mago (1, ar) x A Justiça (11, ar): mesmo elemento.
  const mesmo = sinteseDaLeitura(leituraFixa('tema', 1, 11));
  assert.equal(mesmo[2], RELACAO_SINTESE.tema.mesmo('Ar'));
  // O Imperador (4, fogo) x O Mago (1, ar): mesma polaridade (ativo) = completam.
  const completam = sinteseDaLeitura(leituraFixa('tema', 4, 1));
  assert.equal(completam[2], RELACAO_SINTESE.tema.completam('Fogo', 'Ar'));
  // O Imperador (4, fogo) x A Sacerdotisa (2, água): polaridades diferentes = desafiam.
  const desafiam = sinteseDaLeitura(leituraFixa('tema', 4, 2));
  assert.equal(desafiam[2], RELACAO_SINTESE.tema.desafiam('Fogo', 'Água'));
});

test('sinteseDaLeitura: fecho retoma o conselho (tema/relacionamento) ou o que cada caminho pede (decisão)', () => {
  const tema = tirarLeitura('tema', { tema: 'amor' });
  const sinteseTema = sinteseDaLeitura(tema);
  const conselho = tema.cartas.find((c) => c.posicaoId === 'conselho');
  assert.equal(sinteseTema.at(-1), FECHO_SINTESE.comConselho(conselho.nome));

  const relacionamento = tirarLeitura('relacionamento');
  const sinteseRel = sinteseDaLeitura(relacionamento);
  const conselhoRel = relacionamento.cartas.find((c) => c.posicaoId === 'conselho');
  assert.equal(sinteseRel.at(-1), FECHO_SINTESE.comConselho(conselhoRel.nome));

  const decisao = tirarLeitura('decisao');
  const sinteseDec = sinteseDaLeitura(decisao);
  const pedeA = decisao.cartas.find((c) => c.posicaoId === 'caminho_a_pede');
  const pedeB = decisao.cartas.find((c) => c.posicaoId === 'caminho_b_pede');
  assert.equal(sinteseDec.at(-1), FECHO_SINTESE.decisao(pedeA.nome, pedeB.nome));
});

test('regras da marca: todo texto de toda posição, pras 22 cartas (upright e invertida), passa no detector', () => {
  for (const carta of ARCANOS_MAIORES) {
    for (const invertida of [false, true]) {
      for (const tipo of Object.keys(TIRAGENS)) {
        for (const pos of TIRAGENS[tipo].posicoes) {
          const texto = textoDaPosicao(carta.id, invertida, pos.id);
          semProblemas(texto, `${carta.nome} ${invertida ? 'invertida' : ''} / ${pos.id}`);
        }
      }
    }
  }
});

test('regras da marca: os convites finais (CTA_TIRAGEM_TEXTO) passam no detector', () => {
  for (const [chave, texto] of Object.entries(CTA_TIRAGEM_TEXTO)) semProblemas(texto, chave);
});

test('regras da marca: peso, elemento, relação e fecho da síntese passam no detector', () => {
  for (const [chave, texto] of Object.entries(PESO_SINTESE)) semProblemas(texto.replace('{n}', '3'), `peso.${chave}`);
  for (const [el, temas] of Object.entries(ELEMENTO_SINTESE)) {
    for (const [tema, texto] of Object.entries(temas)) semProblemas(texto, `elemento.${el}.${tema}`);
  }
  for (const [tipo, fns] of Object.entries(RELACAO_SINTESE)) {
    semProblemas(fns.mesmo('Fogo'), `relacao.${tipo}.mesmo`);
    semProblemas(fns.completam('Fogo', 'Terra'), `relacao.${tipo}.completam`);
    semProblemas(fns.desafiam('Fogo', 'Água'), `relacao.${tipo}.desafiam`);
  }
  semProblemas(FECHO_SINTESE.comConselho('O Mago'), 'fecho.comConselho');
  semProblemas(FECHO_SINTESE.decisao('O Mago', 'A Torre'), 'fecho.decisao');
});
