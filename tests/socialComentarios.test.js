// Testes da resposta automática a comentários (lib/socialComentarios.js) e do
// roteiro do Reels (lib/socialReels.js) — `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  dataNoComentario, dataParcialNoComentario, anoApenasNoComentario, ehOfensivo, modeloDaResposta, respostaParaData,
  respostaParaAnoPessoal, respostaParaPsicomatriz, decidirResposta, respostaDoAnoPessoal, anoPessoalComentado, ACAO_ANO_2027,
  CTA_RESPOSTA, PEDE_O_ANO, pedeMapa, linkDoMapa, diretoDoMapa, RESPOSTAS_MAPA,
  respostaParaAnjo, respostaParaAnjoDiaMes, respostaParaAnjoESignoDiaMes, respostaParaCompatibilidade, respostaParaAnimalChines, parSignosNoComentario, ACAO_CABRA_2027,
} from '../lib/socialComentarios.js';
import { problemasDoPostSocial } from '../lib/socialEditorial.js';
import { roteiroReels, trilhaDoDia, DURACAO_REELS } from '../lib/socialReels.js';
import { calcularNumeroVida, calcularAnoPessoal } from '../lib/calculos.js';
import { calcularPsicomatriz } from '../lib/psicomatriz.js';
import { calcularAnjos, anjosDoDiaMes, ANJOS } from '../lib/anjos.js';
import { getCompatibilidade } from '../lib/compatibilidade.js';
import { calcularBazi, RAMOS } from '../lib/bazi.js';

const HOJE = new Date(Date.UTC(2026, 10, 24));

test('acha a data de nascimento nos formatos comuns', () => {
  const casos = {
    'Nasci em 14/07/1990!': '1990-07-14',
    '12.03.85 aqui': '1985-03-12',
    '3-10-1988': '1988-10-03',
    'minha é 1/2/2001 kkk': '2001-02-01',
    '14 / 07 / 1990': '1990-07-14',
    '05/06/10': '2010-06-05', // ano curto até o ano corrente = 2000+
    '05/06/30': '1930-06-05', // depois disso = 1900+
    'a minha é 3 de outubro de 1988': '1988-10-03',
    '14 jul 1990': '1990-07-14',
    '29 de Março de 1975': '1975-03-29',
    '29/02/1996 e a do meu marido 05/06/1994': '1996-02-29', // a 1ª
  };
  for (const [texto, esperado] of Object.entries(casos)) assert.equal(dataNoComentario(texto, HOJE), esperado, texto);
});

test('dia/mês sem ano, nos 4 formatos do bug de produção', () => {
  for (const t of ['04/01', '4/1', '04-01', '4 de janeiro']) {
    assert.deepEqual(dataParcialNoComentario(t), { dia: 4, mes: 1 }, t);
  }
  // com ano, quem decide é dataNoComentario (não duplica a checagem)
  assert.equal(dataNoComentario('04/01', HOJE), null);
  // dia/mês implausível ou só ruído: null
  for (const t of ['40/01', '04/13', 'amei esse post', '04/01/1990', '3 de outubro de 1988', '1234567']) {
    assert.equal(dataParcialNoComentario(t), null, t);
  }
});

test('ano sozinho ("1988", "nasci em 1988"): só quando não sobra mais nada no comentário', () => {
  for (const t of ['1988', 'nasci em 1988', 'sou de 1988', '  1988  ']) {
    assert.equal(anoApenasNoComentario(t, HOJE), 1988, t);
  }
  for (const t of ['19 1988', 'nasci em 1988 em sp', '2030', '1850', 'meu número é 7', '']) {
    assert.equal(anoApenasNoComentario(t, HOJE), null, t);
  }
});

test('ignora o que não é data de nascimento', () => {
  for (const t of ['amei esse post', '31/02/1990', '29/02/1995', '10/13/1990', '01/01/2030', '01/01/1850', 'meu número é 7', 'R$ 12.50', 'às 14:30', '1234567']) {
    assert.equal(dataNoComentario(t, HOJE), null, t);
  }
});

test('ofensivo, ataque ou link: não responde', () => {
  for (const t of ['isso é golpe 01/01/1990', 'charlatã 02/02/1992', 'vtnc', 'Que MERDA', 'vem ver www.site.com 01/01/1990', 'https://x.co 01/01/1990']) assert.ok(ehOfensivo(t), t);
  for (const t of ['Nasci em 14/07/1990!', 'amei', 'cumprimento a todos 01/01/1990', 'curioso 05/05/1995']) assert.ok(!ehOfensivo(t), t);
});

