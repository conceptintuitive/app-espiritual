// Reels em Remotion (dez/2026, Fase 2): as regras do roteiro, puras e sem
// dependência (os detectores da marca entram injetados, como no narrado).
//
// A IA (lib/socialIA.js → gerarRoteiroRemotion) devolve um JSON:
//   { formato, gancho, narracao, cenas: [{ texto_tela, visual }],
//     legenda_instagram: [linhas], legenda_tiktok, hashtags: [...] }
// e daqui sai: a validação (validarRoteiroRemotion), as legendas finais de cada
// rede (legendasDoRoteiro) e as props do vídeo (propsDoVideo, para
// video/src/ReelBase.jsx), com as cenas no tempo das palavras do ElevenLabs.

import { TEMA_SIGNO, TEMA_NUMERO, TEMAS, TENSOES } from './mapaSintese.js';

export const VERSAO_ROTEIRO_REMOTION = 6;
export const GANCHO_MAX_PALAVRAS = 7;
export const NARRACAO_MIN = 35;
export const NARRACAO_MAX = 55;
// Série Ano Pessoal: 27 palavras já são fixas (gancho, conta, "Deu N?", fechamento) e cada uma
// leva mais tempo na voz (2027 dito por extenso). 55 passava de 20s mesmo acelerada.
export const NARRACAO_MAX_SERIE = 48;
export const limitesDaNarracao = (assunto) => ({ min: NARRACAO_MIN, max: assunto?.tipo === 'ano_pessoal' ? NARRACAO_MAX_SERIE : NARRACAO_MAX });
export const TEXTO_TELA_MAX_CENAS = 3; // palavra gigante só nos momentos fortes
export const TEXTO_TELA_MAX_LETRAS = 10;
export const HASHTAGS_MIN = 3;
export const HASHTAGS_MAX = 5;
export const TIKTOK_MAX_LETRAS = 150;
export const FORMATOS_REMOTION = ['identificacao'];

// Ilustrações que o vídeo sabe desenhar (as mesmas chaves de ICONES em
// video/src/Icones.jsx; o teste confere que as duas listas batem).
export const VISUAIS = ['mensagem', 'lua', 'estrela', 'pensamento', 'grupo', 'volta', 'silencio', 'aviao'];

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const semAcento = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const limpa = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const semTraco = (s) => limpa(s).replace(/\s*[—–]\s*/g, ': ');

// Algarismo solto ("2,", "0") e sinal ("+", "=") não contam como palavra:
// a conta falada ou na tela não pode estourar a faixa. O limite de verdade é
// o da voz (20s), conferido depois da narração.
const palavraQueConta = (w) => /\p{L}/u.test(w) || /\d{2,}/.test(w);
export const contarPalavras = (texto) => limpa(texto).split(' ').filter(palavraQueConta).length;
/** Frases do texto falado (fim em . ! ? …). */
export const frasesDe = (texto) => (limpa(texto).match(/[^.!?…]+[.!?…]+|[^.!?…]+$/g) || []).map((f) => f.trim()).filter(Boolean);

const diasDesde = (dataISO, base = '2026-01-01') => Math.round((Date.parse(`${dataISO}T12:00:00Z`) - Date.parse(`${base}T12:00:00Z`)) / 86400000);

const EXTENSO = { 1: 'um', 2: 'dois', 3: 'três', 4: 'quatro', 5: 'cinco', 6: 'seis', 7: 'sete', 8: 'oito', 9: 'nove', 11: 'onze', 22: 'vinte e dois', 33: 'trinta e três' };

// ── Tema de cada dia do Remotion (dez/2026) ────────────────────────────────
// De 23/12/2026 a 20/01/2027: a série "Ano Pessoal 2027", um Ano Pessoal por
// vídeo, em ordem (1, 2, 3…), ensinando a fazer a conta. Depois: número de
// vida e signo alternando, um por dia de Remotion. Antes da série: o tema do
// narrado do dia (como era).
export const INICIO_SERIE_ANO_PESSOAL = '2026-12-23';
export const FIM_SERIE_ANO_PESSOAL = '2027-01-20';
export const ANO_DA_SERIE = 2027;

// A partir de 21/01/2027: ANIMAL CHINÊS sozinho (todo dia de Remotion, sem
// dividir com os outros temas — dez/2026, decisão de dar mais ar ao formato
// em vez de só 1 vídeo antes do corte). Ele sai de cena no Lichun de 2027
// (virada do ano chinês que o mapa inteiro usa — lib/seuAno.js#inicioDoAnoChines(2027)
// = 3/fev às 22h43 de Brasília, já dia 4 na China) — mas com folga: fica até
// 15/02/2027 (o último dia de Remotion dentro disso é 12/02), não só até o
// Lichun em si, porque "a Cabra de Fogo" ainda vale como assunto de posts
// por mais um tempo depois da virada. Nunca usa o Ano Novo Chinês popular em
// vez do Lichun no CÁLCULO do animal (isso ficaria em `calcularBazi`, sem
// mudança): só a JANELA de quando ele aparece no rodízio é alargada aqui.
// Depois de 15/02/2027, animal_chines nunca mais entra: número, signo, anjo
// e compatibilidade seguem em rodízio, sem prazo, numa ordem qualquer.
export const FIM_ANIMAL_CHINES = '2027-02-15';
// dez/2026: "numero" e "signo" (temas genéricos gerados por IA) trocados por
// "signo_numero" — fixo, sem IA, mais específico (cruza os dois de verdade
// em vez de falar de cada um sozinho) e mais barato. Ver roteiroSignoNumeroDoDia.
const TEMAS_DEPOIS_DA_SERIE = ['anjo', 'compatibilidade', 'signo_numero'];

const somarDia = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const diaSemana = (iso) => new Date(`${iso}T12:00:00Z`).getUTCDay();

/** Quantos dias de Remotion há de `de` (incluído) até `ate` (fora). */
function diasDeRemotionEntre(de, ate, dias) {
  let n = 0;
  for (let d = de; d < ate; d = somarDia(d, 1)) if (dias.includes(diaSemana(d))) n += 1;
  return n;
}

