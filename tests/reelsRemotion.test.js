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

test('narração fora de 35–50 palavras é reprovada', () => {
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
  assert.ok(validar(faltando).problemas.some((p) => p.includes('1 cena por frase')));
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
  tem('adjetivo com gênero (sozinho, cansada…): use "por conta própria", "no limite", um verbo na narração');
  tem('adjetivo com gênero (sozinho, cansada…): use "por conta própria", "no limite", um verbo na legenda do Instagram');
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
