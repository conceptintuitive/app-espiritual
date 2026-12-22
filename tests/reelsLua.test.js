// Testes do Reels "Lua Cheia/Nova" (lib/reelsLua.js) — `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  roteiroLua, luaCheiaOuNovaHoje, luaPodeAssumir, luaDeHojeAssumeOReels, cenaLua, legendaLua, hashtagsLua,
  REACAO_GENERICA, FALA_A_LINGUA, ORDEM_ELEMENTOS, DURACAO_LUA, TEMPOS_LUA, FECHO_LUA,
} from '../lib/reelsLua.js';
import { problemasDoPostSocial } from '../lib/socialEditorial.js';
import { DIAS_REMOTION } from '../lib/reelsInterativo.js';
import { FIM_ANIMAL_CHINES } from '../lib/reelsRemotion.js';

// Datas reais (rodadas com lib/social.js#luaDoDia, não inventadas):
//   2026-12-08 Lua Nova   Sagitário  (terça,  dia 2 — não é dia de Remotion)
//   2026-12-23 Lua Cheia  Câncer    (quarta, dia 3 — Remotion, dentro da série do Ano Pessoal: PROTEGIDA)
//   2027-01-22 Lua Cheia  Leão      (sexta,  dia 5 — Remotion, dentro da série do Animal Chinês: PROTEGIDA)
//   2027-02-06 Lua Nova   Aquário   (sábado, dia 6 — não é dia de Remotion)
//   2027-02-20 Lua Cheia  Virgem    (sábado, dia 6 — não é dia de Remotion)
//   2027-06-04 Lua Nova   Gêmeos    (sexta,  dia 5 — Remotion, mas bem depois de FIM_ANIMAL_CHINES: LIVRE)

test('roteiroLua: null fora do dia exato de Lua Cheia/Nova (Crescente/Minguante e dias comuns)', () => {
  assert.equal(roteiroLua('2026-12-15'), null); // nem perto de uma fase principal
  assert.equal(luaCheiaOuNovaHoje('2026-12-15'), false);
});

test('roteiroLua: Lua Cheia em Câncer (Água) — Água recebe "fala a sua língua", os outros 3 genéricos em cadeia', () => {
  const r = roteiroLua('2026-12-23');
  assert.equal(r.fase, 'Cheia');
  assert.equal(r.signo, 'Câncer');
  assert.equal(r.elementoEspecial, 'Água');
  assert.equal(r.titulo, 'Lua Cheia em Câncer');
  assert.deepEqual(r.elementos.map((e) => e.elemento), ORDEM_ELEMENTOS);
  assert.equal(r.elementos[0].texto, `é hora de ${REACAO_GENERICA.Cheia.Fogo}.`); // Fogo: 1º genérico
  assert.equal(r.elementos[1].texto, `de ${REACAO_GENERICA.Cheia.Terra}.`);
  assert.equal(r.elementos[2].texto, `de ${REACAO_GENERICA.Cheia.Ar}.`);
  assert.equal(r.elementos[3].texto, FALA_A_LINGUA.Cheia.Água); // especial, frase inteira
  assert.equal(r.fecho, FECHO_LUA);
});

test('roteiroLua: Lua Cheia em Leão (Fogo) — Fogo é o especial, Terra vira o 1º genérico ("é hora de")', () => {
  const r = roteiroLua('2027-01-22');
  assert.equal(r.fase, 'Cheia');
  assert.equal(r.signo, 'Leão');
  assert.equal(r.elementoEspecial, 'Fogo');
  assert.equal(r.elementos[0].texto, FALA_A_LINGUA.Cheia.Fogo);
  assert.equal(r.elementos[1].texto, `é hora de ${REACAO_GENERICA.Cheia.Terra}.`, 'Fogo era especial, então Terra herda o "é hora de" (não fica órfão o "de" sem antecedente)');
  assert.equal(r.elementos[2].texto, `de ${REACAO_GENERICA.Cheia.Ar}.`);
  assert.equal(r.elementos[3].texto, `de ${REACAO_GENERICA.Cheia.Água}.`);
});

test('roteiroLua: Lua Nova em Aquário (Ar) e Lua Cheia em Virgem (Terra) — os outros 2 elementos especiais, nos dois lados do sábado', () => {
  const nova = roteiroLua('2027-02-06');
  assert.equal(nova.fase, 'Nova');
  assert.equal(nova.elementoEspecial, 'Ar');
  assert.equal(nova.elementos.find((e) => e.elemento === 'Ar').texto, FALA_A_LINGUA.Nova.Ar);

  const cheia = roteiroLua('2027-02-20');
  assert.equal(cheia.fase, 'Cheia');
  assert.equal(cheia.elementoEspecial, 'Terra');
  assert.equal(cheia.elementos.find((e) => e.elemento === 'Terra').texto, FALA_A_LINGUA.Cheia.Terra);
});

