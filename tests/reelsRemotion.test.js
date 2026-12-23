// Fase 2 do Reels em Remotion: regras do roteiro, legendas por rede, props do
// vídeo e a geração com IA (API falsa).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  normalizarRoteiroRemotion, validarRoteiroRemotion, legendasDoRoteiro, propsDoVideo, ctaDoDia, linkNaBioHoje,
  frasesDe, contarPalavras, VISUAIS, LINK_NA_BIO, problemasRemotion,
} from '../lib/reelsRemotion.js';
import { gerarRoteiroRemotion } from '../lib/socialIA.js';
import { problemasDoPostSocial } from '../lib/socialEditorial.js';
import { dadosDoDia } from '../lib/social.js';

const ASSUNTO = { tipo: 'numero', valor: '7', jeitos: ['7', 'sete'] };
const DATA = '2026-12-21'; // dia de "comenta" e de link na bio
const CTA = ctaDoDia(DATA, ASSUNTO);

const BOM = {
  formato: 'identificacao',
  gancho: 'Você visualiza e responde só amanhã?',
  narracao: 'Você visualiza e responde só amanhã? Isso tem cara de número de vida 7. O 7 pensa três vezes antes de falar. Some do grupo e volta com tudo resolvido. Quem cobra resposta na hora perde a melhor versão dessa pessoa. Comenta o seu número.',
  cenas: [
    { texto_tela: 'visto', visual: 'mensagem' },
    { texto_tela: '7', visual: 'estrela' },
    { texto_tela: '', visual: 'pensamento' },
    { texto_tela: '', visual: 'grupo' },
    { texto_tela: 'sem pressa', visual: 'silencio' },
    { texto_tela: '', visual: 'aviao' },
  ],
  legenda_instagram: ['O 7 processa tudo por dentro antes de responder.', 'A demora é o tempo de decidir com calma.', 'Manda pra alguém que responde só no dia seguinte.'],
  legenda_tiktok: 'Você também responde só no dia seguinte?',
  hashtags: ['#numerologia', '#numero7', '#autoconhecimento', 'numerodevida'],
};
const ctx = { assunto: ASSUNTO, cta: CTA, problemasDoTexto: problemasDoPostSocial };
const validar = (bruto) => validarRoteiroRemotion(normalizarRoteiroRemotion(bruto), ctx);

test('o roteiro de exemplo passa em todas as regras (Fase 2 + marca)', () => {
  const v = validar(BOM);
  assert.deepEqual(v.problemas, []);
  assert.ok(v.palavras >= 35 && v.palavras <= 50);
});

test('gancho: até 7 palavras, sem o número; o número vem na 2ª frase', () => {
  const longo = { ...BOM, gancho: 'Você lê a mensagem e só responde no dia seguinte?', narracao: BOM.narracao.replace('Você visualiza e responde só amanhã?', 'Você lê a mensagem e só responde no dia seguinte?') };
  assert.ok(validar(longo).problemas.some((p) => p.includes('gancho com')));
  const comNumero = { ...BOM, gancho: 'Número 7 responde só amanhã?', narracao: BOM.narracao.replace('Você visualiza e responde só amanhã?', 'Número 7 responde só amanhã?') };
  assert.ok(validar(comNumero).problemas.some((p) => p.includes('já diz o assunto')));
  const semRevelar = { ...BOM, narracao: BOM.narracao.replace('Isso tem cara de número de vida 7.', 'Isso tem cara de quem pensa muito.') };
  assert.ok(validar(semRevelar).problemas.some((p) => p.includes('2ª frase')));
});

test('genérico, hedge, nota sem explicação e link na bio são reprovados', () => {
  for (const ruim of ['energia do dia', 'momento de reflexão', 'tende a', 'pode', 'potencial', 'nota 81 de 94', 'link na bio']) {
    assert.ok(problemasRemotion(`O 7 ${ruim} sempre.`).length > 0, ruim);
  }
  const hedge = { ...BOM, narracao: BOM.narracao.replace('O 7 pensa', 'O 7 pode pensar') };
  assert.ok(validar(hedge).problemas.some((p) => p.includes('hedge')));
  // gênero neutro: nada de dele/dela pro número ou pra pessoa (narração e legendas)
  const dele = { ...BOM, narracao: BOM.narracao.replace('versão dessa pessoa', 'versão dele') };
  assert.ok(validar(dele).problemas.some((p) => p.includes('dele/dela')));
  const dela = { ...BOM, legenda_instagram: ['A demora dela é decidir com calma.', ...BOM.legenda_instagram.slice(1)] };
  assert.ok(validar(dela).problemas.some((p) => p.includes('dele/dela')));
  assert.equal(problemasRemotion('Some do grupo e volta com tudo resolvido.').length, 0, '"delas" só como palavra inteira');
  assert.equal(problemasRemotion('O modelo é delicado.').length, 0);
});

