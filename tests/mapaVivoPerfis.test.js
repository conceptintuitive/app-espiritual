// Testes do setup dos 8 perfis do Reels "Mapa ao vivo" (lib/mapaVivoPerfis.js).
// Foco do fix de dez/2026 (504 no Vercel Hobby, em 2 rodadas):
// 1ª rodada — 1 perfil por chamada, reaproveitamento por e-mail em vez de
// duplicar, geração só do que falta, e o id só entra na tabela de perfis
// quando as 6 seções de IA estão completas.
// 2ª rodada — dentro de 1 perfil, no máximo 3 seções por chamada, cada uma
// persistindo sozinha (update individual) assim que termina, numa corrida
// contra um timer (`limiteMs`) pra nunca estourar o limite real do Hobby
// mesmo com alguma seção lenta.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  avancarSetupMapaVivo, gerarOuCompletarPerfil, secoesFaltantes, perfilCompleto,
  SECOES_IA_MAPA_VIVO, PERFIS_MAPA_VIVO, TABELA_PERFIS_MAPA_VIVO, LIMITE_SECOES_POR_CHAMADA,
} from '../lib/mapaVivoPerfis.js';

// ── Supabase falso, só o que esta lib usa (select/eq/order/limit, insert+single, update) ──
class FakeQuery {
  constructor(table, db) { this.table = table; this.db = db; this.filtros = []; this._limit = null; }
  select() { return this; }
  eq(col, val) { this.filtros.push((r) => r[col] === val); return this; }
  order() { return this; }
  limit(n) { this._limit = n; return this; }
  single() { this._single = true; return this; }
  insert(row) { this._op = 'insert'; this._row = row; return this; }
  update(vals) { this._op = 'update'; this._vals = vals; return this; }
  then(ok, falha) { return this._exec().then(ok, falha); }
  async _exec() {
    const tab = this.db[this.table] || (this.db[this.table] = []);
    if (this._op === 'insert') {
      const novo = { id: `id-${(this.db.__seq = (this.db.__seq || 0) + 1)}`, ...this._row };
      tab.push(novo);
      return this._single ? { data: { id: novo.id }, error: null } : { data: [novo], error: null };
    }
    let achados = tab.filter((r) => this.filtros.every((f) => f(r)));
    if (this._op === 'update') {
      achados.forEach((r) => Object.assign(r, this._vals));
      return { data: achados, error: null };
    }
    if (this._limit != null) achados = achados.slice(0, this._limit);
    return { data: achados, error: null };
  }
}
const fakeSupabase = (db) => ({ from: (t) => new FakeQuery(t, db) });
const novoDb = () => ({ analises: [], [TABELA_PERFIS_MAPA_VIVO]: [] });

// Geradores falsos (sem IA de verdade, sem precisar mockar a Anthropic):
// cada seção devolve uma string "pronta" marcada com o campo e o perfil `k`.
const geradoresOk = () => Object.fromEntries(SECOES_IA_MAPA_VIVO.map((campo) => [campo, async () => `"${campo}-ok"`]));
// Geradores onde 1 seção específica sempre falha (simula a IA fora do ar pra ela, devolvendo vazio).
const geradoresComFalha = (campoQueFalha) => {
  const g = geradoresOk();
  g[campoQueFalha] = async () => null; // devolve vazio, como chamarClaude() sem ANTHROPIC_API_KEY
  return g;
};