test('luaPodeAssumir: protegida numa quarta/sexta de série (Ano Pessoal e Animal Chinês), livre fora disso', () => {
  assert.equal(luaPodeAssumir('2026-12-23'), false, 'quarta, dentro da série do Ano Pessoal');
  assert.equal(luaPodeAssumir('2027-01-22'), false, 'sexta, dentro da série do Animal Chinês (antes de 15/02)');
  assert.equal(luaPodeAssumir(FIM_ANIMAL_CHINES), true, 'o próprio dia do fim da janela já não está mais protegido');
  // uma quarta/sexta BEM depois da série (rodízio fixo anjo/compatibilidade/signo_numero): livre
  assert.equal(luaPodeAssumir('2027-06-04'), true, 'sexta, bem depois de FIM_ANIMAL_CHINES');
  // qualquer dia que não é de Remotion: sempre livre, mesmo durante a janela das séries
  assert.equal(luaPodeAssumir('2026-12-08'), true, 'terça não é dia de Remotion');
  assert.ok(!DIAS_REMOTION.includes(new Date('2026-12-08T12:00:00Z').getUTCDay()));
});

test('luaDeHojeAssumeOReels: combina o dia exato de Cheia/Nova com a proteção da série', () => {
  // 2026-12-23 é Lua Cheia de verdade, mas cai numa quarta protegida: não assume
  assert.equal(luaDeHojeAssumeOReels('2026-12-23'), false);
  // 2027-02-06 é Lua Nova de verdade e não é dia de Remotion: assume
  assert.equal(luaDeHojeAssumeOReels('2027-02-06'), true);
  // dia comum, sem Lua Cheia/Nova: não assume, mesmo fora de qualquer proteção
  assert.equal(luaDeHojeAssumeOReels('2026-12-15'), false);
});

test('cenaLua: título na entrada, 4 elementos em sequência de 2,5s, fecho no final', () => {
  assert.equal(DURACAO_LUA, 14);
  assert.deepEqual(TEMPOS_LUA.elementos, [2, 12]);
  const c0 = cenaLua(0.1);
  assert.ok(c0.titulo > 0);
  assert.equal(c0.indice, -1);
  const c1 = cenaLua(2.2); // começo do Fogo
  assert.equal(c1.indice, 0);
  const c2 = cenaLua(4.6); // começo da Terra (2 + 2,5)
  assert.equal(c2.indice, 1);
  const cFim = cenaLua(13.5);
  assert.ok(cFim.fecho > 0);
});

test('legendaLua/hashtagsLua: gancho é o título, fecho é FECHO_LUA, hashtag do elemento especial', () => {
  const r = roteiroLua('2026-12-23'); // Água
  const l = legendaLua(r);
  assert.equal(l.gancho, r.titulo);
  assert.ok(l.texto.includes(r.fecho));
  assert.equal(l.chamada, null);
  const tags = hashtagsLua(r);
  assert.ok(tags.includes('#signosdeagua'));
  assert.equal(tags.length, 4);
});

test('todos os textos (16 linhas autoradas + título + fecho, nos 2 fases × 4 elementos) passam nos detectores da marca', () => {
  const datasPorElemento = {
    Água: '2026-12-23', Fogo: '2027-01-22', Ar: '2027-02-06', Terra: '2027-02-20',
  };
  for (const [elemento, data] of Object.entries(datasPorElemento)) {
    const r = roteiroLua(data);
    assert.equal(r.elementoEspecial, elemento);
    for (const e of r.elementos) {
      const problemas = problemasDoPostSocial(e.texto);
      assert.deepEqual(problemas, [], `${elemento} em ${data}: "${e.texto}" → ${JSON.stringify(problemas)}`);
    }
    assert.deepEqual(problemasDoPostSocial(r.titulo), []);
  }
  assert.deepEqual(problemasDoPostSocial(FECHO_LUA), []);
  // sem travessão em nenhuma das 16 linhas autoradas (checagem extra, direta)
  for (const fase of ['Cheia', 'Nova']) {
    for (const elemento of ORDEM_ELEMENTOS) {
      assert.doesNotMatch(REACAO_GENERICA[fase][elemento], /—/);
      assert.doesNotMatch(FALA_A_LINGUA[fase][elemento], /—/);
      assert.doesNotMatch(FALA_A_LINGUA[fase][elemento], /afoga|se perder|se afunda/i);
    }
  }
});
