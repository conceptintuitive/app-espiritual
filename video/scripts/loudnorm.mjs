// Normaliza o áudio do vídeo pronto pra -14 LUFS, pico real -1 dBTP (o padrão
// do Instagram/TikTok/YouTube), em 2 passadas do loudnorm do ffmpeg (a 1ª mede,
// a 2ª aplica com os números medidos: mais exato que 1 passada só).
// O vídeo é copiado sem recodificar (-c:v copy).

import { execFileSync, spawnSync } from 'node:child_process';

export const ALVO = { I: -14, TP: -1, LRA: 11 };
const filtro = (extra = '') => `loudnorm=I=${ALVO.I}:TP=${ALVO.TP}:LRA=${ALVO.LRA}${extra}`;

export function argumentosMedir(entrada) {
  return ['-hide_banner', '-nostats', '-i', entrada, '-af', filtro(':print_format=json'), '-vn', '-f', 'null', '-'];
}

/** Lê o JSON que o loudnorm imprime no fim do stderr. */
export function lerMedida(stderr) {
  const m = String(stderr).match(/\{[^{}]*"input_i"[^{}]*\}/s);
  if (!m) throw new Error('loudnorm: medida não encontrada');
  return JSON.parse(m[0]);
}

export function argumentosAplicar(entrada, saida, m) {
  const medido = `:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`;
  return ['-y', '-loglevel', 'error', '-i', entrada, '-af', filtro(medido), '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', saida];
}

/** Mede e aplica. Devolve a medida de entrada (pra log). */
export function normalizar(entrada, saida) {
  const r = spawnSync('ffmpeg', argumentosMedir(entrada), { encoding: 'utf8' });
  const m = lerMedida(r.stderr || '');
  execFileSync('ffmpeg', argumentosAplicar(entrada, saida, m));
  return m;
}
