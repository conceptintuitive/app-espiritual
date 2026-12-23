// /social/reels/<AAAA-MM-DD>?i=&v=&t=[&n=1]  — a animação do Reels do dia.
// O GitHub Actions (scripts/reels/gerar.mjs) abre esta página com &captura=1 e
// filma quadro a quadro (window.__quadro(t)); sem &captura, ela toca em loop,
// pra você assistir no navegador (link na prévia). A URL é assinada com o
// CRON_SECRET (lib/social.js); sem a assinatura certa, 404.
//   sem n: o card de 9s (céu + textos r1–r3, ReelsAnimacao)
//   n=1:   o Reels NARRADO (céu + número/glifo do assunto + legenda grande,
//          palavra por palavra, ReelsNarrado; até 20s).
//          Na captura, o workflow entrega a narração por window.__carregar;
//          pra assistir, a página lê a narração guardada (migração 0028) e
//          toca o MP3 junto.
//   n=2:   o Reels INTERATIVO (carta, pausa ou número, ReelsInterativo). Igual:
//          captura recebe por window.__carregar; pra assistir, lê o guardado
//          (migração 0029) e toca cada trecho de voz no seu segundo.
//          &v1909=1 (formato "carta" + SOCIAL_REELS_TAROT_1909=on): embaralha
//          e separa em 3 montes antes de subir, com a ilustração real de
//          public/tarot/1909/ na frente de cada carta (lib/reelsInterativo.js).
//   n=3:   o Reels "Por dentro do seu mapa" (ReelsMapa, lib/reelsMapa.js), 15s
//          sem voz. &m=numero:7 | signo:Câncer (assinado no campo `visual`):
//          o roteiro sai inteiro daqui (perfil fictício + quiz + resultado),
//          sem banco.
//   n=4:   o Reels "Cada número quando…" (ReelsNumerosSituacoes,
//          lib/reelsNumerosSituacoes.js), 27s sem voz. Sem parâmetro de item:
//          a situação da semana sai só da data, sem banco.
//   n=5:   o Reels "Lua Cheia/Nova" (ReelsLua, lib/reelsLua.js), 14s sem voz.
//          Sem parâmetro de item: a fase, o signo e o elemento especial saem
//          só da data (astronomia real), sem banco.
//   n=6:   o Reels "Respondendo comentário" (ReelsComentario,
//          lib/reelsComentario.js), 12,5s sem voz. &c=<dia>-<mes> (assinado
//          no campo `visual`): o { dia, mes } já veio de um comentário real
//          achado em trabalhoDoReels (nunca o texto/usuário/ano original) —
//          o roteiro sai inteiro daqui, sem banco.
import { notFound } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import { conferirAssinatura, dataValida, caminhoImagem } from '@/lib/social';
import ReelsAnimacao from './ReelsAnimacao';
import ReelsNarrado from './ReelsNarrado';
import ReelsInterativo from './ReelsInterativo';
import ReelsMapa from './ReelsMapa';
import ReelsNumerosSituacoes from './ReelsNumerosSituacoes';
import ReelsLua from './ReelsLua';
import ReelsComentario from './ReelsComentario';
import { roteiroMapa, itemDoCodigo } from '@/lib/reelsMapa';
import { roteiroNumerosSituacoes } from '@/lib/reelsNumerosSituacoes';
import { roteiroLua } from '@/lib/reelsLua';
import { roteiroComentario } from '@/lib/reelsComentario';
import { deslocarLinhaCarta1909 } from '@/lib/reelsInterativo';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Reels do dia', robots: { index: false, follow: false } };

async function narracaoGuardada(data) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  try {
    const sb = createClient(url, key, { auth: { persistSession: false } });
    const { data: row } = await sb.from('social_reels_narrados').select('palavras, duracao, audio_caminho, roteiro').eq('data', data).maybeSingle();
    if (!row?.palavras?.length || !row.audio_caminho) return null;
    const { data: pub } = sb.storage.from(process.env.SOCIAL_REELS_BUCKET || 'reels').getPublicUrl(row.audio_caminho);
    return { palavras: row.palavras, duracao: Number(row.duracao), audio: pub?.publicUrl || null, visual: row.roteiro?.visual || null };
  } catch {
    return null;
  }
}

