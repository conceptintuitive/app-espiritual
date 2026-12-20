-- Contagem central dos e-mails do dia (dez/2026, ver lib/envioCota.js):
-- Mês Pessoal (tier2) e a nutrição quinzenal de leads disparavam dentro do
-- mesmo cron de lembretes sem entrar na conta da cota diária do Resend (só
-- `tier2_ultimo_email_mes`, "AAAA-MM", e `lead_ultima_semana_email`, um
-- número de bucket — nenhum dos dois é um timestamp, então não dava pra
-- contar "quantos saíram hoje" a partir deles). As duas colunas abaixo
-- gravam o momento do envio, só para a contagem; as colunas antigas
-- continuam sendo a trava de "já mandou neste mês/quinzena".
-- Opcional: sem esta migração essas duas contagens somam 0 (tratado como
-- coluna ausente, igual às outras colunas *_email_em do projeto) — a cota
-- central ainda funciona, só sem enxergar esses dois lotes.
alter table analises add column if not exists tier2_mes_pessoal_email_em timestamptz;
alter table analises add column if not exists lead_nutricao_email_em timestamptz;
