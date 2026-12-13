-- Legenda própria do TikTok (dez/2026). O post vai pra caixa de entrada do
-- TikTok e lá a legenda não vai junto (regra do TikTok), então a autora cola
-- à mão, copiando de /admin/tiktok. Uma por dia, guardada junto do conteúdo:
--   { versao, versao_conteudo, gerado_em, carrossel, video: { <formato>: texto },
--     formato_previsto, formato_real }
-- Montada sem IA (lib/tiktokLegendas.js) a partir do que o post do dia já tem.
-- Opcional: sem esta coluna, /admin/tiktok monta a legenda na hora (sem
-- guardar) e o resto funciona igual.
alter table social_conteudos add column if not exists tiktok_legendas jsonb;
