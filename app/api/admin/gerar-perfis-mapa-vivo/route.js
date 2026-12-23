import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { avancarSetupMapaVivo, PERFIS_MAPA_VIVO } from '@/lib/mapaVivoPerfis';

export const runtime = 'nodejs';
// No Vercel Hobby a execução trava de verdade em 60s não importa o valor
// aqui (só o Pro honra acima disso). `avancarSetupMapaVivo` tenta no máximo
// 3 das 6 seções de IA por chamada e corre contra um timer interno de 45s
// (`LIMITE_MS_PADRAO`, lib/mapaVivoPerfis.js) — os 60s daqui são só a margem
// de segurança pra essa corrida sempre terminar antes do limite real.
export const maxDuration = 60;

// Setup ÚNICO do Reels "Mapa ao vivo" (lib/reelsMapaVivo.js,
// SOCIAL_REELS_MAPA_VIVO=on) — gera os 8 perfis de teste fixos que a
// gravação (scripts/reels/gerar.mjs) alterna pra nunca repetir o mesmo
// vídeo, e grava os ids em `social_reels_mapa_vivo_perfis` (migração 0054).
// Rota admin em vez de script local (dez/2026, a pedido da Bianca): roda
// direto no site, que já tem as credenciais de produção — ela não precisa
// ter NEXT_PUBLIC_SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY/ANTHROPIC_API_KEY
// no próprio computador.
//
//   GET /api/admin/gerar-perfis-mapa-vivo?secret=...            → prévia (não escreve nada)
//   GET /api/admin/gerar-perfis-mapa-vivo?secret=...&apply=1     → gera (ou completa) só o PRÓXIMO perfil
//
// **1 perfil por chamada** (dez/2026, fix do 504 FUNCTION_INVOCATION_TIMEOUT
// no Hobby): cada `&apply=1` avança 1 perfil e devolve "N/8 prontos. Chame
// de novo pra continuar." — a Bianca chama a rota várias vezes (até 8, ou
// até a resposta trazer `completo: true`) até todos estarem prontos. Se uma
// seção de IA falhar, a resposta vem com `incompleto: true` e
// `faltam_secoes`; a próxima chamada reaproveita a mesma linha em `analises`
// (pelo e-mail) e gera só o que faltou, sem duplicar nem regenerar o que já
// deu certo. Toda a lógica de reaproveitamento/geração está em
// lib/mapaVivoPerfis.js (testável sem depender do Next.js).
//
// Idempotente: se a tabela já tiver os 8 ids, devolve eles sem criar mais
// nada, mesmo com &apply=1 — rodar de novo por engano nunca duplica.
// Protegida por CRON_SECRET (já existe na Vercel, reaproveitada aqui — não
// é um cron, mas é o mesmo tipo de acesso: só quem tem o secret).
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const secret = searchParams.get('secret');
  const apply = searchParams.get('apply') === '1';

  if (!process.env.CRON_SECRET || secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

  const resultado = await avancarSetupMapaVivo(supabase, { apply, perfis: PERFIS_MAPA_VIVO });
  if (resultado.erro) return NextResponse.json(resultado, { status: resultado.status || 500 });
  return NextResponse.json(resultado);
}
