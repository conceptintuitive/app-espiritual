-- Indicação (dez/2026, ver lib/indicacao.js): cada mapa ganha um link
-- `?ref=<id>` pra compartilhar; quando alguém faz o próprio mapa por esse
-- link, quem indicou ganha o Manual por R$17 durante 7 dias. Atrás da flag
-- INDICACAO (off por padrão).
-- indicado_por: na análise de quem CHEGOU pelo link, o id de quem indicou.
-- indicacao_recompensa_em: na análise de QUEM INDICOU, quando a última
--   indicação aconteceu — início da janela de 7 dias do preço especial.
-- indicacao_email_em: trava do aviso por e-mail pra quem indicou, 1 por
--   evento de indicação (gravada na linha de quem chegou, não na de quem indicou).
alter table analises add column if not exists indicado_por uuid references analises(id);
alter table analises add column if not exists indicacao_recompensa_em timestamptz;
alter table analises add column if not exists indicacao_email_em timestamptz;
create index if not exists idx_analises_indicado_por on analises(indicado_por);
