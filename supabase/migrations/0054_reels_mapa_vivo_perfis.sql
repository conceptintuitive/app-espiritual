-- Reels "Mapa ao vivo" (dez/2026, ver lib/reelsMapaVivo.js e
-- lib/socialServidor.js#idsMapaVivoDoBanco). Atrás da flag
-- SOCIAL_REELS_MAPA_VIVO (off por padrão).
-- Guarda os ids (uuid) das 8 análises de teste fixas que a gravação alterna
-- entre si pra nunca repetir o mesmo vídeo — geradas 1x só por
-- GET /api/admin/gerar-perfis-mapa-vivo?secret=...&apply=1 (rota admin, não
-- faz parte do pipeline automático). Sem esta migração, ou com a tabela
-- vazia, a rotação não acha nenhum id e o Reels cai pro "mapa" desenhado de
-- sempre, mesmo com a flag ligada.
create table if not exists social_reels_mapa_vivo_perfis (
  analise_id uuid primary key references analises(id),
  criado_em timestamptz not null default now()
);
alter table social_reels_mapa_vivo_perfis enable row level security;
