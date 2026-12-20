-- Migração 0048: Reels em Remotion (Fase 2, SOCIAL_REELS_REMOTION=on).
-- Rode UMA VEZ no SQL Editor do Supabase, ANTES de ligar a chave. Depende da
-- 0028 (bucket reels aceitando MP3 e a trava de custo social_narracao_uso).
-- Sem ela, a chave não tem efeito: o dia cai no narrado de sempre (e-mail 1x).
--
-- social_reels_remotion: o roteiro do dia no formato do Remotion (gancho de
-- comportamento, 35–50 palavras, cenas com texto de tela e ícone, legendas
-- separadas do Instagram e do TikTok) e a narração (MP3 no bucket reels +
-- tempo de cada palavra). Refazer o roteiro apaga a narração.

create table if not exists social_reels_remotion (
  data date primary key,                 -- dia em Brasília
  tema text,
  roteiro jsonb not null,                -- formato, gancho, narracao, cenas, legenda_instagram, legenda_tiktok, hashtags, assunto, cta
  fonte text not null,                   -- ia | ia-revisada
  revisao jsonb,
  texto text not null,                   -- o texto falado (o que vai pro ElevenLabs)
  audio_caminho text,
  palavras jsonb,                        -- [{ texto, ini, fim }] em segundos
  duracao numeric,
  gerado_em timestamptz not null default now(),
  narrado_em timestamptz
);

alter table social_reels_remotion enable row level security;
