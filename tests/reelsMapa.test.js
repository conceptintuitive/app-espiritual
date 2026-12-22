// Testes do Reels "Por dentro do seu mapa" (lib/reelsMapa.js) — `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  escolherItemDoMapa, codigoDoItem, itemDoCodigo, diasDaSerie, perfilDeExemplo, roteiroMapa, cenaMapa, ganchoDoMapa,
  textoMapasFeitos, legendaMapa, DURACAO_MAPA, TEMPOS_MAPA, NOMES_EXEMPLO, CIDADES_EXEMPLO, QUIZ_AREAS, QUIZ_PADROES, FECHO_MAPA,
} from '../lib/reelsMapa.js';
import { formatoDoReel } from '../lib/reelsInterativo.js';
import { calcularNumeroVida } from '../lib/calculos.js';
import { sistemasDaPessoa } from '../lib/mapaSintese.js';
import { montarLegenda } from '../lib/social.js';
import {
  problemasDoTexto, problemasDeGeneroSocial, problemasDeTravessaoSocial, problemasDeCertezaSocial, acharContrasteSocial,
} from '../lib/socialEditorial.js';
import { legendaTikTokVideo, problemasDaLegendaTikTok, formatoPrevistoDoVideo, legendasTikTokDoDia, MAX_HASHTAGS_TIKTOK } from '../lib/tiktokLegendas.js';

const NUMEROS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 22, 33];
const SIGNOS = ['Áries', 'Touro', 'Gêmeos', 'Câncer', 'Leão', 'Virgem', 'Libra', 'Escorpião', 'Sagitário', 'Capricórnio', 'Aquário', 'Peixes'];
const somarDias = (d, n) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const DOMINGOS = Array.from({ length: 6 }, (_, k) => somarDias('2026-12-20', k * 7));

function problemas(texto) {
  return [
    ...problemasDoTexto(texto), ...problemasDeGeneroSocial(texto), ...problemasDeTravessaoSocial(texto),
    ...problemasDeCertezaSocial(texto), ...(acharContrasteSocial(texto).length ? ['contraste'] : []),
  ];
}
const textosDoRoteiro = (r) => [
  ...r.gancho,
  ...r.quiz.flatMap((q) => [q.pergunta, ...(q.opcoes || []), ...(q.campos || []).flatMap((c) => [c.rotulo, c.valor]), q.semHora, q.botao].filter(Boolean)),
  r.resultado.linha, r.resultado.cruzou?.rotulo, r.resultado.cruzou?.nome, r.resultado.cruzou?.frase,
  ...r.revela.flatMap((s) => [s.rotulo, s.titulo, s.texto, s.borrado]),
  r.fecho, r.etiqueta,
].filter(Boolean);

test('formatoDoReel: domingo vira "mapa" só com a chave; outros dias nunca', () => {
  assert.equal(formatoDoReel('2026-12-20'), 'narrado');
  assert.equal(formatoDoReel('2026-12-20', { mapa: true }), 'mapa');
  assert.equal(formatoDoReel('2026-12-20', { mapa: true, frase: true }), 'mapa');
  for (let k = 1; k < 7; k++) assert.notEqual(formatoDoReel(somarDias('2026-12-20', k), { mapa: true }), 'mapa');
  assert.equal(formatoDoReel('2026-12-25', { mapa: true, frase: true }), 'frase'); // sexta continua a frase
});

test('formatoDoReel: lua (já resolvido por quem chama) tem prioridade sobre remotion, mapa e frase', () => {
  // lua:false nunca força nada (o dia segue a regra de sempre)
  assert.equal(formatoDoReel('2026-12-20', { mapa: true, lua: false }), 'mapa'); // domingo
  assert.equal(formatoDoReel('2026-12-23', { remotion: true, lua: false }), 'remotion'); // quarta
  // lua:true vence qualquer outro overlay no mesmo dia, mesmo remotion/mapa/frase juntos
  assert.equal(formatoDoReel('2026-12-23', { remotion: true, mapa: true, frase: true, lua: true }), 'lua');
  assert.equal(formatoDoReel('2026-12-20', { mapa: true, lua: true }), 'lua');
  assert.equal(formatoDoReel('2026-12-21', { lua: true }), 'lua'); // segunda, dia sem nenhum overlay de base
});

