// Reels em Remotion (video/): tempo puro, normalização do áudio e a regra do gancho.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ehLigacao, linhasDoBloco, cenasComRitmo, maiorVao, duracaoDoVideo, blocosDaLegenda, legendaNoTempo, movimentoDoFundo, MAX_SEM_MUDAR } from '../video/src/tempo.js';
import { argumentosMedir, argumentosAplicar, lerMedida, ALVO } from '../video/scripts/loudnorm.mjs';
import { ganchoPorComportamento } from '../lib/reelsRoteiro.js';
import { problemasDoPostSocial } from '../lib/socialEditorial.js';

const palavras = (n, passo = 0.35) => Array.from({ length: n }, (_, i) => ({ texto: i % 6 === 5 ? 'fim.' : 'pal', ini: 0.1 + i * passo, fim: 0.1 + i * passo + passo * 0.9 }));

test('duração entre 12 e 20s, em quadros inteiros', () => {
  assert.equal(duracaoDoVideo(palavras(3)), 12);
  assert.equal(duracaoDoVideo(palavras(200)), 20);
  const d = duracaoDoVideo(palavras(45));
  assert.ok(Number.isInteger(Math.round(d * 30)) && d > 12 && d < 20);
});

test('nenhuma composição fica mais de 2s: cenas longas viram cortes de ~1,7s', () => {
  const cenas = [{ ini: 0, valor: 'visto' }, { ini: 1.6, valor: '7' }, { ini: 6.5, valor: '3×' }];
  const cortes = cenasComRitmo(cenas, 12);
  assert.ok(maiorVao(cortes.filter((c) => c.ini > 0).map((c) => ({ t: c.ini })), 12) <= MAX_SEM_MUDAR);
  const setes = cortes.filter((c) => c.valor === '7');
  assert.ok(setes.length >= 3);
  assert.equal(setes[0].sub, false);
  assert.ok(setes.slice(1).every((c) => c.sub && c.inicioDaCena === 1.6));
  assert.deepEqual(setes.map((c) => c.variante), setes.map((_, k) => k));
});

test('legenda: 1º bloco já no quadro 0; quebra em fim de frase', () => {
  const p = palavras(12);
  const blocos = blocosDaLegenda(p);
  assert.ok(blocos.every((b) => b.ate - b.de <= 4));
  assert.equal(legendaNoTempo(blocos, p, 0).bloco, 0);
});

test('legenda quebra por ideia, sem artigo/preposição/conjunção no fim do bloco', () => {
  const texto = 'Você lê a mensagem e só responde no dia seguinte? Isso tem cara de número de vida 7. Você pensa três vezes antes de falar. Some do grupo e volta com tudo resolvido. É a mente pedindo silêncio pra decidir. Manda pra quem é 7 e sempre some.';
  const p = texto.split(' ').map((texto, i) => ({ texto, ini: i * 0.3, fim: i * 0.3 + 0.28 }));
  const blocos = blocosDaLegenda(p);
  const linhas = blocos.map((b) => p.slice(b.de, b.ate).map((w) => w.texto).join(' '));
  for (const b of blocos) {
    assert.ok(b.ate - b.de <= 5, linhas.join(' | '));
    assert.ok(!ehLigacao(p[b.ate - 1].texto), `bloco termina em ligação: ${linhas.join(' | ')}`);
  }
  assert.ok(linhas.includes('no dia seguinte?'));
  assert.ok(linhas.includes('de número de vida 7.'));
});

test('legenda nunca deixa uma palavra sozinha na última linha', () => {
  const medir = (texto, t) => texto.length * t * 0.55; // ~0,55em por caractere
  const opcoes = { largura: 780, tamanho: 88, medir };
  const textos = ['de', 'número', 'de', 'vida', '7.'];
  const { linhas } = linhasDoBloco(textos, opcoes);
  assert.ok(linhas.length === 1 || linhas.every((l) => l.length >= 2), JSON.stringify(linhas));
  for (const frase of ['Você pensa três vezes', 'e volta com tudo resolvido.', 'É a mente pedindo silêncio', 'Manda pra quem é 7']) {
    const r = linhasDoBloco(frase.split(' '), opcoes);
    assert.ok(r.linhas.length === 1 || r.linhas.every((l) => l.length >= 2), `${frase}: ${JSON.stringify(r.linhas)}`);
  }
  assert.equal(linhasDoBloco(['curta'], opcoes).linhas.length, 1);
  // nem artigo/preposição no fim da 1ª linha: sem corte bom, a fonte diminui
  const apertado = { largura: 560, tamanho: 88, medir };
  for (const frase of ['Comenta o seu número.', 'Salva pra ver de novo em janeiro.', 'Manda pra quem é de Gêmeos.']) {
    const r = linhasDoBloco(frase.split(' '), apertado);
    const fim = r.linhas.length > 1 ? frase.split(' ')[r.linhas[0].at(-1)] : null;
    assert.ok(!fim || !ehLigacao(fim), `${frase}: 1ª linha termina em "${fim}"`);
  }
});

test('fundo fecha o ciclo (loop)', () => {
  const a = movimentoDoFundo(0, 17);
  const b = movimentoDoFundo(17, 17);
  assert.ok(Math.abs(a.escala - b.escala) < 1e-9 && Math.abs(a.giro - b.giro) < 1e-9);
});

test('loudnorm em 2 passadas pra -14 LUFS / -1 dBTP, vídeo sem recodificar', () => {
  assert.deepEqual(ALVO, { I: -14, TP: -1, LRA: 11 });
  assert.ok(argumentosMedir('a.mp4').join(' ').includes('loudnorm=I=-14:TP=-1'));
  const m = lerMedida('lixo\n{\n "input_i" : "-21.4",\n "input_tp" : "-3.1",\n "input_lra" : "5.0",\n "input_thresh" : "-31.9",\n "target_offset" : "0.2"\n}\n');
  const args = argumentosAplicar('a.mp4', 'b.mp4', m).join(' ');
  assert.ok(args.includes('measured_I=-21.4') && args.includes('linear=true') && args.includes('-c:v copy'));
});

test('gancho do vídeo novo: comportamento primeiro, assunto na 2ª frase', () => {
  const ok = 'Você lê a mensagem e só responde no dia seguinte? Isso tem cara de número de vida 7. Some do grupo.';
  assert.deepEqual(ganchoPorComportamento(ok, ['7', 'sete']), []);
  assert.ok(ganchoPorComportamento('Número de vida 7? Você vai se reconhecer.', ['7', 'sete']).length > 0);
  assert.ok(ganchoPorComportamento('Você lê e responde amanhã? Isso é comum.', ['7', 'sete']).some((p) => p.includes('2ª frase')));
});

test('roteiro de exemplo do vídeo passa nas regras do post social', () => {
  const texto = 'Você lê a mensagem e só responde no dia seguinte? Isso tem cara de número de vida 7. Você pensa três vezes antes de falar. Some do grupo e volta com tudo resolvido. É a mente pedindo silêncio pra decidir. Manda pra quem é 7 e sempre some. Você também lê e só responde no dia seguinte?';
  assert.deepEqual(problemasDoPostSocial(texto), []);
});
