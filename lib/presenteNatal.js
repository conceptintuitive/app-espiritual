// lib/presenteNatal.js — faixa temporária "Presente de última hora" (dez/2026,
// urgente: Natal). Mesmo padrão do Réveillon (lib/reveillon2027.js#reveillonAtivo):
// um corte de data puro, checado a cada render nas 3 páginas que mostram a
// faixa (app/page.js, app/tarot/page.js, app/resultado/[id]/page.js) — some
// sozinha depois do corte, sem deploy.
//
// O Manual de presente é sobre os DADOS de quem vai ganhar (nome e data de
// nascimento preenchidos no quiz), não sobre os de quem compra — por isso a
// faixa, em QUALQUER página (inclusive num /resultado de um mapa normal, já
// feito), sempre abre um quiz NOVO, nunca reaproveita uma análise existente.
// O e-mail do quiz continua sendo o de quem compra (é ele quem recebe a
// cobrança/os lembretes); o e-mail de quem ganha só é perguntado depois, no
// painel de presente do /resultado dessa análise nova.
//
// `marcarIntencaoPresente` liga o modo presente (mesmo padrão de
// `ic_sd_quiz_<id>` em app/page.js); `intencaoPresenteAtiva` (sem consumir) é
// o que o quiz usa pra mostrar o aviso "Presente: preencha com os dados de
// quem vai ganhar" em toda etapa; `consumirIntencaoPresente` (lê e apaga) é o
// que o /resultado[id] da análise recém-criada usa pra abrir o painel de
// presente sozinho, com "É um presente pra outra pessoa" já marcado. Validade
// curta (1h) + `limparIntencaoPresente` (chamado ao fechar o quiz sem
// terminar) evitam que o modo presente vaze pro próximo quiz normal da pessoa.

export const CORTE_PRESENTE_NATAL = '2026-12-25T23:59:59-03:00';

export const presenteNatalAtivo = (agora = new Date()) => agora.getTime() <= new Date(CORTE_PRESENTE_NATAL).getTime();

const CHAVE_INTENCAO = 'ic_presente_intencao';
const VALIDADE_MS = 60 * 60 * 1000; // 1h: dá tempo de preencher o quiz com folga

/** Liga o modo presente, antes de abrir o quiz. */
export function marcarIntencaoPresente() {
  try { window.localStorage.setItem(CHAVE_INTENCAO, JSON.stringify({ v: 1, ts: Date.now() })); } catch {}
}

function lerIntencao() {
  try {
    const d = JSON.parse(window.localStorage.getItem(CHAVE_INTENCAO) || 'null');
    if (!d?.ts || Date.now() - d.ts > VALIDADE_MS) return null;
    return d;
  } catch {
    return null;
  }
}

/** O modo presente está ligado (sem consumir)? Usado pelo quiz pra mostrar o aviso em toda etapa. */
export function intencaoPresenteAtiva() {
  return !!lerIntencao();
}

/** Lê e consome (1x) o modo presente — usado pelo /resultado/[id] da análise recém-criada. */
export function consumirIntencaoPresente() {
  const ativa = !!lerIntencao();
  if (ativa) limparIntencaoPresente();
  return ativa;
}

/** Desliga o modo presente sem usar — fechar o quiz sem terminar não deixa rastro pro próximo. */
export function limparIntencaoPresente() {
  try { window.localStorage.removeItem(CHAVE_INTENCAO); } catch {}
}