test('resposta: número certo, 4 modelos diferentes, chamada no fim', () => {
  const textos = new Set();
  for (let m = 0; m < 4; m++) {
    const r = respostaParaData('1990-07-14', m);
    assert.equal(r.numero, calcularNumeroVida('1990-07-14'));
    assert.ok(r.texto.endsWith(CTA_RESPOSTA));
    assert.ok(r.texto.includes(String(r.numero)));
    assert.ok(r.texto.length < 300);
    textos.add(r.texto);
  }
  assert.equal(textos.size, 4);
  assert.match(respostaParaData('2000-01-08', 0).texto, /^Seu número de vida é 11 \(número mestre\)/); // 2+1+8 = 11
});

test('modelo varia pelo id do comentário e é estável', () => {
  const modelos = new Set(Array.from({ length: 40 }, (_, k) => modeloDaResposta(`1789${k}`)));
  assert.ok(modelos.size >= 3);
  assert.equal(modeloDaResposta('abc'), modeloDaResposta('abc'));
  for (const m of modelos) assert.ok(m >= 0 && m <= 3);
});

test('dia/mês sem ano ganha prioridade sobre "mapa" e sobre o Reels interativo (o bug real: "Acha o seu número")', () => {
  assert.equal(decidirResposta({ id: 'c7', texto: 'mapa 04/01' }, HOJE).tipo, 'pede_ano');
  // no Reels "Ache seu número" (formato: 'numero'), "04/01" não é um número de 1 a 31: sem a correção, caía em "sem escolha"
  const r = decidirResposta({ id: 'c8', texto: '04/01', interativo: { formato: 'numero', data: '2026-11-30' } }, HOJE);
  assert.equal(r.tipo, 'pede_ano');
});

test('decide: própria conta, ofensivo, sem data, com data', () => {
  assert.deepEqual(decidirResposta({ id: '1', texto: '14/07/1990', proprio: true }, HOJE), { responder: false, motivo: 'da própria conta' });
  assert.equal(decidirResposta({ id: '1', texto: 'golpe 14/07/1990' }, HOJE).motivo, 'ofensivo ou spam');
  assert.equal(decidirResposta({ id: '1', texto: 'lindo' }, HOJE).motivo, 'sem data');
  const ok = decidirResposta({ id: '1', texto: 'Nasci 14/07/1990' }, HOJE);
  assert.equal(ok.responder, true);
  assert.ok(ok.texto.includes(String(calcularNumeroVida('1990-07-14'))));
});

test('decide: dia/mês sem ano pede o ano, sem direct, uma vez só por pessoa por post', () => {
  for (const t of ['04/01', '4/1', '04-01', '4 de janeiro']) {
    const d = decidirResposta({ id: 'c1', texto: t }, HOJE);
    assert.equal(d.responder, true, t);
    assert.equal(d.tipo, 'pede_ano', t);
    assert.equal(d.texto, PEDE_O_ANO, t);
    assert.equal(d.direto, undefined, `${t}: sem direct, ainda não é uma data de verdade`);
  }
  assert.deepEqual(problemasDoPostSocial(PEDE_O_ANO), []);
  // já pediu o ano antes (outro comentário dela, dia/mês sem ano, no mesmo post): não pede de novo
  const dup = decidirResposta({ id: 'c2', texto: '05/02', comentariosDoAutor: [{ texto: '04/01' }] }, HOJE);
  assert.deepEqual(dup, { responder: false, motivo: 'já pedimos o ano' });
  // pessoa diferente (sem comentariosDoAutor): pede normalmente
  const outraPessoa = decidirResposta({ id: 'c3', texto: '05/02' }, HOJE);
  assert.equal(outraPessoa.responder, true);
  assert.equal(outraPessoa.tipo, 'pede_ano');
});

test('decide: só o ano, depois de um dia/mês sem ano no mesmo post, junta e responde normal (número de vida)', () => {
  const d = decidirResposta({ id: 'c4', texto: '1988', comentariosDoAutor: [{ texto: '04/01' }] }, HOJE);
  assert.equal(d.responder, true);
  assert.equal(d.tipo, 'data');
  assert.equal(d.textoSemDireto, respostaParaData('1988-01-04', d.modelo).texto);
  assert.match(d.direto, /comecar\?/, 'junto já é uma data de verdade: leva o link no direct, como a data completa');
  // sem um dia/mês anterior dela no post: o ano sozinho não vira nada
  assert.equal(decidirResposta({ id: 'c5', texto: '1988' }, HOJE).motivo, 'sem data');
  // respeita o comentaFeed (Ano Pessoal/Psicomatriz) igual a uma data completa
  const ano = decidirResposta({ id: 'c6', texto: '1988', comentariosDoAutor: [{ texto: '4 de janeiro' }], comentaFeed: 'comenta_ano' }, HOJE);
  assert.equal(ano.tipo, 'ano');
  assert.ok(ano.direto.includes('ano-pessoal-2027'), 'o link vai só no direct, igual a uma data completa');
});

