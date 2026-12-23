// Testes do lado servidor da automação social (lib/socialServidor.js,
// lib/socialIA.js, lib/instagram.js) com Supabase, Instagram, Creatomate e IA
// falsos, em memória — `npm test`.
// Foco: 1 post por rede por dia mesmo com o cron rodando 2x, retentativa com o
// mesmo item, série andando 1 vez, carrossel, Reels em etapas, comentários
// respondidos 1 vez (guardando só o id), geração da semana com revisão.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { postarDia, reivindicar, avancarReels, responderComentarios, gerarSemana, garantirConteudoDoDia, tarefasDaHora, motorReels, trabalhoDoReels, publicarReelsDoArquivo, caminhoDoReels, temEscopoTikTok, conteudoParaArte, urlCapa, urlImagem, contadorDiretas, garantirLegendasTikTok, conteudoDaLinha, idsMapaVivoDoBanco } from '../lib/socialServidor.js';
import { conferirAssinatura } from '../lib/social.js';
import { gerarConteudoDoDia } from '../lib/socialIA.js';
import { precisaRenovar, tokenInstagram, hashToken, modoInstagram, conferirContaInstagram, publicarNoInstagram } from '../lib/instagram.js';
import { dadosDoDia, reservaDoDia, validarConteudo, versaoConteudo, TEMAS_FIXOS } from '../lib/social.js';

// A versão que vai pra URL/arquivo é a do conteúdo que SAI (fixos recalculados:
// chamada com ou sem o bot, hashtags), não a da linha guardada (dez/2026).
const versaoServida = (db, data) => {
  const row = db.social_conteudos.find((c) => c.data === data);
  return versaoConteudo(conteudoDaLinha(data, row).conteudo);
};

// ── Supabase falso (só o que a automação usa) ──────────────────────────────
const CHAVES = { social_posts: ['data', 'rede', 'tipo'], social_series: ['serie'], social_tokens: ['rede'], social_conteudos: ['data'], social_respostas: ['comentario_id'], social_alertas: ['chave'], social_reels_narrados: ['data'], social_narracao_uso: [], social_reels_interativos: ['data'], social_reels_remotion: ['data'], social_reels_comentario_usados: ['comentario_id'], social_reels_mapa_vivo_perfis: ['analise_id'] };
class Q {
  constructor(db, t) { Object.assign(this, { db, t, f: [], op: 'select', unico: false }); }
  select(_, o = {}) { this.head = !!o.head; return this; }
  insert(row) { this.op = 'insert'; this.row = row; return this; }
  update(v) { this.op = 'update'; this.vals = v; return this; }
  upsert(row, o = {}) { this.op = 'upsert'; this.row = row; this.ign = o.ignoreDuplicates; return this; }
  delete() { this.op = 'delete'; return this; }
  eq(c, v) { this.f.push((r) => r[c] === v); return this; }
  in(c, vs) { this.f.push((r) => vs.includes(r[c])); return this; }
  not(c) { this.f.push((r) => r[c] != null); return this; }
  lt(c, v) { this.f.push((r) => r[c] < v); return this; }
  gte(c, v) { this.f.push((r) => r[c] >= v); return this; }
  or(expr) {
    if (expr === 'origem.is.null,origem.neq.teste') { this.f.push((r) => r.origem == null || r.origem !== 'teste'); return this; }
    const m = /^status\.eq\.erro,and\(status\.eq\.enviando,updated_at\.lt\.(.+)\)$/.exec(expr);
    assert.ok(m, `or() inesperado: ${expr}`);
    this.f.push((r) => r.status === 'erro' || (r.status === 'enviando' && r.updated_at < m[1]));
    return this;
  }
  order() { return this; }
  limit() { return this; }
  maybeSingle() { this.unico = true; return this; }
  then(ok, falha) { return Promise.resolve().then(() => this.exec()).then(ok, falha); }
  exec() {
    const tab = this.db[this.t];
    if (!tab) return { data: null, error: { message: `relation "${this.t}" does not exist`, code: '42P01' } };
    const k = CHAVES[this.t];
    const mesma = (a, b) => k.length > 0 && k.every((c) => a[c] === b[c]);
    if (this.op === 'insert') {
      if (tab.some((r) => mesma(r, this.row))) return { data: null, error: { code: '23505', message: 'duplicate key' } };
      tab.push({ tentativas: 1, created_at: new Date().toISOString(), ...this.row });
      return { data: null, error: null };
    }
    if (this.op === 'upsert') {
      const i = tab.findIndex((r) => mesma(r, this.row));
      if (i >= 0) { if (!this.ign) tab[i] = { ...tab[i], ...this.row }; } else tab.push({ ...this.row });
      return { data: null, error: null };
    }
    const achados = tab.filter((r) => this.f.every((fn) => fn(r)));
    if (this.head) return { data: null, count: achados.length, error: null };
    if (this.op === 'delete') { this.db[this.t] = tab.filter((r) => !achados.includes(r)); return { data: null, error: null }; }
    if (this.op === 'update') { for (const r of achados) Object.assign(r, this.vals); return { data: achados.map((r) => ({ ...r })), error: null }; }
    return { data: this.unico ? (achados[0] || null) : achados.map((r) => JSON.parse(JSON.stringify(r))), error: null };
  }
}
// Storage falso: bucket guardado em db.storage[bucket] = Set de caminhos
const SB = 'https://sb.teste/storage/v1';
const fakeStorage = (db) => ({
  from: (b) => ({
    createSignedUploadUrl: async (p, o = {}) => {
      if (!db.storage?.[b]) return { data: null, error: { message: 'Bucket not found' } };
      db.uploadsPedidos = [...(db.uploadsPedidos || []), { b, p, upsert: o.upsert }];
      return { data: { signedUrl: `${SB}/object/upload/sign/${b}/${p}?token=tok`, path: p, token: 'tok' }, error: null };
    },
    getPublicUrl: (p) => ({ data: { publicUrl: `${SB}/object/public/${b}/${p}` } }),
    list: async () => ({ data: [...(db.storage?.[b] || [])].map((name) => ({ name })), error: null }),
    remove: async (ps) => { for (const x of ps) db.storage[b].delete(x); return { data: ps, error: null }; },
    upload: async (p, corpo, o = {}) => {
      if (!db.storage?.[b]) return { data: null, error: { message: 'Bucket not found' } };
      if (db.mimesPermitidos && !db.mimesPermitidos.includes(o.contentType)) return { data: null, error: { message: `mime type ${o.contentType} is not supported` } };
      db.storage[b].add(p);
      db.uploadsFeitos = [...(db.uploadsFeitos || []), { b, p, tipo: o.contentType, bytes: corpo?.length }];
      return { data: { path: p }, error: null };
    },
  }),
});
const fakeSupabase = (db) => ({ from: (t) => new Q(db, t), storage: fakeStorage(db) });
let bancoAtual = null; // pro HEAD do vídeo saber o que tem no bucket

// ── Instagram, Creatomate e imagens falsos ─────────────────────────────────
const IG_ID = '17840000000000000';
let chamadas;
let falharPublish = 0;
let comentarios = [];
let renderStatus = 'rendering';
let elevenFalha = false;
let debugFalha = false; // true = a Meta recusa o debug_token
let insightsFalha = false; // true = token sem permissão de insights
let diretaFalha = false; // false (padrão, reflete hoje): o token já tem instagram_manage_messages
const BASE = 'https://site.teste';
global.fetch = async (url, opts = {}) => {
  const u = String(url);
  const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } });
  if (u.startsWith(`${BASE}/api/social/imagem/`)) { chamadas.imagens.push(u); return new Response(new Uint8Array([0xff, 0xd8]), { headers: { 'Content-Type': u.includes('.png') ? 'image/png' : 'image/jpeg' } }); }
  if (u.startsWith('https://api.elevenlabs.io/v1/text-to-speech/')) {
    const corpo = JSON.parse(opts.body);
    chamadas.eleven.push({ url: u, corpo, chave: opts.headers['xi-api-key'] });
    // elevenFalha: true = sempre; número N = só a N-ª chamada
    if (elevenFalha === true || elevenFalha === chamadas.eleven.length) return json({ detail: { status: 'invalid_api_key', message: 'Invalid API key' } }, 401);
    const chars = [...corpo.text];
    return json({
      audio_base64: Buffer.from('MP3-FALSO').toString('base64'),
      alignment: { characters: chars, character_start_times_seconds: chars.map((_, i) => i * 0.06), character_end_times_seconds: chars.map((_, i) => (i + 1) * 0.06) },
    });
  }
  if (u.startsWith('https://api.creatomate.com/v1/renders')) {
    if (opts.method === 'POST') { chamadas.renders.push(JSON.parse(opts.body)); return json([{ id: 'render-1', status: 'planned' }], 202); }
    return json({ id: 'render-1', status: renderStatus, url: renderStatus === 'succeeded' ? 'https://cdn.creatomate.com/render-1.mp4' : null });
  }
  if (u.includes('/refresh_access_token')) { chamadas.refresh++; return json({ access_token: 'token-renovado', expires_in: 5184000 }); }
  if (u.includes('/media_publish')) {
    if (falharPublish > 0) { falharPublish--; return json({ error: { message: 'Falha de teste', code: 9007 } }, 400); }
    chamadas.publicados.push(new URLSearchParams(opts.body).get('creation_id'));
    return json({ id: `post-${chamadas.publicados.length}` });
  }
  if (/\/replies$/.test(u.split('?')[0]) && opts.method === 'POST') {
    chamadas.respostas.push({ comentario: u.split('/').at(-2), mensagem: new URLSearchParams(opts.body).get('message') });
    return json({ id: `resp-${chamadas.respostas.length}` });
  }
  if (u.includes(`/${IG_ID}/messages`) && opts.method === 'POST') {
    if (diretaFalha) return json({ error: { message: '(#10) Application does not have permission for this action', code: 10 } }, 403);
    const p = new URLSearchParams(opts.body);
    chamadas.diretas.push({ comentario: JSON.parse(p.get('recipient')).comment_id, mensagem: JSON.parse(p.get('message')).text });
    return json({ message_id: `dm-${chamadas.diretas.length}` });
  }
  if (u.includes(`/${IG_ID}/media`) && opts.method === 'POST') {
    const p = new URLSearchParams(opts.body);
    chamadas.containers.push({ url: u, tipo: p.get('media_type') || (p.get('is_carousel_item') ? 'ITEM' : 'FEED'), imagem: p.get('image_url'), video: p.get('video_url'), filhos: p.get('children'), legenda: p.get('caption'), feed: p.get('share_to_feed'), token: p.get('access_token') });
    return json({ id: `cont-${chamadas.containers.length}` });
  }
  if (u.includes(`/${IG_ID}/media?`)) return json({ data: [{ id: 'midia-1', timestamp: new Date().toISOString(), comments_count: comentarios.length }, { id: 'midia-velha', timestamp: '2020-01-01T00:00:00+0000', comments_count: 5 }] });
  if (u.includes('/midia-1/comments')) return json({ data: comentarios });
  if (u.startsWith(`${SB}/object/public/`)) {
    const [, bucket, ...resto] = u.slice(`${SB}/object/public/`.length - 1).split('/');
    return new Response(null, { status: bancoAtual?.storage?.[bucket]?.has(resto.join('/')) ? 200 : 404 });
  }
  if (u.includes('/debug_token?')) {
    if (debugFalha) return json({ error: { message: '(#100) You must provide an app access token', code: 100 } }, 400);
    return json({ data: {
      app_id: '123456', application: 'Intuitive Social', type: 'SYSTEM_USER', is_valid: true, expires_at: 0, data_access_expires_at: 0, issued_at: 1764000000, user_id: '999',
      scopes: ['instagram_basic', 'instagram_content_publish', 'instagram_manage_comments', 'pages_show_list', 'pages_read_engagement', 'business_management'],
      granular_scopes: [{ scope: 'instagram_basic', target_ids: [IG_ID] }, { scope: 'instagram_content_publish', target_ids: [IG_ID] }, { scope: 'pages_show_list' }],
    } });
  }
  if (/\/me\/permissions\?/.test(u)) return json({ data: [{ permission: 'instagram_basic', status: 'granted' }, { permission: 'instagram_manage_insights', status: 'declined' }] });
  if (/\/me\?/.test(u)) return json({ id: '999', name: 'Automação Social', username: 'conta_teste' });
  if (u.includes('fields=status_code')) return json({ status_code: 'FINISHED' });
  if (/\/insights\?/.test(u)) {
    chamadas.insights.push(u.split('/insights')[0].split('/').pop());
    if (insightsFalha) return json({ error: { message: '(#10) Application does not have permission for this action', code: 10 } }, 403);
    const n = Number(/midia-(\d+)/.exec(u)?.[1] || 1);
    return json({ data: ['reach', 'views', 'saved', 'shares', 'likes', 'comments'].map((name, k) => ({ name, values: [{ value: n * 100 + k }] })) });
  }
  if (u.includes('fields=username')) {
    chamadas.conferencias.push(u);
    if (u.includes('access_token=token-invalido')) return json({ error: { message: 'Invalid OAuth access token', code: 190 } }, 400);
    return json({ username: 'conta_teste', id: IG_ID });
  }
  throw new Error(`fetch inesperado: ${u}`);
};

process.env.INSTAGRAM_ACCESS_TOKEN = 'token-da-variavel';
process.env.INSTAGRAM_USER_ID = IG_ID;
process.env.CREATOMATE_API_KEY = 'chave-falsa';
delete process.env.RESEND_API_KEY;
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.ANTHROPIC_API_KEY;
delete process.env.SOCIAL_REELS;

const novoDb = () => ({
  social_posts: [], social_tokens: [], social_conteudos: [], social_respostas: [], social_alertas: [],
  social_series: [{ serie: 'numero', proximo: 0 }, { serie: 'ponto_cego', proximo: 5 }, { serie: 'mente', proximo: 15 }, { serie: 'compat', proximo: 0 }, { serie: 'pensador', proximo: 0 }],
});
const rodar = (db, data, redes = ['instagram'], extra = {}) => postarDia({ supabase: fakeSupabase(db), data, redes, baseUrl: BASE, segredo: 'segredo', esperarReelsMs: 0, ...extra });

beforeEach(() => { chamadas = { imagens: [], containers: [], publicados: [], refresh: 0, conferencias: [], renders: [], respostas: [], diretas: [], eleven: [], insights: [] }; falharPublish = 0; insightsFalha = false; debugFalha = false; diretaFalha = false; comentarios = []; renderStatus = 'rendering'; elevenFalha = false; });

test('segunda: story + carrossel de 6 telas; rodar 2x não posta de novo e a série anda 1 vez', async () => {
  const db = novoDb();
  const r1 = await rodar(db, '2026-11-30');
  assert.equal(r1.erros.length, 0, JSON.stringify(r1.erros));
  assert.equal(chamadas.publicados.length, 2);
  const tipos = chamadas.containers.map((c) => c.tipo);
  assert.deepEqual(tipos, ['STORIES', 'ITEM', 'ITEM', 'ITEM', 'ITEM', 'ITEM', 'ITEM', 'CAROUSEL']);
  const carrossel = chamadas.containers.at(-1);
  assert.equal(carrossel.filhos.split(',').length, 6);
  assert.ok(carrossel.legenda.startsWith('Se você é 1'));
  assert.match(chamadas.containers[1].imagem, /\/c1\.jpg\?i=0&v=[0-9a-f]+&t=/);
  assert.equal(chamadas.containers[0].legenda, null);
  assert.equal(db.social_series.find((s) => s.serie === 'numero').proximo, 1);
  assert.equal(db.social_conteudos.length, 1, 'o conteúdo do dia fica guardado');
  assert.equal(db.social_conteudos[0].fonte, 'reserva', 'sem IA configurada, usa a reserva');

  const r2 = await rodar(db, '2026-11-30');
  assert.equal(chamadas.publicados.length, 2, 'não postou de novo');
  assert.ok(r2.resultado.every((x) => x.pulado));
  assert.equal(db.social_series.find((s) => s.serie === 'numero').proximo, 1);
});

test('erro: retentativa usa o MESMO item; no máximo 3 tentativas', async () => {
  const db = novoDb();
  falharPublish = 1; // o 1º publish (story) falha
  const r1 = await rodar(db, '2026-11-30'); // segunda: número, índice 0 = 1
  assert.equal(r1.erros.length, 1);
  assert.equal(db.social_posts.find((p) => p.tipo === 'feed').item, '1');
  await rodar(db, '2026-11-30');
  const story = db.social_posts.find((p) => p.tipo === 'story');
  assert.equal(story.status, 'ok');
  assert.equal(story.tentativas, 2);
  assert.equal(db.social_series.find((s) => s.serie === 'numero').proximo, 1);

  const db2 = novoDb();
  falharPublish = 99;
  for (let k = 0; k < 5; k++) await rodar(db2, '2026-12-03');
  assert.equal(db2.social_posts.find((p) => p.tipo === 'story').tentativas, 3);
});

test('trava presa em "enviando" há mais de 15 min é retomada; recente, não', async () => {
  const db = novoDb();
  const sb = fakeSupabase(db);
  const linha = { data: '2026-11-27', rede: 'instagram', tipo: 'story' };
  db.social_posts.push({ ...linha, status: 'enviando', tentativas: 1, updated_at: new Date().toISOString() });
  assert.equal(await reivindicar(sb, linha), false);
  db.social_posts[0].updated_at = new Date(Date.now() - 20 * 60000).toISOString();
  assert.equal(await reivindicar(sb, linha), true);
});

test('sem a tabela social_posts não posta nada', async () => {
  const db = novoDb();
  delete db.social_posts;
  const r = await rodar(db, '2026-11-30');
  assert.equal(chamadas.publicados.length, 0);
  assert.match(r.erros[0].erro, /0024/);
});

test('TikTok sem conta conectada: erro só no TikTok, Instagram segue', async () => {
  const db = novoDb();
  const r = await rodar(db, '2026-12-05', ['instagram', 'tiktok']);
  assert.equal(chamadas.publicados.length, 2);
  assert.equal(r.erros.length, 1);
  assert.equal(r.erros[0].rede, 'tiktok');
});

test('temEscopoTikTok: video.upload (rascunho) e video.publish (Direct Post) são escopos diferentes', () => {
  // O bug real (dez/2026): um token só com video.publish passava numa
  // checagem que aceitava qualquer um dos dois pra qualquer operação.
  assert.equal(temEscopoTikTok('user.info.basic,video.publish', 'video.upload'), false);
  assert.equal(temEscopoTikTok('user.info.basic,video.upload', 'video.publish'), false);
  assert.equal(temEscopoTikTok('user.info.basic,video.upload', 'video.upload'), true);
  assert.equal(temEscopoTikTok('user.info.basic,video.publish', 'video.publish'), true);
  assert.equal(temEscopoTikTok('user.info.basic,video.upload,video.publish', 'video.upload'), true);
  // Token antigo sem scope registrado: não bloqueia (comportamento de sempre).
  assert.equal(temEscopoTikTok(null, 'video.upload'), true);
  assert.equal(temEscopoTikTok('', 'video.upload'), true);
});

