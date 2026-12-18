// Testes do Reels semanal "Respira" (lib/reelsRespira.js) — `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  VARIACOES_RESPIRA, variacaoDaSemana, TECNICAS, tecnicaDaSemana, SITUACOES_RESPIRA, situacaoDaSemana, CORES_RESPIRA,
  GANCHOS_RESPIRA, indiceDoGancho, problemasDeSaudeRespira, roteiroRespira, textoDoRoteiroRespira, validarRespira,
  linhaDoTempoRespira, cenaRespiraCirculo, legendaRespira, hashtagsRespira, HASHTAGS_RESPIRA_FIXAS,
} from '../lib/reelsRespira.js';
import { FALA_MAPA, contarPalavras } from '../lib/reelsRoteiro.js';
import { problemasDoPostSocial } from '../lib/socialEditorial.js';

test('variação da semana: determinística, a semana inteira (seg a dom) cai na mesma, muda de semana pra semana, roda as 4', () => {
  // 2026-01-05 é segunda (a própria base da conta): a semana inteira, até o
  // domingo 2026-01-11, tem que dar a mesma variação; a segunda seguinte muda.
  const semana1 = ['2026-01-05', '2026-01-06', '2026-01-07', '2026-01-08', '2026-01-09', '2026-01-10', '2026-01-11'].map(variacaoDaSemana);
  assert.equal(new Set(semana1).size, 1, 'a semana inteira cai na mesma variação');
  assert.notEqual(variacaoDaSemana('2026-01-12'), semana1[0], 'a semana seguinte muda');
  const vistas = new Set();
  for (let i = 0; i < 40; i++) vistas.add(variacaoDaSemana(`2027-01-${String(1 + (i % 28)).padStart(2, '0')}`));
  assert.deepEqual([...vistas].sort(), [...VARIACOES_RESPIRA].sort());
});

test('técnica da semana: 3 técnicas, cada uma com as fases e o nome falado certos', () => {
  assert.deepEqual(TECNICAS.map((t) => t.id), ['478', 'quadrada', 'longa']);
  const t478 = TECNICAS.find((t) => t.id === '478');
  assert.deepEqual(t478.fases, [{ fase: 'inspira', seg: 4 }, { fase: 'segura', seg: 7 }, { fase: 'solta', seg: 8 }]);
  assert.equal(t478.ciclos, 2);
  const vistas = new Set();
  for (let i = 0; i < 30; i++) vistas.add(tecnicaDaSemana(`2027-0${1 + (i % 9)}-05`).id);
  assert.deepEqual([...vistas].sort(), ['478', 'longa', 'quadrada']);
});

test('situação da semana: rodízio determinístico entre as 10, sem diagnóstico', () => {
  assert.equal(SITUACOES_RESPIRA.length, 10);
  for (const s of SITUACOES_RESPIRA) assert.deepEqual(problemasDeSaudeRespira(s), [], s);
  assert.equal(situacaoDaSemana('2026-12-21'), situacaoDaSemana('2026-12-21'), 'determinístico');
});

test('SAUDE_RESPIRA_RE: pega cura/trata/ansiedade/insônia/cortisol/sistema nervoso; não pega texto normal', () => {
  for (const t of ['isso cura a ansiedade', 'trata a insônia', 'baixa o cortisol', 'acalma o sistema nervoso', 'um tratamento natural']) {
    assert.ok(problemasDeSaudeRespira(t).length, t);
  }
  for (const t of ['respira fundo', 'um convite pra desacelerar', 'salva pra fazer hoje à noite']) {
    assert.deepEqual(problemasDeSaudeRespira(t), [], t);
  }
});

const ctx = { problemasDoTexto: problemasDoPostSocial };

test('indiceDoGancho: alterna 0/1 a cada vez que a variação sai', () => {
  assert.deepEqual([0, 1, 2, 3, 4].map(indiceDoGancho), [0, 1, 0, 1, 0]);
});

