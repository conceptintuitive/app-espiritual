// Testes de lib/tarotTiragens.js — npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TIRAGENS, TEMAS_TIRAGEM, INCLINACAO_SIMNAO, textoDaPosicao, tirarLeitura, cartasHidratadas,
  ctaDaTiragem, CTA_TIRAGEM_TEXTO, REGENTE_ARCANO, ELEMENTO_ARCANO, PESO_SINTESE, ELEMENTO_SINTESE,
  RELACAO_SINTESE, RELACAO_SINTESE_NUMERO, FECHO_SINTESE, reduzParaArcano, sinteseDaLeitura,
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
  { nome: ', não a', re: /,\s*não a\b/i },
  { nome: ', não o', re: /,\s*não o\b/i },
  { nome: ', não sobre', re: /,\s*não sobre\b/i },
  { nome: ', não um', re: /,\s*não um\b/i },
];
const COSTURA_RUIM = /:\s+[A-ZÀ-Ú]/;
const AMEACA = /\bantes que\b|\bsenão\b|\bcaso contrário\b/i;
const ESTA_CARTA = /esta carta/i;
// Só pros 6 campos NOVOS (amor/trabalhoDinheiro/voce/conselho/sombra/essencia)
// — não pra significado/significadoInvertido, que são textos antigos (das
// páginas de cada carta) e não entraram nesta auditoria.
const SAUDE_ADICIONAL = /\besgotamento\b/i;
// Promessa de resultado garantido (achado em produção, dez/2026): "resolve"/
// "basta" como fato, em vez de sugestão.
const PROMESSA_RESULTADO = /\bjá resolve\b|\bjá basta\b/i;

function semProblemas(texto, contexto) {
  assert.deepEqual(problemasDoTexto(texto), [], `${contexto}: problemasDoTexto`);
  assert.deepEqual(problemasDeEstiloManual(texto), [], `${contexto}: problemasDeEstiloManual`);
  assert.doesNotMatch(texto, TRAVESSAO, `${contexto}: travessão`);
  assert.doesNotMatch(texto, HEDGE_TENDE, `${contexto}: hedge "tende a"`);
  assert.doesNotMatch(texto, GENERO, `${contexto}: marca gênero "você mesma/mesmo"`);
  for (const c of CONTRASTE_ADICIONAL) assert.doesNotMatch(texto, c.re, `${contexto}: contraste "${c.nome}"`);
}

/** semProblemas + as regras específicas dos 5 campos novos (amor/trabalhoDinheiro/voce/conselho/sombra). */
function semProblemasCampoNovo(texto, contexto) {
  semProblemas(texto, contexto);
  assert.doesNotMatch(texto, AMEACA, `${contexto}: ameaça implícita`);
  assert.doesNotMatch(texto, ESTA_CARTA, `${contexto}: "esta carta"`);
  assert.doesNotMatch(texto, SAUDE_ADICIONAL, `${contexto}: "esgotamento"`);
  assert.doesNotMatch(texto, PROMESSA_RESULTADO, `${contexto}: promessa de resultado ("já resolve"/"já basta")`);
}

/** Nenhuma fórmula/substring aparece em mais de `max` das 22 cartas, num campo. */
function semRepeticaoDemais(obj, nomeCampo, substrings, max = 3) {
  for (const sub of substrings) {
    const n = Object.values(obj).filter((t) => t.toLowerCase().includes(sub.toLowerCase())).length;
    assert.ok(n <= max, `${nomeCampo}: "${sub}" aparece em ${n}/22 cartas (máx. ${max})`);
  }
}

