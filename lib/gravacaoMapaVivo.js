// lib/gravacaoMapaVivo.js — o modo gravação do Reels "Mapa ao vivo" (dez/2026,
// lib/reelsMapaVivo.js). A gravação (Playwright) digita no quiz de verdade e
// abre o /resultado/<id> de verdade todo domingo — sem isso, cada gravação
// dispara tracking real (GA4, o contador quiz_etapas) e suja as métricas de
// funil/vendas. A gravação abre as duas páginas com `?gravacao=1`
// (scripts/reels/gerar.mjs monta a URL do quiz, lib/socialServidor.js monta
// a do resultado); `emModoGravacao()` lê a URL atual — sempre fresca, nunca
// guardada em estado — e app/page.js e app/resultado/[id]/page.js pulam
// gtag/fbq/contarEtapa quando ela devolve true. Sem o parâmetro, devolve
// false e nada muda do comportamento de sempre.

export function emModoGravacao() {
  try {
    return new URLSearchParams(window.location.search).get('gravacao') === '1';
  } catch {
    return false;
  }
}
