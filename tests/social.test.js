// Testes do conteúdo da automação social (lib/social.js, lib/socialEditorial.js) — `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  temaDoDia, serieDoTema, itemDaSerie, planoDosDias, SERIES, TEMAS, dadosDoDia, reservaDoDia, normalizarConteudo,
  validarConteudo, energiaDoDia, montarLegenda, nomeDaFase, luaDoDia, contaNumeroVida, universais, tituloCurto,
  assinarImagem, conferirAssinatura, caminhoImagem, versaoConteudo, redesLigadas, chaveLigada, proximaSegunda,
  CTA_FEED, CHAMADA_MAPA, CTA_SEM_BOT, diaDaSemana, slugHashtag, FORMATOS, TEMAS_FIXOS, temaDaQuarta,
  chamadaDoTema, hashtagsDoPost, telaChamada, ehTelaChamada, fixosDoPost, ctaDaLegenda, TEMAS_COM_PEDIDO, CHAMADA_DIRETO,
} from '../lib/social.js';
import {
  GUIA_EDITORIAL, CHECKLIST_REVISAO, MECANISMOS, PENSADORES, PARES_SIGNOS, GANCHO_SOMBRA,
  problemasDoTexto, problemasDeClarezaSocial, problemasDeGeneroSocial, problemasDeTravessaoSocial, problemasDeCertezaSocial, problemasDeFatoSocial,
  acharContrasteSocial, problemasDoPostSocial, problemasDeDeterminismoSocial,
} from '../lib/socialEditorial.js';
import { calcularNumeroVida, calcularAnoPessoal } from '../lib/calculos.js';
import { calcularPsicomatriz } from '../lib/psicomatriz.js';
import { getCompatibilidade } from '../lib/compatibilidade.js';

// Semana de referência: 30/11/2026 (segunda) a 06/12/2026 (domingo).
const SEG = '2026-11-30';
const SEMANA = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'];
// mente e pensador saíram do rodízio do carrossel (dados forçados pelo tema)
const DIA_DO_TEMA = { numero: SEMANA[0], ponto_cego: SEMANA[1], mente: SEMANA[2], compat: SEMANA[3], pensador: SEMANA[4] };

test('rotação por dia da semana: todo dia tem tema', () => {
  assert.equal(diaDaSemana(SEG), 1);
  assert.deepEqual(SEMANA.map(temaDoDia), ['numero', 'ponto_cego', 'acha_numero', 'compat', 'comenta_psico', 'comenta_ano', 'semana']);
  for (const t of Object.keys(TEMAS)) assert.ok(TEMAS[t].rotulo && TEMAS[t].hashtags.length === 2);
  assert.equal(proximaSegunda('2026-11-29'), '2026-11-30'); // domingo → amanhã
  assert.equal(proximaSegunda('2026-11-30'), '2026-12-07'); // segunda → a próxima
});

test('séries: tamanhos, sem repetir antes da volta', () => {
  assert.deepEqual(SERIES.numero, [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 22, 33]);
  assert.equal(SERIES.ponto_cego.length, 12);
  assert.equal(SERIES.mente.length, MECANISMOS.length);
  assert.equal(SERIES.pensador.length, PENSADORES.length);
  assert.equal(SERIES.compat.length, 78);
  assert.equal(new Set(SERIES.compat).size, 78, '78 pares diferentes');
  for (const [serie, lista] of Object.entries(SERIES)) {
    const vistos = new Set();
    for (let i = 0; i < lista.length; i++) vistos.add(itemDaSerie(serie, i).item);
    assert.equal(vistos.size, lista.length, `${serie} repetiu antes da volta`);
    assert.equal(itemDaSerie(serie, lista.length).item, lista[0]);
    assert.equal(itemDaSerie(serie, lista.length).volta, 2);
  }
  assert.equal(new Set(PENSADORES.map((p) => p.autor)).size, 8, 'os 8 pensadores no rodízio');
  assert.equal(new Set(PARES_SIGNOS.slice(0, 12).map((p) => p[0])).size > 4, true, 'pares embaralhados');
  assert.equal(serieDoTema('comenta_ano'), null);
  assert.equal(serieDoTema('comenta_psico'), null);
  assert.equal(serieDoTema('semana'), null);
  assert.equal(serieDoTema('carta'), null);
  assert.equal(serieDoTema('acha_numero'), null);
});

test('quarta (dez/2026): carrossel interativo alternando "Acha o seu número" e "Escolhe uma carta", sem IA', () => {
  const datas = ['2026-12-02', '2026-12-09', '2026-12-16', '2026-12-23', '2026-12-30', '2027-01-06'];
  assert.deepEqual(datas.map(temaDoDia), ['acha_numero', 'carta', 'acha_numero', 'carta', 'acha_numero', 'carta']);
  for (const d of datas) assert.equal(temaDaQuarta(d), temaDoDia(d));
  for (const d of datas) {
    const dados = dadosDoDia(d);
    assert.ok(TEMAS_FIXOS.includes(dados.tema));
    for (const respostas of [true, false]) {
      const c = reservaDoDia(dados, { respostas });
      assert.equal(c.fonte, 'tabela');
      const v = validarConteudo(c, dados);
      assert.ok(v.ok, `${d}: ${v.problemas.join('; ')}`);
      assert.ok(ehTelaChamada(c.telas.at(-1)));
      // o que a IA mandasse no lugar é trocado pela tabela
      assert.deepEqual(fixosDoPost({ ...c, legenda: { ...c.legenda, gancho: 'outro' } }, dados, { respostas }), c);
    }
  }
  const carta = dadosDoDia('2026-12-09');
  assert.equal(carta.cartas.length, 3);
  const c = reservaDoDia(carta, { respostas: true });
  assert.deepEqual(c.telas.slice(1, 4).map((t) => t.titulo), carta.cartas.map((x) => `Carta ${x.posicao}: ${x.nome}`));
  assert.match(c.legenda.gancho, /Escolhe uma carta/);
  const num = dadosDoDia('2026-12-16');
  let n = num.exemplo.dia;
  while (n > 9) n = String(n).split('').reduce((a, x) => a + Number(x), 0);
  assert.equal(num.exemplo.numero, n, 'a conta do exemplo reduz o dia até 1 algarismo');
  assert.equal(num.numeros.length, 9);
});

test('plano: cada série anda só no dia dela e não mexe no estado', () => {
  const estado = { numero: 11, compat: 77 };
  const plano = planoDosDias(SEG, 14, estado);
  assert.deepEqual(estado, { numero: 11, compat: 77 });
  assert.deepEqual(plano.filter((d) => d.tema === 'numero').map((d) => itemDaSerie('numero', d.indice).item), [33, 1]);
  assert.deepEqual(plano.filter((d) => d.tema === 'compat').map((d) => d.indice), [77, 78]);
  assert.deepEqual(plano.filter((d) => d.tema === 'mente'), [], 'mente saiu do rodízio do carrossel');
  for (const d of plano.filter((x) => ['comenta_ano', 'comenta_psico', 'semana', 'carta', 'acha_numero'].includes(x.tema))) assert.equal(d.indice, null);
});