test('roteiro "tecnica": gancho (um dos 2, alternando) + apresenta a técnica por extenso + fases da semana + FALA_MAPA; passa na validação', () => {
  const r0 = roteiroRespira('2026-01-05', 'tecnica', { vezesAnteriores: 0 });
  const r1 = roteiroRespira('2026-01-05', 'tecnica', { vezesAnteriores: 1 });
  assert.equal(r0.gancho, GANCHOS_RESPIRA.tecnica[0]);
  assert.equal(r1.gancho, GANCHOS_RESPIRA.tecnica[1]);
  assert.notEqual(r0.gancho, r1.gancho);
  const tecnica = TECNICAS.find((t) => t.id === r0.tecnica);
  assert.ok(tecnica, 'a técnica do roteiro existe na tabela');
  assert.equal(r0.segmentos[0].id, 'gancho');
  assert.equal(r0.segmentos[0].partes[0].texto, r0.gancho);
  assert.equal(r0.segmentos[1].id, 'apresenta');
  assert.equal(r0.segmentos[1].partes[0].texto, tecnica.apresentacaoFalada);
  assert.ok(!/\d-\d/.test(textoDoRoteiroRespira(r0)), 'nunca número com traço na fala');
  const fases = r0.segmentos.filter((s) => /^f_c\d+_\d+_/.test(s.id));
  assert.equal(fases.length, tecnica.ciclos * tecnica.fases.length);
  assert.deepEqual(fases.slice(0, tecnica.fases.length).map((s) => s.partes[0].texto), tecnica.fases.map((f) => ({ inspira: 'Inspira.', segura: 'Segura.', solta: 'Solta.' }[f.fase])));
  assert.equal(r0.segmentos.at(-1).partes.at(-1).texto, FALA_MAPA);
  for (const r of [r0, r1]) {
    const v = validarRespira(r, ctx);
    assert.ok(v.ok, v.problemas.join('; '));
  }
});

test('roteiro "jogo": gancho alterna, padrão leve (4/2/4), nunca mais de 4s de pausa, 3 ciclos, fecho "Comenta: conseguiu?"', () => {
  const r0 = roteiroRespira('2026-12-21', 'jogo', { vezesAnteriores: 0 });
  const r1 = roteiroRespira('2026-12-21', 'jogo', { vezesAnteriores: 1 });
  assert.equal(r0.gancho, GANCHOS_RESPIRA.jogo[0]);
  assert.equal(r1.gancho, GANCHOS_RESPIRA.jogo[1]);
  assert.equal(r0.fechamento, 'Comenta: conseguiu?');
  const fases = r0.segmentos.filter((s) => /^f_c\d+_\d+_/.test(s.id));
  assert.equal(fases.length, 9); // 3 ciclos × 3 fases
  assert.deepEqual(r0.cena.fases.map((f) => f.seg), [4, 2, 4]);
  assert.ok(r0.cena.fases.every((f) => f.seg <= 4), 'nunca mais de 4s de pausa');
  for (const r of [r0, r1]) {
    const v = validarRespira(r, ctx);
    assert.ok(v.ok, v.problemas.join('; '));
    assert.ok(textoDoRoteiroRespira(r).endsWith('Comenta: conseguiu?'));
  }
});

test('roteiro "especifica": a situação da semana é o próprio gancho (2ª pessoa, presente) + 2 respirações guiadas, sem diagnóstico', () => {
  const r = roteiroRespira('2026-12-21', 'especifica');
  assert.equal(r.gancho, r.cena.situacao);
  assert.equal(r.segmentos[0].partes[0].texto, r.cena.situacao);
  assert.ok(r.cena.situacao.startsWith('Você'), r.cena.situacao);
  assert.equal(r.cena.ciclos, 2);
  const v = validarRespira(r, ctx);
  assert.ok(v.ok, v.problemas.join('; '));
});

