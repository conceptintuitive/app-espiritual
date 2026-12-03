-- Programa de parceiras em autoatendimento (dez/2026). Quem se inscreve pela
-- página pública /parceiras entra como 'pendente' (lib/parceiras.js); a
-- aprovação (e-mail com os botões Aprovar/Recusar) vira 'ativa' ou 'recusada'.
-- `email` é o da própria parceira: usado só pra ela não contar comissão
-- comprando pelo próprio link (lib/parceiras.js, relatorioParceiras).
-- `manual_cortesia_em` ficou sem uso no código (era do Manual de presente,
-- removido) — a coluna continua na tabela, só não é mais lida nem gravada.
-- Opcional: sem esta migração, o cadastro autoatendido não funciona (a rota
-- avisa) mas o cadastro manual via Table Editor (migração 0037) continua
-- igual — status nasce 'ativa' por padrão, do jeito que já era com `ativa`
-- antes.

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