test('fase da Lua e números universais', () => {
  assert.equal(nomeDaFase(89), 'Lua Nova');
  assert.equal(nomeDaFase(179), 'Lua Crescente');
  assert.equal(nomeDaFase(185), 'Lua Cheia');
  assert.equal(nomeDaFase(300), 'Lua Minguante');
  assert.equal(luaDoDia('2026-11-24').fase, 'Lua Cheia');
  assert.equal(luaDoDia('2026-11-23').fase, 'Lua Crescente');
  // Fase + signo só no dia da fase; o signo é o do momento exato.
  assert.equal(luaDoDia('2026-11-24').rotulo, 'Lua Cheia em Gêmeos');
  assert.equal(luaDoDia('2026-11-26').rotulo, 'Lua em Câncer'); // não "Lua Cheia em Câncer"
  assert.deepEqual(luaDoDia('2026-11-26').desde, { data: '2026-11-24', signo: 'Gêmeos' });
  assert.equal(luaDoDia('2026-12-23').rotulo, 'Lua Cheia em Câncer'); // Cheia às 22h, ao meio-dia ainda em Gêmeos
  // Fases perto da meia-noite (a conta da capa, de ~0,2°, errava o dia):
  // Crescente 23/04/2026 23h31 e Nova 14/06/2026 23h54 de Brasília.
  assert.equal(luaDoDia('2026-04-23').rotulo, 'Lua Crescente em Leão');
  assert.equal(luaDoDia('2026-04-24').rotulo, 'Lua em Leão');
  assert.equal(luaDoDia('2026-06-14').rotulo, 'Lua Nova em Gêmeos');
  assert.equal(luaDoDia('2026-06-15').rotulo, 'Lua em Câncer');
  assert.equal(energiaDoDia('2026-11-26').linhas[0].valor, 'Lua em Câncer');
  assert.match(energiaDoDia('2026-11-26').fatos.fase_da_lua, /desde 24\/11, em Gêmeos/);
  assert.deepEqual(universais('2026-11-30'), { ano: 1, mes: 3, dia: 6 });
  assert.equal(universais('2029-02-09').ano, 4); // 2+0+2+9 = 13 → 4
  assert.equal(universais('2027-03-01').ano, 11); // 2+0+2+7 = 11, mestre
});

test('dados do dia: cada tema traz os fatos certos (nada inventado)', () => {
  const n = dadosDoDia(DIA_DO_TEMA.numero, 6);
  assert.equal(n.fatos.numero_de_vida, 7);
  assert.equal(n.grande, '7');
  assert.equal(dadosDoDia(DIA_DO_TEMA.ponto_cego, 7, 'ponto_cego').fatos.signo, 'Escorpião');
  const c = dadosDoDia(DIA_DO_TEMA.compat, 0);
  const [a, b] = PARES_SIGNOS[0];
  assert.equal(c.fatos.compatibilidade_pct, getCompatibilidade(a, b).score);
  assert.equal(c.fatos.cta_extra, `É de ${a}? Marca quem é de ${b}.`);
  const j = dadosDoDia(DIA_DO_TEMA.pensador, 0, 'pensador'); // pensador não está mais no rodízio semanal, forçado
  assert.equal(j.fatos.autor, 'Carl Jung');
  assert.ok(j.fatos.citacao.fonte.includes('Jung'));
  assert.ok(dadosDoDia(DIA_DO_TEMA.mente, 0, 'mente').fatos.o_que_a_pesquisa_sustenta.length > 30);
  const ano = dadosDoDia(SEMANA[5]); // sábado: comenta_ano
  assert.equal(ano.fatos.numero_do_exemplo, calcularAnoPessoal(ano.fatos.exemplo_de_data.split('/').reverse().join('-'), 2027));
  const psico = dadosDoDia(SEMANA[4]); // sexta: comenta_psico
  assert.equal(psico.fatos.primeiro_numero_do_exemplo, calcularPsicomatriz(psico.fatos.exemplo_de_data.split('/').reverse().join('-')).primeiro);
  const d = dadosDoDia(SEMANA[6]);
  assert.equal(d.dias.length, 7);
  assert.equal(d.dias[0].data, '2026-12-07');
  for (const x of [n, c, j, ano, psico, d]) assert.ok(x.energia.kin && x.energia.anjo_destes_dias && x.energia.lua);
});

test('reserva: todo item de toda série passa na checagem automática', () => {
  for (const [serie, lista] of Object.entries(SERIES)) {
    for (let i = 0; i < lista.length; i++) {
      const dados = dadosDoDia(DIA_DO_TEMA[serie], i, serie);
      const v = validarConteudo(reservaDoDia(dados), dados);
      assert.ok(v.ok, `${serie} ${dados.item}: ${v.problemas.join('; ')}`);
    }
  }
  for (const dia of SEMANA) {
    const dados = dadosDoDia(dia);
    const c = reservaDoDia(dados);
    assert.ok(validarConteudo(c, dados).ok, `${dados.tema} ${dia}: ${validarConteudo(c, dados).problemas.join('; ')}`);
    assert.equal(c.fonte, TEMAS_FIXOS.includes(dados.tema) ? 'tabela' : 'reserva');
  }
});

test('reserva (dez/2026): todo texto fixo de todo tema passa no detector do post social, com e sem o bot', () => {
  const temas = ['numero', 'ponto_cego', 'mente', 'compat', 'pensador', 'comenta_ano', 'comenta_psico', 'semana', 'carta', 'acha_numero'];
  for (let k = 0; k < 28; k++) {
    const data = `2027-01-${String(1 + k).padStart(2, '0')}`;
    for (const tema of temas) {
      const dados = dadosDoDia(data, k, tema);
      for (const respostas of [true, false]) {
        const c = reservaDoDia(dados, { respostas });
        const textos = [...c.telas.flatMap((t) => [t.titulo, t.texto, ...(t.dias || []).map((d) => d.conselho)]), c.legenda.gancho, ...c.legenda.texto, c.story?.titulo, c.story?.frase, c.reels?.gancho, c.reels?.virada]
          .filter(Boolean);
        // o que já está nos dados do site (ex. "mais eixo próprio" no caminho do 2) não conta, como em validarConteudo
        const doSite = new Set(problemasDoPostSocial(JSON.stringify(dados)));
        for (const t of textos) assert.deepEqual(problemasDoPostSocial(t).filter((x) => !doSite.has(x)), [], `${tema} ${data} (respostas=${respostas}): ${t}`);
        const tags = c.legenda.hashtags;
        assert.ok(tags.length >= 3 && tags.length <= 5, `${tema} ${data}: ${tags.length} hashtags`);
      }
    }
  }
});

test('carrossel: 6 telas, a última é a chamada do tema; domingo tem as telas dos dias', () => {
  const c = reservaDoDia(dadosDoDia(SEG, 0));
  assert.equal(c.telas.length, 6);
  assert.equal(c.telas[5].titulo, 'Comenta MAPA');
  assert.ok(c.telas[5].texto.startsWith(chamadaDoTema(dadosDoDia(SEG, 0))));
  assert.equal(c.telas[5].tiktok.titulo, 'Faz o seu mapa grátis');
  assert.match(c.telas[5].tiktok.rodape, /Link no perfil/);
  const semBot = reservaDoDia(dadosDoDia(SEG, 0), { respostas: false });
  assert.equal(semBot.telas[5].titulo, 'Faz o seu mapa grátis');
  assert.match(semBot.telas[5].rodape, /Link na bio/);
  assert.equal(c.telas[0].rotulo, '');
  assert.equal(c.telas[1].rotulo, 'O mecanismo');
  const dom = reservaDoDia(dadosDoDia(SEMANA[6]));
  assert.equal(dom.telas.length, 6);
  assert.equal(dom.telas[1].rotulo, 'O ciclo');
  assert.deepEqual(dom.telas.slice(2, 5).map((t) => t.dias.length), [2, 2, 3]);
  assert.ok(dom.dias.every((d) => d.conselho));
});

// Um rascunho "da IA" bom, pra testar normalização e validação.
function rascunhoBom(n) {
  return {
    telas: [
      { titulo: `Se você é ${n}, você provavelmente começa tudo sozinha`, texto: 'E termina cansada de carregar.' },
      { titulo: 'Por que', texto: 'A mesma decisão que te faz começar te impede de pedir apoio.' },
      { titulo: 'Na vida real', texto: 'O projeto nasce com você e morre com você, porque ninguém mais sabe onde está.' },
      { titulo: 'A virada', texto: 'Liderar bem é fazer o outro conseguir fazer, não fazer tudo sozinha.' },
      { titulo: 'Hoje', texto: 'Delegue uma tarefa pequena e não refaça.' },
    ],
    legenda: { gancho: `Se você é ${n}, isso é sobre você.`, texto: ['Linha um.', 'Linha dois.'], hashtags: ['#numerodevida'] },
    story: { titulo: 'Dia de soltar', frase: 'A Lua pede menos controle e mais escuta hoje.' },
    reels: { gancho: `Se você é ${n}, para de carregar tudo.`, virada: 'Liderar é fazer o outro conseguir.' },
  };
}

