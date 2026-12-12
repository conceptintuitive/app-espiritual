// Testes de lib/tiktokContentPosting.js — npm test. fetch falso em memória
// (mesmo padrão de tests/reveillon2027Publicar.test.js): sem rede de verdade,
// confere exatamente qual endpoint e qual corpo cada função manda pro TikTok.
//
// dez/2026 (bug real, achado pela Bianca): enviarVideoProInbox chamava
// TIKTOK_CONTENT_INIT_URL (endpoint de FOTO) com media_type VIDEO, e o
// TikTok respondia "Invalid media_type or post_mode" — o Reels nunca chegava
// no TikTok. Nenhum teste existente pegava isso porque os testes da
// automação social (tests/socialCron.test.js, tests/reveillon2027Publicar.test.js)
// testam só o isolamento do erro quando a conta não está conectada
// (NEXT_PUBLIC_SUPABASE_URL ausente), nunca a chamada HTTP de verdade. Este
// arquivo testa lib/tiktokContentPosting.js isolado (sem Supabase, sem
// socialServidor.js), exatamente pra cobrir isso.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TIKTOK_INBOX_INIT_URL, TIKTOK_POST_STATUS_URL, TIKTOK_CONTENT_INIT_URL, MAX_VIDEO_BYTES,
  initInboxUpload, uploadVideoInChunks, enviarVideoProInbox, enviarFotoProInbox, postarFotoDireto, fetchPublishStatus,
  explicacaoFailReason, FAIL_REASON_TIKTOK,
} from '../lib/tiktokContentPosting.js';

function respostaOk(data) {
  return { ok: true, status: 200, json: async () => ({ data, error: { code: 'ok', message: '' } }) };
}
function respostaErro(mensagem, status = 400) {
  return { ok: false, status, json: async () => ({ data: null, error: { code: 'invalid_param', message: mensagem, log_id: 'log-1' } }) };
}

test('enviarVideoProInbox: chama o endpoint de vídeo pro inbox (nunca o de foto), só com source_info — sem post_info/media_type/post_mode', async () => {
  const chamadas = [];
  const bytes = new Uint8Array(10).fill(1);
  const buffer = bytes.buffer;
  global.fetch = async (url, opts = {}) => {
    chamadas.push({ url: String(url), opts });
    if (url === TIKTOK_INBOX_INIT_URL) {
      const body = JSON.parse(opts.body);
      assert.deepEqual(Object.keys(body), ['source_info'], 'não pode mandar post_info/media_type/post_mode pro endpoint de vídeo');
      assert.deepEqual(body.source_info, { source: 'FILE_UPLOAD', video_size: 10, chunk_size: 10, total_chunk_count: 1 });
      return respostaOk({ publish_id: 'p1', upload_url: 'https://upload.example.com/x' });
    }
    if (url === 'https://upload.example.com/x') {
      assert.equal(opts.method, 'PUT');
      assert.equal(opts.headers['Content-Range'], 'bytes 0-9/10');
      assert.equal(opts.headers['Content-Type'], 'video/mp4');
      return { ok: true, status: 200 };
    }
    throw new Error(`fetch não esperado: ${url}`);
  };

  const r = await enviarVideoProInbox({ accessToken: 'tok', buffer });
  assert.equal(r.publish_id, 'p1');
  assert.equal(chamadas.length, 2, 'init + 1 PUT (vídeo pequeno, 1 chunk só)');
  assert.equal(chamadas[0].url, TIKTOK_INBOX_INIT_URL);
  assert.notEqual(chamadas[0].url, TIKTOK_CONTENT_INIT_URL, 'o bug era chamar o endpoint de foto pro vídeo');
});

test('enviarVideoProInbox: vídeo grande divide em vários chunks de 64MB, cada PUT com o Content-Range certo', async () => {
  const totalSize = 64 * 1024 * 1024 + 10; // 1 chunk cheio + 1 pedacinho
  const buffer = new ArrayBuffer(totalSize);
  const puts = [];
  global.fetch = async (url, opts = {}) => {
    if (url === TIKTOK_INBOX_INIT_URL) {
      const body = JSON.parse(opts.body);
      assert.equal(body.source_info.total_chunk_count, 2);
      assert.equal(body.source_info.chunk_size, 64 * 1024 * 1024);
      return respostaOk({ publish_id: 'p2', upload_url: 'https://upload.example.com/y' });
    }
    puts.push(opts.headers['Content-Range']);
    return { ok: true, status: 200 };
  };

  await enviarVideoProInbox({ accessToken: 'tok', buffer });
  assert.deepEqual(puts, [
    `bytes 0-${64 * 1024 * 1024 - 1}/${totalSize}`,
    `bytes ${64 * 1024 * 1024}-${totalSize - 1}/${totalSize}`,
  ]);
});