test('dia/mês sem ano e o ano sozinho valem também nos Reels da série Ano Pessoal 2027 (comentaFeed: serie_ano)', () => {
  const pedePrimeiro = decidirResposta({ id: 's1', texto: '04/01', comentaFeed: 'serie_ano' }, HOJE);
  assert.equal(pedePrimeiro.tipo, 'pede_ano');
  const combinado = decidirResposta({ id: 's2', texto: '1988', comentariosDoAutor: [{ texto: '04/01' }], comentaFeed: 'serie_ano' }, HOJE);
  assert.equal(combinado.tipo, 'ano');
  assert.ok(combinado.direto.includes(`/ano-pessoal-2027/${calcularAnoPessoal('1988-01-04', 2027)}`));
});

test('resposta do Ano Pessoal 2027: número certo, ação do ano, sem tarô e sem link em público (link só no direct), 4 modelos diferentes', () => {
  const textos = new Set();
  for (let m = 0; m < 4; m++) {
    const r = respostaParaAnoPessoal('1990-07-14', m);
    assert.equal(r.numero, calcularAnoPessoal('1990-07-14', 2027));
    assert.ok(!/https?:|\.com|tarô|carta/i.test(r.texto), r.texto);
    assert.ok(r.texto.endsWith(CTA_RESPOSTA));
    assert.ok(r.texto.toLowerCase().includes(ACAO_ANO_2027[r.numero].slice(1, 20).toLowerCase()), `traz a ação do ano: ${r.texto}`);
    assert.ok(r.linkDireto.includes(`/ano-pessoal-2027/${r.numero}`));
    assert.ok(r.texto.includes(String(r.numero)));
    assert.ok(r.texto.length < 300);
    textos.add(r.texto);
  }
  assert.equal(textos.size, 4);
});

test('resposta da Psicomatriz: 1º número certo, link pra /quadrado-de-pitagoras, 4 modelos diferentes', () => {
  const textos = new Set();
  for (let m = 0; m < 4; m++) {
    const r = respostaParaPsicomatriz('1990-07-14', m);
    assert.equal(r.numero, calcularPsicomatriz('1990-07-14').primeiro);
    assert.ok(!/https?:|\.com/.test(r.texto), r.texto);
    assert.ok(r.linkDireto.includes('/quadrado-de-pitagoras'));
    assert.ok(r.texto.includes(String(r.numero)));
    assert.ok(r.texto.length < 300);
    textos.add(r.texto);
  }
  assert.equal(textos.size, 4);
});

test('decide: comentaFeed escolhe a resposta certa (Ano Pessoal, Psicomatriz ou número de vida)', () => {
  const base = { id: '1', texto: 'Nasci 14/07/1990' };
  const semFeed = decidirResposta(base, HOJE);
  const ano = decidirResposta({ ...base, comentaFeed: 'comenta_ano' }, HOJE);
  const psico = decidirResposta({ ...base, comentaFeed: 'comenta_psico' }, HOJE);
  assert.equal(semFeed.responder, true);
  assert.equal(ano.responder, true);
  assert.equal(psico.responder, true);
  assert.ok(semFeed.texto.includes(String(calcularNumeroVida('1990-07-14'))));
  assert.ok(ano.direto.includes('ano-pessoal-2027') && !ano.texto.includes('http'));
  assert.ok(psico.direto.includes('/quadrado-de-pitagoras') && !psico.texto.includes('http'));
  assert.ok(ano.direto.includes('/comecar') && psico.direto.includes('/comecar'));
  // o mesmo id/modelo em cada caminho, só o conteúdo muda
  assert.notEqual(semFeed.texto, ano.texto);
  assert.notEqual(ano.texto, psico.texto);
});

// ── 3 formatos novos do Remotion (dez/2026): anjo, compatibilidade, animal chinês ──

