// Testes do Reels semanal "Respira" (lib/reelsRespira.js) — `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  VARIACOES_RESPIRA, variacaoDaSemana, TECNICAS, tecnicaDaSemana, SITUACOES_RESPIRA, situacaoDaSemana, CORES_RESPIRA,
  problemasDeSaudeRespira, roteiroRespira, textoDoRoteiroRespira, validarRespira, linhaDoTempoRespira, cenaRespiraCirculo,
  legendaRespira, hashtagsRespira, HASHTAGS_RESPIRA_FIXAS,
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

test('roteiro "tecnica": gancho (nome falado por extenso) + fases da técnica da semana + fechamento com FALA_MAPA; passa na validação', () => {
  const r = roteiroRespira('2026-01-05', 'tecnica');
  const tecnica = TECNICAS.find((t) => t.id === r.tecnica);
  assert.ok(tecnica, 'a técnica do roteiro existe na tabela');
  assert.equal(r.segmentos[0].id, 'gancho');
  assert.equal(r.segmentos[0].partes[0].texto, tecnica.ganchoFalado);
  assert.ok(!/\d-\d/.test(r.segmentos[0].partes[0].texto), 'nunca número com traço na fala');
  const fases = r.segmentos.filter((s) => /^f_c\d+_\d+_/.test(s.id));
  assert.equal(fases.length, tecnica.ciclos * tecnica.fases.length);
  assert.deepEqual(fases.slice(0, tecnica.fases.length).map((s) => s.partes[0].texto), tecnica.fases.map((f) => ({ inspira: 'Inspira.', segura: 'Segura.', solta: 'Solta.' }[f.fase])));
  assert.equal(r.segmentos.at(-1).partes.at(-1).texto, FALA_MAPA);
  const v = validarRespira(r, ctx);
  assert.ok(v.ok, v.problemas.join('; '));
});

test('roteiro "jogo": padrão leve (4/2/4), nunca mais de 4s de pausa, 3 ciclos, fecho "Comenta: conseguiu?"', () => {
  const r = roteiroRespira('2026-12-21', 'jogo');
  assert.equal(r.fechamento, 'Comenta: conseguiu?');
  const fases = r.segmentos.filter((s) => /^f_c\d+_\d+_/.test(s.id));
  assert.equal(fases.length, 9); // 3 ciclos × 3 fases
  assert.deepEqual(r.cena.fases.map((f) => f.seg), [4, 2, 4]);
  assert.ok(r.cena.fases.every((f) => f.seg <= 4), 'nunca mais de 4s de pausa');
  const v = validarRespira(r, ctx);
  assert.ok(v.ok, v.problemas.join('; '));
  assert.ok(textoDoRoteiroRespira(r).endsWith('Comenta: conseguiu?'));
});

test('roteiro "especifica": situação da semana + 2 respirações guiadas, tom leve, sem diagnóstico', () => {
  const r = roteiroRespira('2026-12-21', 'especifica');
  assert.ok(r.segmentos[0].partes[0].texto.startsWith('30 segundos pra quem'));
  assert.equal(r.cena.ciclos, 2);
  const v = validarRespira(r, ctx);
  assert.ok(v.ok, v.problemas.join('; '));
});

test('roteiro "visualizacao": 2 respirações + revelação das 3 cores como reflexo, nunca previsão; fecho pede a cor', () => {
  const r = roteiroRespira('2026-12-21', 'visualizacao');
  const texto = textoDoRoteiroRespira(r);
  assert.ok(texto.includes('Qual cor apareceu primeiro?'));
  assert.ok(texto.includes('é reflexo, não resposta'));
  for (const c of CORES_RESPIRA) assert.ok(texto.includes(c.cor));
  assert.ok(texto.endsWith('Comenta a cor que apareceu pra você.'));
  const v = validarRespira(r, ctx);
  assert.ok(v.ok, v.problemas.join('; '));
});

test('todas as situações e as 3 técnicas passam nas regras da marca e no detector de saúde (fora da contagem de palavras, que vale pro roteiro inteiro)', () => {
  const semContagem = (texto) => [...problemasDeSaudeRespira(texto), ...problemasDoPostSocial(texto)];
  for (const s of SITUACOES_RESPIRA) {
    const problemas = semContagem(`30 segundos ${s}.`);
    assert.deepEqual(problemas, [], `${s}: ${problemas.join('; ')}`);
  }
  for (const t of TECNICAS) {
    const problemas = semContagem(t.ganchoFalado);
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

test('legenda: gancho = o mesmo da fala, hashtags fixas primeiro, TikTok sem bot termina em "Link no perfil"', () => {
  const jogo = roteiroRespira('2026-12-21', 'jogo');
  const comBot = legendaRespira(jogo, { comBot: true });
  assert.equal(comBot.gancho, 'Consegue acompanhar o círculo 3 vezes sem se perder?');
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