test('validação: pega número errado, hedge, promessa, emoji, citação inventada, texto longo', () => {
  const dados = dadosDoDia(SEG, 6); // número 7
  const ok = normalizarConteudo(rascunhoBom(7), dados);
  assert.ok(validarConteudo(ok, dados).ok, validarConteudo(ok, dados).problemas.join('; '));
  assert.equal(ok.telas.length, 6, 'a tela da chamada entra sozinha');

  assert.ok(validarConteudo(normalizarConteudo(rascunhoBom(8), dados), dados).problemas.some((p) => p.includes('número 7')));

  const muda = (f) => { const r = rascunhoBom(7); f(r); return validarConteudo(normalizarConteudo(r, dados), dados).problemas; };
  assert.ok(muda((r) => { r.telas[3].texto = 'Talvez você precise delegar.'; }).includes('proibido: hedge'));
  assert.ok(muda((r) => { r.telas[4].texto = 'Isso garante que o dinheiro vem.'; }).includes('proibido: promessa de resultado'));
  assert.ok(muda((r) => { r.story.frase = 'Dia lindo ✨'; }).includes('proibido: emoji'));
  assert.ok(muda((r) => { r.telas[2].texto = 'Você nunca vai mudar isso.'; }).includes('proibido: fatalismo'));
  assert.ok(muda((r) => { r.telas[3].texto = 'Como disse Jung, "a vida começa onde termina a zona de conforto de verdade".'; }).some((p) => p.startsWith('citação')));
  assert.ok(muda((r) => { r.telas[1].texto = 'x'.repeat(400); }).some((p) => p.includes('longo')));
  assert.ok(muda((r) => { r.legenda.texto = ['só uma']; }).some((p) => p.includes('legenda')));
});

test('compatibilidade: a 1ª tela nomeia os dois signos; porcentagem tem que ser a do site, nunca "X de Y"; legenda leva o "marca quem é"', () => {
  const dados = dadosDoDia(DIA_DO_TEMA.compat, 5);
  const { signo_a: a, signo_b: b, compatibilidade_pct: pct } = dados.fatos;
  const base = () => ({
    telas: [
      { titulo: `${a} e ${b}: ${pct}% de compatibilidade`, texto: 'Ninguém te conta por que essa dupla briga pelo mesmo motivo.' },
      { titulo: 'Por que', texto: 'Os elementos pedem ritmos diferentes.' },
      { titulo: 'Na vida real', texto: 'Um quer resolver agora, o outro quer pensar.' },
      { titulo: 'A virada', texto: 'O problema de verdade é cada um achar que o seu ritmo é o único certo.' },
      { titulo: 'Hoje', texto: 'Pergunte do que o outro precisa antes de responder.' },
    ],
    legenda: { gancho: `${a} e ${b}: ${pct}% de compatibilidade.`, texto: ['Linha.', 'Outra.'] },
    story: { titulo: 'Dia de ouvir', frase: 'Hoje a escuta resolve mais que a pressa.' },
    reels: { gancho: `${a} e ${b}`, virada: 'Ritmo diferente não é defeito.' },
  });
  const c = normalizarConteudo(base(), dados);
  assert.equal(c.legenda.texto.at(-1), `É de ${a}? Marca quem é de ${b}.`);
  assert.ok(validarConteudo(c, dados).ok, validarConteudo(c, dados).problemas.join('; '));

  // Porcentagem errada.
  const errada = base();
  errada.telas[0].titulo = `${a} e ${b}: ${pct === 90 ? 91 : 90}% de compatibilidade`;
  assert.ok(validarConteudo(normalizarConteudo(errada, dados), dados).problemas.some((p) => p.startsWith('porcentagem errada')));

  // Formato banido "nota X de Y", mesmo com o número certo.
  const formatoBanido = base();
  formatoBanido.telas[0].titulo = `${a} e ${b}: nota ${pct} de 94`;
  assert.ok(validarConteudo(normalizarConteudo(formatoBanido, dados), dados).problemas.some((p) => p.includes('"X de Y"')));

  // Sem mostrar nenhuma porcentagem também é válido (a regra permite não mostrar).
  const semNota = base();
  semNota.telas[0].titulo = `${a} e ${b}: o que muda entre vocês`;
  assert.ok(validarConteudo(normalizarConteudo(semNota, dados), dados).ok);
});

test('editorial: guia tem as regras pedidas; textos fixos não tropeçam nos proibidos', () => {
  for (const t of ['Comenta MAPA', 'Manual do seu Mapa', 'talvez', 'cura', 'separe com clareza', 'Citação: só a que vier nos dados', 'recomenda o site']) {
    assert.ok(GUIA_EDITORIAL.toLowerCase().includes(t.toLowerCase()), t);
  }
  // Clareza (dez/2026): a 1ª tela tem que se entender sozinha, sem jargão, sem afirmação mística absoluta.
  for (const t of ['CLAREZA', 'eixo', 'modalidade', 'Gêmeos e Sagitário', 'não é coincidência', 'você atrai']) {
    assert.ok(GUIA_EDITORIAL.includes(t), t);
  }
  // Ano Pessoal é sempre o ano civil, nunca a partir do aniversário (dez/2026).
  for (const t of ['Ano Pessoal', 'ano civil', 'aniversário']) assert.ok(GUIA_EDITORIAL.includes(t), t);
  assert.ok(CHECKLIST_REVISAO.includes('Genérico'));
  assert.ok(CHECKLIST_REVISAO.includes('Clareza'));
  for (const m of MECANISMOS) for (const k of ['gancho', 'mecanismo', 'exemplo', 'virada', 'pratica']) assert.deepEqual(problemasDoTexto(m[k]), [], `${m.id}.${k}`);
  for (const p of PENSADORES) {
    for (const k of ['resumo', 'aplicar', 'gancho']) assert.deepEqual(problemasDoTexto(p[k]), [], `${p.id}.${k}`);
    assert.ok(p.cuidado.length > 40, `${p.id} sem o cuidado (crença x pesquisa)`);
    assert.ok(p.gancho.length <= 110, `${p.id}.gancho longo demais pro Reels (${p.gancho.length} caracteres)`);
    assert.ok(!p.gancho.includes(p.autor), `${p.id}.gancho não deveria repetir o autor (fica no kicker)`);
    assert.ok(p.gancho.includes(p.ganchoDestaque), `${p.id}.ganchoDestaque não está no gancho`);
    if (p.citacao) assert.ok(p.citacao.fonte.includes(p.autor.split(' ').at(-1)), `${p.id}: fonte da citação`);
  }
  // Capa dos Reels de Sombra (dez/2026): 1 gancho por signo, sem repetir o
  // signo (fica no kicker "Sombra · <Signo>"), dentro das regras de marca.
  for (const [signo, { texto: g, destaque }] of Object.entries(GANCHO_SOMBRA)) {
    assert.deepEqual(problemasDoTexto(g), [], `GANCHO_SOMBRA.${signo}`);
    assert.deepEqual(problemasDeClarezaSocial(g), [], `GANCHO_SOMBRA.${signo} (jargão)`);
    assert.deepEqual(problemasDeGeneroSocial(g), [], `GANCHO_SOMBRA.${signo} (gênero)`);
    assert.deepEqual(problemasDeTravessaoSocial(g), [], `GANCHO_SOMBRA.${signo} (travessão)`);
    assert.deepEqual(problemasDeCertezaSocial(g), [], `GANCHO_SOMBRA.${signo} (certeza)`);
    assert.deepEqual(acharContrasteSocial(g), [], `GANCHO_SOMBRA.${signo} (contraste)`);
    assert.ok(g.length <= 110, `GANCHO_SOMBRA.${signo} longo demais pro Reels (${g.length} caracteres)`);
    assert.ok(!g.includes(signo), `GANCHO_SOMBRA.${signo} não deveria repetir o signo (fica no kicker)`);
    assert.ok(g.includes(destaque), `GANCHO_SOMBRA.${signo}.destaque não está no texto`);
  }
});

