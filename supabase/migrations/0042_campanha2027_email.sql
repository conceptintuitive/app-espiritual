-- Campanha única de e-mail "Comece 2027 com o seu Manual" (dez/2026), pra
-- quem fez o mapa e não comprou o Manual. Marca quando cada análise recebeu,
-- pra nunca mandar duas vezes (o update por e-mail marca todas as análises
-- daquela pessoa de uma vez). Opcional: sem esta migração, a campanha não
-- envia nada (42703, mensagem clara) e o resto do site funciona igual.
alter table analises add column if not exists campanha2027_email_em timestamptz;