test('narração fora de 35–55 palavras é reprovada', () => {
  const curta = { ...BOM, narracao: 'Você visualiza e responde só amanhã? Isso tem cara de número de vida 7. Comenta o seu número.', cenas: BOM.cenas.slice(0, 3) };
  assert.ok(validar(curta).problemas.some((p) => p.includes('palavras')));
});

test('última frase = pedido do dia, que varia entre comentar, mandar e salvar', () => {
  const tipos = new Set(['2026-12-21', '2026-12-22', '2026-12-23'].map((d) => ctaDoDia(d, ASSUNTO).tipo));
  assert.deepEqual([...tipos].sort(), ['comenta', 'manda', 'salva']);
  assert.match(ctaDoDia('2026-12-23', ASSUNTO).exemplo, /janeiro/);
  assert.equal(ctaDoDia('2026-12-22', { tipo: 'signo', valor: 'Gêmeos', jeitos: ['Gêmeos'] }).exemplo, 'Manda pra quem é de Gêmeos.');
  const outro = { ...BOM, narracao: BOM.narracao.replace('Comenta o seu número.', 'Salva pra ver de novo.') };
  assert.ok(validar(outro).problemas.some((p) => p.includes('pedido do dia')));
});

test('cenas: 1 por frase, visual conhecido, palavra gigante em no máximo 3', () => {
  const demais = { ...BOM, cenas: BOM.cenas.map((c, k) => ({ ...c, texto_tela: c.texto_tela || `p${k}` })) };
  assert.ok(validar(demais).problemas.some((p) => p.includes('texto_tela em')));
  const visual = { ...BOM, cenas: [{ ...BOM.cenas[0], visual: 'foguete' }, ...BOM.cenas.slice(1)] };
  assert.ok(validar(visual).problemas.some((p) => p.includes('não existe')));
  const faltando = { ...BOM, cenas: BOM.cenas.slice(0, 4) };
  assert.ok(validarRoteiroRemotion(faltando, ctx).problemas.some((p) => p.includes('1 cena por frase')));
  // a normalização alinha: falta 1, repete a ilustração da última sem palavra gigante; sobra, corta
  const alinhado = RR.normalizarRoteiroRemotion({ ...BOM, cenas: BOM.cenas.slice(0, BOM.cenas.length - 1) });
  assert.equal(alinhado.cenas.length, BOM.cenas.length);
  assert.equal(alinhado.cenas.at(-1).texto_tela, '');
  assert.equal(alinhado.cenas.at(-1).visual, BOM.cenas.at(-2).visual);
  assert.equal(RR.normalizarRoteiroRemotion({ ...BOM, cenas: [...BOM.cenas, { texto_tela: '', visual: 'estrela' }] }).cenas.length, BOM.cenas.length);
});

test('a lista de visuais é a mesma das ilustrações do vídeo', () => {
  const fonte = readFileSync(new URL('../video/src/Icones.jsx', import.meta.url), 'utf8');
  const chaves = fonte.match(/export const ICONES = \{([^}]+)\}/)[1].split(',').map((x) => x.split(':')[0].trim()).filter(Boolean);
  assert.deepEqual([...chaves].sort(), [...VISUAIS].sort());
});

test('legendas: Instagram com link na bio só 1 a cada 3 dias; TikTok curto com pergunta', () => {
  const dias = Array.from({ length: 30 }, (_, k) => new Date(Date.UTC(2026, 11, 1 + k)).toISOString().slice(0, 10));
  assert.equal(dias.filter(linkNaBioHoje).length, 10);
  const r = normalizarRoteiroRemotion(BOM);
  const com = legendasDoRoteiro(r, { linkNaBio: true });
  assert.ok(com.instagram.includes(LINK_NA_BIO) && com.instagram.includes('#numero7'));
  assert.ok(!legendasDoRoteiro(r, { linkNaBio: false }).instagram.includes('link na bio'));
  assert.ok(com.tiktok.startsWith('Você também responde só no dia seguinte?'));
  assert.ok(!/link na bio/.test(com.tiktok));
});

