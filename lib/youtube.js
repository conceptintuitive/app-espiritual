// lib/youtube.js — YouTube Data API v3, upload de vídeo (Shorts na fase 1;
// vídeo longo é fase 2, ainda não implementada). Fetch puro, sem o pacote
// googleapis — mesmo padrão de lib/tiktokContentPosting.js e lib/instagram.js
// (esse repo não usa SDK de rede social nenhum, só fetch).
//
// OAuth: refresh token de uma conta do YouTube, gerado uma vez à mão com
// scripts/youtube-auth.mjs (ver README dessa pasta). Diferente do TikTok, o
// refresh token do Google não expira/roda sozinho — por isso não precisa de
// tabela no banco pra guardar token: cada chamada troca o refresh token por
// um access token novo (o endpoint é rápido e isso roda no máximo 1x por
// dia, não vale complicar com cache).
//
// Referência: https://developers.google.com/youtube/v3/docs/videos/insert
// (upload resumable: https://developers.google.com/youtube/v3/guides/using_resumable_upload_protocol)

export const YOUTUBE_TOKEN_URL = "https://oauth2.googleapis.com/token";
export const YOUTUBE_UPLOAD_URL = "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status";

// Categoria 22 = "People & Blogs" (developers.google.com/youtube/v3/docs/videoCategories).
export const CATEGORIA_PESSOAS_E_BLOGS = "22";

export function configYoutube(env = process.env) {
  const clientId = (env.YOUTUBE_CLIENT_ID || "").trim();
  const clientSecret = (env.YOUTUBE_CLIENT_SECRET || "").trim();
  const refreshToken = (env.YOUTUBE_REFRESH_TOKEN || "").trim();
  if (!clientId || !clientSecret || !refreshToken) return null;
  return { clientId, clientSecret, refreshToken };
}

/** Troca o refresh token por um access token novo (expira em ~1h, não guardamos). */
export async function getAccessToken(config) {
  const res = await fetch(YOUTUBE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      refresh_token: config.refreshToken,
      grant_type: "refresh_token",
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`YouTube (token) ${res.status}: ${json?.error_description || json?.error || "erro desconhecido"}`);
  return json.access_token;
}

// selfDeclaredMadeForKids: sempre false (conteúdo não é pra crianças).
// containsSyntheticMedia: sempre false — a narração é voz sintética lendo
// texto original, não mídia alterada/realista de uma pessoa ou evento real
// (é o caso que a política "Altered or synthetic content" do YouTube cobre).
// Se a política mudar ou o conteúdo mudar de natureza, reveja este default.
//
// privacyStatus: 'private' por padrão — ver o comentário em
// lib/socialServidor.js (Audit da YouTube API) sobre por que um projeto não
// auditado não consegue publicar vídeo público pela API mesmo pedindo.
export async function uploadShort({ accessToken, buffer, title, description, tags = [], privacyStatus = "private" }) {
  const initRes = await fetch(YOUTUBE_UPLOAD_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json; charset=UTF-8",
      "X-Upload-Content-Type": "video/mp4",
      "X-Upload-Content-Length": String(buffer.byteLength),
    },
    body: JSON.stringify({
      snippet: {
        title: title.slice(0, 100),
        description: description.slice(0, 5000),
        tags,
        categoryId: CATEGORIA_PESSOAS_E_BLOGS,
      },
      status: {
        selfDeclaredMadeForKids: false,
        containsSyntheticMedia: false,
        privacyStatus,
      },
    }),
  });
  if (!initRes.ok) {
    const detail = await initRes.text().catch(() => "");
    throw new Error(`YouTube (iniciar upload) HTTP ${initRes.status}: ${detail.slice(0, 300)}`);
  }
  const uploadUrl = initRes.headers.get("location");
  if (!uploadUrl) throw new Error("YouTube não devolveu a URL de upload (header Location ausente)");

  const putRes = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": "video/mp4" },
    body: buffer,
  });
  const json = await putRes.json().catch(() => ({}));
  if (!putRes.ok) throw new Error(`YouTube (enviar vídeo) HTTP ${putRes.status}: ${JSON.stringify(json).slice(0, 300)}`);
  return { videoId: json.id };
}