test('jargão social: pega "eixo"/"modalidade"/"patina na execução" só quando a IA escreve, não quando é dado do site', () => {
  assert.deepEqual(problemasDeClarezaSocial('Os dois signos ficam no mesmo eixo do zodíaco.'), ['jargão (eixo)']);
  assert.deepEqual(problemasDeClarezaSocial('A modalidade de cada um pesa na conta.'), ['jargão (modalidade)']);
  assert.deepEqual(problemasDeClarezaSocial('O projeto patina na execução.'), ['jargão (patina na execução)']);
  assert.deepEqual(problemasDeClarezaSocial('Texto qualquer sem jargão.'), []);

  // Dentro de validarConteudo, jargão vindo dos dados (ex.: "eixo" no sentido
  // comum de "centro", num campo do número) não conta — só quando a IA mesmo escreve.
  const dados = { tema: 'numero', fatos: { numero_de_vida: 2, essencia: 'sensibilidade', forca: 'empatia', sombra: 'se sacrificar demais', caminho: 'mais eixo próprio e limites' } };
  const boa = normalizarConteudo({
    telas: [
      { titulo: 'Se você é 2, você sente tudo com muita intensidade', texto: 'Isso te deixa perto das pessoas.' },
      { titulo: 'Por que', texto: 'Você sente primeiro, pensa depois.' },
      { titulo: 'Na vida real', texto: 'Um comentário atravessado estraga o seu dia inteiro.' },
      { titulo: 'A virada', texto: 'Sentir fundo é profundidade, não fraqueza.' },
      { titulo: 'Hoje', texto: `Escolha uma situação de hoje e responda a ela pelo caminho do 2: ${dados.fatos.caminho}.` },
    ],
    legenda: { gancho: 'Se você é 2, isso é sobre você.', texto: ['Linha.', 'Outra.'] },
    story: { titulo: 'Dia sensível', frase: 'Hoje pede mais escuta do que pressa.' },
    reels: { gancho: 'Se você é 2, para de se culpar por sentir demais.', virada: 'Sentir fundo é profundidade.' },
  }, dados);
  assert.ok(validarConteudo(boa, dados).ok, validarConteudo(boa, dados).problemas.join('; '));

  // Mas se a IA escreve "modalidade" (que não está nos dados deste tema), pega.
  const ruim = normalizarConteudo({
    ...boa, telas: boa.telas.map((t, i) => (i === 1 ? { ...t, texto: 'Isso tem a ver com a sua modalidade de agir.' } : t)),
  }, dados);
  assert.ok(validarConteudo(ruim, dados).problemas.some((p) => p.includes('jargão (modalidade)')));
});

test('proibidos: pega afirmação mística absoluta, mas não a versão qualificada ("às vezes")', () => {
  assert.deepEqual(problemasDoTexto('Você atrai Sagitário o tempo todo. Não é coincidência.'), ['afirmação mística absoluta']);
  assert.deepEqual(problemasDoTexto('Isso estava escrito desde sempre.'), ['afirmação mística absoluta']);
  assert.deepEqual(problemasDoTexto('Você sempre atrai o mesmo tipo de parceiro.'), ['afirmação mística absoluta']);
  // Qualificado ("às vezes"), não é uma afirmação absoluta: não pega.
  assert.deepEqual(problemasDoTexto('O tipo que você atrai às vezes é só o tipo que te é familiar.'), []);
});

// Correções de dez/2026, a partir da auditoria dos posts já publicados.

test('Lua: a fase citada na legenda/nas telas tem que bater com os dias reais da semana', () => {
  const dados = dadosDoDia(SEMANA[6]); // domingo, tema 'semana'
  const reais = dados.dias.map((d) => d.fase);
  const faseReal1 = reais[0];
  const faseInventada = ['Lua Nova', 'Lua Crescente', 'Lua Cheia', 'Lua Minguante'].find((f) => f !== faseReal1);
  const outraPresente = reais.find((f) => f !== faseReal1) || faseReal1;

  const conteudo = (ganchoLegenda, textoTela0) => normalizarConteudo({
    telas: [
      { titulo: 'A energia da sua semana', texto: textoTela0 },
      { titulo: 'O ciclo', texto: 'Pano de fundo coletivo da semana.' },
    ],
    legenda: { gancho: ganchoLegenda, texto: ['Lua, Kin e número de cada dia.', 'Salva pra consultar.'] },
    story: { titulo: 'Dia de pausa', frase: 'Hoje pede um passo de cada vez.' },
    reels: { gancho: ganchoLegenda.slice(0, 80), virada: 'Cada dia tem o seu próprio ritmo.' },
    dias: dados.dias.map((d) => ({ data: d.data, conselho: `${d.lua}: um passo por vez.` })),
  }, dados);

  // Diz a fase certa do 1º dia: passa.
  const bom = conteudo(`A semana começa com ${faseReal1}.`, 'Lua, Kin e número de cada dia.');
  assert.ok(validarConteudo(bom, dados).ok, validarConteudo(bom, dados).problemas.join('; '));

  // "Começa com" uma fase que não é a do 1º dia real: pega (o bug que a Bianca achou).
  const errado = conteudo(`A semana começa com ${faseInventada}.`, 'Lua, Kin e número de cada dia.');
  assert.ok(validarConteudo(errado, dados).problemas.some((p) => p.includes('fase da Lua errada') && p.includes('começa')));

  // "A semana inteira X" quando nem todo dia está em X: pega.
  if (outraPresente !== faseReal1) {
    const inteira = conteudo('A energia da sua semana.', `A Lua passa a semana inteira ${faseReal1.replace('Lua ', '')}.`);
    assert.ok(validarConteudo(inteira, dados).problemas.some((p) => p.includes('semana inteira')));
  }
});

test('contraste por negação ("não é X, é Y"): pega quando a IA escreve, não quando já vem dos dados', () => {
  const dados = dadosDoDia(DIA_DO_TEMA.numero, 1); // número 2
  const comContraste = normalizarConteudo({
    telas: [
      { titulo: 'Se você é 2, isso é sobre você', texto: 'Sente tudo com intensidade.' },
      { titulo: 'Por que', texto: 'Sente primeiro, pensa depois.' },
      { titulo: 'Na vida real', texto: 'Um comentário atravessado estraga o seu dia.' },
      { titulo: 'A virada', texto: 'Não é orgulho. É medo de se expor.' },
      { titulo: 'Hoje', texto: 'Nomeie o que sente antes de reagir.' },
    ],
    legenda: { gancho: 'Se você é 2, isso é sobre você.', texto: ['Linha.', 'Outra.'] },
    story: { titulo: 'Dia sensível', frase: 'Hoje pede mais escuta.' },
    reels: { gancho: 'Se você é 2, para de se culpar.', virada: 'Não é orgulho, é medo de se expor.' },
  }, dados);
  const problemas = validarConteudo(comContraste, dados).problemas;
  assert.ok(problemas.some((p) => p.startsWith('contraste por negação')), problemas.join('; '));

  // O mesmo detector não reprova a reserva (que usa "virada" dos próprios MECANISMOS/dados).
  assert.ok(validarConteudo(reservaDoDia(dados), dados).ok);
});

test('contraste por negação: libera negação factual comum ("não se reduzem", "não some", "não mente")', () => {
  // O detector do Manual (acharContrastes) pegaria essas pelo padrão "não X: Y"
  // com dois-pontos, mas aqui é regra de numerologia/astrologia, não o cacoete
  // de IA — o detector dos posts sociais é mais estreito de propósito.
  for (const t of [
    '11, 22 e 33 não se reduzem: são números mestres.',
    'A sombra não some: ela aparece projetada nos outros.',
    'A intuição não mente, ela sente primeiro.',
  ]) assert.deepEqual(acharContrasteSocial(t), [], t);

  const dados = dadosDoDia(DIA_DO_TEMA.numero, 9); // número 11
  const semContrasteReal = normalizarConteudo({
    telas: [
      { titulo: 'Se você é 11, isso é sobre você', texto: 'Sente demais e capta o clima da sala.' },
      { titulo: 'Por que', texto: 'Sente primeiro, processa depois.' },
      { titulo: 'Na vida real', texto: 'Sai de uma reunião e já sabe quem estava tenso.' },
      { titulo: 'A virada', texto: '11, 22 e 33 não se reduzem: carregam a força do número mestre.' },
      { titulo: 'Hoje', texto: 'Separe o que é seu do que é do ambiente antes de reagir.' },
    ],
    legenda: { gancho: 'Se você é 11, isso é sobre você.', texto: ['A sombra não some: ela aparece projetada.', 'Outra linha.'] },
    story: { titulo: 'Dia sensível', frase: 'A intuição não mente, ela sente primeiro.' },
    reels: { gancho: 'Se você é 11, para de absorver tudo.', virada: 'Separe o que é seu do que é do ambiente.' },
  }, dados);
  assert.ok(validarConteudo(semContrasteReal, dados).ok, validarConteudo(semContrasteReal, dados).problemas.join('; '));
});

