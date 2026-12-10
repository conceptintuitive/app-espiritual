-- Conteúdo especial de Réveillon 2027 (carrossel + Reel + Story, fora do
-- rodízio diário): reaproveita social_posts como trava/idempotência (mesmo
-- padrão do resto da automação), só com 3 tipos novos — não mexe em nenhuma
-- linha nem em nenhum tipo já existente.
alter table social_posts drop constraint if exists social_posts_tipo_check;
alter table social_posts add constraint social_posts_tipo_check
  check (tipo in ('story', 'feed', 'reels', 'story_frase', 'reveillon_feed', 'reveillon_reels', 'reveillon_story'));

-- Cache do Reel do réveillon (narração do ElevenLabs + alinhamento): 1 linha
-- fixa (id 'reveillon-2027'), gerada uma vez, bem antes do dia 10/12 — o
-- publicar do dia só usa o que já estiver aqui, nunca gera na hora.
create table if not exists reveillon_reel (
  id text primary key default 'reveillon-2027',
  roteiro text not null,
  audio_caminho text,
  palavras jsonb,
  duracao numeric,
  gerado_em timestamptz,
  video_caminho text,
  publicado_em timestamptz,
  erro text,
  updated_at timestamptz not null default now()
);
alter table reveillon_reel enable row level security;