/**
 * @param {string} dataISO
 * @param {number[]} dias  dias da semana do Remotion (DIAS_REMOTION de lib/reelsInterativo.js)
 * @returns {{ tipo: 'ano_pessoal', ano: number, posicao: number } | { tipo: 'numero'|'signo' } | { tipo: 'narrado' }}
 */
export function temaDoRemotion(dataISO, dias = [3, 5]) {
  if (dataISO < INICIO_SERIE_ANO_PESSOAL) return { tipo: 'narrado' };
  if (dataISO <= FIM_SERIE_ANO_PESSOAL) {
    const posicao = diasDeRemotionEntre(INICIO_SERIE_ANO_PESSOAL, dataISO, dias);
    return { tipo: 'ano_pessoal', ano: (posicao % 9) + 1, posicao: posicao + 1 };
  }
  if (dataISO < FIM_ANIMAL_CHINES) return { tipo: 'animal_chines' };
  const depois = diasDeRemotionEntre(FIM_ANIMAL_CHINES, dataISO, dias);
  return { tipo: TEMAS_DEPOIS_DA_SERIE[depois % TEMAS_DEPOIS_DA_SERIE.length] };
}

/**
 * O assunto do Reels a partir dos dados do dia (dadosDoDia, tema do narrado):
 * o número de vida, o signo ou o Ano Pessoal de 2027, com os jeitos de ele
 * aparecer na fala.
 */
export function assuntoDosDados(dados) {
  if (dados?.tema === 'ano_pessoal' && dados.fatos?.ano_pessoal != null) {
    const n = Number(dados.fatos.ano_pessoal);
    return { tipo: 'ano_pessoal', valor: String(n), jeitos: [`Ano Pessoal ${n}`, `Ano Pessoal ${EXTENSO[n]}`].filter((j) => !j.endsWith('undefined')) };
  }
  if (dados?.tema === 'numero' && dados.fatos?.numero_de_vida != null) {
    const n = Number(dados.fatos.numero_de_vida);
    return { tipo: 'numero', valor: String(n), jeitos: [String(n), EXTENSO[n]].filter(Boolean) };
  }
  if (dados?.fatos?.signo) return { tipo: 'signo', valor: dados.fatos.signo, jeitos: [dados.fatos.signo] };
  return null;
}

/** O assunto como se fala: "7" ou "de Gêmeos" (pra "manda pra quem é…"). */
function assuntoFalado(assunto) {
  if (assunto?.tipo === 'signo') return { paraQuem: `quem é de ${assunto.valor}`, seu: 'signo' };
  if (assunto?.tipo === 'ano_pessoal') return { paraQuem: `quem está no Ano Pessoal ${assunto.valor}`, seu: 'Ano Pessoal' };
  return { paraQuem: `quem é ${assunto?.valor ?? ''}`, seu: 'número' };
}

/**
 * Pedido de ação da última frase, variando por dia: comentar, mandar pra
 * alguém ou salvar pra ver de novo no mês que vem. `exemplo` vai no prompt;
 * `confere` diz se a última frase da narração cumpriu.
 */
// Série Ano Pessoal 2027 (dez/2026): fechamento fixo, igual em todo episódio.
// Quem não tirou o número do dia é convidado a seguir a página; o último
// episódio (Ano 9) fecha pedindo pra salvar e mandar.
export const ULTIMO_ANO_DA_SERIE = 9;
export const fechamentoDaSerie = (n) => (Number(n) === ULTIMO_ANO_DA_SERIE
  ? [`Salva e manda pra quem é ${n}.`]
  : [`Não deu ${n}?`, 'Segue a página: o seu ano sai nos próximos dias.']);

export function ctaDoDia(dataISO, assunto) {
  if (assunto?.tipo === 'ano_pessoal') {
    const n = assunto.valor;
    const fecho = fechamentoDaSerie(n);
    if (Number(n) === ULTIMO_ANO_DA_SERIE) return { tipo: 'serie_final', exemplo: fecho[0], confere: (f) => /\bsalva\b/.test(semAcento(f)) && /\bmanda\b/.test(semAcento(f)) && new RegExp(`\\b${n}\\b`).test(f) };
    return {
      tipo: 'serie_segue', exemplo: fecho.join(' '),
      confere: (f) => /\bsegue a pagina\b/.test(semAcento(f)) && /\bproximos dias\b/.test(semAcento(f)),
      penultima: (f) => new RegExp(`^nao deu ${n}\\?$`).test(semAcento(f).trim()),
      exemploPenultima: fecho[0],
    };
  }
  const tipos = ['comenta', 'manda', 'salva'];
  const tipo = tipos[((diasDesde(dataISO) % 3) + 3) % 3];
  const { paraQuem, seu } = assuntoFalado(assunto);
  const mes = MESES[Number(dataISO.slice(5, 7)) % 12];
  if (tipo === 'comenta') return { tipo, exemplo: `Comenta o seu ${seu}.`, confere: (f) => /\bcomenta\b/.test(semAcento(f)) && semAcento(f).includes(semAcento(seu)) };
  if (tipo === 'manda') return { tipo, exemplo: `Manda pra ${paraQuem}.`, confere: (f) => /\bmanda\b/.test(semAcento(f)) && /\bpra (quem|alguem)\b/.test(semAcento(f)) };
  return { tipo, mes, exemplo: `Salva pra ver de novo em ${mes}.`, confere: (f) => /\bsalva\b/.test(semAcento(f)) && semAcento(f).includes(semAcento(mes)) };
}

/** "Link na bio" na legenda do Instagram: só 1 a cada 3 posts. */
export const linkNaBioHoje = (dataISO) => ((diasDesde(dataISO) % 3) + 3) % 3 === 0;
export const LINK_NA_BIO = 'Seu mapa é grátis: link na bio.';

