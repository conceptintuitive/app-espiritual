-- Campanha única de e-mail "Cor do Réveillon 2027" (dez/2026). Marca quando
-- cada pessoa recebeu, pra (1) nunca mandar duas vezes e (2) a nutrição
-- quinzenal (app/api/cron/lembretes/route.js) pular quem recebeu a campanha
-- no mesmo dia. Opcional: sem esta migração, a campanha não envia nada
-- (42703, mensagem clara) e o resto do site funciona igual.
alter table analises add column if not exists reveillon2027_email_em timestamptz;
alter table seu_dia_perfis add column if not exists reveillon2027_email_em timestamptz;

-- "email" vira uma origem própria no funil do quiz por etapa (migração 0034,
-- opcional — se a tabela não existir ainda, pula em silêncio), pra quem
-- chega pelo link desta campanha aparecer separado de "outro".
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'quiz_etapas') then
    alter table quiz_etapas drop constraint if exists quiz_etapas_origem_check;
    alter table quiz_etapas add constraint quiz_etapas_origem_check
      check (origem in ('instagram', 'tiktok', 'meta', 'google', 'email', 'outro', 'direto'));
  end if;
end $$;
