// Testes da legenda do TikTok (lib/tiktokLegendas.js) — `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  legendaTikTokCarta, legendaTikTokCarrossel, legendaTikTokVideo, legendasTikTokDoDia, hashtagsTikTok, perguntaDoDia, ctaTikTok,
  formatoPrevistoDoVideo, videoDoDia, problemasDaLegendaTikTok, paraTikTok, MAX_HASHTAGS_TIKTOK, VERSAO_LEGENDAS_TIKTOK,
} from '../lib/tiktokLegendas.js';
import { cartasDoDia, praticasDoDia, formatoDoReel, CTA_PERFIL, CHAMADA_INTERATIVO } from '../lib/reelsInterativo.js';
import { REFLEXAO_ARCANOS } from '../lib/tarotReflexao.js';
import { ARCANOS_MAIORES } from '../lib/tarot.js';
import { TEMAS as TEMAS_SEU_DIA } from '../lib/seuDiaTextos.js';
import { NUMERO_PROFUNDO } from '../lib/manualgenerator.js';
import { fraseDoDia, creditoDaFrase, creditoFalado } from '../lib/frases.js';
import { dadosDoDia, reservaDoDia, temaDoDia, somarDias, TEMAS } from '../lib/social.js';

const FONTES = {
  arcanos: ARCANOS_MAIORES, temasSeuDia: TEMAS_SEU_DIA, numeroProfundo: NUMERO_PROFUNDO,
  fraseDoDia: (d) => fraseDoDia(d), creditoDaFrase, creditoFalado,
};
const hashtagsDe = (t) => t.match(/#[a-z0-9]+/g) || [];
const ultimaLinha = (t) => t.trim().split('\n').at(-1);
const DIAS = Array.from({ length: 730 }, (_, k) => somarDias('2026-12-13', k));

test('carta: as 3 cartas do vídeo, cada uma com o significado e 1 das 3 perguntas do tarotReflexao', () => {
  const data = '2026-12-15'; // terça = dia de carta
  assert.equal(formatoDoReel(data), 'carta');
  const t = legendaTikTokCarta(data, { arcanos: ARCANOS_MAIORES });
  const cartas = cartasDoDia(data, ARCANOS_MAIORES);
  for (const c of cartas) {
    const r = REFLEXAO_ARCANOS[c.id];
    assert.ok(t.includes(`Carta ${c.posicao}: ${c.nome}\n${r.central}\nPra refletir: `), `${c.nome} com o significado logo abaixo`);
    const pergunta = perguntaDoDia(data, c.id, r.perguntas);
    assert.ok(r.perguntas.includes(pergunta));
    assert.ok(t.includes(`Pra refletir: ${pergunta}`), `${c.nome}: pergunta de reflexão do tarotReflexao`);
  }
  // na ordem do vídeo
  const pos = cartas.map((c) => t.indexOf(`Carta ${c.posicao}: ${c.nome}`));
  assert.deepEqual([...pos].sort((a, b) => a - b), pos);
  // pede o comentário, fecha com a frase do tema + "Link no perfil." e as hashtags embaixo
  const linhas = t.trim().split('\n').filter(Boolean);
  assert.equal(linhas.at(-3), 'Comenta qual você escolheu.');
  assert.equal(linhas.at(-2), ctaTikTok(CHAMADA_INTERATIVO.carta));
  const tags = hashtagsDe(ultimaLinha(t));
  assert.ok(tags.length >= 3 && tags.length <= 5);
  assert.deepEqual(tags.slice(0, 3), ['#pickacard', '#tarot', '#escolhaumacarta']);
  assert.doesNotMatch(t, /link na bio/i);
  assert.deepEqual(problemasDaLegendaTikTok(t), []);
  assert.equal(legendaTikTokCarta(data, { arcanos: ARCANOS_MAIORES }), t, 'determinístico: a mesma no mesmo dia');
});

test('carta: a pergunta muda entre os dias (as 3 do tarotReflexao aparecem)', () => {
  const usadas = new Map();
  for (const d of DIAS.slice(0, 200)) {
    for (const c of cartasDoDia(d, ARCANOS_MAIORES)) {
      const set = usadas.get(c.id) || new Set();
      set.add(perguntaDoDia(d, c.id, REFLEXAO_ARCANOS[c.id].perguntas));
      usadas.set(c.id, set);
    }
  }
  const cartasComTodas = [...usadas.values()].filter((s) => s.size === 3).length;
  assert.ok(cartasComTodas >= 18, `${cartasComTodas} de 22 cartas usaram as 3 perguntas em 200 dias`);
});

test('vídeo: carta, pausa, número e frase passam nas regras da marca por 2 anos, até 5 hashtags, "link no perfil"', () => {
  for (const data of DIAS) {
    for (const formato of ['carta', 'pausa', 'numero', 'frase']) {
      const t = legendaTikTokVideo({ data, formato, fontes: FONTES });
      assert.deepEqual(problemasDaLegendaTikTok(t), [], `${data} ${formato}:\n${t}`);
      assert.ok(hashtagsDe(t).length <= MAX_HASHTAGS_TIKTOK && hashtagsDe(t).length >= 3, `${data} ${formato}`);
      assert.match(t, /Link no perfil\./, `${data} ${formato}`);
      assert.doesNotMatch(t, /comenta mapa/i, `${data} ${formato}: TikTok não tem o bot do direct`);
      assert.ok(t.length <= 2200, `${data} ${formato}: ${t.length} caracteres`);
      assert.doesNotMatch(t, /[—–]/, `${data} ${formato}: travessão`);
    }
  }
});

test('vídeo: pausa lista as 8 práticas do vídeo, número a conta e os 9, frase com o crédito sem travessão', () => {
  const data = '2026-12-16';
  const pausa = legendaTikTokVideo({ data, formato: 'pausa', fontes: FONTES });
  assert.match(pausa, /^Pausa o vídeo na frase que te chamar\./);
  for (const m of praticasDoDia(data, TEMAS_SEU_DIA)) assert.ok(pausa.includes(`- ${m}`), m);
  assert.equal(pausa.trim().split('\n').filter(Boolean).at(-3), 'Comenta qual você pegou.');
  assert.equal(pausa.trim().split('\n').filter(Boolean).at(-2), ctaTikTok(CHAMADA_INTERATIVO.pausa));

  const numero = legendaTikTokVideo({ data: '2026-12-14', formato: 'numero', fontes: FONTES });
  assert.match(numero, /Exemplo, dia \d+: .+ Número \d\./);
  for (let n = 1; n <= 9; n++) assert.match(numero, new RegExp(`^${n}: .+\\.$`, 'm'));
  assert.equal(numero.trim().split('\n').filter(Boolean).at(-3), 'Comenta o seu número.');

  const f = fraseDoDia('2026-12-18');
  const frase = legendaTikTokVideo({ data: '2026-12-18', formato: 'frase', fontes: FONTES });
  assert.ok(frase.startsWith(`“${f.frase}”\n${f.autor}, ${f.livro}.`), frase);
  assert.ok(frase.includes(f.hoje));
});

test('carrossel: legenda do Instagram com "link no perfil" e as hashtags do TikTok (até 5), pra todos os temas', () => {
  for (const data of DIAS.slice(0, 70)) {
    const dados = dadosDoDia(data, 3);
    const conteudo = reservaDoDia(dados);
    const t = legendaTikTokCarrossel({ conteudo, tema: dados.tema });
    assert.ok(t.startsWith(conteudo.legenda.gancho), `${data}: começa pelo gancho`);
    for (const linha of conteudo.legenda.texto) assert.ok(t.includes(paraTikTok(linha)), `${data}: ${linha}`);
    assert.doesNotMatch(t, /link na bio|comenta mapa/i, data);
    // a frase do tema do post + "Link no perfil."
    assert.ok(t.includes(ctaTikTok(conteudo.legenda.chamada)), data);
    const tags = hashtagsDe(ultimaLinha(t));
    assert.ok(tags.length >= 3 && tags.length <= MAX_HASHTAGS_TIKTOK, `${data}: ${tags}`);
    for (const tag of TEMAS[dados.tema].hashtags) assert.ok(tags.includes(tag), `${data}: hashtag do tema ${tag}`);
  }
  assert.equal(legendaTikTokCarrossel({ conteudo: {}, tema: 'numero' }), null);
});

test('carrossel: "link na bio" que sobrou num texto antigo vira "link no perfil"; sem frase do tema, a chamada de sempre', () => {
  const data = DIAS.find((d) => temaDoDia(d).startsWith('comenta'));
  const dados = dadosDoDia(data, 0);
  const conteudo = reservaDoDia(dados);
  assert.ok(!conteudo.legenda.texto.some((l) => /link na bio/i.test(l)), 'a reserva não tem mais "link na bio" no meio');
  const antigo = { legenda: { gancho: 'G.', texto: ['O resultado completo está no site: link na bio.'], hashtags: ['#a', '#b', '#c'] } };
  const t = legendaTikTokCarrossel({ conteudo: antigo, tema: dados.tema });
  assert.match(t, /está no site: link no perfil\./);
  assert.doesNotMatch(t, /link na bio/i);
  assert.ok(t.includes(CTA_PERFIL), 'sem chamada do tema: a de sempre');
});

test('narrado: legenda do roteiro com as hashtags do tema do narrado; sem roteiro, null', () => {
  const roteiro = { legenda: { gancho: 'Hoje alguém vai te pedir uma coisa que você não quer fazer.', texto: ['O porquê.', 'A virada.', 'A prática: link na bio.'] } };
  const t = legendaTikTokVideo({ data: '2026-12-13', formato: 'narrado', roteiroNarrado: roteiro, temaNarrado: 'mente', fontes: FONTES });
  assert.ok(t.startsWith(roteiro.legenda.gancho));
  assert.match(t, /A prática: link no perfil\./);
  assert.deepEqual(hashtagsDe(ultimaLinha(t)), ['#psicologia', '#neurociencia', '#autoconhecimento']);
  assert.equal(legendaTikTokVideo({ data: '2026-12-13', formato: 'narrado', roteiroNarrado: null, temaNarrado: 'mente', fontes: FONTES }), null);
});

test('hashtags: na ordem, sem repetir, só válidas, no máximo 5', () => {
  assert.deepEqual(hashtagsTikTok(['#Leao', '#zodiaco', 'sem-cerquilha', '#zodiaco'], ['#sombra', '#signos', '#astrologia', '#extra']), ['#leao', '#zodiaco', '#sombra', '#signos', '#astrologia']);
});

test('formato previsto do vídeo: interativo → narrado → card, igual ao trabalho do Reels', () => {
  assert.equal(formatoPrevistoDoVideo('carta', { interativo: true }), 'carta');
  assert.equal(formatoPrevistoDoVideo('carta', { interativo: false, narrado: true }), 'narrado');
  assert.equal(formatoPrevistoDoVideo('carta', {}), 'card');
  assert.equal(formatoPrevistoDoVideo('narrado', { interativo: true }), 'narrado');
  assert.equal(formatoPrevistoDoVideo('frase', { frase: true }), 'frase');
  assert.equal(formatoPrevistoDoVideo('numero', { interativo: true }), 'numero');
});

test('guardadas: completa só o que falta, não muda o que já está, refaz com conteúdo novo', () => {
  const data = '2026-12-15';
  const dados = dadosDoDia(data, 2);
  const conteudo = reservaDoDia(dados);
  const base = { data, conteudo, tema: dados.tema, versaoConteudo: 'v1', fontes: FONTES, agora: new Date('2026-12-13T10:00:00Z') };

  const a = legendasTikTokDoDia({ ...base, formatoPrevisto: 'carta' });
  assert.equal(a.mudou, true);
  assert.equal(a.legendas.versao, VERSAO_LEGENDAS_TIKTOK);
  assert.deepEqual(Object.keys(a.legendas.video).sort(), ['card', 'carta']);
  assert.equal(a.legendas.video.card, a.legendas.carrossel, 'card de 9s = legenda do carrossel');

  // nada novo: não grava de novo
  const b = legendasTikTokDoDia({ ...base, formatoPrevisto: 'carta', guardadas: a.legendas, agora: new Date('2026-12-14T10:00:00Z') });
  assert.equal(b.mudou, false);
  assert.equal(b.legendas.gerado_em, a.legendas.gerado_em);

  // guardada não muda (mesmo que o texto da tabela mude depois)
  const editada = { ...a.legendas, video: { ...a.legendas.video, carta: 'texto que já tinha saído' } };
  const c = legendasTikTokDoDia({ ...base, formatoPrevisto: 'carta', guardadas: editada });
  assert.equal(c.legendas.video.carta, 'texto que já tinha saído');

  // o vídeo caiu no narrado: entra a do narrado e o formato real
  const roteiro = { legenda: { gancho: 'Gancho do narrado.', texto: ['Linha.'] } };
  const d = legendasTikTokDoDia({ ...base, formatoPrevisto: 'carta', formatoReal: 'narrado', roteiroNarrado: roteiro, temaNarrado: 'mente', guardadas: a.legendas });
  assert.equal(d.mudou, true);
  assert.equal(d.legendas.formato_real, 'narrado');
  assert.match(d.legendas.video.narrado, /^Gancho do narrado\./);
  assert.equal(d.legendas.video.carta, a.legendas.video.carta);

  // conteúdo refeito (versão nova): refaz tudo
  const e = legendasTikTokDoDia({ ...base, versaoConteudo: 'v2', formatoPrevisto: 'carta', guardadas: editada });
  assert.equal(e.mudou, true);
  assert.notEqual(e.legendas.video.carta, 'texto que já tinha saído');
});

test('vídeo do dia no admin: o formato que saiu, senão o previsto; pausa e número avisam que não vão pro TikTok', () => {
  const legendas = { carrossel: 'C', video: { carta: 'CARTA', card: 'C', narrado: 'N' }, formato_previsto: 'carta', formato_real: null };
  assert.deepEqual(videoDoDia(legendas), { formato: 'carta', nome: 'Escolhe uma carta', texto: 'CARTA', vaiProTikTok: true });
  assert.equal(videoDoDia(legendas, 'narrado').texto, 'N');
  assert.equal(videoDoDia({ ...legendas, formato_real: 'card' }).nome, 'Card de 9s');
  assert.equal(videoDoDia({ ...legendas, formato_previsto: 'pausa' }).vaiProTikTok, false);
  assert.equal(videoDoDia({ ...legendas, formato_previsto: 'pausa' }).texto, 'C', 'sem a do formato, cai na do card');
});

test('checagem da legenda pega travessão, gênero, contraste, hashtag demais e "link na bio" (citação entre aspas fica de fora do contraste)', () => {
  assert.ok(problemasDaLegendaTikTok('Hoje — amanhã').some((p) => /travessão/.test(p)));
  assert.ok(problemasDaLegendaTikTok('Quem pensa rápido erra.').some((p) => /gênero/.test(p)));
  assert.ok(problemasDaLegendaTikTok('O que falta não é recurso, é intenção.').some((p) => /contraste/.test(p)));
  assert.ok(problemasDaLegendaTikTok('Texto\n\n#a #b #c #d #e #f').some((p) => /6 hashtags/.test(p)));
  assert.ok(problemasDaLegendaTikTok('Faz o seu mapa: link na bio.').some((p) => /link no perfil/.test(p)));
  assert.ok(problemasDaLegendaTikTok('Vai te curar.').some((p) => /cura/.test(p)));
  assert.deepEqual(problemasDaLegendaTikTok('“Não é que tenhamos pouco tempo. É que perdemos muito.”\nSêneca, Sobre a brevidade da vida.'), []);
});
