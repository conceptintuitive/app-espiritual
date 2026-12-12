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
// PUBLISH_COMPLETE só se/quando a pessoa publicar pelo app. FAILED = erro,
// com um fail_reason (ver explicacaoFailReason abaixo).
export async function fetchPublishStatus({ accessToken, publishId }) {
  return tiktokJsonRequest(TIKTOK_POST_STATUS_URL, accessToken, { publish_id: publishId });
}

// dez/2026: significado de cada fail_reason, pra app/api/social/tiktok-status
// explicar o motivo em vez de só devolver o código cru. NÃO confirmado
// contra a doc oficial do TikTok (developers.tiktok.com não é alcançável
// deste ambiente agora) — reunido de fontes de terceiros sobre a Content
// Posting API. Trate como uma pista, não como certeza; a doc oficial (Get
// Post Status) é a fonte de verdade — confira lá se a explicação não bater.
export const FAIL_REASON_TIKTOK = {
  video_pull_failed: 'erro ao baixar o vídeo (isso é do modo PULL_FROM_URL — não devia aparecer num upload por FILE_UPLOAD).',
  url_ownership_unverified: 'domínio da URL não verificado (também é do modo PULL_FROM_URL, não do FILE_UPLOAD).',
  file_format_check_failed: 'o TikTok rejeitou o formato do arquivo (container/codec) depois de receber os bytes.',
  frame_rate_check_failed: 'taxa de quadros do vídeo fora do aceito (nome não confirmado na doc oficial).',
  spam_risk_too_many_posts: 'limite de posts/risco de spam da conta — não é problema do vídeo em si.',
  publish_cancelled: 'o envio foi cancelado (ex.: outro publish_id da mesma conta tomou o lugar).',
  internal: 'erro interno do TikTok — geralmente passa tentando de novo com um publish_id novo.',
};

/** Explicação em português de um fail_reason do TikTok, ou null se não estiver na tabela (ou não houver falha). */
export function explicacaoFailReason(failReason) {
  return FAIL_REASON_TIKTOK[failReason] || null;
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

// ── Video post pro Reels (app/api/social/reels/publicar) — sempre rascunho ──
// Diferente das fotos, o vídeo do Reels NÃO vai por PULL_FROM_URL: ele mora
// no bucket do Supabase Storage (supabase.co), um domínio que nunca foi
// verificado no app do TikTok for Developers (só o domínio do site foi, pras
// fotos, que são servidas por uma rota própria em intuitiveconcept.com.br).
// Em vez de criar essa verificação, baixa o MP4 do bucket aqui no servidor e
// sobe os bytes direto pro TikTok (FILE_UPLOAD), sem precisar que o TikTok
// busque a URL sozinho.
//
// dez/2026 (bug real, achado pela Bianca): isto chamava TIKTOK_CONTENT_INIT_URL
// (/v2/post/publish/content/init/) com media_type VIDEO — esse endpoint só
// aceita PHOTO (é o que enviarFotoProInbox/postarFotoDireto usam de verdade);
// o TikTok respondia "Invalid media_type or post_mode" e o Reels nunca
// chegava lá. Vídeo pro inbox tem que usar o endpoint PRÓPRIO de vídeo,
// /v2/post/publish/inbox/video/init/ (TIKTOK_INBOX_INIT_URL), que só aceita
// source_info (sem post_info nem media_type/post_mode) — initInboxUpload no
// topo do arquivo já chamava esse endpoint certo; esta função só precisava
// reusá-lo em vez de montar a chamada errada na mão.
//
// Sempre rascunho, nunca Direct Post: o Direct Post exige escolha de
// privacidade e consentimento por post (tela /admin/tiktok, pensada pro
// carrossel de fotos do dia) — reaproveitar essa mesma aprovação pro vídeo
// sairia sem a confirmação específica que o TikTok exige pra este conteúdo.
// Mesma razão de initInboxUpload: fluxo 100% automático não tem como
// confirmar por post. Por isso, como no resto do inbox de vídeo, não dá pra
// mandar título/descrição aqui — quem define isso é a pessoa, no app, ao
// publicar o rascunho (os parâmetros titulo/descricao que os call sites
// calculavam ficaram sem uso e saíram dali também).
export async function enviarVideoProInbox({ accessToken, buffer }) {
  const { publish_id, upload_url } = await initInboxUpload({ accessToken, videoSizeBytes: buffer.byteLength });
  await uploadVideoInChunks({ uploadUrl: upload_url, buffer });
  return { publish_id };
}
