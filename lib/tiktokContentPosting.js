// lib/tiktokContentPosting.js
// TikTok Content Posting API (Upload to inbox, método FILE_UPLOAD) — envia um
// vídeo já pronto (vindo do Creatomate) pros RASCUNHOS da conta TikTok
// conectada via OAuth (lib/tiktokOAuth.js). O TikTok notifica a conta e a
// publicação final (legenda, privacidade, postar) é feita à mão no app.
// Usado por app/api/tiktok/publish/route.js. Exige o escopo video.upload.
//
// Por que inbox e não Direct Post: Direct Post (video.publish) exige app
// auditado com uma tela de confirmação por post — um fluxo 100% automático
// (Make → API) dificilmente passa nessa auditoria.
//
// Referência: https://developers.tiktok.com/doc/content-posting-api-reference-upload-video
// (endpoints e regras de chunk podem mudar de versão — confira a doc oficial
// se algo começar a falhar com erro de validação do TikTok).

export const TIKTOK_INBOX_INIT_URL = "https://open.tiktokapis.com/v2/post/publish/inbox/video/init/";
export const TIKTOK_POST_STATUS_URL = "https://open.tiktokapis.com/v2/post/publish/status/fetch/";

// Limite defensivo pra não estourar a memória da function na Vercel baixando
// um vídeo gigante sem querer. Ajuste se os vídeos do Creatomate forem
// maiores que isso rotineiramente (e reveja o maxDuration da rota também).
export const MAX_VIDEO_BYTES = 100 * 1024 * 1024; // 100MB

// Regras de chunk do FILE_UPLOAD: um chunk só (até 64MB) cobre a grande
// maioria dos vídeos curtos de rede social; acima disso, divide em
// pedaços de 64MB (o TikTok exige mínimo de 5MB por chunk, exceto o
// último/único chunk).
const MAX_CHUNK_SIZE = 64 * 1024 * 1024; // 64MB

function computeChunks(videoSizeBytes) {
  if (videoSizeBytes <= MAX_CHUNK_SIZE) {
    return { chunkSize: videoSizeBytes, totalChunkCount: 1 };
  }
  const chunkSize = MAX_CHUNK_SIZE;
  const totalChunkCount = Math.ceil(videoSizeBytes / chunkSize);
  return { chunkSize, totalChunkCount };
}

async function tiktokJsonRequest(url, accessToken, body) {
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json; charset=UTF-8",
    },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  const errorCode = json?.error?.code;
  if (!res.ok || (errorCode && errorCode !== "ok")) {
    const detail = json?.error?.message || `HTTP ${res.status}`;
    throw new Error(`${detail} (log_id: ${json?.error?.log_id || "n/a"})`);
  }
  return json.data;
}

// Baixa o MP4 do Creatomate pro servidor (buffer em memória). Só o servidor
// vê essa URL e esse conteúdo — nada disso passa pelo frontend.
export async function downloadVideo(videoUrl) {
  const res = await fetch(videoUrl);
  if (!res.ok) throw new Error(`Falha ao baixar o vídeo (${videoUrl}): HTTP ${res.status}`);

  const contentLength = Number(res.headers.get("content-length") || 0);
  if (contentLength && contentLength > MAX_VIDEO_BYTES) {
    throw new Error(
      `Vídeo tem ${(contentLength / 1024 / 1024).toFixed(1)}MB, acima do limite de ${MAX_VIDEO_BYTES / 1024 / 1024}MB configurado em lib/tiktokContentPosting.js`
    );
  }

  const buffer = await res.arrayBuffer();
  if (buffer.byteLength > MAX_VIDEO_BYTES) {
    throw new Error(`Vídeo baixado tem ${(buffer.byteLength / 1024 / 1024).toFixed(1)}MB, acima do limite configurado`);
  }
  return buffer;
}

// Inicializa o upload pro inbox (rascunhos) via FILE_UPLOAD. Devolve
// publish_id (pra checar status depois) e upload_url (URL pré-assinada pro
// PUT do binário). Diferente do Direct Post, aqui não vai legenda nem
// privacidade — quem define isso é a pessoa, no app, ao publicar o rascunho.
export async function initInboxUpload({ accessToken, videoSizeBytes }) {
  const { chunkSize, totalChunkCount } = computeChunks(videoSizeBytes);

  const data = await tiktokJsonRequest(TIKTOK_INBOX_INIT_URL, accessToken, {
    source_info: {
      source: "FILE_UPLOAD",
      video_size: videoSizeBytes,
      chunk_size: chunkSize,
      total_chunk_count: totalChunkCount,
    },
  });

  return { publish_id: data.publish_id, upload_url: data.upload_url };
}

// Envia o vídeo (buffer já baixado) pro upload_url devolvido pelo init,
// em um ou mais pedaços conforme o tamanho — a URL já é assinada/temporária,
// não precisa (nem aceita) o Authorization: Bearer nessa chamada.
export async function uploadVideoInChunks({ uploadUrl, buffer }) {
  const totalSize = buffer.byteLength;
  const { chunkSize, totalChunkCount } = computeChunks(totalSize);

  for (let i = 0; i < totalChunkCount; i++) {
    const start = i * chunkSize;
    const end = Math.min(start + chunkSize, totalSize) - 1;
    const chunk = buffer.slice(start, end + 1);

    const res = await fetch(uploadUrl, {
      method: "PUT",
      headers: {
        "Content-Type": "video/mp4",
        "Content-Range": `bytes ${start}-${end}/${totalSize}`,
      },
      body: chunk,
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`Falha no upload do vídeo (chunk ${i + 1}/${totalChunkCount}): HTTP ${res.status} ${text}`.trim());
    }
  }
}

