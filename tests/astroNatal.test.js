// Júpiter, Saturno e aspectos do mapa natal na pergunta da IA do Manual
// (lib/astroNatal.js, dez/2026, Fase 1 item 2).

import test from 'node:test';
import assert from 'node:assert/strict';
import { longitudesNoInstante } from '../lib/calculos.js';
import {
  astroNatal, aspectoEntre, separacao, blocoAstroParaIA, FOCO_ASTRO,
  JUPITER_SIGNO, SATURNO_SIGNO, ASPECTO_TEXTO, ASPECTOS, PARES,
} from '../lib/astroNatal.js';
import { astroDaLinha } from '../lib/manualCruzadoServidor.js';
import { acharContrastes, problemasDeEstiloManual } from '../lib/manualEstilo.js';
import * as ia from '../lib/ia.js';
import * as mg from '../lib/manualgenerator.js';

// Gabarito do PyEphem 4.2.1 (longitude eclíptica de data, graus). Instante em UTC.
const GABARITO = [
  ['1944-03-15', 10.0, { sol: 354.714, lua: 235.467, venus: 327.92, marte: 83.716, jupiter: 138.3, saturno: 80.215 }],
  ['1952-08-01', 3.5, { sol: 128.819, lua: 244.516, venus: 139.097, marte: 225.529, jupiter: 48.515, saturno: 190.312 }],
  ['1961-11-23', 22.25, { sol: 241.404, lua: 80.21, venus: 225.912, marte: 247.233, jupiter: 302.918, saturno: 295.811 }],
  ['1968-02-29', 15.0, { sol: 340.106, lua: 355.719, venus: 311.602, marte: 9.527, jupiter: 149.676, saturno: 11.037 }],
  ['1975-07-04', 6.75, { sol: 101.694, lua: 40.743, venus: 146.013, marte: 32.214, jupiter: 22.013, saturno: 111.037 }],
  ['1983-10-10', 18.5, { sol: 196.89, lua: 252.099, venus: 153.297, marte: 156.671, jupiter: 248.339, saturno: 214.803 }],
  ['1990-01-01', 0.5, { sol: 280.328, lua: 326.833, venus: 306.281, marte: 249.665, jupiter: 95.204, saturno: 285.603 }],
  ['1994-12-21', 9.4167, { sol: 269.283, lua: 126.348, venus: 224.858, marte: 151.708, jupiter: 242.554, saturno: 337.181 }],
  ['1999-08-11', 11.0, { sol: 138.356, lua: 138.274, venus: 152.166, marte: 226.848, jupiter: 34.683, saturno: 46.88 }],
  ['2003-05-30', 20.0, { sol: 69.007, lua: 65.193, venus: 47.465, marte: 321.894, jupiter: 132.613, saturno: 89.478 }],
  ['2008-09-16', 14.25, { sol: 174.081, lua: 9.597, venus: 200.801, marte: 198.253, jupiter: 282.641, saturno: 163.492 }],
  ['2014-04-02', 23.75, { sol: 13.154, lua: 53.524, venus: 326.979, marte: 201.146, jupiter: 101.637, saturno: 232.513 }],
];

test('longitudesNoInstante bate com o PyEphem (erro < 0,1°)', () => {
  for (const [data, h, esperado] of GABARITO) {
    const L = longitudesNoInstante(data, h);
    for (const [corpo, lon] of Object.entries(esperado)) {
      assert.ok(separacao(L[corpo], lon) < 0.1, `${data} ${h}h ${corpo}: ${L[corpo].toFixed(3)} × ${lon}`);
    }
  }
  assert.equal(longitudesNoInstante('', 12), null);
  assert.equal(longitudesNoInstante('1990-01-01', NaN), null);
});

test('aspectoEntre: orbe padrão (8°, 6° no sextil), sem sobreposição', () => {
  assert.equal(aspectoEntre(10, 18).tipo, 'conjunção');
  assert.equal(aspectoEntre(10, 18.2), null);
  assert.equal(aspectoEntre(0, 66).tipo, 'sextil');
  assert.equal(aspectoEntre(0, 66.5), null);
  assert.equal(aspectoEntre(0, 82).tipo, 'quadratura');
  assert.equal(aspectoEntre(350, 82).tipo, 'quadratura'); // passa pelo 0°
  assert.equal(aspectoEntre(0, 128).tipo, 'trígono');
  assert.equal(aspectoEntre(0, 172).tipo, 'oposição');
  assert.equal(aspectoEntre(0, 140), null);
  assert.ok(Math.abs(aspectoEntre(0, 93).orbe - 3) < 1e-9);
  for (let i = 0; i < ASPECTOS.length - 1; i++) {
    const a = ASPECTOS[i], b = ASPECTOS[i + 1];
    assert.ok(a.angulo + a.orbe < b.angulo - b.orbe, `${a.tipo} × ${b.tipo}`);
  }
});