test('avancarSetupMapaVivo: 1 chamada com &apply=1 gera no máximo 3 seções e pede pra chamar de novo', async () => {
  const db = novoDb();
  const sb = fakeSupabase(db);
  const r = await avancarSetupMapaVivo(sb, { apply: true, geradores: geradoresOk() });

  assert.equal(r.incompleto, true);
  assert.equal(r.perfil, 1);
  assert.equal(r.secoes_prontas, LIMITE_SECOES_POR_CHAMADA);
  assert.equal(r.secoes_total, SECOES_IA_MAPA_VIVO.length);
  assert.equal(r.faltam_secoes.length, SECOES_IA_MAPA_VIVO.length - LIMITE_SECOES_POR_CHAMADA);
  assert.match(r.mensagem, /3 de 6 seções/i);
  assert.match(r.mensagem, /chame de novo/i);
  assert.equal(db.analises.length, 1);
  assert.equal(db.analises[0].email, 'mapavivo1@exemplo.com');
  assert.equal(SECOES_IA_MAPA_VIVO.filter((c) => db.analises[0][c] != null).length, LIMITE_SECOES_POR_CHAMADA, 'só as 3 primeiras seções foram geradas e persistidas nesta chamada');
  assert.equal(db[TABELA_PERFIS_MAPA_VIVO].length, 0, 'perfil ainda incompleto, não entra na tabela');
});

test('avancarSetupMapaVivo: prévia (sem apply) mostra quantos faltam, sem escrever nada', async () => {
  const db = novoDb();
  const sb = fakeSupabase(db);
  const r = await avancarSetupMapaVivo(sb, { apply: false });
  assert.equal(r.apply, false);
  assert.equal(r.existentes, 0);
  assert.equal(r.faltam, PERFIS_MAPA_VIVO.length);
  assert.equal(db.analises.length, 0);
  assert.equal(db[TABELA_PERFIS_MAPA_VIVO].length, 0);
});

test('chamando várias vezes seguidas completa todos os perfis, até 3 seções por vez, e passa a ser idempotente', async () => {
  const db = novoDb();
  const sb = fakeSupabase(db);
  let ultimo;
  let chamadas = 0;
  const LIMITE_CHAMADAS_DE_SEGURANCA = 40; // bem mais que o esperado, só pra não travar o teste se algo regredir
  while (!(ultimo && ultimo.completo)) {
    ultimo = await avancarSetupMapaVivo(sb, { apply: true, geradores: geradoresOk() });
    chamadas++;
    assert.ok(chamadas <= LIMITE_CHAMADAS_DE_SEGURANCA, 'não devia precisar de tantas chamadas pra completar os 8 perfis');
  }
  assert.equal(ultimo.ids.length, PERFIS_MAPA_VIVO.length);
  assert.equal(db.analises.length, PERFIS_MAPA_VIVO.length);
  assert.ok(db.analises.every((linha) => SECOES_IA_MAPA_VIVO.every((c) => linha[c] != null)));
  // Sem falhas, 6 seções ÷ 3 por chamada = 2 chamadas por perfil.
  assert.equal(chamadas, PERFIS_MAPA_VIVO.length * 2);

  // Chamada extra: idempotente, não duplica nada.
  const depois = await avancarSetupMapaVivo(sb, { apply: true, geradores: geradoresOk() });
  assert.equal(depois.ja_existia, true);
  assert.equal(depois.total, PERFIS_MAPA_VIVO.length);
  assert.equal(db.analises.length, PERFIS_MAPA_VIVO.length);
  assert.equal(db[TABELA_PERFIS_MAPA_VIVO].length, PERFIS_MAPA_VIVO.length);
});

test('gerarOuCompletarPerfil: reaproveita uma análise existente pelo e-mail em vez de duplicar', async () => {
  const db = novoDb();
  const sb = fakeSupabase(db);
  // Simula uma linha órfã de uma tentativa anterior que estourou o tempo:
  // já inserida em `analises`, mas ainda sem nenhuma seção de IA.
  db.analises.push({ id: 'orfao-1', email: 'mapavivo1@exemplo.com', ...Object.fromEntries(SECOES_IA_MAPA_VIVO.map((c) => [c, null])) });

  // 1ª chamada: até 3 seções. 2ª chamada: as 3 restantes, completa.
  await gerarOuCompletarPerfil(sb, PERFIS_MAPA_VIVO[0], 0, { geradores: geradoresOk() });
  const resultado = await gerarOuCompletarPerfil(sb, PERFIS_MAPA_VIVO[0], 0, { geradores: geradoresOk() });

  assert.equal(resultado.id, 'orfao-1', 'devia reaproveitar o id existente, não criar outro');
  assert.equal(db.analises.length, 1, 'não devia ter inserido uma 2ª linha pro mesmo e-mail');
  assert.equal(resultado.completo, true);
  assert.ok(SECOES_IA_MAPA_VIVO.every((c) => db.analises[0][c] != null));
});

