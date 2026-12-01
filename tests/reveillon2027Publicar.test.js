// Testes de publicarCarrosselReveillon/publicarStoryReveillonLembrete/
// garantirNarracaoReveillon/trabalhoReveillonReel/marcarReveillonReelPronto/
// publicarReveillonReel (lib/socialServidor.js) com Supabase, Instagram e
// ElevenLabs falsos, em memória — npm test. TikTok: mesma limitação dos
// outros testes da automação (sem NEXT_PUBLIC_SUPABASE_URL,
// getValidAccessToken sempre dá "conta não conectada" — dá pra testar o
// isolamento do erro, não um post de sucesso).
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  publicarCarrosselReveillon, publicarStoryReveillonLembrete,
  garantirNarracaoReveillon, trabalhoReveillonReel, marcarReveillonReelPronto, publicarReveillonReel,
} from '../lib/socialServidor.js';
import { conferirAssinatura } from '../lib/social.js';
import { legendaCarrossel, legendaReel, DATA_CARROSSEL, DATA_STORY_LEMBRETE, DATA_REEL, ROTEIRO_REEL } from '../lib/reveillon2027Conteudo.js';

const CHAVES = { social_posts: ['data', 'rede', 'tipo'], social_alertas: ['chave'], reveillon_reel: ['id'], social_narracao_uso: [] };
const SB = 'https://sb.teste/storage/v1';
const fakeStorage = (db) => ({
  from: (b) => ({
    createSignedUploadUrl: async (p) => {
      if (!db.storage?.[b]) return { data: null, error: { message: 'Bucket not found' } };
      return { data: { signedUrl: `${SB}/object/upload/sign/${b}/${p}?token=tok`, path: p, token: 'tok' }, error: null };
    },
    getPublicUrl: (p) => ({ data: { publicUrl: `${SB}/object/public/${b}/${p}` } }),
    upload: async (p, corpo, o = {}) => {
      if (!db.storage?.[b]) return { data: null, error: { message: 'Bucket not found' } };
      db.storage[b].add(p);
      db.uploadsFeitos = [...(db.uploadsFeitos || []), { b, p, tipo: o.contentType }];
      return { data: { path: p }, error: null };
    },
  }),
});
class Q {
  constructor(db, t) { Object.assign(this, { db, t, f: [], op: 'select', unico: false }); }
  select() { return this; }
  insert(row) { this.op = 'insert'; this.row = row; return this; }
  update(v) { this.op = 'update'; this.vals = v; return this; }
  upsert(row) { this.op = 'upsert'; this.row = row; return this; }
  eq(c, v) { this.f.push((r) => r[c] === v); return this; }
  lt(c, v) { this.f.push((r) => r[c] < v); return this; }
  or(expr) {
    const m = /^status\.eq\.erro,and\(status\.eq\.enviando,updated_at\.lt\.(.+)\)$/.exec(expr);
    this.f.push((r) => r.status === 'erro' || (r.status === 'enviando' && r.updated_at < m[1]));
    return this;
  }
  limit() { return this; }
  maybeSingle() { this.unico = true; return this; }
  then(ok, falha) { return Promise.resolve().then(() => this.exec()).then(ok, falha); }
  exec() {
    const tab = this.db[this.t];
    if (!tab) return { data: null, error: { message: `relation "${this.t}" does not exist`, code: '42P01' } };
    const k = CHAVES[this.t] || [];
    const mesma = (a, b) => k.length > 0 && k.every((c) => a[c] === b[c]);
    if (this.op === 'insert') {
      if (tab.some((r) => mesma(r, this.row))) return { data: null, error: { code: '23505', message: 'duplicate key' } };
      tab.push({ tentativas: 1, created_at: new Date().toISOString(), ...this.row });
      return { data: null, error: null };
    }
    if (this.op === 'upsert') {
      const i = tab.findIndex((r) => mesma(r, this.row));
      if (i >= 0) tab[i] = { ...tab[i], ...this.row }; else tab.push({ ...this.row });
      return { data: null, error: null };
    }
    const achados = tab.filter((r) => this.f.every((fn) => fn(r)));
    if (this.op === 'update') { for (const r of achados) Object.assign(r, this.vals); return { data: achados, error: null }; }
    return { data: this.unico ? (achados[0] || null) : achados, error: null };
  }
}
const fakeSupabase = (db) => ({ from: (t) => new Q(db, t), storage: fakeStorage(db) });
const novoDb = () => ({ social_posts: [], social_alertas: [], reveillon_reel: [], social_narracao_uso: [], storage: { reels: new Set() } });