async function interativoGuardado(data, { tarot1909 = false } = {}) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  try {
    const sb = createClient(url, key, { auth: { persistSession: false } });
    const { data: row } = await sb.from('social_reels_interativos').select('formato, roteiro, segmentos, linha').eq('data', data).maybeSingle();
    if (!row?.linha?.palavras?.length) return null;
    const pub = (c) => sb.storage.from(process.env.SOCIAL_REELS_BUCKET || 'reels').getPublicUrl(c)?.data?.publicUrl || null;
    const linha = {
      formato: row.formato, cena: row.roteiro.cena, eventos: row.linha.eventos, palavras: row.linha.palavras, duracao: Number(row.linha.duracao),
      vozes: row.linha.vozes.map((v) => ({ id: v.id, inicio: v.inicio, audio: pub(row.segmentos.find((x) => x.id === v.id)?.audio_caminho) })),
    };
    // Pra assistir o Tarô 1909 na prévia: a mesma linha guardada (o fallback
    // "carta" de sempre lê exatamente este registro, sem o deslocamento),
    // com ENTRADA_1909 a mais de céu sozinho antes da 1ª fala.
    return tarot1909 && row.formato === 'carta' ? deslocarLinhaCarta1909(linha) : linha;
  } catch {
    return null;
  }
}

const DIAS = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
const rotuloDaData = (d) => `${DIAS[new Date(`${d}T12:00:00Z`).getUTCDay()]} ${d.slice(8, 10)}/${d.slice(5, 7)}`;

export default async function Pagina({ params, searchParams }) {
  const { data } = await params;
  const sp = (await searchParams) || {};
  const indice = /^\d{1,6}$/.test(sp.i || '') ? Number(sp.i) : null;
  const v = /^[0-9a-f]{0,16}$/.test(sp.v || '') ? sp.v || '' : null;
  const narrado = sp.n === '1';
  const interativo = sp.n === '2';
  const mapa = sp.n === '3';
  const numeros = sp.n === '4';
  const lua = sp.n === '5';
  const comentario = sp.n === '6';
  const tarot1909 = interativo && sp.v1909 === '1';
  const segredo = process.env.CRON_SECRET;
  const formato = mapa ? 'reels-mapa' : numeros ? 'reels-numeros' : lua ? 'reels-lua' : comentario ? 'reels-comentario' : interativo ? 'reels-interativo' : narrado ? 'reels-narrado' : 'reels';
  const visual = mapa ? String(sp.m || '') : tarot1909 ? '1909' : comentario ? String(sp.c || '') : '';
  if (!dataValida(data) || v == null || !conferirAssinatura({ data, formato, indice, v, visual, t: sp.t }, segredo)) notFound();

  const img = (f) => caminhoImagem({ data, formato: f, indice, v }, segredo);
  const captura = sp.captura === '1';
  if (mapa) {
    const item = itemDoCodigo(visual);
    if (!item) notFound();
    return <ReelsMapa ceu={img('ceu')} roteiro={roteiroMapa(data, item)} captura={captura} dataRotulo={rotuloDaData(data)} />;
  }
  if (numeros) return <ReelsNumerosSituacoes ceu={img('ceu')} roteiro={roteiroNumerosSituacoes(data)} captura={captura} dataRotulo={rotuloDaData(data)} />;
  if (lua) {
    const roteiro = roteiroLua(data);
    if (!roteiro) notFound();
    return <ReelsLua ceu={img('ceu')} roteiro={roteiro} captura={captura} dataRotulo={rotuloDaData(data)} />;
  }
  if (comentario) {
    const m = /^(\d{1,2})-(\d{1,2})$/.exec(visual);
    if (!m) notFound();
    const dia = Number(m[1]);
    const mes = Number(m[2]);
    if (!(dia >= 1 && dia <= 31 && mes >= 1 && mes <= 12)) notFound();
    return <ReelsComentario ceu={img('ceu')} roteiro={roteiroComentario(dia, mes)} captura={captura} dataRotulo={rotuloDaData(data)} />;
  }
  if (interativo) return <ReelsInterativo ceu={img('ceu')} dados={captura ? null : await interativoGuardado(data, { tarot1909 })} captura={captura} dataRotulo={rotuloDaData(data)} tarot1909={tarot1909} />;
  if (narrado) return <ReelsNarrado ceu={img('ceu')} narracao={captura ? null : await narracaoGuardada(data)} captura={captura} />;
  return <ReelsAnimacao ceu={img('ceu')} camadas={['r1', 'r2', 'r3'].map((id) => ({ id, src: img(id) }))} captura={captura} />;
}