test('com hora: aspectos do gabarito (eclipse de 11/08/1999, sextis, conjunção de Vênus e Marte)', () => {
  // 1999-08-11 11h UTC = 8h em Brasília (−3): Sol e Lua colados.
  const eclipse = astroNatal({ dataNascimento: '1999-08-11', hora: '08:00', utcOffset: -3 });
  assert.deepEqual(eclipse.aspectos.find((a) => a.par === 'sol-lua'), { par: 'sol-lua', nome: 'Sol e Lua', tipo: 'conjunção', orbe: 0, texto: ASPECTO_TEXTO['sol-lua']['conjunção'] });
  assert.equal(eclipse.jupiter.signo, 'Touro');
  assert.equal(eclipse.saturno.signo, 'Touro');

  const venusMarte = astroNatal({ dataNascimento: '1983-10-10', hora: '15:30', utcOffset: -3 });
  assert.equal(venusMarte.aspectos.find((a) => a.par === 'venus-marte')?.tipo, 'conjunção');

  const sextis = astroNatal({ dataNascimento: '1968-02-29', hora: '12:00', utcOffset: -3 });
  assert.equal(sextis.aspectos.find((a) => a.par === 'venus-marte')?.tipo, 'sextil');
  assert.equal(sextis.aspectos.find((a) => a.par === 'venus-marte')?.orbe, 2);

  // Mariana (perfil de teste do Manual): 21/12/1994 7h25 em −2, sem nenhum dos 3 aspectos.
  const mariana = astroNatal({ dataNascimento: '1994-12-21', hora: '07:25', utcOffset: -2 });
  assert.equal(mariana.temHora, true);
  assert.equal(mariana.jupiter.signo, 'Sagitário');
  assert.equal(mariana.saturno.signo, 'Peixes');
  assert.deepEqual(mariana.aspectos, []);
});

test('o offset conta: sem utcOffset com hora, usa −3 (igual ao Human Design)', () => {
  const semOffset = astroNatal({ dataNascimento: '1999-08-11', hora: '08:00' });
  const com3 = astroNatal({ dataNascimento: '1999-08-11', hora: '08:00', utcOffset: -3 });
  assert.deepEqual(semOffset, com3);
});

test('sem hora: só entra o que vale em todas as horas do dia, nos fusos do Brasil', () => {
  let comSolLua = 0;
  for (let i = 0; i < 400; i++) {
    const data = new Date(Date.UTC(1950, 0, 1) + i * 23.7 * 86400000).toISOString().slice(0, 10);
    const sem = astroNatal({ dataNascimento: data });
    assert.equal(sem.temHora, false);
    if (sem.aspectos.some((a) => a.par === 'sol-lua')) comSolLua++;
    for (const offset of [-2, -3, -4, -5]) {
      for (let h = 0; h < 24; h += 1) {
        const hora = `${String(h).padStart(2, '0')}:30`;
        const com = astroNatal({ dataNascimento: data, hora, utcOffset: offset });
        if (sem.jupiter) assert.equal(com.jupiter.signo, sem.jupiter.signo, `${data} ${hora} ${offset} Júpiter`);
        if (sem.saturno) assert.equal(com.saturno.signo, sem.saturno.signo, `${data} ${hora} ${offset} Saturno`);
        for (const a of sem.aspectos) {
          assert.equal(a.orbe, null);
          assert.equal(com.aspectos.find((x) => x.par === a.par)?.tipo, a.tipo, `${data} ${hora} ${offset} ${a.par}`);
        }
      }
    }
  }
  // A Lua anda ~13° por dia: Sol e Lua quase nunca valem o dia inteiro.
  assert.ok(comSolLua < 40, `Sol e Lua sem hora em ${comSolLua} de 400`);
});

test('dados inválidos = null', () => {
  assert.equal(astroNatal({ dataNascimento: '' }), null);
  assert.equal(astroNatal({ dataNascimento: '21/12/1994' }), null);
  assert.equal(astroNatal({}), null);
  // hora inválida = trata como sem hora
  assert.equal(astroNatal({ dataNascimento: '1994-12-21', hora: '99:00' }).temHora, false);
});