test('roteiro "visualizacao": gancho alterna; o gancho 2 já convida e pula o convite/pergunta repetidos; revelação sempre com as 3 cores como reflexo', () => {
  const r0 = roteiroRespira('2026-12-21', 'visualizacao', { vezesAnteriores: 0 });
  const r1 = roteiroRespira('2026-12-21', 'visualizacao', { vezesAnteriores: 1 });
  assert.equal(r0.gancho, GANCHOS_RESPIRA.visualizacao[0]);
  assert.equal(r1.gancho, GANCHOS_RESPIRA.visualizacao[1]);
  const t0 = textoDoRoteiroRespira(r0);
  const t1 = textoDoRoteiroRespira(r1);
  assert.ok(t0.includes('Qual cor apareceu primeiro?'), 'gancho 1 não convida sozinho: precisa do pedido separado');
  assert.ok(!t1.includes('Qual cor apareceu primeiro?'), 'gancho 2 já perguntou a cor: não repete');
  assert.ok(!t1.includes('Respira comigo'), 'gancho 2 já convidou a respirar: não repete o pedido');
  for (const texto of [t0, t1]) {
    assert.ok(texto.includes('é reflexo, não resposta'));
    for (const c of CORES_RESPIRA) assert.ok(texto.includes(c.cor));
    assert.ok(texto.endsWith('Comenta a cor que apareceu pra você.'));
  }
  for (const r of [r0, r1]) {
    const v = validarRespira(r, ctx);
    assert.ok(v.ok, v.problemas.join('; '));
  }
});

test('os 2 ganchos de cada variação, a apresentação de cada técnica e todas as situações passam nas regras da marca e no detector de saúde', () => {
  const semContagem = (texto) => [...problemasDeSaudeRespira(texto), ...problemasDoPostSocial(texto)];
  for (const lista of Object.values(GANCHOS_RESPIRA)) {
    for (const g of lista) {
      const problemas = semContagem(g);
      assert.deepEqual(problemas, [], `${g}: ${problemas.join('; ')}`);
    }
  }
  for (const s of SITUACOES_RESPIRA) {
    const problemas = semContagem(s);
    assert.deepEqual(problemas, [], `${s}: ${problemas.join('; ')}`);
  }
  for (const t of TECNICAS) {
    const problemas = semContagem(t.apresentacaoFalada);
    assert.deepEqual(problemas, [], `${t.id}: ${problemas.join('; ')}`);
  }
});

// alinhamento falso: cada caractere dura 0,08s (voz mais lenta que o teste do narrado)
function alinhamento(texto) {
  const chars = [...texto];
  return chars.map((_, i) => i).length ? { characters: chars, character_start_times_seconds: chars.map((_, i) => i * 0.08), character_end_times_seconds: chars.map((_, i) => (i + 1) * 0.08) } : null;
}
function narrarFalso(seg) {
  const texto = seg.partes.map((p) => p.texto).join(' ');
  const al = alinhamento(texto);
  const out = [];
  let atual = null;
  for (let i = 0; i < al.characters.length; i++) {
    const c = al.characters[i];
    if (/\s/.test(c)) { if (atual) out.push(atual); atual = null; continue; }
    if (!atual) atual = { texto: '', ini: al.character_start_times_seconds[i], fim: al.character_end_times_seconds[i] };
    atual.texto += c;
    atual.fim = al.character_end_times_seconds[i];
  }
  if (atual) out.push(atual);
  return { id: seg.id, palavras: out };
}

