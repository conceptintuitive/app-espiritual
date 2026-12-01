#!/usr/bin/env node
// scripts/reels/gerar-reveillon.mjs — o Reel especial de Réveillon (10/12/2026),
// gerado com DIAS de antecedência (não no dia), pra dar tempo de ouvir/ver e
// corrigir antes do ar. Mesma pasta/dependências de gerar.mjs (Playwright já
// instalado ali), mas script PRÓPRIO: gerar.mjs não muda em nada.
//
//   1. GET  {SITE_URL}/api/social/reveillon/reel/trabalho   narração (já
//      gerada pelo ElevenLabs nessa mesma rota, 1x) + a página assinada +
//      a trilha + a URL de upload assinada do Supabase.
//   2. Playwright filma a página (&captura=1), window.__quadro(t) por quadro.
//   3. ffmpeg mistura a narração com a trilha (mesma função de lib/reelsVideo.js
//      do Reels diário).
//   4. PUT do MP4 na URL assinada.
//   5. POST {SITE_URL}/api/social/reveillon/reel/pronto   marca o vídeo como
//      pronto (reveillon_reel.video_caminho) — a PUBLICAÇÃO em si é outro job,
//      no dia 10/12 (.github/workflows/reveillon-2027.yml), só quando este
//      vídeo já estiver marcado como pronto.
//
// Sem fallback (narrado→card): isso é só pra dar tempo de corrigir ANTES do
// dia 10, não pra nunca ficar sem Reel na hora — se falhar aqui, a aba Actions
// mostra o erro e dá tempo de mexer com calma.
//
// Variáveis: SITE_URL, CRON_SECRET (secrets/vars do repositório, os mesmos de
// gerar.mjs).

import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdtemp, writeFile, readFile, rm, stat, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { quadrosDe, tempoDoQuadro } from '../../lib/reelsAnimacao.js';
import { argumentosFfmpegNarrado, TRILHAS_DO_REPOSITORIO, itemDoDia } from '../../lib/reelsVideo.js';

const AQUI = dirname(fileURLToPath(import.meta.url));
const SITE = String(process.env.SITE_URL || '').replace(/\/+$/, '');
const SEGREDO = process.env.CRON_SECRET || '';
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

async function api(caminho, { method = 'GET', body } = {}) {
  const res = await fetch(`${SITE}${caminho}`, {
    method,
    headers: { Authorization: `Bearer ${SEGREDO}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${caminho}: HTTP ${res.status} ${json.error || ''}`.trim());
  return json;
}

async function baixar(url, destino) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status} em ${url}`);
  await writeFile(destino, Buffer.from(await r.arrayBuffer()));
}

async function trilhaDoRepositorio() {
  const nome = itemDoDia('2026-12-10', TRILHAS_DO_REPOSITORIO);
  if (!nome) return null;
  const caminho = join(AQUI, 'trilhas', nome);
  try { await access(caminho); return caminho; } catch { return null; }
}

function ffmpeg(args) {
  return new Promise((ok, falha) => {
    const proc = spawn('ffmpeg', args, { stdio: ['ignore', 'inherit', 'inherit'] });
    proc.on('error', falha);
    proc.on('close', (code) => (code === 0 ? ok() : falha(new Error(`ffmpeg saiu com código ${code}`))));
  });
}

async function principal() {
  if (!SITE || !SEGREDO) throw new Error('SITE_URL e CRON_SECRET são obrigatórios');
  const pasta = await mkdtemp(join(tmpdir(), 'reveillon-'));
  try {
    const trabalho = await api('/api/social/reveillon/reel/trabalho');
    if (trabalho.pronto) { log('o vídeo já está pronto e marcado — nada a fazer'); return; }
    log(`narração: ${trabalho.duracao.toFixed(1)}s`);

    const navegador = await chromium.launch();
    try {
      const p = await navegador.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
      await p.addInitScript(() => { try { localStorage.setItem('ic_consent', 'nao'); } catch { /* */ } });
      const url = `${trabalho.pagina}&captura=1`;
      const r = await p.goto(url, { waitUntil: 'networkidle', timeout: 120000 });
      if (!r || !r.ok()) throw new Error(`a página respondeu ${r ? r.status() : 'nada'}`);
      await p.waitForFunction(() => typeof window.__carregar === 'function', null, { timeout: 60000 });
      await p.evaluate((n) => window.__carregar(n), trabalho.narracao);
      await p.waitForFunction(() => window.__pronto === true, null, { timeout: 90000 });
      const n = quadrosDe(trabalho.duracao);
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

    let trilha = null;
    if (trabalho.trilha) { trilha = join(pasta, 'trilha.mp3'); await baixar(trabalho.trilha, trilha); }
    else trilha = await trilhaDoRepositorio();
    log(`trilha: ${trilha ? trilha.split('/').pop() : 'nenhuma'}`);

    const vozAudio = join(pasta, 'voz.mp3');
    await baixar(trabalho.narracao.audio, vozAudio);
    const saida = join(pasta, 'reveillon-reel.mp4');
    await ffmpeg(argumentosFfmpegNarrado({ padraoQuadros: join(pasta, 'q%04d.jpg'), vozes: [{ caminho: vozAudio, inicio: 0 }], trilha, saida, duracao: trabalho.duracao }));
    const { size } = await stat(saida);
    log(`MP4 pronto: ${(size / 1024 / 1024).toFixed(1)} MB`);

    const corpo = await readFile(saida);
    const res = await fetch(trabalho.upload.url, { method: 'PUT', headers: { 'content-type': 'video/mp4', 'x-upsert': 'true' }, body: corpo });
    if (!res.ok) throw new Error(`upload no Supabase: HTTP ${res.status} ${(await res.text().catch(() => '')).slice(0, 200)}`);
    log(`enviado: ${trabalho.upload.caminho}`);

    await api('/api/social/reveillon/reel/pronto', { method: 'POST', body: { caminho: trabalho.upload.caminho } });
    log('marcado como pronto — a publicação sai no dia 10/12 (ou antes, se você rodar à mão)');
  } finally {
    await rm(pasta, { recursive: true, force: true });
  }
}

principal().catch((err) => {
  console.error('❌', err.message);
  process.exit(1);
});
