// lib/seuDiaManual.js
// "Do seu Manual" na aba Hoje do Seu Dia (dez/2026, Fase 1 item 4).
// Pra quem tem o Manual do seu Mapa pago: uma linha por dia que liga o tema
// do dia a uma frase JÁ SALVA no Manual, sem IA nova:
//   - ponto cego = `ponto_cego_gerado.frase`
//   - padrão     = `diagnostico_gerado.frase_diagnostico`
// O servidor manda as duas frases (lib/seuDiaServidor.js, `frasesDoManual`,
// que também descarta frase que quebra as regras do Manual). O navegador
// escolhe qual entra hoje e monta a linha com uma ponte fixa por tema.
// Leve de propósito: entra no pacote do /seu-dia, sem import.

// Ponte de cada tema do dia (lib/seuDiaTextos.js, TEMAS) até a frase do
// Manual, duas por tema e fonte: a variante alterna pela data, então dois
// dias seguidos nunca dão a mesma linha (as frases salvas são só duas).
// A frase entra logo depois, entre aspas.
export const PONTE_MANUAL = {
  dinheiro: {
    pontoCego: [
      'Hoje o assunto é dinheiro, e o seu ponto cego entra junto em cada decisão de valor:',
      'Com dinheiro na mesa hoje, repare no seu ponto cego antes de dizer sim:',
    ],
    padrao: [
      'Hoje o assunto é dinheiro, e o padrão do seu Manual aparece no jeito de cobrar, gastar e negociar:',
      'Cada decisão de dinheiro hoje passa pelo padrão que o seu Manual já descreveu:',
    ],
  },
  trabalho: {
    pontoCego: [
      'No trabalho de hoje, o seu ponto cego pesa em cada resposta:',
      'Antes de responder qualquer cobrança do trabalho hoje, lembre do seu ponto cego:',
    ],
    padrao: [
      'No trabalho de hoje, o padrão do seu Manual aparece nas entregas e nas conversas com quem decide:',
      'O trabalho de hoje mostra de perto o padrão que o seu Manual já descreveu:',
    ],
  },
  expressao: {
    pontoCego: [
      'Antes de falar, publicar ou responder hoje, lembre do seu ponto cego:',
      'No que você disser hoje, o seu ponto cego fala junto:',
    ],
    padrao: [
      'Hoje é dia de se expressar, e o padrão do seu Manual aparece no que você diz e no que você guarda:',
      'O que você criar ou disser hoje carrega o padrão que o seu Manual já descreveu:',
    ],
  },
  relacoes: {
    pontoCego: [
      'Com gente por perto hoje, o seu ponto cego fica mais fácil de notar:',
      'Nas conversas de hoje, vale lembrar do seu ponto cego:',
    ],
    padrao: [
      'Hoje o dia é das pessoas, e o padrão do seu Manual aparece em cada conversa:',
      'Com quem está perto hoje, o padrão que o seu Manual descreveu fica mais claro:',
    ],
  },
  recolhimento: {
    pontoCego: [
      'Num dia mais quieto, fica mais fácil enxergar o seu ponto cego:',
      'Na pausa de hoje, o seu ponto cego aparece com mais clareza:',
    ],
    padrao: [
      'Hoje o dia pede pausa, um bom momento pra reconhecer o padrão do seu Manual:',
      'Um dia mais quieto ajuda a ver o padrão que o seu Manual já descreveu:',
    ],
  },
  acao: {
    pontoCego: [
      'Antes do primeiro passo de hoje, olhe pro seu ponto cego:',
      'Na pressa de começar hoje, o seu ponto cego decide junto:',
    ],
    padrao: [
      'Hoje o dia pede ação, e o padrão do seu Manual vai junto em cada escolha:',
      'O que você começar hoje leva o padrão que o seu Manual já descreveu:',
    ],
  },
};

export const ROTULO_FONTE = { pontoCego: 'Seu ponto cego', padrao: 'Seu padrão' };

// Âncora da seção no /manual/[id] (slugSecao de lib/manualLeitura.js:
// " Ponto cego " → ponto-cego, " Diagnóstico " → diagnostico).
export const ANCORA_FONTE = { pontoCego: 's-ponto-cego', padrao: 's-diagnostico' };

const FRASE_MIN = 15;
const FRASE_MAX = 220;

/**
 * Frase salva pronta pra citar: sem aspas em volta, espaços normais e
 * pontuação no fim. Vazia, curta ou longa demais (JSON quebrado) = null.
 * @param {unknown} texto
 * @returns {string|null}
 */
