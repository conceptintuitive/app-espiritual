-- Migração 0049: sinais das visitas que chegam das redes (dez/2026).
-- Depende da 0031 (social_visitas) e da 0032 (sessao). Rode UMA VEZ no SQL
-- Editor do Supabase; pode rodar de novo sem problema. Sem ela, a visita conta
-- igual e os sinais só não ficam gravados (a prévia avisa).
--
-- navegador: só a classe do user agent (tiktok, instagram, facebook, robo,
--   outro). O user agent em si nunca é guardado.
-- ficou_5s: a pessoa ficou 5 segundos com a página visível.
-- interagiu: rolou a página ou tocou nela.
-- Nada disso identifica a pessoa. Visitas de antes desta migração ficam null.

alter table social_visitas add column if not exists navegador text;
alter table social_visitas add column if not exists ficou_5s boolean;
alter table social_visitas add column if not exists interagiu boolean;
