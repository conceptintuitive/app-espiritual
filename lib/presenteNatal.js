// lib/presenteNatal.js — faixa temporária "Presente de última hora" (dez/2026,
// urgente: Natal). Mesmo padrão do Réveillon (lib/reveillon2027.js#reveillonAtivo):
// um corte de data puro, checado a cada render nas 3 páginas que mostram a
// faixa (app/page.js, app/tarot/page.js, app/resultado/[id]/page.js) — some
// sozinha depois do corte, sem deploy.
//
// A faixa leva pro fluxo de presente que já existe dentro de /resultado/[id]
// (o botão "Dar um Manual de presente" do rodapé, que já funciona no Pix —
// PixManual.js — e no cartão — criar-checkout-mp): quem clica sem ter feito o
// mapa ainda vai pro quiz, quem já tem um mapa não pago vai direto pro
// /resultado e quem já pagou o próprio Manual refaz o mapa (pra gerar uma
// análise nova, que dá pra presentear). Em todos os casos a intenção fica
// marcada (`marcarIntencaoPresente`, mesmo padrão de `ic_sd_quiz_<id>` em
// app/page.js) pra `/resultado/[id]` abrir o painel de presente sozinho assim
// que a pessoa chegar lá, sem precisar caçar o botão no rodapé.

export const CORTE_PRESENTE_NATAL = '2026-12-25T23:59:59-03:00';

export const presenteNatalAtivo = (agora = new Date()) => agora.getTime() <= new Date(CORTE_PRESENTE_NATAL).getTime();

const CHAVE_INTENCAO = 'ic_presente_intencao';

/** Marca que a pessoa quer presentear, antes de navegar pro quiz ou pro /resultado. */
export function marcarIntencaoPresente() {
  try { window.localStorage.setItem(CHAVE_INTENCAO, '1'); } catch {}
}

/** Lê e consome (1x) a intenção de presentear. */
export function consumirIntencaoPresente() {
  try {
    if (window.localStorage.getItem(CHAVE_INTENCAO) !== '1') return false;
    window.localStorage.removeItem(CHAVE_INTENCAO);
    return true;
  } catch {
    return false;
  }
}
