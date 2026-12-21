// lib/comecarConta.js — a conta do "Ache seu número" (soma os algarismos do
// dia até sobrar 1), sem import nenhum: o /comecar usa no navegador sem levar
// lib/reelsInterativo.js junto. Mesma regra do reduzirDia (testado lado a lado).

/** 28 → { numero: 1, conta: "2 + 8 = 10 → 1 + 0 = 1" } */
export function contaDoDia(dia) {
  const passos = [];
  let n = dia;
  while (n > 9) {
    const ds = String(n).split('').map(Number);
    const soma = ds.reduce((a, b) => a + b, 0);
    passos.push(`${ds.join(' + ')} = ${soma}`);
    n = soma;
  }
  return { numero: n, conta: passos.length ? passos.join(' → ') : null };
}

/** Linha do botão do topo do /comecar: pra que serve a data. */
export const LINHA_DA_DATA = 'Com a sua data de nascimento, seu mapa grátis em 30s.';

/**
 * Rede da visita no /comecar: a UTM da URL desta visita manda (/tt e /ig
 * mandam utm_source); sem ela, a última chegada guardada (ic_atrib).
 * @param {string} search window.location.search
 * @param {{ utm_source?: string }|null} guardada
 */
export function redeDaVisita(search, guardada) {
  try {
    const daUrl = new URLSearchParams(search || '').get('utm_source');
    if (daUrl === 'tiktok' || daUrl === 'instagram') return daUrl;
  } catch {}
  return guardada?.utm_source === 'tiktok' ? 'tiktok' : 'instagram';
}
