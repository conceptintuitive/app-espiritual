-- Reels "Respondendo comentário" (dez/2026, ver lib/reelsComentario.js e
-- lib/socialServidor.js#comentarioDoFimDeSemana). Atrás da flag
-- SOCIAL_REELS_COMENTARIO (off por padrão).
-- Guarda SÓ o id do comentário já usado num vídeo — nunca o texto, o
-- usuário, a data ou o ano. Sem esta migração, a busca simplesmente não
-- deduplica (nunca trava a geração por causa disso).
create table if not exists social_reels_comentario_usados (
  comentario_id text primary key,
  usado_em timestamptz not null default now()
);
alter table social_reels_comentario_usados enable row level security;