// Regra 3 e 4 do roteiro: nada genérico, nada de hedge, nada de nota sem explicação.
export const PROIBIDOS_REMOTION = [
  [/energia do dia/i, '"energia do dia" (genérico)'],
  [/momento de reflex[aã]o/i, '"momento de reflexão" (genérico)'],
  [/\btende(m)? a\b/i, '"tende a" (hedge)'],
  [/\bpode(m|ria|riam)?\b/i, '"pode" (hedge)'],
  [/\bpotencia(l|is)\b/i, '"potencial" (genérico)'],
  [/\bnota \d+\s*(de|\/)\s*\d+/i, 'nota sem explicação ("nota X de Y")'],
  [/link na bio|link no perfil/i, '"link na bio" (entra sozinho, 1 a cada 3 posts)'],
  [/(^|[^\p{L}])del[ae]s?(?![\p{L}])/iu, '"dele/dela" (gênero: use "dessa pessoa", "de quem é 7")'],
];

// Série Ano Pessoal: depois do "Deu N?" vem ação concreta, nunca frase de efeito
// (achado na prévia de 23/12: "Parado, ele incomoda. Em movimento, ele rende.").
const ABSTRATOS_SERIE = [
  [/\bparad[oa]s?\b/i, '"parado" (abstrato)'],
  [/\bincomoda\b/i, '"incomoda" (abstrato)'],
  [/\bem movimento\b/i, '"em movimento" (abstrato)'],
  [/\brende\b/i, '"rende" (abstrato)'],
  [/\b(vibra[cç][aã]o|energia|flui[rr]?|fluxo)\b/i, '"energia/fluxo" (abstrato)'],
];

// Gênero marcado (dez/2026, achado na 1ª prévia: "Aí vai sozinho", SOZINHO na
// tela, "a dureza com si mesmo"). Num vídeo de 15s falado pra pessoa, esses
// adjetivos são sempre sobre ela, então não precisa de "você" por perto (o
// GENERO_SOCIAL do post exige, porque lá o texto é mais longo).
const ADJETIVOS_COM_GENERO = ['sozinh', 'cansad', 'sobrecarregad', 'esgotad', 'isolad', 'frustrad', 'insegur', 'preocupad', 'magoad', 'rejeitad', 'culpad', 'perdid', 'pres', 'travad', 'obcecad', 'acostumad', 'apegad', 'fechad', 'ocupad', 'distraid', 'chatead', 'irritad'];
export const GENERO_REMOTION = [
  [new RegExp(`(^|[^\\p{L}])(${ADJETIVOS_COM_GENERO.join('|')})[oa]s?(?![\\p{L}])`, 'iu'), 'adjetivo com gênero (sozinho, cansada…): use "por conta própria", "no limite", um verbo'],
  [/(^|[^\p{L}])(si|consigo|voc[eê]|ele|ela)\s+mesm[oa]s?(?![\p{L}])/iu, '"si mesmo"/"você mesma" (gênero): use "cobrar tudo de si", "com você"'],
];

// Ordem de fala estranha: "pede ajuda nunca?" (o natural é "nunca pede ajuda").
// "Nunca" no fim só soa natural com "não" antes ("não desiste nunca").
const nuncaNoFim = (frase) => /(^|[^\p{L}])nunca\s*[.!?…]*$/iu.test(frase) && !/(^|[^\p{L}])n[aã]o(?![\p{L}])/iu.test(frase);

// Legenda do TikTok: "…, ou só eu?" fala com "você" e responde por "eu", não fecha.
const SO_EU = /(^|[^\p{L}])(ou\s+)?s[oó]\s+eu\s*\?/iu;

export const problemasRemotion = (texto) => [
  ...PROIBIDOS_REMOTION.filter(([re]) => re.test(String(texto || ''))).map(([, m]) => m),
  ...GENERO_REMOTION.map(([re, m]) => { const a = re.exec(String(texto || '')); return a && `${m} (achei "${a[0].replace(/^[^\p{L}]+/u, '')}"; vale até pra coisa, tipo "ciclo fechado": troque a palavra)`; }).filter(Boolean),
  ...(frasesDe(texto).some(nuncaNoFim) ? ['"nunca" no fim da frase sem "não" (ordem estranha: diga "nunca pede ajuda", não "pede ajuda nunca")'] : []),
];

// Série Ano Pessoal 2027: a fala diz a conta curta ("soma o dia e o mês do
// seu aniversário com 2027") e a tela ensina o detalhe (contaDoAnoPessoal).
const ensinaAConta = (texto) => {
  const t = semAcento(texto);
  return /\bsoma/.test(t) && /(2027|dois mil e vinte e sete)/.test(t) && /\b(dia|aniversario|nascimento|nasceu)\b/.test(t);
};
const contaSoletrada = (texto) => /\b2\s*[,+]\s*0\s*[,+]\s*2\s*[,+]\s*7\b/.test(String(texto || ''));
/** Índice da frase da narração que diz a conta (ou -1). */
export const fraseDaConta = (narracao) => frasesDe(narracao).findIndex(ensinaAConta);

const somaDosAlgarismos = (termos) => termos.reduce((a, c) => a + Number(c), 0);
/**
 * A conta que aparece na tela, com uma data de exemplo que dá o Ano Pessoal
 * pedido: { data: 'DD/MM', termos: [algarismos do dia, do mês, 2, 0, 2, 7],
 * soma, passos: [{ termos, soma }] até sobrar 1 a 9, ano }. Sem número mestre
 * no caminho (a série vai de 1 a 9). Pura, sem calendário de verdade (dia até 28).
 */
export function contaDoAnoPessoal(ano, anoDaSerie = 2027) {
  const alvo = Number(ano);
  for (let mes = 1; mes <= 12; mes++) {
    for (let dia = 1; dia <= 28; dia++) {
      const termos = [...String(dia), ...String(mes), ...String(anoDaSerie)];
      const soma = somaDosAlgarismos(termos);
      const passos = [];
      let atual = soma;
      while (atual > 9 && ![11, 22, 33].includes(atual)) {
        const t = String(atual).split('');
        atual = somaDosAlgarismos(t);
        passos.push({ termos: t, soma: atual });
      }
      if (atual !== alvo || [11, 22, 33].includes(soma)) continue;
      return { data: `${String(dia).padStart(2, '0')}/${String(mes).padStart(2, '0')}`, dia: String(dia), mes: String(mes), ano_serie: String(anoDaSerie), termos, soma, passos, ano: alvo };
    }
  }
  return null;
}
/** A mesma conta em texto (pros DADOS da IA e a prévia). */
export const textoDaConta = (c) => (c ? `${c.data}: ${c.termos.join(' + ')} = ${c.soma}${c.passos.map((p) => ` → ${p.termos.join(' + ')} = ${p.soma}`).join('')}` : null);