test('linha do tempo: as fases de respiração têm início e fim reais (não a duração alvo), em sequência', () => {
  const r = roteiroRespira('2026-12-21', 'jogo');
  const narrados = r.segmentos.map(narrarFalso);
  const linha = linhaDoTempoRespira(r, narrados);
  assert.ok(linha.duracao > 0);
  assert.equal(linha.eventos.fases.length, 9);
  for (let i = 1; i < linha.eventos.fases.length; i++) {
    assert.ok(linha.eventos.fases[i].ini >= linha.eventos.fases[i - 1].fim - 0.001, `fase ${i} começa antes da anterior acabar`);
  }
  // círculo: cresce no inspira (0→1), parado no segura (1), cai no solta (1→0)
  const f0 = linha.eventos.fases[0]; // inspira
  assert.equal(cenaRespiraCirculo(linha.eventos, f0.ini).progresso, 0);
  assert.ok(cenaRespiraCirculo(linha.eventos, (f0.ini + f0.fim) / 2).progresso > 0.3);
  const f1 = linha.eventos.fases[1]; // segura
  assert.equal(cenaRespiraCirculo(linha.eventos, f1.ini).progresso, 1);
  assert.equal(cenaRespiraCirculo(linha.eventos, (f1.ini + f1.fim) / 2).progresso, 1);
  const f2 = linha.eventos.fases[2]; // solta
  assert.ok(cenaRespiraCirculo(linha.eventos, (f2.ini + f2.fim) / 2).progresso < 0.7);
  assert.equal(cenaRespiraCirculo(linha.eventos, -1).fase, null, 'antes de tudo, fora de fase');
});

test('círculo: já respira desde o quadro 0 (contínuo, antes da 1ª fase real sincronizada com a fala)', () => {
  const r = roteiroRespira('2026-12-21', 'jogo');
  const narrados = r.segmentos.map(narrarFalso);
  const linha = linhaDoTempoRespira(r, narrados);
  const primeira = linha.eventos.fases[0];
  assert.ok(primeira.ini > 0, 'a 1ª fase real só começa depois do gancho falado');
  // sem fasesPadrao: continua null antes da 1ª fase (comportamento de sempre)
  assert.equal(cenaRespiraCirculo(linha.eventos, 0, null).fase, null);
  // com fasesPadrao (r.cena.fases): já respira no quadro 0 (inspira, progresso 0 = começando a crescer)
  const c0 = cenaRespiraCirculo(linha.eventos, 0, r.cena.fases);
  assert.equal(c0.fase, 'inspira');
  assert.equal(c0.progresso, 0);
  assert.ok(c0.continuo, 'marcado como o ciclo contínuo, não a fase real');
  const meio = cenaRespiraCirculo(linha.eventos, 2, r.cena.fases); // 2s: metade do inspira de 4s
  assert.equal(meio.fase, 'inspira');
  assert.ok(meio.progresso > 0.3 && meio.progresso < 0.7);
  // na 1ª fase real, o contínuo some e vale a marca de verdade
  const real = cenaRespiraCirculo(linha.eventos, primeira.ini, r.cena.fases);
  assert.equal(real.fase, primeira.fase);
  assert.ok(!real.continuo);
});

test('legenda: gancho = o mesmo da fala (a capa é sempre o gancho da vez), hashtags fixas primeiro, TikTok sem bot termina em "Link no perfil"', () => {
  const jogo = roteiroRespira('2026-12-21', 'jogo');
  const comBot = legendaRespira(jogo, { comBot: true });
  assert.equal(comBot.gancho, jogo.gancho);
  assert.ok(comBot.pedeComentario);
  const semBot = legendaRespira(jogo, { comBot: false });
  assert.equal(semBot.cta, 'Link no perfil.');
  assert.ok(!semBot.chamada);

  const tags = hashtagsRespira('x');
  assert.deepEqual(tags.slice(0, 2), HASHTAGS_RESPIRA_FIXAS);
  assert.ok(tags.length >= 3 && tags.length <= 5);
  for (const t of tags) assert.match(t, /^#\w+$/);
});

test('contagem de palavras: cada variação fica num tamanho falável (não estoura)', () => {
  for (const v of VARIACOES_RESPIRA) {
    const r = roteiroRespira('2026-12-21', v);
    const n = contarPalavras(textoDoRoteiroRespira(r));
    assert.ok(n >= 8 && n <= 80, `${v}: ${n} palavras`);
  }
});