export function limparFrase(texto) {
  if (typeof texto !== 'string') return null;
  let f = texto.replace(/\s+/g, ' ').trim()
    .replace(/^["“”'‘’«»]+|["“”'‘’«»]+$/g, '')
    .trim();
  if (f.length < FRASE_MIN || f.length > FRASE_MAX) return null;
  if (/[\n{}<>]/.test(f)) return null;
  if (!/[.!?…]$/.test(f)) f += '.';
  return f;
}

// Gênero marcado numa frase curta: até dez/2026 os prompts do Manual pediam
// "feminino como padrão", então Manuais antigos podem ter "você fica
// sobrecarregada" mesmo sendo de um homem. Pega particípio flexionado logo
// depois de "você" + verbo de ligação ("você se sente cobrada") ou de
// "ser/estar/ficar/se sentir" ("medo de ser deixada"), e "sozinho/sozinha".
// Substantivos com a mesma terminação ("é vida", "é nada") ficam de fora.
// Complementa o problemasDeEstiloManual (que só olha uma lista curta).
const L = 'a-zA-Zà-úÀ-Ú0-9_';
const INI = `(?<![${L}])`;
const FIM = `(?![${L}])`;
const LIGACAO = '(?:é|era|foi|está|estava|fica|ficou|se sente|se sentiu|parece|se mantém|se vê|continua|segue|vira)';
const INFINITIVO = '(?:ser|estar|ficar|se sentir|parecer)';
const INTENSIDADE = '(?:(?:mais|muito|tão|bem|meio|pouco|sempre)\\s+)?';
const ADVERBIO = '(?:(?:não|já|ainda|só|nunca|logo)\\s+)?';
const SUBSTANTIVOS = new Set([
  'nada', 'vida', 'cada', 'saida', 'duvida', 'ferida', 'partida', 'chegada', 'estrada', 'entrada',
  'jornada', 'morada', 'medida', 'comida', 'bebida', 'decada', 'piada', 'escada', 'largada', 'ida',
]);
const PARTICIPIO = '([a-zà-ú]+(?:ad|id)[oa]s?)';
const GENERO_FRASE_RE = [
  new RegExp(`${INI}voc[êe]\\s+${ADVERBIO}${LIGACAO}\\s+${INTENSIDADE}${PARTICIPIO}${FIM}`, 'gi'),
  new RegExp(`${INI}${INFINITIVO}\\s+${INTENSIDADE}${PARTICIPIO}${FIM}`, 'gi'),
];
const SOZINHO_RE = new RegExp(`${INI}sozinh[oa]s?${FIM}`, 'i');
const semAcento = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** true quando a frase descreve quem lê com gênero marcado. */
export function generoNaFrase(texto) {
  const t = String(texto || '');
  if (SOZINHO_RE.test(t)) return true;
  return GENERO_FRASE_RE.some((re) => [...t.matchAll(re)]
    .some((m) => !SUBSTANTIVOS.has(semAcento(m[1]).replace(/s$/, ''))));
}

const diaDoCalendario = (dataISO) => {
  const [a, m, d] = String(dataISO || '').split('-').map(Number);
  return Number.isFinite(a) && Number.isFinite(m) && Number.isFinite(d)
    ? Math.floor(Date.UTC(a, m - 1, d) / 86400000)
    : 0;
};

/**
 * Qual frase do Manual entra hoje: dia de tensão = o ponto cego (é quando o
 * automático aparece); dia de fluxo = o padrão; dia misto = alterna pela
 * data. Só uma das duas salva = ela todo dia.
 * @param {{ tom: string, data: string, tem: { pontoCego?: boolean, padrao?: boolean } }} p
 * @returns {'pontoCego'|'padrao'|null}
 */
export function fonteDoDia({ tom, data, tem }) {
  const pc = !!tem?.pontoCego;
  const pd = !!tem?.padrao;
  if (!pc && !pd) return null;
  if (!pc) return 'padrao';
  if (!pd) return 'pontoCego';
  if (tom === 'tensao') return 'pontoCego';
  if (tom === 'fluxo') return 'padrao';
  return diaDoCalendario(data) % 2 === 0 ? 'pontoCego' : 'padrao';
}

/**
 * A linha do dia.
 * @param {{ id: string, pontoCego?: string|null, padrao?: string|null } | null} manual  perfil.manual
 * @param {{ tema: string, tom: string, data: string }} leitura  leituraDoDia
 * @returns {{ fonte: 'pontoCego'|'padrao', rotulo: string, ponte: string, frase: string, texto: string, href: string } | null}
 */
export function linhaDoManual(manual, leitura) {
  if (!manual?.id || !leitura) return null;
  const pontes = PONTE_MANUAL[leitura.tema];
  if (!pontes) return null;
  const frases = { pontoCego: limparFrase(manual.pontoCego), padrao: limparFrase(manual.padrao) };
  const fonte = fonteDoDia({ tom: leitura.tom, data: leitura.data, tem: { pontoCego: !!frases.pontoCego, padrao: !!frases.padrao } });
  if (!fonte) return null;
  // Variante pela paridade do dia: dias seguidos nunca repetem a ponte.
  const ponte = pontes[fonte][diaDoCalendario(leitura.data) % 2];
  const frase = frases[fonte];
  return {
    fonte,
    rotulo: ROTULO_FONTE[fonte],
    ponte,
    frase,
    texto: `${ponte} “${frase}”`,
    href: `/manual/${manual.id}#${ANCORA_FONTE[fonte]}`,
  };
}