test('textos: 12 signos de Júpiter e de Saturno, 15 aspectos, nas regras do Manual', () => {
  const signos = ['Áries', 'Touro', 'Gêmeos', 'Câncer', 'Leão', 'Virgem', 'Libra', 'Escorpião', 'Sagitário', 'Capricórnio', 'Aquário', 'Peixes'];
  assert.deepEqual(Object.keys(JUPITER_SIGNO), signos);
  assert.deepEqual(Object.keys(SATURNO_SIGNO), signos);
  for (const p of PARES) assert.deepEqual(Object.keys(ASPECTO_TEXTO[p.par]), ASPECTOS.map((a) => a.tipo), p.par);
  const textos = [...Object.values(JUPITER_SIGNO), ...Object.values(SATURNO_SIGNO), ...Object.values(ASPECTO_TEXTO).flatMap(Object.values)];
  assert.equal(textos.length, 39);
  for (const t of textos) {
    assert.deepEqual(problemasDeEstiloManual(t), [], t);
    assert.deepEqual(acharContrastes(t), [], t);
    assert.doesNotMatch(t, /[—–]/, t);
    assert.ok(t.split(/\s+/).length <= 40, `curto: ${t}`);
  }
});

const ASTRO_CHEIO = {
  temHora: true,
  jupiter: { signo: 'Leão', texto: JUPITER_SIGNO['Leão'] },
  saturno: { signo: 'Virgem', texto: SATURNO_SIGNO['Virgem'] },
  aspectos: PARES.map((p) => ({ par: p.par, nome: p.nome, tipo: 'quadratura', orbe: 3, texto: ASPECTO_TEXTO[p.par].quadratura })),
};

test('blocoAstroParaIA: linhas, regra de nome por seção, nada sem dados', () => {
  assert.equal(blocoAstroParaIA(null, 'amor'), '');
  assert.equal(blocoAstroParaIA(ASTRO_CHEIO, 'seuAno'), '');
  assert.equal(blocoAstroParaIA({ temHora: false, jupiter: null, saturno: null, aspectos: [] }, 'amor'), '');

  const b = blocoAstroParaIA(ASTRO_CHEIO, 'amor');
  assert.match(b, /Júpiter em Leão, onde a vida se expande: /);
  assert.match(b, /Saturno em Virgem, onde a vida cobra maturidade: /);
  assert.match(b, /Vênus e Marte em quadratura \(orbe de 3°\): /);
  assert.match(b, /COMO USAR NESTA SEÇÃO: Se houver aspecto entre Vênus e Marte, ele é o centro aqui/);
  assert.match(b, /Não cite planeta nem aspecto pelo nome/);
  assert.doesNotMatch(b, /REGRA DE CITAÇÃO/);

  for (const secao of ['diagnostico', 'leitura']) {
    const c = blocoAstroParaIA(ASTRO_CHEIO, secao);
    assert.match(c, /também valem como fonte na REGRA DE CITAÇÃO/, secao);
    // O exemplo de citação usa a posição real (Saturno em Virgem, Sol e Lua em quadratura).
    assert.match(c, /\(ex\.: "o seu Saturno em Virgem", "o seu Sol em quadratura com a Lua"\)/, secao);
    assert.doesNotMatch(c, /Não cite planeta/, secao);
  }

  const soJupiter = blocoAstroParaIA({ temHora: true, jupiter: ASTRO_CHEIO.jupiter, saturno: null, aspectos: [] }, 'leitura');
  assert.match(soJupiter, /\(ex\.: "o seu Júpiter em Leão"\)/);
  assert.doesNotMatch(soJupiter, /Saturno em/);

  const semHora = blocoAstroParaIA({ temHora: false, jupiter: ASTRO_CHEIO.jupiter, saturno: null, aspectos: [] }, 'dinheiro');
  assert.match(semHora, /Sem a hora de nascimento: aqui só entra o que vale pro dia inteiro/);
  assert.match(semHora, /Nenhum aspecto principal/);
  assert.doesNotMatch(semHora, /orbe de/);

  for (const secao of Object.keys(FOCO_ASTRO)) {
    const t = blocoAstroParaIA(ASTRO_CHEIO, secao);
    assert.ok(t.length > 0, secao);
    assert.deepEqual(acharContrastes(t), [], secao);
    assert.deepEqual(problemasDeEstiloManual(t), [], secao);
    assert.doesNotMatch(t, /[—–]/, secao);
  }
});

test('astroDaLinha: a linha da análise, com o offset salvo ou −3; erro = null', () => {
  const linha = { data_nascimento: '1999-08-11', hora_nascimento: '08:00:00', utc_offset_nascimento: -3 };
  assert.deepEqual(astroDaLinha(linha), astroNatal({ dataNascimento: '1999-08-11', hora: '08:00', utcOffset: -3 }));
  assert.deepEqual(astroDaLinha({ ...linha, utc_offset_nascimento: null }), astroNatal({ dataNascimento: '1999-08-11', hora: '08:00', utcOffset: -3 }));
  assert.equal(astroDaLinha({ data_nascimento: '1985-06-12', hora_nascimento: null }).temHora, false);
  assert.equal(astroDaLinha({}), null);
  assert.equal(astroDaLinha(null), null);
});

