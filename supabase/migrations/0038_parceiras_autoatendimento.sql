-- Programa de parceiras em autoatendimento (dez/2026). Quem se inscreve pela
-- página pública /parceiras entra como 'pendente' (lib/parceiras.js); a
-- aprovação (e-mail com os botões Aprovar/Recusar) vira 'ativa' ou 'recusada'.
-- `email` é o da própria parceira: usado pra ela não contar comissão
-- comprando pelo próprio link e pra liberar o Manual de cortesia quando ela
-- faz o próprio quiz, depois de já ter pelo menos 1 venda confirmada pelo
-- link dela (`manual_cortesia_em`, trava de 1x). Opcional: sem esta
-- migração, o cadastro autoatendido não funciona (a rota avisa) mas o
-- cadastro manual via Table Editor (migração 0037) continua igual — status
-- nasce 'ativa' por padrão, do jeito que já era com `ativa` antes.

alter table parceiras add column if not exists email text;
alter table parceiras add column if not exists instagram text;
alter table parceiras add column if not exists seguidores integer;
alter table parceiras add column if not exists status text not null default 'ativa';
alter table parceiras add column if not exists manual_cortesia_em timestamptz;

alter table parceiras drop constraint if exists parceiras_status_check;
alter table parceiras add constraint parceiras_status_check check (status in ('pendente', 'ativa', 'recusada'));

create unique index if not exists parceiras_email_idx on parceiras (email) where email is not null;

-- A coluna antiga (migração 0037) sai: `status` já diz tudo que `ativa` dizia
-- (e mais). Ninguém dependia dela em produção ainda (a 0037 nem tinha rodado).
alter table parceiras drop column if exists ativa;