test('item da semana: número da segunda e signo da terça, alternando; sem um, o outro; sem nada, o sorteio', () => {
  assert.deepEqual(diasDaSerie('2026-12-20'), { numero: '2026-12-14', signo: '2026-12-15' });
  const itens = DOMINGOS.map((d) => escolherItemDoMapa(d, { numero: '7', signo: 'Câncer' }));
  assert.deepEqual(itens.map((i) => i.tipo), ['numero', 'signo', 'numero', 'signo', 'numero', 'signo']);
  assert.deepEqual(itens[0], { tipo: 'numero', valor: 7 });
  assert.deepEqual(itens[1], { tipo: 'signo', valor: 'Câncer' });
  // semana do signo sem a terça gerada: usa o número
  assert.deepEqual(escolherItemDoMapa(DOMINGOS[1], { numero: '22' }), { tipo: 'numero', valor: 22 });
  // lixo no banco não vira gancho
  assert.equal(escolherItemDoMapa(DOMINGOS[0], { numero: '10', signo: 'Ofiúco' }).tipo, 'numero');
  assert.ok(NUMEROS.includes(escolherItemDoMapa(DOMINGOS[0], { numero: '10' }).valor));
  // determinístico
  assert.deepEqual(escolherItemDoMapa(DOMINGOS[2]), escolherItemDoMapa(DOMINGOS[2]));
});

test('código do item: ida e volta, e recusa o que não existe', () => {
  for (const item of [{ tipo: 'numero', valor: 33 }, { tipo: 'signo', valor: 'Escorpião' }]) assert.deepEqual(itemDoCodigo(codigoDoItem(item)), item);
  for (const ruim of ['numero:10', 'signo:Ofiúco', 'carta:1', '', null, 'numero:7;drop']) assert.equal(itemDoCodigo(ruim), null);
});

test('perfil fictício: bate com o número/signo do gancho em toda semana, com convergência, sem hora, nome unissex e e-mail de exemplo', () => {
  for (const d of DOMINGOS) {
    for (const n of NUMEROS) {
      const p = perfilDeExemplo(d, { tipo: 'numero', valor: n });
      assert.equal(calcularNumeroVida(p.dataNascimento), n, `${d} número ${n}`);
      assert.ok(p.destaque.convergencia, `${d} número ${n} sem convergência`);
    }
    for (const s of SIGNOS) {
      const p = perfilDeExemplo(d, { tipo: 'signo', valor: s });
      assert.equal(sistemasDaPessoa({ dataNascimento: p.dataNascimento }).find((x) => x.chave === 'signos').valor, s, `${d} ${s}`);
      assert.ok(p.destaque.convergencia, `${d} ${s} sem convergência`);
    }
  }
  const r = roteiroMapa('2026-12-20', { tipo: 'numero', valor: 7 });
  assert.ok(NOMES_EXEMPLO.includes(r.perfil.nome));
  assert.ok(CIDADES_EXEMPLO.includes(r.perfil.cidade));
  const etapa3 = r.quiz[2];
  assert.ok(etapa3.semHora, 'o perfil não tem hora: marca "não sei"');
  const email = r.quiz[3].campos[1].valor;
  assert.match(email, /^[a-z]+@exemplo\.com$/); // domínio reservado pra exemplo (RFC 2606)
  // determinístico (o mesmo vídeo em qualquer máquina)
  assert.deepEqual(roteiroMapa('2026-12-20', { tipo: 'numero', valor: 7 }), r);
});

test('o quiz do vídeo é o mesmo da home (perguntas, opções e botão)', () => {
  const home = readFileSync(new URL('../app/page.js', import.meta.url), 'utf8');
  const r = roteiroMapa('2026-12-27', { tipo: 'signo', valor: 'Leão' });
  for (const q of r.quiz) assert.ok(home.includes(q.pergunta), `pergunta fora da home: ${q.pergunta}`);
  for (const op of [...QUIZ_AREAS, ...QUIZ_PADROES]) assert.ok(home.includes(`'${op}'`), `opção fora da home: ${op}`);
  assert.ok(home.includes(r.quiz[3].botao));
  assert.ok(home.includes(r.quiz[2].semHora));
  assert.ok(home.includes(r.quiz[3].campos[0].rotulo));
});

