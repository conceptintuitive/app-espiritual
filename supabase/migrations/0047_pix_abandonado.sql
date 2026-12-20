-- Pix abandonado (dez/2026, ver lib/pixAbandonado.js): e-mail 1h depois de
-- gerar um Pix do Manual do seu Mapa sem pagar.
-- pix_gerado_em/pix_payment_id: gravados por app/api/pix-manual/route.js a
-- cada Pix criado (sobrescritos se a pessoa gerar outro Pix depois).
-- Opcional: a chamada à API do Mercado Pago não depende delas — sem esta
-- migração, pix-manual/route.js grava essas 2 colunas em melhor esforço
-- (erro logado, nunca derruba a criação do Pix) e o lote de e-mail do cron
-- de lembretes pula (42703).
-- pix_abandonado_email_em: trava de "já mandou" (1 e-mail por análise, nunca
-- repete, mesmo que a pessoa gere outro Pix mais tarde).
alter table analises add column if not exists pix_gerado_em timestamptz;
alter table analises add column if not exists pix_payment_id text;
alter table analises add column if not exists pix_abandonado_email_em timestamptz;
