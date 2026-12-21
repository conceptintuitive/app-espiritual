-- Sequência de quem fez o mapa e não comprou (dez/2026, ver lib/sequenciaMapa.js):
-- 3 e-mails nos dias 2, 4 e 6 depois do quiz (1h e 24h já existiam), cada um
-- entregando um trecho real do mapa + link do /resultado. Para sozinha
-- quando a pessoa compra (payment_status muda) ou se descadastra.
-- sequencia_d2_email_em / sequencia_d4_email_em: trava de "já mandou" (1 por
-- análise, cada um).
-- sequencia_d6_email_em: trava do e-mail do dia 6 E, ao mesmo tempo, o
-- início da janela de 48h em que o preço de R$27 reabre (mesmo mecanismo de
-- "preço garantido" da campanha "Comece 2027", lib/campanha2027Email.js —
-- aqui por pessoa, não por campanha).
alter table analises add column if not exists sequencia_d2_email_em timestamptz;
alter table analises add column if not exists sequencia_d4_email_em timestamptz;
alter table analises add column if not exists sequencia_d6_email_em timestamptz;