test('gerarOuCompletarPerfil: numa linha parcialmente preenchida, gera só até 3 seções que faltam', async () => {
  const db = novoDb();
  const sb = fakeSupabase(db);
  const chamadas = [];
  const geradoresComRastro = Object.fromEntries(SECOES_IA_MAPA_VIVO.map((campo) => [campo, async () => { chamadas.push(campo); return `"${campo}-ok"`; }]));

  db.analises.push({
    id: 'parcial-1',
    email: 'mapavivo1@exemplo.com',
    preview_gerado: 'já tinha isso',
    diagnostico_gerado: '{"ja":"tinha"}',
    amor_gerado: null,
    arquetipos_gerado: null,
    plano7_gerado: null,
    carta_tarot_interpretacao: null,
  });

  const resultado = await gerarOuCompletarPerfil(sb, PERFIS_MAPA_VIVO[0], 0, { geradores: geradoresComRastro });

  assert.deepEqual(chamadas.sort(), ['amor_gerado', 'arquetipos_gerado', 'plano7_gerado'].sort(), 'tenta só até 3 por chamada, mesmo com 4 faltando');
  assert.equal(db.analises[0].preview_gerado, 'já tinha isso', 'não devia ter regenerado o que já existia');
  assert.equal(db.analises[0].diagnostico_gerado, '{"ja":"tinha"}');
  assert.equal(resultado.completo, false, 'carta_tarot_interpretacao ainda falta, só entra na próxima chamada');
  assert.deepEqual(resultado.faltam, ['carta_tarot_interpretacao']);
  assert.equal(resultado.prontasSecoes, 5);
});

test('cada seção bem-sucedida persiste mesmo que outra da mesma leva de até 3 rejeite', async () => {
  const db = novoDb();
  const sb = fakeSupabase(db);
  const geradores = geradoresOk();
  geradores.amor_gerado = async () => { throw new Error('IA fora do ar'); };

  await gerarOuCompletarPerfil(sb, PERFIS_MAPA_VIVO[0], 0, { geradores });

  assert.equal(db.analises[0].preview_gerado, '"preview_gerado-ok"', 'rápida 1 da leva persistiu');
  assert.equal(db.analises[0].diagnostico_gerado, '"diagnostico_gerado-ok"', 'rápida 2 da leva persistiu');
  assert.equal(db.analises[0].amor_gerado ?? null, null, 'a que rejeitou não persiste, mas não derrubou as outras 2 da mesma leva');
});

test('seção lenta não trava a chamada: com limiteMs pequeno, as rápidas da mesma leva persistem mesmo sem a lenta terminar', async () => {
  const db = novoDb();
  const sb = fakeSupabase(db);
  const geradores = geradoresOk();
  geradores.amor_gerado = () => new Promise(() => {}); // nunca resolve: simula IA travada/muito lenta

  const inicio = Date.now();
  const resultado = await gerarOuCompletarPerfil(sb, PERFIS_MAPA_VIVO[0], 0, { geradores, limiteMs: 50 });
  const duracao = Date.now() - inicio;

  assert.ok(duracao < 2000, `devia voltar rápido com limiteMs pequeno (50ms), levou ${duracao}ms`);
  assert.equal(db.analises[0].preview_gerado, '"preview_gerado-ok"', 'rápida 1 persistiu mesmo com a lenta travada na mesma leva');
  assert.equal(db.analises[0].diagnostico_gerado, '"diagnostico_gerado-ok"', 'rápida 2 persistiu mesmo com a lenta travada na mesma leva');
  assert.equal(db.analises[0].amor_gerado ?? null, null, 'a lenta não teve tempo de persistir, mas não derrubou as outras 2');
  assert.equal(resultado.completo, false);
  assert.equal(resultado.prontasSecoes, 2);
  assert.deepEqual(resultado.faltam, ['amor_gerado', 'arquetipos_gerado', 'plano7_gerado', 'carta_tarot_interpretacao']);
});