const IG_ID = '17840000000000000';
const BASE = 'https://site.teste';
let chamadas;
global.fetch = async (url, opts = {}) => {
  const u = String(url);
  const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } });
  if (u.includes('/media_publish')){ chamadas.publicados.push(new URLSearchParams(opts.body).get('creation_id')); return json({ id: `post-${chamadas.publicados.length}` }); }
  if (u.includes(`/${IG_ID}/media`) && opts.method === 'POST') {
    const p = new URLSearchParams(opts.body);
    chamadas.containers.push({ tipo: p.get('media_type') || (p.get('is_carousel_item') ? 'ITEM' : 'FEED'), imagem: p.get('image_url'), children: p.get('children'), legenda: p.get('caption') });
    return json({ id: `cont-${chamadas.containers.length}` });
  }
  if (u.includes('fields=status_code')) return json({ status_code: 'FINISHED' });
  if (u.startsWith('https://api.elevenlabs.io/v1/text-to-speech/')) {
    chamadas.eleven.push(JSON.parse(opts.body));
    const chars = [...ROTEIRO_REEL];
    return json({
      audio_base64: Buffer.from('MP3-FALSO').toString('base64'),
      alignment: { characters: chars, character_start_times_seconds: chars.map((_, i) => i * 0.06), character_end_times_seconds: chars.map((_, i) => (i + 1) * 0.06) },
    });
  }
  if (u.startsWith(`${SB}/object/public/`)) {
    const [, bucket, ...resto] = u.slice(`${SB}/object/public/`.length - 1).split('/');
    return new Response(bancoAtual?.storage?.[bucket]?.has(resto.join('/')) ? new Uint8Array([1, 2, 3]) : null, { status: bancoAtual?.storage?.[bucket]?.has(resto.join('/')) ? 200 : 404 });
  }
  throw new Error(`fetch inesperado: ${u}`);
};

process.env.INSTAGRAM_ACCESS_TOKEN = 'token-da-variavel';
process.env.INSTAGRAM_USER_ID = IG_ID;
process.env.CRON_SECRET = 'segredo';
process.env.SOCIAL_AUTOMACAO = 'instagram,tiktok';
process.env.ELEVENLABS_API_KEY = 'chave-falsa';
process.env.ELEVENLABS_VOICE_ID = 'voz-1';
delete process.env.RESEND_API_KEY;
delete process.env.NEXT_PUBLIC_SUPABASE_URL; // sem isso, getValidAccessToken do TikTok sempre falha (ver topo do arquivo)

let bancoAtual = null; // pro fetch do vídeo público saber o que tem no bucket
beforeEach(() => { chamadas = { containers: [], publicados: [], eleven: [] }; });

test('carrossel: Instagram publica as 7 imagens assinadas com a legenda certa; TikTok falha isolado (sem conta); idempotente', async () => {
  const db = novoDb();
  const r1 = await publicarCarrosselReveillon({ supabase: fakeSupabase(db), baseUrl: BASE });
  assert.equal(r1.ok, true, JSON.stringify(r1));
  assert.equal(r1.erros.length, 1);
  assert.match(r1.erros[0].erro, /NEXT_PUBLIC_SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY ausentes/);
  assert.equal(r1.erros[0].rede, 'tiktok');

  const itens = chamadas.containers.filter((c) => c.tipo === 'ITEM');
  assert.equal(itens.length, 7);
  for (const { imagem } of itens) {
    const u = new URL(imagem);
    assert.match(u.pathname, /^\/api\/social\/imagem-reveillon\/rv[1-7]\.jpg$/);
    assert.ok(conferirAssinatura({ data: '2026-12-13', formato: /rv[1-7]/.exec(u.pathname)[0], t: u.searchParams.get('t') }, 'segredo'), imagem);
  }
  const tipos = chamadas.containers.map((c) => c.tipo);
  assert.deepEqual(tipos, ['ITEM', 'ITEM', 'ITEM', 'ITEM', 'ITEM', 'ITEM', 'ITEM', 'CAROUSEL']);
  assert.equal(chamadas.containers.filter((c) => c.tipo === 'ITEM').length, 7);
  assert.equal(chamadas.containers.at(-1).legenda, legendaCarrossel());
  assert.equal(chamadas.containers.at(-1).children.split(',').length, 7);

  const linhaIg = db.social_posts.find((r) => r.rede === 'instagram' && r.tipo === 'reveillon_feed');
  assert.equal(linhaIg.data, DATA_CARROSSEL);
  assert.equal(linhaIg.status, 'ok');
  const linhaTt = db.social_posts.find((r) => r.rede === 'tiktok' && r.tipo === 'reveillon_feed');
  assert.equal(linhaTt.status, 'erro');

  // repescagem: Instagram não posta de novo; TikTok ainda está sob tentativas e tentaria de novo, mas falha isolado de novo
  chamadas.containers = []; chamadas.publicados = [];
  const r2 = await publicarCarrosselReveillon({ supabase: fakeSupabase(db), baseUrl: BASE });
  assert.equal(chamadas.containers.length, 0, 'Instagram não publica de novo');
  assert.equal(r2.erros.length, 1);
});