test('gênero: adjetivo marcado sobre "você"/"quem" pega; outro uso da mesma palavra não', () => {
  assert.deepEqual(problemasDeGeneroSocial('Hoje você está esgotada e não percebeu.'), ['gênero (esgotado/esgotada)']);
  assert.deepEqual(problemasDeGeneroSocial('Quem já foi rejeitado some de vez.'), ['gênero (rejeitado/rejeitada)']);
  assert.deepEqual(problemasDeGeneroSocial('Você acha que está certo, mas duvida.'), ['gênero (certo/certa)']);
  assert.deepEqual(problemasDeGeneroSocial('Quem se acha azarada desiste antes.'), ['gênero (azarado/azarada)']);
  assert.deepEqual(problemasDeGeneroSocial('Você é rápido demais pra tudo.'), ['gênero (rápido/rápida)']);
  // "certa"/"certo" fora do contexto de "você"/"quem": não pega.
  assert.deepEqual(problemasDeGeneroSocial('A resposta certa chega na hora certa.'), []);

  const dados = dadosDoDia(DIA_DO_TEMA.numero, 0); // número 1
  const ruim = normalizarConteudo({
    telas: [
      { titulo: 'Se você é 1, isso é sobre você', texto: 'Você começa tudo.' },
      { titulo: 'Por que', texto: 'Decide rápido.' },
      { titulo: 'Na vida real', texto: 'Hoje você está esgotada de tanto carregar.' },
      { titulo: 'A virada', texto: 'Peça apoio antes de continuar.' },
      { titulo: 'Hoje', texto: 'Delegue uma tarefa pequena.' },
    ],
    legenda: { gancho: 'Se você é 1, isso é sobre você.', texto: ['Linha.', 'Outra.'] },
    story: { titulo: 'Dia de pedir ajuda', frase: 'Hoje pede apoio.' },
    reels: { gancho: 'Se você é 1, pare de carregar tudo.', virada: 'Peça apoio antes de continuar.' },
  }, dados);
  assert.ok(validarConteudo(ruim, dados).problemas.some((p) => p.includes('gênero (esgotado/esgotada)')));
});

test('jargão social: cardinal/fixo/mutável pegam até nos temas em que a modalidade é dado (compat, sombra)', () => {
  assert.deepEqual(problemasDeClarezaSocial('Os dois são do mesmo grupo cardinal.'), ['jargão (cardinal)']);
  assert.deepEqual(problemasDeClarezaSocial('Ela é de um signo fixo, ele é mutável.'), ['jargão (fixo/fixa)', 'jargão (mutável)']);
  assert.deepEqual(problemasDeClarezaSocial('Terra Fixa pede constância.'), ['jargão (fixo/fixa)']);

  // Compat: a MODALIDADE em si é dado (modalidade_a/modalidade_b = "Fixo"/"Cardinal"/…),
  // mas isso não pode perdoar a IA escrevendo esse jargão no post: sem a correção
  // de validarConteudo (tirar modalidade* antes da exceção), isso passaria batido.
  const dados = dadosDoDia(DIA_DO_TEMA.compat, 0);
  const comJargao = normalizarConteudo({
    telas: [
      { titulo: `${dados.fatos.signo_a} e ${dados.fatos.signo_b}: ${dados.fatos.compatibilidade_pct}% de compatibilidade`, texto: 'Ninguém te conta por que brigam.' },
      { titulo: 'Por que', texto: `A modalidade ${dados.fatos.modalidade_a} pesa mais do que parece.` },
      { titulo: 'Na vida real', texto: 'Um quer resolver agora, o outro quer pensar.' },
      { titulo: 'A virada', texto: 'Ritmo diferente não precisa ser visto como defeito.' },
      { titulo: 'Hoje', texto: 'Pergunte do que o outro precisa.' },
    ],
    legenda: { gancho: `${dados.fatos.signo_a} e ${dados.fatos.signo_b}.`, texto: ['Linha.', 'Outra.'] },
    story: { titulo: 'Dia de ouvir', frase: 'A escuta resolve mais que a pressa.' },
    reels: { gancho: `${dados.fatos.signo_a} e ${dados.fatos.signo_b}`, virada: 'Ritmo diferente não é defeito.' },
  }, dados);
  assert.ok(validarConteudo(comJargao, dados).problemas.some((p) => p.includes('jargão (modalidade)')));
});

test('certeza absoluta: "você veio pra"/"você está aqui pra"/"quanto mais longe…" pegam só nos posts sociais', () => {
  assert.deepEqual(problemasDeCertezaSocial('Você veio pra construir isso com as próprias mãos.'), ['certeza absoluta (você veio pra)']);
  assert.deepEqual(problemasDeCertezaSocial('Você está aqui pra aprender essa lição.'), ['certeza absoluta (você está aqui pra)']);
  assert.deepEqual(problemasDeCertezaSocial('Quanto mais longe você está do seu número, mais perdida se sente.'), ['certeza absoluta (quanto mais longe você está…, mais…)']);
  assert.deepEqual(problemasDeCertezaSocial('Você veio de São Paulo pra construir isso.'), []); // "veio de", não "veio pra"

  // Essa frase já existe de propósito na seção dos outros sistemas do Manual
  // (lib/mapaSintese.js): fora dos posts sociais ela não é proibida.
  assert.deepEqual(problemasDoTexto('Você veio pra construir coisas que duram.'), []);
});

test('fato errado (dez/2026): "Ano Pessoal...aniversário" pega em qualquer ordem; Ano Pessoal e aniversário sozinhos não pegam', () => {
  const motivo = 'Ano Pessoal muda no 1º de janeiro, não no aniversário';
  assert.deepEqual(problemasDeFatoSocial('O seu Ano Pessoal de 2027 começa no seu aniversário.'), [motivo]);
  assert.deepEqual(problemasDeFatoSocial('No seu aniversário, o Ano Pessoal muda pra um número novo.'), [motivo]);
  assert.deepEqual(problemasDeFatoSocial('O Ano Pessoal de 2027 vale o ano civil inteiro, de janeiro a dezembro.'), []);
  assert.deepEqual(problemasDeFatoSocial('Hoje é aniversário de alguém especial.'), []);
  assert.deepEqual(problemasDeFatoSocial(''), []);

  // dadosDoDia do tema: a "vigencia" explica o fato certo SEM citar aniversário
  // (senão a exceção do validarConteudo ia perdoar a IA escrevendo isso errado)
  const dados = dadosDoDia(SEMANA[5], 0, 'comenta_ano'); // sábado: comenta_ano
  assert.ok(dados.fatos.vigencia.includes('ano civil'));
  assert.deepEqual(problemasDeFatoSocial(dados.fatos.vigencia), []);

  // validarConteudo pega de verdade, mesmo com "vigencia" nos dados (a
  // exceção não perdoa: o dado certo não usa a mesma palavra-gatilho)
  const ruim = normalizarConteudo({
    telas: [
      { titulo: `Comenta sua data que a gente te diz o seu Ano Pessoal de 2027`, texto: 'O Ano Pessoal muda no seu aniversário, não em janeiro.' },
      { titulo: 'Como se calcula', texto: 'Soma o dia e o mês com os dígitos de 2027.' },
      { titulo: `Exemplo: ${dados.fatos.exemplo_de_data}`, texto: `Ano Pessoal ${dados.fatos.numero_do_exemplo}.` },
      { titulo: 'Números mestres', texto: '11 e 22 não se reduzem.' },
      { titulo: 'Agora é você', texto: 'Escreve a sua data aqui embaixo.' },
    ],
    legenda: { gancho: 'Comenta sua data que a gente te diz o seu Ano Pessoal de 2027.', texto: ['Escreve aqui embaixo.', `Exemplo: ${dados.fatos.exemplo_de_data}.`, 'Resultado completo no site: link na bio.'] },
    story: { titulo: 'Seu Ano Pessoal', frase: 'Hoje é um bom dia pra comentar sua data.' },
    reels: { gancho: 'Comenta sua data que a gente te diz o seu Ano Pessoal de 2027.', virada: 'O resultado vem nos comentários.' },
  }, dados);
  const v = validarConteudo(ruim, dados);
  assert.ok(v.problemas.some((p) => p === `proibido: ${motivo}`), JSON.stringify(v.problemas));
});