test('enviarVideoProInbox: erro no init (ex. "Invalid media_type or post_mode") propaga e nunca chega a subir o vídeo', async () => {
  let putChamado = false;
  global.fetch = async (url) => {
    if (url === TIKTOK_INBOX_INIT_URL) return respostaErro('Invalid media_type or post_mode');
    putChamado = true;
    return { ok: true, status: 200 };
  };
  await assert.rejects(
    () => enviarVideoProInbox({ accessToken: 'tok', buffer: new ArrayBuffer(10) }),
    /Invalid media_type or post_mode/,
  );
  assert.equal(putChamado, false);
});

test('initInboxUpload: 1 chunk pra vídeo pequeno, nunca abaixo de 1', async () => {
  global.fetch = async (url, opts) => {
    assert.equal(url, TIKTOK_INBOX_INIT_URL);
    const body = JSON.parse(opts.body);
    assert.deepEqual(body, { source_info: { source: 'FILE_UPLOAD', video_size: 5, chunk_size: 5, total_chunk_count: 1 } });
    return respostaOk({ publish_id: 'p3', upload_url: 'https://upload.example.com/z' });
  };
  const r = await initInboxUpload({ accessToken: 'tok', videoSizeBytes: 5 });
  assert.deepEqual(r, { publish_id: 'p3', upload_url: 'https://upload.example.com/z' });
});

test('uploadVideoInChunks: PUT sem Authorization (a upload_url já é assinada)', async () => {
  global.fetch = async (url, opts) => {
    assert.equal(opts.headers.Authorization, undefined);
    return { ok: true, status: 200 };
  };
  await uploadVideoInChunks({ uploadUrl: 'https://upload.example.com/w', buffer: new ArrayBuffer(3) });
});

test('uploadVideoInChunks: PUT com erro HTTP lança com o chunk certo na mensagem', async () => {
  global.fetch = async () => ({ ok: false, status: 500, text: async () => 'falhou' });
  await assert.rejects(
    () => uploadVideoInChunks({ uploadUrl: 'https://upload.example.com/w', buffer: new ArrayBuffer(3) }),
    /chunk 1\/1.*HTTP 500/,
  );
});

test('fetchPublishStatus: chama o endpoint de status com o publish_id', async () => {
  global.fetch = async (url, opts) => {
    assert.equal(url, TIKTOK_POST_STATUS_URL);
    assert.deepEqual(JSON.parse(opts.body), { publish_id: 'abc' });
    return respostaOk({ status: 'SEND_TO_USER_INBOX' });
  };
  const r = await fetchPublishStatus({ accessToken: 'tok', publishId: 'abc' });
  assert.deepEqual(r, { status: 'SEND_TO_USER_INBOX' });
});

// Regressão: as fotos continuam usando o endpoint certo (o que o vídeo usava
// por engano) e media_type PHOTO, pra não misturar os dois de novo no futuro.
test('enviarFotoProInbox e postarFotoDireto: endpoint de foto, media_type PHOTO, PULL_FROM_URL', async () => {
  const chamadas = [];
  global.fetch = async (url, opts) => {
    chamadas.push(JSON.parse(opts.body));
    return respostaOk({ publish_id: `p-${chamadas.length}` });
  };
  await enviarFotoProInbox({ accessToken: 'tok', imageUrls: ['https://x/1.jpg'], titulo: 'T', descricao: 'D' });
  await postarFotoDireto({ accessToken: 'tok', imageUrls: ['https://x/1.jpg'], privacyLevel: 'SELF_ONLY' });

  for (const body of chamadas) {
    assert.equal(body.media_type, 'PHOTO');
    assert.equal(body.source_info.source, 'PULL_FROM_URL');
  }
  assert.equal(chamadas[0].post_mode, 'MEDIA_UPLOAD');
  assert.equal(chamadas[1].post_mode, 'DIRECT_POST');
});

test('MAX_VIDEO_BYTES: limite defensivo positivo e abaixo de 500MB (função roda numa serverless function)', () => {
  assert.ok(MAX_VIDEO_BYTES > 0);
  assert.ok(MAX_VIDEO_BYTES < 500 * 1024 * 1024);
});

test('explicacaoFailReason: devolve a explicação de cada entrada da tabela; null pro que não está lá ou vazio', () => {
  for (const chave of Object.keys(FAIL_REASON_TIKTOK)) {
    assert.equal(explicacaoFailReason(chave), FAIL_REASON_TIKTOK[chave]);
  }
  assert.equal(explicacaoFailReason('algo_que_nao_existe'), null);
  assert.equal(explicacaoFailReason(undefined), null);
  assert.equal(explicacaoFailReason(null), null);
});
