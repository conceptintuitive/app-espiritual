// GET /api/social/reels/trabalho[?data=AAAA-MM-DD][&card=1][&narrado=1][&previa=1][&formato=][&agendada=1]   (Authorization: Bearer CRON_SECRET)
// card=1: força o card de 9s (o workflow pede quando o vídeo narrado falha).
// narrado=1: pula o interativo (o workflow pede quando o vídeo interativo falha).
// semmapa=1: pula o "Por dentro do seu mapa" (o workflow pede quando ele falha).
// agendada=1: a execução veio do `schedule` do GitHub; antes das 7h de
// Brasília recebe { pular } (o disparo do site e o manual não mandam isso).
// previa=1: Reels de prévia (workflow com previa=sim), nunca publicado; o
// formato é o do rodízio do dia, ou `formato` (carta, pausa, numero, frase,
// narrado, mapa, respira). Com formato=respira, `variacao` (tecnica, jogo,
// especifica, visualizacao) e `vezes` (nº de vezes anteriores, pro gancho)
// forçam um teste específico; sem eles, a variação da semana e a contagem
// real do banco.
// Com SOCIAL_REELS_NARRADO=on ou SOCIAL_REELS_INTERATIVO=on, gera o roteiro e
// a narração aqui se faltarem (IA + ElevenLabs, por isso maxDuration 300).
// Chamado pelo workflow do GitHub (scripts/reels/gerar.mjs): devolve a página
// da animação do Reels (assinada), a trilha do dia e uma URL de upload
// assinada do Supabase Storage — ou { pular } quando não há nada a fazer
// (já publicado, motor não é o GitHub, automação desligada). Sem `data`, hoje
// em Brasília.
import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { hojeBrasilia, dataValida } from '@/lib/social';
import { trabalhoDoReels } from '@/lib/socialServidor';
import { getBaseUrl } from '@/lib/baseUrl';
import { VARIACOES_RESPIRA } from '@/lib/reelsRespira';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function GET(request) {
  const segredo = process.env.CRON_SECRET;
  const { searchParams } = new URL(request.url);
  const enviado = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '') || searchParams.get('secret');
  if (!segredo || enviado !== segredo) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return NextResponse.json({ error: 'Supabase não configurado' }, { status: 500 });
  const data = dataValida(searchParams.get('data')) ? searchParams.get('data') : hojeBrasilia();
  try {
    const supabase = createClient(url, key, { auth: { persistSession: false } });
    const card = searchParams.get('card') === '1';
    const semInterativo = searchParams.get('narrado') === '1';
    const semMapa = searchParams.get('semmapa') === '1';
    const previa = searchParams.get('previa') === '1';
    const agendada = searchParams.get('agendada') === '1';
    const formato = ['carta', 'pausa', 'numero', 'frase', 'narrado', 'mapa', 'respira'].includes(searchParams.get('formato')) ? searchParams.get('formato') : null;
    const variacao = VARIACOES_RESPIRA.includes(searchParams.get('variacao')) ? searchParams.get('variacao') : null;
    const vezes = /^\d{1,3}$/.test(searchParams.get('vezes') || '') ? Number(searchParams.get('vezes')) : null;
    return NextResponse.json(await trabalhoDoReels({ supabase, data, baseUrl: getBaseUrl(), segredo, card, semInterativo, semMapa, previa, formato, variacao, vezes, agendada }), { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    console.error('❌ reels/trabalho:', err.message);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