test('travessão: proibido só nos posts sociais; a compatibilidade não carrega mais travessão nos DADOS', () => {
  assert.deepEqual(problemasDeTravessaoSocial('Isso aqui — veja bem — muda tudo.'), ['travessão (troque por dois-pontos ou ponto)']);
  assert.deepEqual(problemasDeTravessaoSocial('Frase sem travessão nenhum.'), []);

  // lib/compatibilidade.js (usado também em /compatibilidade, fora do escopo
  // desta correção) tem travessão em vários pares — dadosDoDia sanitiza só
  // pro social (semTravessao), então o post nunca carrega esse travessão.
  for (let i = 0; i < PARES_SIGNOS.length; i++) {
    const dados = dadosDoDia(SEG, i, 'compat');
    for (const campo of ['texto_do_site', 'leitura_do_par', 'traco_a', 'traco_b']) {
      assert.ok(!/[—–]/.test(dados.fatos[campo]), `${dados.item} ${campo}: ${dados.fatos[campo]}`);
    }
  }
});

test('story: dados calculados sempre; título e frase da IA quando há', () => {
  const e = energiaDoDia('2026-11-24');
  assert.deepEqual(e.linhas.map((l) => l.rotulo), ['Lua', 'Kin do dia', 'Anjo destes dias']);
  assert.ok(e.titulo.startsWith('Dia '));
  const ia = energiaDoDia('2026-11-24', { titulo: 'Fala menos', frase: 'Hoje quem escuta decide.' });
  assert.equal(ia.titulo, 'Fala menos');
  assert.deepEqual(ia.linhas, e.linhas);
});

test('legenda: gancho, texto, chamada do tema + "Comenta MAPA" (com o bot) e 3 a 5 hashtags', () => {
  const leg = montarLegenda({ gancho: 'Gancho.', texto: ['A.', 'B.'], hashtags: ['#tema'], chamada: 'Quer o seu?' }, { respostas: true });
  const linhas = leg.split('\n');
  assert.equal(linhas[0], 'Gancho.');
  assert.ok(leg.includes(`\n\nQuer o seu? ${CHAMADA_MAPA}\n\n`));
  const tags = linhas.at(-1).split(' ');
  assert.ok(tags.length >= 3 && tags.length <= 5, 'completa até 3 com as de reserva');
  assert.equal(tags[0], '#tema');
  // sem o bot: a mesma frase do tema + "Link na bio."
  assert.ok(montarLegenda({ gancho: 'G.', texto: [], chamada: 'Quer o seu?' }).includes(`Quer o seu? ${CTA_SEM_BOT}`));
  // sem frase do tema (conteúdo antigo): a chamada padrão
  assert.ok(montarLegenda({ gancho: 'G.', texto: [] }, { respostas: true }).includes(CTA_FEED));
  assert.equal(ctaDaLegenda('X.', { respostas: true }), `X. ${CHAMADA_MAPA}`);
  // nunca mais de 5
  assert.equal(montarLegenda({ gancho: 'G.', texto: [], hashtags: ['#a', '#b', '#c', '#d', '#e', '#f', '#g'] }).split('\n').at(-1).split(' ').length, 5);
  // cta explícito (TikTok) ganha da chamada
  assert.ok(montarLegenda({ gancho: 'G.', texto: [], chamada: 'X.', cta: 'Faz o seu mapa grátis: link no perfil.' }).includes('link no perfil'));
  assert.ok(tituloCurto('a '.repeat(80)).length <= 90);
});

test('um pedido de comentário por post (dez/2026): data, número e carta não pedem "MAPA"; o resto pede', () => {
  assert.equal(ctaDaLegenda('X.', { respostas: true, pedeComentario: true }), `X. ${CHAMADA_DIRETO}`);
  assert.equal(ctaDaLegenda('X.', { respostas: false, pedeComentario: true }), `X. ${CTA_SEM_BOT}`);
  assert.deepEqual(problemasDoPostSocial(CHAMADA_DIRETO), []);
  const temas = ['numero', 'ponto_cego', 'compat', 'semana', 'comenta_ano', 'comenta_psico', 'carta', 'acha_numero', 'mente', 'pensador'];
  for (let k = 0; k < 14; k++) {
    const data = `2027-03-${String(1 + k).padStart(2, '0')}`;
    for (const tema of temas) {
      const dados = dadosDoDia(data, k, tema);
      const c = reservaDoDia(dados, { respostas: true });
      assert.equal(c.legenda.pedeComentario, TEMAS_COM_PEDIDO.includes(tema), tema);
      const leg = montarLegenda(c.legenda, { respostas: true });
      if (TEMAS_COM_PEDIDO.includes(tema)) {
        assert.doesNotMatch(leg, /Comenta MAPA/, `${tema} ${data}`);
        assert.ok(leg.includes(CHAMADA_DIRETO), `${tema} ${data}`);
        assert.doesNotMatch(c.telas.at(-1).titulo, /Comenta MAPA/);
      } else {
        assert.ok(leg.includes(CHAMADA_MAPA), `${tema} ${data}`);
      }
      // o pedido do formato aparece uma vez só ("Comenta …"); a quinta pede
      // pra marcar alguém, que não é comentário com resposta do bot
      assert.ok((leg.match(/\bComenta\b/g) || []).length <= 1, `${tema} ${data}: ${leg}`);
      assert.ok(validarConteudo(c, dados).ok, `${tema} ${data}: ${validarConteudo(c, dados).problemas}`);
    }
  }
});

test('chamada por tema: específica do assunto, nunca a mesma frase em todos os temas', () => {
  const temas = ['numero', 'ponto_cego', 'mente', 'compat', 'pensador', 'comenta_ano', 'comenta_psico', 'semana', 'carta', 'acha_numero'];
  const frases = new Set();
  for (const tema of temas) {
    const dados = dadosDoDia('2027-01-04', 3, tema);
    const ch = chamadaDoTema(dados);
    frases.add(ch);
    assert.deepEqual(problemasDoPostSocial(ch), [], `${tema}: ${ch}`);
    assert.doesNotMatch(ch, /link na bio|comenta mapa/i);
    const t = telaChamada(dados, { respostas: true });
    assert.ok(ehTelaChamada(t));
    // um pedido de comentário por post: os temas que já pedem data, número ou
    // carta não pedem "MAPA" (o link vai no direct junto com a resposta)
    if (TEMAS_COM_PEDIDO.includes(tema)) {
      assert.equal(t.titulo, 'Faz o seu mapa grátis');
      assert.equal(t.texto, `${ch} ${CHAMADA_DIRETO}`);
    } else {
      assert.equal(t.titulo, 'Comenta MAPA');
    }
    assert.ok(t.texto.length <= 300);
  }
  assert.ok(frases.size >= 8, `${frases.size} frases diferentes`);
  assert.match(chamadaDoTema(dadosDoDia('2027-01-04', 6, 'numero')), /\b7\b/, 'a do número cita o número');
});

