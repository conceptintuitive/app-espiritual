// /social/reveillon/reel?t=  — a animação do Reel especial de Réveillon
// (10/12/2026). Mesmo contrato de app/social/reels/[data]/page.js: o GitHub
// Actions abre com &captura=1 e filma quadro a quadro (window.__quadro(t));
// sem &captura, toca em loop (link na prévia) com o MP3 da narração.
// Rota própria (fora do rodízio diário): não lê social_reels_narrados nem
// nada do /social/reels/[data].

import { notFound } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import { conferirAssinatura, assinarImagem } from '@/lib/social';
import ReveillonReel from './ReveillonReel';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Reel do réveillon', robots: { index: false, follow: false } };

const FORMATO = 'reveillon-reel';
const DATA_ASSINATURA = '2026-12-13'; // nominal, igual à rota de imagem

async function narracaoGuardada() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  try {
    const sb = createClient(url, key, { auth: { persistSession: false } });
    const { data: row } = await sb.from('reveillon_reel').select('palavras, duracao, audio_caminho').eq('id', 'reveillon-2027').maybeSingle();
    if (!row?.palavras?.length || !row.audio_caminho) return null;
    const { data: pub } = sb.storage.from(process.env.SOCIAL_REELS_BUCKET || 'reels').getPublicUrl(row.audio_caminho);
    return { palavras: row.palavras, duracao: Number(row.duracao), audio: pub?.publicUrl || null };
  } catch {
    return null;
  }
}

export default async function Pagina({ searchParams }) {
  const sp = (await searchParams) || {};
  const segredo = process.env.CRON_SECRET;
  if (!conferirAssinatura({ data: DATA_ASSINATURA, formato: FORMATO, t: sp.t }, segredo)) notFound();

  const ceu = `/api/social/imagem-reveillon/ceurv.jpg?t=${assinarImagem({ data: DATA_ASSINATURA, formato: 'ceurv' }, segredo)}`;
  const captura = sp.captura === '1';
  return <ReveillonReel ceu={ceu} narracao={captura ? null : await narracaoGuardada()} captura={captura} />;
}