test('story lembrete (28/12): publica 1x, idempotente, isola erro com e-mail (sem RESEND_API_KEY, não quebra)', async () => {
  const db = novoDb();
  const r1 = await publicarStoryReveillonLembrete({ supabase: fakeSupabase(db), baseUrl: BASE });
  assert.equal(r1.ok, true, JSON.stringify(r1));
  assert.equal(chamadas.containers.length, 1);
  assert.equal(chamadas.containers[0].tipo, 'STORIES');
  assert.match(chamadas.containers[0].imagem, new RegExp(`^${BASE}/api/social/imagem-reveillon/storyrv\\.jpg\\?t=`));

  const linha = db.social_posts.find((r) => r.tipo === 'reveillon_story');
  assert.equal(linha.data, DATA_STORY_LEMBRETE);
  assert.equal(linha.status, 'ok');

  chamadas.containers = [];
  const r2 = await publicarStoryReveillonLembrete({ supabase: fakeSupabase(db), baseUrl: BASE });
  assert.equal(r2.pulado, 'já publicado ou em andamento');
  assert.equal(chamadas.containers.length, 0);
});

test('garantirNarracaoReveillon: narra 1x (ElevenLabs), guarda o MP3 e as palavras; 2ª chamada não narra de novo', async () => {
  const db = novoDb();
  const l1 = await garantirNarracaoReveillon({ supabase: fakeSupabase(db) });
  assert.equal(chamadas.eleven.length, 1);
  assert.equal(chamadas.eleven[0].text, ROTEIRO_REEL);
  assert.ok(l1.audio_caminho && l1.palavras.length > 10 && l1.duracao > 0);
  assert.equal(db.social_narracao_uso[0].caracteres, ROTEIRO_REEL.length);
  assert.ok(db.storage.reels.has(l1.audio_caminho));

  const l2 = await garantirNarracaoReveillon({ supabase: fakeSupabase(db) });
  assert.equal(chamadas.eleven.length, 1, 'não chama o ElevenLabs de novo');
  assert.equal(l2.audio_caminho, l1.audio_caminho);
});

test('trabalhoReveillonReel: devolve página assinada + narração + upload; depois de marcarReveillonReelPronto, devolve { pronto: true }', async () => {
  const db = novoDb();
  const t1 = await trabalhoReveillonReel({ supabase: fakeSupabase(db), baseUrl: BASE, segredo: 'segredo' });
  assert.match(t1.pagina, new RegExp(`^${BASE}/social/reveillon/reel\\?t=`));
  assert.ok(t1.narracao.palavras.length > 10);
  assert.ok(t1.upload.url.includes('reveillon-2027-reel.mp4'));
  assert.equal(chamadas.eleven.length, 1);

  const r = await marcarReveillonReelPronto({ supabase: fakeSupabase(db), caminho: t1.upload.caminho });
  assert.ok(r.ok);
  assert.equal(db.reveillon_reel[0].video_caminho, 'reveillon-2027-reel.mp4');

  const t2 = await trabalhoReveillonReel({ supabase: fakeSupabase(db), baseUrl: BASE, segredo: 'segredo' });
  assert.deepEqual(t2, { pronto: true });
  assert.equal(chamadas.eleven.length, 1, 'não gera narração de novo depois de pronto');
});

test('publicarReveillonReel: sem vídeo renderizado ainda, não publica; com o vídeo, Instagram publica e TikTok falha isolado; idempotente', async () => {
  const db = novoDb();
  bancoAtual = db;
  const semVideo = await publicarReveillonReel({ supabase: fakeSupabase(db), baseUrl: BASE });
  assert.equal(semVideo.ok, false);
  assert.match(semVideo.erro, /ainda não foi renderizado/);

  db.reveillon_reel.push({ id: 'reveillon-2027', video_caminho: 'reveillon-2027-reel.mp4' });
  db.storage.reels.add('reveillon-2027-reel.mp4');
  const r1 = await publicarReveillonReel({ supabase: fakeSupabase(db), baseUrl: BASE });
  assert.equal(r1.ok, true, JSON.stringify(r1));
  assert.equal(r1.erros.length, 1);
  assert.equal(r1.erros[0].rede, 'tiktok');

  assert.equal(chamadas.containers.length, 1);
  assert.equal(chamadas.containers[0].tipo, 'REELS');
  assert.equal(chamadas.containers[0].legenda, legendaReel());
  const linhaIg = db.social_posts.find((r) => r.rede === 'instagram' && r.tipo === 'reveillon_reels');
  assert.equal(linhaIg.data, DATA_REEL);
  assert.equal(linhaIg.status, 'aguardando');

  chamadas.containers = [];
  const r2 = await publicarReveillonReel({ supabase: fakeSupabase(db), baseUrl: BASE });
  assert.equal(chamadas.containers.length, 0, 'Instagram não publica de novo');
});
