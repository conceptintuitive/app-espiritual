-- Migração 0041: marca se a resposta privada (Direct) de um comentário saiu
-- (dez/2026, ver lib/instagram.js#enviarRespostaPrivada e
-- lib/socialServidor.js#responderComentarios). Rode UMA VEZ inteiro no SQL
-- Editor do Supabase; pode rodar de novo sem problema.
-- Sem esta migração: o bot de comentários continua respondendo e tentando o
-- Direct normalmente (o update da coluna falha em silêncio, só o
-- console.warn do servidor registra) e a prévia (/api/social/previa) mostra
-- "sem a migração 0041" no lugar do contador de directs.
--
-- `direto` null = não tentou (resposta não era de data de nascimento/Ano
-- Pessoal/Psicomatriz/interativo, ou o Direct nem chegou a ser chamado),
-- true = a Meta aceitou o Direct, false = tentou e falhou (sem
-- instagram_manage_messages, comentário com mais de 7 dias, 2ª mensagem sem
-- resposta de quem comentou etc. — nunca derruba a resposta pública, que já
-- tinha saído antes da tentativa).
alter table social_respostas add column if not exists direto boolean;

-- Pra conferir (últimos 14 dias):
--   select count(*) filter (where direto) as enviados, count(*) filter (where direto = false) as falharam
--   from social_respostas where respondido_em >= now() - interval '14 days';