test('tudo que aparece na tela e na legenda passa nas regras da marca (6 semanas, todos os números e signos)', () => {
  for (const d of DOMINGOS) {
    for (const item of [...NUMEROS.map((valor) => ({ tipo: 'numero', valor })), ...SIGNOS.map((valor) => ({ tipo: 'signo', valor }))]) {
      const r = roteiroMapa(d, item);
      for (const t of textosDoRoteiro(r)) assert.deepEqual(problemas(t), [], `${d} ${codigoDoItem(item)}: "${t}"`);
      const legenda = montarLegenda(legendaMapa(r, { mapasFeitos: 1789 }));
      assert.deepEqual(problemas(legenda), [], `${d} ${codigoDoItem(item)}: legenda`);
    }
  }
});

test('gancho nomeia o número ou o signo; fecho é a chamada da marca', () => {
  assert.deepEqual(ganchoDoMapa({ tipo: 'numero', valor: 11 }), ['Número de vida 11?', 'Olha como fica um mapa assim por dentro.']);
  assert.equal(ganchoDoMapa({ tipo: 'signo', valor: 'Peixes' })[0], 'É de Peixes?');
  assert.equal(FECHO_MAPA, 'Seu mapa é grátis: link na bio.');
  const r = roteiroMapa('2026-12-20', { tipo: 'numero', valor: 4 });
  assert.match(r.resultado.linha, /Número 4/);
  assert.equal(r.revela.length, 3);
  assert.deepEqual(r.revela.map((s) => s.rotulo), ['Ponto cego', 'Padrão no amor', 'Mapa do dinheiro']);
});

test('linha do tempo: uma cena por vez, etiqueta de perfil fictício do quiz ao Manual, 15s', () => {
  assert.equal(DURACAO_MAPA, 15);
  assert.equal(TEMPOS_MAPA.fecho[1], 15);
  const r = roteiroMapa('2026-12-20', { tipo: 'numero', valor: 7 });
  const cena = (t) => cenaMapa(r, t);
  const visiveis = (c) => ['gancho', 'carregando', 'resultado', 'revela', 'fecho'].filter((k) => c[k] > 0).concat(c.quiz.opacidade > 0 ? ['quiz'] : []);
  assert.deepEqual(visiveis(cena(1)), ['gancho']);
  assert.deepEqual(visiveis(cena(5)), ['quiz']);
  assert.deepEqual(visiveis(cena(7.8)), ['carregando']);
  assert.deepEqual(visiveis(cena(9.5)), ['resultado']);
  assert.deepEqual(visiveis(cena(12)), ['revela']);
  assert.deepEqual(visiveis(cena(14.9)), ['fecho']);
  assert.equal(cena(1).etiqueta, 0);
  assert.equal(cena(5).etiqueta, 1);
  assert.equal(cena(12).etiqueta, 1);
  assert.equal(cena(14.9).etiqueta, 0);
  // o quiz anda pelas 4 etapas; a data é digitada aos poucos; o botão é tocado na 4ª
  assert.deepEqual([3.2, 4.4, 5.6, 6.8].map((t) => cena(t).quiz.etapa), [1, 2, 3, 4]);
  const data = r.quiz[2].campos[0].valor;
  assert.ok(cena(5.5).quiz.campos[0] > 0 && cena(5.5).quiz.campos[0] < data.length);
  assert.equal(cena(5.9).quiz.campos[0], data.length);
  assert.ok(cena(7.4).quiz.botao > 0);
  // mesmo t = mesmo quadro
  assert.deepEqual(cena(6.123), cena(6.123));
});