test('resposta do anjo: acerta o guardião (calcularAnjos), link pra /anjo-da-guarda/<slug>, 4 modelos diferentes', () => {
  const dataISO = '1994-12-21'; // sem troca de anjo no dia (calcularAnjos#dependeDaHora false)
  const esperado = calcularAnjos({ data: dataISO });
  assert.equal(esperado.dependeDaHora, false);
  const textos = new Set();
  for (let m = 0; m < 4; m++) {
    const r = respostaParaAnjo(dataISO, m);
    assert.equal(r.anjo, esperado.guardiao);
    assert.ok(r.texto.includes(ANJOS[esperado.guardiao - 1].nome));
    assert.ok(r.texto.endsWith(CTA_RESPOSTA));
    assert.ok(r.linkDireto.includes(`/anjo-da-guarda/${ANJOS[esperado.guardiao - 1].slug}`));
    assert.ok(!/https?:|\.com/.test(r.texto), r.texto);
    textos.add(r.texto);
  }
  assert.equal(textos.size, 4);
});

test('resposta do anjo: dia com troca (dependeDaHora), mostra os dois possíveis em vez de cravar um errado', () => {
  const dataISO = '1988-03-15';
  const esperado = calcularAnjos({ data: dataISO });
  assert.equal(esperado.dependeDaHora, true);
  const r = respostaParaAnjo(dataISO, 0);
  assert.equal(r.anjo, null);
  assert.ok(r.texto.includes(ANJOS[esperado.trocaNoDia.de - 1].nome));
  assert.ok(r.texto.includes(ANJOS[esperado.trocaNoDia.para - 1].nome));
  assert.ok(r.texto.endsWith(CTA_RESPOSTA));
  assert.ok(r.linkDireto.includes('/anjo-da-guarda'));
});

test('resposta do anjo por dia/mês (sem ano, dez/2026): 1 anjo na maioria dos dias; 21/12 (fronteira) mostra os dois em vez de cravar', () => {
  const [g] = anjosDoDiaMes(30, 7);
  const r = respostaParaAnjoDiaMes(30, 7, 0);
  assert.equal(r.anjo, g);
  assert.ok(r.texto.includes(ANJOS[g - 1].nome));
  assert.ok(r.texto.endsWith(CTA_RESPOSTA));

  const r21 = respostaParaAnjoDiaMes(21, 12, 0);
  assert.equal(r21.anjo, null);
  const [n1, n2] = anjosDoDiaMes(21, 12);
  assert.ok(r21.texto.includes(ANJOS[n1 - 1].nome));
  assert.ok(r21.texto.includes(ANJOS[n2 - 1].nome));
});

test('decide: Reels "anjo" aceita dia/mês SEM ano (não pede o ano, ao contrário dos outros formatos) e data completa também funciona', () => {
  const semAno = decidirResposta({ id: 'rda1', texto: '21/12', comentaFeed: 'serie_anjo' }, HOJE);
  assert.equal(semAno.responder, true);
  assert.notEqual(semAno.tipo, 'pede_ano');
  assert.ok(semAno.direto.includes('/anjo-da-guarda'));

  const comAno = decidirResposta({ id: 'rda2', texto: '15/07/1990', comentaFeed: 'serie_anjo' }, HOJE);
  assert.equal(comAno.responder, true);
  assert.ok(comAno.direto.includes('/anjo-da-guarda'));

  // noutro formato (sem comentaFeed), dia/mês sem ano continua pedindo o ano
  const outroFormato = decidirResposta({ id: 'rda3', texto: '21/12' }, HOJE);
  assert.equal(outroFormato.tipo, 'pede_ano');
});

test('resposta anjo+signo por dia/mês (Reels "Respondendo comentário", dez/2026): 15/07 dá 1 anjo + 1 signo; 04/01 mostra os 2 anjos possíveis sem cravar, signo continua 1 só', () => {
  const r = respostaParaAnjoESignoDiaMes(15, 7, 0);
  assert.equal(r.anjo, 23); // Melahel
  assert.ok(r.texto.includes('Melahel'));
  assert.ok(r.texto.includes('Câncer'));
  assert.ok(r.texto.endsWith(CTA_RESPOSTA));

  const r2 = respostaParaAnjoESignoDiaMes(4, 1, 0);
  assert.equal(r2.anjo, null);
  assert.ok(r2.texto.includes('Nemamiah'));
  assert.ok(r2.texto.includes('Ieialel'));
  assert.ok(r2.texto.includes('Capricórnio'));
});

