-- Migração 0040: log de regeneração por estilo das seções do Manual (dez/2026,
-- ver lib/manualEstilo.js REGRA_VOCABULARIO e lib/ia.js chamarClaude). Rode UMA
-- VEZ inteiro no SQL Editor do Supabase; pode rodar de novo sem problema.
-- Sem esta migração: chamarClaude continua regenerando normalmente (o
-- insert falha em silêncio, só o console.error do servidor registra) e a
-- prévia (/api/social/previa) avisa que a tabela não existe.
--
-- 1 linha por vez que a saída da IA de uma seção do Manual deu problema no
-- detector (gênero marcado, "você veio pra", hedge, promessa de cura/sorte,
-- linguagem de diagnóstico de saúde ou o contraste por negação) e
-- chamarClaude chamou a API de novo: `secao` é a função que gerou (ex.
-- 'diagnostico', 'amor'), `problemas_iniciais`/`problemas_finais` as
-- categorias achadas antes/depois da 2ª tentativa, `resolvido` = a 2ª
-- tentativa ficou sem problema nenhum, `tentativas` = quantas chamadas à
-- Anthropic deram uma resposta aproveitável (1 ou 2). Sem dado da pessoa
-- (nome, análise): é só pra medir se o detector/os prompts precisam de mais
-- ajuste, não pra auditar um Manual específico.
create table if not exists ia_estilo_regeneracoes (
  id bigint generated always as identity primary key,
  criado_em timestamptz not null default now(),
  secao text not null default 'desconhecida',
  problemas_iniciais text[] not null,
  problemas_finais text[] not null,
  resolvido boolean not null,
  tentativas smallint not null default 2
);
create index if not exists ia_estilo_regeneracoes_criado_em_idx on ia_estilo_regeneracoes (criado_em desc);
alter table ia_estilo_regeneracoes enable row level security;

-- Pra conferir:
--   select secao, resolvido, count(*) from ia_estilo_regeneracoes where criado_em >= now() - interval '14 days' group by 1, 2 order by 1, 2;
