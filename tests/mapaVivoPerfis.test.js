// Testes do setup dos 8 perfis do Reels "Mapa ao vivo" (lib/mapaVivoPerfis.js).
// Foco do fix de dez/2026 (504 no Vercel Hobby): 1 perfil por chamada,
// reaproveitamento por e-mail em vez de duplicar, geração só do que falta,
// e o id só entra na tabela de perfis quando as 6 seções de IA estão completas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  avancarSetupMapaVivo, gerarOuCompletarPerfil, secoesFaltantes, perfilCompleto,
  SECOES_IA_MAPA_VIVO, PERFIS_MAPA_VIVO, TABELA_PERFIS_MAPA_VIVO,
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
// Geradores onde 1 seção específica sempre falha (simula a IA fora do ar pra ela).
const geradoresComFalha = (campoQueFalha) => {
  const g = geradoresOk();
  g[campoQueFalha] = async () => null; // devolve vazio, como chamarClaude() sem ANTHROPIC_API_KEY
  return g;
};

test('avancarSetupMapaVivo: 1 chamada com &apply=1 gera só 1 perfil e pede pra chamar de novo', async () => {
  const db = novoDb();
  const sb = fakeSupabase(db);
  const r = await avancarSetupMapaVivo(sb, { apply: true, geradores: geradoresOk() });
  assert.equal(r.completo, false);
  assert.equal(r.prontos, 1);
  assert.equal(r.total, PERFIS_MAPA_VIVO.length);
  assert.match(r.mensagem, /chame de novo/i);
  assert.equal(db[TABELA_PERFIS_MAPA_VIVO].length, 1);
  assert.equal(db.analises.length, 1);
  assert.equal(db.analises[0].email, 'mapavivo1@exemplo.com');
  assert.ok(SECOES_IA_MAPA_VIVO.every((c) => db.analises[0][c] != null));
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

test('chamando 8 vezes seguidas completa todos os perfis, 1 por vez, e passa a ser idempotente', async () => {
  const db = novoDb();
  const sb = fakeSupabase(db);
  let ultimo;
  for (let i = 0; i < PERFIS_MAPA_VIVO.length; i++) {
    ultimo = await avancarSetupMapaVivo(sb, { apply: true, geradores: geradoresOk() });
    assert.equal(ultimo.prontos, i + 1);
  }
  assert.equal(ultimo.completo, true);
  assert.equal(ultimo.ids.length, PERFIS_MAPA_VIVO.length);
  assert.equal(db.analises.length, PERFIS_MAPA_VIVO.length);

  // 9ª chamada: idempotente, não duplica nada.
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

  const resultado = await gerarOuCompletarPerfil(sb, PERFIS_MAPA_VIVO[0], 0, { geradores: geradoresOk() });

  assert.equal(resultado.id, 'orfao-1', 'devia reaproveitar o id existente, não criar outro');
  assert.equal(db.analises.length, 1, 'não devia ter inserido uma 2ª linha pro mesmo e-mail');
  assert.equal(resultado.completo, true);
  assert.ok(SECOES_IA_MAPA_VIVO.every((c) => db.analises[0][c] != null));
});

test('gerarOuCompletarPerfil: numa linha parcialmente preenchida, gera só as seções que faltam', async () => {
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

  assert.deepEqual(chamadas.sort(), ['amor_gerado', 'arquetipos_gerado', 'carta_tarot_interpretacao', 'plano7_gerado'].sort());
  assert.equal(db.analises[0].preview_gerado, 'já tinha isso', 'não devia ter regenerado o que já existia');
  assert.equal(db.analises[0].diagnostico_gerado, '{"ja":"tinha"}');
  assert.equal(resultado.completo, true);
});

test('o id só entra em social_reels_mapa_vivo_perfis quando as 6 seções estão completas — 1 falhando, não insere', async () => {
  const db = novoDb();
  const sb = fakeSupabase(db);
  const r = await avancarSetupMapaVivo(sb, { apply: true, geradores: geradoresComFalha('amor_gerado') });

  assert.equal(r.incompleto, true);
  assert.deepEqual(r.faltam_secoes, ['amor_gerado']);
  assert.match(r.mensagem, /incompleto/i);
  assert.equal(db[TABELA_PERFIS_MAPA_VIVO].length, 0, 'não devia ter gravado o id ainda incompleto');
  assert.equal(db.analises.length, 1, 'a linha em `analises` fica, pra reaproveitar na próxima chamada');

  // Próxima chamada: reaproveita a mesma linha e completa só o que faltou.
  const r2 = await avancarSetupMapaVivo(sb, { apply: true, geradores: geradoresOk() });
  assert.equal(r2.completo, false); // ainda é só o 1º perfil, próxima chamada segue pro 2º
  assert.equal(r2.prontos, 1);
  assert.equal(db.analises.length, 1, 'reaproveitou a mesma linha, não criou outra');
  assert.equal(db[TABELA_PERFIS_MAPA_VIVO].length, 1);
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