test('hashtags (dez/2026): 3 a 5, do tema do dia, mudando entre dias; nada de bloco fixo', () => {
  const vistos = new Map();
  for (let k = 0; k < 21; k++) {
    const data = `2027-02-${String(1 + k).padStart(2, '0')}`;
    for (const tema of ['numero', 'ponto_cego', 'compat', 'semana', 'comenta_ano', 'comenta_psico', 'carta', 'acha_numero', 'mente', 'pensador']) {
      const tags = hashtagsDoPost(dadosDoDia(data, k, tema));
      assert.ok(tags.length >= 3 && tags.length <= 5, `${tema} ${data}: ${tags.join(' ')}`);
      assert.equal(new Set(tags).size, tags.length);
      for (const t of tags) assert.match(t, /^#[a-z0-9]+$/);
      if (tema !== 'compat') assert.ok(!tags.includes('#compatibilidade'), `${tema} com #compatibilidade`);
      if (!vistos.has(tema)) vistos.set(tema, new Set());
      vistos.get(tema).add(tags.join(' '));
    }
  }
  for (const [tema, blocos] of vistos) assert.ok(blocos.size >= 3, `${tema}: o mesmo bloco todo dia`);
  // a sombra de Gêmeos leva #gemeos e nada de compatibilidade
  const gemeos = hashtagsDoPost(dadosDoDia('2027-02-02', 2, 'ponto_cego'));
  assert.ok(gemeos.includes('#gemeos'), gemeos.join(' '));
});

test('sábado: a conta do exemplo bate com calcularNumeroVida', () => {
  for (const dataBR of ['28/11/1994', '29/11/1999', '09/09/1989', '11/02/1990']) {
    const [d, m, y] = dataBR.split('/');
    assert.equal(contaNumeroVida(dataBR).numero, calcularNumeroVida(`${y}-${m}-${d}`), dataBR);
  }
});

test('URL da imagem assinada: data, formato, item e versão', () => {
  const seg = 'segredo-teste';
  const t = assinarImagem({ data: SEG, formato: 'c2', indice: 3, v: 'abc123' }, seg);
  assert.ok(conferirAssinatura({ data: SEG, formato: 'c2', indice: 3, v: 'abc123', t }, seg));
  assert.ok(!conferirAssinatura({ data: SEG, formato: 'c2', indice: 3, v: 'outra', t }, seg));
  assert.ok(!conferirAssinatura({ data: SEG, formato: 'c3', indice: 3, v: 'abc123', t }, seg));
  assert.ok(!conferirAssinatura({ data: SEG, formato: 'c2', indice: 3, v: 'abc123', t }, 'outro'));
  assert.match(caminhoImagem({ data: SEG, formato: 'r1', indice: 0, v: 'abc' }, seg), /^\/api\/social\/imagem\/2026-11-30\/r1\.png\?i=0&v=abc&t=[0-9a-f]{32}$/);
  assert.match(caminhoImagem({ data: SEG, formato: 'story' }, seg), /story\.jpg\?t=/);
  assert.notEqual(versaoConteudo({ a: 1 }), versaoConteudo({ a: 2 }));
});

test('URL da capa do Reels (cover_url, dez/2026): formato existe, "texto" entra na assinatura', () => {
  assert.deepEqual(FORMATOS.capa, { width: 1080, height: 1920, ext: 'jpg' });
  const seg = 'segredo-teste';
  const t1 = assinarImagem({ data: SEG, formato: 'capa', indice: 0, v: '' }, seg);
  const t2 = assinarImagem({ data: SEG, formato: 'capa', indice: 0, v: '', texto: 'Escolhe uma carta' }, seg);
  assert.notEqual(t1, t2, 'o texto da capa faz parte da assinatura');
  assert.ok(conferirAssinatura({ data: SEG, formato: 'capa', indice: 0, v: '', texto: 'Escolhe uma carta', t: t2 }, seg));
  assert.ok(!conferirAssinatura({ data: SEG, formato: 'capa', indice: 0, v: '', texto: 'outro texto', t: t2 }, seg), 'texto trocado invalida a assinatura');
  assert.match(caminhoImagem({ data: SEG, formato: 'capa', indice: 0, texto: 'Escolhe uma carta' }, seg), /texto=Escolhe(%20|\+)uma(%20|\+)carta/);

  // "visual" (dez/2026, as cartas/a grade de número na capa dos interativos) também entra na assinatura.
  const t3 = assinarImagem({ data: SEG, formato: 'capa', indice: 0, v: '', texto: 'Escolhe uma carta', visual: 'cartas' }, seg);
  assert.notEqual(t2, t3, 'o visual da capa faz parte da assinatura');
  assert.ok(conferirAssinatura({ data: SEG, formato: 'capa', indice: 0, v: '', texto: 'Escolhe uma carta', visual: 'cartas', t: t3 }, seg));
  assert.ok(!conferirAssinatura({ data: SEG, formato: 'capa', indice: 0, v: '', texto: 'Escolhe uma carta', visual: 'numero:7', t: t3 }, seg), 'visual trocado invalida a assinatura');
  assert.match(caminhoImagem({ data: SEG, formato: 'capa', indice: 0, visual: 'numero:7' }, seg), /visual=numero(%3A|:)7/);
});

test('chaves liga/desliga', () => {
  assert.deepEqual(redesLigadas(undefined), []);
  assert.deepEqual(redesLigadas('on'), ['instagram', 'tiktok']);
  assert.deepEqual(redesLigadas('instagram'), ['instagram']);
  assert.ok(chaveLigada('on'));
  assert.ok(!chaveLigada('off'));
  assert.ok(!chaveLigada(undefined));
});

// ── leitura do JSON da IA ─────────────────────────────────────────────────
import { _parseJSON } from '../lib/ia.js';

test('JSON da IA: aceita cerca de código e texto antes/depois', () => {
  assert.deepEqual(_parseJSON('```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(_parseJSON('Aqui está a revisão:\n{"aprovado": true, "problemas": []}\nQualquer coisa, me avise.'), { aprovado: true, problemas: [] });
  assert.deepEqual(_parseJSON('{"t": "linha 1\nlinha 2"}'), { t: 'linha 1\nlinha 2' });
  assert.throws(() => _parseJSON('sem json nenhum'));
});

test('validação: conselho do dia longo demais (domingo) vai pra revisão', () => {
  const dados = dadosDoDia('2026-11-29', null);
  assert.equal(dados.tema, 'semana');
  const ok = reservaDoDia(dados);
  assert.ok(validarConteudo(ok, dados).ok, JSON.stringify(validarConteudo(ok, dados).problemas));
  const longo = { ...ok, dias: ok.dias.map((d, k) => (k === 2 ? { ...d, conselho: 'Um conselho comprido demais pra caber na arte. '.repeat(4).trim() } : d)) };
  const p = validarConteudo(longo, dados).problemas;
  assert.ok(p.some((x) => /^conselho de 2026-12-02 longo \(\d+ caracteres; máximo 130/.test(x)), JSON.stringify(p));
});

test('hashtags: pensador leva a do autor, nunca #leidaatracao; a IA não decide', () => {
  assert.equal(slugHashtag('Florence Scovel Shinn'), 'florencescovelshinn');
  assert.equal(slugHashtag('Carl Jung'), 'carljung');
  // pensador não está mais no rodízio semanal (dez/2026: sexta virou comenta_psico);
  // o código e a série continuam, forçados por temaForcado.
  const sexta = '2026-11-27';
  for (let i = 0; i < PENSADORES.length; i++) {
    const dados = dadosDoDia(sexta, i, 'pensador');
    const c = normalizarConteudo({ ...reservaDoDia(dados), legenda: { gancho: 'G.', texto: ['A.', 'B.'], hashtags: ['#leidaatracao', '#outra'] } }, dados, 'ia');
    // a do autor primeiro, depois as do tema; o que a IA mandou não entra
    assert.equal(c.legenda.hashtags[0], `#${slugHashtag(PENSADORES[i].autor)}`);
    assert.ok(c.legenda.hashtags.length >= 3 && c.legenda.hashtags.length <= 5);
    assert.ok(!c.legenda.hashtags.includes('#outra'));
    assert.ok(!montarLegenda(c.legenda).includes('#leidaatracao'));
  }
});

// ── Reels narrado com assunto próprio (nov/2026) ───────────────────────────
import { temaDoNarrado, indiceDoNarrado, SERIES as SERIES_NARRADO, temaDoDia as temaDoDiaNarrado, dadosDoDia as dadosDoDiaNarrado } from '../lib/social.js';

test('narrado: o tema nunca é o do carrossel do dia, e sempre tem série', () => {
  for (let k = 0; k < 7; k++) {
    const data = `2026-11-${String(23 + k).padStart(2, '0')}`; // seg 23 … dom 29
    assert.notEqual(temaDoNarrado(data), temaDoDiaNarrado(data), data);
    assert.ok(SERIES_NARRADO[temaDoNarrado(data)], `${data}: tema do narrado sem série`);
  }
  assert.equal(temaDoNarrado('2026-11-26'), 'numero', 'quinta (relações) → número');
  // mente saiu do narrado (dez/2026): só número e sombra, com o número/glifo na tela
  for (let k = 0; k < 14; k++) assert.ok(['numero', 'ponto_cego'].includes(temaDoNarrado(`2026-12-${String(1 + k).padStart(2, '0')}`)));
});

test('narrado: o item fica longe do carrossel e muda entre dias de mesmo tema', () => {
  // ponto_cego tem 12 signos: com o carrossel no 3, o narrado de quinta vai pra 3 + 6 + 4
  assert.equal(indiceDoNarrado('2026-11-26', 'ponto_cego', 3), 13);
  const seg = dadosDoDiaNarrado('2026-11-23', indiceDoNarrado('2026-11-23', 'mente', 0), 'mente');
  const ter = dadosDoDiaNarrado('2026-11-24', indiceDoNarrado('2026-11-24', 'mente', 0), 'mente');
  assert.equal(seg.tema, 'mente');
  assert.notEqual(seg.item, ter.item);
});

test('detector do post (dez/2026): pega as frases que saíram no Réveillon e previsão no gancho', () => {
  assert.ok(problemasDoPostSocial('A cor não é sorte, é intenção.').some((p) => p.startsWith('contraste')));
  assert.ok(problemasDoPostSocial('Ano Pessoal 1 — o começo.').some((p) => p.startsWith('travessão')));
  assert.deepEqual(problemasDeDeterminismoSocial('O seu Ano Pessoal define o seu 2027.'), ['determinismo ("define")']);
  assert.deepEqual(problemasDeDeterminismoSocial('O número mostra um tema do ano.'), []);
  // o que já é dado do site não conta como invenção da IA
  assert.deepEqual(problemasDeDeterminismoSocial('o ciclo define o ritmo', 'o ciclo define o ritmo'), []);
});

test('validação: "Comenta MAPA"/"link na bio" só na última tela; travessão em qualquer tela reprova', () => {
  const dados = dadosDoDia(SEG, 6);
  const c = normalizarConteudo(rascunhoBom(7), dados);
  assert.ok(validarConteudo(c, dados).ok, validarConteudo(c, dados).problemas.join('; '));
  const meio = { ...c, telas: c.telas.map((t, k) => (k === 2 ? { ...t, texto: 'Comenta MAPA que a gente te manda o link.' } : t)) };
  assert.ok(validarConteudo(meio, dados).problemas.some((p) => /chamada no meio/.test(p)));
  const trav = { ...c, telas: c.telas.map((t, k) => (k === 1 ? { ...t, texto: 'A mesma decisão — a que te faz começar — te impede.' } : t)) };
  assert.ok(validarConteudo(trav, dados).problemas.some((p) => /travessão/.test(p)));
  // a normalização tira o travessão e a chamada que a IA escrevesse
  const ia = normalizarConteudo({ ...rascunhoBom(7), telas: [...rascunhoBom(7).telas.slice(0, 4), { titulo: 'Hoje', texto: 'Delegue — sem refazer.' }, { titulo: 'Faz o seu mapa grátis', texto: 'Link na bio.' }] }, dados);
  assert.equal(ia.telas.length, 6);
  assert.ok(ehTelaChamada(ia.telas[5]));
  assert.doesNotMatch(ia.telas[4].texto, /—/);
});

// ── TikTok sem bot (dez/2026) ─────────────────────────────────────────────
import { comVersaoTikTok, telasDoTikTok, versaoTikTok, TEMAS_COM_PEDIDO as TEMAS_PEDIDO_TT, fixosDoPost as fixosTT, reservaDoDia as reservaTT, dadosDoDia as dadosTT, validarConteudo as validarTT, TEMAS as TEMAS_TT } from '../lib/social.js';
import { legendaTikTokCarrossel, mencionaBot, problemasDaLegendaTikTok } from '../lib/tiktokLegendas.js';

test('TikTok: nenhuma tela nem legenda do carrossel fala do bot; termina em "link no perfil" (28 dias × todos os temas)', () => {
  const temas = Object.keys(TEMAS_TT);
  for (let d = 0; d < 28; d++) {
    const data = new Date(Date.UTC(2026, 11, 14 + d)).toISOString().slice(0, 10);
    for (const tema of temas) {
      const dados = dadosTT(data, d, tema);
      // no Instagram o bot está ligado: o post pode prometer resposta
      const c = comVersaoTikTok(reservaTT(dados, { respostas: true }), dados);
      const telas = telasDoTikTok(c);
      telas.forEach((t, k) => {
        const tela = k === telas.length - 1 && t.tiktok ? { ...t, ...t.tiktok } : t;
        const texto = [tela.titulo, tela.texto, tela.rodape, ...(tela.dias || []).map((x) => x.conselho)].join(' ');
        assert.ok(!mencionaBot(texto), `${data} ${tema} t${k + 1}: ${texto}`);
        assert.doesNotMatch(texto, /link na bio/i, `${data} ${tema} t${k + 1}`);
      });
      assert.match(telas.at(-1).tiktok.rodape, /^Link no perfil/);
      const leg = legendaTikTokCarrossel({ conteudo: c, tema });
      assert.ok(!mencionaBot(leg), `${data} ${tema}: ${leg}`);
      assert.match(leg, /Link no perfil\./);
      assert.deepEqual(problemasDaLegendaTikTok(leg), [], `${data} ${tema}`);
      if (TEMAS_PEDIDO_TT.includes(tema)) {
        assert.ok(c.tiktok, `${tema}: tem versão própria no TikTok`);
        assert.deepEqual(validarTT(reservaTT(dados, { respostas: false }), dados).problemas || [], [], `${data} ${tema}: a versão sem bot passa nas regras`);
      } else {
        assert.equal(versaoTikTok(dados), null, `${tema}: as telas são as do Instagram`);
      }
    }
  }
});

test('TikTok: o detector pega a promessa do bot, o direct e o Comenta MAPA, e deixa pedir comentário sem promessa', () => {
  for (const s of ['A gente te responde com o que ela pede hoje.', 'Comenta o seu número que a gente te responde.', 'O link vai no seu direct junto com a resposta.',
    'Comenta MAPA que a gente te manda o link.', 'Dia, mês e ano. A resposta vem aqui nos comentários.', 'Comenta sua data de nascimento que a gente te diz o seu Ano Pessoal de 2027.']) {
    assert.ok(mencionaBot(s), s);
  }
  for (const s of ['Comenta qual você escolheu.', 'Comenta o número da sua carta.', 'É de Leão? Marca quem é de Peixes.', 'Faz o seu mapa grátis. Link no perfil.']) {
    assert.ok(!mencionaBot(s), s);
  }
});

test('sem o bot, os posts que pedem a data saem na versão "faz a conta" (o texto da IA prometeria resposta)', () => {
  for (const [data, tema] of [['2026-12-19', 'comenta_ano'], ['2026-12-18', 'comenta_psico']]) {
    const dados = dadosTT(data, 0, tema);
    const daIA = reservaTT(dados, { respostas: true }); // com "a gente te diz…"
    assert.ok(mencionaBot(daIA.telas[0].titulo));
    const semBot = fixosTT(daIA, dados, { respostas: false });
    assert.ok(semBot.telas.every((t) => !mencionaBot(`${t.titulo} ${t.texto}`)), tema);
    assert.ok(!mencionaBot([semBot.legenda.gancho, ...semBot.legenda.texto].join(' ')), tema);
  }
});