test('decide: Reels "Respondendo comentário" nunca pede o ano (dia/mês já bastam) e responde com anjo + signo juntos, nunca o número de vida', () => {
  const semAno = decidirResposta({ id: 'rc1', texto: '15/07', comentaFeed: 'comentario_data' }, HOJE);
  assert.equal(semAno.responder, true);
  assert.equal(semAno.tipo, 'comentario_data');
  assert.ok(semAno.texto.includes('Melahel') && semAno.texto.includes('Câncer'));

  const comAno = decidirResposta({ id: 'rc2', texto: '15/07/1990', comentaFeed: 'comentario_data' }, HOJE);
  assert.equal(comAno.responder, true);
  assert.equal(comAno.tipo, 'comentario_data');
  assert.ok(comAno.texto.includes('Melahel') && comAno.texto.includes('Câncer'));

  // noutro formato (sem comentaFeed), a mesma data completa responde com o número de vida de sempre
  const outroFormato = decidirResposta({ id: 'rc3', texto: '15/07/1990' }, HOJE);
  assert.notEqual(outroFormato.tipo, 'comentario_data');
});

test('parSignosNoComentario: acha os 2 signos em formatos comuns; 0, 1 ou mais de 2 = null', () => {
  const casos = {
    'leão e escorpião': ['Leão', 'Escorpião'],
    'Touro + Gêmeos': ['Touro', 'Gêmeos'],
    'aries x libra, marca @fulana': ['Áries', 'Libra'],
    'sou de peixes, ela é de virgem': ['Peixes', 'Virgem'],
  };
  for (const [texto, esperado] of Object.entries(casos)) assert.deepEqual(parSignosNoComentario(texto), esperado, texto);
  assert.equal(parSignosNoComentario('oi, tudo bem?'), null);
  assert.equal(parSignosNoComentario('leão'), null);
  assert.equal(parSignosNoComentario('leão, touro e escorpião'), null);
  assert.equal(parSignosNoComentario('um texto bem comprido só pra testar que mesmo citando leão e escorpião no meio dele a gente não responde'), null);
});

test('resposta da compatibilidade: nota e headline batem com getCompatibilidade, briga explicada só no direct, link pro par, 4 modelos', () => {
  const esperado = getCompatibilidade('Leão', 'Escorpião');
  const textos = new Set();
  for (let m = 0; m < 4; m++) {
    const r = respostaParaCompatibilidade('Leão', 'Escorpião', m);
    assert.equal(r.score, esperado.score);
    assert.ok(r.texto.includes(`${esperado.score}%`));
    assert.ok(r.texto.endsWith(CTA_RESPOSTA));
    assert.ok(!/https?:|\.com/.test(r.texto), r.texto);
    assert.ok(r.linkDireto.includes('/compatibilidade/leao-e-escorpiao'));
    assert.ok(r.linkDireto.includes('briga'));
    textos.add(r.texto);
  }
  assert.equal(textos.size, 4);
});

test('resposta do animal chinês: usa a MESMA regra do mapa (Lichun, calcularBazi) — nunca o Ano Novo Chinês popular', () => {
  const r = respostaParaAnimalChines('1990-07-15', 0);
  const mapa = calcularBazi({ data: '1990-07-15' });
  assert.equal(r.animal, RAMOS[mapa.ano.ramo].animal);
  assert.equal(r.animal, 'Cavalo');
  assert.ok(r.texto.includes('Cavalo'));
  assert.ok(r.texto.toLowerCase().includes(ACAO_CABRA_2027.Cavalo));
  assert.ok(r.texto.endsWith(CTA_RESPOSTA));
  assert.ok(r.linkDireto.includes('/astrologia-chinesa/animal/cavalo'));
});

test('resposta do animal chinês: nasceu antes do Lichun do ano (ex.: jan/1999) pertence ao ciclo anterior, e a resposta avisa', () => {
  const r = respostaParaAnimalChines('1999-01-25', 0);
  const mapa = calcularBazi({ data: '1999-01-25' });
  assert.equal(mapa.anoChines, 1998);
  assert.equal(r.animal, 'Tigre');
  assert.ok(/antes da virada do ano chin[eê]s/i.test(r.texto));
  assert.ok(r.texto.includes('1998'));
  // uma data comum, bem depois do Lichun do ano, não leva o aviso
  const semAviso = respostaParaAnimalChines('1990-07-15', 0);
  assert.ok(!/virada/i.test(semAviso.texto));
});

