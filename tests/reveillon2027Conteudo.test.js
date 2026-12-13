// Testes de lib/reveillon2027Conteudo.js — npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DATA_REEL, DATA_CARROSSEL, DATA_STORY_LEMBRETE, TELAS_CARROSSEL, legendaCarrossel,
  ROTEIRO_REEL, CENAS_REEL, EXEMPLO_REEL, legendaReel, STORY_LEMBRETE, CORES_ANO_PESSOAL,
  textosDoReveillon, problemasDoReveillon,
} from '../lib/reveillon2027Conteudo.js';
import { problemasDoTexto, problemasDoPostSocial } from '../lib/socialEditorial.js';
import { contarPalavras } from '../lib/reelsRoteiro.js';
import { formatoDoDia } from '../lib/reelsInterativo.js';

test('datas: Reel e carrossel não caem em dia de formato interativo (carta/pausa/número)', () => {
  // A Story do dia 28/12 (lembrete) não compete com o Reel do dia, então não
  // precisa ser dia narrado — essa checagem é só pro Reel e pro carrossel.
  for (const data of [DATA_REEL, DATA_CARROSSEL]) {
    assert.equal(formatoDoDia(data), 'narrado', `${data}: ${formatoDoDia(data)}`);
  }
  assert.equal(new Date(`${DATA_STORY_LEMBRETE}T12:00:00Z`).getUTCDay(), 1, 'Story do dia 28/12: segunda-feira');
});

test('carrossel: 7 telas, capa e cta com titulo+texto, telas de cor cobrindo 1–9/11/22/33 sem repetir', () => {
  assert.equal(TELAS_CARROSSEL.length, 7);
  assert.ok(TELAS_CARROSSEL[0].titulo && TELAS_CARROSSEL[0].texto, 'capa');
  assert.ok(TELAS_CARROSSEL[6].titulo && TELAS_CARROSSEL[6].texto, 'cta');
  assert.match(TELAS_CARROSSEL[6].texto, /link na bio/);
  const anos = [...TELAS_CARROSSEL[3].anos, ...TELAS_CARROSSEL[4].anos];
  assert.deepEqual(anos.slice().sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 22, 33]);
  assert.equal(new Set(anos).size, 12, 'nenhum Ano Pessoal repetido entre as duas telas');
  for (const n of anos) assert.ok(CORES_ANO_PESSOAL[n], `Ano Pessoal ${n} tem cor`);
  for (const t of TELAS_CARROSSEL) {
    for (const campo of [t.titulo, t.texto]) if (campo) assert.deepEqual(problemasDoTexto(campo), [], campo);
  }
});

test('conta da tela 3 bate com o exemplo do Reel e com a tabela (21/12 → 17 → 8 → vinho)', () => {
  assert.match(TELAS_CARROSSEL[2].texto, /21\/12: 2\+1\+1\+2\+2\+0\+2\+7 = 17 → 8\.$/);
  assert.equal(EXEMPLO_REEL.data, '21/12');
  assert.equal(EXEMPLO_REEL.soma, 17);
  assert.equal(EXEMPLO_REEL.reduzido, 8);
  assert.equal(CORES_ANO_PESSOAL[EXEMPLO_REEL.reduzido].cor, 'vinho');
});

test('legenda do carrossel: sem emoji, "link na bio" (Instagram) e "link no perfil" (TikTok, semBio)', () => {
  const ig = legendaCarrossel();
  const tt = legendaCarrossel({ semBio: true });
  assert.deepEqual(problemasDoTexto(ig), []);
  assert.deepEqual(problemasDoTexto(tt), []);
  assert.match(ig, /link na bio/);
  assert.doesNotMatch(ig, /link no perfil/);
  assert.match(tt, /link no perfil/);
  assert.doesNotMatch(tt, /link na bio/);
  assert.ok(ig.length < 2200 && tt.length < 2200, 'limite de legenda do Instagram');
});

test('roteiro do Reel: ~25s (2,5 palavras/s), nada proibido', () => {
  assert.deepEqual(problemasDoTexto(ROTEIRO_REEL), []);
  const w = contarPalavras(ROTEIRO_REEL);
  const segundos = w / 2.5;
  assert.ok(segundos >= 20 && segundos <= 30, `~25s esperado, deu ${segundos.toFixed(1)}s (${w} palavras)`);
  // "dois, zero, dois, sete" (a soma) está por extenso, igual ao resto dos
  // roteiros narrados (lib/reelsInterativo.js); "2027" e "11" ficam em
  // algarismo — são lidos como ano/número, não contados, e esse roteiro não
  // passa pela validação estrita de lib/reelsInterativo.js (que não permite
  // nenhum dígito), que é pros formatos do rodízio diário, não este.
  assert.match(ROTEIRO_REEL, /dois, zero, dois, sete/);
});

test('cenas do Reel: em ordem, dentro de 0–1, uma por marco esperado', () => {
  assert.deepEqual(CENAS_REEL.map((c) => c.id), ['pergunta', 'conta', 'exemplo', 'ano', 'tabela']);
  let anterior = -1;
  for (const c of CENAS_REEL) {
    assert.ok(c.inicio > anterior && c.inicio < 1, `${c.id}: ${c.inicio}`);
    anterior = c.inicio;
  }
});

test('legenda do Reel: sem emoji; semComenta tira o pedido de comentário; semBio troca pra "link no perfil"', () => {
  const padrao = legendaReel();
  const semBot = legendaReel({ semComenta: true });
  const tiktok = legendaReel({ semBio: true, semComenta: true });
  assert.deepEqual(problemasDoTexto(padrao), []);
  assert.match(padrao, /Comenta a cor que deu pra você\./);
  assert.doesNotMatch(semBot, /Comenta/);
  assert.match(tiktok, /link do perfil/);
  assert.doesNotMatch(tiktok, /link da bio/);
  for (const t of [padrao, semBot, tiktok]) assert.ok(t.length < 2200);
});

test('story lembrete: sem emoji, nada proibido (link só em texto — Stories não aceitam figurinha de link pela API)', () => {
  assert.deepEqual(problemasDoTexto(STORY_LEMBRETE.titulo), []);
  assert.deepEqual(problemasDoTexto(STORY_LEMBRETE.cta), []);
  assert.match(STORY_LEMBRETE.cta, /link na bio/);
});

test('detector (dez/2026): todo texto fixo do Réveillon passa nas regras do post social', () => {
  for (const peca of ['reel', 'carrossel', 'story']) {
    assert.ok(textosDoReveillon(peca).length > 0, peca);
    assert.deepEqual(problemasDoReveillon(peca), [], peca);
  }
  assert.deepEqual(problemasDoReveillon('outra'), []);
  // as frases que saíram no ar seriam barradas pelo mesmo detector
  assert.ok(problemasDoPostSocial('A cor do réveillon não é sorte, é intenção.').length > 0);
  assert.ok(problemasDoPostSocial('Ano Pessoal 8 — o ano que define a sua colheita.').length >= 2);
});
