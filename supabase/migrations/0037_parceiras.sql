-- Sistema simples de parceiras (influenciadoras), dez/2026. Link curto
-- /p/<codigo> → quiz com utm_source=parceira&utm_campaign=<codigo> (grava em
-- analises.atribuicao como qualquer UTM, migração 0023); quem chega por ele
-- tem o preço de lançamento do Manual (R$27) garantido por 7 dias em vez das
-- 24h normais, nos 3 checkouts (lib/parceiras.js). Cadastro editado direto
-- no Supabase (Table Editor): código, nome, Pix, % de comissão (padrão 40,
-- mudável por linha), ativa. `parceiras_visitas` é o log (1 linha por clique
-- no link, dia em Brasília) pra prévia mostrar visitas/quizzes/vendas/comissão
-- por mês (app/api/admin/parceiras-previa). Opcional: sem esta migração,
-- /p/<codigo> redireciona sem o preço especial (parceira nunca encontrada) e
-- o resto do site funciona igual.

create table if not exists parceiras (
  codigo text primary key,
  nome text not null,
  pix text,
  comissao_pct numeric not null default 40,
  ativa boolean not null default true,
  criado_em timestamptz not null default now()
);
alter table parceiras enable row level security;

create table if not exists parceiras_visitas (
  id bigint generated always as identity primary key,
  codigo text not null references parceiras(codigo) on delete cascade,
  dia date not null,
  criado_em timestamptz not null default now()
);
alter table parceiras_visitas enable row level security;
create index if not exists parceiras_visitas_codigo_dia_idx on parceiras_visitas (codigo, dia);

-- "parceira" vira uma origem própria no funil do quiz por etapa (migração
-- 0034, opcional — se a tabela não existir ainda, pula em silêncio), pra quem
-- chega por um link de parceira aparecer separado de "outro".
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'quiz_etapas') then
    alter table quiz_etapas drop constraint if exists quiz_etapas_origem_check;
    alter table quiz_etapas add constraint quiz_etapas_origem_check
      check (origem in ('instagram', 'tiktok', 'meta', 'google', 'email', 'parceira', 'outro', 'direto'));
  end if;
end $$;
