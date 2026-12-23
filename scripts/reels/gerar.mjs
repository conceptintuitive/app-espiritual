#!/usr/bin/env node
// scripts/reels/gerar.mjs — o Reels diário, de graça, no GitHub Actions
// (.github/workflows/reels.yml). Passos:
//   1. GET  {SITE_URL}/api/social/reels/trabalho   o que fazer hoje: a página da
//      animação (assinada), a trilha e uma URL de upload assinada do Supabase
//      Storage (o GitHub não precisa de chave do Supabase). Se o Reels de hoje
//      já saiu, ou o motor não é o GitHub, para aqui. Execução agendada
//      (`schedule`) antes das 7h de Brasília também para aqui.
//   2. Playwright abre a página com &captura=1 e fotografa os 270 quadros
//      (9s × 30fps, 1080x1920), chamando window.__quadro(t) em cada um.
//   3. ffmpeg monta o MP4 (H.264 veryfast, AAC 48 kHz, faststart) com a trilha:
//      a de SOCIAL_TRILHAS (URL), se houver; senão, a do repositório do dia
//      (scripts/reels/trilhas, rodízio).
//   4. PUT do MP4 na URL assinada (bucket público "reels").
//   5. POST {SITE_URL}/api/social/reels/publicar   o site cria o Reels no
//      Instagram com a URL pública do vídeo (trava de 1 por dia lá).
//   Vídeo do TikTok (dez/2026): com `trabalho.tiktok` ({ ate, fade, upload }),
//   antes do passo 5 o ffmpeg corta o MP4 logo antes da chamada falada (lá não
//   tem bot de comentários) e sobe "…-tt.mp4" na 2ª URL; o publicar manda esse
//   pro TikTok. Se o corte falhar, o TikTok fica sem o vídeo no dia.
// Reels NARRADO (SOCIAL_REELS_NARRADO=on na Vercel): o trabalho vem com
// narrado: true, a duração (fala + ~1s) e a narração (MP3 + tempo de cada
// palavra). A página é filmada no modo narrado (window.__carregar entrega a
// narração) e o ffmpeg mistura a voz com a trilha a −20 dB. Se qualquer passo
// do narrado falhar aqui, pede o trabalho de novo com &card=1 e faz o card de
// 9s: o dia nunca fica sem Reels.
// Reels INTERATIVO (SOCIAL_REELS_INTERATIVO=on): o trabalho vem com
// interativo: 'carta'|'pausa'|'numero' e a narração em trechos (vozes, cada
// uma com o segundo em que entra). Mesma filmagem; o ffmpeg põe cada trecho no
// seu tempo. Falhou aqui = pede &narrado=1 (o narrado do dia) e, se esse
// também falhar, &card=1.
// "POR DENTRO DO SEU MAPA" (SOCIAL_REELS_MAPA=on, domingo): o trabalho vem com
// mapa: 'numero:7'|'signo:Câncer' e duracao: 15, sem narração (só a trilha).
// Falhou aqui = pede &semmapa=1 (o formato de sempre do domingo).
// "RESPONDENDO COMENTÁRIO" (SOCIAL_REELS_COMENTARIO=on, segunda condicional):
// o trabalho vem com comentario: { dia, mes } e duracao: 12,5, sem narração
// (só a trilha) — mesmo molde do mapa/numeros. Checado ANTES de
// "Cada número quando…" porque, quando achado, ele TOMA o lugar dela nessa
// segunda. Falhou aqui = pede &semcomentario=1 (cai pra "Cada número
// quando…"/"numero" de sempre, nos blocos seguintes).
// "CADA NÚMERO QUANDO…" (SOCIAL_REELS_NUMEROS_SITUACOES=on, segunda): o
// trabalho vem com numerosSituacoes: true e duracao: 27, sem narração (só a
// trilha) — mesmo molde do mapa. Falhou aqui = pede &semnumeros=1 (o "numero"
// de sempre, Ache seu número).
// "LUA CHEIA/NOVA" (SOCIAL_REELS_LUA=on, overlay — qualquer dia, até um dia
// de Remotion fora da janela das séries): o trabalho vem com lua: true e
// duracao: 14, sem narração (só a trilha), mesmo molde do mapa/numeros.
// Checado ANTES de remotion/mapa/numerosSituacoes porque o fallback dela
// (&semlua=1) pode cair em qualquer um desses formatos, que então são
// alcançados normalmente nos blocos seguintes. Falhou aqui = pede &semlua=1
// (o formato de sempre do dia).
// REMOTION (SOCIAL_REELS_REMOTION=on, Fase 2): o trabalho vem com remotion:
// { palavras, cenas, destaques, voz } e o vídeo sai do projeto video/
// (`remotion render` + loudnorm -14 LUFS). Falhou aqui = pede &semremotion=1.
// Variáveis: SITE_URL, CRON_SECRET (secret do repositório), DATA (opcional,
// AAAA-MM-DD; vazio = hoje em Brasília), PREVIA ("sim" = Reels narrado de
// prévia, salvo como AAAA-MM-DD-previa.mp4 e NUNCA publicado), FORMATO (só com
// PREVIA: carta, pausa, numero, frase, narrado, mapa ou remotion; vazio = o formato do dia).
// VERCEL_AUTOMATION_BYPASS_SECRET (opcional, secret do repositório): testar
// contra um preview da Vercel com proteção de deploy (SITE_URL apontando pra
// lá via o input `site_url` do workflow_dispatch) — segredo gerado em Project
// Settings → Deployment Protection → "Protection Bypass for Automation",
// mandado como header em toda chamada à SITE e na navegação do Playwright.
// Vazio (SITE_URL de produção, sem proteção) não muda nada.
//
// Teste local, sem servidor de verdade (só filma e monta):
//   PAGINA_URL='http://localhost:3000/social/reels/…' SAIDA=/tmp/r.mp4 [TRILHA=/tmp/t.mp3] node gerar.mjs --local
//   narrado: + NARRACAO_JSON=/tmp/n.json ({ palavras, duracao }) NARRACAO_MP3=/tmp/n.mp3
//   interativo: + NARRACAO_JSON=/tmp/i.json ({ formato, cena, eventos, palavras,
//     duracao, vozes: [{ arquivo: '/tmp/v0.mp3', inicio }] }), sem NARRACAO_MP3
//   mapa: PAGINA_URL assinada no formato reels-mapa (&n=3&m=numero:7) + DURACAO=15

