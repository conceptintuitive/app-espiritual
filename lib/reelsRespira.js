// lib/reelsRespira.js — o Reels RESPIRA: micro-meditação guiada por
// respiração, 1x por semana (Instagram + TikTok), no lugar do narrado/
// interativo de um dia. Puro (sem rede, sem banco), testado em
// tests/reelsRespira.test.js. Mesma voz do ElevenLabs (mais lenta e calma que
// o narrado/interativo), mesma identidade visual (céu escuro do site).
//
// 4 variações em rodízio semanal (16/12/2026), uma por semana:
//   tecnica       técnica de respiração com nome (4-7-8, quadrada 4-4-4-4,
//                 expiração longa 4-6; rodízio pela semana), 2 a 3 ciclos.
//                 Contador visual + círculo que cresce no inspira, para no
//                 segura, diminui no solta — o tempo de cada fase é exato
//                 (ver linhaDoTempoRespira).
//   jogo          "Consegue acompanhar o círculo 3 vezes sem se perder?":
//                 padrão leve (inspira 4 / segura 2 / solta 4), nunca mais de
//                 4s de pausa, sem desafio de fôlego.
//   especifica    situação do dia a dia reconhecível (tabela, rodízio) + 2
//                 respirações guiadas no meio, tom leve.
//   visualizacao  "Fecha os olhos... respira 2 vezes... qual cor apareceu?" +
//                 revelação de 3 cores, sempre como reflexo, nunca previsão.
//
// Texto sempre das tabelas daqui (sem IA, como carta/pausa/número em
// lib/reelsInterativo.js). PROIBIDA linguagem de saúde física ou mental
// ("cura", "ansiedade", "insônia", "cortisol", "trata", "sistema nervoso" —
// ver SAUDE_RESPIRA_RE): é pausa e respiração, nunca tratamento ou promessa
// de resultado clínico.
//
// Fechamento: tecnica/especifica têm reflexão + "Salva pra fazer hoje à
// noite." + (só Instagram, falado) "Comenta MAPA que a gente te manda o
// link." (FALA_MAPA); jogo e visualizacao pedem comentário específico do
// formato, sem "Salva". No TikTok (sem bot), o vídeo corta antes da chamada
// falada (inicioDaChamadaFalada, igual ao Reels interativo) e a legenda
// termina em "Link no perfil.", nunca "Comenta".
//
// Gancho (18/12/2026): cada variação tem 2 ganchos (GANCHOS_RESPIRA),
// alternando a cada vez que ela sai (indiceDoGancho — puro; QUANTAS vezes já
// saiu antes vem de fora, normalmente do banco: fase 2, trabalhoDoReels, grava
// qual gancho saiu em cada post). A capa é sempre igual ao gancho da vez
// (roteiro.gancho). "especifica" não tem 2 ganchos próprios: a situação da
// semana (SITUACOES_RESPIRA, já em 2ª pessoa/presente/cena concreta) já é o
// gancho, e o rodízio semanal das 10 situações cobre a variedade.

import { contarPalavras, FALA_MAPA } from './reelsRoteiro.js';

export const VARIACOES_RESPIRA = ['tecnica', 'jogo', 'especifica', 'visualizacao'];
export const NOME_VARIACAO_RESPIRA = {
  tecnica: 'Respira: técnica guiada',
  jogo: 'Respira: acompanha o círculo',
  especifica: 'Respira: pra quem...',
  visualizacao: 'Respira: qual cor apareceu',
};

