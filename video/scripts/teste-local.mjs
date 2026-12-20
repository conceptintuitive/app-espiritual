#!/usr/bin/env node
// Teste local do Reels em Remotion, sem servidor nem ElevenLabs:
//   cd video && node scripts/teste-local.mjs [AAAA-MM-DD] [saida.mp4]
// Monta em video/public/run/ (fora do git): a voz PROVISÓRIA (espeak-ng, robótica,
// só pra conferir a sincronia), o tempo de cada palavra no mesmo formato do
// ElevenLabs ([{ texto, ini, fim }]), o céu real do dia (lib/blogCapa.js) e a
// trilha do dia (scripts/reels/trilhas). Depois chama o `remotion render`.
// Em produção a voz e os tempos vêm do site (ElevenLabs /with-timestamps).

import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizar } from './loudnorm.mjs';
import { svgDoCeu } from '../../lib/blogCapa.js';
import { TRILHAS_DO_REPOSITORIO, itemDoDia } from '../../lib/reelsVideo.js';

const AQUI = dirname(fileURLToPath(import.meta.url));
const VIDEO = resolve(AQUI, '..');
const RAIZ = resolve(VIDEO, '..');
const RUN = join(VIDEO, 'public/run');
const data = process.argv[2] || new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const saida = resolve(process.argv[3] || join(VIDEO, 'out/teste.mp4'));
mkdirSync(RUN, { recursive: true });
mkdirSync(dirname(saida), { recursive: true });

// Roteiro de exemplo (o da Fase 2 vem da IA). Gancho pelo comportamento, o 7 só
// aparece na 2ª frase; a última frase repete o gancho (o vídeo emenda em loop).
const TEXTO = 'Você lê a mensagem e só responde no dia seguinte? Isso tem cara de número de vida 7. '
  + 'Você pensa três vezes antes de falar. Some do grupo e volta com tudo resolvido. '
  + 'É a mente pedindo silêncio pra decidir. Manda pra quem é 7 e sempre some. '
  + 'Você também lê e só responde no dia seguinte?';
// Cada cena entra quando a voz fala a palavra de índice `em` (corte seco por frase;
// cena longa é dividida em cortes de ~1,7s pela composição).
// `forte`: palavra gigante só nos momentos fortes (gancho, número, virada);
// nas outras cenas o ícone vai pro alto e faz o papel visual.
const CENAS = [
  { em: 0, valor: 'visto', icone: 'mensagem', forte: true },
  { em: 6, valor: 'amanhã', icone: 'lua' },
  { em: 10, valor: '7', icone: 'estrela', forte: true },
  { em: 18, valor: '3×', icone: 'pensamento' },
  { em: 25, valor: 'some', icone: 'grupo' },
  { em: 29, valor: 'volta', icone: 'volta' },
  { em: 33, valor: 'silêncio', icone: 'silencio', forte: true },
  { em: 40, valor: '7', icone: 'aviao', forte: true },
  { em: 48, valor: 'visto', icone: 'mensagem', forte: true },
  { em: 53, valor: 'amanhã', icone: 'lua' },
];
// palavras-chave (pop de escala na legenda)
const DESTAQUES = [3, 9, 17, 20, 25, 29, 37, 44, 47, 50, 56];

const dur = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString().trim());
const paraVoz = (s) => s.replace(/\b7\b/g, 'sete');

// 1. voz provisória, frase a frase; dentro da frase, o tempo de cada palavra
//    é proporcional ao tamanho dela (o ElevenLabs dá o tempo exato).
const frases = TEXTO.match(/[^.!?]+[.!?]+/g).map((s) => s.trim());
const palavras = [];
const lista = [];
let t = 0.12;
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'anullsrc=r=22050:cl=mono', '-t', '0.12', join(RUN, 'sil.wav')]);
lista.push(`file '${join(RUN, 'sil.wav')}'`);
frases.forEach((f, k) => {
  const w = join(RUN, `f${k}.wav`);
  execFileSync('espeak-ng', ['-v', 'pt-br', '-s', '178', '-p', '38', '-w', w, paraVoz(f)]);
  const d = dur(w);
  const ws = f.split(/\s+/);
  const pesos = ws.map((x) => x.replace(/[^\p{L}\p{N}]/gu, '').length + 1.5);
  const soma = pesos.reduce((a, b) => a + b, 0);
  let ini = t + 0.04;
  const util = d - 0.16;
  for (const [i, x] of ws.entries()) {
    const fim = ini + (pesos[i] / soma) * util;
    palavras.push({ texto: x, ini: +ini.toFixed(3), fim: +fim.toFixed(3) });
    ini = fim;
  }
  t += d;
  lista.push(`file '${w}'`);
});
writeFileSync(join(RUN, 'lista.txt'), lista.join('\n'));
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(RUN, 'lista.txt'), '-ar', '44100', '-ac', '1', '-b:a', '128k', join(RUN, 'voz.mp3')]);

// 2. céu real sobre Brasília às 21h do dia (o mesmo das artes dos posts)
const sky = JSON.parse(readFileSync(join(RAIZ, 'public/olho/sky.json'), 'utf8'));
writeFileSync(join(RUN, 'ceu.svg'), svgDoCeu(sky, data, { W: 2400, H: 2400, rotulos: false }).svg);

// 3. trilha do dia (rodízio do repositório)
const nome = itemDoDia(data, TRILHAS_DO_REPOSITORIO);
if (nome) copyFileSync(join(RAIZ, 'scripts/reels/trilhas', nome), join(RUN, 'trilha.mp3'));

const props = {
  palavras,
  cenas: CENAS.map(({ em, ...c }) => ({ ...c, ini: em === 0 ? 0 : palavras[em].ini })),
  voz: 'run/voz.mp3',
  trilha: nome ? 'run/trilha.mp3' : null,
  ceu: 'run/ceu.svg',
  destaques: DESTAQUES,
};
writeFileSync(join(RUN, 'props.json'), JSON.stringify(props, null, 1));
console.log(`fala: ${palavras.at(-1).fim.toFixed(2)}s, ${palavras.length} palavras; trilha: ${nome || 'nenhuma'}`);

// 4. render
const bruto = saida.replace(/\.mp4$/, '-bruto.mp4');
const args = ['remotion', 'render', 'src/index.jsx', 'ReelBase', bruto, `--props=${join(RUN, 'props.json')}`, '--codec=h264', '--crf=20', '--audio-codec=aac'];
if (process.env.BROWSER_EXECUTABLE) args.push(`--browser-executable=${process.env.BROWSER_EXECUTABLE}`);
execFileSync('npx', args, { cwd: VIDEO, stdio: 'inherit' });
// 5. áudio em -14 LUFS / -1 dBTP (vídeo copiado sem recodificar)
const m = normalizar(bruto, saida);
console.log(`loudnorm: entrada ${m.input_i} LUFS → ${m.output_i ?? '-14'} LUFS`);
console.log(`pronto: ${saida}`);