test('decide: Reels "compatibilidade" responde só a par de signos (nunca a uma data); os Reels "anjo" e "animal_chines" respondem à data com o sistema certo', () => {
  const compat = decidirResposta({ id: 'rc1', texto: 'leão e escorpião, marca a amiga', comentaFeed: 'serie_compat' }, HOJE);
  assert.equal(compat.responder, true);
  assert.ok(compat.direto.includes('/compatibilidade/leao-e-escorpiao'));
  const compatSemData = decidirResposta({ id: 'rc2', texto: '14/07/1990', comentaFeed: 'serie_compat' }, HOJE);
  assert.equal(compatSemData.responder, false);

  const anjo = decidirResposta({ id: 'ra1', texto: 'Nasci 21/12/1994', comentaFeed: 'serie_anjo' }, HOJE);
  assert.equal(anjo.responder, true);
  assert.ok(anjo.direto.includes('/anjo-da-guarda'));

  const animal = decidirResposta({ id: 'rn1', texto: '15/07/1990', comentaFeed: 'serie_animal' }, HOJE);
  assert.equal(animal.responder, true);
  assert.ok(animal.direto.includes('/astrologia-chinesa/animal/cavalo'));
});

test('chamada dos 3 formatos novos: dentro do vocabulário da marca, nos 4 modelos', async () => {
  const { problemasDoTexto } = await import('../lib/socialEditorial.js');
  for (const m of [0, 1, 2, 3]) {
    assert.deepEqual(problemasDoTexto(respostaParaAnjo('1994-12-21', m).texto), [], `anjo modelo ${m}`);
    assert.deepEqual(problemasDoTexto(respostaParaCompatibilidade('Áries', 'Libra', m).texto), [], `compat modelo ${m}`);
    assert.deepEqual(problemasDoTexto(respostaParaAnimalChines('1990-07-15', m).texto), [], `animal modelo ${m}`);
  }
  // as 12 ações de 2027 (sem a Cabra, tratada à parte) também passam sozinhas
  for (const [animal, acao] of Object.entries(ACAO_CABRA_2027)) assert.deepEqual(problemasDoTexto(acao), [], animal);
});

// Dois-pontos duplos (dez/2026, achado em produção): a headline de
// compatibilidade (lib/compatibilidade.js) já tem o próprio ":" embutido
// ("Fogo e água: intensidade que pede calibragem") — um modelo que emendasse
// outro ":" antes dela dava "51%: fogo e água: …", dois na MESMA frase. O
// mesmo valia pro animal chinês ("Em 2027 (Cabra de Fogo): 2027 pede…").
// Cada resposta sempre termina com CTA_RESPOSTA ("Seu mapa é grátis: link na
// bio."), que já tem 1 ":" seu, numa frase à parte — por isso o detector é
// "2 ':' na mesma frase" (sem ponto final entre eles), não "mais de 1 ':' no
// texto inteiro".
test('nenhuma resposta pública de compatibilidade ou animal chinês tem dois-pontos duplos na mesma frase', () => {
  const doisPontosNaMesmaFrase = (t) => /:[^.]*:/.test(t);
  for (const [a, b] of [['Áries', 'Libra'], ['Leão', 'Escorpião'], ['Touro', 'Gêmeos'], ['Peixes', 'Virgem']]) {
    for (let m = 0; m < 4; m++) assert.ok(!doisPontosNaMesmaFrase(respostaParaCompatibilidade(a, b, m).texto), `${a}-${b} modelo ${m}`);
  }
  for (const dataISO of ['1990-07-15', '1999-01-20', '2015-06-15', '2001-06-15']) {
    for (let m = 0; m < 4; m++) assert.ok(!doisPontosNaMesmaFrase(respostaParaAnimalChines(dataISO, m).texto), `${dataISO} modelo ${m}`);
  }
});

test('Reels: roteiro de 9s com céu, gancho, virada, chamada e trilha', () => {
  const urls = { ceu: 'https://x/ceu.jpg', r1: 'https://x/r1.png', r2: 'https://x/r2.png', r3: 'https://x/r3.png' };
  const r = roteiroReels({ urls, trilha: 'https://x/trilha.mp3' });
  assert.equal(r.output_format, 'mp4');
  assert.equal(r.width, 1080);
  assert.equal(r.height, 1920);
  assert.equal(r.duration, DURACAO_REELS);
  assert.ok(DURACAO_REELS >= 7 && DURACAO_REELS <= 10);
  const imgs = r.elements.filter((e) => e.type === 'image');
  assert.deepEqual(imgs.map((e) => e.source), [urls.ceu, urls.r1, urls.r2, urls.r3]);
  assert.equal(imgs[0].animations[0].type, 'scale'); // céu com zoom lento
  for (let k = 2; k < imgs.length; k++) assert.ok(imgs[k].time >= imgs[k - 1].time + imgs[k - 1].duration - 0.01, 'textos em sequência, sem sobrepor');
  assert.ok(imgs.every((e) => e.time + e.duration <= DURACAO_REELS + 1e-9));
  const audio = r.elements.find((e) => e.type === 'audio');
  assert.equal(audio.source, 'https://x/trilha.mp3');
  assert.ok(audio.audio_fade_out > 0);
  assert.equal(roteiroReels({ urls }).elements.some((e) => e.type === 'audio'), false);
});