// ── Sorteio determinístico pela data (mesmo algoritmo de lib/reelsInterativo.js) ──
export function semente(texto) {
  let h = 2166136261;
  for (const c of String(texto)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return h;
}

// Dia da semana (Brasília): quinta, no lugar do narrado (ver lib/socialServidor.js#trabalhoDoReels).
export const DIA_RESPIRA = 4;
// No TikTok (sem bot), só "tecnica" e "especifica" (fechamento FALA_MAPA)
// precisam do corte: "jogo" e "visualizacao" pedem comentário sem citar o bot
// ("Comenta: conseguiu?", "Comenta a cor...") — um convite genérico, igual em
// qualquer rede, então o vídeo vai inteiro (ver INTERATIVO_SEM_BOT_NO_TIKTOK,
// o mesmo princípio de lib/reelsInterativo.js).
export const RESPIRA_SEM_CORTE_TIKTOK = ['jogo', 'visualizacao'];

/** Variação da semana (determinística pela data: toda a semana cai na mesma). */
export function variacaoDaSemana(dataISO) {
  const d = new Date(`${dataISO}T12:00:00Z`);
  // nº de semanas desde uma 2ª-feira fixa (epoch), pra toda a semana (dom–sáb
  // do calendário do site) cair no mesmo índice.
  const semanaEpoch = Math.floor((d.getTime() - Date.parse('2026-01-05T12:00:00Z')) / (7 * 86400000));
  return VARIACOES_RESPIRA[((semanaEpoch % VARIACOES_RESPIRA.length) + VARIACOES_RESPIRA.length) % VARIACOES_RESPIRA.length];
}

// ── Ganchos (2 por variação, alternando a cada vez que ela sai) ────────────
// "especifica" não entra aqui: a situação da semana já é o gancho (ver
// SITUACOES_RESPIRA). A capa do Reels é sempre o gancho escolhido.
export const GANCHOS_RESPIRA = {
  tecnica: [
    'Milhões de pessoas fazem essa respiração antes de dormir. Faz comigo.',
    'Você respira errado quando está com pressa. Testa essa.',
  ],
  jogo: [
    'Pouca gente consegue acompanhar esse círculo 3 vezes. Tenta.',
    'Se você chegar ao fim, comenta: consegui.',
  ],
  visualizacao: [
    'Não pula: a primeira cor que aparecer é o seu recado de hoje.',
    'Fecha os olhos por 3 segundos. Que cor apareceu? A resposta tá no fim.',
  ],
};
/**
 * Qual dos 2 ganchos usar: alterna a cada vez que a variação sai. Pura —
 * `vezesAnteriores` (quantas vezes essa variação já saiu antes) vem de fora,
 * normalmente do banco (fase 2: trabalhoDoReels lê o que saiu da última vez).
 */
export function indiceDoGancho(vezesAnteriores = 0) {
  return ((Number(vezesAnteriores) || 0) % 2 + 2) % 2;
}

// ── Técnicas (variação "tecnica") ──────────────────────────────────────────
// `nome` = como aparece escrito na tela e na legenda (com os números, ex.
// "4-7-8"); `apresentacaoFalada` = a frase curta, já por extenso (sem traço),
// que nomeia a técnica logo depois do gancho (o gancho em si não cita o nome).
export const TECNICAS = [
  { id: '478', nome: '4-7-8', apresentacaoFalada: 'É a respiração quatro, sete, oito.', fases: [{ fase: 'inspira', seg: 4 }, { fase: 'segura', seg: 7 }, { fase: 'solta', seg: 8 }], ciclos: 2 },
  { id: 'quadrada', nome: 'quadrada', apresentacaoFalada: 'É a respiração quadrada.', fases: [{ fase: 'inspira', seg: 4 }, { fase: 'segura', seg: 4 }, { fase: 'solta', seg: 4 }, { fase: 'segura', seg: 4 }], ciclos: 2 },
  { id: 'longa', nome: 'expiração longa', apresentacaoFalada: 'É a expiração longa.', fases: [{ fase: 'inspira', seg: 4 }, { fase: 'solta', seg: 6 }], ciclos: 3 },
];
export const tecnicaDaSemana = (dataISO) => TECNICAS[semente(`tecnica:${dataISO}`) % TECNICAS.length];

// ── Situações do dia a dia (variação "especifica") ─────────────────────────
// A própria situação é o gancho: 2ª pessoa, presente, cena concreta — nunca
// um rótulo de diagnóstico (ver SAUDE_RESPIRA_RE, a lista inteira passa).
export const SITUACOES_RESPIRA = [
  'Você abriu o app do banco e já se arrependeu.',
  'Você releu a mensagem 5 vezes e ainda não mandou.',
  'Você deitou, apagou a luz e a cabeça ligou.',
  'Você disse que tá bem. Você não tá.',
  'Você checou o celular 10 vezes esperando uma resposta.',
  'Você fechou 40 abas. Abriu tudo de novo.',
  'Você mandou a mensagem sem pensar duas vezes. Agora quer apagar.',
  'Você concordou com tudo na reunião. Não concorda com nada.',
  'Você revisou a lista de tarefas 3 vezes. Não riscou nenhuma.',
  'Você sorriu na call. Desligou sem energia nenhuma.',
];
export const situacaoDaSemana = (dataISO) => SITUACOES_RESPIRA[semente(`especifica:${dataISO}`) % SITUACOES_RESPIRA.length];

// ── Cores (variação "visualizacao") ─────────────────────────────────────────
// Sempre reflexo ("convite pra", "pede"), nunca previsão nem fato garantido.
export const CORES_RESPIRA = [
  { cor: 'Azul', sentido: 'a cor da calma: um convite pra desacelerar antes de decidir' },
  { cor: 'Verde', sentido: 'a cor do recomeço: um convite pra soltar o que já passou' },
  { cor: 'Dourado', sentido: 'a cor da clareza: um convite pra confiar no que você já sabe' },
];

// ── Proibido: linguagem de saúde física ou mental (só Respira) ─────────────
// Mais largo que o SAUDE_RE geral (lib/manualEstilo.js, só termos de
// diagnóstico mental): aqui também vale "cura"/"trata"/mecanismo fisiológico
// ("cortisol", "sistema nervoso") e "insônia" — é pausa e respiração, nunca
// tratamento ou promessa de resultado clínico.
export const SAUDE_RESPIRA_RE = /\b(cura[mr]?|curad[ao]s?|trat[ao]|tratamento|tratar|ansiedade|depress[ãa]o|ins[oô]nia|cortisol|transtorno|sistema nervoso)s?\b/i;
export function problemasDeSaudeRespira(texto) {
  return SAUDE_RESPIRA_RE.test(String(texto || '')) ? ['linguagem de saúde (Respira é pausa, não tratamento)'] : [];
}

// ── Fases de respiração: cada uma vira 1 segmento (palavra curta + silêncio) ──
// A voz diz só a palavra da fase ("Inspira."); o resto da duração alvo é
// silêncio (pausaDepois) — o círculo e o texto na tela guiam o tempo, a fala
// é só reforço sonoro. ESTIMATIVA_PALAVRA_S é a duração aproximada da palavra
// falada (antes de narrar de verdade); a duração REAL da fase, no vídeo, vem
// das marcas de tempo reais (linhaDoTempoRespira), não deste número.
const ESTIMATIVA_PALAVRA_S = 0.7;
const CUE = { inspira: 'Inspira.', segura: 'Segura.', solta: 'Solta.' };

/** As fases de uma técnica (ciclos repetidos) como partes de um segmento, com id único por fase. */
function partesDasFases(fases, ciclos, prefixo) {
  const partes = [];
  for (let c = 0; c < ciclos; c++) {
    for (const [i, f] of fases.entries()) partes.push({ id: `${prefixo}_c${c}_${i}_${f.fase}`, texto: CUE[f.fase], segAlvo: f.seg });
  }
  return partes;
}

/** `partes` com `segAlvo` (não falado) → segmentos (1 narração por fase) com pausaDepois calculado. */
function segmentosDeFases(partes) {
  return partes.map((p) => ({
    id: p.id,
    pausaDepois: Math.max(0.3, p.segAlvo - ESTIMATIVA_PALAVRA_S),
    partes: [{ id: p.id, texto: p.texto }],
  }));
}

// ── Roteiros (texto falado + o que aparece na tela) ────────────────────────

/**
 * Roteiro da variação no dia (semana). Sem rede, sem banco, sem IA.
 * `vezesAnteriores` (quantas vezes essa variação já saiu antes; indiceDoGancho
 * tira o 0/1) escolhe o gancho da vez nas variações que têm 2 (tecnica, jogo,
 * visualizacao); "especifica" ignora — a situação da semana já é o gancho.
 * @returns {{ variacao, gancho, fechamento, cena, segmentos: Array<{id, partes, pausaDepois}> }}
 */
export function roteiroRespira(dataISO, variacao = variacaoDaSemana(dataISO), { vezesAnteriores = 0 } = {}) {
  const i = indiceDoGancho(vezesAnteriores);
  if (variacao === 'tecnica') {
    const t = tecnicaDaSemana(dataISO);
    const gancho = GANCHOS_RESPIRA.tecnica[i];
    const fasesDosCiclos = partesDasFases(t.fases, t.ciclos, 'f');
    return {
      variacao,
      gancho,
      tecnica: t.id,
      fechamento: FALA_MAPA,
      cena: { tecnica: t.id, nome: t.nome, fases: t.fases, ciclos: t.ciclos },
      segmentos: [
        { id: 'gancho', pausaDepois: 0.3, partes: [{ id: 'gancho', texto: gancho }] },
        { id: 'apresenta', pausaDepois: 0.3, partes: [{ id: 'apresenta', texto: t.apresentacaoFalada }] },
        ...segmentosDeFases(fasesDosCiclos),
        { id: 'fecho', pausaDepois: 0, partes: [
          { id: 'reflexao', texto: 'Você já respirou mais devagar que o dia inteiro.' },
          { id: 'salva', texto: 'Salva pra fazer hoje à noite.' },
          { id: 'mapa', texto: FALA_MAPA },
        ] },
      ],
    };
  }
  if (variacao === 'jogo') {
    const gancho = GANCHOS_RESPIRA.jogo[i];
    const fases = [{ fase: 'inspira', seg: 4 }, { fase: 'segura', seg: 2 }, { fase: 'solta', seg: 4 }];
    const ciclos = 3;
    const fasesDosCiclos = partesDasFases(fases, ciclos, 'f');
    return {
      variacao,
      gancho,
      fechamento: 'Comenta: conseguiu?',
      cena: { fases, ciclos },
      segmentos: [
        { id: 'gancho', pausaDepois: 0.3, partes: [{ id: 'gancho', texto: gancho }] },
        ...segmentosDeFases(fasesDosCiclos),
        { id: 'fecho', pausaDepois: 0, partes: [{ id: 'fecho', texto: 'Comenta: conseguiu?' }] },
      ],
    };
  }
  if (variacao === 'especifica') {
    const situacao = situacaoDaSemana(dataISO);
    const fases = [{ fase: 'inspira', seg: 4 }, { fase: 'segura', seg: 4 }, { fase: 'solta', seg: 6 }];
    const ciclos = 2;
    const fasesDosCiclos = partesDasFases(fases, ciclos, 'f');
    return {
      variacao,
      gancho: situacao,
      fechamento: FALA_MAPA,
      cena: { situacao, fases, ciclos },
      segmentos: [
        { id: 'gancho', pausaDepois: 0.4, partes: [
          { id: 'gancho', texto: situacao },
          { id: 'acolhe', texto: 'Você não precisa resolver agora. Só respira.' },
        ] },
        ...segmentosDeFases(fasesDosCiclos),
        { id: 'fecho', pausaDepois: 0, partes: [
          { id: 'reflexao', texto: 'Isso não pedia solução. Pedia uma pausa.' },
          { id: 'salva', texto: 'Salva pra fazer hoje à noite.' },
          { id: 'mapa', texto: FALA_MAPA },
        ] },
      ],
    };
  }
  if (variacao === 'visualizacao') {
    const gancho = GANCHOS_RESPIRA.visualizacao[i];
    // o gancho 2 já convida ("fecha os olhos... que cor apareceu?"): não
    // repete o convite nem a pergunta antes da revelação, só o gancho 1 pede
    // isso separado.
    const ganchoJaConvida = i === 1;
    const fases = [{ fase: 'inspira', seg: 4 }, { fase: 'solta', seg: 4 }];
    const ciclos = 2;
    const fasesDosCiclos = partesDasFases(fases, ciclos, 'f');
    return {
      variacao,
      gancho,
      fechamento: 'Comenta a cor que apareceu pra você.',
      cena: { fases, ciclos, cores: CORES_RESPIRA },
      segmentos: [
        { id: 'gancho', pausaDepois: ganchoJaConvida ? 0.3 : 0.5, partes: [{ id: 'gancho', texto: gancho }] },
        ...(ganchoJaConvida ? [] : [{ id: 'pedido', pausaDepois: 0.3, partes: [{ id: 'pedido', texto: 'Respira comigo, 2 vezes.' }] }]),
        ...segmentosDeFases(fasesDosCiclos),
        { id: 'pergunta', pausaDepois: 1.5, partes: [
          ...(ganchoJaConvida ? [] : [{ id: 'pergunta', texto: 'Qual cor apareceu primeiro?' }]),
          { id: 'aviso', texto: 'Não tem certo ou errado: é reflexo, não resposta.' },
        ] },
        { id: 'revelacao', pausaDepois: 0, partes: [
          ...CORES_RESPIRA.map((c, k) => ({ id: `cor${k}`, texto: `${c.cor}: ${c.sentido}.` })),
          { id: 'fecho', texto: 'Comenta a cor que apareceu pra você.' },
        ] },
      ],
    };
  }
  throw new Error(`variação do Respira desconhecida: ${variacao}`);
}

/** Texto falado de um segmento. */
export const textoDoSegmentoRespira = (seg) => seg.partes.map((p) => p.texto).join(' ');
/** Texto falado do roteiro inteiro (conta de caracteres e de palavras). */
export const textoDoRoteiroRespira = (r) => r.segmentos.map(textoDoSegmentoRespira).join(' ');

/**
 * Confere o roteiro: proibido saúde (sempre), mais as regras gerais da marca
 * (gênero, travessão, contraste, certeza de destino, hedge, determinismo) via
 * `problemasDoTexto` injetado (problemasDoPostSocial, lib/socialEditorial.js)
 * — pra este arquivo ficar sem dependência, igual lib/reelsRoteiro.js.
 */
export function validarRespira(r, { problemasDoTexto = () => [] } = {}) {
  const prob = [];
  const texto = textoDoRoteiroRespira(r);
  prob.push(...problemasDeSaudeRespira(texto));
  prob.push(...problemasDoTexto(texto));
  const palavras = contarPalavras(texto);
  if (palavras < 8 || palavras > 80) prob.push(`${palavras} palavras faladas (fora do esperado)`);
  return { ok: prob.length === 0, problemas: prob, palavras };
}

// ── Linha do tempo (depois da narração) ─────────────────────────────────────
const ENTRADA = 0.5; // céu sozinho antes da 1ª fala
const SAIDA = 1.2; // depois da última palavra

/**
 * Junta os segmentos narrados numa linha do tempo só (mesmo princípio de
 * lib/reelsInterativo.js#linhaDoTempo, independente pra não acoplar os dois
 * formatos). `eventos.fases` tem o começo e o fim de cada fase (pela marca
 * real da fala, não pela duração alvo) — é isso que o círculo usa.
 * @param {object} roteiro  roteiroRespira(...)
 * @param {Array<{ id: string, palavras: Array<{ texto, ini, fim }> }>} narrados  na ordem dos segmentos
 */
export function linhaDoTempoRespira(roteiro, narrados) {
  let t = ENTRADA;
  const vozes = [];
  const palavras = [];
  const marcas = {};
  roteiro.segmentos.forEach((seg, k) => {
    const n = narrados[k];
    if (!n || n.id !== seg.id || !n.palavras?.length) throw new Error(`faltou a narração do trecho "${seg.id}"`);
    const inicio = Math.round(t * 1000) / 1000;
    vozes.push({ id: seg.id, inicio });
    let indice = 0;
    for (const p of seg.partes) {
      const w = n.palavras[indice];
      if (!w) throw new Error(`a narração do trecho "${seg.id}" tem menos palavras que o texto`);
      marcas[p.id] = Math.round((inicio + w.ini) * 1000) / 1000;
      indice += contarPalavras(p.texto);
    }
    for (const w of n.palavras) palavras.push({ texto: w.texto, ini: Math.round((inicio + w.ini) * 1000) / 1000, fim: Math.round((inicio + w.fim) * 1000) / 1000 });
    const fimFala = inicio + n.palavras[n.palavras.length - 1].fim;
    t = fimFala + seg.pausaDepois;
  });
  const fimFala = palavras.length ? palavras[palavras.length - 1].fim : t;
  const duracao = Math.ceil((fimFala + SAIDA) * 30) / 30;

  // As fases de respiração são os segmentos com id "f_c{ciclo}_{i}_{fase}":
  // cada marca é o INÍCIO real da fase; o FIM é o início da próxima (ou, na
  // última fase do roteiro, quando a próxima parte não-fase começa).
  const idsFase = roteiro.segmentos.map((s) => s.id).filter((id) => /^f_c\d+_\d+_/.test(id));
  const fases = idsFase.map((id, i) => {
    const prox = idsFase[i + 1];
    const fim = prox ? marcas[prox] : duracao - SAIDA;
    const [, , , nomeFase] = id.match(/^f_c(\d+)_(\d+)_(\w+)$/) || [];
    return { id, fase: nomeFase, ini: marcas[id], fim };
  });
  return { duracao, vozes, palavras, marcas, eventos: { fases } };
}

const limita = (x) => Math.min(1, Math.max(0, x));

function progressoDaFase(fase, p) {
  return fase === 'inspira' ? p : fase === 'solta' ? 1 - p : 1; // segura = parado em 1
}

/**
 * Estado do círculo no instante t: a fase atual e o progresso contínuo dela
 * (0 a 1) — cresce no inspira, fica em 1 no segura, cai no solta. O raio real
 * é responsabilidade de quem desenha.
 *
 * `fasesPadrao` (opcional, roteiro.cena.fases): o círculo já começa
 * respirando no 1º quadro (18/12/2026) — antes da 1ª fase REAL (sincronizada
 * com a fala), toca um ciclo contínuo do mesmo padrão da técnica/jogo/
 * visualização, começando do zero em t=0 (sem sincronizar com a fala ainda:
 * é só pra nunca abrir parado). Sem `fasesPadrao`, ou depois da última fase
 * real, `fase: null` (quem desenha decide o repouso).
 */
export function cenaRespiraCirculo(eventos, t, fasesPadrao = null) {
  const real = eventos.fases.find((f) => t >= f.ini && t < f.fim);
  if (real) {
    const p = limita((t - real.ini) / Math.max(0.001, real.fim - real.ini));
    return { fase: real.fase, progresso: Math.round(progressoDaFase(real.fase, p) * 1000) / 1000 };
  }
  const primeira = eventos.fases[0];
  if (fasesPadrao?.length && t >= 0 && (!primeira || t < primeira.ini)) {
    const total = fasesPadrao.reduce((s, f) => s + f.seg, 0);
    if (total > 0) {
      let x = t % total;
      for (const f of fasesPadrao) {
        if (x < f.seg) return { fase: f.fase, progresso: Math.round(progressoDaFase(f.fase, x / f.seg) * 1000) / 1000, continuo: true };
        x -= f.seg;
      }
    }
  }
  const depoisDaUltima = eventos.fases.length && t >= eventos.fases[eventos.fases.length - 1].fim;
  return { fase: null, progresso: depoisDaUltima ? 0 : null };
}

// ── Legenda e hashtags ───────────────────────────────────────────────────

export const HASHTAGS_RESPIRA_FIXAS = ['#respiracao', '#meditacao'];
export const HASHTAGS_RESPIRA_RODIZIO = ['#meditacaoguiada', '#autoconhecimento', '#espiritualidade'];
/** 3 a 5 hashtags do nicho, as fixas sempre primeiro. */
export function hashtagsRespira(seedTexto = '') {
  const k = semente(`tags:respira:${seedTexto}`);
  const rodizio = HASHTAGS_RESPIRA_RODIZIO.map((_, i) => HASHTAGS_RESPIRA_RODIZIO[(i + k) % HASHTAGS_RESPIRA_RODIZIO.length]);
  return [...HASHTAGS_RESPIRA_FIXAS, ...rodizio];
}

const TEXTO_LEGENDA = {
  tecnica: () => ['2 ciclos, no seu tempo.', 'Salva pra fazer de novo hoje à noite.'],
  jogo: () => ['Sem prender a respiração: é só acompanhar.'],
  especifica: () => ['Não precisa resolver agora. Só respirar.', 'Salva pra fazer hoje à noite.'],
  visualizacao: () => ['Não tem certo ou errado: é reflexo, não resposta.'],
};

/**
 * Legenda do Respira ({ gancho, texto[], hashtags[], chamada, pedeComentario? },
 * o formato de montarLegenda). A capa é sempre igual ao gancho (roteiro.gancho).
 * `respostas`/`comBot` seguem a mesma convenção do Reels interativo: sem bot
 * (TikTok), sem pedir comentário.
 */
export function legendaRespira(roteiro, { comBot = true } = {}) {
  const { gancho } = roteiro;
  const texto = TEXTO_LEGENDA[roteiro.variacao](roteiro);
  const hashtags = hashtagsRespira(JSON.stringify(roteiro.cena || {}));
  if (!comBot) return { gancho, texto, hashtags, cta: 'Link no perfil.' };
  return { gancho, texto, hashtags, chamada: roteiro.fechamento === FALA_MAPA ? undefined : roteiro.fechamento, pedeComentario: roteiro.fechamento !== FALA_MAPA };
}