test('Reels (Creatomate, alternativa): render → container REELS → publicado, 1 por dia', async () => {
  process.env.SOCIAL_REELS = 'creatomate';
  try {
    const db = novoDb();
    const sb = fakeSupabase(db);
    await rodar(db, '2026-11-30');
    assert.equal(chamadas.renders.length, 1);
    const roteiro = chamadas.renders[0].source;
    assert.equal(roteiro.duration, 9);
    assert.ok(roteiro.elements.some((e) => /\/r1\.png\?/.test(e.source)));
    const reels = () => db.social_posts.find((p) => p.tipo === 'reels');
    assert.equal(reels().status, 'aguardando');
    assert.equal(reels().etapa, 'render');

    await avancarReels({ supabase: sb }); // ainda renderizando
    assert.equal(reels().etapa, 'render');
    renderStatus = 'succeeded';
    await avancarReels({ supabase: sb }); // vídeo pronto → container
    assert.equal(reels().etapa, 'container');
    const c = chamadas.containers.find((x) => x.tipo === 'REELS');
    assert.equal(c.video, 'https://cdn.creatomate.com/render-1.mp4');
    assert.equal(c.feed, 'true');
    assert.match(c.legenda, /Link na bio\./);
    await avancarReels({ supabase: sb }); // FINISHED → publica
    assert.equal(reels().status, 'ok');
    assert.equal(chamadas.publicados.length, 3); // story + carrossel + reels

    await rodar(db, '2026-11-30'); // 2º disparo do dia
    assert.equal(chamadas.renders.length, 1, 'não renderiza de novo');
  } finally {
    delete process.env.SOCIAL_REELS;
  }
});

test('urlCapa/urlImagem: "texto" e "visual" chegam de verdade na URL (dez/2026: urlImagem não dropa mais esses campos)', () => {
  const u1 = urlCapa(BASE, 'segredo', { data: '2026-11-30', indice: 0, versao: 'v1', gancho: 'Escolhe uma carta: 1, 2 ou 3.', visual: 'cartas' });
  assert.match(u1, /^https:\/\/site\.teste\/api\/social\/imagem\/2026-11-30\/capa\.jpg\?/);
  assert.match(u1, /texto=Escolhe/);
  assert.match(u1, /visual=cartas/);
  const u2 = urlImagem(BASE, 'segredo', { data: '2026-11-30', formato: 'capa', indice: 0, v: 'v1', texto: 'Ache seu número', visual: 'numero:7' });
  assert.match(u2, /texto=Ache/);
  assert.match(u2, /visual=numero(%3A|:)7/);
  // sem gancho/visual, nenhum dos dois entra na URL (comportamento de sempre pro card de 9s)
  const u3 = urlCapa(BASE, 'segredo', { data: '2026-11-30', indice: 0, versao: 'v1' });
  assert.ok(!u3.includes('texto=') && !u3.includes('visual='));
});

test('comentários: responde 1x quem mandou data; guarda só o id', async () => {
  const db = novoDb();
  const sb = fakeSupabase(db);
  comentarios = [
    { id: 'c1', text: 'Nasci em 14/07/1990!', from: { id: 'u1', username: 'alguem' } },
    { id: 'c2', text: 'amei', from: { id: 'u2' } },
    { id: 'c3', text: 'golpe 01/01/1990', from: { id: 'u3' } },
    { id: 'c4', text: '12.03.85', from: { id: IG_ID } }, // a própria conta
    { id: 'c5', text: '3 de outubro de 1988', from: { id: 'u5' } },
  ];
  const r = await responderComentarios({ supabase: sb, pausaMs: 0 });
  assert.equal(r.respondidas, 2);
  assert.deepEqual(chamadas.respostas.map((x) => x.comentario), ['c1', 'c5']);
  // Direct primeiro (dez/2026): a mesma leitura + o link do mapa; em público,
  // a leitura com o aviso de que o link foi pro direct
  assert.ok(chamadas.respostas[0].mensagem.endsWith('Mandamos o link do seu mapa grátis no direct.'), chamadas.respostas[0].mensagem);
  assert.equal(r.diretas, 2);
  assert.equal(r.diretasFalhas, 0);
  assert.deepEqual(chamadas.diretas.map((x) => x.comentario), ['c1', 'c5']);
  const leitura = chamadas.respostas[0].mensagem.replace(' Mandamos o link do seu mapa grátis no direct.', '');
  assert.ok(chamadas.diretas[0].mensagem.startsWith(leitura), 'o direct leva a mesma leitura');
  assert.match(chamadas.diretas[0].mensagem, /https:\/\/intuitiveconcept\.com\.br\/comecar\?.*utm_medium=comentario/);
  // guardado: só o id e o modelo
  // (created_at/tentativas são do banco falso; o código grava só id e modelo)
  // direto (migração 0041): true/false, sem dado da pessoa — ver o teste de diretas acima
  for (const linha of db.social_respostas) assert.deepEqual(Object.keys(linha).filter((k) => !['created_at', 'tentativas'].includes(k)).sort(), ['comentario_id', 'direto', 'modelo']);
  const salvo = JSON.stringify(db.social_respostas);
  for (const proibido of ['1990', '1988', 'alguem', 'u1', 'Nasci', 'outubro']) assert.ok(!salvo.includes(proibido), `guardou ${proibido}`);

  const r2 = await responderComentarios({ supabase: sb, pausaMs: 0 });
  assert.equal(r2.respondidas, 0, 'nunca responde 2x');
  assert.equal(chamadas.respostas.length, 2);
});

test('comentários: direct falhou (sem permissão, comentário vencido etc.) → conta em diretasFalhas, não derruba a resposta pública', async () => {
  diretaFalha = true;
  const db = novoDb();
  comentarios = [{ id: 'd1', text: 'Nasci em 14/07/1990!', from: { id: 'u1' } }];
  const r = await responderComentarios({ supabase: fakeSupabase(db), pausaMs: 0 });
  assert.equal(r.respondidas, 1, 'a resposta pública sai mesmo com o direct falhando');
  assert.equal(chamadas.respostas.length, 1);
  assert.ok(chamadas.respostas[0].mensagem.endsWith('Seu mapa é grátis: link na bio.'), 'sem o direct, leva pra bio');
  assert.equal(r.diretas, 0);
  assert.equal(r.diretasFalhas, 1);
  assert.equal(chamadas.diretas.length, 0);
});

test('contadorDiretas: soma enviados/falharam no período; sem a migração 0041, avisa', async () => {
  // stub mínimo: só o que contadorDiretas usa (select → not → gte)
  function stubRespostas(rows, { semColuna = false } = {}) {
    return {
      from: () => ({
        select: () => ({
          not: () => ({
            gte: (_col, desde) => {
              if (semColuna) return Promise.resolve({ data: null, error: { message: 'column social_respostas.direto does not exist' } });
              return Promise.resolve({ data: rows.filter((r) => r.respondido_em >= desde), error: null });
            },
          }),
        }),
      }),
    };
  }
  const rows = [
    { direto: true, respondido_em: '2026-11-20' },
    { direto: true, respondido_em: '2026-11-25' },
    { direto: false, respondido_em: '2026-11-26' },
    { direto: true, respondido_em: '2026-10-01' }, // fora do período
  ];
  const r = await contadorDiretas({ supabase: stubRespostas(rows), dias: 14, hoje: '2026-11-30' });
  assert.deepEqual(r, { enviados: 2, falharam: 1 });

  const r2 = await contadorDiretas({ supabase: stubRespostas(rows, { semColuna: true }), dias: 14, hoje: '2026-11-30' });
  assert.deepEqual(r2, { enviados: 0, falharam: 0, semMigracao: true });
});

test('comentários: no post "comenta sua data" do Ano Pessoal/Psicomatriz, responde com esse cálculo (não o número de vida)', async () => {
  const { hojeBrasilia } = await import('../lib/social.js');
  const hoje = hojeBrasilia();
  const { calcularAnoPessoal } = await import('../lib/calculos.js');
  const { calcularPsicomatriz } = await import('../lib/psicomatriz.js');

  const dbAno = novoDb();
  dbAno.social_posts.push({ data: hoje, rede: 'instagram', tipo: 'feed', status: 'ok', tema: 'comenta_ano', post_id: 'midia-1' });
  comentarios = [{ id: 'a1', text: 'Nasci em 14/07/1990!', from: { id: 'u1' } }];
  await responderComentarios({ supabase: fakeSupabase(dbAno), pausaMs: 0 });
  assert.equal(chamadas.respostas.length, 1);
  assert.ok(!chamadas.respostas[0].mensagem.includes('http'), 'resposta pública sem link');
  assert.ok(chamadas.respostas[0].mensagem.includes(String(calcularAnoPessoal('1990-07-14', 2027))));
  assert.ok(chamadas.diretas[0].mensagem.includes('ano-pessoal-2027'), 'o link da página vai no direct');

  chamadas.respostas = [];
  const dbPsico = novoDb();
  dbPsico.social_posts.push({ data: hoje, rede: 'instagram', tipo: 'feed', status: 'ok', tema: 'comenta_psico', post_id: 'midia-1' });
  comentarios = [{ id: 'p1', text: 'Nasci em 14/07/1990!', from: { id: 'u1' } }];
  await responderComentarios({ supabase: fakeSupabase(dbPsico), pausaMs: 0 });
  assert.equal(chamadas.respostas.length, 1);
  assert.ok(!chamadas.respostas[0].mensagem.includes('http'));
  assert.ok(chamadas.diretas.at(-1).mensagem.includes('/quadrado-de-pitagoras'));
  assert.ok(chamadas.respostas[0].mensagem.includes(String(calcularPsicomatriz('1990-07-14').primeiro)));

  // post comum (número de vida), sem tema comenta_*: continua como sempre
  chamadas.respostas = [];
  const dbComum = novoDb();
  comentarios = [{ id: 'n1', text: 'Nasci em 14/07/1990!', from: { id: 'u1' } }];
  await responderComentarios({ supabase: fakeSupabase(dbComum), pausaMs: 0 });
  assert.ok(!chamadas.respostas[0].mensagem.includes('ano-pessoal-2027') && !chamadas.respostas[0].mensagem.includes('quadrado-de-pitagoras'));
});

test('comentários: o Reels em Remotion dos dias da série Ano Pessoal 2027 vira "serie_ano" pro bot', async () => {
  const db = novoDb();
  // 23/12/2026 = 1º dia da série; o bot olha os últimos 7 dias a partir de "hoje"
  db.social_posts.push({ data: '2026-12-23', rede: 'instagram', tipo: 'reels', status: 'ok', formato: 'remotion', post_id: 'midia-1' });
  const { comentaFeedPublicado } = await import('../lib/socialServidor.js');
  const mapa = await comentaFeedPublicado(fakeSupabase(db), '2026-12-24');
  assert.equal(mapa.get('midia-1'), 'serie_ano');
  // Remotion fora da série (antes de 23/12) não vira série
  const db2 = novoDb();
  db2.social_posts.push({ data: '2026-12-18', rede: 'instagram', tipo: 'reels', status: 'ok', formato: 'remotion', post_id: 'midia-1' });
  assert.equal((await comentaFeedPublicado(fakeSupabase(db2), '2026-12-24')).get('midia-1'), undefined);
});

test('comentários: o Reels "Respondendo comentário" publicado vira "comentario_data" pro bot (anjo + signo, nunca o número de vida)', async () => {
  const db = novoDb();
  db.social_posts.push({ data: '2026-11-30', rede: 'instagram', tipo: 'reels', status: 'ok', formato: 'comentario_data', post_id: 'midia-1' });
  const { comentaFeedPublicado } = await import('../lib/socialServidor.js');
  const mapa = await comentaFeedPublicado(fakeSupabase(db), '2026-12-01');
  assert.equal(mapa.get('midia-1'), 'comentario_data');
});

test('comentários: respeita o limite por hora', async () => {
  const db = novoDb();
  comentarios = Array.from({ length: 10 }, (_, k) => ({ id: `x${k}`, text: `0${(k % 9) + 1}/05/1990`, from: { id: `u${k}` } }));
  const r = await responderComentarios({ supabase: fakeSupabase(db), limite: 3, pausaMs: 0 });
  assert.equal(r.respondidas, 3);
  assert.equal(db.social_respostas.length, 3);
});

test('cron da hora: liga comentários só com SOCIAL_RESPOSTAS=on', async () => {
  const db = novoDb();
  comentarios = [{ id: 'h1', text: '14/07/1990', from: { id: 'u1' } }];
  let r = await tarefasDaHora({ supabase: fakeSupabase(db), data: '2026-11-30' });
  assert.equal(r.comentarios, null);
  process.env.SOCIAL_RESPOSTAS = 'on';
  process.env.SOCIAL_RESPOSTAS_POR_HORA = '5';
  try {
    r = await tarefasDaHora({ supabase: fakeSupabase(db), data: '2026-11-30' });
    assert.equal(r.comentarios.respondidas, 1);
  } finally {
    delete process.env.SOCIAL_RESPOSTAS;
    delete process.env.SOCIAL_RESPOSTAS_POR_HORA;
  }
});

// ── IA falsa ───────────────────────────────────────────────────────────────
function rascunho(dados, ajuste = (x) => x) {
  const f = dados.fatos;
  const nome = f.numero_de_vida ?? f.signo ?? f.signo_a ?? f.autor ?? f.mecanismo ?? 'a semana';
  const capa = dados.tema === 'compat' ? `${f.signo_a} e ${f.signo_b}: ${f.compatibilidade_pct}% de compatibilidade` : `Se você é ${nome}, isso é sobre você`;
  const base = {
    telas: [
      { titulo: capa, texto: dados.tema === 'pensador' ? `${f.autor} propõe olhar pra dentro.` : 'Ninguém te conta por que isso se repete.' },
      { titulo: 'O mecanismo', texto: 'A mesma força que te move é a que te prende quando você não percebe.' },
      { titulo: 'Na vida real', texto: 'Você começa três projetos na mesma semana e termina nenhum.' },
      { titulo: 'A virada', texto: 'O problema é usar sempre a mesma força, não a força em si.' },
      { titulo: 'Pra hoje', texto: 'Escolha uma coisa só e termine.' },
    ],
    legenda: { gancho: capa, texto: ['Linha.', 'Outra linha.'], hashtags: ['#tema'] },
    story: { titulo: 'Dia de escutar', frase: 'A Lua pede menos pressa e mais escuta hoje.' },
    reels: { gancho: capa.slice(0, 80), virada: 'O problema é usar sempre a mesma força, não a força em si.' },
  };
  if (dados.tema === 'semana') {
    base.telas = base.telas.slice(0, 2);
    base.dias = dados.dias.map((d) => ({ data: d.data, conselho: `${d.lua}: um passo por vez.` }));
  }
  return ajuste(base);
}

test('IA: aprovado de primeira → fonte "ia"; prompt leva o guia e os dados', async () => {
  const dados = dadosDoDia('2026-11-30', 6);
  const pedidos = [];
  const chamar = async (sistema, usuario) => {
    pedidos.push({ sistema, usuario });
    return pedidos.length === 1 ? rascunho(dados) : { aprovado: true, problemas: [], conteudo: rascunho(dados) };
  };
  const { conteudo, revisao } = await gerarConteudoDoDia(dados, { chamar });
  assert.equal(conteudo.fonte, 'ia');
  assert.equal(revisao.revisao.aprovado, true);
  assert.ok(pedidos[0].sistema.includes('Comenta MAPA que a gente te manda o link'));
  assert.ok(pedidos[0].usuario.includes('"numero_de_vida": 7'));
  assert.ok(pedidos[1].sistema.includes('Revise o post'));
});

test('IA: revisão reescreve um rascunho com dado errado → "ia-revisada"', async () => {
  const dados = dadosDoDia('2026-11-30', 6); // 7
  const errado = { ...dadosDoDia('2026-11-30', 7) }; // rascunho fala do 8
  let n = 0;
  const chamar = async () => (++n === 1 ? rascunho(errado) : { aprovado: false, problemas: ['número errado'], conteudo: rascunho(dados) });
  const { conteudo } = await gerarConteudoDoDia(dados, { chamar });
  assert.equal(conteudo.fonte, 'ia-revisada');
  assert.ok(conteudo.telas[0].titulo.includes('7'));
});

test('IA: se nada passa na checagem, usa a reserva; IA fora do ar também', async () => {
  const dados = dadosDoDia('2026-11-30', 6);
  const ruim = rascunho(dados, (r) => { r.telas[3].texto = 'Talvez isso garanta dinheiro.'; return r; });
  let n = 0;
  const reprova = async () => (++n === 1 ? ruim : { aprovado: false, problemas: ['hedge'], conteudo: ruim });
  assert.equal((await gerarConteudoDoDia(dados, { chamar: reprova })).conteudo.fonte, 'reserva');
  assert.equal((await gerarConteudoDoDia(dados, { chamar: async () => null })).conteudo.fonte, 'reserva');
  let k = 0;
  const semRevisao = async () => (++k === 1 ? rascunho(dados) : null);
  assert.equal((await gerarConteudoDoDia(dados, { chamar: semRevisao })).conteudo.fonte, 'ia', 'sem revisão, o rascunho só sai se passou na checagem');
  assert.equal((await gerarConteudoDoDia(dados, { chamar: async () => { throw new Error('boom'); } })).conteudo.fonte, 'reserva');
});

test('IA: pedido de revisão pede o veredito com o post dentro (não só o post)', async () => {
  const dados = dadosDoDia('2026-11-30', 6);
  const pedidos = [];
  const chamar = async (sistema, usuario) => {
    pedidos.push(usuario);
    return pedidos.length === 1 ? rascunho(dados) : { aprovado: true, problemas: [], conteudo: rascunho(dados) };
  };
  await gerarConteudoDoDia(dados, { chamar });
  const rev = pedidos[1];
  const ultimo = rev.lastIndexOf('Responda SÓ com um JSON válido');
  assert.ok(ultimo > rev.indexOf('RASCUNHO:'), 'a instrução de resposta vem depois do rascunho');
  assert.ok(rev.slice(ultimo).startsWith('Responda SÓ com um JSON válido, sem texto antes ou depois, neste formato:\n{ "aprovado"'));
  assert.ok(rev.includes('"conteudo"'));
  assert.ok(!pedidos[0].includes('"aprovado"'), 'a geração não pede veredito');
});

test('IA: revisão que devolve só o post (sem "aprovado") vale como reescrita', async () => {
  const dados = dadosDoDia('2026-11-30', 6);
  let n = 0;
  const chamar = async () => (++n === 1 ? rascunho(dados) : rascunho(dados, (r) => { r.telas[4].texto = 'Escolha uma coisa só hoje e termine antes de começar outra.'; return r; }));
  const { conteudo, revisao } = await gerarConteudoDoDia(dados, { chamar });
  assert.equal(conteudo.fonte, 'ia-revisada');
  assert.equal(conteudo.telas[4].texto, 'Escolha uma coisa só hoje e termine antes de começar outra.');
  assert.equal(revisao.revisao.aprovado, null);
});