test('Reels: trilha alterna pelo dia e ignora o que não é https', () => {
  const lista = 'https://a/1.mp3, https://a/2.mp3,https://a/3.mp3 http://inseguro/4.mp3';
  const dias = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'].map((d) => trilhaDoDia(d, lista));
  assert.equal(new Set(dias).size, 3);
  assert.ok(dias.every((t) => t.startsWith('https://')));
  assert.equal(trilhaDoDia('2026-12-01', ''), null);
});

test('chamada das respostas: "Seu mapa é grátis", dentro do vocabulário da marca', async () => {
  const { problemasDoTexto } = await import('../lib/socialEditorial.js');
  assert.equal(CTA_RESPOSTA, 'Seu mapa é grátis: link na bio.');
  assert.deepEqual(problemasDoTexto(CTA_RESPOSTA), []);
  // a resposta inteira (número + chamada) também passa, nos 4 modelos
  for (const m of [0, 1, 2, 3]) assert.deepEqual(problemasDoTexto(respostaParaData('1990-07-14', m).texto), [], `modelo ${m}`);
  // as respostas novas (Ano Pessoal 2027 e Psicomatriz) também, nos 4 modelos
  for (const m of [0, 1, 2, 3]) {
    assert.deepEqual(problemasDoTexto(respostaParaAnoPessoal('1990-07-14', m).texto), [], `ano pessoal modelo ${m}`);
    assert.deepEqual(problemasDoTexto(respostaParaPsicomatriz('1990-07-14', m).texto), [], `psicomatriz modelo ${m}`);
  }
});

test('tabela dos números (a do bot, do Manual e das páginas): nenhum campo fora das regras da marca', async () => {
  const { problemasDoTexto } = await import('../lib/socialEditorial.js');
  const { NUMERO_PROFUNDO } = await import('../lib/manualgenerator.js');
  for (const [n, campos] of Object.entries(NUMERO_PROFUNDO)) {
    for (const [campo, texto] of Object.entries(campos)) assert.deepEqual(problemasDoTexto(texto), [], `${n}.${campo}: ${texto}`);
  }
  // revisão de nov/2026: sem "cura" na essência do 33 e sem "ansiedade" na sombra do 11
  assert.equal(NUMERO_PROFUNDO[33].essencia, 'amor elevado, cuidado que transforma e presença que ajuda o outro a se reerguer');
  assert.equal(NUMERO_PROFUNDO[11].sombra, 'mente acelerada, sobrecarga e excesso de estímulo interno');
  // datas que dão 33 e 11: as 4 respostas do bot passam
  for (const data of ['1990-07-16', '1990-07-12']) {
    for (const m of [0, 1, 2, 3]) assert.deepEqual(problemasDoTexto(respostaParaData(data, m).texto), [], `${data} modelo ${m}`);
  }
});