test('props do vídeo: cena no tempo da 1ª palavra da frase, loop na última, palavras-chave', () => {
  const r = normalizarRoteiroRemotion(BOM);
  const palavras = r.narracao.split(' ').map((texto, i) => ({ texto, ini: 0.1 + i * 0.35, fim: 0.1 + i * 0.35 + 0.3 }));
  const p = propsDoVideo(r, palavras, { assunto: ASSUNTO });
  assert.equal(p.cenas.length, frasesDe(r.narracao).length);
  assert.equal(p.cenas[0].ini, 0);
  assert.equal(p.cenas[1].ini, palavras[contarPalavras(frasesDe(r.narracao)[0])].ini);
  assert.equal(p.cenas[1].valor, '7');
  assert.ok(p.cenas[1].forte && !p.cenas[2].forte);
  const ult = p.cenas[p.cenas.length - 1];
  assert.deepEqual([ult.valor, ult.icone, ult.forte], [p.cenas[0].valor, p.cenas[0].icone, true]);
  assert.ok(p.destaques.some((k) => palavras[k].texto === '7.'));
});

test('IA: aprovado na revisão sai como "ia"; reprovado sem conserto devolve null', async () => {
  const dados = dadosDoDia(DATA, 6, 'numero');
  let n = 0;
  const chamar = async () => (n++ === 0 ? BOM : { aprovado: true, problemas: [], conteudo: BOM });
  const ok = await gerarRoteiroRemotion(dados, { assunto: ASSUNTO, cta: CTA, chamar });
  assert.equal(ok.roteiro?.fonte, 'ia');
  const ruim = { ...BOM, narracao: 'Isso tem energia do dia.' };
  let m = 0;
  const falha = await gerarRoteiroRemotion(dados, { assunto: ASSUNTO, cta: CTA, chamar: async () => (m++ === 0 ? ruim : { aprovado: false, problemas: ['ruim'], conteudo: ruim }) });
  assert.equal(falha.roteiro, null);
  assert.ok(falha.revisao.checagem?.length);
  const quebrada = await gerarRoteiroRemotion(dados, { assunto: ASSUNTO, cta: CTA, chamar: async () => { throw new Error('fora do ar'); } });
  assert.equal(quebrada.roteiro, null);
});

test('IA: revisão reprovou → a roteirista reescreve com o motivo (até 2x) antes de desistir', async () => {
  const dados = dadosDoDia(DATA, 6, 'numero');
  const ruim = { ...BOM, narracao: BOM.narracao.replace('Comenta o seu número.', 'Isso tem energia do dia. Comenta o seu número.') };
  const pedidos = [];
  let n = 0;
  const chamar = async (sis, ped) => {
    pedidos.push(ped);
    n++;
    if (n === 1) return ruim; // geração
    if (n <= 3) return { aprovado: false, problemas: ['energia do dia'], conteudo: ruim }; // 2 revisões
    if (n === 4) return ruim; // 1ª reescrita ainda ruim
    return BOM; // 2ª reescrita
  };
  const r = await gerarRoteiroRemotion(dados, { assunto: ASSUNTO, cta: CTA, chamar });
  assert.equal(r.roteiro?.fonte, 'ia-reescrita');
  assert.equal(r.revisao.reescritas.length, 2);
  assert.match(pedidos[3], /MOTIVOS DA REPROVAÇÃO/);
  assert.match(pedidos[3], /energia do dia/);
  // 3ª reescrita não existe: duas ruins seguidas = desiste
  let m = 0;
  const desiste = await gerarRoteiroRemotion(dados, { assunto: ASSUNTO, cta: CTA, chamar: async () => (++m === 2 || m === 3 ? { aprovado: false, problemas: ['x'], conteudo: ruim } : ruim) });
  assert.equal(desiste.roteiro, null);
  assert.equal(m, 5);
});

test('reescrita de roteiro longo pede o corte exato (alvo no meio da faixa)', async () => {
  const dados = dadosDoDia(DATA, 6, 'numero');
  const longo = { ...BOM, narracao: BOM.narracao.replace('Comenta o seu número.', `${'Mais uma frase que sobra aqui. '.repeat(8)}Comenta o seu número.`) };
  const pedidos = [];
  let n = 0;
  await gerarRoteiroRemotion(dados, { assunto: ASSUNTO, cta: CTA, chamar: async (sis, ped) => { pedidos.push(ped); n++; if (n === 1) return longo; if (n <= 3) return { aprovado: false, problemas: ['longo'], conteudo: longo }; return BOM; } });
  assert.match(pedidos[3], /CORTE PELO MENOS \d+ PALAVRAS: mire em 45/);
});

