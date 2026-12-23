-- Reels "Mapa ao vivo" (dez/2026, ver lib/reelsMapaVivo.js e
-- lib/socialServidor.js#narracaoMapaVivo). Atrás da flag
-- SOCIAL_REELS_MAPA_VIVO (off por padrão).
-- A narração é sempre o MESMO texto fixo (sem IA, sem personalização) — por
-- isso 1 linha só (singleton, id fixo), gerada 1 vez e reaproveitada toda
-- semana, em vez de chamar o ElevenLabs de novo a cada domingo. Sem esta
-- migração, a narração simplesmente não é gerada nem cacheada: o vídeo sai
-- mudo (só com a trilha), nunca quebra a gravação por causa disso.
create table if not exists social_reels_mapa_vivo_narracao (
  id text primary key default 'mapa-vivo',
  audio_caminho text,
  duracao numeric,
  gerado_em timestamptz
);
alter table social_reels_mapa_vivo_narracao enable row level security;