import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, readdir, writeFile, readFile, rm, stat, access, copyFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { REELS, tempoDoQuadro, quadrosDe } from '../../lib/reelsAnimacao.js';
import { argumentosFfmpeg, argumentosFfmpegNarrado, argumentosCorteTikTok, TRILHAS_DO_REPOSITORIO, itemDoDia } from '../../lib/reelsVideo.js';
import { svgDoCeu } from '../../lib/blogCapa.js';
import { normalizar } from '../../video/scripts/loudnorm.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = join(AQUI, '..', '..');
const VIDEO = join(RAIZ, 'video');

const SITE = String(process.env.SITE_URL || '').replace(/\/+$/, '');
const SEGREDO = process.env.CRON_SECRET || '';
const DATA = String(process.env.DATA || '').trim();
const PREVIA = /^(sim|true|1|on)$/i.test(String(process.env.PREVIA || '').trim());
const FORMATO = String(process.env.FORMATO || '').trim().toLowerCase(); // só na prévia
const LOCAL = process.argv.includes('--local');
// Testar contra um preview da Vercel com proteção de deploy (ex.: SITE_URL de
// uma branch): o segredo de "Protection Bypass for Automation" vai no header
// em toda chamada à SITE e na navegação do Playwright. Vazio = sem header,
// como sempre (a produção não tem proteção).
const BYPASS_VERCEL = process.env.VERCEL_AUTOMATION_BYPASS_SECRET || '';
const headersBypass = () => (BYPASS_VERCEL ? { 'x-vercel-protection-bypass': BYPASS_VERCEL, 'x-vercel-set-bypass-cookie': 'true' } : {});
// GITHUB_EVENT_NAME vem do próprio GitHub Actions: 'schedule' = o agendamento
// de reserva (o site responde `pular` antes das 7h de Brasília);
// 'workflow_dispatch' = o disparo do site ou a execução manual, sem trava.
const AGENDADA = process.env.GITHUB_EVENT_NAME === 'schedule';
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