// ── Nas perguntas da IA ──────────────────────────────────────────────────────

async function capturarPergunta(fn) {
  const antes = { fetch: globalThis.fetch, key: process.env.ANTHROPIC_API_KEY };
  let corpo = null;
  process.env.ANTHROPIC_API_KEY = 'teste';
  globalThis.fetch = async (_url, opc) => {
    corpo = JSON.parse(opc.body);
    return { ok: true, json: async () => ({ content: [{ text: '{}' }] }) };
  };
  try { await fn(); } finally {
    globalThis.fetch = antes.fetch;
    if (antes.key === undefined) delete process.env.ANTHROPIC_API_KEY; else process.env.ANTHROPIC_API_KEY = antes.key;
  }
  return corpo?.messages?.[0]?.content || '';
}

const LINHA = {
  id: 'x', nome: 'Rafael Lima', data_nascimento: '1985-06-12', hora_nascimento: null, longitude: -43.2,
  signo: 'Gêmeos', numero_vida: 5, ano_pessoal: 9, numero_alma: 3, numero_expressao: 8,
  signo_lua: 'Libra', signo_venus: 'Touro', signo_marte: 'Gêmeos', signo_mercurio: 'Gêmeos', signo_nodo: 'Touro',
  objetivo_principal: 'Dinheiro e Abundância', relacao_status: 'Casado', trabalho_status: 'CLT',
  __resumoAnterior: '', __astro: ASTRO_CHEIO,
};

const SECOES = {
  sintese: () => ia.gerarSinteseIA(mg.buildMapaCtx(LINHA)),
  diagnostico: () => ia.gerarDiagnosticoIA(mg.buildDiagnosticoCtx(LINHA)),
  tipoPessoa: () => ia.gerarTipoPessoaIA(mg.buildTipoPessoaCtx(LINHA)),
  arquetipos: () => ia.gerarArquetiposIA(mg.buildArquetiposCtx(LINHA)),
  amor: () => ia.gerarAmorIA(mg.buildAmorCtx(LINHA)),
  objetivo: () => ia.gerarObjetivoIA(mg.buildObjetivoCtx(LINHA)),
  leitura: () => ia.gerarLeituraIA(mg.buildLeituraCtx(LINHA)),
  plano7: () => ia.gerarPlano7IA(mg.buildPlano7Ctx(LINHA)),
  pontoCego: () => ia.gerarPontoCegoIA(mg.buildPontoCegoCtx(LINHA)),
  bloqueios: () => ia.gerarBloqueiosIA(mg.buildBloqueiosCtx(LINHA)),
  dinheiro: () => ia.gerarDinheiroIA(mg.buildDinheiroCtx(LINHA)),
  rituais: () => ia.gerarRituaisIA(mg.buildRituaisCtx(LINHA)),
  calendario: () => ia.gerarCalendarioIA(mg.buildCalendarioCtx(LINHA)),
  fechamento: () => ia.gerarFechamentoIA(mg.buildFechamentoCtx(LINHA)),
};

test('as 14 seções do Manual recebem o bloco com o foco delas; sem __astro, a pergunta fica como antes', async () => {
  assert.deepEqual(Object.keys(SECOES).sort(), Object.keys(FOCO_ASTRO).sort());
  for (const [secao, chamar] of Object.entries(SECOES)) {
    const user = await capturarPergunta(chamar);
    assert.ok(user.endsWith(blocoAstroParaIA(ASTRO_CHEIO, secao)), `${secao}: bloco no fim da pergunta`);
    assert.ok(user.includes(FOCO_ASTRO[secao].foco), secao);
  }
  const semAstro = { ...LINHA, __astro: undefined };
  const user = await capturarPergunta(() => ia.gerarAmorIA(mg.buildAmorCtx(semAstro)));
  assert.doesNotMatch(user, /JÚPITER, SATURNO E ASPECTOS/);
});

test('a prévia, a carta do dia e o "Seu <ano>" não recebem o bloco', async () => {
  const preview = await capturarPergunta(() => ia.gerarPreviewIA({ signo: 'Gêmeos', signoLua: 'Libra', signoVenus: 'Touro', signoMarte: 'Gêmeos', numN: 5 }));
  assert.doesNotMatch(preview, /JÚPITER, SATURNO/);
  const fonte = (await import('node:fs')).readFileSync(new URL('../lib/ia.js', import.meta.url), 'utf8');
  assert.equal((fonte.match(/blocoAstroParaIA\(ctx\.astro, '/g) || []).length, 14);
});
