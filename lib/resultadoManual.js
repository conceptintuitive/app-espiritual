// lib/resultadoManual.js
// Textos da oferta única e do FAQ do /resultado/[id] (dez/2026). Puro
// (testado em tests/resultado.test.js), sem chamar IA nenhuma aqui — usa só o
// que já existe da pessoa (frases da IA geradas no quiz, signo, número).

const semAspas = (t) => String(t || '').trim().replace(/^["“”']+|["“”']+$/g, '').trim();

/** Contador "HH:MM:SS" a partir de segundos (null = ainda não calculou). */
export function rotuloContador(segundos) {
  if (segundos === null || segundos === undefined) return null;
  const s = Math.max(0, Math.floor(segundos));
  const h = String(Math.floor(s / 3600)).padStart(2, '0');
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  return `${h}:${m}:${String(s % 60).padStart(2, '0')}`;
}

/** Garantia de 7 dias do Manual (Termos, seção 4) — fonte única: FAQ do /resultado e o e-mail do dia 6 da sequência (lib/sequenciaMapa.js). */
export const GARANTIA_7_DIAS = 'Garantia de 7 dias: se o Manual não trouxer clareza real sobre o seu padrão, devolvemos 100% do valor. É só pedir pelo e-mail conceptintuitive@gmail.com.';

/**
 * FAQ curto do /resultado, conferido com os Termos (seções 4 e 5: garantia de
 * 7 dias, cortesia de 30 dias do Manual, teste de 7 dias do Seu Dia,
 * diferença pro Intuitive Completo, nov/2026).
 * @param {{ testeAtivo: boolean }} o
 */
export function faqResultado({ testeAtivo }) {
  return [
    { q: 'O que é o Manual do seu Mapa?', a: 'Uma leitura de 15 seções escrita a partir do seu nascimento, cruzando signo, número, astrologia chinesa, anjo e Kin Maia: diagnóstico, amor, dinheiro, arquétipos, ponto cego, rituais, um plano de 7 dias e um calendário de 4 semanas. O seu Mapa grátis é o começo dele. Você paga uma vez só e ele fica seu pra sempre.' },
    { q: 'Como eu recebo?', a: 'No Pix, o código aparece aqui mesmo na página e o Manual abre na tela assim que o pagamento cai (o link também chega por e-mail). No cartão, você recebe o link por e-mail em poucos minutos (confira também o spam).' },
    { q: 'E se eu não gostar?', a: GARANTIA_7_DIAS },
    { q: 'O Seu Dia vem junto?', a: testeAtivo
      ? 'O resumo do seu dia é grátis. Ao criar a Minha Área você ganha 7 dias do Seu Dia Completo, sem cartão; quem compra o Manual ganha 30 dias do Intuitive Completo (Seu Dia, Previsão do Ano e Human Design), sem cobrança e sem renovação automática.'
      : 'O resumo do seu dia é grátis. Quem compra o Manual ganha 30 dias do Intuitive Completo (Seu Dia, Previsão do Ano e Human Design), sem cobrança e sem renovação automática.' },
    { q: 'Preciso saber a hora de nascimento?', a: 'Não. Com a hora e a cidade, o Ascendente e o céu ficam exatos; sem elas, o resto do Manual funciona igual.' },
    { q: 'Qual a diferença pro Intuitive Completo?', a: 'O Manual é a leitura que você compra uma vez e fica pra sempre. O Intuitive Completo é a assinatura do dia a dia: o Seu Dia às 7h, a Previsão do Ano e o Human Design completos. O plano anual já inclui o Manual. Tudo lado a lado em intuitiveconcept.com.br/planos.' },
  ];
}

// ── "O que o seu Manual revela" (oferta única, dez/2026) ───────────────────

/** Corta na última palavra inteira antes de `max` caracteres. */
function cortarNaPalavra(texto, max) {
  const t = String(texto || '').trim();
  if (t.length <= max) return t;
  const corte = t.slice(0, max);
  const espaco = corte.lastIndexOf(' ');
  return (espaco > 0 ? corte.slice(0, espaco) : corte).replace(/[,;:.\s]+$/, '');
}

/**
 * As 1ª(s) `n` frases de um texto corrido, pra mostrar (`texto`, sem espaço
 * dobrado) e pra cortar o resto (`bruto`, prefixo exato de `texto` — o corte
 * seguinte usa o tamanho dele, não o de `texto`, que foi re-espaçado).
 */
export function primeirasFrases(texto, n = 2) {
  const t = String(texto || '').trim();
  if (!t) return { texto: '', bruto: '' };
  const frases = t.match(/[^.!?]*[.!?]+/g) || [];
  const bruto = frases.slice(0, n).join('');
  return { texto: bruto.trim() || t, bruto: bruto || t };
}

/**
 * As 3 seções mostradas em "O que o seu Manual revela" (ponto cego, amor,
 * dinheiro): um título personalizado + um parágrafo visível + o resto
 * borrado (mesmo efeito visual do `.borrado` do Manual pago). Amor já tem
 * texto real da IA desde o quiz (`amor.pattern`, 350-450 palavras — gerado
 * em gerar-analise); ponto cego e dinheiro só ganham o deles depois do
 * pagamento (gerar-manual-completo, ver app/api/gerar-manual-completo), então
 * mostram a descrição real da seção, não a frase final (que ainda não existe).
 * @param {{ signo?: string, numero?: number|string, amor?: { headline?: string|null, pattern?: string|null } | null }} p
 * @returns {Array<{ chave: string, rotulo: string, titulo: string, texto: string, borrado: string }>}
 */
export function secoesReveladas({ signo, numero, amor } = {}) {
  const sig = signo || 'seu signo';
  const num = numero || '';
  const pattern = String(amor?.pattern || '').trim();
  const amorInicio = pattern ? primeirasFrases(pattern, 1) : null;
  const amorResto = amorInicio ? cortarNaPalavra(pattern.slice(amorInicio.bruto.length).trim(), 80) : '';

  return [
    {
      chave: 'ponto_cego', rotulo: 'Ponto cego',
      titulo: `O que ${sig} com número ${num} repete sem perceber`,
      texto: 'Onde esse padrão aparece no dia a dia, e por que se repete mesmo quando você tenta mudar.',
      borrado: 'O jeito exato como isso aparece, e o 1º passo pra sair dele.',
    },
    {
      chave: 'amor', rotulo: 'Padrão no amor',
      titulo: semAspas(amor?.headline) || `Como ${sig} ama, e onde se perde`,
      texto: amorInicio?.texto || 'O jeito como você ama de verdade, além do clichê do seu signo.',
      borrado: amorResto || 'O resto do seu padrão, e o que fazer a respeito.',
    },
    {
      chave: 'dinheiro', rotulo: 'Mapa do dinheiro',
      titulo: `O bloqueio financeiro do número ${num}`,
      texto: 'O padrão de dinheiro que se repete desde que você começou a trabalhar.',
      borrado: 'O ajuste que destrava esse padrão pro seu número.',
    },
  ];
}

/**
 * "X de cada 10 pessoas disseram que o Manual bate com elas", só com 10+
 * pessoas e sempre arredondado pra baixo (nunca infla). null = não mostra.
 * @param {{ pessoas: number, bate: number } | null} r
 */
export function textoProvaSocial(r) {
  if (!r || !Number.isFinite(r.pessoas) || r.pessoas < 10 || !Number.isFinite(r.bate)) return null;
  const x = Math.floor((10 * Math.min(r.bate, r.pessoas)) / r.pessoas);
  if (x < 1) return null;
  return `${x} de cada 10 pessoas disseram que o Manual bate com elas`;
}