test('"Comenta MAPA" (dez/2026): reconhece "mapa" sem diferenciar maiúscula nem acento; público curto + link do /comecar no direct', () => {
  for (const t of ['MAPA', 'mapa', 'Mapa!', 'Mápa 🙏', 'quero o mapa por favor', 'mapas', ' MAPA. ']) assert.ok(pedeMapa(t), t);
  for (const t of ['amei', 'meu mapa astral diz que sou de leão e eu sempre fui muito assim desde criança', 'mapeamento', '']) assert.ok(!pedeMapa(t), t);
  const d = decidirResposta({ id: 'c-mapa-1', texto: 'MAPA', formatoPost: 'carrossel' });
  assert.equal(d.responder, true);
  assert.equal(d.tipo, 'mapa');
  assert.ok(RESPOSTAS_MAPA.includes(d.texto));
  assert.equal(d.textoSemDireto, CTA_RESPOSTA, 'sem o direct, a resposta pública leva pra bio');
  assert.match(d.direto, /https:\/\/intuitiveconcept\.com\.br\/comecar\?/);
  assert.match(d.direto, /utm_source=instagram/);
  assert.match(d.direto, /utm_medium=comentario/);
  assert.match(linkDoMapa('narrado'), /utm_campaign=narrado/);
  assert.match(linkDoMapa('carrossel'), /utm_campaign=carrossel/);
  assert.equal(diretoDoMapa('carrossel').split('\n').length, 3);
  for (const t of [...RESPOSTAS_MAPA, diretoDoMapa('carrossel').split('\n')[0], diretoDoMapa('carrossel').split('\n')[2]]) {
    assert.deepEqual(problemasDoPostSocial(t), [], t);
  }
  // a data continua respondendo como sempre (número de vida), mesmo com "mapa" junto
  const data = decidirResposta({ id: 'c-mapa-2', texto: 'mapa 14/07/1990' });
  assert.notEqual(data.tipo, 'mapa');
  assert.match(data.texto, /Deu \d|número de vida|→/i);
  // ofensa e a própria conta continuam fora
  assert.equal(decidirResposta({ id: 'c-mapa-3', texto: 'MAPA', proprio: true }).responder, false);
  // 4 respostas públicas, escolhidas pelo id do comentário
  const usadas = new Set(Array.from({ length: 40 }, (_, k) => decidirResposta({ id: `id-${k}`, texto: 'mapa' }).texto));
  assert.equal(usadas.size, 4);
});

test('série Ano Pessoal 2027 (Reels): data vira Ano Pessoal de 2027, número comentado vira o Ano N, link do mapa no direct', () => {
  const serie = { comentaFeed: 'serie_ano', formatoPost: 'remotion' };
  // data: dia + mês + 2027, nunca o número de vida
  const d = decidirResposta({ id: 's1', texto: 'Nasci 14/07/1990', ...serie }, HOJE);
  const ano = calcularAnoPessoal('1990-07-14', 2027);
  assert.equal(d.responder, true);
  assert.equal(d.tipo, 'ano');
  assert.ok(!d.texto.includes('http') && !d.textoSemDireto.includes('http'), 'nada de link em público');
  assert.ok(d.direto.includes(`/ano-pessoal-2027/${ano}`));
  assert.ok(d.direto.includes('/comecar'), 'o link do mapa vai no direct');
  assert.ok(d.direto.includes(`Ano ${ano}`) || d.direto.includes(` ${ano}`));
  // número comentado ("deu 5", "ano 7", "11", "cinco")
  for (const [texto, n] of [['deu 5', 5], ['Deu 5!', 5], ['ano 7', 7], ['11', 11], ['22', 22], ['deu cinco', 5], ['1', 1]]) {
    const r = decidirResposta({ id: `n${texto}`, texto, ...serie }, HOJE);
    assert.equal(r.responder, true, texto);
    assert.equal(r.tipo, 'ano', texto);
    assert.ok(r.texto.includes(String(n)) && !r.texto.includes('http'), texto);
    assert.ok(r.direto.includes(`/ano-pessoal-2027/${n}`), texto);
    assert.ok(r.direto.includes('/comecar'), texto);
  }
  // não é Ano Pessoal: fica sem resposta (na dúvida, não responde)
  for (const texto of ['deu 10', '15', 'nasci dia 5', 'dia 5', 'amei esse vídeo', '1 ou 2']) {
    assert.equal(anoPessoalComentado(texto), null, texto);
    assert.equal(decidirResposta({ id: `x${texto}`, texto, ...serie }, HOJE).responder, false, texto);
  }
  // "MAPA" continua com o link no direct
  assert.equal(decidirResposta({ id: 'm', texto: 'MAPA', ...serie }, HOJE).tipo, 'mapa');
  // fora da série, "deu 5" sozinho não ganha resposta (sem data)
  assert.equal(decidirResposta({ id: 'f', texto: 'deu 5', formatoPost: 'remotion' }, HOJE).responder, false);
});

test('série Ano Pessoal 2027: todas as respostas passam nas regras do post social', () => {
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 22]) {
    for (let m = 0; m < 4; m++) {
      const { texto } = respostaDoAnoPessoal(n, m);
      assert.deepEqual(problemasDoPostSocial(texto), [], `${n}/${m}: ${texto}`);
      assert.deepEqual(problemasDoPostSocial(ACAO_ANO_2027[n]), [], `ação ${n}`);
    }
  }
});