test('IA: texto longo demais volta pra 2ª rodada de revisão com o problema e sai encurtado', async () => {
  const dados = dadosDoDia('2026-11-30', 6);
  const longo = rascunho(dados, (r) => { r.telas[1].texto = 'Uma frase comprida sobre o mecanismo. '.repeat(10).trim(); return r; });
  const pedidos = [];
  const chamar = async (sistema, usuario) => {
    pedidos.push(usuario);
    if (pedidos.length === 1) return longo;
    if (pedidos.length === 2) return { aprovado: true, problemas: [], conteudo: longo }; // 1ª rodada não encurtou
    return { aprovado: false, problemas: ['tela 2 longa'], conteudo: rascunho(dados) };
  };
  const { conteudo, revisao } = await gerarConteudoDoDia(dados, { chamar });
  assert.equal(pedidos.length, 3);
  assert.match(pedidos[1], /texto da tela 2 longo \(\d+ caracteres; máximo 300/);
  assert.match(pedidos[2], /texto da tela 2 longo \(\d+ caracteres; máximo 300/, 'a 2ª rodada recebe o problema que sobrou');
  assert.equal(conteudo.fonte, 'ia-revisada');
  assert.ok(conteudo.telas.every((t) => t.texto.length <= 300));
  assert.equal(revisao.revisao.length, 2);
});

test('IA: nunca passa de 2 rodadas de revisão', async () => {
  const dados = dadosDoDia('2026-11-30', 6);
  const longo = rascunho(dados, (r) => { r.telas[1].texto = 'x'.repeat(400); return r; });
  let n = 0;
  const chamar = async () => (++n === 1 ? longo : { aprovado: false, problemas: ['longo'], conteudo: longo });
  const { conteudo, revisao } = await gerarConteudoDoDia(dados, { chamar });
  assert.equal(n, 3);
  assert.equal(conteudo.fonte, 'reserva');
  assert.ok(revisao.checagem.some((p) => /longo/.test(p)));
});

test('semana: gera 7 dias, anda cada série 1 vez, não refaz o que já existe', async () => {
  const db = novoDb();
  const sb = fakeSupabase(db);
  const chamar = async (sistema, usuario) => {
    const dados = JSON.parse(usuario.slice(usuario.indexOf('{'), usuario.indexOf('\n}\n') + 2));
    if (sistema.includes('Revise o post')) return null; // sem revisão: vale o rascunho se passar
    // descobre o tema pelos campos dos dados do pedido
    const temas = { signo_a: 'compat', numero_de_vida: 'numero', signo: 'ponto_cego', mecanismo: 'mente', autor: 'pensador', numero_do_exemplo: 'comenta_ano', primeiro_numero_do_exemplo: 'comenta_psico', semana: 'semana' };
    const tema = temas[Object.keys(temas).find((c) => c in dados)];
    return rascunho({ tema, fatos: dados, dias: dados.dias || [] });
  };
  const r = await gerarSemana({ supabase: sb, inicio: '2026-11-30', chamar });
  assert.equal(r.gerados.length, 7);
  assert.equal(db.social_conteudos.length, 7);
  const proximo = Object.fromEntries(db.social_series.map((s) => [s.serie, s.proximo]));
  // ponto_cego andou 1 (terça, 5→6); mente (quarta virou interativo, dez/2026)
  // e pensador não estão mais no rodízio semanal e ficam parados.
  assert.deepEqual(proximo, { numero: 1, ponto_cego: 6, mente: 15, compat: 1, pensador: 0 });
  assert.ok(db.social_conteudos.every((c) => c.conteudo.telas.length === (TEMAS_FIXOS.includes(c.tema) ? 7 : 6) && c.versao));
  assert.deepEqual(db.social_conteudos.map((c) => c.fonte), db.social_conteudos.map((c) => (TEMAS_FIXOS.includes(c.tema) ? 'tabela' : 'ia')), JSON.stringify(db.social_conteudos.map((c) => [c.data, c.fonte, c.revisao])));
  const r2 = await gerarSemana({ supabase: sb, inicio: '2026-11-30', chamar });
  assert.equal(r2.gerados.length, 0);
  assert.equal(r2.pulados, 7);
  const r3 = await gerarSemana({ supabase: sb, inicio: '2026-11-30', dias: 1, refazer: true, chamar });
  assert.equal(r3.gerados.length, 1);
  assert.equal(db.social_series.find((s) => s.serie === 'numero').proximo, 1, 'refazer mantém o item');

  // o cron das 7h usa o conteúdo guardado (não chama a IA de novo)
  await rodar(db, '2026-11-30', ['instagram'], { chamar: async () => { throw new Error('não devia chamar'); } });
  assert.equal(chamadas.publicados.length, 2);
});

test('semana: refazer=true nunca sobrescreve um dia que já começou a sair no ar', async () => {
  const db = novoDb();
  const sb = fakeSupabase(db);
  const chamar = async (sistema, usuario) => {
    const dados = JSON.parse(usuario.slice(usuario.indexOf('{'), usuario.indexOf('\n}\n') + 2));
    if (sistema.includes('Revise o post')) return null;
    const temas = { signo_a: 'compat', numero_de_vida: 'numero', signo: 'ponto_cego', mecanismo: 'mente', autor: 'pensador', exemplo_de_data: 'comenta', semana: 'semana' };
    const tema = temas[Object.keys(temas).find((c) => c in dados)];
    return rascunho({ tema, fatos: dados, dias: dados.dias || [] });
  };
  await gerarSemana({ supabase: sb, inicio: '2026-11-30', chamar });
  const conteudoOriginal = db.social_conteudos.find((c) => c.data === '2026-11-30').conteudo;

  // 2026-11-30 (segunda) já saiu no Instagram; 2026-12-01 não tem nenhum post ainda.
  db.social_posts.push({ data: '2026-11-30', rede: 'instagram', tipo: 'feed', status: 'ok' });

  const r = await gerarSemana({ supabase: sb, inicio: '2026-11-30', dias: 2, refazer: true, chamar });
  assert.deepEqual(r.puladosPublicados, ['2026-11-30']);
  assert.equal(r.gerados.length, 1, 'só 01/12 (sem post ainda) foi regerado');
  assert.equal(r.gerados[0].data, '2026-12-01');
  assert.deepEqual(db.social_conteudos.find((c) => c.data === '2026-11-30').conteudo, conteudoOriginal, 'dia já publicado mantém o conteúdo guardado');
});

test('garantirConteudoDoDia: dia gerado na hora (sem o lote de domingo) também cai na reserva sem quebrar, e avisa (RESEND_API_KEY ausente = sem envio real)', async () => {
  const db = novoDb();
  const sb = fakeSupabase(db);
  // IA sempre reprovada: nunca passa, nem na revisão.
  const chamar = async (sistema) => (sistema.includes('Revise o post') ? { aprovado: false, problemas: ['sempre reprova'] } : { telas: [] });
  const row = await garantirConteudoDoDia(sb, '2026-11-30', { chamar });
  assert.equal(row.conteudo.fonte, 'reserva');
  assert.equal(db.social_conteudos.length, 1);
  assert.equal(db.social_conteudos[0].fonte, 'reserva');
});

test('garantirConteudoDoDia: revalida o que já está guardado contra as regras de HOJE (conteúdo gerado antes de uma mudança de regra)', async () => {
  // Pedido da Bianca (dez/2026): posts gerados no lote de domingo, antes de
  // uma mudança nas regras (ex.: PR novo de clareza), não podem sair como
  // estão — essa função revalida sempre que lê o que já está guardado.
  const db = novoDb();
  const sb = fakeSupabase(db);
  const dados = dadosDoDia('2026-12-04', 0, 'numero'); // número 1
  const bom = reservaDoDia(dados, { respostas: false }); // bot desligado no teste: a chamada sai como está
  // Telas de menos (< 5): violação que validarConteudo sempre pega, sem
  // depender de nenhum dado do dia (nada de exceção por categoria aqui).
  const quebrado = { ...bom, telas: bom.telas.slice(0, 2) };
  db.social_conteudos.push({
    data: '2026-12-04', tema: 'numero', serie: 'numero', indice: 0, item: '1',
    conteudo: quebrado, fonte: 'ia', revisao: null, versao: 'v-velha', gerado_em: '2026-11-29T12:00:00Z',
  });

  const row = await garantirConteudoDoDia(sb, '2026-12-04');
  assert.ok(validarConteudo(row.conteudo, dados).ok, 'o que a função devolve passa nas regras de hoje');
  assert.notDeepEqual(row.conteudo, quebrado, 'não devolveu o conteúdo quebrado');
  // a linha no banco não foi reescrita — só o que sai pra postar trocou.
  assert.deepEqual(db.social_conteudos[0].conteudo, quebrado);

  // Conteúdo guardado que ainda passa nas regras de hoje: devolve do jeito que está.
  db.social_conteudos[0] = { ...db.social_conteudos[0], data: '2026-12-04', conteudo: bom };
  const row2 = await garantirConteudoDoDia(sb, '2026-12-04');
  assert.deepEqual(row2.conteudo, bom);
});

test('conteudoParaArte: mesma revalidação — a arte nunca desenha um texto que a legenda do post não vai mais usar', async () => {
  const db = novoDb();
  const sb = fakeSupabase(db);
  const dados = dadosDoDia('2026-12-04', 0, 'numero');
  const bom = reservaDoDia(dados, { respostas: false }); // bot desligado no teste: a chamada sai como está
  const quebrado = { ...bom, telas: bom.telas.slice(0, 2) };
  db.social_conteudos.push({
    data: '2026-12-04', tema: 'numero', serie: 'numero', indice: 0, item: '1',
    conteudo: quebrado, fonte: 'ia', revisao: null, versao: 'v-velha', gerado_em: '2026-11-29T12:00:00Z',
  });

  const { conteudo } = await conteudoParaArte(sb, '2026-12-04');
  assert.ok(validarConteudo(conteudo, dados).ok);
  assert.notDeepEqual(conteudo, quebrado);
});

// ── Instagram: token e caminhos ────────────────────────────────────────────
test('token do Instagram: renova, guarda e usa o do banco; token novo na variável vence o do banco', async () => {
  assert.ok(precisaRenovar({ expiraEm: null, tentouEm: null }));
  const agora = Date.parse('2026-11-23T10:00:00Z');
  assert.ok(!precisaRenovar({ expiraEm: '2027-01-20T00:00:00Z' }, agora));
  assert.ok(precisaRenovar({ expiraEm: '2026-12-05T00:00:00Z' }, agora));

  const db = novoDb();
  const sb = fakeSupabase(db);
  assert.equal((await tokenInstagram(sb)).token, 'token-renovado');
  assert.equal(db.social_tokens[0].env_hash, hashToken('token-da-variavel'));
  await tokenInstagram(sb);
  assert.equal(chamadas.refresh, 1, 'não renova de novo com 60 dias pela frente');
  process.env.INSTAGRAM_ACCESS_TOKEN = 'outro-token';
  await tokenInstagram(sb);
  assert.equal(chamadas.refresh, 2);
  process.env.INSTAGRAM_ACCESS_TOKEN = 'token-da-variavel';
});

test('modo do Instagram e token de usuário do sistema (graph.facebook.com, sem renovar)', async () => {
  assert.equal(modoInstagram('EAAGm0PX4ZCpsBAxyz', undefined), 'facebook');
  assert.equal(modoInstagram('IGAAJx1234', undefined), 'instagram');
  assert.equal(modoInstagram('IGAAJx1234', 'facebook'), 'facebook');
  process.env.INSTAGRAM_ACCESS_TOKEN = 'EAAsuat-de-teste';
  try {
    const db = novoDb();
    assert.deepEqual(await tokenInstagram(fakeSupabase(db)), { token: 'EAAsuat-de-teste', modo: 'facebook' });
    await rodar(db, '2026-11-30');
    assert.equal(chamadas.refresh, 0);
    for (const c of chamadas.containers) assert.ok(c.url.startsWith(`https://graph.facebook.com/v24.0/${IG_ID}/media`), c.url);
    const ok = await conferirContaInstagram();
    assert.equal(ok.ok, true);
    assert.ok(!JSON.stringify(ok).includes('EAAsuat'));
  } finally {
    process.env.INSTAGRAM_ACCESS_TOKEN = 'token-da-variavel';
  }
  await publicarNoInstagram({ token: 'IGAAantigo', tipo: 'story', imageUrl: `${BASE}/x.jpg` });
  assert.ok(chamadas.containers.at(-1).url.startsWith(`https://graph.instagram.com/v24.0/${IG_ID}/media`));
});

test('debug do token: app que gerou, tipo, permissões, o que falta e validade, sem devolver o token', async () => {
  const { inspecionarToken } = await import('../lib/instagram.js');
  const r = await inspecionarToken({ token: 'EAAsegredo123', igId: IG_ID });
  assert.equal(r.ok, true);
  assert.equal(r.app_id, '123456');
  assert.equal(r.app, 'Intuitive Social');
  assert.equal(r.tipo, 'token de usuário do sistema');
  assert.equal(r.expira, 'nunca');
  assert.equal(r.acesso_aos_dados_expira, 'nunca');
  assert.equal(r.criado_em, new Date(1764000000 * 1000).toISOString());
  assert.deepEqual(r.faltando, [
    'instagram_manage_insights (desempenho dos Reels na prévia)',
    'instagram_manage_messages (resposta privada (direct) a comentário — melhor esforço, segue sem ela)',
  ]);
  assert.equal(r.conta_instagram_coberta, true);
  assert.ok(!JSON.stringify(r).includes('EAAsegredo123'), 'nunca devolve o token');
  // a Meta recusou o debug_token: ao menos quem é e as permissões
  debugFalha = true;
  const r2 = await inspecionarToken({ token: 'EAAsegredo123', igId: IG_ID });
  assert.equal(r2.usuario, 'Automação Social');
  assert.deepEqual(r2.permissoes, ['instagram_basic']);
  assert.equal(r2.faltando.length, 6);
  assert.match(r2.aviso, /debug_token recusado/);
  assert.ok(!JSON.stringify(r2).includes('EAAsegredo123'));
  // token do login do Instagram: não tem debug_token
  const r3 = await inspecionarToken({ token: 'IGAAsegredo', igId: IG_ID });
  assert.equal(r3.modo, 'instagram');
  assert.equal(r3.conta, 'conta_teste');
  assert.ok(!JSON.stringify(r3).includes('IGAAsegredo'));
  assert.equal((await inspecionarToken({ token: '' })).ok, false);
});

// ── Reels pelo GitHub Actions (motor padrão) ───────────────────────────────
test('motor do Reels: on/github = GitHub Actions; creatomate = alternativa; vazio = sem Reels', () => {
  assert.equal(motorReels('on'), 'github');
  assert.equal(motorReels('github'), 'github');
  assert.equal(motorReels('creatomate'), 'creatomate');
  assert.equal(motorReels('off'), null);
  assert.equal(motorReels(undefined), null);
});

test('GitHub: trabalho → upload → publicar → Instagram processa → publicado, 1 por dia', async () => {
  process.env.SOCIAL_REELS = 'on';
  process.env.SOCIAL_AUTOMACAO = 'instagram';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-publica';
  try {
    const db = { ...novoDb(), storage: { reels: new Set(['2026-11-01-velho.mp4', '2026-11-29-ontem.mp4']) } };
    bancoAtual = db;
    const sb = fakeSupabase(db);

    // o cron das 7h não começa Reels no motor GitHub
    await rodar(db, '2026-11-30');
    assert.equal(chamadas.renders.length, 0);
    assert.equal(db.social_posts.some((p) => p.tipo === 'reels'), false);

    const t = await trabalhoDoReels({ supabase: sb, data: '2026-11-30', baseUrl: BASE, segredo: 'segredo' });
    assert.ok(!t.pular, t.pular);
    assert.equal(t.fps, 30);
    assert.equal(t.duracao, 9);
    const versao = versaoServida(db, '2026-11-30');
    assert.equal(t.upload.caminho, caminhoDoReels('2026-11-30', versao));
    assert.equal(t.upload.apikey, 'anon-publica');
    assert.ok(db.uploadsPedidos[0].upsert);
    // a página da animação vem assinada com o conteúdo do dia
    const pag = new URL(t.pagina);
    assert.equal(pag.pathname, '/social/reels/2026-11-30');
    assert.ok(conferirAssinatura({ data: '2026-11-30', formato: 'reels', indice: 0, v: versao, t: pag.searchParams.get('t') }, 'segredo'));
    // limpeza: vídeo de mais de 7 dias sai do bucket, o de ontem fica
    assert.deepEqual([...db.storage.reels], ['2026-11-29-ontem.mp4']);

    // publicar antes de o vídeo estar no bucket = erro claro
    await assert.rejects(publicarReelsDoArquivo({ supabase: sb, data: '2026-11-30', caminho: t.upload.caminho }), /não está no bucket/);
    db.social_posts = db.social_posts.filter((p) => p.tipo !== 'reels');
    await assert.rejects(publicarReelsDoArquivo({ supabase: sb, data: '2026-11-30', caminho: '../x.mp4' }), /inválido/);

    db.storage.reels.add(t.upload.caminho); // o workflow subiu
    const r = await publicarReelsDoArquivo({ supabase: sb, data: '2026-11-30', caminho: t.upload.caminho });
    assert.ok(r.ok);
    const c = chamadas.containers.find((x) => x.tipo === 'REELS');
    assert.equal(c.video, `${SB}/object/public/reels/${t.upload.caminho}`);
    assert.equal(c.feed, 'true');
    const reels = () => db.social_posts.find((p) => p.tipo === 'reels');
    assert.equal(reels().status, 'aguardando');
    assert.equal(reels().etapa, 'container');

    // 2ª chamada (repescagem do workflow) não duplica
    assert.equal((await publicarReelsDoArquivo({ supabase: sb, data: '2026-11-30', caminho: t.upload.caminho })).pulado, 'já publicado ou em andamento');
    assert.match((await trabalhoDoReels({ supabase: sb, data: '2026-11-30', baseUrl: BASE, segredo: 'segredo' })).pular, /processando/);

    await avancarReels({ supabase: sb });
    assert.equal(reels().status, 'ok');
    assert.match((await trabalhoDoReels({ supabase: sb, data: '2026-11-30', baseUrl: BASE, segredo: 'segredo' })).pular, /já foi publicado/);
  } finally {
    delete process.env.SOCIAL_REELS;
    delete process.env.SOCIAL_AUTOMACAO;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    bancoAtual = null;
  }
});

test('publicarReelsDoArquivo: TikTok tem trava própria — falha mesmo com o Instagram já publicado tenta de novo sozinho', async () => {
  // Bug achado pela Bianca (dez/2026): antes, a função retornava "pulado"
  // assim que o Instagram já estava publicado, e o bloco do TikTok (mais
  // abaixo) nunca era alcançado de novo — um TikTok que tivesse falhado (ou
  // SOCIAL_AUTOMACAO sem 'tiktok' naquele dia) não tinha como ser tentado
  // de novo. NEXT_PUBLIC_SUPABASE_URL fica apagada no setup deste arquivo
  // (linha ~163): getStoredTokens() do TikTok sempre falha com "ausentes",
  // o que serve aqui como a falha determinística do TikTok nas duas chamadas.
  process.env.SOCIAL_AUTOMACAO = 'instagram,tiktok';
  try {
    const db = { ...novoDb(), storage: { reels: new Set(['2026-12-05-abc123.mp4']) } };
    bancoAtual = db;
    const sb = fakeSupabase(db);

    const r1 = await publicarReelsDoArquivo({ supabase: sb, data: '2026-12-05', caminho: '2026-12-05-abc123.mp4' });
    assert.ok(r1.ok, JSON.stringify(r1)); // Instagram publicou

    const ig = () => db.social_posts.find((p) => p.rede === 'instagram' && p.tipo === 'reels');
    const tt = () => db.social_posts.find((p) => p.rede === 'tiktok' && p.tipo === 'reels');
    assert.equal(ig().status, 'aguardando');
    assert.equal(tt().status, 'erro');
    assert.match(tt().erro, /ausentes/);
    assert.equal(tt().tentativas, 1);

    // 2ª chamada (repescagem do workflow): Instagram já está feito (pula),
    // mas o TikTok tem que tentar de novo sozinho — tentativas sobe pra 2.
    const r2 = await publicarReelsDoArquivo({ supabase: sb, data: '2026-12-05', caminho: '2026-12-05-abc123.mp4' });
    assert.equal(r2.pulado, 'já publicado ou em andamento'); // é o retorno do Instagram (já feito)
    assert.equal(ig().status, 'aguardando'); // não mexeu de novo no Instagram
    assert.equal(tt().status, 'erro');
    assert.equal(tt().tentativas, 2, 'o TikTok tentou de novo, independente do Instagram já estar pronto');
  } finally {
    delete process.env.SOCIAL_AUTOMACAO;
    bancoAtual = null;
  }
});

test('legenda do TikTok: a semana gerada já grava (carrossel + vídeo); o Reels que vai pro TikTok grava o formato real; guardada não muda', async () => {
  const db = { ...novoDb(), storage: { reels: new Set(['2026-12-05-abc123.mp4']) } };
  bancoAtual = db;
  const sb = fakeSupabase(db);
  try {
    await gerarSemana({ supabase: sb, inicio: '2026-11-30', chamar: async () => null }); // IA fora: reserva
    assert.equal(db.social_conteudos.length, 7);
    for (const c of db.social_conteudos) {
      const l = c.tiktok_legendas;
      assert.ok(l, `${c.data}: legenda do TikTok gravada junto`);
      assert.equal(l.versao_conteudo, versaoServida(db, c.data));
      assert.match(l.carrossel, /link no perfil/i);
      assert.doesNotMatch(l.carrossel, /link na bio/i);
      assert.equal(l.formato_previsto, 'card', 'chaves do Reels desligadas = card de 9s');
      assert.equal(l.video.card, l.carrossel);
    }

    // com o interativo ligado, a terça (carta) ganha a legenda das 3 cartas, sem mexer na do carrossel
    process.env.SOCIAL_REELS_INTERATIVO = 'on';
    const antes = db.social_conteudos.find((c) => c.data === '2026-12-01').tiktok_legendas;
    const l = await garantirLegendasTikTok(sb, '2026-12-01');
    assert.equal(l.formato_previsto, 'carta');
    assert.match(l.video.carta, /Comenta qual você escolheu\./);
    assert.equal(l.carrossel, antes.carrossel);
    assert.equal(l.gerado_em, antes.gerado_em);
    assert.deepEqual(db.social_conteudos.find((c) => c.data === '2026-12-01').tiktok_legendas, l, 'gravada no banco');

    // sábado: o vídeo saiu como card (sem roteiro interativo guardado) e foi pro TikTok
    process.env.SOCIAL_AUTOMACAO = 'instagram,tiktok';
    await publicarReelsDoArquivo({ supabase: sb, data: '2026-12-05', caminho: '2026-12-05-abc123.mp4' });
    const sab = db.social_conteudos.find((c) => c.data === '2026-12-05').tiktok_legendas;
    assert.equal(sab.formato_real, 'card');
    assert.equal(sab.formato_previsto, 'carta');
    assert.ok(sab.video.card && sab.video.carta);
  } finally {
    delete process.env.SOCIAL_REELS_INTERATIVO;
    delete process.env.SOCIAL_AUTOMACAO;
    bancoAtual = null;
  }
});

test('GitHub: motor desligado ou Creatomate → workflow não faz nada; sem bucket → erro com a migração', async () => {
  const db = { ...novoDb(), storage: {} };
  const sb = fakeSupabase(db);
  process.env.SOCIAL_AUTOMACAO = 'on';
  try {
    assert.match((await trabalhoDoReels({ supabase: sb, data: '2026-11-30', baseUrl: BASE, segredo: 's' })).pular, /SOCIAL_REELS/);
    process.env.SOCIAL_REELS = 'creatomate';
    assert.match((await trabalhoDoReels({ supabase: sb, data: '2026-11-30', baseUrl: BASE, segredo: 's' })).pular, /creatomate/);
    process.env.SOCIAL_REELS = 'on';
    await assert.rejects(trabalhoDoReels({ supabase: sb, data: '2026-11-30', baseUrl: BASE, segredo: 's' }), /0026/);
  } finally {
    delete process.env.SOCIAL_REELS;
    delete process.env.SOCIAL_AUTOMACAO;
  }
});

test('GitHub: o cron da hora avisa se o Reels não chegou até o meio-dia', async () => {
  process.env.SOCIAL_REELS = 'on';
  try {
    const db = novoDb();
    const manha = await tarefasDaHora({ supabase: fakeSupabase(db), data: '2026-11-30', agora: new Date('2026-11-30T13:00:00Z') }); // 10h
    assert.equal(manha.reels.erros.length, 0);
    const tarde = await tarefasDaHora({ supabase: fakeSupabase(db), data: '2026-11-30', agora: new Date('2026-11-30T15:30:00Z') }); // 12h30
    assert.match(tarde.reels.erros[0].erro, /GitHub Actions/);
    assert.equal(db.social_alertas[0].ultimo, '2026-11-30', '1 e-mail por dia');
  } finally {
    delete process.env.SOCIAL_REELS;
  }
});

test('GitHub: o cron da hora dispara o workflow a partir das 7h se o Reels não saiu', async () => {
  process.env.SOCIAL_REELS = 'on';
  try {
    const db = novoDb();
    const disparos = [];
    const fetchGithub = async (url, opts = {}) => {
      if (url.includes('/runs?')) return new Response(JSON.stringify({ workflow_runs: [] }), { status: 200 });
      disparos.push(url);
      return new Response(null, { status: 204 });
    };
    const github = { token: 'tk', repo: 'dona/repo', ref: 'main' };
    const cedo = await tarefasDaHora({ supabase: fakeSupabase(db), data: '2026-11-30', agora: new Date('2026-11-30T09:10:00Z'), github, fetchGithub }); // 6h10
    assert.equal(cedo.disparo, null, 'antes das 7h não dispara');
    const sete = await tarefasDaHora({ supabase: fakeSupabase(db), data: '2026-11-30', agora: new Date('2026-11-30T10:10:00Z'), github, fetchGithub }); // 7h10
    assert.deepEqual(sete.disparo, { disparado: true });
    assert.equal(disparos.length, 1);
    assert.equal(sete.reels.erros.length, 0, 'antes do meio-dia não avisa');
    // com o Reels do dia já registrado, não dispara mais
    db.social_posts.push({ data: '2026-11-30', rede: 'instagram', tipo: 'reels', status: 'ok' });
    const oito = await tarefasDaHora({ supabase: fakeSupabase(db), data: '2026-11-30', agora: new Date('2026-11-30T11:10:00Z'), github, fetchGithub });
    assert.equal(oito.disparo, null);
    assert.equal(disparos.length, 1);
  } finally {
    delete process.env.SOCIAL_REELS;
  }
});

test('GitHub: sem token o aviso das 12h ensina a configurar; disparo com erro entra no aviso', async () => {
  process.env.SOCIAL_REELS = 'on';
  try {
    const semToken = await tarefasDaHora({ supabase: fakeSupabase(novoDb()), data: '2026-11-30', agora: new Date('2026-11-30T15:30:00Z'), github: null });
    assert.match(semToken.reels.erros[0].erro, /GITHUB_TOKEN_REELS/);
    const quebrado = await tarefasDaHora({ supabase: fakeSupabase(novoDb()), data: '2026-11-30', agora: new Date('2026-11-30T15:30:00Z'),
      github: { token: 'x', repo: 'a/b', ref: 'main' }, fetchGithub: async () => new Response('Bad credentials', { status: 401 }) });
    assert.equal(quebrado.disparo.disparado, false);
    assert.match(quebrado.reels.erros[0].erro, /disparo pelo site falhou.*401/);
  } finally {
    delete process.env.SOCIAL_REELS;
  }
});

// ── Reels NARRADO (SOCIAL_REELS_NARRADO=on) ────────────────────────────────
import { TABELA_NARRADOS, caminhoDaPrevia } from '../lib/socialServidor.js';
import { textoNarrado, duracaoDoVideo, DURACAO_MAX_NARRADO, VERSAO_ROTEIRO } from '../lib/reelsRoteiro.js';

// Roteiro falso que passa nas regras de QUALQUER dia (formato de 16/12/2026,
// até 20s): o gancho diz o número ou o signo do pedido (identificação, nunca
// previsão) e a redefinição troca o jeito de ver isso por uma imagem concreta.
function roteiroDoPedido(usuario) {
  const numero = /"numero_de_vida": (\d+)/.exec(usuario)?.[1];
  const signo = /"signo": "([^"]+)"/.exec(usuario)?.[1];
  const quem = numero ? `Se você é ${numero}` : `Quem é de ${signo || 'Leão'}`;
  const ganchos = [
    `${quem}, pede ajuda só quando já pensou em tudo.`,
    `${quem}, guarda a dúvida até ela virar silêncio.`,
    `${quem}, sente tudo antes e fala por último.`,
  ];
  return {
    ganchos,
    redefinicao: 'O que parece travar é maré baixa: o fundo aparece sem pressa nenhuma.',
    pratica: 'Quando a dúvida aparecer hoje, conta ela pra uma pessoa.',
    legenda: { gancho: 'ignorado: a 1ª linha é sempre o gancho falado', texto: ['Processar por dentro antes de mostrar cansa.', 'A dúvida guardada é só o fundo aparecendo.'] },
  };
}
// IA falsa: post → null (sai a reserva); roteiro → o roteiro acima; revisão → aprova com o gancho 2.
const iaNarrado = (contador = { roteiro: 0 }) => async (sistema, usuario) => {
  if (!sistema.includes('ESTE TEXTO É FALADO')) return null;
  contador.roteiro += 1;
  if (sistema.includes('editora-chefe')) return { aprovado: true, problemas: [], gancho_escolhido: 2, conteudo: roteiroDoPedido(usuario) };
  return roteiroDoPedido(usuario);
};
const ENV_NARRADO = { SOCIAL_REELS: 'on', SOCIAL_AUTOMACAO: 'instagram', SOCIAL_REELS_NARRADO: 'on', ELEVENLABS_API_KEY: 'chave-eleven', ELEVENLABS_VOICE_ID: 'voz-1', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon' };
async function comEnv(env, fn) {
  const antes = {};
  for (const [k, v] of Object.entries(env)) { antes[k] = process.env[k]; if (v == null) delete process.env[k]; else process.env[k] = v; }
  try { return await fn(); } finally {
    for (const [k, v] of Object.entries(antes)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  }
}
const dbNarrado = () => ({ ...novoDb(), social_reels_narrados: [], social_narracao_uso: [], storage: { reels: new Set() } });

test('narrado: trabalho gera roteiro + narração (1 vez), página narrada assinada, legenda do roteiro no Reels', async () => {
  await comEnv(ENV_NARRADO, async () => {
    const db = dbNarrado();
    bancoAtual = db;
    const sb = fakeSupabase(db);
    const ia = { roteiro: 0 };
    const t = await trabalhoDoReels({ supabase: sb, data: '2026-11-26', baseUrl: BASE, segredo: 'segredo', chamar: iaNarrado(ia) });
    assert.equal(t.narrado, true, t.aviso);
    const linha = db[TABELA_NARRADOS][0];
    assert.equal(linha.roteiro.gancho, linha.roteiro.ganchos[2], 'o gancho escolhido pela revisão');
    assert.equal(linha.texto, textoNarrado(linha.roteiro));
    // ElevenLabs: endpoint com timestamps, modelo multilíngue v2, a voz e a chave das variáveis
    assert.equal(chamadas.eleven.length, 1);
    assert.match(chamadas.eleven[0].url, /\/text-to-speech\/voz-1\/with-timestamps\?output_format=mp3_44100_128$/);
    assert.equal(chamadas.eleven[0].corpo.model_id, 'eleven_multilingual_v2');
    assert.equal(chamadas.eleven[0].corpo.text, linha.texto);
    assert.equal(chamadas.eleven[0].chave, 'chave-eleven');
    // MP3 no bucket, conta de caracteres do mês, tempo das palavras
    const mp3 = db.uploadsFeitos.find((u) => u.p.endsWith('.mp3'));
    assert.equal(mp3.tipo, 'audio/mpeg');
    assert.match(mp3.p, /^2026-11-26-narracao-[0-9a-f]{10}\.mp3$/);
    assert.equal(db.social_narracao_uso.length, 1);
    assert.equal(db.social_narracao_uso[0].caracteres, linha.texto.length);
    assert.equal(t.narracao.audio, `${SB}/object/public/reels/${mp3.p}`);
    assert.equal(t.narracao.palavras.length, linha.texto.split(/\s+/).length);
    assert.equal(t.duracao, duracaoDoVideo(t.narracao.palavras));
    assert.ok(t.duracao > 5 && t.duracao <= DURACAO_MAX_NARRADO, `${t.duracao}s`);
    // o elemento visual do tema vai junto (quinta = número) e o gancho falado diz o número
    assert.equal(linha.roteiro.versao, VERSAO_ROTEIRO);
    assert.equal(t.narracao.visual.tipo, 'numero');
    assert.ok(linha.roteiro.gancho.includes(t.narracao.visual.valor));
    const pag = new URL(t.pagina);
    assert.equal(pag.searchParams.get('n'), '1');
    assert.ok(conferirAssinatura({ data: '2026-11-26', formato: 'reels-narrado', indice: 0, v: versaoServida(db, '2026-11-26'), t: pag.searchParams.get('t') }, 'segredo'));
    assert.ok(!conferirAssinatura({ data: '2026-11-26', formato: 'reels', indice: 0, v: versaoServida(db, '2026-11-26'), t: pag.searchParams.get('t') }, 'segredo'), 'a assinatura do narrado não abre o card');

    // repescagem: não chama a IA nem o ElevenLabs de novo
    const ia2 = ia.roteiro;
    const t2 = await trabalhoDoReels({ supabase: sb, data: '2026-11-26', baseUrl: BASE, segredo: 'segredo', chamar: iaNarrado(ia) });
    assert.equal(t2.narrado, true);
    assert.equal(ia.roteiro, ia2);
    assert.equal(chamadas.eleven.length, 1);

    // publicado com a legenda do roteiro (+ chamada e hashtags)
    db.storage.reels.add(t.upload.caminho);
    const r = await publicarReelsDoArquivo({ supabase: sb, data: '2026-11-26', caminho: t.upload.caminho, narrado: true });
    assert.ok(r.ok);
    const c = chamadas.containers.find((x) => x.tipo === 'REELS');
    assert.ok(c.legenda.startsWith(linha.roteiro.gancho), 'a 1ª linha da legenda é o gancho falado');
    assert.match(c.legenda, /Link na bio\./);
    assert.match(c.legenda, /#numerologia/);
  });
  bancoAtual = null;
});

test('narrado: qualquer falha cai no card de 9s (ElevenLabs fora, limite do mês, sem migração, IA reprovada, chave desligada, card=1)', async () => {
  await comEnv(ENV_NARRADO, async () => {
    const card = (t) => { assert.equal(t.narrado, false); assert.ok(!new URL(t.pagina).searchParams.get('n')); assert.equal(t.duracao, 9); };
    // ElevenLabs recusando
    elevenFalha = true;
    let db = dbNarrado();
    let t = await trabalhoDoReels({ supabase: fakeSupabase(db), data: '2026-11-26', baseUrl: BASE, segredo: 's', chamar: iaNarrado() });
    card(t);
    assert.match(t.aviso, /ElevenLabs: Invalid API key/);
    assert.equal(db.social_narracao_uso.length, 0, 'nada cobrado, nada contado');
    elevenFalha = false;

    // limite do mês: nem chama o ElevenLabs
    chamadas.eleven = [];
    await comEnv({ ELEVENLABS_LIMITE_MES: '200' }, async () => {
      db = dbNarrado();
      t = await trabalhoDoReels({ supabase: fakeSupabase(db), data: '2026-11-26', baseUrl: BASE, segredo: 's', chamar: iaNarrado() });
      card(t);
      assert.match(t.aviso, /limite do ElevenLabs do mês atingido \(0 de 200/);
      assert.equal(chamadas.eleven.length, 0);
    });
    // limite somado no mês: o uso guardado conta
    db = dbNarrado();
    const { mesBrasilia } = await import('../lib/elevenlabs.js');
    db.social_narracao_uso.push({ mes: mesBrasilia(), caracteres: 24900 });
    t = await trabalhoDoReels({ supabase: fakeSupabase(db), data: '2026-11-26', baseUrl: BASE, segredo: 's', chamar: iaNarrado() });
    card(t);
    assert.match(t.aviso, /24900 de 25000/);

    // sem a migração 0028
    db = { ...novoDb(), storage: { reels: new Set() } };
    t = await trabalhoDoReels({ supabase: fakeSupabase(db), data: '2026-11-26', baseUrl: BASE, segredo: 's', chamar: iaNarrado() });
    card(t);
    assert.match(t.aviso, /0028/);

    // bucket ainda sem audio/mpeg (0028 não rodou inteira)
    db = { ...dbNarrado(), mimesPermitidos: ['video/mp4'] };
    t = await trabalhoDoReels({ supabase: fakeSupabase(db), data: '2026-11-26', baseUrl: BASE, segredo: 's', chamar: iaNarrado() });
    card(t);
    assert.match(t.aviso, /audio\/mpeg/);

    // IA reprovando o roteiro (sem gatilho na prática, sempre)
    db = dbNarrado();
    const iaRuim = async (s, u) => {
      if (!s.includes('ESTE TEXTO É FALADO')) return null;
      const r = roteiroDoPedido(u);
      r.pratica = 'Respire fundo e diga que vai pensar com calma antes.';
      return s.includes('editora-chefe') ? { aprovado: false, problemas: ['prática'], gancho_escolhido: 0, conteudo: r } : r;
    };
    t = await trabalhoDoReels({ supabase: fakeSupabase(db), data: '2026-11-26', baseUrl: BASE, segredo: 's', chamar: iaRuim });
    card(t);
    assert.match(t.aviso, /roteiro narrado reprovado/);

    // card=1 (o workflow pede quando o vídeo narrado falha lá)
    db = dbNarrado();
    t = await trabalhoDoReels({ supabase: fakeSupabase(db), data: '2026-11-26', baseUrl: BASE, segredo: 's', chamar: iaNarrado(), card: true });
    card(t);
    assert.equal(t.aviso, undefined);
    assert.equal(db[TABELA_NARRADOS].length, 0);
  });
  // chave desligada: card, sem IA de roteiro e sem aviso
  await comEnv({ ...ENV_NARRADO, SOCIAL_REELS_NARRADO: null }, async () => {
    const ia = { roteiro: 0 };
    const t = await trabalhoDoReels({ supabase: fakeSupabase(dbNarrado()), data: '2026-11-26', baseUrl: BASE, segredo: 's', chamar: iaNarrado(ia) });
    assert.equal(t.narrado, false);
    assert.equal(t.aviso, undefined);
    assert.equal(ia.roteiro, 0);
  });
});

test('narrado: prévia ignora as travas de publicação, salva -previa.mp4 e nunca publica', async () => {
  await comEnv({ ...ENV_NARRADO, SOCIAL_REELS_NARRADO: null }, async () => {
    const db = dbNarrado();
    bancoAtual = db;
    db.social_posts.push({ data: '2026-11-26', rede: 'instagram', tipo: 'reels', status: 'ok' });
    const sb = fakeSupabase(db);
    const t = await trabalhoDoReels({ supabase: sb, data: '2026-11-26', baseUrl: BASE, segredo: 's', chamar: iaNarrado(), previa: true });
    assert.equal(t.narrado, true, 'prévia é sempre narrada, mesmo com a chave desligada');
    assert.equal(t.previa, true);
    assert.equal(t.upload.caminho, caminhoDaPrevia('2026-11-26'));
    db.storage.reels.add(t.upload.caminho);
    await assert.rejects(publicarReelsDoArquivo({ supabase: sb, data: '2026-11-26', caminho: t.upload.caminho }), /prévia/);
    // falha na prévia aparece como erro (não vira card)
    elevenFalha = true;
    const db2 = dbNarrado();
    await assert.rejects(trabalhoDoReels({ supabase: fakeSupabase(db2), data: '2026-11-26', baseUrl: BASE, segredo: 's', chamar: iaNarrado(), previa: true }), /ElevenLabs/);
  });
  bancoAtual = null;
});

test('narrado: a geração de domingo escreve os roteiros falados da semana (narração fica pro dia)', async () => {
  await comEnv(ENV_NARRADO, async () => {
    const db = dbNarrado();
    const r = await gerarSemana({ supabase: fakeSupabase(db), inicio: '2026-11-30', chamar: iaNarrado() });
    assert.equal(r.narrados.length, 7);
    assert.ok(r.narrados.every((n) => n.fonte && !n.erro), JSON.stringify(r.narrados));
    assert.equal(db[TABELA_NARRADOS].length, 7);
    assert.ok(db[TABELA_NARRADOS].every((l) => l.audio_caminho === null), 'sem gastar ElevenLabs no domingo');
    assert.equal(chamadas.eleven.length, 0);
    // fechamento alterna (sem resposta automática: salva / manda)
    assert.deepEqual(new Set(db[TABELA_NARRADOS].map((l) => l.roteiro.fechamentoTipo)), new Set(['salva', 'manda']));
  });
});

// ── Reels interativo (SOCIAL_REELS_INTERATIVO=on, migração 0029) ───────────
const ENV_INTERATIVO = { ...ENV_NARRADO, SOCIAL_REELS_NARRADO: null, SOCIAL_REELS_INTERATIVO: 'on' };
const dbInterativo = () => ({ ...dbNarrado(), social_reels_interativos: [] });
const TERCA = '2026-12-01'; // carta
const QUINTA = '2026-12-03'; // narrado

test('interativo: dia de carta → 1 narração por trecho, linha do tempo, página n=2 assinada; repescagem não narra de novo; legenda pede o comentário', async () => {
  const { roteiroInterativo, textoDoSegmento } = await import('../lib/reelsInterativo.js');
  const { FONTES_INTERATIVO } = await import('../lib/socialServidor.js');
  await comEnv(ENV_INTERATIVO, async () => {
    const db = dbInterativo();
    bancoAtual = db;
    const sb = fakeSupabase(db);
    const ia = { roteiro: 0 };
    const t = await trabalhoDoReels({ supabase: sb, data: TERCA, baseUrl: BASE, segredo: 'segredo', chamar: iaNarrado(ia) });
    assert.equal(t.interativo, 'carta', t.aviso);
    assert.equal(t.narrado, true);
    assert.equal(t.aviso, undefined);
    assert.equal(ia.roteiro, 0, 'o interativo não usa IA: sai das tabelas do site');
    const r = roteiroInterativo(TERCA, 'carta', FONTES_INTERATIVO);
    // 2 trechos (antes e depois do contador), cada um narrado 1 vez com o texto exato
    assert.deepEqual(chamadas.eleven.map((c) => c.corpo.text), r.segmentos.map(textoDoSegmento));
    assert.ok(chamadas.eleven.every((c) => c.corpo.model_id === 'eleven_multilingual_v2' && /\/voz-1\/with-timestamps/.test(c.url)));
    const mp3s = db.uploadsFeitos.filter((u) => u.p.endsWith('.mp3'));
    assert.deepEqual(mp3s.map((u) => u.p.replace(/-[0-9a-f]{10}\.mp3$/, '')), ['2026-12-01-interativo-escolha', '2026-12-01-interativo-revelacao']);
    assert.ok(mp3s.every((u) => u.tipo === 'audio/mpeg'));
    assert.equal(db.social_narracao_uso.reduce((s, x) => s + x.caracteres, 0), r.segmentos.map(textoDoSegmento).join('').length);
    // o que a página recebe: vozes com o segundo de entrada, cena e eventos
    const row = db.social_reels_interativos[0];
    assert.equal(row.formato, 'carta');
    assert.ok(row.narrado_em && !row.publicado_em);
    assert.equal(t.duracao, row.linha.duracao);
    assert.deepEqual(t.narracao.vozes.map((v) => v.inicio), row.linha.vozes.map((v) => v.inicio));
    assert.equal(t.narracao.vozes[0].inicio, 0.5);
    assert.ok(t.narracao.vozes[1].inicio > t.narracao.vozes[0].inicio + 3, 'a revelação entra depois do contador');
    assert.ok(t.narracao.vozes.every((v, k) => v.audio === `${SB}/object/public/reels/${mp3s[k].p}`));
    assert.equal(t.narracao.cena.cartas.length, 3);
    assert.equal(t.narracao.eventos.revelar.length, 3);
    assert.ok(t.narracao.eventos.contador.fim > t.narracao.eventos.contador.ini);
    const pag = new URL(t.pagina);
    assert.equal(pag.searchParams.get('n'), '2');
    const v = versaoServida(db, TERCA);
    assert.ok(conferirAssinatura({ data: TERCA, formato: 'reels-interativo', indice: db.social_conteudos[0].indice, v, t: pag.searchParams.get('t') }, 'segredo'));
    assert.ok(!conferirAssinatura({ data: TERCA, formato: 'reels-narrado', indice: db.social_conteudos[0].indice, v, t: pag.searchParams.get('t') }, 'segredo'));

    // repescagem (11h17): nada de ElevenLabs de novo
    const t2 = await trabalhoDoReels({ supabase: sb, data: TERCA, baseUrl: BASE, segredo: 'segredo', chamar: iaNarrado(ia) });
    assert.equal(t2.interativo, 'carta');
    assert.equal(chamadas.eleven.length, 2);

    // publicado: legenda do formato (sem prometer resposta com o bot desligado) e a marca pro bot
    db.storage.reels.add(t.upload.caminho);
    const pub = await publicarReelsDoArquivo({ supabase: sb, data: TERCA, caminho: t.upload.caminho, narrado: true, interativo: 'carta' });
    assert.ok(pub.ok);
    const c = chamadas.containers.find((x) => x.tipo === 'REELS');
    assert.ok(c.legenda.startsWith('Escolhe uma carta: 1, 2 ou 3.'));
    assert.match(c.legenda, /Comenta o número da sua carta\./);
    assert.doesNotMatch(c.legenda, /responde/, 'sem o bot desligado, não promete resposta');
    assert.match(c.legenda, /Quer ver o que mais fala de você\? .* Link na bio\./);
    assert.match(c.legenda, /#tarot/);
    assert.ok(db.social_reels_interativos[0].publicado_em, 'marcado: o bot responde "1/2/3" neste Reels');
  });
  bancoAtual = null;
});

test('Tarô 1909 (SOCIAL_REELS_TAROT_1909=on): só o dia de carta, página com v1909=1, duração e narração deslocadas, formato gravado "tarot_1909"; desligada, tudo igual a antes', async () => {
  const { ENTRADA_1909 } = await import('../lib/reelsInterativo.js');
  const ENV_TAROT_1909 = { ...ENV_INTERATIVO, SOCIAL_REELS_TAROT_1909: 'on' };
  await comEnv(ENV_TAROT_1909, async () => {
    const db = dbInterativo();
    bancoAtual = db;
    const sb = fakeSupabase(db);
    const t = await trabalhoDoReels({ supabase: sb, data: TERCA, baseUrl: BASE, segredo: 'segredo', chamar: iaNarrado() });
    assert.equal(t.interativo, 'carta');
    const row = db.social_reels_interativos[0];
    // a linha guardada (o fallback de sempre) continua sem o deslocamento
    assert.ok(Math.abs(t.duracao - (row.linha.duracao + ENTRADA_1909)) < 0.01);
    assert.ok(Math.abs(t.narracao.vozes[0].inicio - (row.linha.vozes[0].inicio + ENTRADA_1909)) < 1e-9);
    assert.ok(Math.abs(t.narracao.eventos.contador.ini - (row.linha.eventos.contador.ini + ENTRADA_1909)) < 1e-9);
    assert.deepEqual(t.narracao.palavras.map((p) => p.texto), row.linha.palavras.map((p) => p.texto));
    const pag = new URL(t.pagina);
    assert.equal(pag.searchParams.get('n'), '2');
    assert.equal(pag.searchParams.get('v1909'), '1');
    const v = versaoServida(db, TERCA);
    assert.ok(conferirAssinatura({ data: TERCA, formato: 'reels-interativo', indice: db.social_conteudos[0].indice, v, visual: '1909', t: pag.searchParams.get('t') }, 'segredo'));
    // sem o visual certo (adulterado), a assinatura não bate — 404 na página
    assert.ok(!conferirAssinatura({ data: TERCA, formato: 'reels-interativo', indice: db.social_conteudos[0].indice, v, visual: '', t: pag.searchParams.get('t') }, 'segredo'));

    db.storage.reels.add(t.upload.caminho);
    const pub = await publicarReelsDoArquivo({ supabase: sb, data: TERCA, caminho: t.upload.caminho, narrado: true, interativo: 'carta' });
    assert.ok(pub.ok);
    const post = db.social_posts.find((p) => p.rede === 'instagram' && p.tipo === 'reels');
    assert.equal(post.formato, 'tarot_1909', 'rótulo só de medição: o bot e a trava continuam lendo "carta"');
  });
  bancoAtual = null;

  // outro dia de interativo (número): a chave do 1909 não se aplica, nada muda
  await comEnv(ENV_TAROT_1909, async () => {
    const db = dbInterativo();
    const t = await trabalhoDoReels({ supabase: fakeSupabase(db), data: '2026-11-30', baseUrl: BASE, segredo: 's', chamar: iaNarrado() });
    assert.equal(t.interativo, 'numero');
    assert.equal(new URL(t.pagina).searchParams.get('v1909'), null);
  });

  // chave desligada: página e duração de sempre, sem v1909
  await comEnv(ENV_INTERATIVO, async () => {
    const db = dbInterativo();
    const t = await trabalhoDoReels({ supabase: fakeSupabase(db), data: TERCA, baseUrl: BASE, segredo: 's', chamar: iaNarrado() });
    assert.equal(new URL(t.pagina).searchParams.get('v1909'), null);
    assert.equal(t.duracao, db.social_reels_interativos[0].linha.duracao);
  });
});

test('"Cada número quando…" (SOCIAL_REELS_NUMEROS_SITUACOES=on): só segunda, sem ElevenLabs, sem gravar social_reels_interativos; formato gravado "numeros_situacoes" e nunca vai pro TikTok; falha cai pro "numero" de sempre', async () => {
  const SEGUNDA = '2026-11-30'; // numero
  const ENV_NUMEROS = { ...ENV_INTERATIVO, SOCIAL_REELS_NUMEROS_SITUACOES: 'on', SOCIAL_AUTOMACAO: 'instagram,tiktok' };
  await comEnv(ENV_NUMEROS, async () => {
    const db = dbInterativo();
    bancoAtual = db;
    const sb = fakeSupabase(db);
    const t = await trabalhoDoReels({ supabase: sb, data: SEGUNDA, baseUrl: BASE, segredo: 'segredo', chamar: iaNarrado() });
    assert.equal(t.numerosSituacoes, true);
    assert.equal(t.duracao, 27);
    assert.equal(t.narrado, false);
    assert.equal(t.interativo, undefined);
    assert.equal(chamadas.eleven.length, 0, 'sem voz: não chama o ElevenLabs');
    assert.equal(db.social_reels_interativos.length, 0, 'não escreve na tabela do interativo');
    const pag = new URL(t.pagina);
    assert.equal(pag.searchParams.get('n'), '4');
    const v = versaoServida(db, SEGUNDA);
    assert.ok(conferirAssinatura({ data: SEGUNDA, formato: 'reels-numeros', indice: db.social_conteudos[0].indice, v, t: pag.searchParams.get('t') }, 'segredo'));

    // sexta também é "numero" na FORMATO_POR_DIA de base (só não aparece hoje
    // porque o Remotion toma a sexta) — a chave não se aplica fora da segunda
    const tSex = await trabalhoDoReels({ supabase: fakeSupabase(dbInterativo()), data: '2026-12-04', baseUrl: BASE, segredo: 's', chamar: iaNarrado() });
    assert.equal(tSex.numerosSituacoes, undefined);
    assert.equal(tSex.interativo, 'numero');

    // falhou lá no GitHub: &semnumeros=1 cai pro "numero" de sempre (o ramo do
    // interativo continua de pé) — conferido ANTES de publicar (que reivindica o dia)
    const t2 = await trabalhoDoReels({ supabase: sb, data: SEGUNDA, baseUrl: BASE, segredo: 'segredo', chamar: iaNarrado(), semNumeros: true });
    assert.equal(t2.numerosSituacoes, undefined);
    assert.equal(t2.interativo, 'numero');

    db.storage.reels.add(t.upload.caminho);
    const pub = await publicarReelsDoArquivo({ supabase: sb, data: SEGUNDA, caminho: t.upload.caminho, numerosSituacoes: true });
    assert.ok(pub.ok);
    const post = db.social_posts.find((p) => p.rede === 'instagram' && p.tipo === 'reels');
    assert.equal(post.formato, 'numeros_situacoes');
    const c = chamadas.containers.find((x) => x.tipo === 'REELS');
    assert.match(c.legenda, /^Cada número/);
    assert.match(c.legenda, /Comenta o seu número\./);
    // nunca vai pro TikTok, mesmo com a automação ligada (mesma regra do "numero" de sempre)
    assert.equal(db.social_posts.some((p) => p.rede === 'tiktok' && p.tipo === 'reels'), false);
  });
  bancoAtual = null;

  // chave desligada: a segunda segue no "numero" de sempre
  await comEnv(ENV_INTERATIVO, async () => {
    const db = dbInterativo();
    const t = await trabalhoDoReels({ supabase: fakeSupabase(db), data: SEGUNDA, baseUrl: BASE, segredo: 's', chamar: iaNarrado() });
    assert.equal(t.numerosSituacoes, undefined);
    assert.equal(t.interativo, 'numero');
  });
});

test('"Respondendo comentário" (SOCIAL_REELS_COMENTARIO=on): achou comentário de data completa no fim de semana → vira isso na segunda, formato "comentario_data", nunca TikTok; sem comentário, cai pra "Cada número quando…"; dedup só com a migração', async () => {
  const SEGUNDA = '2026-11-30';
  const ENV_COMENTARIO = { ...ENV_INTERATIVO, SOCIAL_REELS_NUMEROS_SITUACOES: 'on', SOCIAL_REELS_COMENTARIO: 'on', SOCIAL_AUTOMACAO: 'instagram,tiktok' };
  await comEnv(ENV_COMENTARIO, async () => {
    const db = { ...dbInterativo(), social_reels_comentario_usados: [] };
    bancoAtual = db;
    const sb = fakeSupabase(db);
    comentarios = [{ id: 'com-1', text: 'Nasci 15/07/1990, seu site é incrível!', from: { id: 'user-1' } }];
    const t = await trabalhoDoReels({ supabase: sb, data: SEGUNDA, baseUrl: BASE, segredo: 'segredo', chamar: iaNarrado() });
    assert.deepEqual(t.comentario, { dia: 15, mes: 7 });
    assert.equal(t.duracao, 12.5);
    assert.equal(t.numerosSituacoes, undefined, 'comentário achado tem prioridade sobre "Cada número quando…"');
    const pag = new URL(t.pagina);
    assert.equal(pag.searchParams.get('n'), '6');
    assert.equal(pag.searchParams.get('c'), '15-7');
    assert.equal(db.social_reels_comentario_usados.length, 1, 'marcou o comentário como usado');

    db.storage.reels.add(t.upload.caminho);
    const pub = await publicarReelsDoArquivo({ supabase: sb, data: SEGUNDA, caminho: t.upload.caminho, comentario: t.comentario });
    assert.ok(pub.ok);
    const post = db.social_posts.find((p) => p.rede === 'instagram' && p.tipo === 'reels');
    assert.equal(post.formato, 'comentario_data');
    const c = chamadas.containers.find((x) => x.tipo === 'REELS');
    assert.match(c.legenda, /Alguém comentou 15\/07/);
    assert.match(c.legenda, /Comenta o seu dia e o seu mês/);
    assert.ok(!c.legenda.includes('1990'), 'o ano do comentário original nunca aparece');
    assert.equal(db.social_posts.some((p) => p.rede === 'tiktok' && p.tipo === 'reels'), false, 'nunca vai pro TikTok');
  });
  bancoAtual = null;

  // o mesmo comentário já usado: não escolhe de novo (dedup, com a migração 0052)
  await comEnv(ENV_COMENTARIO, async () => {
    const db = { ...dbInterativo(), social_reels_comentario_usados: [{ comentario_id: 'com-1', usado_em: new Date().toISOString() }] };
    comentarios = [{ id: 'com-1', text: 'Nasci 15/07/1990', from: { id: 'user-1' } }];
    const t = await trabalhoDoReels({ supabase: fakeSupabase(db), data: SEGUNDA, baseUrl: BASE, segredo: 's', chamar: iaNarrado() });
    assert.equal(t.comentario, undefined);
    assert.equal(t.numerosSituacoes, true, 'cai pra "Cada número quando…" sem comentário novo pra usar');
  });

  // sem comentário com data completa: cai pra "Cada número quando…"
  await comEnv(ENV_COMENTARIO, async () => {
    const db = { ...dbInterativo(), social_reels_comentario_usados: [] };
    comentarios = [{ id: 'com-2', text: 'Amei o post!', from: { id: 'user-2' } }];
    const t = await trabalhoDoReels({ supabase: fakeSupabase(db), data: SEGUNDA, baseUrl: BASE, segredo: 's', chamar: iaNarrado() });
    assert.equal(t.comentario, undefined);
    assert.equal(t.numerosSituacoes, true);
  });

  // sem a migração 0052 (tabela ausente): a busca não trava, acha o
  // comentário normalmente, só não dá pra deduplicar
  await comEnv(ENV_COMENTARIO, async () => {
    const db = dbInterativo(); // sem social_reels_comentario_usados — simula migração não rodada
    comentarios = [{ id: 'com-5', text: 'Nasci 15/07/1990', from: { id: 'user-5' } }];
    const t = await trabalhoDoReels({ supabase: fakeSupabase(db), data: SEGUNDA, baseUrl: BASE, segredo: 's', chamar: iaNarrado() });
    assert.deepEqual(t.comentario, { dia: 15, mes: 7 });
  });

  // comentário ofensivo nunca é escolhido
  await comEnv(ENV_COMENTARIO, async () => {
    const db = { ...dbInterativo(), social_reels_comentario_usados: [] };
    comentarios = [{ id: 'com-3', text: 'isso aqui é golpe, nasci 15/07/1990', from: { id: 'user-3' } }];
    const t = await trabalhoDoReels({ supabase: fakeSupabase(db), data: SEGUNDA, baseUrl: BASE, segredo: 's', chamar: iaNarrado() });
    assert.equal(t.comentario, undefined);
  });
  comentarios = [];

  // chave desligada: a segunda segue na cascata de sempre (sem comentário)
  await comEnv(ENV_INTERATIVO, async () => {
    const db = dbInterativo();
    const t = await trabalhoDoReels({ supabase: fakeSupabase(db), data: SEGUNDA, baseUrl: BASE, segredo: 's', chamar: iaNarrado() });
    assert.equal(t.comentario, undefined);
    assert.equal(t.interativo, 'numero');
  });

  // falhou a captura lá no GitHub: &semcomentario=1 cai pro "Cada número quando…"/"numero" de sempre
  await comEnv(ENV_COMENTARIO, async () => {
    const db = { ...dbInterativo(), social_reels_comentario_usados: [] };
    comentarios = [{ id: 'com-4', text: 'Nasci 15/07/1990', from: { id: 'user-4' } }];
    const t = await trabalhoDoReels({ supabase: fakeSupabase(db), data: SEGUNDA, baseUrl: BASE, segredo: 's', chamar: iaNarrado(), semComentario: true });
    assert.equal(t.comentario, undefined);
    assert.equal(t.numerosSituacoes, true);
  });
  comentarios = [];
});

test('interativo: nos outros dias (e com a chave), o narrado; chave desligada = só o narrado do #158', async () => {
  await comEnv(ENV_INTERATIVO, async () => {
    const db = dbInterativo();
    const t = await trabalhoDoReels({ supabase: fakeSupabase(db), data: QUINTA, baseUrl: BASE, segredo: 's', chamar: iaNarrado() });
    assert.equal(t.interativo, undefined);
    assert.equal(t.narrado, true, 'a chave do interativo liga o narrado dos outros dias');
    assert.equal(new URL(t.pagina).searchParams.get('n'), '1');
    assert.equal(db.social_reels_interativos.length, 0);
  });
  await comEnv(ENV_NARRADO, async () => {
    const db = dbInterativo();
    const t = await trabalhoDoReels({ supabase: fakeSupabase(db), data: TERCA, baseUrl: BASE, segredo: 's', chamar: iaNarrado() });
    assert.equal(t.interativo, undefined);
    assert.equal(t.narrado, true);
    assert.equal(db.social_reels_interativos.length, 0, 'sem a chave, nem tenta o interativo');
  });
});

test('interativo: falha cai no narrado (com aviso), e o narrado falhando cai no card', async () => {
  await comEnv(ENV_INTERATIVO, async () => {
    // sem a migração 0029: narrado
    let db = dbNarrado();
    let t = await trabalhoDoReels({ supabase: fakeSupabase(db), data: TERCA, baseUrl: BASE, segredo: 's', chamar: iaNarrado() });
    assert.equal(t.interativo, undefined);
    assert.equal(t.narrado, true);
    assert.match(t.aviso, /interativo falhou, foi pro narrado: .*0029/);
    assert.ok(db.social_alertas.some((a) => /reels-interativo/.test(a.chave)), 'e-mail 1x por dia');

    // ElevenLabs fora: interativo e narrado caem, sai o card
    elevenFalha = true;
    db = dbInterativo();
    t = await trabalhoDoReels({ supabase: fakeSupabase(db), data: TERCA, baseUrl: BASE, segredo: 's', chamar: iaNarrado() });
    assert.equal(t.narrado, false);
    assert.equal(t.duracao, 9);
    assert.match(t.aviso, /interativo falhou.*\| narrado falhou, saiu o card de 9s/);
    elevenFalha = false;

    // o workflow pede &narrado=1 quando o vídeo interativo falha lá
    chamadas.eleven = [];
    db = dbInterativo();
    t = await trabalhoDoReels({ supabase: fakeSupabase(db), data: TERCA, baseUrl: BASE, segredo: 's', chamar: iaNarrado(), semInterativo: true });
    assert.equal(t.interativo, undefined);
    assert.equal(t.narrado, true);
    assert.equal(t.aviso, undefined);
    assert.equal(db.social_reels_interativos.length, 0);

    // limite do mês: não chama o ElevenLabs no interativo
    chamadas.eleven = [];
    await comEnv({ ELEVENLABS_LIMITE_MES: '50' }, async () => {
      db = dbInterativo();
      t = await trabalhoDoReels({ supabase: fakeSupabase(db), data: TERCA, baseUrl: BASE, segredo: 's', chamar: iaNarrado() });
      assert.equal(t.narrado, false);
      assert.match(t.aviso, /limite do ElevenLabs/);
      assert.equal(chamadas.eleven.length, 0);
    });
  });
});

test('interativo: o 2º trecho falhou → o 1º fica guardado e não é cobrado de novo', async () => {
  await comEnv(ENV_INTERATIVO, async () => {
    const db = dbInterativo();
    const sb = fakeSupabase(db);
    elevenFalha = 2;
    const t = await trabalhoDoReels({ supabase: sb, data: TERCA, baseUrl: BASE, segredo: 's', chamar: iaNarrado() });
    assert.equal(t.interativo, undefined, 'caiu no narrado');
    assert.equal(db.social_reels_interativos[0].segmentos.length, 1);
    assert.equal(db.social_reels_interativos[0].linha, null);
    elevenFalha = false;
    chamadas.eleven = [];
    const t2 = await trabalhoDoReels({ supabase: sb, data: TERCA, baseUrl: BASE, segredo: 's', chamar: iaNarrado(), semInterativo: false, card: false });
    // o narrado já tinha ficado pronto; o interativo só narra o trecho que faltou
    assert.equal(t2.interativo, 'carta');
    assert.equal(chamadas.eleven.length, 1);
    assert.match(chamadas.eleven[0].corpo.text, /^Carta um:/);
  });
});

test('interativo: prévia filma o formato pedido em qualquer dia, sem as travas', async () => {
  await comEnv({ ...ENV_NARRADO, SOCIAL_REELS_NARRADO: null }, async () => {
    const db = dbInterativo();
    db.social_posts.push({ data: QUINTA, rede: 'instagram', tipo: 'reels', status: 'ok' });
    const sb = fakeSupabase(db);
    let t = await trabalhoDoReels({ supabase: sb, data: QUINTA, baseUrl: BASE, segredo: 's', chamar: iaNarrado(), previa: true, formato: 'numero' });
    assert.equal(t.interativo, 'numero');
    assert.equal(t.upload.caminho, caminhoDaPrevia(QUINTA));
    assert.equal(t.narracao.eventos.numeros.length, 9);
    t = await trabalhoDoReels({ supabase: sb, data: TERCA, baseUrl: BASE, segredo: 's', chamar: iaNarrado(), previa: true });
    assert.equal(t.interativo, 'carta', 'sem formato: o do rodízio do dia');
    t = await trabalhoDoReels({ supabase: sb, data: TERCA, baseUrl: BASE, segredo: 's', chamar: iaNarrado(), previa: true, formato: 'narrado' });
    assert.equal(t.interativo, undefined);
    assert.equal(t.narrado, true);
  });
});

test('bot: no Reels interativo de carta publicado, "2" ganha o recado da carta 2; ofensa, a própria conta e 2x continuam fora; guarda só o id', async () => {
  const { hojeBrasilia } = await import('../lib/social.js');
  const { cartasDoDia } = await import('../lib/reelsInterativo.js');
  const { ARCANOS_MAIORES } = await import('../lib/tarot.js');
  const hoje = hojeBrasilia();
  const db = { ...novoDb(), social_reels_interativos: [{ data: hoje, formato: 'carta', publicado_em: new Date().toISOString() }] };
  db.social_posts.push({ data: hoje, rede: 'instagram', tipo: 'reels', status: 'ok', post_id: 'midia-1' });
  comentarios = [
    { id: 'k1', text: '2', from: { id: 'u1', username: 'alguem' } },
    { id: 'k2', text: 'carta 3 ✨', from: { id: 'u2' } },
    { id: 'k3', text: '2 golpe', from: { id: 'u3' } },
    { id: 'k4', text: '1', from: { id: IG_ID } },
    { id: 'k5', text: 'amei demais', from: { id: 'u5' } },
    { id: 'k6', text: '4', from: { id: 'u6' } },
    { id: 'k7', text: '14/07/1990', from: { id: 'u7' } },
  ];
  const sb = fakeSupabase(db);
  const r = await responderComentarios({ supabase: sb, pausaMs: 0 });
  assert.deepEqual(chamadas.respostas.map((x) => x.comentario), ['k1', 'k2', 'k7']);
  const cartas = cartasDoDia(hoje, ARCANOS_MAIORES);
  const { REFLEXAO_ARCANOS } = await import('../lib/tarotReflexao.js');
  const { CARTA_PUBLICAS } = await import('../lib/socialComentarios.js');
  const carta2 = REFLEXAO_ARCANOS[cartas[1].id];
  const carta3 = REFLEXAO_ARCANOS[cartas[2].id];
  // dez/2026: em público, nada da carta — só 1 das 3 frases fixas (a leitura vai pro direct)
  assert.ok(CARTA_PUBLICAS.includes(chamadas.respostas[0].mensagem), chamadas.respostas[0].mensagem);
  assert.ok(!chamadas.respostas[0].mensagem.includes(cartas[1].nome) && !chamadas.respostas[0].mensagem.includes(carta2.central));
  assert.ok(CARTA_PUBLICAS.includes(chamadas.respostas[1].mensagem), chamadas.respostas[1].mensagem);
  assert.ok(!chamadas.respostas[1].mensagem.includes(cartas[2].nome) && !chamadas.respostas[1].mensagem.includes(carta3.central));
  // k7 é uma data de nascimento (tipo "data", sem mudança): continua com o aviso de sempre
  assert.ok(chamadas.respostas[2].mensagem.endsWith('Mandamos o link do seu mapa grátis no direct.'));
  assert.deepEqual(chamadas.diretas.map((x) => x.comentario), ['k1', 'k2', 'k7']);
  assert.ok(chamadas.diretas.every((x) => /\/comecar\?/.test(x.mensagem)));
  assert.ok(chamadas.diretas[0].mensagem.includes(carta2.central), 'o direct leva a leitura da carta');
  assert.equal(r.respondidas, 3);
  const salvo = JSON.stringify(db.social_respostas);
  for (const proibido of ['alguem', 'u1', 'carta 3', '1990']) assert.ok(!salvo.includes(proibido), `guardou ${proibido}`);
  const r2 = await responderComentarios({ supabase: sb, pausaMs: 0 });
  assert.equal(r2.respondidas, 0, 'nunca responde 2x');

  // o mesmo "2" num post que não é o interativo (ou interativo não publicado): sem resposta
  chamadas.respostas = [];
  const db2 = { ...novoDb(), social_reels_interativos: [{ data: hoje, formato: 'carta', publicado_em: null }] };
  db2.social_posts.push({ data: hoje, rede: 'instagram', tipo: 'reels', status: 'ok', post_id: 'midia-1' });
  comentarios = [{ id: 'z1', text: '2', from: { id: 'u1' } }];
  await responderComentarios({ supabase: fakeSupabase(db2), pausaMs: 0 });
  assert.equal(chamadas.respostas.length, 0);
  // sem a tabela 0029: o bot segue só com datas, sem erro
  const db3 = novoDb();
  comentarios = [{ id: 'y1', text: '2', from: { id: 'u1' } }, { id: 'y2', text: '14/07/1990', from: { id: 'u2' } }];
  const r3 = await responderComentarios({ supabase: fakeSupabase(db3), pausaMs: 0 });
  assert.deepEqual(chamadas.respostas.map((x) => x.comentario), ['y2']);
  assert.equal(r3.erros.length, 0);
});

// ── Frase do dia (SOCIAL_FRASE_DO_DIA=on, migração 0030) ───────────────────
const ENV_FRASE = { SOCIAL_FRASE_DO_DIA: 'on', SOCIAL_REELS_NARRADO: null, SOCIAL_REELS_INTERATIVO: null, SOCIAL_RESPOSTAS: null };
// 21h10 de 03/12 em Brasília = 00h10 de 04/12 em UTC
const AS_21H = new Date('2026-12-04T00:10:00Z');

test('frase do dia: Story às 21h pelo cron da hora, 1 por dia, com a frase da tabela; antes das 21h ou desligada, nada', async () => {
  const { fraseDoDia, FRASES } = await import('../lib/frases.js');
  await comEnv(ENV_FRASE, async () => {
    const db = novoDb();
    const sb = fakeSupabase(db);
    // 20h10: ainda não
    let r = await tarefasDaHora({ supabase: sb, data: '2026-12-03', agora: new Date('2026-12-03T23:10:00Z'), baseUrl: BASE, segredo: 'segredo' });
    assert.equal(r.frase, null);
    assert.equal(chamadas.containers.length, 0);
    // 21h10: posta
    r = await tarefasDaHora({ supabase: sb, data: '2026-12-03', agora: AS_21H, baseUrl: BASE, segredo: 'segredo' });
    const f = fraseDoDia('2026-12-03');
    assert.equal(r.frase.ok, true, JSON.stringify(r.frase));
    assert.equal(r.frase.frase, f.id);
    assert.equal(chamadas.containers.length, 1);
    assert.equal(chamadas.containers[0].tipo, 'STORIES');
    assert.match(chamadas.containers[0].imagem, new RegExp(`/api/social/imagem/2026-12-03/frase\\.jpg\\?i=${FRASES.indexOf(f)}&v=[0-9a-f]+&t=`));
    const linha = db.social_posts.find((p) => p.tipo === 'story_frase');
    assert.equal(linha.status, 'ok');
    assert.equal(linha.item, f.id);
    // 22h10: já saiu, não posta de novo
    r = await tarefasDaHora({ supabase: sb, data: '2026-12-03', agora: new Date('2026-12-04T01:10:00Z'), baseUrl: BASE, segredo: 'segredo' });
    assert.ok(r.frase.pulado);
    assert.equal(chamadas.containers.length, 1);
    // o Story da manhã (energia) não é afetado: trava separada
    assert.ok(!db.social_posts.some((p) => p.tipo === 'story'));
  });
  await comEnv({ ...ENV_FRASE, SOCIAL_FRASE_DO_DIA: null }, async () => {
    const r = await tarefasDaHora({ supabase: fakeSupabase(novoDb()), data: '2026-12-03', agora: AS_21H, baseUrl: BASE, segredo: 'segredo' });
    assert.equal(r.frase, null, 'desligada de fábrica');
  });
});

test('frase do dia: erro no Instagram vira erro na trava (até 3 tentativas) e 1 e-mail no dia', async () => {
  await comEnv(ENV_FRASE, async () => {
    const db = novoDb();
    const sb = fakeSupabase(db);
    falharPublish = 1;
    const r = await tarefasDaHora({ supabase: sb, data: '2026-12-03', agora: AS_21H, baseUrl: BASE, segredo: 'segredo' });
    assert.match(r.frase.erro, /Falha de teste/);
    assert.equal(db.social_posts.find((p) => p.tipo === 'story_frase').status, 'erro');
    assert.ok(db.social_alertas.some((a) => a.chave.includes('frase')));
    const r2 = await tarefasDaHora({ supabase: sb, data: '2026-12-03', agora: new Date('2026-12-04T01:10:00Z'), baseUrl: BASE, segredo: 'segredo' });
    assert.equal(r2.frase.ok, true, 'a próxima hora tenta de novo');
    assert.equal(db.social_posts.find((p) => p.tipo === 'story_frase').tentativas, 2);
  });
});

test('frase do dia: na sexta o Reel é a frase (voz: frase + crédito, depois "Hoje" + chamada); legenda com crédito; outros dias como antes', async () => {
  const { fraseDoDia, creditoDaFrase, creditoFalado } = await import('../lib/frases.js');
  await comEnv({ ...ENV_NARRADO, ...ENV_FRASE, SOCIAL_REELS_NARRADO: 'on' }, async () => {
    const db = dbInterativo();
    bancoAtual = db;
    const sb = fakeSupabase(db);
    const SEXTA = '2026-12-04';
    const f = fraseDoDia(SEXTA);
    const t = await trabalhoDoReels({ supabase: sb, data: SEXTA, baseUrl: BASE, segredo: 'segredo', chamar: iaNarrado() });
    assert.equal(t.interativo, 'frase', t.aviso);
    assert.deepEqual(chamadas.eleven.map((c) => c.corpo.text), [`${f.frase} ${creditoFalado(f)}`, `${f.hoje} Faz o seu mapa grátis: link na bio.`]);
    assert.equal(t.narracao.cena.frase, f.frase);
    assert.equal(t.narracao.cena.credito, creditoDaFrase(f));
    assert.ok(t.narracao.eventos.credito > 0.5 && t.narracao.eventos.hoje > t.narracao.eventos.credito);
    db.storage.reels.add(t.upload.caminho);
    const pub = await publicarReelsDoArquivo({ supabase: sb, data: SEXTA, caminho: t.upload.caminho, narrado: true, interativo: 'frase' });
    assert.ok(pub.ok);
    const c = chamadas.containers.find((x) => x.tipo === 'REELS');
    assert.ok(c.legenda.startsWith(`“${f.frase}”`));
    assert.ok(c.legenda.includes(creditoDaFrase(f)));
    assert.ok(c.legenda.includes(f.hoje));
    assert.match(c.legenda, /#frasedodia/);
    assert.equal(db.social_posts.find((p) => p.tipo === 'reels').formato, 'frase', 'formato gravado pros insights');
    // quinta continua narrado (chave do narrado ligada)
    const q = await trabalhoDoReels({ supabase: fakeSupabase(dbInterativo()), data: '2026-12-03', baseUrl: BASE, segredo: 's', chamar: iaNarrado() });
    assert.equal(q.interativo, undefined);
    assert.equal(q.narrado, true);
  });
  bancoAtual = null;
  // com o bot de comentários ligado: a fala fecha com "Comenta MAPA" (pra voz,
  // "mapa" em minúscula, que não é soletrado; na legenda da tela, MAPA)
  chamadas.eleven = [];
  await comEnv({ ...ENV_NARRADO, ...ENV_FRASE, SOCIAL_REELS_NARRADO: 'on', SOCIAL_RESPOSTAS: 'on' }, async () => {
    const db = dbInterativo();
    bancoAtual = db;
    const SEXTA = '2026-12-04';
    const f = fraseDoDia(SEXTA);
    const t = await trabalhoDoReels({ supabase: fakeSupabase(db), data: SEXTA, baseUrl: BASE, segredo: 'segredo', chamar: iaNarrado() });
    assert.equal(t.interativo, 'frase', t.aviso);
    assert.equal(chamadas.eleven.at(-1).corpo.text, `${f.hoje} Comenta mapa que a gente te manda o link.`);
    assert.ok(t.narracao.palavras.some((p) => p.texto === 'MAPA'), 'a legenda da tela mostra MAPA');
    assert.doesNotMatch(chamadas.eleven.map((c) => c.corpo.text).join(' '), /link na bio/);
  });
  bancoAtual = null;
  // desligada: a sexta é o narrado de antes
  await comEnv(ENV_NARRADO, async () => {
    const t = await trabalhoDoReels({ supabase: fakeSupabase(dbInterativo()), data: '2026-12-04', baseUrl: BASE, segredo: 's', chamar: iaNarrado() });
    assert.equal(t.interativo, undefined);
    assert.equal(t.narrado, true);
  });
});

test('frase do dia: falhou na sexta = narrado (se ligado) ou card de 9s, com aviso', async () => {
  // só a frase ligada (sem narrado): ElevenLabs fora → card
  await comEnv({ ...ENV_NARRADO, ...ENV_FRASE, SOCIAL_REELS_NARRADO: null }, async () => {
    elevenFalha = true;
    const t = await trabalhoDoReels({ supabase: fakeSupabase(dbInterativo()), data: '2026-12-04', baseUrl: BASE, segredo: 's', chamar: iaNarrado() });
    assert.equal(t.narrado, false);
    assert.match(t.aviso, /frase do dia falhou, foi pro card de 9s/);
    elevenFalha = false;
  });
  // frase + narrado ligados, sem a migração 0029/0030 → narrado
  await comEnv({ ...ENV_NARRADO, ...ENV_FRASE, SOCIAL_REELS_NARRADO: 'on' }, async () => {
    const t = await trabalhoDoReels({ supabase: fakeSupabase(dbNarrado()), data: '2026-12-04', baseUrl: BASE, segredo: 's', chamar: iaNarrado() });
    assert.equal(t.narrado, true);
    assert.equal(t.interativo, undefined);
    assert.match(t.aviso, /frase do dia falhou, foi pro narrado/);
  });
});

test('desempenho dos Reels: média por dia da semana (segunda primeiro) e formato; sem permissão de insights, avisa', async () => {
  const { desempenhoDosReels } = await import('../lib/socialServidor.js');
  const db = novoDb();
  // segundas 30/11 (2 Reels) e sexta 04/12; post sem post_id fica de fora
  db.social_posts.push(
    { data: '2026-11-30', rede: 'instagram', tipo: 'reels', status: 'ok', post_id: 'midia-1', formato: 'numero' },
    { data: '2026-11-23', rede: 'instagram', tipo: 'reels', status: 'ok', post_id: 'midia-3', formato: 'card' },
    { data: '2026-12-04', rede: 'instagram', tipo: 'reels', status: 'ok', post_id: 'midia-5', formato: 'frase' },
    { data: '2026-12-02', rede: 'instagram', tipo: 'reels', status: 'erro', post_id: null },
    { data: '2026-12-04', rede: 'instagram', tipo: 'story', status: 'ok', post_id: 'midia-9' },
  );
  const r = await desempenhoDosReels({ supabase: fakeSupabase(db), hoje: '2026-12-05' });
  assert.equal(r.reels, 3);
  assert.deepEqual(r.linhas.map((l) => l.nome), ['Segunda', 'Sexta']);
  const seg = r.linhas[0];
  assert.equal(seg.reels, 2);
  assert.equal(seg.media.reach, 200, 'média de 100 e 300');
  assert.equal(seg.media.shares, 203);
  assert.match(seg.formatos, /numero/);
  assert.match(seg.formatos, /card/);
  assert.equal(r.linhas[1].media.reach, 500);
  assert.deepEqual(chamadas.insights.sort(), ['midia-1', 'midia-3', 'midia-5']);
  insightsFalha = true;
  chamadas.insights = [];
  const r2 = await desempenhoDosReels({ supabase: fakeSupabase(db), hoje: '2026-12-05' });
  assert.equal(r2.reels, 0);
  assert.match(r2.erro, /permission/);
  assert.ok(chamadas.insights.length <= 5, 'sem permissão, para no 1º lote');
});

test('"Por dentro do seu mapa": domingo com a chave = trabalho de 15s com o item da semana; publicar usa a legenda com a contagem real', async () => {
  process.env.SOCIAL_REELS = 'on';
  process.env.SOCIAL_AUTOMACAO = 'instagram';
  process.env.SOCIAL_REELS_MAPA = 'on';
  process.env.TEST_EMAILS = 'teste@exemplo.com';
  try {
    const db = { ...novoDb(), storage: { reels: new Set() } };
    // a série da semana: número 7 na segunda, Câncer na terça
    db.social_conteudos.push(
      { data: '2026-12-14', tema: 'numero', item: '7', conteudo: { legenda: {} } },
      { data: '2026-12-15', tema: 'ponto_cego', item: 'Câncer', conteudo: { legenda: {} } },
    );
    // 1.753 mapas: 2 compras de teste e 1 quiz de e-mail de teste ficam fora = 1.750
    db.analises = [
      ...Array.from({ length: 1750 }, (_, i) => ({ id: `a${i}`, email: `p${i}@x.com`, origem: i % 3 ? null : 'venda' })),
      { id: 't1', email: 'a@x.com', origem: 'teste' }, { id: 't2', email: 'b@x.com', origem: 'teste' },
      { id: 't3', email: 'teste@exemplo.com', origem: null },
    ];
    bancoAtual = db;
    const sb = fakeSupabase(db);

    const t = await trabalhoDoReels({ supabase: sb, data: '2026-12-20', baseUrl: BASE, segredo: 'segredo' });
    assert.equal(t.mapa, 'numero:7');
    assert.equal(t.duracao, 15);
    assert.equal(t.narrado, false);
    const pag = new URL(t.pagina);
    assert.equal(pag.searchParams.get('n'), '3');
    assert.equal(pag.searchParams.get('m'), 'numero:7');
    const versao = versaoServida(db, '2026-12-20');
    const indice = db.social_conteudos.find((c) => c.data === '2026-12-20').indice;
    assert.ok(conferirAssinatura({ data: '2026-12-20', formato: 'reels-mapa', indice, v: versao, visual: 'numero:7', t: pag.searchParams.get('t') }, 'segredo'));
    // o item não pode ser trocado na URL sem quebrar a assinatura
    assert.equal(conferirAssinatura({ data: '2026-12-20', formato: 'reels-mapa', indice, v: versao, visual: 'numero:8', t: pag.searchParams.get('t') }, 'segredo'), false);

    // falhou lá no GitHub: &semmapa=1 = o formato de sempre do domingo (aqui, o card)
    const t2 = await trabalhoDoReels({ supabase: sb, data: '2026-12-20', baseUrl: BASE, segredo: 'segredo', semMapa: true });
    assert.equal(t2.mapa, undefined);
    assert.equal(t2.duracao, 9);
    // segunda-feira nunca é o mapa
    assert.equal((await trabalhoDoReels({ supabase: sb, data: '2026-12-21', baseUrl: BASE, segredo: 'segredo' })).mapa, undefined);

    db.storage.reels.add(t.upload.caminho);
    await assert.rejects(publicarReelsDoArquivo({ supabase: sb, data: '2026-12-20', caminho: t.upload.caminho, mapa: 'numero:99' }), /inválido/);
    const r = await publicarReelsDoArquivo({ supabase: sb, data: '2026-12-20', caminho: t.upload.caminho, mapa: 'numero:7' });
    assert.ok(r.ok);
    const c = chamadas.containers.find((x) => x.tipo === 'REELS');
    assert.match(c.legenda, /^Número de vida 7\? Olha como fica um mapa assim por dentro\./);
    assert.match(c.legenda, /Mais de 1\.700 mapas já foram feitos no site\./);
    assert.match(c.legenda, /perfil é fictício/);
    assert.match(c.legenda, /Quer ver o seu mapa por dentro\? Link na bio\./);
    assert.equal(db.social_posts.find((p) => p.data === '2026-12-20' && p.tipo === 'reels').formato, 'mapa');
  } finally {
    for (const k of ['SOCIAL_REELS', 'SOCIAL_AUTOMACAO', 'SOCIAL_REELS_MAPA', 'TEST_EMAILS']) delete process.env[k];
    bancoAtual = null;
  }
});

test('"Por dentro do seu mapa": chave desligada, o domingo segue no formato de sempre; sem a contagem, a legenda sai sem número', async () => {
  process.env.SOCIAL_REELS = 'on';
  process.env.SOCIAL_AUTOMACAO = 'instagram';
  try {
    const db = { ...novoDb(), storage: { reels: new Set() } };
    bancoAtual = db;
    const sb = fakeSupabase(db);
    const t = await trabalhoDoReels({ supabase: sb, data: '2026-12-20', baseUrl: BASE, segredo: 'segredo' });
    assert.equal(t.mapa, undefined);
    assert.equal(t.duracao, 9);
    // prévia pedida com formato=mapa funciona com a chave desligada; sem a série no banco, o item sai do sorteio da data
    const p = await trabalhoDoReels({ supabase: sb, data: '2026-12-20', baseUrl: BASE, segredo: 'segredo', previa: true, formato: 'mapa' });
    assert.match(p.mapa, /^(numero|signo):/);
    // sem a tabela analises (contagem falha): sem a frase da prova social
    db.storage.reels.add(t.upload.caminho);
    await publicarReelsDoArquivo({ supabase: sb, data: '2026-12-20', caminho: t.upload.caminho, mapa: p.mapa });
    const c = chamadas.containers.find((x) => x.tipo === 'REELS');
    assert.doesNotMatch(c.legenda, /mapas já foram feitos/);
    assert.match(c.legenda, /Olha como fica um mapa assim por dentro/);
  } finally {
    delete process.env.SOCIAL_REELS;
    delete process.env.SOCIAL_AUTOMACAO;
    bancoAtual = null;
  }
});

// ── Vídeo do TikTok (dez/2026): o do Instagram cortado antes da chamada ────
test('TikTok: o trabalho traz o corte e a 2ª URL (-tt.mp4) só com o TikTok ligado; o publicar valida o caminho e, com semTikTok, não manda nada', async () => {
  process.env.SOCIAL_REELS = 'on';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-publica';
  try {
    const db = { ...novoDb(), storage: { reels: new Set() } };
    bancoAtual = db;
    const sb = fakeSupabase(db);
    process.env.SOCIAL_AUTOMACAO = 'instagram';
    const so = await trabalhoDoReels({ supabase: sb, data: '2026-11-30', baseUrl: BASE, segredo: 'segredo' });
    assert.equal(so.tiktok, undefined, 'sem o TikTok ligado, não corta nada');

    process.env.SOCIAL_AUTOMACAO = 'instagram,tiktok';
    const t = await trabalhoDoReels({ supabase: sb, data: '2026-11-30', baseUrl: BASE, segredo: 'segredo' });
    assert.equal(t.tiktok.ate, 7.25, 'card de 9s: termina antes da chamada da tela r3');
    assert.equal(t.tiktok.upload.caminho, t.upload.caminho.replace(/\.mp4$/, '-tt.mp4'));
    assert.equal(t.tiktok.upload.apikey, 'anon-publica');
    assert.ok(db.uploadsPedidos.some((u) => u.p === t.tiktok.upload.caminho && u.upsert));

    db.storage.reels.add(t.upload.caminho);
    db.storage.reels.add(t.tiktok.upload.caminho);
    await assert.rejects(publicarReelsDoArquivo({ supabase: sb, data: '2026-11-30', caminho: t.upload.caminho, caminhoTikTok: '2026-11-30-outro-tt.mp4' }), /TikTok inválido/);
    db.social_posts = db.social_posts.filter((p) => p.tipo !== 'reels');

    // o corte falhou no GitHub: Instagram sai, TikTok fica sem o vídeo (não vai o do Instagram)
    const r = await publicarReelsDoArquivo({ supabase: sb, data: '2026-11-30', caminho: t.upload.caminho, semTikTok: true });
    assert.ok(r.ok);
    assert.match(r.tiktok, /sem vídeo/);
    assert.equal(db.social_posts.some((p) => p.rede === 'tiktok' && p.tipo === 'reels'), false);

    // com o cortado: o TikTok é tentado (aqui falha no token, de propósito)
    await publicarReelsDoArquivo({ supabase: sb, data: '2026-11-30', caminho: t.upload.caminho, caminhoTikTok: t.tiktok.upload.caminho });
    assert.ok(db.social_posts.some((p) => p.rede === 'tiktok' && p.tipo === 'reels'));
  } finally {
    delete process.env.SOCIAL_REELS;
    delete process.env.SOCIAL_AUTOMACAO;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    bancoAtual = null;
  }
});

test('TikTok: a carta com o bot é cortada no começo de "Comenta o número…"; nada da chamada fica no vídeo do TikTok', async () => {
  await comEnv({ ...ENV_INTERATIVO, SOCIAL_AUTOMACAO: 'instagram,tiktok', SOCIAL_RESPOSTAS: 'on' }, async () => {
    const db = dbInterativo();
    bancoAtual = db;
    const t = await trabalhoDoReels({ supabase: fakeSupabase(db), data: TERCA, baseUrl: BASE, segredo: 'segredo', chamar: iaNarrado() });
    assert.equal(t.interativo, 'carta', t.aviso);
    const p = t.narracao.palavras;
    const i = p.findIndex((w) => w.ini >= t.tiktok.ate);
    assert.equal(p.slice(i).map((w) => w.texto).join(' '), FALA_CARTA_TT);
    assert.doesNotMatch(p.slice(0, i).map((w) => w.texto).join(' '), /a gente responde|link do seu mapa/);
    assert.ok(t.tiktok.ate < t.duracao && t.tiktok.upload);
  });
  bancoAtual = null;
});
import { FALA_CARTA as FALA_CARTA_TT, formatoDoReel } from '../lib/reelsInterativo.js';

// ── Trava das 7h (dez/2026): o `schedule` do GitHub rodava de madrugada ────
test('trava das 7h: execução agendada antes das 7h de Brasília recebe pular; depois das 7h, o disparo do site e a manual seguem normais', async () => {
  process.env.SOCIAL_REELS = 'on';
  process.env.SOCIAL_AUTOMACAO = 'instagram';
  try {
    const db = { ...novoDb(), storage: { reels: new Set() } };
    bancoAtual = db;
    const sb = fakeSupabase(db);
    const base = { supabase: sb, data: '2026-12-13', baseUrl: BASE, segredo: 'segredo' };
    const madrugada = new Date('2026-12-13T05:24:00Z'); // 2h24 de Brasília
    const seisE59 = new Date('2026-12-13T09:59:00Z'); // 6h59
    const seteEmPonto = new Date('2026-12-13T10:00:00Z'); // 7h00

    for (const agora of [madrugada, seisE59]) {
      const t = await trabalhoDoReels({ ...base, agendada: true, agora });
      assert.match(t.pular, /agendada do GitHub antes das 7h/);
    }
    assert.equal((db.uploadsPedidos || []).length, 0, 'pulou antes de pedir upload');

    // disparo do site / manual (workflow_dispatch) não manda agendada: sem trava, mesmo de madrugada
    const manual = await trabalhoDoReels({ ...base, agora: madrugada });
    assert.equal(manual.pular, undefined);
    assert.ok(manual.pagina && manual.upload);

    // agendada a partir das 7h: normal (a trava de 1 por dia continua valendo)
    const as7 = await trabalhoDoReels({ ...base, agendada: true, agora: seteEmPonto });
    assert.equal(as7.pular, undefined);
    assert.ok(as7.pagina);
  } finally {
    delete process.env.SOCIAL_REELS;
    delete process.env.SOCIAL_AUTOMACAO;
    bancoAtual = null;
  }
});

// ── Reels em Remotion (SOCIAL_REELS_REMOTION=on, migração 0048) ────────────
import { TABELA_REMOTION } from '../lib/socialServidor.js';

// Roteiro falso que passa nas regras do Remotion pro assunto e o pedido do dia.
function roteiroRemotionDoPedido(usuario) {
  const ano = /ASSUNTO: Ano Pessoal (\d+)/.exec(usuario)?.[1];
  if (ano) {
    const fecho = /Fechamento fixo, igual: "([^"]+)"/.exec(usuario)?.[1];
    return {
      formato: 'identificacao',
      gancho: 'Faz essa conta antes de 2027 começar.',
      narracao: `Faz essa conta antes de 2027 começar. Soma o dia e o mês do seu aniversário com 2027. Deu ${ano}? Escolhe um projeto e marca o dia. Evita pedir opinião antes de começar. ${fecho}`,
      cenas: [{ texto_tela: '2027', visual: 'estrela' }, { texto_tela: '', visual: 'pensamento' }, { texto_tela: `Ano ${ano}`, visual: 'estrela' }, { texto_tela: '', visual: 'aviao' }, { texto_tela: '', visual: 'silencio' }, ...fecho.split(/(?<=[?.])\s+/).map(() => ({ texto_tela: '', visual: 'volta' }))],
      legenda_instagram: [`O Ano Pessoal ${ano} de 2027 pede escolher poucas frentes.`, 'Faz a conta com a sua data.', 'Manda pra alguém que vai fazer a conta junto.'],
      legenda_tiktok: 'Qual número deu pra você?',
    };
  }
  const signo = /ASSUNTO: signo de ([^ (]+)/.exec(usuario)?.[1];
  const n = /ASSUNTO: número de vida (\d+)/.exec(usuario)?.[1] || signo || '7';
  const revela = signo ? `Isso tem cara de ${signo}.` : `Isso tem cara de número de vida ${n}.`;
  const cta = /PEDIDO DE AÇÃO DO DIA[^"]*"([^"]+)"/.exec(usuario)?.[1];
  return {
    formato: 'identificacao',
    gancho: 'Você visualiza e responde só amanhã?',
    narracao: `Você visualiza e responde só amanhã? ${revela} O ${n} pensa três vezes antes de falar. Some do grupo e volta com tudo resolvido. Quem cobra resposta na hora perde a melhor versão dessa pessoa. ${cta}`,
    cenas: [
      { texto_tela: 'visto', visual: 'mensagem' }, { texto_tela: n.length <= 10 ? n : '', visual: 'estrela' }, { texto_tela: '', visual: 'pensamento' },
      { texto_tela: '', visual: 'grupo' }, { texto_tela: 'sem pressa', visual: 'silencio' }, { texto_tela: '', visual: 'aviao' },
    ],
    legenda_instagram: [`O ${n} processa tudo por dentro antes de responder.`, 'A demora é o tempo de decidir com calma.', 'Manda pra alguém que responde só no dia seguinte.'],
    legenda_tiktok: 'Você também responde só no dia seguinte?',
    hashtags: ['#numerologia', `#numero${n}`, '#autoconhecimento'],
  };
}
const iaRemotion = (contador = { remotion: 0 }) => async (sistema, usuario) => {
  if (!/PEDIDO DE AÇÃO DO DIA|SÉRIE ANO PESSOAL 2027/.test(String(usuario))) return null;
  contador.remotion += 1;
  const r = roteiroRemotionDoPedido(usuario);
  return sistema.includes('editora-chefe') ? { aprovado: true, problemas: [], conteudo: r } : r;
};
const ENV_REMOTION = { ...ENV_NARRADO, SOCIAL_REELS_REMOTION: 'on' };
const dbRemotion = () => ({ ...dbNarrado(), [TABELA_REMOTION]: [] });

test('remotion: trabalho com roteiro + voz (1 vez), props do vídeo, legenda do roteiro no Instagram, formato gravado', async () => {
  await comEnv(ENV_REMOTION, async () => {
    const db = dbRemotion();
    bancoAtual = db;
    const sb = fakeSupabase(db);
    const ia = { remotion: 0 };
    const t = await trabalhoDoReels({ supabase: sb, data: '2026-11-25', baseUrl: BASE, segredo: 'segredo', chamar: iaRemotion(ia) });
    assert.ok(t.remotion, t.aviso);
    assert.equal(t.tiktok, undefined, 'o vídeo do Remotion vai inteiro pro TikTok (sem "Comenta MAPA" na fala)');
    const linha = db[TABELA_REMOTION][0];
    assert.equal(linha.roteiro.assunto.tipo, 'signo'); // quarta: o assunto do narrado do dia (sombra)
    assert.equal(linha.roteiro.cta, 'manda');
    assert.equal(linha.texto, linha.roteiro.narracao);
    assert.equal(chamadas.eleven.length, 1);
    assert.equal(chamadas.eleven[0].corpo.text, linha.texto);
    assert.equal(db[TABELA_NARRADOS].length, 0, 'o narrado nem é gerado');
    assert.equal(t.remotion.voz, `${SB}/object/public/reels/${linha.audio_caminho}`);
    assert.equal(t.remotion.palavras.length, linha.texto.split(/\s+/).length);
    assert.equal(t.remotion.cenas.length, 6);
    assert.equal(t.remotion.cenas[1].valor, linha.roteiro.assunto.valor);
    assert.ok(t.remotion.destaques.length >= 2);

    // repescagem: sem IA nem ElevenLabs de novo
    const antes = ia.remotion;
    await trabalhoDoReels({ supabase: sb, data: '2026-11-25', baseUrl: BASE, segredo: 'segredo', chamar: iaRemotion(ia) });
    assert.equal(ia.remotion, antes);
    assert.equal(chamadas.eleven.length, 1);

    db.storage.reels.add(t.upload.caminho);
    const r = await publicarReelsDoArquivo({ supabase: sb, data: '2026-11-25', caminho: t.upload.caminho, remotion: true });
    assert.ok(r.ok);
    const c = chamadas.containers.find((x) => x.tipo === 'REELS');
    assert.ok(c.legenda.startsWith(linha.roteiro.legenda_instagram[0]));
    assert.doesNotMatch(c.legenda, /Comenta MAPA/);
    assert.match(c.legenda, /\n#\w+/); // hashtags do tema, não as da IA
    assert.equal(db.social_posts.find((p) => p.rede === 'instagram' && p.tipo === 'reels').formato, 'remotion');
  });
  bancoAtual = null;
});

test('remotion: série Ano Pessoal 2027 (23/12 = Ano 1, com a conta) e, depois de 20/01, número e signo alternando', async () => {
  await comEnv(ENV_REMOTION, async () => {
    const db = dbRemotion();
    bancoAtual = db;
    const sb = fakeSupabase(db);
    const t = await trabalhoDoReels({ supabase: sb, data: '2026-12-23', baseUrl: BASE, segredo: 'segredo', chamar: iaRemotion() });
    assert.ok(t.remotion, t.aviso);
    const linha = db[TABELA_REMOTION].find((l) => l.data === '2026-12-23');
    assert.equal(linha.tema, 'ano_pessoal');
    assert.deepEqual([linha.roteiro.assunto.tipo, linha.roteiro.assunto.valor], ['ano_pessoal', '1']);
    assert.match(linha.roteiro.narracao, /Deu 1\?/);
    assert.match(linha.roteiro.narracao, /Segue a página/);
    assert.ok(linha.roteiro.hashtags.includes('#anopessoal2027'));
    // depois da série, o animal chinês sozinho até 15/02/2027 (dez/2026); só
    // depois disso entram anjo/compatibilidade/número/signo em rodízio
    const t2 = await trabalhoDoReels({ supabase: sb, data: '2027-01-22', baseUrl: BASE, segredo: 'segredo', chamar: iaRemotion() });
    assert.ok(t2.remotion, t2.aviso);
    await trabalhoDoReels({ supabase: sb, data: '2027-01-27', baseUrl: BASE, segredo: 'segredo', chamar: iaRemotion() });
    await trabalhoDoReels({ supabase: sb, data: '2027-02-17', baseUrl: BASE, segredo: 'segredo', chamar: iaRemotion() });
    assert.equal(db[TABELA_REMOTION].find((l) => l.data === '2027-01-22').roteiro.assunto.tipo, 'animal_chines');
    assert.equal(db[TABELA_REMOTION].find((l) => l.data === '2027-01-27').roteiro.assunto.tipo, 'animal_chines');
    assert.equal(db[TABELA_REMOTION].find((l) => l.data === '2027-02-17').roteiro.assunto.tipo, 'anjo');
  });
  bancoAtual = null;
});

test('remotion (quarta, sem o interativo): falha cai no narrado (sem migração, IA reprovada) e semremotion pula; chave desligada não muda nada', async () => {
  await comEnv(ENV_REMOTION, async () => {
    // sem a migração 0048: o narrado de sempre, com aviso
    let db = dbNarrado();
    let t = await trabalhoDoReels({ supabase: fakeSupabase(db), data: '2026-11-25', baseUrl: BASE, segredo: 's', chamar: async (s, u) => (await iaRemotion()(s, u)) ?? iaNarrado()(s, u) });
    assert.equal(t.remotion, undefined);
    assert.equal(t.narrado, true);
    assert.match(t.aviso, /remotion falhou.*0048/);
    // IA reprovando (gancho já diz o número)
    db = dbRemotion();
    const ruim = async (s, u) => {
      if (!String(u).includes('PEDIDO DE AÇÃO DO DIA')) return iaNarrado()(s, u);
      const r = roteiroRemotionDoPedido(u);
      r.narracao = r.narracao.replace('Você visualiza e responde só amanhã?', 'Gêmeos responde só amanhã?');
      r.gancho = 'Gêmeos responde só amanhã?';
      return s.includes('editora-chefe') ? { aprovado: false, problemas: ['gancho'], conteudo: r } : r;
    };
    t = await trabalhoDoReels({ supabase: fakeSupabase(db), data: '2026-11-25', baseUrl: BASE, segredo: 's', chamar: ruim });
    assert.equal(t.narrado, true);
    assert.match(t.aviso, /roteiro do Remotion reprovado/);
    // semremotion=1 (o render falhou no GitHub): direto pro narrado, sem aviso novo
    db = dbRemotion();
    t = await trabalhoDoReels({ supabase: fakeSupabase(db), data: '2026-11-25', baseUrl: BASE, segredo: 's', chamar: async (s, u) => (await iaRemotion()(s, u)) ?? iaNarrado()(s, u), semRemotion: true });
    assert.equal(t.remotion, undefined);
    assert.equal(t.narrado, true);
    assert.equal(db[TABELA_REMOTION].length, 0);
  });
  // só o Remotion ligado (narrado desligado): falhou = card de 9s
  await comEnv({ ...ENV_REMOTION, SOCIAL_REELS_NARRADO: null }, async () => {
    const t = await trabalhoDoReels({ supabase: fakeSupabase(dbNarrado()), data: '2026-11-25', baseUrl: BASE, segredo: 's', chamar: iaRemotion() });
    assert.equal(t.narrado, false);
    assert.equal(t.duracao, 9);
    assert.match(t.aviso, /remotion falhou, foi pro card de 9s/);
  });
  // chave desligada: o narrado de sempre, sem chamar a IA do Remotion
  await comEnv({ ...ENV_REMOTION, SOCIAL_REELS_REMOTION: null }, async () => {
    const ia = { remotion: 0 };
    const t = await trabalhoDoReels({ supabase: fakeSupabase(dbRemotion()), data: '2026-11-25', baseUrl: BASE, segredo: 's', chamar: async (s, u) => (await iaRemotion(ia)(s, u)) ?? iaNarrado()(s, u) });
    assert.equal(t.remotion, undefined);
    assert.equal(t.narrado, true);
    assert.equal(ia.remotion, 0);
  });
});

test('rodízio do Remotion: quarta e sexta; quinta segue narrada; desligado, nada muda', async () => {
  await comEnv(ENV_REMOTION, async () => {
    const chamar = async (s, u) => (await iaRemotion()(s, u)) ?? iaNarrado()(s, u);
    const sexta = await trabalhoDoReels({ supabase: fakeSupabase(dbRemotion()), data: '2026-11-27', baseUrl: BASE, segredo: 's', chamar });
    assert.ok(sexta.remotion, sexta.aviso);
    const db = dbRemotion();
    const quinta = await trabalhoDoReels({ supabase: fakeSupabase(db), data: '2026-11-26', baseUrl: BASE, segredo: 's', chamar });
    assert.equal(quinta.remotion, undefined);
    assert.equal(quinta.narrado, true);
    assert.equal(db[TABELA_REMOTION].length, 0, 'na quinta o Remotion nem é gerado');
  });
  assert.equal(formatoDoReel('2026-11-25', { remotion: true }), 'remotion');
  assert.equal(formatoDoReel('2026-11-27', { remotion: true, frase: true }), 'remotion');
  assert.equal(formatoDoReel('2026-11-27', { frase: true }), 'frase');
  assert.equal(formatoDoReel('2026-11-25', {}), 'pausa');
  for (const d of ['2026-11-23', '2026-11-24', '2026-11-26', '2026-11-28', '2026-11-29']) {
    assert.equal(formatoDoReel(d, { remotion: true }), formatoDoReel(d, {}), d);
  }
});

// ── "Lua Cheia/Nova" (SOCIAL_REELS_LUA=on, overlay) ─────────────────────────
// Datas reais (lib/social.js#luaDoDia, conferidas em tests/reelsLua.test.js):
//   2027-02-06 Lua Nova em Aquário, sábado — dia comum (base: "carta"), sem
//              nenhum outro overlay: a Lua assume na hora.
//   2026-12-23 Lua Cheia em Câncer, quarta — dentro da série do Ano Pessoal:
//              PROTEGIDA, o Remotion continua.
//   2027-06-04 Lua Nova em Gêmeos, sexta — bem depois de FIM_ANIMAL_CHINES
//              (rodízio fixo anjo/compatibilidade/signo_numero): LIVRE, a Lua
//              vence o Remotion (que nem chega a ser gerado).
const ENV_LUA = { ...ENV_INTERATIVO, SOCIAL_REELS_LUA: 'on' };

test('"Lua Cheia/Nova" (SOCIAL_REELS_LUA=on): assume um dia comum (sábado/carta), sem ElevenLabs, formato gravado "lua", nunca vai pro TikTok; falha cai pro formato de sempre', async () => {
  const SABADO_LUA_NOVA = '2027-02-06';
  await comEnv({ ...ENV_LUA, SOCIAL_AUTOMACAO: 'instagram,tiktok' }, async () => {
    const db = dbInterativo();
    bancoAtual = db;
    const sb = fakeSupabase(db);
    const t = await trabalhoDoReels({ supabase: sb, data: SABADO_LUA_NOVA, baseUrl: BASE, segredo: 'segredo', chamar: iaNarrado() });
    assert.equal(t.lua, true);
    assert.equal(t.duracao, 14);
    assert.equal(t.narrado, false);
    assert.equal(t.interativo, undefined);
    assert.equal(chamadas.eleven.length, 0, 'sem voz: não chama o ElevenLabs');
    assert.equal(db.social_reels_interativos.length, 0, 'não escreve na tabela do interativo');
    const pag = new URL(t.pagina);
    assert.equal(pag.searchParams.get('n'), '5');
    const v = versaoServida(db, SABADO_LUA_NOVA);
    assert.ok(conferirAssinatura({ data: SABADO_LUA_NOVA, formato: 'reels-lua', indice: db.social_conteudos[0].indice, v, t: pag.searchParams.get('t') }, 'segredo'));

    // dia comum, sem Lua Cheia/Nova: a chave não muda nada (continua "carta")
    const tComum = await trabalhoDoReels({ supabase: fakeSupabase(dbInterativo()), data: '2027-02-02', baseUrl: BASE, segredo: 's', chamar: iaNarrado() });
    assert.equal(tComum.lua, undefined);
    assert.equal(tComum.interativo, 'carta');

    // falhou lá no GitHub: &semlua=1 cai pro formato de sempre do dia (carta, aqui)
    const t2 = await trabalhoDoReels({ supabase: sb, data: SABADO_LUA_NOVA, baseUrl: BASE, segredo: 'segredo', chamar: iaNarrado(), semLua: true });
    assert.equal(t2.lua, undefined);
    assert.equal(t2.interativo, 'carta');

    db.storage.reels.add(t.upload.caminho);
    const pub = await publicarReelsDoArquivo({ supabase: sb, data: SABADO_LUA_NOVA, caminho: t.upload.caminho, lua: true });
    assert.ok(pub.ok);
    const post = db.social_posts.find((p) => p.rede === 'instagram' && p.tipo === 'reels');
    assert.equal(post.formato, 'lua');
    const c = chamadas.containers.find((x) => x.tipo === 'REELS');
    assert.match(c.legenda, /^Lua Nova em Aquário/);
    // nunca vai pro TikTok, mesmo com a automação ligada (sem bot, sem personalização)
    assert.equal(db.social_posts.some((p) => p.rede === 'tiktok' && p.tipo === 'reels'), false);
  });
  bancoAtual = null;

  // chave desligada: o dia segue "carta" de sempre, mesmo sendo Lua Nova de verdade
  await comEnv(ENV_INTERATIVO, async () => {
    const t = await trabalhoDoReels({ supabase: fakeSupabase(dbInterativo()), data: SABADO_LUA_NOVA, baseUrl: BASE, segredo: 's', chamar: iaNarrado() });
    assert.equal(t.lua, undefined);
    assert.equal(t.interativo, 'carta');
  });
});

test('"Lua Cheia/Nova" nunca passa na frente das séries do Remotion: protegida numa quarta/sexta de série, mas vence o rodízio fixo livre (que nem é gerado)', async () => {
  const ENV_REMOTION_LUA = { ...ENV_REMOTION, SOCIAL_REELS_LUA: 'on' };
  await comEnv(ENV_REMOTION_LUA, async () => {
    // quarta, Lua Cheia de verdade, mas dentro da série do Ano Pessoal: o Remotion continua
    const dbProtegido = dbRemotion();
    const tProtegido = await trabalhoDoReels({ supabase: fakeSupabase(dbProtegido), data: '2026-12-23', baseUrl: BASE, segredo: 's', chamar: iaRemotion() });
    assert.ok(tProtegido.remotion, tProtegido.aviso);
    assert.equal(tProtegido.lua, undefined);

    // sexta, Lua Nova de verdade, bem depois de FIM_ANIMAL_CHINES (rodízio fixo
    // livre): a Lua vence — e o Remotion nem chega a ser gerado (sem chamada à IA/ElevenLabs)
    const dbLivre = dbRemotion();
    const t = await trabalhoDoReels({ supabase: fakeSupabase(dbLivre), data: '2027-06-04', baseUrl: BASE, segredo: 's', chamar: iaRemotion() });
    assert.equal(t.lua, true);
    assert.equal(t.remotion, undefined);
    assert.equal(dbLivre[TABELA_REMOTION].length, 0, 'o Remotion nem é gerado quando a Lua vence o dia');
  });
});

test('idsMapaVivoDoBanco: [] com a tabela vazia ou sem a migração; devolve os ids gravados pela rota admin quando existem', async () => {
  const dbVazio = { ...novoDb(), social_reels_mapa_vivo_perfis: [] };
  assert.deepEqual(await idsMapaVivoDoBanco(fakeSupabase(dbVazio)), []);

  const dbSemMigracao = { ...novoDb() }; // tabela nem existe (0054 não rodou)
  assert.deepEqual(await idsMapaVivoDoBanco(fakeSupabase(dbSemMigracao)), []);

  const dbComPerfis = { ...novoDb(), social_reels_mapa_vivo_perfis: [{ analise_id: 'id-1' }, { analise_id: 'id-2' }] };
  assert.deepEqual(await idsMapaVivoDoBanco(fakeSupabase(dbComPerfis)), ['id-1', 'id-2']);
});