test('55 palavras passam, 56 não', () => {
  const base = BOM.narracao.split(/\s+/);
  const encher = (n) => { const fim = base.slice(-3); const meio = base.slice(0, -3); while (RR.contarPalavras([...meio, ...fim].join(' ')) < n) meio.splice(meio.length - 1, 0, 'mesmo'); return [...meio, ...fim].join(' '); };
  const p = (n) => validar({ ...BOM, narracao: encher(n) }).problemas.filter((x) => x.includes('palavras (quero'));
  assert.equal(p(55).length, 0);
  assert.equal(p(56).length, 1);
});

// 1ª prévia real (22/12): "Aí vai sozinho", SOZINHO na tela, "a dureza com si
// mesmo", "pede ajuda nunca?", TikTok "…, ou só eu?" e #numero1vida passaram.
const PREVIA_1 = {
  formato: 'identificacao',
  gancho: 'Você começa tudo, mas pede ajuda nunca?',
  narracao: 'Você começa tudo, mas pede ajuda nunca? Isso tem cara de número de vida 1. Quem carrega esse número sente que depender de alguém é fraqueza. Aí vai sozinho, sobrecarrega e some. A dureza com si mesmo é a sombra do 1. Manda pra quem é 1.',
  cenas: [
    { texto_tela: 'SOZINHO', visual: 'pensamento' }, { texto_tela: '1', visual: 'estrela' }, { texto_tela: '', visual: 'silencio' },
    { texto_tela: '', visual: 'grupo' }, { texto_tela: 'DUREZA', visual: 'pensamento' }, { texto_tela: '', visual: 'aviao' },
  ],
  legenda_instagram: ['Número de vida 1 não tem problema em iniciar. O problema é parar pra pedir ajuda.', 'Manda pra alguém que faz tudo sozinho e acha que isso é força.'],
  legenda_tiktok: 'Você é número 1 e some quando trava, ou só eu?',
  hashtags: ['#numerologia', '#numero1vida', '#autoconhecimento', '#numero1'],
};

test('a 1ª prévia real é reprovada em cada um dos problemas achados', () => {
  const um = { tipo: 'numero', valor: '1', jeitos: ['1', 'um'] };
  const v = validarRoteiroRemotion(normalizarRoteiroRemotion(PREVIA_1), { assunto: um, cta: ctaDoDia('2026-12-22', um), problemasDoTexto: problemasDoPostSocial });
  const tem = (s) => assert.ok(v.problemas.some((p) => p.includes(s)), `esperava "${s}" em ${JSON.stringify(v.problemas)}`);
  tem('adjetivo com gênero (sozinho, cansada…): use "por conta própria", "no limite", um verbo (achei "sozinho"');
  tem('troque a palavra) na legenda do Instagram');
  tem('cena 1: adjetivo com gênero');
  tem('"si mesmo"');
  tem('"nunca" no fim da frase');
  tem('ou só eu?');
});

test('gênero e ordem: o que é neutro e natural passa', () => {
  for (const t of ['Você não desiste nunca.', 'Vai por conta própria e some.', 'Cobra tudo de si.', 'Você presta atenção em tudo.', 'A pressão aparece no limite.', 'Manda pra alguém que faz tudo por conta própria.']) {
    assert.deepEqual(problemasRemotion(t), [], t);
  }
  for (const t of ['Você fica cansada.', 'Fica preso no plano.', 'Duro consigo mesmo.', 'Você mesma decide.', 'Responde nunca.']) {
    assert.ok(problemasRemotion(t).length, t);
  }
});

test('IA: as hashtags são as do tema (a IA não escolhe)', async () => {
  const dados = dadosDoDia(DATA, 6, 'numero');
  const comInventadas = { ...BOM, hashtags: ['#numero7vida', '#qualquer'] };
  let n = 0;
  const r = await gerarRoteiroRemotion(dados, { assunto: ASSUNTO, cta: CTA, chamar: async () => (n++ === 0 ? comInventadas : { aprovado: true, problemas: [], conteudo: comInventadas }) });
  assert.ok(r.roteiro);
  assert.equal(r.roteiro.hashtags[0], '#numero7');
  assert.ok(!r.roteiro.hashtags.includes('#numero7vida'));
  assert.ok(r.roteiro.hashtags.length >= 3 && r.roteiro.hashtags.length <= 5);
});

