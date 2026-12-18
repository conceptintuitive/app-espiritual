-- Migração 0045: Reels "RESPIRA" (micro-meditação guiada, 1x por semana, na
-- quinta, no lugar do narrado). Rode este script UMA VEZ inteiro no SQL
-- Editor do Supabase, ANTES de ligar SOCIAL_REELS_RESPIRA=on. Depende da 0028
-- (narração, conta de caracteres e MP3 no bucket "reels" — a mesma trava de
-- custo do ElevenLabs é reaproveitada, sem tabela nova).
-- Sem ela, o Respira não liga: a quinta cai no narrado de sempre.
--
-- social_reels_respira: o roteiro do dia (montado das tabelas do site, sem
-- IA, lib/reelsRespira.js), os áudios de cada fase/trecho, a linha do tempo
-- (quando cada fase de respiração começa e termina, pelo círculo) e
-- `publicado_em`, que diz que este Reels saiu no Instagram como Respira — só
-- contam pra `vezesQueVariacaoSaiu` (que escolhe o próximo gancho, alternando).

create table if not exists social_reels_respira (
  data date primary key,                 -- dia em Brasília
  variacao text not null check (variacao in ('tecnica', 'jogo', 'especifica', 'visualizacao')),
  gancho_indice smallint,                -- 0 ou 1: qual dos 2 ganchos saiu (indiceDoGancho)
  roteiro jsonb not null,                -- segmentos + cena (fases de respiração, técnica/situação/cores)
  texto text not null,                   -- tudo o que a voz fala
  segmentos jsonb,                       -- [{ id, audio_caminho, duracao, palavras }]
  linha jsonb,                           -- duracao, vozes, palavras, marcas, eventos (fases do círculo)
  gerado_em timestamptz not null default now(),
  narrado_em timestamptz,
  publicado_em timestamptz
);

alter table social_reels_respira enable row level security;