test('TIRAGENS: 4 tipos, com o número de posições certo', () => {
  assert.equal(Object.keys(TIRAGENS).length, 4);
  assert.equal(TIRAGENS.simnao.posicoes.length, 1);
  assert.equal(TIRAGENS.tema.posicoes.length, 3);
  assert.equal(TIRAGENS.decisao.posicoes.length, 4);
  assert.equal(TIRAGENS.relacionamento.posicoes.length, 4);
  assert.ok(TIRAGENS.tema.temaSelecionavel);
  assert.ok(TIRAGENS.decisao.temaSelecionavel);
  assert.ok(!TIRAGENS.relacionamento.temaSelecionavel);
  assert.ok(!TIRAGENS.simnao.temaSelecionavel);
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

test('ARCANOS_MAIORES: as 22 cartas têm os 5 campos da fase 3 (amor/trabalhoDinheiro/voce/conselho/sombra), todos distintos entre si', () => {
  for (const carta of ARCANOS_MAIORES) {
    for (const campo of ['amor', 'trabalhoDinheiro', 'voce', 'conselho', 'sombra']) {
      assert.ok(typeof carta[campo] === 'string' && carta[campo].length > 10, `${carta.nome}: ${campo}`);
    }
    const valores = [carta.amor, carta.trabalhoDinheiro, carta.voce, carta.conselho, carta.sombra];
    assert.equal(new Set(valores).size, 5, `${carta.nome}: os 5 campos novos devem ser diferentes entre si`);
  }
});

test('regras da marca: os 5 campos novos passam em todas as regras, inclusive ameaça implícita, "esta carta" e "esgotamento"', () => {
  for (const carta of ARCANOS_MAIORES) {
    for (const campo of ['amor', 'trabalhoDinheiro', 'voce', 'conselho', 'sombra']) {
      semProblemasCampoNovo(carta[campo], `${carta.nome}.${campo}`);
    }
  }
});

test('repetição cruzada: nenhuma fórmula aparece em mais de 3 das 22 cartas, em cada um dos 5 campos novos', () => {
  // Achado em produção (dez/2026): "o chamado" aparecia em 18/22 cartas do
  // campo voce, e "é o tema"/"o tema é" em 19/22 do amor e 12/22 do
  // trabalhoDinheiro — a tiragem saía com a mesma fórmula em 3 de 4 cartas.
  const amor = Object.fromEntries(ARCANOS_MAIORES.map((c) => [c.id, c.amor]));
  const trabalhoDinheiro = Object.fromEntries(ARCANOS_MAIORES.map((c) => [c.id, c.trabalhoDinheiro]));
  const voce = Object.fromEntries(ARCANOS_MAIORES.map((c) => [c.id, c.voce]));
  const conselho = Object.fromEntries(ARCANOS_MAIORES.map((c) => [c.id, c.conselho]));
  const sombra = Object.fromEntries(ARCANOS_MAIORES.map((c) => [c.id, c.sombra]));
  const essencia = Object.fromEntries(ARCANOS_MAIORES.map((c) => [c.id, c.essencia]));

  semRepeticaoDemais(amor, 'amor', ['o tema', 'é o tema', 'o foco é', 'a questão central', 'o convite é', 'a prioridade é', 'o que pesa agora', 'o que importa agora']);
  semRepeticaoDemais(trabalhoDinheiro, 'trabalhoDinheiro', ['o tema', 'é o tema', 'o foco é', 'a questão central', 'o que conta agora']);
  semRepeticaoDemais(voce, 'voce', ['o chamado', 'o momento convida a', 'o momento pede', 'isso tem a ver com', 'isso leva a']);
  semRepeticaoDemais(conselho, 'conselho', ['ajuda']);
  semRepeticaoDemais(sombra, 'sombra', ['Vale observar', 'Um ponto de cuidado', 'Repare na', 'Cuidado com', 'Vale notar']);
  semRepeticaoDemais(essencia, 'essencia', ['já é', 'abre espaço', 'muda o']);
});

test('nenhum texto de amor/trabalhoDinheiro/voce começa anunciando o tema — a pessoa já escolheu o tema, começa pelo conteúdo', () => {
  // Achado em produção (dez/2026): aberturas como "No amor,", "Na vida
  // prática,", "No seu momento interno,", "Quando o assunto é amor," eram
  // puro throat-clearing — a pessoa já tinha escolhido o tema no seletor.
  const ANUNCIA_TEMA = /^(No |Na |Nos |Quando o assunto)/i;
  for (const [campo, nomeCampo] of [['amor', 'amor'], ['trabalhoDinheiro', 'trabalhoDinheiro'], ['voce', 'voce']]) {
    const textos = ARCANOS_MAIORES.map((c) => c[campo]);
    const n = textos.filter((t) => ANUNCIA_TEMA.test(t)).length;
    assert.ok(n <= 3, `${nomeCampo}: ${n}/22 textos começam anunciando o tema (máx. 3)`);
  }
});

test('"mais do que" aparece no máximo 3 vezes somando os 5 campos de todas as 22 cartas e a síntese', () => {
  let total = 0;
  for (const c of ARCANOS_MAIORES) {
    for (const campo of ['amor', 'trabalhoDinheiro', 'voce', 'conselho', 'sombra', 'essencia']) {
      total += (c[campo].match(/mais do que/gi) || []).length;
    }
  }
  for (const [el, temas] of Object.entries(ELEMENTO_SINTESE)) {
    for (const texto of Object.values(temas)) total += (texto.match(/mais do que/gi) || []).length;
  }
  assert.ok(total <= 3, `"mais do que" aparece ${total} vezes (máx. 3)`);
});

test('ARCANOS_MAIORES: campo "essencia" (frase curta, até 8 palavras) por carta, usado na quintessência e no fecho', () => {
  for (const carta of ARCANOS_MAIORES) {
    assert.ok(typeof carta.essencia === 'string' && carta.essencia.length > 5, carta.nome);
    const palavras = carta.essencia.trim().split(/\s+/).length;
    assert.ok(palavras <= 8, `${carta.nome}: essencia com ${palavras} palavras (máx. 8): "${carta.essencia}"`);
    semProblemasCampoNovo(carta.essencia, `essencia.${carta.nome}`);
    // FECHO_SINTESE.comConselho sempre antepõe "Para o próximo passo:" — uma
    // essência que já tenha "próximo passo" duplicaria a expressão na frase final.
    assert.doesNotMatch(carta.essencia, /próximo passo/i, `${carta.nome}: colide com "Para o próximo passo:" do fecho`);
  }
  const valores = ARCANOS_MAIORES.map((c) => c.essencia);
  assert.equal(new Set(valores).size, 22, 'as 22 essências devem ser diferentes entre si');
});

test('A Imperatriz: "fertilidade" (pode ser lido como gravidez) trocado por "crescimento e cuidado"', () => {
  const imperatriz = ARCANOS_MAIORES.find((c) => c.nome === 'A Imperatriz');
  assert.doesNotMatch(imperatriz.significado, /fertilidade/i);
  assert.match(imperatriz.significado, /crescimento e cuidado/i);
});

test('textoDaPosicao: situação/o que abre usam o campo do tema; o que pede atenção/pede usa carta.sombra, sem depender de invertida', () => {
  const carta = ARCANOS_MAIORES[1];
  for (const tema of TEMAS_TIRAGEM) {
    assert.equal(textoDaPosicao(1, false, 'situacao', tema), carta[tema]);
    assert.equal(textoDaPosicao(1, true, 'situacao', tema), carta[tema], 'o campo do tema não muda por invertida');
    assert.equal(textoDaPosicao(1, false, 'caminho_a_abre', tema), carta[tema]);
    assert.equal(textoDaPosicao(1, false, 'caminho_b_abre', tema), carta[tema]);
  }
  // atenção/pede: carta.sombra, direto — correção de produção (antes usava
  // significadoInvertido com costura; a tiragem nunca sorteia invertida nas
  // 3 tiragens de mais de 1 carta, então o texto não pode depender disso).
  assert.equal(textoDaPosicao(1, false, 'atencao'), carta.sombra);
  assert.equal(textoDaPosicao(1, true, 'atencao'), carta.sombra, 'sombra não muda por invertida');
  assert.equal(textoDaPosicao(1, false, 'caminho_a_pede'), carta.sombra);
  assert.equal(textoDaPosicao(1, false, 'caminho_b_pede'), carta.sombra);
  assert.notEqual(carta.sombra, carta.significadoInvertido, 'sombra é um campo novo, escrito do zero');
});

test('textoDaPosicao: inclinação (Sim ou não) é a ÚNICA posição que ainda varia por invertida (significado × significadoInvertido)', () => {
  const carta = ARCANOS_MAIORES[1];
  const normal = textoDaPosicao(1, false, 'inclinacao');
  const invertida = textoDaPosicao(1, true, 'inclinacao');
  assert.ok(normal.toLowerCase().includes(carta.significado.toLowerCase()));
  assert.ok(invertida.toLowerCase().includes(carta.significadoInvertido.toLowerCase()));
  assert.notEqual(normal, invertida);
});

test('textoDaPosicao: conselho é sempre carta.conselho; Relacionamento (você/outra pessoa/relação) é sempre carta.amor, NUNCA carta.voce', () => {
  for (const carta of ARCANOS_MAIORES) {
    assert.equal(textoDaPosicao(carta.id, false, 'conselho'), carta.conselho);
    assert.equal(textoDaPosicao(carta.id, true, 'conselho'), carta.conselho, 'conselho não muda por invertida');
    for (const pos of ['voce', 'outra_pessoa', 'relacao']) {
      // A posição "você" do Relacionamento e o campo de tema "voce" (autoconhecimento)
      // são a mesma palavra, coisas diferentes: tem que vir carta.amor, nunca carta.voce.
      assert.equal(textoDaPosicao(carta.id, false, pos), carta.amor, `${carta.nome} / ${pos}`);
      assert.notEqual(textoDaPosicao(carta.id, false, pos), carta.voce, `${carta.nome} / ${pos}: vazou carta.voce`);
    }
  }
});

test('textoDaPosicao: sem a costura "Rótulo: Maiúscula" (dois pontos seguidos de maiúscula)', () => {
  for (const carta of ARCANOS_MAIORES) {
    for (const invertida of [false, true]) {
      for (const tipo of Object.keys(TIRAGENS)) {
        for (const pos of TIRAGENS[tipo].posicoes) {
          if (pos.id === 'inclinacao') continue; // não usa dois-pontos
          const texto = textoDaPosicao(carta.id, invertida, pos.id, 'amor');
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

test('tirarLeitura: sorteia o número certo de cartas, sem repetir — formato CRU, só posicaoId/id/invertida (nunca texto/nome/elemento)', () => {
  for (const tipo of Object.keys(TIRAGENS)) {
    const tema = TIRAGENS[tipo].temaSelecionavel ? 'amor' : null;
    const leitura = tirarLeitura(tipo, { tema });
    assert.equal(leitura.tipo, tipo);
    assert.equal(leitura.tema, tema);
    assert.ok(leitura.dia);
    assert.equal(leitura.cartas.length, TIRAGENS[tipo].posicoes.length);
    const ids = leitura.cartas.map((c) => c.id);
    assert.equal(new Set(ids).size, ids.length, 'sem carta repetida na mesma tiragem');
    for (const c of leitura.cartas) {
      assert.deepEqual(
        Object.keys(c).sort(),
        ['id', 'invertida', 'posicaoId'],
        'guarda só id/posição/invertida no sorteio cru, pra nunca salvar um texto que depois fica velho',
      );
      assert.equal(typeof c.invertida, 'boolean');
      assert.equal(typeof c.id, 'number');
    }
  }
});

test('tirarLeitura: tipo desconhecido devolve null', () => {
  assert.equal(tirarLeitura('nao-existe'), null);
});

test('tirarLeitura: sem inversão nas 3 tiragens de mais de 1 carta — só o Sim ou não sorteia invertida', () => {
  // Nenhuma posição de tema/decisao/relacionamento varia por invertida (ver
  // o teste de textoDaPosicao acima), então sortear 30% de chance de
  // "(invertida)" nelas só mostrava um rótulo sem efeito nenhum no texto.
  for (const tipo of ['tema', 'decisao', 'relacionamento']) {
    const tema = TIRAGENS[tipo].temaSelecionavel ? 'amor' : null;
    for (let i = 0; i < 40; i++) {
      const leitura = tirarLeitura(tipo, { tema });
      for (const c of leitura.cartas) assert.equal(c.invertida, false, `${tipo}: carta saiu invertida`);
    }
  }
  // Sim ou não continua sorteando invertida de verdade (estatisticamente,
  // em 200 tiragens tem que sair invertida pelo menos uma vez — ~30% de chance cada).
  let algumaInvertida = false;
  for (let i = 0; i < 200; i++) {
    const leitura = tirarLeitura('simnao');
    if (leitura.cartas[0].invertida) { algumaInvertida = true; break; }
  }
  assert.ok(algumaInvertida, 'Sim ou não devia continuar sorteando invertida às vezes');
});

test('cartasHidratadas: recalcula nome/imagem/elemento/texto a partir do sorteio cru', () => {
  for (const tipo of Object.keys(TIRAGENS)) {
    const tema = TIRAGENS[tipo].temaSelecionavel ? 'amor' : null;
    const leitura = tirarLeitura(tipo, { tema });
    const cartas = cartasHidratadas(leitura);
    assert.equal(cartas.length, leitura.cartas.length);
    for (const c of cartas) {
      assert.ok(c.nome);
      assert.ok(c.imagem.startsWith('/tarot/1909/'));
      assert.ok(c.texto.length > 10);
      assert.equal(typeof c.invertida, 'boolean');
      assert.equal(c.naipe, null, 'Arcano Maior não tem naipe (fase 3 trará Menores com naipe)');
      assert.ok(['fogo', 'agua', 'ar', 'terra'].includes(c.elemento));
    }
  }
  assert.deepEqual(cartasHidratadas(null), [], 'leitura null não quebra');
});

test('cartasHidratadas: uma correção de texto em lib/tarot.js vale pra tiragem já salva (nada fica preso ao que foi guardado)', () => {
  // Simula uma leitura exatamente como ela voltaria do localStorage: só o
  // sorteio cru. O texto hidratado tem que vir do ARCANOS_MAIORES de AGORA,
  // nunca de um campo que tivesse sido salvo junto (é esse o bug corrigido:
  // a tiragem salva mostrava o texto velho da Justiça depois da reescrita).
  const leituraComoViriaDoStorage = {
    tipo: 'tema',
    tema: 'amor',
    dia: 'qualquer',
    cartas: [
      { posicaoId: 'situacao', id: 11, invertida: false }, // A Justiça
      { posicaoId: 'atencao', id: 1, invertida: false },
      { posicaoId: 'conselho', id: 5, invertida: false },
    ],
  };
  const [situacao] = cartasHidratadas(leituraComoViriaDoStorage);
  assert.equal(situacao.texto, ARCANOS_MAIORES[11].amor);
  assert.equal(situacao.nome, 'A Justiça');
});

test('ctaDaTiragem: ligado ao tema certo pra "tema", e ao estado do mapa/Manual (sem-mapa/mapa/manual)', () => {
  for (const estado of ['sem-mapa', 'mapa', 'manual']) {
    assert.equal(ctaDaTiragem('tema', 'amor', estado), CTA_TIRAGEM_TEXTO.tema_amor[estado]);
    assert.equal(ctaDaTiragem('tema', 'trabalhoDinheiro', estado), CTA_TIRAGEM_TEXTO.tema_trabalhoDinheiro[estado]);
    assert.equal(ctaDaTiragem('tema', 'voce', estado), CTA_TIRAGEM_TEXTO.tema_voce[estado]);
    assert.equal(ctaDaTiragem('simnao', null, estado), CTA_TIRAGEM_TEXTO.simnao[estado]);
    assert.equal(ctaDaTiragem('decisao', null, estado), CTA_TIRAGEM_TEXTO.decisao[estado]);
    assert.equal(ctaDaTiragem('relacionamento', null, estado), CTA_TIRAGEM_TEXTO.relacionamento[estado]);
  }
  assert.equal(ctaDaTiragem('simnao'), CTA_TIRAGEM_TEXTO.simnao['sem-mapa'], 'sem passar estado, o default é "sem-mapa"');
});

test('ctaDaTiragem: os 3 estados têm texto diferente — o texto acima do botão muda junto com o botão', () => {
  for (const [chave, porEstado] of Object.entries(CTA_TIRAGEM_TEXTO)) {
    assert.deepEqual(Object.keys(porEstado).sort(), ['manual', 'mapa', 'sem-mapa']);
    const valores = Object.values(porEstado);
    assert.equal(new Set(valores).size, 3, `${chave}: os 3 estados devem ter textos diferentes entre si`);
  }
});

test('ctaDaTiragem: Decisão convida de um jeito natural ("como você costuma decidir"), não "o que já é seu de costume nessas escolhas"', () => {
  for (const texto of Object.values(CTA_TIRAGEM_TEXTO.decisao)) {
    assert.doesNotMatch(texto, /o que já é seu de costume/i);
    assert.match(texto, /como você costuma decidir/i, texto);
  }
});

test('sinteseDaLeitura: null pro Sim ou não (1 carta, sem "juntas" pra sintetizar)', () => {
  const leitura = tirarLeitura('simnao');
  const cartas = cartasHidratadas(leitura);
  assert.equal(sinteseDaLeitura({ tipo: 'simnao', tema: null, cartas }), null);
});

test('reduzParaArcano: soma até 1-22; 22 vira o Louco (id 0), mesma regra do Ano Pessoal 2027', () => {
  assert.equal(reduzParaArcano(1), 1);
  assert.equal(reduzParaArcano(9), 9);
  assert.equal(reduzParaArcano(21), 21);
  assert.equal(reduzParaArcano(22), 0, '22 aponta pro Louco (id 0), não pra uma 23ª carta que não existe');
  assert.equal(reduzParaArcano(84), 8 + 4);
  assert.equal(reduzParaArcano(100), 1); // 1+0+0
  for (let n = 1; n <= 300; n++) {
    const r = reduzParaArcano(n);
    assert.ok(r >= 0 && r <= 21, `reduzParaArcano(${n}) = ${r}, fora de 0-21`);
  }
});

test('sinteseDaLeitura: a quintessência (carta que resume) aparece em TODA tiragem de mais de 1 carta, com o número certo e a essência dela', () => {
  // 3 cartas de ids 1, 2, 6 -> soma 9 -> O Eremita (id 9).
  const cartas = [
    { posicaoId: 'situacao', id: 1, nome: 'O Mago', naipe: null, elemento: 'ar', texto: 'x', essencia: ARCANOS_MAIORES[1].essencia },
    { posicaoId: 'atencao', id: 2, nome: 'A Sacerdotisa', naipe: null, elemento: 'agua', texto: 'x', essencia: ARCANOS_MAIORES[2].essencia },
    { posicaoId: 'conselho', id: 6, nome: 'Os Amantes', naipe: null, elemento: 'ar', texto: ARCANOS_MAIORES[6].conselho, essencia: ARCANOS_MAIORES[6].essencia },
  ];
  const sintese = sinteseDaLeitura({ tipo: 'tema', tema: 'amor', cartas });
  const esperada = ARCANOS_MAIORES[9]; // O Eremita
  assert.ok(sintese[1].includes(`${esperada.nome} (${esperada.id})`), sintese[1]);
  assert.ok(sintese[1].includes(esperada.essencia), sintese[1]);
});

test('sinteseDaLeitura: peso, quintessência e fecho nunca faltam — a síntese nunca sai com menos de 3 linhas, em centenas de tiragens reais', () => {
  let min = Infinity;
  for (const tipo of ['tema', 'decisao', 'relacionamento']) {
    const tema = TIRAGENS[tipo].temaSelecionavel ? 'amor' : null;
    for (let i = 0; i < 60; i++) {
      const leitura = tirarLeitura(tipo, { tema });
      const cartas = cartasHidratadas(leitura);
      const sintese = sinteseDaLeitura({ tipo, tema, cartas });
      assert.ok(Array.isArray(sintese));
      min = Math.min(min, sintese.length);
      assert.ok(sintese.length >= 3, `${tipo}: só ${sintese.length} linhas`);
      assert.match(sintese[0], /Arcanos Maiores/);
      assert.match(sintese[1], /A carta que resume esta tiragem/);
    }
  }
  assert.ok(min >= 3);
});

test('sinteseDaLeitura: elemento dominante usa o tema escolhido ("3 cartas" e Decisão) ou sempre "amor" (Relacionamento, sem seletor)', () => {
  // Monta leituras fixas (sem sorteio) pra forçar um elemento dominante conhecido.
  const cartaPorElemento = { fogo: 4, agua: 2, ar: 0, terra: 3 };
  function leituraFixa(tipo, tema, idsPorPosicao) {
    const cartas = TIRAGENS[tipo].posicoes.map((pos, i) => {
      const id = idsPorPosicao[i];
      const carta = ARCANOS_MAIORES[id];
      return { posicaoId: pos.id, id, nome: carta.nome, naipe: null, elemento: ELEMENTO_ARCANO[id], texto: 'x', essencia: carta.essencia };
    });
    return { tipo, tema, cartas };
  }
  const idsFogo3 = [cartaPorElemento.fogo, cartaPorElemento.fogo, cartaPorElemento.fogo];
  const idsFogo4 = [...idsFogo3, cartaPorElemento.fogo];
  for (const [tema, chaveEsperada] of [['amor', 'amor'], ['trabalhoDinheiro', 'trabalhoDinheiro'], ['voce', 'voce']]) {
    const sinteseTema = sinteseDaLeitura(leituraFixa('tema', tema, idsFogo3));
    assert.equal(sinteseTema[2], ELEMENTO_SINTESE.fogo[chaveEsperada], `tema=${tema}`);
    const sinteseDec = sinteseDaLeitura(leituraFixa('decisao', tema, idsFogo4));
    assert.equal(sinteseDec[2], ELEMENTO_SINTESE.fogo[chaveEsperada], `decisao, tema=${tema}`);
  }
  const relLeitura = leituraFixa('relacionamento', null, idsFogo4);
  assert.equal(sinteseDaLeitura(relLeitura)[2], ELEMENTO_SINTESE.fogo.amor, 'Relacionamento sempre usa o sabor "amor", mesmo sem tema');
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
      return { posicaoId: pos.id, id, nome: carta.nome, naipe: null, elemento: ELEMENTO_ARCANO[id], texto: 'x', essencia: carta.essencia };
    });
    return { tipo, tema: null, cartas };
  }
  // O Mago (1, ar) x A Justiça (11, ar): mesmo elemento.
  const mesmo = sinteseDaLeitura(leituraFixa('tema', 1, 11));
  assert.equal(mesmo[3], RELACAO_SINTESE.tema.mesmo('Ar'));
  // O Imperador (4, fogo) x O Mago (1, ar): mesma polaridade (ativo) = completam.
  const completam = sinteseDaLeitura(leituraFixa('tema', 4, 1));
  assert.equal(completam[3], RELACAO_SINTESE.tema.completam('Fogo', 'Ar'));
  // O Imperador (4, fogo) x A Sacerdotisa (2, água): polaridades diferentes = desafiam.
  const desafiam = sinteseDaLeitura(leituraFixa('tema', 4, 2));
  assert.equal(desafiam[3], RELACAO_SINTESE.tema.desafiam('Fogo', 'Água'));
});

test('sinteseDaLeitura: relação entre posições cai pra quintessência quando falta elemento dos dois lados — NUNCA só some a linha', () => {
  // Defensivo: nenhuma carta hoje tem elemento null (ELEMENTO_ARCANO cobre as
  // 22), mas o Arcano Menor fora do naipe clássico (fase 3) pode não ter.
  // Força o cenário na mão, já que não dá pra chegar nele por um id real.
  // Usa "decisao" (4 posições): os 2 preenchimentos (caminho_a_pede/
  // caminho_b_pede) ficam com O Hierofante (terra) nos dois, garantindo
  // elemento dominante — assim a linha de elemento continua presente (índice
  // 2) e a de relação, testada aqui, continua previsível no índice 3.
  function leituraComElementoNulo(idA, idB) {
    const cartas = TIRAGENS.decisao.posicoes.map((pos) => {
      const idDoPar = pos.id === 'caminho_a_abre' ? idA : pos.id === 'caminho_b_abre' ? idB : null;
      const id = idDoPar ?? 5; // O Hierofante (terra) nos dois preenchimentos
      const carta = ARCANOS_MAIORES[id];
      const souPar = pos.id === 'caminho_a_abre' || pos.id === 'caminho_b_abre';
      return { posicaoId: pos.id, id, nome: carta.nome, naipe: null, elemento: souPar ? null : ELEMENTO_ARCANO[id], texto: 'x', essencia: carta.essencia };
    });
    return { tipo: 'decisao', tema: null, cartas };
  }
  // id 3 reduz a 3 (ímpar=ativo) e id 12 reduz a 1+2=3 (ímpar=ativo): mesmo número.
  const mesmoNumero = sinteseDaLeitura(leituraComElementoNulo(3, 12));
  assert.equal(mesmoNumero[3], RELACAO_SINTESE_NUMERO.decisao.mesmo(3));
  // id 3 (->3, ímpar=ativo) e id 4 (->4, par=passivo): polaridades diferentes = desafiam.
  const desafiamNumero = sinteseDaLeitura(leituraComElementoNulo(3, 4));
  assert.equal(desafiamNumero[3], RELACAO_SINTESE_NUMERO.decisao.desafiam(3, 4));
  // id 1 (->1, ativo) e id 21 (->3, ativo): mesma polaridade, números diferentes = completam.
  const completamNumero = sinteseDaLeitura(leituraComElementoNulo(1, 21));
  assert.equal(completamNumero[3], RELACAO_SINTESE_NUMERO.decisao.completam(1, 3));
  for (const sint of [mesmoNumero, desafiamNumero, completamNumero]) assert.ok(sint.length >= 3);
});

test('elementoDominante / linhaEquilibrio: empate (1-1-1 ou 1-1-1-1) nunca inventa um elemento dominante', () => {
  // Correção de produção, dez/2026: antes, num empate, a função sempre
  // devolvia o 1º elemento da lista fixa ('fogo') e a síntese dizia "O Fogo
  // domina" mesmo sem Fogo dominar nada.
  function leituraComElementos(tipo, elementosPorPosicao) {
    const idPorElemento = { fogo: 4, agua: 2, ar: 0, terra: 3 }; // Áries, A Sacerdotisa, O Louco, A Imperatriz
    const cartas = TIRAGENS[tipo].posicoes.map((pos, i) => {
      const elemento = elementosPorPosicao[i];
      const id = idPorElemento[elemento];
      const carta = ARCANOS_MAIORES[id];
      return { posicaoId: pos.id, id, nome: carta.nome, naipe: null, elemento, texto: 'x', essencia: carta.essencia };
    });
    return { tipo, tema: 'amor', cartas };
  }
  // 1 Fogo, 1 Água, 1 Terra (tema, 3 cartas): nenhum tem maioria.
  const sinteseEmpate3 = sinteseDaLeitura(leituraComElementos('tema', ['fogo', 'agua', 'terra']));
  for (const el of Object.values(ELEMENTO_SINTESE)) {
    assert.notEqual(sinteseEmpate3[2], el.amor, 'não pode declarar nenhum elemento "dominante" num empate de 3');
  }
  assert.match(sinteseEmpate3[2], /equilibrados entre/, 'cai pra linha de equilíbrio');
  assert.match(sinteseEmpate3[2], /Fogo/);
  assert.match(sinteseEmpate3[2], /Água/);
  assert.match(sinteseEmpate3[2], /Terra/);
  // 1 Fogo, 1 Água, 1 Ar, 1 Terra (decisao, 4 cartas): também empate total.
  const sinteseEmpate4 = sinteseDaLeitura(leituraComElementos('decisao', ['fogo', 'agua', 'ar', 'terra']));
  for (const el of Object.values(ELEMENTO_SINTESE)) {
    assert.notEqual(sinteseEmpate4[2], el.amor);
  }
  assert.match(sinteseEmpate4[2], /equilibrados entre/);
  // 2 Fogo, 1 Água, 1 Terra (decisao, 4 cartas): Fogo tem maioria clara (2 > 1).
  const sinteseMaioria = sinteseDaLeitura(leituraComElementos('decisao', ['fogo', 'fogo', 'agua', 'terra']));
  assert.equal(sinteseMaioria[2], ELEMENTO_SINTESE.fogo.amor, '2 de 4 e mais que qualquer outro: maioria clara');
});

test('linhaEquilibrio e todo ELEMENTO_SINTESE passam no detector de regras da marca', () => {
  const idPorElemento = { fogo: 4, agua: 2, ar: 0, terra: 3 };
  const cartas = ['fogo', 'agua', 'terra'].map((elemento, i) => {
    const id = idPorElemento[elemento];
    return { posicaoId: TIRAGENS.tema.posicoes[i].id, id, nome: ARCANOS_MAIORES[id].nome, naipe: null, elemento, texto: 'x', essencia: ARCANOS_MAIORES[id].essencia };
  });
  const sintese = sinteseDaLeitura({ tipo: 'tema', tema: 'amor', cartas });
  semProblemas(sintese[2], 'linhaEquilibrio');
});

test('FECHO_SINTESE.comConselho: retoma a ESSÊNCIA do conselho em minúscula depois dos ":", nunca "já mostrou" nem o texto inteiro', () => {
  const COSTURA_RUIM = /:\s+[A-ZÀ-Ú]/;
  for (const carta of ARCANOS_MAIORES) {
    const linha = FECHO_SINTESE.comConselho(carta.essencia);
    assert.doesNotMatch(linha, /já mostrou/, `${carta.nome}: ainda genérico`);
    assert.doesNotMatch(linha, COSTURA_RUIM, `${carta.nome}: maiúscula depois dos dois-pontos: ${linha}`);
    assert.ok(linha.startsWith('Para o próximo passo: '), `${carta.nome}: ${linha}`);
    assert.ok(!linha.includes(carta.conselho), `${carta.nome}: fecho não pode repetir o conselho inteiro`);
    semProblemas(linha, `fecho.${carta.nome}`);
  }
});

test('FECHO_SINTESE.decisao: nomeia os dois caminhos, essência em minúscula depois de ":"/",", nunca maiúscula colada', () => {
  const COSTURA_RUIM = /:\s+[A-ZÀ-Ú]/;
  for (const a of ARCANOS_MAIORES) {
    for (const b of ARCANOS_MAIORES) {
      if (a.id === b.id) continue;
      const linha = FECHO_SINTESE.decisao(a.essencia, b.essencia);
      assert.match(linha, /^Para decidir: no Caminho A, .+; no Caminho B, .+\.$/, linha);
      assert.doesNotMatch(linha, COSTURA_RUIM, `${a.nome}/${b.nome}: ${linha}`);
      assert.doesNotMatch(linha, /,\s+[A-ZÀ-Ú]/, `${a.nome}/${b.nome}: maiúscula depois da vírgula: ${linha}`);
    }
  }
});

test('sinteseDaLeitura: fecho retoma a essência do conselho (tema/relacionamento) ou a essência das duas cartas "pede" (decisão)', () => {
  const temaLeitura = tirarLeitura('tema', { tema: 'amor' });
  const cartasTema = cartasHidratadas(temaLeitura);
  const sinteseTema = sinteseDaLeitura({ tipo: 'tema', tema: 'amor', cartas: cartasTema });
  const conselho = cartasTema.find((c) => c.posicaoId === 'conselho');
  assert.equal(sinteseTema.at(-1), FECHO_SINTESE.comConselho(conselho.essencia));

  const relacionamento = tirarLeitura('relacionamento');
  const cartasRel = cartasHidratadas(relacionamento);
  const sinteseRel = sinteseDaLeitura({ tipo: 'relacionamento', tema: null, cartas: cartasRel });
  const conselhoRel = cartasRel.find((c) => c.posicaoId === 'conselho');
  assert.equal(sinteseRel.at(-1), FECHO_SINTESE.comConselho(conselhoRel.essencia));

  const decisao = tirarLeitura('decisao');
  const cartasDec = cartasHidratadas(decisao);
  const sinteseDec = sinteseDaLeitura({ tipo: 'decisao', tema: null, cartas: cartasDec });
  const pedeA = cartasDec.find((c) => c.posicaoId === 'caminho_a_pede');
  const pedeB = cartasDec.find((c) => c.posicaoId === 'caminho_b_pede');
  assert.equal(sinteseDec.at(-1), FECHO_SINTESE.decisao(pedeA.essencia, pedeB.essencia));
});

test('sinteseDaLeitura: se a quintessência coincidir com a carta do fecho, não repete a essência 2x', () => {
  // ids 0, 0, 9 -> soma 9 -> O Eremita (id 9), igual à própria carta do
  // conselho: a quintessência não pode repetir a essência, já citada no fecho.
  const cartasComEremitaNoConselho = [
    { posicaoId: 'situacao', id: 0, naipe: null, elemento: ELEMENTO_ARCANO[0], texto: 'x', essencia: ARCANOS_MAIORES[0].essencia },
    { posicaoId: 'atencao', id: 0, naipe: null, elemento: ELEMENTO_ARCANO[0], texto: 'x', essencia: ARCANOS_MAIORES[0].essencia },
    { posicaoId: 'conselho', id: 9, nome: 'O Eremita', naipe: null, elemento: ELEMENTO_ARCANO[9], texto: 'x', essencia: ARCANOS_MAIORES[9].essencia },
  ];
  const sintese = sinteseDaLeitura({ tipo: 'tema', tema: 'amor', cartas: cartasComEremitaNoConselho });
  assert.equal(sintese[1], 'A carta que resume esta tiragem: O Eremita (9).', 'sem repetir a essência, já citada no fecho');
  assert.equal(sintese.at(-1), FECHO_SINTESE.comConselho(ARCANOS_MAIORES[9].essencia), 'a essência aparece 1x só, no fecho');

  // Troca o conselho pra uma carta diferente da quintessência: a frase volta a aparecer na quintessência.
  const cartasSemCoincidencia = [
    { posicaoId: 'situacao', id: 1, naipe: null, elemento: 'ar', texto: 'x', essencia: ARCANOS_MAIORES[1].essencia },
    { posicaoId: 'atencao', id: 2, naipe: null, elemento: 'agua', texto: 'x', essencia: ARCANOS_MAIORES[2].essencia },
    { posicaoId: 'conselho', id: 6, nome: 'Os Amantes', naipe: null, elemento: ELEMENTO_ARCANO[6], texto: 'x', essencia: ARCANOS_MAIORES[6].essencia },
  ];
  const sintese2 = sinteseDaLeitura({ tipo: 'tema', tema: 'amor', cartas: cartasSemCoincidencia });
  assert.ok(sintese2[1].includes(ARCANOS_MAIORES[9].essencia), 'sem coincidência, a quintessência mostra a frase normalmente');
});

test('regras da marca: todo texto de toda posição, pros 3 temas, pras 22 cartas (upright e invertida), passa no detector', () => {
  for (const carta of ARCANOS_MAIORES) {
    for (const invertida of [false, true]) {
      for (const tipo of Object.keys(TIRAGENS)) {
        for (const pos of TIRAGENS[tipo].posicoes) {
          if (TIRAGENS[tipo].temaSelecionavel && ['situacao', 'caminho_a_abre', 'caminho_b_abre'].includes(pos.id)) {
            for (const tema of TEMAS_TIRAGEM) {
              const texto = textoDaPosicao(carta.id, invertida, pos.id, tema);
              semProblemas(texto, `${carta.nome} ${invertida ? 'invertida' : ''} / ${pos.id} / ${tema}`);
            }
          } else {
            const texto = textoDaPosicao(carta.id, invertida, pos.id);
            semProblemas(texto, `${carta.nome} ${invertida ? 'invertida' : ''} / ${pos.id}`);
          }
        }
      }
    }
  }
});

test('regras da marca: os convites finais (CTA_TIRAGEM_TEXTO), nos 3 estados, passam no detector', () => {
  for (const [chave, porEstado] of Object.entries(CTA_TIRAGEM_TEXTO)) {
    for (const [estado, texto] of Object.entries(porEstado)) semProblemas(texto, `${chave}.${estado}`);
  }
});

test('regras da marca: peso, quintessência, elemento, relação (por elemento e por número) e fecho da síntese passam no detector', () => {
  for (const [chave, texto] of Object.entries(PESO_SINTESE)) semProblemas(texto.replace('{n}', '3'), `peso.${chave}`);
  for (const [el, temas] of Object.entries(ELEMENTO_SINTESE)) {
    for (const [tema, texto] of Object.entries(temas)) semProblemas(texto, `elemento.${el}.${tema}`);
  }
  for (const [tipo, fns] of Object.entries(RELACAO_SINTESE)) {
    semProblemas(fns.mesmo('Fogo'), `relacao.${tipo}.mesmo`);
    semProblemas(fns.completam('Fogo', 'Terra'), `relacao.${tipo}.completam`);
    semProblemas(fns.desafiam('Fogo', 'Água'), `relacao.${tipo}.desafiam`);
  }
  for (const [tipo, fns] of Object.entries(RELACAO_SINTESE_NUMERO)) {
    semProblemas(fns.mesmo(3), `relacaoNumero.${tipo}.mesmo`);
    semProblemas(fns.completam(1, 4), `relacaoNumero.${tipo}.completam`);
    semProblemas(fns.desafiam(2, 5), `relacaoNumero.${tipo}.desafiam`);
  }
  for (const carta of ARCANOS_MAIORES) semProblemas(FECHO_SINTESE.comConselho(carta.conselho), `fecho.comConselho.${carta.nome}`);
  semProblemas(FECHO_SINTESE.decisao('O Mago', 'A Torre'), 'fecho.decisao');
});
