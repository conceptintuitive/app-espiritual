// Testes do modo gravação (?gravacao=1) do Reels "Mapa ao vivo" — `npm test`.
// A gravação (Playwright, scripts/reels/gerar.mjs) digita no quiz de verdade e
// abre o /resultado/<id> de verdade todo domingo: sem este modo, isso sujaria
// o GA4 e o contador quiz_etapas com tráfego sintético. `emModoGravacao()`
// (lib/gravacaoMapaVivo.js) é a única fonte da verdade; os testes abaixo
// conferem (a) a função pura nos dois estados e (b) que cada disparo de
// tracking em app/page.js e app/resultado/[id]/page.js está mesmo atrás dela —
// e, principalmente, que SEM o parâmetro nada mudou (o requisito mais
// importante deste PR: zero efeito em tráfego real).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { emModoGravacao } from '../lib/gravacaoMapaVivo.js';

function semComentarios(fonte) {
  return fonte
    .replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')
    .replace(/\s\/\/ .*$/gm, '');
}

function comUrl(url, fn) {
  const original = globalThis.window;
  globalThis.window = { location: { search: new URL(url).search } };
  try { return fn(); } finally { globalThis.window = original; }
}

test('emModoGravacao: true só com ?gravacao=1; false sem o parâmetro, com outro valor, ou sem window', () => {
  assert.equal(comUrl('https://x.com/resultado/1?gravacao=1', emModoGravacao), true);
  assert.equal(comUrl('https://x.com/?quiz=1&gravacao=1', emModoGravacao), true);
  // Comportamento de hoje, intacto: sem o parâmetro, nunca entra em modo gravação.
  assert.equal(comUrl('https://x.com/resultado/1', emModoGravacao), false);
  assert.equal(comUrl('https://x.com/?quiz=1', emModoGravacao), false);
  assert.equal(comUrl('https://x.com/?gravacao=0', emModoGravacao), false);
  assert.equal(comUrl('https://x.com/?gravacao=sim', emModoGravacao), false);
  const original = globalThis.window;
  delete globalThis.window;
  try { assert.equal(emModoGravacao(), false); } finally { globalThis.window = original; }
});

test('contarEtapa: no-op com ?gravacao=1 (não chega a tocar sessionStorage/fetch); funciona normalmente sem o parâmetro', async () => {
  const chamadasFetch = [];
  const original = globalThis.window;
  const store = new Map();
  globalThis.window = {
    location: { search: '?gravacao=1' },
    sessionStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) },
    crypto: { randomUUID: () => 'id-fake' },
    localStorage: { getItem: () => null },
  };
  globalThis.fetch = (...args) => { chamadasFetch.push(args); return Promise.resolve({}); };
  try {
    const { contarEtapa } = await import('../app/components/home/contarEtapa.js');
    contarEtapa(1);
    assert.equal(chamadasFetch.length, 0, 'não deveria chamar /api/quiz/etapa em modo gravação');
    assert.equal(store.size, 0, 'não deveria gravar nada no sessionStorage em modo gravação');

    // Sem o parâmetro: comportamento de sempre, intacto.
    globalThis.window.location.search = '';
    contarEtapa(1);
    assert.equal(chamadasFetch.length, 1, 'sem o parâmetro, continua chamando /api/quiz/etapa normalmente');
    assert.ok(store.get('ic_quiz_etapa_1'), 'sem o parâmetro, continua marcando a etapa no sessionStorage');
  } finally {
    globalThis.window = original;
    delete globalThis.fetch;
  }
});

test('app/page.js: os 4 disparos de tracking do quiz (quiz_step_view+contarEtapa, lead_submit, fbq Lead, faixa do Réveillon) ficam atrás de emModoGravacao()', () => {
  const fonte = semComentarios(readFileSync(new URL('../app/page.js', import.meta.url), 'utf8'));
  assert.match(fonte, /import \{ emModoGravacao \} from '@\/lib\/gravacaoMapaVivo';/);
  // O efeito de quiz_step_view/contarEtapa(step) retorna cedo em modo gravação.
  assert.match(fonte, /useEffect\(\(\) => \{\s*if \(emModoGravacao\(\)\) return;\s*try \{\s*window\?\.gtag\?\.\('event', 'quiz_step_view'/);
  assert.match(fonte, /if \(!emModoGravacao\(\)\) try \{ window\?\.gtag\?\.\('event', 'lead_submit'/);
  assert.match(fonte, /if \(!emModoGravacao\(\)\) try \{ window\?\.fbq\?\.\('track', 'Lead'/);
  assert.match(fonte, /if \(!emModoGravacao\(\)\) try \{ window\?\.gtag\?\.\('event', 'reveillon_faixa_clique'/);
});

test('app/resultado/[id]/page.js: os 8 disparos de tracking (mount, funil de leitura/oferta, scroll, compartilhar×3, comprar×2, erro) ficam atrás de emModoGravacao()', () => {
  const fonte = semComentarios(readFileSync(new URL('../app/resultado/[id]/page.js', import.meta.url), 'utf8'));
  assert.match(fonte, /import \{ emModoGravacao \} from '@\/lib\/gravacaoMapaVivo';/);
  assert.match(fonte, /if \(!emModoGravacao\(\)\) try \{ window\?\.gtag\?\.\('event', 'visualizou_resultado'/);
  // O efeito do funil (resultado_leitura_fim + resultado_oferta_vista + contarEtapa(6))
  // retorna cedo em modo gravação, antes de montar qualquer IntersectionObserver.
  assert.match(fonte, /if \(!analise\) return;\s*if \(emModoGravacao\(\)\) return;\s*const obs = \[\];/);
  assert.match(fonte, /resultado_leitura_fim/);
  assert.match(fonte, /resultado_oferta_vista/);
  // O efeito de scroll depth idem: retorna cedo, sem registrar o listener.
  assert.match(fonte, /if \(!analise\) return;\s*if \(emModoGravacao\(\)\) return;\s*let ticking = false;/);
  assert.match(fonte, /if \(!emModoGravacao\(\)\) try \{ window\?\.gtag\?\.\('event', 'compartilhar_whatsapp'/);
  assert.match(fonte, /if \(!emModoGravacao\(\)\) try \{ window\?\.gtag\?\.\('event', 'indicacao_compartilhar'/);
  assert.match(fonte, /if \(!emModoGravacao\(\)\) try \{ window\?\.gtag\?\.\('event', 'indicacao_copiar_link'/);
  assert.match(fonte, /if \(!emModoGravacao\(\)\) \{\s*try \{ window\?\.gtag\?\.\('event', 'clique_comprar'/);
  assert.match(fonte, /try \{ window\?\.fbq\?\.\('track', 'InitiateCheckout'/);
  assert.match(fonte, /if \(!emModoGravacao\(\)\) try \{ window\?\.gtag\?\.\('event', 'erro_checkout'/);
});

test('a gravação abre as duas URLs (quiz e resultado) com gravacao=1', () => {
  const servidor = readFileSync(new URL('../lib/socialServidor.js', import.meta.url), 'utf8');
  assert.match(servidor, /resultadoUrl: `\$\{baseUrl\}\/resultado\/\$\{id\}\?gravacao=1`/);
  const script = readFileSync(new URL('../scripts/reels/gerar.mjs', import.meta.url), 'utf8');
  assert.match(script, /\$\{m\.siteUrl\}\/\?quiz=1&gravacao=1/);
});