// ── Série Ano Pessoal 2027 (dez/2026) ─────────────────────────────────────
import { temaDoRemotion, INICIO_SERIE_ANO_PESSOAL, FIM_SERIE_ANO_PESSOAL } from '../lib/reelsRemotion.js';
import { DIAS_REMOTION } from '../lib/reelsInterativo.js';
import { dadosDoAnoPessoal } from '../lib/socialServidor.js';
import { hashtagsDoRemotion } from '../lib/socialIA.js';
import { calcularAnoPessoal } from '../lib/calculos.js';
import * as RR from '../lib/reelsRemotion.js';
import { TENSOES as TENSOES_MAPA } from '../lib/mapaSintese.js';

test('temaDoRemotion: Ano 1, 2, 3… nos dias de Remotion até 20/01 (Ano 1 a 9); depois número e signo alternando; antes, o do narrado', () => {
  const dias = [];
  for (let d = INICIO_SERIE_ANO_PESSOAL; d <= FIM_SERIE_ANO_PESSOAL; d = new Date(Date.parse(`${d}T12:00:00Z`) + 86400000).toISOString().slice(0, 10)) {
    if (DIAS_REMOTION.includes(new Date(`${d}T12:00:00Z`).getUTCDay())) dias.push(d);
  }
  assert.deepEqual(dias.map((d) => temaDoRemotion(d, DIAS_REMOTION).ano), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.equal(temaDoRemotion('2026-12-22').tipo, 'narrado');
  assert.deepEqual(['2027-01-22', '2027-01-27', '2027-01-29', '2027-02-03'].map((d) => temaDoRemotion(d, DIAS_REMOTION).tipo), ['animal_chines', 'animal_chines', 'animal_chines', 'animal_chines']);
});

test('temaDoRemotion: depois de 20/01, animal chinês sozinho (sem dividir com os outros) até 15/02/2027 (dentro, 12/02; fora, 17/02); depois, anjo/compatibilidade/signo×número em rodízio, sem o animal chinês nunca mais', () => {
  // janela exclusiva do animal chinês: todo dia de Remotion entre a série e 15/02
  for (const d of ['2027-01-22', '2027-01-27', '2027-01-29', '2027-02-03', '2027-02-05', '2027-02-10', '2027-02-12']) {
    assert.equal(temaDoRemotion(d, DIAS_REMOTION).tipo, 'animal_chines', d);
  }
  // a partir de FIM_ANIMAL_CHINES, rodízio limpo dos 3 sem prazo, nunca o animal chinês de novo
  assert.deepEqual(
    ['2027-02-17', '2027-02-19', '2027-02-24', '2027-02-26', '2027-03-03'].map((d) => temaDoRemotion(d, DIAS_REMOTION).tipo),
    ['anjo', 'compatibilidade', 'signo_numero', 'anjo', 'compatibilidade'],
  );
  for (let d = RR.FIM_ANIMAL_CHINES, i = 0; i < 40; d = new Date(Date.parse(`${d}T12:00:00Z`) + 86400000).toISOString().slice(0, 10), i++) {
    if (DIAS_REMOTION.includes(new Date(`${d}T12:00:00Z`).getUTCDay())) {
      assert.notEqual(temaDoRemotion(d, DIAS_REMOTION).tipo, 'animal_chines', d);
      assert.ok(!['numero', 'signo'].includes(temaDoRemotion(d, DIAS_REMOTION).tipo), d);
    }
  }
});

test('roteiroFixoDoTema: anjo, compatibilidade e animal_chines passam em validarRoteiroRemotion (regras da marca inclusas)', () => {
  for (const tipo of ['anjo', 'compatibilidade', 'animal_chines']) {
    const { roteiro, assunto, cta } = RR.roteiroFixoDoTema(tipo);
    assert.equal(roteiro.formato, 'identificacao');
    const res = validarRoteiroRemotion(roteiro, { assunto, cta, problemasDoTexto: problemasDoPostSocial });
    assert.deepEqual(res.problemas, [], tipo);
    assert.ok(res.ok, tipo);
  }
  assert.equal(RR.roteiroFixoDoTema('numero'), null);
  // Signo × Número não é "fixo" (muda por dia, ver roteiroSignoNumeroDoDia)
  assert.equal(RR.roteiroFixoDoTema('signo_numero'), null);
});

// ── Signo × Número (dez/2026) ──────────────────────────────────────────────
test('roteiroSignoNumeroDoDia: os 108 pares (12 signos × 9 números) passam em validarRoteiroRemotion, cobrindo os 3 ramos (convergência, tensão, genérico)', () => {
  const contagem = { convergencia: 0, tensao: 0, generico: 0 };
  RR.PARES_SIGNO_NUMERO.forEach(({ signo, numero }, vez) => {
    const cta = RR.ctaSignoNumero(vez, signo, numero);
    const { branch, frases, cenas } = RR.conteudoSignoNumero(signo, numero, cta);
    contagem[branch] += 1;
    const assunto = { tipo: 'signo_numero', valor: `${signo} e número ${numero}`, jeitos: [signo, `número ${numero}`], signo, numero };
    const roteiro = normalizarRoteiroRemotion({
      formato: 'identificacao', gancho: frases[0], narracao: frases.join(' '), cenas,
      legenda_instagram: ['Salva pra ver se bate com o seu.', 'Mais uma linha pra fechar a legenda.'],
      legenda_tiktok: 'Bate com o seu?', hashtags: ['#numerologia', '#astrologia', '#signos', '#autoconhecimento'],
    });
    const res = validarRoteiroRemotion(roteiro, { assunto, cta, problemasDoTexto: problemasDoPostSocial });
    assert.deepEqual(res.problemas, [], `${signo}+${numero}`);
  });
  assert.equal(contagem.convergencia + contagem.tensao + contagem.generico, 108);
  assert.ok(contagem.convergencia > 0 && contagem.tensao > 0 && contagem.generico > 0, JSON.stringify(contagem));
});

test('roteiroSignoNumeroDoDia: percorre os 108 pares inteiros antes de repetir, nunca trava no mesmo pedido de ação (comenta/manda/salva) e passa em validarRoteiroRemotion com a legenda real', () => {
  const vistos = [];
  const ctaTipos = new Set();
  let d = RR.FIM_ANIMAL_CHINES;
  for (let i = 0; i < 1300 && vistos.length < 130; i++) {
    const dow = new Date(`${d}T12:00:00Z`).getUTCDay();
    if (DIAS_REMOTION.includes(dow) && temaDoRemotion(d, DIAS_REMOTION).tipo === 'signo_numero') {
      const { roteiro, assunto, cta } = RR.roteiroSignoNumeroDoDia(d, DIAS_REMOTION);
      ctaTipos.add(cta.tipo);
      const res = validarRoteiroRemotion(roteiro, { assunto, cta, problemasDoTexto: problemasDoPostSocial });
      assert.deepEqual(res.problemas, [], `${d} ${assunto.signo}+${assunto.numero}`);
      vistos.push(`${assunto.signo}+${assunto.numero}`);
    }
    d = new Date(Date.parse(`${d}T12:00:00Z`) + 86400000).toISOString().slice(0, 10);
  }
  assert.equal(new Set(vistos.slice(0, 108)).size, 108, 'os 108 primeiros são todos diferentes');
  assert.equal(vistos[108], vistos[0], 'o 109º repete o 1º (deu a volta completa)');
  assert.deepEqual([...ctaTipos].sort(), ['comenta', 'manda', 'salva']);
});

test('os 108 pares do Signo × Número nunca têm travessão nem "não uma prisão" (a correção da Bianca está na fonte, lib/mapaSintese.js)', () => {
  const semPrisao = RR.PARES_SIGNO_NUMERO.find(({ signo, numero }) => {
    const cta = RR.ctaSignoNumero(0, signo, numero);
    return RR.conteudoSignoNumero(signo, numero, cta).frases.some((f) => f.includes('equilíbrio está em construir'));
  });
  assert.ok(semPrisao, 'algum par devia cair na tensão liberdade×construir');
  // nenhuma das frases geradas pelos 108 pares tem "não uma prisão" nem travessão
  for (const { signo, numero } of RR.PARES_SIGNO_NUMERO) {
    const cta = RR.ctaSignoNumero(0, signo, numero);
    const frases = RR.conteudoSignoNumero(signo, numero, cta).frases;
    for (const f of frases) {
      assert.doesNotMatch(f, /não uma prisão/, `${signo}+${numero}`);
      assert.doesNotMatch(f, /[—–]/, `${signo}+${numero}: "${f}"`);
    }
  }
  // a tabela compartilhada (lib/mapaSintese.js) foi corrigida na fonte: /resultado e o Manual usam o texto certo também
  const par = TENSOES_MAPA.find((t) => (t.a === 'liberdade' && t.b === 'construir') || (t.a === 'construir' && t.b === 'liberdade'));
  assert.doesNotMatch(par.conselho, /não uma prisão/, 'a tabela de /resultado e do Manual foi corrigida na fonte');
  assert.doesNotMatch(par.conselho, /[—–]/);
});

test('roteiro do anjo pede "o dia e o mês" (não "a sua data completa"): o bot responde sem o ano, animal chinês continua pedindo a data completa', () => {
  const anjo = RR.roteiroFixoDoTema('anjo').roteiro;
  assert.match(anjo.narracao, /o dia e o mês em que você nasceu/);
  assert.doesNotMatch(anjo.narracao, /data completa/);
  assert.doesNotMatch(anjo.legenda_instagram.join(' '), /data completa/);
  const animal = RR.roteiroFixoDoTema('animal_chines').roteiro;
  assert.match(animal.narracao, /data completa/);
});

test('dadosDoAnoPessoal: o exemplo da conta dá mesmo aquele Ano Pessoal (calcularAnoPessoal) e o assunto/hashtags saem do ano', () => {
  for (let ano = 1; ano <= 9; ano++) {
    const d = dadosDoAnoPessoal(ano);
    const [dia, mes] = d.fatos.exemplo_de_conta.slice(0, 5).split('/');
    assert.equal(calcularAnoPessoal(`2000-${mes}-${dia}`, 2027), ano, d.fatos.exemplo_de_conta);
    assert.ok(d.fatos.exemplo_de_conta.endsWith(`${ano}`));
    const a = RR.assuntoDosDados(d);
    assert.deepEqual([a.tipo, a.valor], ['ano_pessoal', String(ano)]);
    assert.ok(a.jeitos.includes(`Ano Pessoal ${ano}`));
    const tags = hashtagsDoRemotion(d, a);
    assert.ok(tags.length >= 3 && tags.length <= 5 && tags.includes('#anopessoal2027'));
    const cta = RR.ctaDoDia('2026-12-23', a);
    if (ano === 9) { assert.equal(cta.exemplo, 'Salva e manda pra quem é 9.'); assert.ok(cta.confere(cta.exemplo)); }
    else { assert.equal(cta.exemplo, `Não deu ${ano}? Segue a página: o seu ano sai nos próximos dias.`); assert.ok(cta.penultima(`Não deu ${ano}?`)); assert.ok(cta.confere('Segue a página: o seu ano sai nos próximos dias.')); }
  }
});

const roteiroDaSerie = (n, fecho) => RR.normalizarRoteiroRemotion({
  gancho: 'Faz essa conta antes de 2027 começar.',
  narracao: `Faz essa conta antes de 2027 começar. Soma o dia e o mês do seu aniversário com 2027. Deu ${n}? Escolhe um projeto e marca o dia. Evita pedir opinião antes de começar. ${fecho}`,
  cenas: [{ texto_tela: '2027', visual: 'estrela' }, { texto_tela: '', visual: 'pensamento' }, { texto_tela: `Ano ${n}`, visual: 'estrela' }, { texto_tela: '', visual: 'aviao' }, { texto_tela: '', visual: 'silencio' }, ...fecho.split(/(?<=[?.])\s+/).map(() => ({ texto_tela: '', visual: 'volta' }))],
  legenda_instagram: [`O Ano Pessoal ${n} de 2027 pede começar.`, 'Faz a conta com a sua data.', 'Manda pra alguém que vai fazer a conta junto.'],
  legenda_tiktok: 'Qual número deu pra você?',
  hashtags: ['#anopessoal2027', `#anopessoal${n}`, '#numerologia'],
});

test('validação da série: gancho pra todos, a conta, "Deu N?", fazer + evitar concretos e o fechamento fixo', () => {
  const assunto = RR.assuntoDosDados(dadosDoAnoPessoal(1));
  const cta = RR.ctaDoDia('2026-12-23', assunto);
  const bom = roteiroDaSerie(1, cta.exemplo);
  const v = RR.validarRoteiroRemotion(bom, { assunto, cta });
  assert.ok(v.ok, v.problemas.join(' | '));
  const prob = (r) => RR.validarRoteiroRemotion(r, { assunto, cta }).problemas;
  const troca = (de, para) => ({ ...bom, narracao: bom.narracao.replace(de, para), gancho: de === bom.gancho ? para : bom.gancho });
  assert.ok(prob(troca('Soma o dia e o mês do seu aniversário com 2027.', 'Esse ano pede coragem pra começar.')).some((p) => /diz a conta/.test(p)));
  assert.ok(prob(troca('com 2027.', 'com 2, 0, 2, 7.')).some((p) => /soletra/.test(p)));
  assert.ok(prob(troca('Deu 1? ', '')).some((p) => /Deu 1\?/.test(p)));
  assert.ok(prob(troca('Evita pedir opinião antes de começar.', 'Parado, ele incomoda.')).some((p) => /evitar|abstrato/.test(p)));
  assert.ok(prob(troca('Faz essa conta antes de 2027 começar.', 'Você sente que precisa recomeçar?')).some((p) => /convida todo mundo/.test(p)));
  assert.ok(prob(troca('Segue a página: o seu ano sai nos próximos dias.', 'Comenta o seu Ano Pessoal.')).some((p) => /fechamento da série/.test(p)));
  const semAno = { ...bom, cenas: bom.cenas.map((c, k) => (k === 2 ? { ...c, texto_tela: 'Ano' } : c)) };
  assert.ok(prob({ ...bom, narracao: bom.narracao.replace('marca o dia.', 'marca o dia no calendário que fica na porta da geladeira da cozinha de casa.') }).some((p) => /de 35 a 48/.test(p)));
  assert.ok(prob(semAno).some((p) => /Deu 1\?" mostra o Ano Pessoal/.test(p)));
  // último episódio (Ano 9): salva e manda
  const a9 = RR.assuntoDosDados(dadosDoAnoPessoal(9));
  const c9 = RR.ctaDoDia('2027-01-20', a9);
  const v9 = RR.validarRoteiroRemotion(roteiroDaSerie(9, c9.exemplo), { assunto: a9, cta: c9 });
  assert.ok(v9.ok, v9.problemas.join(' | '));
});

test('contagem: algarismo solto e sinal não contam; 2027 e 10 contam', () => {
  assert.equal(RR.contarPalavras('Soma o dia com 2, 0, 2, 7 + = 10 em 2027.'), 7);
});

test('conta do Ano Pessoal na tela: data de exemplo que dá cada Ano (1 a 9), igual ao calcularAnoPessoal', async () => {
  const { calcularAnoPessoal } = await import('../lib/calculos.js');
  for (let ano = 1; ano <= 9; ano++) {
    const c = RR.contaDoAnoPessoal(ano);
    assert.ok(c, `Ano ${ano} sem exemplo`);
    assert.equal(calcularAnoPessoal(`2000-${c.mes.padStart(2, '0')}-${c.dia.padStart(2, '0')}`, 2027), ano);
    assert.deepEqual(c.termos.slice(-4), ['2', '0', '2', '7']);
    assert.equal((c.passos.at(-1)?.soma ?? c.soma), ano);
    assert.match(RR.textoDaConta(c), new RegExp(`= ${ano}$`));
  }
});

test('propsDoVideo: no Ano Pessoal a frase da conta vira a cena com a conta animada', () => {
  const assunto = RR.assuntoDosDados(dadosDoAnoPessoal(5));
  const r = RR.normalizarRoteiroRemotion({
    narracao: 'Você quer mudar tudo? É o Ano Pessoal 5. Soma o dia e o mês do seu aniversário com 2027. Manda pra quem está no Ano Pessoal 5.',
    cenas: [{ texto_tela: 'mudar', visual: 'estrela' }, { texto_tela: 'Ano 5', visual: 'estrela' }, { texto_tela: '', visual: 'pensamento' }, { texto_tela: '', visual: 'aviao' }],
  });
  const palavras = r.narracao.split(' ').map((texto, i) => ({ texto, ini: i * 0.3, fim: i * 0.3 + 0.25 }));
  const p = RR.propsDoVideo(r, palavras, { assunto });
  assert.equal(p.cenas[2].conta?.ano, 5);
  assert.equal(p.cenas[2].forte, false);
  assert.ok(p.cenas.filter((c) => c.conta).length === 1);
  assert.equal(RR.fraseDaConta(r.narracao), 2);
});
