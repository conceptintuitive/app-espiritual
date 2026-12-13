-- Seção "Seu <ano>" do Manual (dez/2026): Ano Pessoal + 12 Meses Pessoais +
-- o pilar do ano chinês diante do Day Master, escrita pela IA
-- (gerarSeuAnoIA em lib/ia.js, dados de lib/seuAno.js). Guarda o JSON da IA
-- junto com `meta` (ano, Ano Pessoal, pilar, número e tema de cada mês), no
-- mesmo formato texto das outras colunas *_gerado.
-- Opcional: sem esta coluna a seção não é gerada e o Manual fica como antes.
alter table analises add column if not exists seu_ano_gerado text;
