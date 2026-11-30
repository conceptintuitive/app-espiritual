-- Migração 0035: upload automático do Reels diário pro YouTube (Shorts —
-- vídeo longo é fase 2, ainda não implementada). Rode UMA VEZ inteiro no SQL
-- Editor do Supabase, antes de ligar SOCIAL_YOUTUBE=on. Pode rodar de novo
-- sem problema. Sem ela: o upload funciona igual (a trava usa social_posts,
-- igual Instagram/TikTok) — só fica sem o histórico detalhado por vídeo.
--
-- 1. social_posts.rede ganha 'youtube' (mesma trava (data, rede, tipo) do
--    Instagram e do TikTok — tipo continua 'reels').
-- 2. youtube_uploads: 1 linha por vídeo enviado, com o que social_posts não
--    guarda (video_id, título, erro completo) — pra conferir no YouTube
--    Studio ou debugar sem precisar ler os logs da function.

alter table social_posts drop constraint if exists social_posts_rede_check;
alter table social_posts add constraint social_posts_rede_check check (rede in ('instagram', 'tiktok', 'youtube'));

create table if not exists youtube_uploads (
  id bigint generated always as identity primary key,
  data date not null,                 -- dia do Reels (Brasília)
  video_id text,                      -- id do vídeo no YouTube (só em sucesso)
  tipo text not null default 'short' check (tipo in ('short', 'longo')),
  titulo text,
  status text not null check (status in ('ok', 'erro')),
  publicado_em timestamptz,
  erro text,
  criado_em timestamptz not null default now(),
  unique (data, tipo)
);
create index if not exists youtube_uploads_data_idx on youtube_uploads (data desc);
alter table youtube_uploads enable row level security;

-- Pra conferir:
--   select data, tipo, status, video_id, titulo, erro from youtube_uploads order by data desc limit 14;