// Consulta o status de um upload em andamento. Logo depois do upload quase
// sempre ainda está processando (PROCESSING_UPLOAD). No modo inbox, o status
// de sucesso é SEND_TO_USER_INBOX (chegou nos rascunhos); vira
// PUBLISH_COMPLETE só se/quando a pessoa publicar pelo app. FAILED = erro.
export async function fetchPublishStatus({ accessToken, publishId }) {
  return tiktokJsonRequest(TIKTOK_POST_STATUS_URL, accessToken, { publish_id: publishId });
}

// ── Photo post pros rascunhos (conteúdo diário, app/api/cron/social) ───────
// /v2/post/publish/content/init/ com post_mode MEDIA_UPLOAD = vai pro inbox
// (rascunhos) da conta, como os vídeos; a pessoa publica no app. O TikTok
// BAIXA a imagem da URL (PULL_FROM_URL): o domínio ou prefixo da URL precisa
// estar verificado no app do TikTok for Developers (URL properties), senão
// volta "url_ownership_unverified". JPEG ou WEBP.
// Referência: https://developers.tiktok.com/doc/content-posting-api-reference-photo-post
export const TIKTOK_CONTENT_INIT_URL = "https://open.tiktokapis.com/v2/post/publish/content/init/";

export async function enviarFotoProInbox({ accessToken, imageUrls, titulo = "", descricao = "" }) {
  const data = await tiktokJsonRequest(TIKTOK_CONTENT_INIT_URL, accessToken, {
    post_info: { title: titulo.slice(0, 90), description: descricao.slice(0, 4000) },
    source_info: { source: "PULL_FROM_URL", photo_cover_index: 0, photo_images: imageUrls },
    post_mode: "MEDIA_UPLOAD",
    media_type: "PHOTO",
  });
  return { publish_id: data.publish_id };
}

// ── Direct Post (depois da auditoria do TikTok) ────────────────────────────
// Só é usado quando TIKTOK_DIRECT_POST=on E o post do dia foi aprovado na tela
// /admin/tiktok (privacidade escolhida à mão, consentimento por post: regras
// de UX que o TikTok exige). Antes da auditoria, o TikTok força SELF_ONLY.
// Referência: https://developers.tiktok.com/doc/content-sharing-guidelines
export const TIKTOK_CREATOR_INFO_URL = "https://open.tiktokapis.com/v2/post/publish/creator_info/query/";

/** Quem vai receber o post: apelido, avatar, opções de privacidade, interações bloqueadas. */
export async function consultarCreatorInfo(accessToken) {
  return tiktokJsonRequest(TIKTOK_CREATOR_INFO_URL, accessToken, {});
}

export async function postarFotoDireto({
  accessToken, imageUrls, titulo = "", descricao = "", privacyLevel, disableComment = false, autoAddMusic = true,
  brandContent = false, brandOrganic = false,
}) {
  if (!privacyLevel) throw new Error("Direct Post sem privacidade escolhida (a tela de aprovação exige)");
  const data = await tiktokJsonRequest(TIKTOK_CONTENT_INIT_URL, accessToken, {
    post_info: {
      title: titulo.slice(0, 90),
      description: descricao.slice(0, 4000),
      privacy_level: privacyLevel,
      disable_comment: disableComment,
      auto_add_music: autoAddMusic,
      brand_content_toggle: brandContent,
      brand_organic_toggle: brandOrganic,
    },
    source_info: { source: "PULL_FROM_URL", photo_cover_index: 0, photo_images: imageUrls },
    post_mode: "DIRECT_POST",
    media_type: "PHOTO",
  });
  return { publish_id: data.publish_id };
}

// ── Video post (Reels, app/api/social/reels/publicar) ──────────────────────
// Mesmo endpoint/mesmo domínio já verificado pelas fotos (photo_images) —
// aqui com media_type VIDEO e source_info.video_url em vez de photo_images.
// O vídeo já está público no bucket do Supabase Storage (lib/socialServidor.js
// confere com HEAD antes de chamar), então PULL_FROM_URL evita baixar/montar
// o buffer aqui (ao contrário do initInboxUpload/uploadVideoInChunks acima,
// que são do fluxo antigo via Creatomate/Make).

export async function enviarVideoProInbox({ accessToken, videoUrl, titulo = "", descricao = "" }) {
  const data = await tiktokJsonRequest(TIKTOK_CONTENT_INIT_URL, accessToken, {
    post_info: { title: titulo.slice(0, 90), description: descricao.slice(0, 4000) },
    source_info: { source: "PULL_FROM_URL", video_url: videoUrl },
    post_mode: "MEDIA_UPLOAD",
    media_type: "VIDEO",
  });
  return { publish_id: data.publish_id };
}

// auto_add_music não existe pra vídeo na API do TikTok (é só de slideshow de
// foto) — por isso não entra aqui, diferente de postarFotoDireto.
export async function postarVideoDireto({
  accessToken, videoUrl, titulo = "", descricao = "", privacyLevel, disableComment = false,
  brandContent = false, brandOrganic = false,
}) {
  if (!privacyLevel) throw new Error("Direct Post sem privacidade escolhida (a tela de aprovação exige)");
  const data = await tiktokJsonRequest(TIKTOK_CONTENT_INIT_URL, accessToken, {
    post_info: {
      title: titulo.slice(0, 90),
      description: descricao.slice(0, 4000),
      privacy_level: privacyLevel,
      disable_comment: disableComment,
      brand_content_toggle: brandContent,
      brand_organic_toggle: brandOrganic,
    },
    source_info: { source: "PULL_FROM_URL", video_url: videoUrl },
    post_mode: "DIRECT_POST",
    media_type: "VIDEO",
  });
  return { publish_id: data.publish_id };
}