const ehNumero = (s) => /^\d{1,2}$/.test(String(s || '').trim());
const nomeia = (frase, assunto) => {
  const g = ` ${semAcento(frase).replace(/[^\p{L}\p{N}]+/gu, ' ')} `;
  return (assunto?.jeitos || []).some((a) => g.includes(` ${semAcento(a)} `));
};

// 1 cena por frase: a IA às vezes erra a conta por 1 (juntou ou separou uma frase). Sobrando,
// corta as do fim; faltando, repete a ilustração da última sem palavra gigante. As regras que
// dependem da posição (cena do "Deu N?", 2ª cena com o número) continuam conferindo o resultado.
const alinharCenas = (cenas, n) => {
  if (!cenas.length || !n || cenas.length === n) return cenas;
  if (cenas.length > n) return cenas.slice(0, n);
  const visual = cenas[cenas.length - 1].visual;
  return [...cenas, ...Array.from({ length: n - cenas.length }, () => ({ texto_tela: '', visual }))];
};

/** Limpa o que a IA devolveu (sem inventar nada além de alinhar as cenas às frases). */
export function normalizarRoteiroRemotion(bruto = {}) {
  const narracao = semTraco(bruto.narracao);
  const legenda = Array.isArray(bruto.legenda_instagram) ? bruto.legenda_instagram : String(bruto.legenda_instagram || '').split('\n');
  return {
    versao: VERSAO_ROTEIRO_REMOTION,
    formato: FORMATOS_REMOTION.includes(bruto.formato) ? bruto.formato : FORMATOS_REMOTION[0],
    gancho: semTraco(bruto.gancho) || frasesDe(narracao)[0] || '',
    narracao,
    cenas: alinharCenas((Array.isArray(bruto.cenas) ? bruto.cenas : []).map((c) => ({ texto_tela: limpa(c?.texto_tela).replace(/[.!?…]+$/, ''), visual: limpa(c?.visual).toLowerCase() })), frasesDe(narracao).length),
    legenda_instagram: legenda.map(semTraco).filter(Boolean).slice(0, 4),
    legenda_tiktok: semTraco(bruto.legenda_tiktok),
    hashtags: [...new Set((Array.isArray(bruto.hashtags) ? bruto.hashtags : String(bruto.hashtags || '').split(/[\s,]+/))
      .map((h) => limpa(h).replace(/^#*/, '#').replace(/[^#\p{L}\p{N}_]/gu, '').toLowerCase()).filter((h) => h.length > 2))],
  };
}

// ── 3 formatos fixos (dez/2026): anjo da guarda, compatibilidade (com
// marcação) e animal chinês 2027. Diferente de número/signo/ano_pessoal
// (que variam por dia, via IA), esses 3 convidam SEMPRE pro mesmo comentário
// — não há nada pra personalizar no vídeo em si (a personalização é 100% da
// resposta do bot, lib/socialComentarios.js). Por isso o roteiro é fixo,
// escrito à mão e conferido 1x contra `validarRoteiroRemotion` (abaixo, com
// os testes), sem passar pela IA: `garantirRoteiroRemotion`
// (lib/socialServidor.js) usa esse roteiro direto quando o tema do dia é um
// destes 3, sem chamar `gerarRoteiroRemotion`.
export const ASSUNTO_FIXO = {
  anjo: { tipo: 'anjo', valor: 'anjo', jeitos: ['anjo', 'anjos', 'anjo da guarda'] },
  compatibilidade: { tipo: 'compatibilidade', valor: 'compatibilidade', jeitos: ['compatibilidade', 'signos', 'atrito'] },
  animal_chines: { tipo: 'animal_chines', valor: 'animal chinês', jeitos: ['animal', 'animais', 'Cabra de Fogo'] },
};

const CTA_FIXO_TEXTO = {
  // "o dia e o mês" (não "a sua data completa", dez/2026): o bot do anjo
  // responde sem o ano — o grau do Sol quase nunca muda de ano pra ano
  // (ver anjosDoDiaMes, lib/anjos.js); pedir o ano travaria a conversa à toa
  // na maioria dos dias.
  anjo: 'Comenta o dia e o mês em que você nasceu e descubra o seu anjo.',
  compatibilidade: 'Comenta o seu signo e o da pessoa, e marca a pessoa.',
  animal_chines: 'Comenta a sua data completa.',
};

/** O cta (pro `validarRoteiroRemotion`) de um dos 3 formatos fixos: a última frase é sempre a mesma. */
export function ctaFixo(tipo) {
  const exemplo = CTA_FIXO_TEXTO[tipo];
  return exemplo ? { tipo: `fixo_${tipo}`, exemplo, confere: (f) => limpa(f) === exemplo } : null;
}

const ROTEIRO_BRUTO_FIXO = {
  anjo: {
    formato: 'identificacao',
    gancho: 'Você sente que tem companhia desde sempre?',
    narracao: 'Você sente que tem companhia desde sempre? Na tradição dos 72 anjos, cada um cuida de cinco dias do ano. O seu depende do dia exato em que você nasceu. Comenta o dia e o mês em que você nasceu e descubra o seu anjo.',
    cenas: [
      { texto_tela: 'SEMPRE', visual: 'estrela' },
      { texto_tela: '72 ANJOS', visual: 'mensagem' },
      { texto_tela: '', visual: 'pensamento' },
      { texto_tela: '', visual: 'mensagem' },
    ],
    legenda_instagram: ['Na tradição dos 72 anjos, cada um cuida de cinco dias do ano.', 'Comenta o dia e o mês em que você nasceu e a gente te manda o seu no direct.'],
    legenda_tiktok: 'Você sabe qual é o seu anjo da guarda, ou nunca parou pra descobrir?',
    hashtags: ['#anjodaguarda', '#numerologia', '#autoconhecimento', '#espiritualidade'],
  },
  compatibilidade: {
    formato: 'identificacao',
    gancho: 'Você já brigou sem saber por quê?',
    narracao: 'Você já brigou sem saber por quê? Cada par de signos tem um ponto de atrito que se repete. Tem par que briga por pressa, tem par que briga por teimosia. Comenta o seu signo e o da pessoa, e marca a pessoa.',
    cenas: [
      { texto_tela: 'BRIGA?', visual: 'pensamento' },
      { texto_tela: 'SIGNOS', visual: 'grupo' },
      { texto_tela: '', visual: 'volta' },
      { texto_tela: '', visual: 'mensagem' },
    ],
    legenda_instagram: ['Cada par de signos tem um ponto de atrito que se repete.', 'Comenta os dois signos, marca a pessoa e manda esse vídeo pra ela.'],
    legenda_tiktok: 'Você já testou a compatibilidade com quem te acompanha nesse vídeo?',
    hashtags: ['#compatibilidade', '#signos', '#astrologia', '#casal'],
  },
  animal_chines: {
    formato: 'identificacao',
    gancho: 'Você sabe o que 2027 pede?',
    narracao: 'Você sabe o que 2027 pede? Cada ano tem um animal chinês, e 2027 é o ano da Cabra de Fogo. O seu animal de nascimento muda o que esse ano pede de você. Comenta a sua data completa.',
    cenas: [
      { texto_tela: 'PEDE?', visual: 'pensamento' },
      { texto_tela: 'CABRA', visual: 'estrela' },
      { texto_tela: '', visual: 'volta' },
      { texto_tela: '', visual: 'mensagem' },
    ],
    legenda_instagram: ['2027 é o ano da Cabra de Fogo. O que ele pede muda pelo seu animal de nascimento.', 'Comenta a sua data completa e a gente te manda o seu no direct.'],
    legenda_tiktok: 'Você já sabe qual é o seu animal no calendário chinês?',
    hashtags: ['#astrologiachinesa', '#anodacabra', '#2027', '#horoscopochines'],
  },
};

/** O roteiro fixo (já normalizado) de 'anjo' | 'compatibilidade' | 'animal_chines', ou null pros outros tipos. */
export function roteiroFixoDoTema(tipo) {
  const bruto = ROTEIRO_BRUTO_FIXO[tipo];
  if (!bruto) return null;
  return { roteiro: normalizarRoteiroRemotion(bruto), assunto: ASSUNTO_FIXO[tipo], cta: ctaFixo(tipo) };
}

// ── "Signo × Número" (dez/2026): cruza os 12 signos × 9 números (1-9, nunca
// os mestres 11/22/33 — 108 pares) numa fórmula fixa, sem IA, reaproveitando
// TEMA_SIGNO/TEMA_NUMERO/TEMAS/TENSOES de lib/mapaSintese.js (a mesma tabela
// da síntese do mapa). Ao contrário de anjo/compatibilidade/animal_chines
// (sempre o mesmo vídeo, a personalização é só da resposta do bot), aqui o
// vídeo MUDA por dia: mostra um par de verdade, pra caber no gancho "Se você
// é de X e número Y...". Sem bot de comentário nesta 1ª versão (ideia pra
// depois, não implementada sozinha).
//
// 3 ramos, conferidos nos 108 pares reais (lib/reelsRemotion.test.js):
//   convergência  signo e número compartilham 1 tema → TEMAS[tema].frase
//   tensão        o par de temas bate com 1 das 7 entradas de TENSOES →
//                 TENSOES[].frase + conselho (correção da Bianca)
//   genérico      nem um nem outro (a maioria dos 108) → 2 TEMAS lado a
//                 lado, sem inventar uma relação entre eles

/** Os 12 signos × 9 números, numa ordem fixa (pra rodízio determinístico e pros testes cobrirem os 108). */
export const PARES_SIGNO_NUMERO = Object.keys(TEMA_SIGNO).flatMap((signo) => Array.from({ length: 9 }, (_, k) => ({ signo, numero: k + 1 })));

const temTensao = (a, b) => TENSOES.find((t) => (t.a === a && t.b === b) || (t.a === b && t.b === a));

// Correção da Bianca (achado em produção, dez/2026): o `conselho` de
// liberdade×construir tinha "não uma prisão" (contraste) — ela quer sem.
// Rodei os 7 `conselho` de TENSOES contra problemasDoPostSocial/
// acharContrasteSocial (lib/socialEditorial.js): nenhum acusou o "não X"
// (esse padrão específico não é o que esses detectores procuram — por isso
// a correção da Bianca teve que ser manual), mas 3 acusaram travessão. Pra
// ESTE formato, uso uma versão corrigida (nunca edito lib/mapaSintese.js,
// que é a tabela compartilhada com /resultado, o Manual e o card do story —
// avisei a Bianca que esse texto com "não uma prisão" e os 3 travessões
// também estão lá hoje, ao vivo, sem flag; ela decide se corrige na fonte).
const OVERRIDES_CONSELHO = {
  'liberdade|construir': 'O equilíbrio está em construir algo que te dê liberdade.',
  'liderar|cuidar': 'Lidere cuidando: deixe que cuidem de você.',
  'liberdade|cuidar': 'Liberdade com vínculo existe: só precisa ser combinada às claras.',
  'criar|ordem': 'Crie primeiro, organize depois: nunca os dois ao mesmo tempo.',
};
const conselhoCorrigido = (t) => OVERRIDES_CONSELHO[`${t.a}|${t.b}`] ?? OVERRIDES_CONSELHO[`${t.b}|${t.a}`] ?? t.conselho;

const CENA_FORTE = { texto_tela: '', visual: 'pensamento' };
/** 5 cenas: só a 1ª tem texto_tela (a palavra do gancho), as outras variam o ícone. */
const cenasSignoNumero = (palavraGancho, icones) => [
  { texto_tela: palavraGancho, visual: icones[0] },
  { ...CENA_FORTE, visual: icones[1] },
  { ...CENA_FORTE, visual: icones[2] },
  { ...CENA_FORTE, visual: icones[3] },
  { ...CENA_FORTE, visual: icones[4] },
];

/** Os 5 textos + cenas de um par, antes de normalizar (narração = frases.join(' ')). `cta` já vem pronto (ctaDoDia). */
export function conteudoSignoNumero(signo, numero, cta) {
  const ts = TEMA_SIGNO[signo];
  const tn = TEMA_NUMERO[numero];
  const comum = ts.find((t) => tn.includes(t));
  if (comum) {
    const frases = [
      'Você tem um padrão que se repete.',
      `Se você é de ${signo} e número ${numero}, os dois repetem o mesmo tema.`,
      TEMAS[comum].frase,
      'É isso que aparece quando você presta atenção.',
      cta.exemplo,
    ];
    return { branch: 'convergencia', frases, cenas: cenasSignoNumero('PADRÃO', ['estrela', 'pensamento', 'grupo', 'volta', 'mensagem']) };
  }
  for (const a of ts) {
    for (const b of tn) {
      const t = temTensao(a, b);
      if (t) {
        const frases = [
          'Você sente duas forças puxando direções diferentes?',
          `Se você é de ${signo} e número ${numero}, repare nisso.`,
          t.frase,
          conselhoCorrigido(t),
          cta.exemplo,
        ];
        return { branch: 'tensao', frases, cenas: cenasSignoNumero('FORÇAS', ['pensamento', 'volta', 'estrela', 'grupo', 'mensagem']) };
      }
    }
  }
  const [temaA, temaB] = [ts[0], tn[0]];
  const frases = [
    'Seu jeito de agir tem duas faces.',
    `Se você é de ${signo} e número ${numero}, repare nos dois lados.`,
    TEMAS[temaA].frase,
    TEMAS[temaB].frase,
    cta.exemplo,
  ];
  return { branch: 'generico', frases, cenas: cenasSignoNumero('FACES', ['pensamento', 'grupo', 'volta', 'estrela', 'mensagem']) };
}

const LEGENDA_SIGNO_NUMERO = {
  convergencia: { instagram: ['Seu signo e seu número repetem o mesmo tema.', 'Salva pra ver se bate com o seu.'], tiktok: 'Seu signo e seu número falam a mesma língua?' },
  tensao: { instagram: ['Seu signo e seu número às vezes puxam pra lados diferentes.', 'Salva pra ver como isso aparece no seu mapa.'], tiktok: 'Seu signo e seu número puxam pra lados diferentes?' },
  generico: { instagram: ['Seu signo e seu número falam de coisas diferentes.', 'Salva pra comparar com o seu.'], tiktok: 'O que seu signo e seu número têm a ver um com o outro?' },
};
const HASHTAGS_SIGNO_NUMERO = ['#numerologia', '#astrologia', '#signos', '#autoconhecimento'];

/**
 * A VEZ do "Signo × Número" no rodízio (quantas vezes ele já saiu, não quantos
 * dias de Remotion já houve — ele é só 1 de 3 temas depois de FIM_ANIMAL_CHINES).
 * `ctaDoDia` gira por `diasDesde(data) % 3`, mas entre uma vez e a próxima deste
 * tema a data sempre anda um múltiplo de 3 dias de Remotion (2 ou 5 dias de
 * calendário cada, os dois ≡2 mod 3): a cada 3 passos isso soma ≡0 mod 3,
 * então `ctaDoDia` cairia sempre no MESMO tipo pra sempre (achado testando as
 * 108 saídas reais — sem isso, todo vídeo deste formato terminaria em "Salva",
 * nunca "Comenta" nem "Manda"). Por isso o pedido de ação gira pela VEZ, não
 * pela data: `ctaSignoNumero` abaixo, com a mesma lista de 3 tipos.
 */
export function vezDoSignoNumero(dataISO, dias = [3, 5]) {
  const depois = diasDeRemotionEntre(FIM_ANIMAL_CHINES, dataISO, dias);
  return Math.floor(depois / TEMAS_DEPOIS_DA_SERIE.length);
}

/** O par de signo+número da vez: percorre os 108 pares inteiros antes de repetir. */
export function signoNumeroDoDia(dataISO, dias = [3, 5]) {
  return PARES_SIGNO_NUMERO[vezDoSignoNumero(dataISO, dias) % PARES_SIGNO_NUMERO.length];
}

/** O pedido de ação pela vez (comenta/manda/salva), nunca travado no mesmo tipo (ver vezDoSignoNumero). */
export function ctaSignoNumero(vez, signo, numero) {
  const tipos = ['comenta', 'manda', 'salva'];
  const tipo = tipos[((vez % 3) + 3) % 3];
  if (tipo === 'comenta') return { tipo, exemplo: 'Comenta o seu signo e número.', confere: (f) => /\bcomenta\b/.test(semAcento(f)) && semAcento(f).includes('signo e numero') };
  if (tipo === 'manda') return { tipo, exemplo: `Manda pra quem também é de ${signo} e número ${numero}.`, confere: (f) => /\bmanda\b/.test(semAcento(f)) && /\bpra (quem|alguem)\b/.test(semAcento(f)) };
  const mes = MESES[((vez % 12) + 12) % 12];
  return { tipo, mes, exemplo: `Salva pra ver de novo em ${mes}.`, confere: (f) => /\bsalva\b/.test(semAcento(f)) && semAcento(f).includes(semAcento(mes)) };
}

/** O roteiro (já normalizado) do "Signo × Número" do dia, no mesmo formato de roteiroFixoDoTema. */
export function roteiroSignoNumeroDoDia(dataISO, dias = [3, 5]) {
  const vez = vezDoSignoNumero(dataISO, dias);
  const { signo, numero } = PARES_SIGNO_NUMERO[vez % PARES_SIGNO_NUMERO.length];
  const assunto = { tipo: 'signo_numero', valor: `${signo} e número ${numero}`, jeitos: [signo, `número ${numero}`], signo, numero };
  const cta = ctaSignoNumero(vez, signo, numero);
  const { branch, frases, cenas } = conteudoSignoNumero(signo, numero, cta);
  const legenda = LEGENDA_SIGNO_NUMERO[branch];
  const bruto = {
    formato: 'identificacao',
    gancho: frases[0],
    narracao: frases.join(' '),
    cenas,
    legenda_instagram: legenda.instagram,
    legenda_tiktok: legenda.tiktok,
    hashtags: HASHTAGS_SIGNO_NUMERO,
  };
  return { roteiro: normalizarRoteiroRemotion(bruto), assunto, cta };
}

/**
 * Confere o roteiro contra as regras da Fase 2. Devolve { ok, problemas, palavras }.
 * @param {object} r  normalizado
 * @param {{ assunto: { tipo: 'numero'|'signo', valor: string, jeitos: string[] }, cta: object, problemasDoTexto?: Function }} ctx
 */
export function validarRoteiroRemotion(r, { assunto, cta, problemasDoTexto = () => [] }) {
  const prob = [];
  const frases = frasesDe(r?.narracao);
  const palavras = contarPalavras(r?.narracao);
  const lim = limitesDaNarracao(assunto);
  if (palavras < lim.min || palavras > lim.max) prob.push(`narração com ${palavras} palavras (quero de ${lim.min} a ${lim.max})`);
  if (frases.length < 3) prob.push('narração com menos de 3 frases');

  const serie = assunto?.tipo === 'ano_pessoal';
  const g = frases[0] || '';
  if (limpa(r?.gancho) !== g) prob.push('"gancho" tem que ser exatamente a 1ª frase da narração');
  if (contarPalavras(g) > GANCHO_MAX_PALAVRAS) prob.push(`gancho com ${contarPalavras(g)} palavras (máximo ${GANCHO_MAX_PALAVRAS})`);
  if (serie) {
    // Série Ano Pessoal: gancho que convida todo mundo a fazer a conta, a conta,
    // "Deu N?", uma coisa concreta pra fazer e uma pra evitar, o fechamento fixo.
    const iConta = frases.findIndex(ensinaAConta);
    const iDeu = frases.findIndex((f) => new RegExp(`^deu ${assunto.valor}\\?$`).test(semAcento(f).trim()));
    if (!/\b(conta|2027)\b/.test(semAcento(g)) || nomeia(g, assunto) || new RegExp(`\\b${assunto.valor}\\b`).test(g.replace(/2027/g, ''))) prob.push('o gancho da série convida todo mundo a fazer a conta, sem o número ("Faz essa conta antes de 2027 começar.")');
    if (iDeu < 0) prob.push(`falta a frase "Deu ${assunto.valor}?" (sozinha, logo depois da conta)`);
    else if (iConta >= 0 && iDeu !== iConta + 1) prob.push(`"Deu ${assunto.valor}?" vem logo depois da frase da conta`);
    const fimDoMiolo = cta?.penultima ? frases.length - 2 : frases.length - 1;
    const miolo = iDeu >= 0 ? frases.slice(iDeu + 1, fimDoMiolo) : [];
    if (iDeu >= 0 && miolo.length < 2) prob.push(`depois de "Deu ${assunto.valor}?", uma frase com uma coisa concreta pra fazer no ano e outra com uma pra evitar`);
    if (iDeu >= 0 && !miolo.some((f) => /\bevit/.test(semAcento(f)))) prob.push('falta a coisa concreta pra evitar no ano ("Evita …")');
    for (const [re, m] of ABSTRATOS_SERIE) if (re.test(r?.narracao || '')) prob.push(`${m}: diga uma ação concreta`);
    if (cta?.penultima && !cta.penultima(frases[frases.length - 2] || '')) prob.push(`a penúltima frase tem que ser "${cta.exemploPenultima}"`);
  } else {
    // gancho = 1ª frase: comportamento, até 7 palavras, sem o assunto; o assunto na 2ª
    if (nomeia(g, assunto)) prob.push('o gancho já diz o assunto: a 1ª frase é só o comportamento');
    if (frases[1] && !nomeia(frases[1], assunto)) prob.push(`a 2ª frase não revela o assunto (${assunto.jeitos.join(' / ')})`);
    if (!/(^|[^a-z])(voce|seu|sua|te|tu)([^a-z]|$)/.test(semAcento(g))) prob.push('o gancho não fala direto com a pessoa ("você…")');
  }

  // última frase = o pedido de ação do dia (na série, o fechamento fixo)
  const ultima = frases[frases.length - 1] || '';
  if (cta && !cta.confere(ultima)) prob.push(`a última frase tem que ser ${serie ? 'o fechamento da série' : 'o pedido do dia'} ("${cta.exemplo}")`);

  // cenas: 1 por frase, ilustração conhecida, palavra gigante só nos momentos fortes
  const cenas = r?.cenas || [];
  if (cenas.length !== frases.length) prob.push(`quero 1 cena por frase (${frases.length} frases, ${cenas.length} cenas)`);
  for (const [k, c] of cenas.entries()) {
    if (!VISUAIS.includes(c.visual)) prob.push(`cena ${k + 1}: visual "${c.visual}" não existe (use ${VISUAIS.join(', ')})`);
    if (c.texto_tela) prob.push(...GENERO_REMOTION.filter(([re]) => re.test(c.texto_tela)).map(([, m]) => `cena ${k + 1}: ${m} ("${c.texto_tela}")`));
    if (c.texto_tela && c.texto_tela.length > TEXTO_TELA_MAX_LETRAS) prob.push(`cena ${k + 1}: texto_tela longo ("${c.texto_tela}", máximo ${TEXTO_TELA_MAX_LETRAS} letras)`);
  }
  const fortes = cenas.filter((c) => c.texto_tela);
  if (fortes.length > TEXTO_TELA_MAX_CENAS) prob.push(`texto_tela em ${fortes.length} cenas (máximo ${TEXTO_TELA_MAX_CENAS}: gancho, assunto, virada)`);
  if (cenas[0] && !cenas[0].texto_tela) prob.push('a 1ª cena precisa de texto_tela (o 1º quadro já tem a palavra gigante)');
  if (assunto?.tipo === 'numero' && cenas[1] && cenas[1].texto_tela !== String(assunto.valor)) prob.push(`a 2ª cena mostra o número: texto_tela "${assunto.valor}"`);
  if (serie) {
    const iDeu = frases.findIndex((f) => new RegExp(`^deu ${assunto.valor}\\?$`).test(semAcento(f).trim()));
    if (iDeu >= 0 && cenas[iDeu] && !new RegExp(`(^|\\D)${assunto.valor}(\\D|$)`).test(cenas[iDeu].texto_tela)) prob.push(`a cena do "Deu ${assunto.valor}?" mostra o Ano Pessoal: texto_tela "Ano ${assunto.valor}"`);
  }
  if (assunto?.tipo === 'ano_pessoal' && !ensinaAConta(r?.narracao)) prob.push('a narração não diz a conta (uma frase curta: "Soma o dia e o mês do seu aniversário com 2027.")');
  if (assunto?.tipo === 'ano_pessoal' && contaSoletrada(r?.narracao)) prob.push('a narração soletra "2, 0, 2, 7": na fala diga só "com 2027" (a conta detalhada já aparece animada na tela)');
  if (cenas[0] && ehNumero(cenas[0].texto_tela)) prob.push('a 1ª cena não mostra o número (ele só aparece na 2ª)');

  // legendas
  const ig = r?.legenda_instagram || [];
  if (ig.length < 2 || ig.length > 3) prob.push(`legenda do Instagram com ${ig.length} linhas (quero 2 a 3, explicando a ideia)`);
  if (!/\b(salva|manda)\b/i.test(ig.join(' '))) prob.push('legenda do Instagram sem pedir pra salvar ou mandar pra alguém');
  const tt = r?.legenda_tiktok || '';
  if (!tt || tt.length > TIKTOK_MAX_LETRAS) prob.push(`legenda do TikTok vazia ou longa (máximo ${TIKTOK_MAX_LETRAS} letras)`);
  if (tt && !/\?\s*$/.test(tt)) prob.push('legenda do TikTok tem que terminar com uma pergunta');
  if (SO_EU.test(tt)) prob.push('legenda do TikTok com "ou só eu?": a pergunta fala com "você", então pergunte direto ("Você também…?")');
  const tags = r?.hashtags || [];
  if (tags.length < HASHTAGS_MIN || tags.length > HASHTAGS_MAX) prob.push(`${tags.length} hashtags (quero de ${HASHTAGS_MIN} a ${HASHTAGS_MAX})`);

  // regras da marca e da Fase 2 em tudo que é texto
  for (const [onde, texto] of [['narração', r?.narracao], ['legenda do Instagram', ig.join('\n')], ['legenda do TikTok', tt]]) {
    prob.push(...problemasRemotion(texto).map((m) => `${m} na ${onde}`));
    prob.push(...problemasDoTexto(texto).map((m) => `${m} na ${onde}`));
  }
  return { ok: prob.length === 0, problemas: [...new Set(prob)], palavras };
}

/** Legendas finais: Instagram (2–3 linhas + link na bio 1 a cada 3 + hashtags) e TikTok (curta + pergunta + hashtags). */
export function legendasDoRoteiro(r, { linkNaBio = false } = {}) {
  const tags = (r.hashtags || []).join(' ');
  const instagram = [...(r.legenda_instagram || []), ...(linkNaBio ? [LINK_NA_BIO] : []), '', tags].join('\n').trim();
  const tiktok = [r.legenda_tiktok, '', tags].join('\n').trim();
  return { instagram, tiktok };
}

/**
 * Props do vídeo (video/src/ReelBase.jsx): cada cena entra no tempo da 1ª
 * palavra da sua frase; a última cena repete a 1ª (o vídeo emenda em loop);
 * palavra-chave = o texto de tela e o assunto quando aparecem na fala.
 * `palavras` = [{ texto, ini, fim }] do ElevenLabs, do mesmo texto da narração.
 */
export function propsDoVideo(r, palavras, { assunto } = {}) {
  const frases = frasesDe(r.narracao);
  const inicios = [];
  let i = 0;
  for (const f of frases) {
    inicios.push(i);
    i += limpa(f).split(' ').length;
  }
  const conta = assunto?.tipo === 'ano_pessoal' ? contaDoAnoPessoal(assunto.valor) : null;
  const kConta = conta ? frases.findIndex(ensinaAConta) : -1;
  const cenas = frases.map((_, k) => {
    const c = r.cenas[k] || r.cenas[r.cenas.length - 1] || { visual: 'estrela' };
    const ini = k === 0 ? 0 : palavras[inicios[k]]?.ini ?? null;
    // Ano Pessoal: na frase da conta a tela troca a palavra/ícone pela conta animada.
    if (k === kConta) return { ini, valor: '', icone: c.visual, forte: false, conta };
    return { ini, valor: c.texto_tela || '', icone: c.visual, forte: Boolean(c.texto_tela) };
  }).filter((c) => c.ini != null);
  if (cenas.length > 1) {
    const primeira = cenas[0];
    const { conta: _c, ...ultima } = cenas[cenas.length - 1];
    cenas[cenas.length - 1] = { ...ultima, valor: primeira.valor, icone: primeira.icone, forte: primeira.forte };
  }
  const chaves = new Set([...r.cenas.map((c) => c.texto_tela), ...(assunto?.jeitos || [])].filter(Boolean).map((s) => semAcento(s)));
  const destaques = palavras.map((w, k) => (chaves.has(semAcento(w.texto).replace(/[^\p{L}\p{N}]/gu, '')) ? k : -1)).filter((k) => k >= 0);
  return { palavras, cenas, destaques };
}