test('prova social: contagem real arredondada pra baixo na centena; sem número (ou < 100), a frase some', () => {
  assert.equal(textoMapasFeitos(1789), 'Mais de 1.700 mapas já foram feitos no site.');
  assert.equal(textoMapasFeitos(1700), 'Mais de 1.700 mapas já foram feitos no site.');
  assert.equal(textoMapasFeitos(12345), 'Mais de 12.300 mapas já foram feitos no site.');
  assert.equal(textoMapasFeitos(99), null);
  assert.equal(textoMapasFeitos(null), null);
  const r = roteiroMapa('2026-12-20', { tipo: 'numero', valor: 7 });
  assert.ok(legendaMapa(r, { mapasFeitos: 1789 }).texto.includes('Mais de 1.700 mapas já foram feitos no site.'));
  assert.ok(!legendaMapa(r).texto.some((t) => /mapas já foram feitos/.test(t)));
  // fecho = a frase do tema + "Comenta MAPA…" (com o bot) ou "Link na bio." (montarLegenda)
  assert.equal(legendaMapa(r).chamada, 'Quer ver o seu mapa por dentro?');
  assert.ok(montarLegenda(legendaMapa(r), { respostas: true }).includes('Quer ver o seu mapa por dentro? Comenta MAPA que a gente te manda o link.'));
  assert.ok(legendaMapa(r).hashtags.length >= 3 && legendaMapa(r).hashtags.length <= 5);
  assert.ok(legendaMapa(r).texto.some((t) => /fictício/.test(t)));
});

test('legenda do TikTok do mapa: "link no perfil", até 5 hashtags, regras da marca; o item novo refaz a guardada', () => {
  assert.equal(formatoPrevistoDoVideo('mapa', {}), 'mapa');
  for (const d of DOMINGOS.slice(0, 2)) {
    for (const item of [{ tipo: 'numero', valor: 9 }, { tipo: 'signo', valor: 'Libra' }]) {
      const legenda = legendaMapa(roteiroMapa(d, item), { mapasFeitos: 1789 });
      const t = legendaTikTokVideo({ data: d, formato: 'mapa', fontes: { mapa: { item: codigoDoItem(item), legenda } } });
      assert.deepEqual(problemasDaLegendaTikTok(t), [], t);
      assert.match(t, /link no perfil/i);
      assert.doesNotMatch(t, /link na bio|comenta mapa/i);
      assert.ok((t.match(/#[a-z0-9]+/g) || []).length <= MAX_HASHTAGS_TIKTOK);
      assert.match(t, /Mais de 1\.700 mapas/);
    }
  }
  // sem a legenda pronta: null (não inventa)
  assert.equal(legendaTikTokVideo({ data: '2026-12-20', formato: 'mapa', fontes: {} }), null);

  const conteudo = { legenda: { gancho: 'Gancho do carrossel.', texto: ['Linha.'], hashtags: ['#tema'] } };
  const fontesDe = (item) => ({ mapa: { item: codigoDoItem(item), legenda: legendaMapa(roteiroMapa('2026-12-20', item)) } });
  const a = legendasTikTokDoDia({ data: '2026-12-20', conteudo, tema: 'semana', formatoPrevisto: 'mapa', fontes: fontesDe({ tipo: 'numero', valor: 7 }) }).legendas;
  assert.match(a.video.mapa, /^Número de vida 7\?/);
  assert.equal(a.mapa_item, 'numero:7');
  // guardada com o mesmo item: não muda
  assert.equal(legendasTikTokDoDia({ data: '2026-12-20', conteudo, tema: 'semana', formatoPrevisto: 'mapa', fontes: fontesDe({ tipo: 'numero', valor: 7 }), guardadas: a }).mudou, false);
  // o item mudou (dia da série gerado depois): refaz só a do mapa
  const b = legendasTikTokDoDia({ data: '2026-12-20', conteudo, tema: 'semana', formatoPrevisto: 'mapa', fontes: fontesDe({ tipo: 'signo', valor: 'Câncer' }), guardadas: a });
  assert.equal(b.mudou, true);
  assert.match(b.legendas.video.mapa, /^É de Câncer\?/);
  assert.equal(b.legendas.carrossel, a.carrossel);
});
