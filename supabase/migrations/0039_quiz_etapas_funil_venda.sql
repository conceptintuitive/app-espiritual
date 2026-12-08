-- Migração 0039: estende o contador anônimo do quiz (migração 0034) até a
-- venda, dentro do /resultado/[id]. Rode UMA VEZ inteiro no SQL Editor do
-- Supabase; pode rodar de novo sem problema.
--
-- 3 etapas novas, mesma sessão (sessionStorage) do quiz:
--   6 = viu a oferta do Manual na tela · 7 = clicou em comprar (Pix ou
--   cartão) · 8 = Pix gerado
--
-- Opcional: sem esta migração, o contador recusa essas 3 etapas (o check
-- continua 0–5) e a prévia volta a mostrar só o funil do quiz, até a etapa 5.
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'quiz_etapas') then
    alter table quiz_etapas drop constraint if exists quiz_etapas_etapa_check;
    alter table quiz_etapas add constraint quiz_etapas_etapa_check check (etapa between 0 and 8);
  end if;
end $$;

-- Pra conferir:
--   select origem, etapa, sum(sessoes) from quiz_etapas_resumo where dia >= current_date - 13 group by 1, 2 order by 1, 2;