async function api(caminho, { method = 'GET', body } = {}) {
  const res = await fetch(`${SITE}${caminho}`, {
    method,
    headers: { Authorization: `Bearer ${SEGREDO}`, ...headersBypass(), ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${caminho}: HTTP ${res.status} ${json.error || ''}`.trim());
  return json;
}

/**
 * Filma a página quadro a quadro. narracao = { palavras, duracao } no modo
 * narrado (entregue por window.__carregar); sem ela, os 270 quadros do card.
 */
async function capturar(pagina, pasta, { narracao = null, duracao = REELS.duracao } = {}) {
  const navegador = await chromium.launch();
  try {
    const p = await navegador.newPage({ viewport: { width: REELS.largura, height: REELS.altura }, deviceScaleFactor: 1 });
    if (BYPASS_VERCEL) await p.setExtraHTTPHeaders(headersBypass());
    // aviso de cookies respondido "só o essencial": sem medição, sem banner
    await p.addInitScript(() => { try { localStorage.setItem('ic_consent', 'nao'); } catch { /* */ } });
    const url = `${pagina}${pagina.includes('?') ? '&' : '?'}captura=1`;
    const r = await p.goto(url, { waitUntil: 'networkidle', timeout: 120000 });
    if (!r || !r.ok()) throw new Error(`a página da animação respondeu ${r ? r.status() : 'nada'}`);
    if (narracao) {
      await p.waitForFunction(() => typeof window.__carregar === 'function', null, { timeout: 60000 });
      await p.evaluate((n) => window.__carregar(n), narracao);
    }
    await p.waitForFunction(() => window.__pronto === true, null, { timeout: 90000 });
    // card: 270 quadros (9s); mapa: 15s sem voz; narrado/interativo: a fala
    const n = quadrosDe(duracao);
    for (let i = 0; i < n; i++) {
      await p.evaluate((t) => window.__quadro(t), tempoDoQuadro(i));
      const foto = await p.screenshot({ type: 'jpeg', quality: 92 });
      await writeFile(join(pasta, `q${String(i).padStart(4, '0')}.jpg`), foto);
      if (i % 90 === 0) log(`quadro ${i}/${n}`);
    }
    log(`${n} quadros capturados`);
  } finally {
    await navegador.close();
  }
}

function ffmpeg(args) {
  return new Promise((ok, falha) => {
    const proc = spawn('ffmpeg', args, { stdio: ['ignore', 'inherit', 'inherit'] });
    proc.on('error', falha);
    proc.on('close', (code) => (code === 0 ? ok() : falha(new Error(`ffmpeg saiu com código ${code}`))));
  });
}

async function baixar(url, destino) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`trilha: HTTP ${r.status} em ${url}`);
  await writeFile(destino, Buffer.from(await r.arrayBuffer()));
}

/** Trilha do dia guardada em scripts/reels/trilhas (rodízio), ou null se faltar o arquivo. */
async function trilhaDoRepositorio(data) {
  const nome = itemDoDia(data, TRILHAS_DO_REPOSITORIO);
  if (!nome) return null;
  const caminho = join(AQUI, 'trilhas', nome);
  try {
    await access(caminho);
    return caminho;
  } catch {
    return null;
  }
}

async function montar({ pasta, trilha, saida, vozes = null, duracao }) {
  const padraoQuadros = join(pasta, 'q%04d.jpg');
  await ffmpeg(vozes?.length
    ? argumentosFfmpegNarrado({ padraoQuadros, vozes, trilha, saida, duracao })
    : argumentosFfmpeg({ padraoQuadros, trilha, saida, duracao }));
  const { size } = await stat(saida);
  log(`MP4 pronto: ${(size / 1024 / 1024).toFixed(1)} MB`);
}

async function limparQuadros(pasta) {
  for (const f of await readdir(pasta)) if (/^q\d+\.jpg$/.test(f)) await rm(join(pasta, f), { force: true });
}

/** Narrado ou interativo: baixa os trechos de voz, filma e monta. */
async function fazerNarrado(trabalho, { pasta, trilha, saida }) {
  const n = trabalho.narracao;
  const lista = n.vozes?.length ? n.vozes : [{ audio: n.audio, inicio: 0 }];
  const vozes = [];
  for (const [k, v] of lista.entries()) {
    const caminho = join(pasta, `voz-${k}.mp3`);
    await baixar(v.audio, caminho);
    vozes.push({ caminho, inicio: Number(v.inicio) || 0 });
  }
  await capturar(trabalho.pagina, pasta, { narracao: n, duracao: trabalho.duracao });
  await montar({ pasta, trilha, saida, vozes, duracao: trabalho.duracao });
}

/**
 * Reels em Remotion (Fase 2, SOCIAL_REELS_REMOTION=on): o trabalho traz as
 * props do vídeo (palavras com o tempo da voz, cenas, destaques) e a URL da
 * voz. Monta video/public/run (voz, trilha, céu do dia), roda o `remotion
 * render` do projeto video/ e normaliza o áudio em -14 LUFS / -1 dBTP.
 * REMOTION_BROWSER (opcional): o Chrome headless a usar; sem ela, o Remotion
 * baixa o dele.
 */
async function fazerRemotion(trabalho, { pasta, trilha, saida }) {
  const run = join(VIDEO, 'public', 'run');
  await rm(run, { recursive: true, force: true });
  await mkdir(run, { recursive: true });
  await baixar(trabalho.remotion.voz, join(run, 'voz.mp3'));
  if (trilha) await copyFile(trilha, join(run, 'trilha.mp3'));
  const sky = JSON.parse(await readFile(join(RAIZ, 'public', 'olho', 'sky.json'), 'utf8'));
  await writeFile(join(run, 'ceu.svg'), svgDoCeu(sky, trabalho.data, { W: 2400, H: 2400, rotulos: false }).svg);
  const { palavras, cenas, destaques } = trabalho.remotion;
  const props = { palavras, cenas, destaques, voz: 'run/voz.mp3', trilha: trilha ? 'run/trilha.mp3' : null, ceu: 'run/ceu.svg' };
  const arqProps = join(pasta, 'props.json');
  await writeFile(arqProps, JSON.stringify(props));
  const bruto = join(pasta, 'remotion-bruto.mp4');
  const args = ['remotion', 'render', 'src/index.jsx', 'ReelBase', bruto, `--props=${arqProps}`, '--codec=h264', '--crf=20', '--audio-codec=aac'];
  if (process.env.REMOTION_BROWSER) args.push(`--browser-executable=${process.env.REMOTION_BROWSER}`);
  await new Promise((ok, falha) => {
    const proc = spawn('npx', args, { cwd: VIDEO, stdio: ['ignore', 'inherit', 'inherit'] });
    proc.on('error', falha);
    proc.on('close', (code) => (code === 0 ? ok() : falha(new Error(`remotion render saiu com código ${code}`))));
  });
  const m = normalizar(bruto, saida);
  const { size } = await stat(saida);
  log(`MP4 (Remotion) pronto: ${(size / 1024 / 1024).toFixed(1)} MB, áudio ${m.input_i} → -14 LUFS`);
}

async function subir(upload, arquivo) {
  const corpo = await readFile(arquivo);
  const headers = { 'content-type': 'video/mp4', 'x-upsert': 'true', 'cache-control': 'max-age=3600' };
  if (upload.apikey) Object.assign(headers, { apikey: upload.apikey, authorization: `Bearer ${upload.apikey}` });
  const r = await fetch(upload.url, { method: 'PUT', headers, body: corpo });
  if (!r.ok) throw new Error(`upload no Supabase: HTTP ${r.status} ${(await r.text().catch(() => '')).slice(0, 200)}`);
  log(`enviado: ${upload.caminho}`);
}

/**
 * Vídeo do TikTok (dez/2026): o mesmo MP4 cortado antes da chamada falada (lá
 * não tem bot). Devolve os campos pro publicar: { caminhoTikTok } ou, se o
 * corte era preciso e falhou, { semTikTok: true } (o site não manda o vídeo
 * do Instagram pro TikTok).
 */
async function fazerTikTok(trabalho, { pasta, saida }) {
  const tt = trabalho.tiktok;
  if (!tt || trabalho.previa) return {};
  try {
    if (!tt.upload) throw new Error('o site não mandou a URL de upload do vídeo do TikTok');
    const saidaTt = join(pasta, 'tiktok.mp4');
    await ffmpeg(argumentosCorteTikTok({ entrada: saida, saida: saidaTt, ate: tt.ate, fade: tt.fade }));
    log(`vídeo do TikTok: cortado em ${tt.ate}s (antes da chamada)`);
    await subir(tt.upload, saidaTt);
    return { caminhoTikTok: tt.upload.caminho };
  } catch (err) {
    log(`⚠️ vídeo do TikTok falhou (${err.message}); o TikTok fica sem o vídeo hoje`);
    return { semTikTok: true };
  }
}

async function principal() {
  const pasta = await mkdtemp(join(tmpdir(), 'reels-'));
  try {
    if (LOCAL) {
      const pagina = process.env.PAGINA_URL;
      if (!pagina) throw new Error('PAGINA_URL é obrigatória no --local');
      const narracao = process.env.NARRACAO_JSON ? JSON.parse(await readFile(process.env.NARRACAO_JSON, 'utf8')) : null;
      // interativo: a duração já vem pronta da linha do tempo; narrado: fala + ~1s
      // sem narração: o card (9s) ou, com DURACAO=15, o "Por dentro do seu mapa"
      const duracao = narracao ? Number(process.env.DURACAO || narracao.duracaoVideo || (narracao.formato ? narracao.duracao : narracao.duracao + 1)) : Number(process.env.DURACAO || REELS.duracao);
      await capturar(pagina, pasta, { narracao, duracao });
      const trilha = process.env.TRILHA || (process.env.DATA ? await trilhaDoRepositorio(process.env.DATA) : null);
      const vozes = narracao?.vozes?.length
        ? narracao.vozes.map((v) => ({ caminho: v.arquivo, inicio: Number(v.inicio) || 0 }))
        : narracao ? [{ caminho: process.env.NARRACAO_MP3, inicio: 0 }] : null;
      const saidaLocal = process.env.SAIDA || join(process.cwd(), 'reels.mp4');
      await montar({ pasta, trilha, saida: saidaLocal, vozes, duracao });
      // TIKTOK_ATE=<segundos>: também gera a versão do TikTok, cortada (…-tt.mp4)
      if (process.env.TIKTOK_ATE) {
        const saidaTt = saidaLocal.replace(/\.mp4$/, '') + '-tt.mp4';
        await ffmpeg(argumentosCorteTikTok({ entrada: saidaLocal, saida: saidaTt, ate: Number(process.env.TIKTOK_ATE), fade: Number(process.env.TIKTOK_FADE || 0.3) }));
        log(`vídeo do TikTok: ${saidaTt}`);
      }
      return;
    }
    if (!SITE || !SEGREDO) throw new Error('SITE_URL e CRON_SECRET são obrigatórios');

    const q = new URLSearchParams();
    if (DATA) q.set('data', DATA);
    if (PREVIA) q.set('previa', '1');
    if (PREVIA && FORMATO) q.set('formato', FORMATO);
    if (AGENDADA) q.set('agendada', '1');
    let trabalho = await api(`/api/social/reels/trabalho${q.size ? `?${q}` : ''}`);
    if (trabalho.pular) { log(`nada a fazer: ${trabalho.pular}`); return; }
    if (trabalho.aviso) log(`aviso: ${trabalho.aviso}`);
    const tipo = (t) => (t.remotion ? `Remotion, ${t.duracao.toFixed(1)}s` : t.mapa ? `"Por dentro do seu mapa" (${t.mapa}), ${t.duracao}s` : t.numerosSituacoes ? `"Cada número quando…", ${t.duracao}s` : t.lua ? `"Lua Cheia/Nova", ${t.duracao}s` : t.interativo ? `interativo "${t.interativo}", ${t.duracao.toFixed(1)}s` : t.narrado ? `narrado, ${t.duracao.toFixed(1)}s` : 'card de 9s');
    log(`Reels de ${trabalho.data} (${tipo(trabalho)})${trabalho.previa ? ' · PRÉVIA, não publica' : ''}`);

    let trilha = null;
    if (trabalho.trilha) {
      trilha = join(pasta, 'trilha.mp3');
      await baixar(trabalho.trilha, trilha);
    } else {
      trilha = await trilhaDoRepositorio(trabalho.data);
    }
    log(`trilha: ${trilha ? trilha.split('/').pop() : 'nenhuma'}`);
    const saida = join(pasta, 'reels.mp4');

    // lua → (formato de sempre do dia, inclusive remotion/mapa — por isso vem
    // primeiro na cadeia: o fallback dela pode cair em qualquer um dos blocos
    // abaixo, então eles precisam vir depois pra serem alcançados de novo),
    // remotion → narrado/card, mapa → (formato de sempre do dia) e
    // interativo → narrado → card: nunca fica sem post
    let feito = null;
    if (trabalho.lua) {
      try {
        await capturar(trabalho.pagina, pasta, { duracao: trabalho.duracao });
        await montar({ pasta, trilha, saida, duracao: trabalho.duracao });
        feito = 'lua';
      } catch (err) {
        if (trabalho.previa) throw err;
        log(`⚠️ "Lua Cheia/Nova" falhou aqui (${err.message}); tentando o formato de sempre do dia`);
        await limparQuadros(pasta);
        const t2 = await api(`/api/social/reels/trabalho?${new URLSearchParams({ data: trabalho.data, semlua: '1' })}`);
        if (t2.pular) { log(`nada a fazer: ${t2.pular}`); return; }
        if (t2.aviso) log(`aviso: ${t2.aviso}`);
        trabalho = t2;
      }
    }
    if (trabalho.remotion) {
      try {
        await fazerRemotion(trabalho, { pasta, trilha, saida });
        feito = 'remotion';
      } catch (err) {
        if (trabalho.previa) throw err;
        log(`⚠️ Remotion falhou aqui (${err.message}); tentando o formato de sempre do dia`);
        const t2 = await api(`/api/social/reels/trabalho?${new URLSearchParams({ data: trabalho.data, semremotion: '1' })}`);
        if (t2.pular) { log(`nada a fazer: ${t2.pular}`); return; }
        if (t2.aviso) log(`aviso: ${t2.aviso}`);
        trabalho = t2;
      }
    }
    if (trabalho.mapa) {
      try {
        await capturar(trabalho.pagina, pasta, { duracao: trabalho.duracao });
        await montar({ pasta, trilha, saida, duracao: trabalho.duracao });
        feito = 'mapa';
      } catch (err) {
        if (trabalho.previa) throw err;
        log(`⚠️ "Por dentro do seu mapa" falhou aqui (${err.message}); tentando o formato de sempre do dia`);
        await limparQuadros(pasta);
        const t2 = await api(`/api/social/reels/trabalho?${new URLSearchParams({ data: trabalho.data, semmapa: '1' })}`);
        if (t2.pular) { log(`nada a fazer: ${t2.pular}`); return; }
        if (t2.aviso) log(`aviso: ${t2.aviso}`);
        trabalho = t2;
      }
    }
    if (trabalho.comentario) {
      try {
        await capturar(trabalho.pagina, pasta, { duracao: trabalho.duracao });
        await montar({ pasta, trilha, saida, duracao: trabalho.duracao });
        feito = 'comentario';
      } catch (err) {
        if (trabalho.previa) throw err;
        log(`⚠️ "Respondendo comentário" falhou aqui (${err.message}); tentando "Cada número quando…"/"numero" de sempre`);
        await limparQuadros(pasta);
        const t2 = await api(`/api/social/reels/trabalho?${new URLSearchParams({ data: trabalho.data, semcomentario: '1' })}`);
        if (t2.pular) { log(`nada a fazer: ${t2.pular}`); return; }
        if (t2.aviso) log(`aviso: ${t2.aviso}`);
        trabalho = t2;
      }
    }
    if (trabalho.numerosSituacoes) {
      try {
        await capturar(trabalho.pagina, pasta, { duracao: trabalho.duracao });
        await montar({ pasta, trilha, saida, duracao: trabalho.duracao });
        feito = 'numerosSituacoes';
      } catch (err) {
        if (trabalho.previa) throw err;
        log(`⚠️ "Cada número quando…" falhou aqui (${err.message}); tentando o "numero" de sempre`);
        await limparQuadros(pasta);
        const t2 = await api(`/api/social/reels/trabalho?${new URLSearchParams({ data: trabalho.data, semnumeros: '1' })}`);
        if (t2.pular) { log(`nada a fazer: ${t2.pular}`); return; }
        if (t2.aviso) log(`aviso: ${t2.aviso}`);
        trabalho = t2;
      }
    }
    while (trabalho.narrado && !trabalho.remotion && !feito) {
      try {
        await fazerNarrado(trabalho, { pasta, trilha, saida });
        feito = trabalho.interativo ? 'interativo' : 'narrado';
      } catch (err) {
        if (trabalho.previa) throw err;
        const proximo = trabalho.interativo ? { narrado: '1' } : { card: '1' };
        log(`⚠️ ${trabalho.interativo ? 'interativo' : 'narrado'} falhou aqui (${err.message}); tentando o ${proximo.narrado ? 'narrado' : 'card de 9s'}`);
        await limparQuadros(pasta);
        const t2 = await api(`/api/social/reels/trabalho?${new URLSearchParams({ data: trabalho.data, ...proximo })}`);
        if (t2.pular) { log(`nada a fazer: ${t2.pular}`); return; }
        if (t2.aviso) log(`aviso: ${t2.aviso}`);
        trabalho = t2;
      }
    }
    if (!feito) {
      await capturar(trabalho.pagina, pasta);
      await montar({ pasta, trilha, saida });
    }
    await subir(trabalho.upload, saida);
    if (trabalho.previa) {
      log(`prévia pronta: ${trabalho.upload.caminho} (não vai pro Instagram)`);
      if (trabalho.roteiroPrevia) console.log(`ROTEIRO DA PRÉVIA\n${JSON.stringify(trabalho.roteiroPrevia, null, 2)}`);
      return;
    }
    const tiktok = await fazerTikTok(trabalho, { pasta, saida });
    const body = {
      data: trabalho.data, caminho: trabalho.upload.caminho, narrado: feito === 'narrado' || feito === 'interativo',
      ...(feito === 'remotion' && { remotion: true }),
      ...(feito === 'interativo' && { interativo: trabalho.interativo }),
      ...(feito === 'mapa' && { mapa: trabalho.mapa }),
      ...(feito === 'numerosSituacoes' && { numerosSituacoes: true }),
      ...(feito === 'lua' && { lua: true }),
      ...(feito === 'comentario' && { comentario: trabalho.comentario }),
      ...tiktok,
    };
    const r = await api('/api/social/reels/publicar', { method: 'POST', body });
    log(r.pulado ? `não publicado: ${r.pulado}` : `enviado pro Instagram (container ${r.container}); o site termina a publicação`);
  } finally {
    await rm(pasta, { recursive: true, force: true });
  }
}

principal().catch((err) => {
  console.error('❌', err.message);
  process.exit(1);
});