test('o id só entra em social_reels_mapa_vivo_perfis quando as 6 seções estão completas — 1 falhando, não insere', async () => {
  const db = novoDb();
  const sb = fakeSupabase(db);
  const r = await avancarSetupMapaVivo(sb, { apply: true, geradores: geradoresComFalha('amor_gerado') });

  // Leva 1: preview, diagnostico, amor (falha) — 2 das 3 persistem.
  assert.equal(r.incompleto, true);
  assert.equal(r.secoes_prontas, 2);
  assert.deepEqual(r.faltam_secoes, ['amor_gerado', 'arquetipos_gerado', 'plano7_gerado', 'carta_tarot_interpretacao']);
  assert.match(r.mensagem, /2 de 6 seções/i);
  assert.equal(db[TABELA_PERFIS_MAPA_VIVO].length, 0, 'não devia ter gravado o id ainda incompleto');
  assert.equal(db.analises.length, 1, 'a linha em `analises` fica, pra reaproveitar na próxima chamada');
  assert.ok(db.analises[0].preview_gerado != null && db.analises[0].diagnostico_gerado != null, 'as 2 que deram certo já estão salvas, mesmo com o perfil incompleto');

  // Leva 2 (ainda o perfil 1, com geradoresOk — amor_gerado agora dá certo): amor, arquetipos, plano7.
  const r2 = await avancarSetupMapaVivo(sb, { apply: true, geradores: geradoresOk() });
  assert.equal(r2.incompleto, true);
  assert.equal(r2.perfil, 1, 'ainda é o mesmo perfil — só completa quando as 6 seções estiverem prontas');
  assert.equal(r2.secoes_prontas, 5);
  assert.deepEqual(r2.faltam_secoes, ['carta_tarot_interpretacao']);
  assert.equal(db.analises.length, 1, 'reaproveitou a mesma linha, não criou outra');
  assert.equal(db[TABELA_PERFIS_MAPA_VIVO].length, 0);

  // Leva 3: só falta carta_tarot_interpretacao — completa o perfil e só agora
  // entra na tabela (`r3.completo` aqui é "os 8 perfis completos", ainda
  // false com só 1/8; o sinal de que ESTE perfil ficou pronto é `prontos`
  // subir e o id entrar na tabela).
  const r3 = await avancarSetupMapaVivo(sb, { apply: true, geradores: geradoresOk() });
  assert.equal(r3.prontos, 1);
  assert.equal(db[TABELA_PERFIS_MAPA_VIVO].length, 1);
  assert.ok(SECOES_IA_MAPA_VIVO.every((c) => db.analises[0][c] != null));
});

test('secoesFaltantes/perfilCompleto: considera só as 6 colunas de IA, null ou undefined contam como faltando', () => {
  const vazia = {};
  assert.equal(secoesFaltantes(vazia).length, SECOES_IA_MAPA_VIVO.length);
  assert.equal(perfilCompleto(vazia), false);
  const completa = Object.fromEntries(SECOES_IA_MAPA_VIVO.map((c) => [c, 'x']));
  assert.equal(secoesFaltantes(completa).length, 0);
  assert.equal(perfilCompleto(completa), true);
});

test('avancarSetupMapaVivo: tabela de perfis indisponível devolve erro claro, sem derrubar', async () => {
  const sb = { from: () => ({ select: () => Promise.resolve({ data: null, error: { message: 'relation does not exist' } }) }) };
  const r = await avancarSetupMapaVivo(sb, { apply: true });
  assert.equal(r.erro, true);
  assert.match(r.mensagem, /migração 0054/);
});
