// lib/reelsInterativo.js — o Reels INTERATIVO (a pessoa escolhe, pausa ou
// calcula durante o vídeo e comenta). Puro (sem rede, sem banco), testado em
// tests/reelsInterativo.test.js. Mesma voz (ElevenLabs), mesma legenda palavra
// por palavra e mesma identidade do Reels narrado (lib/reelsRoteiro.js).
//
// Rodízio por dia da semana (Brasília) — dez/2026: mais interativo, menos
// narrado (o único post com curtidas de verdade foi um "Escolhe uma carta";
// os Reels só de citação em texto cinza não engajavam). De 3 dias de narrado
// pra 2 (domingo e quinta ficam narrado de propósito: lib/reveillon2027Conteudo.js
// tem o Reel e o carrossel do Réveillon marcados pra cair num dia narrado,
// pra não competir com um "comenta 1/2/3" da automação regular no mesmo dia —
// ver tests/reveillon2027Conteudo.test.js; sexta virou numero):
//   dom  narrado
//   seg  numero   "Ache seu número": reduzir o dia de nascimento a 1 dígito
//   ter  carta    "Escolhe uma carta": 3 cartas, contador, revelação
//   qua  pausa    "Pausa o vídeo": 8 práticas passando a 0,4s cada
//   qui  narrado
//   sex  numero
//   sáb  carta
// Com SOCIAL_FRASE_DO_DIA=on, a sexta vira "Frase do dia" (formatoDoReel): a
// voz lê a frase da tabela fixa (lib/frases.js) e o crédito, depois o "Hoje, …"
// e a chamada. Quem chama passa fraseDoDia/creditos em `fontes`.
//
// O texto NÃO passa pela IA: sai das tabelas do site, então nada é inventado.
//   cartas    lib/tarot.js (ARCANOS_MAIORES: nome + 1ª frase do significado),
//             3 diferentes sorteadas pela data (sempre a mesma tiragem no dia)
//   práticas  lib/seuDiaTextos.js (o "Faça" dos 6 temas do Seu Dia)
//   números   lib/manualgenerator.js (NUMERO_PROFUNDO: essência e força)
// Quem chama passa as tabelas (`fontes`), pra este arquivo não importar o
// manualgenerator inteiro.
//
// Um roteiro tem segmentos (cada um vira um áudio do ElevenLabs) separados
// por pausas de silêncio (o contador da carta, a rajada de frases). Cada
// segmento tem partes com id: o tempo da 1ª palavra de cada parte (vindo do
// alinhamento) marca os eventos da animação (virar a carta, acender o número).

import { contarPalavras, FALA_MAPA } from './reelsRoteiro.js';

export const FORMATO_POR_DIA = ['narrado', 'numero', 'carta', 'pausa', 'narrado', 'numero', 'carta'];
export const FORMATOS_INTERATIVOS = ['carta', 'pausa', 'numero', 'frase'];
export const NOME_FORMATO = { carta: 'Escolhe uma carta', pausa: 'Pausa o vídeo', numero: 'Ache seu número', frase: 'Frase do dia', narrado: 'Narrado', mapa: 'Por dentro do seu mapa', mapa_vivo: 'Mapa ao vivo', remotion: 'Identificação (Remotion)', numeros_situacoes: 'Cada número quando…', lua: 'Lua Cheia/Nova' };
export const DIA_FRASE = 5; // sexta: a "Frase do dia" entra no lugar do narrado
export const DIA_MAPA = 0; // domingo: o "Por dentro do seu mapa" (lib/reelsMapa.js) entra no lugar do narrado
// "Cada número quando…" (dez/2026, SOCIAL_REELS_NUMEROS_SITUACOES): só a
// segunda (não a sexta, que também é "numero" na FORMATO_POR_DIA de base, mas
// hoje sempre vira Remotion) — ver lib/reelsNumerosSituacoes.js.
export const DIA_NUMEROS_SITUACOES = 1;
export const ehDiaDeNumerosSituacoes = (dataISO) => diaDaSemana(dataISO) === DIA_NUMEROS_SITUACOES;
// Reels em Remotion (dez/2026): quarta (no lugar do "Pausa o vídeo", 18 views
// de média) e sexta (no lugar do Reel da "Frase do dia", 7). O Story da frase
// às 21h continua; carta, número e narrado ficam onde estão.
export const DIAS_REMOTION = [3, 5];
export const CTA_FALADO = 'Faz o seu mapa grátis: link na bio.';
// TikTok/YouTube não têm bot de comentário, então "bio" também não é o termo
// certo (TikTok chama de "perfil"); usado só na legenda sem bot do formato
// 'carta' (ver legendaInterativa/montarLegenda em lib/social.js).
export const CTA_PERFIL = 'Faz o seu mapa grátis: link no perfil.';
// Com o bot de comentários ligado (dez/2026), a fala troca o "link na bio"
// por um pedido de comentário, um só por post: "Comenta MAPA" na pausa e na
// frase; na carta, que já pede o número, o pedido do número com o link do
// mapa (o bot responde e manda o link no direct, lib/socialComentarios.js).
export const FALA_CARTA = 'Comenta o número da sua carta: a gente responde e manda o link do seu mapa.';

// Chamadas faladas que só fazem sentido no Instagram (o bot de comentários) ou
// que dizem "link na bio": o vídeo do TikTok termina antes delas (dez/2026,
// argumentosCorteTikTok em lib/reelsVideo.js).
export const CHAMADAS_SO_INSTAGRAM = [FALA_MAPA, FALA_CARTA, CTA_FALADO];

const palavraNormal = (w) => String(w || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]/gu, '');

/**
 * Onde cortar o vídeo do TikTok: o começo da chamada falada, quando a fala
 * termina numa de `chamadas` (compara as últimas palavras do alinhamento do
 * ElevenLabs, sem maiúscula, acento nem pontuação). `fade` = o respiro entre a
 * palavra anterior e a chamada (0,1 a 0,35s), pra o fade não comer a fala.
 * Sem chamada no fim (ex.: "Salva pra ler de novo amanhã."), null: o vídeo
 * vai inteiro.
 * @param {Array<{ texto: string, ini: number, fim: number }>} palavras
 * @returns {{ ate: number, fade: number } | null}
 */
export function inicioDaChamadaFalada(palavras, chamadas = CHAMADAS_SO_INSTAGRAM) {
  if (!Array.isArray(palavras) || !palavras.length) return null;
  const fim = palavras.map((p) => palavraNormal(p.texto));
  for (const c of chamadas) {
    const tk = c.split(/\s+/).map(palavraNormal).filter(Boolean);
    if (!tk.length || tk.length >= palavras.length) continue;
    const ult = fim.slice(-tk.length);
    if (!ult.every((w, k) => w === tk[k])) continue;
    const p0 = palavras[palavras.length - tk.length];
    const antes = palavras[palavras.length - tk.length - 1];
    const fade = Math.min(0.35, Math.max(0.1, Number(p0.ini) - Number(antes.fim)));
    return { ate: Math.round(Number(p0.ini) * 1000) / 1000, fade: Math.round(fade * 1000) / 1000 };
  }
  return null;
}

export const CONTADOR_S = 3; // contagem regressiva da carta
export const FLASH_S = 0.4; // cada frase da rajada
export const N_FLASH = 8;
const ENTRADA = 0.5; // céu sozinho antes da 1ª fala
const SAIDA = 1.2; // depois da última palavra

// Tarô 1909 animado (dez/2026, SOCIAL_REELS_TAROT_1909): embaralha o baralho e
// separa em 3 montes antes da sequência de sempre (cartas subindo, virando,
// contador). Só muda o visual do formato "carta" — o sorteio do dia
// (cartasDoDia), a narração e o bot de resposta continuam exatamente iguais.
export const EMBARALHAR_S = 0.8;
export const MONTES_S = 0.6;
export const ENTRADA_1909 = EMBARALHAR_S + MONTES_S; // 1,4s a mais de céu sozinho antes da 1ª fala

const diaDaSemana = (dataISO) => new Date(`${dataISO}T12:00:00Z`).getUTCDay();
export const formatoDoDia = (dataISO) => FORMATO_POR_DIA[diaDaSemana(dataISO)];
/**
 * O formato do Reels no dia, com as chaves: `lua` = 'lua' se já vier resolvido
 * por quem chama (overlay — Lua Cheia/Nova de verdade, e não está numa
 * quarta/sexta protegida pela série do Remotion; ver `luaDeHojeAssumeOReels`
 * em lib/reelsLua.js, que não é importado aqui de propósito pra não criar
 * ciclo de import — quem chama já resolve o booleano antes); quarta e sexta =
 * 'remotion' se o Remotion estiver ligado; sexta = 'frase' se a frase do dia
 * estiver; domingo = 'mapa' se o "Por dentro do seu mapa" estiver. A Lua tem
 * prioridade sobre tudo — é o único overlay que pode assumir até um dia de
 * Remotion (fora da janela protegida das séries).
 */
export function formatoDoReel(dataISO, { frase = false, mapa = false, remotion = false, lua = false } = {}) {
  const dia = diaDaSemana(dataISO);
  if (lua) return 'lua';
  if (remotion && DIAS_REMOTION.includes(dia)) return 'remotion';
  if (mapa && dia === DIA_MAPA) return 'mapa';
  if (frase && dia === DIA_FRASE) return 'frase';
  return formatoDoDia(dataISO);
}

// ── Sorteio determinístico pela data ───────────────────────────────────────
export function semente(texto) {
  let h = 2166136261;
  for (const c of String(texto)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return h;
}
function aleatorio(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function embaralhar(lista, seed) {
  const r = aleatorio(seed);
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ── Números por extenso (o que a voz fala) ─────────────────────────────────
const UNIDADES = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
export function porExtenso(n) {
  if (n < 20) return UNIDADES[n];
  const dez = { 2: 'vinte', 3: 'trinta' }[Math.floor(n / 10)];
  return n % 10 ? `${dez} e ${UNIDADES[n % 10]}` : dez;
}
const maiuscula = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const ROMANOS = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI'];

/** 1ª frase de um texto. */
const primeiraFrase = (t) => String(t || '').split(/(?<=[.!?])\s+/)[0].trim();
/** "autonomia, liderança e impulso de começo" → "autonomia e liderança". */
export function essenciaCurta(essencia) {
  const itens = String(essencia || '').split(/,\s*|\s+e\s+/).map((s) => s.trim()).filter(Boolean);
  return itens.length >= 2 ? `${itens[0]} e ${itens[1]}` : itens[0] || '';
}

// ── Dados de cada formato ──────────────────────────────────────────────────

/** As 3 cartas do dia (diferentes), na ordem 1, 2, 3. */
export function cartasDoDia(dataISO, arcanos) {
  return embaralhar(arcanos, semente(`carta:${dataISO}`)).slice(0, 3).map((c, k) => ({
    posicao: k + 1,
    id: c.id,
    nome: c.nome,
    romano: ROMANOS[c.id] ?? String(c.id),
    palavras: (c.palavrasChave || []).slice(0, 2),
    frase: primeiraFrase(c.significado),
    significado: c.significado,
  }));
}

/** 8 práticas do dia: uma de cada tema do Seu Dia primeiro, depois o resto. */
export function praticasDoDia(dataISO, temasSeuDia, n = N_FLASH) {
  const temas = embaralhar(Object.keys(temasSeuDia).sort(), semente(`pausa:${dataISO}`));
  const porTema = temas.map((t) => embaralhar(temasSeuDia[t].faca || [], semente(`pausa:${dataISO}:${t}`)));
  const out = [];
  for (let rodada = 0; out.length < n && rodada < 5; rodada++) {
    for (const lista of porTema) if (lista[rodada] && out.length < n) out.push(lista[rodada]);
  }
  return out;
}

const EXEMPLOS = [28, 29, 19, 25, 13, 16, 31, 27, 14, 22, 17, 23];
/** Reduz somando os algarismos até sobrar 1 dígito: [[28,10],[10,1]] (passos). */
export function reduzirDia(dia) {
  const passos = [];
  let n = dia;
  while (n > 9) {
    const soma = String(n).split('').reduce((s, d) => s + Number(d), 0);
    passos.push([n, soma]);
    n = soma;
  }
  return { numero: n, passos };
}
export const exemploDoDia = (dataISO) => EXEMPLOS[semente(`numero:${dataISO}`) % EXEMPLOS.length];

/** Os 9 números com a frase curta (essência) e a força (pra resposta do bot). */
export function numerosDoSite(numeroProfundo) {
  return Array.from({ length: 9 }, (_, i) => {
    const t = numeroProfundo[String(i + 1)];
    return { numero: i + 1, curta: essenciaCurta(t.essencia), essencia: t.essencia, forca: t.forca };
  });
}

// ── Roteiros (texto falado + o que aparece na tela) ────────────────────────

const GANCHOS_CARTA = ['Hoje uma dessas três cartas é pra você.', 'Uma dessas três cartas tem o recado de hoje.', 'Uma dessas três cartas fala com você hoje.'];
const GANCHOS_NUMERO = ['Acha o seu número em cinco segundos.', 'Tem um número que é seu desde o dia em que você nasceu.'];

/**
 * Roteiro do formato no dia. `respostas` = o bot de comentários está ligado
 * (SOCIAL_RESPOSTAS): só aí a fala pede comentário com o link no direct.
 * @param {{ arcanos: object[], temasSeuDia: object, numeroProfundo: object }} fontes
 * @returns {{ formato, segmentos: Array<{ id, partes: Array<{ id, texto }>, pausaDepois: number }>, cena: object, fechamento: string }}
 */
export function roteiroInterativo(dataISO, formato, fontes, { respostas = false } = {}) {
  const k = semente(`gancho:${dataISO}`);
  if (formato === 'carta') {
    const cartas = cartasDoDia(dataISO, fontes.arcanos);
    const fecho = respostas ? FALA_CARTA : CTA_FALADO;
    return {
      formato,
      fechamento: fecho,
      cena: { cartas: cartas.map(({ posicao, id, nome, romano, palavras }) => ({ posicao, id, nome, romano, palavras })) },
      segmentos: [
        { id: 'escolha', pausaDepois: CONTADOR_S + 0.3, partes: [
          { id: 'gancho', texto: GANCHOS_CARTA[k % GANCHOS_CARTA.length] },
          { id: 'pedido', texto: 'Escolhe uma: um, dois ou três. Vai na primeira que te chamou e guarda o número.' },
        ] },
        // Só a 1ª frase de cada carta no vídeo (a leitura inteira, com
        // significado + prática + pergunta de reflexão, fica pro bot do
        // Instagram, lib/tarotReflexao.js) — o significado completo das 3
        // deixava o vídeo acima de 45s (dez/2026), passando muito dos ~35s
        // ideais pro formato.
        { id: 'revelacao', pausaDepois: 0, partes: [
          ...cartas.map((c) => ({ id: `carta${c.posicao}`, texto: `Carta ${porExtenso(c.posicao)}: ${c.nome}. ${c.frase}` })),
          { id: 'fecho', texto: fecho },
        ] },
      ],
      cartas,
    };
  }
  if (formato === 'pausa') {
    const mensagens = praticasDoDia(dataISO, fontes.temasSeuDia);
    // com o bot, "Comenta MAPA" no lugar do "Comenta qual você pegou" (que
    // ninguém responde): um pedido só, e é o que o bot atende
    const fecho = respostas ? FALA_MAPA : 'Comenta qual você pegou.';
    return {
      formato,
      fechamento: fecho,
      cena: { mensagens },
      segmentos: [
        { id: 'aviso', pausaDepois: mensagens.length * FLASH_S + 0.3, partes: [
          { id: 'gancho', texto: `Vou passar ${porExtenso(mensagens.length)} frases bem rápido.` },
          { id: 'pedido', texto: 'Pausa o vídeo na que te chamar. Pausa agora!' },
        ] },
        { id: 'explica', pausaDepois: 0, partes: [
          { id: 'explica', texto: 'Cada frase é uma prática pra hoje, tirada do Seu Dia. A que você pegou é a sua: faz antes de dormir.' },
          { id: 'fecho', texto: fecho },
        ] },
      ],
    };
  }
  if (formato === 'numero') {
    const dia = exemploDoDia(dataISO);
    const { numero, passos } = reduzirDia(dia);
    const numeros = numerosDoSite(fontes.numeroProfundo);
    const passoTexto = ([de, soma]) => `${maiuscula(String(de).split('').map((d) => porExtenso(Number(d))).join(' mais '))}, ${porExtenso(soma)}.`;
    return {
      formato,
      fechamento: 'Comenta o seu número.',
      cena: { exemplo: { dia, numero, passos }, numeros: numeros.map(({ numero: n, curta }) => ({ numero: n, curta })) },
      segmentos: [
        { id: 'numero', pausaDepois: 0, partes: [
          { id: 'gancho', texto: GANCHOS_NUMERO[k % GANCHOS_NUMERO.length] },
          { id: 'regra', texto: 'Pega o dia em que você nasceu e soma os algarismos até sobrar um só.' },
          { id: 'ex_dia', texto: `Exemplo: dia ${porExtenso(dia)}.` },
          ...passos.map((p, i) => ({ id: `ex_passo${i + 1}`, texto: passoTexto(p) })),
          { id: 'lista', texto: 'Agora vê o que o seu diz.' },
          ...numeros.map((x) => ({ id: `n${x.numero}`, texto: `${maiuscula(porExtenso(x.numero))}: ${x.curta}.` })),
          { id: 'fecho', texto: 'Comenta o seu número.' },
        ] },
      ],
    };
  }
  if (formato === 'frase') {
    const f = fontes.fraseDoDia?.(dataISO);
    if (!f) throw new Error('nenhuma frase verificada em lib/frases.js');
    const fecho = respostas ? FALA_MAPA : CTA_FALADO;
    return {
      formato,
      fechamento: fecho,
      cena: { id: f.id, frase: f.frase, credito: fontes.creditoDaFrase(f), hoje: f.hoje },
      segmentos: [
        { id: 'frase', pausaDepois: 0.8, partes: [
          { id: 'frase', texto: f.frase },
          { id: 'credito', texto: fontes.creditoFalado(f) },
        ] },
        { id: 'hoje', pausaDepois: 0, partes: [
          { id: 'hoje', texto: f.hoje },
          { id: 'fecho', texto: fecho },
        ] },
      ],
    };
  }
  throw new Error(`formato interativo desconhecido: ${formato}`);
}

/** Texto falado de um segmento (o que vai pro ElevenLabs). */
export const textoDoSegmento = (seg) => seg.partes.map((p) => p.texto).join(' ');
/** Texto falado do roteiro inteiro (conta de caracteres e de palavras). */
export const textoDoRoteiro = (r) => r.segmentos.map(textoDoSegmento).join(' ');

// ── Linha do tempo (depois da narração) ────────────────────────────────────

/**
 * Junta os segmentos narrados numa linha do tempo só.
 * @param {object} roteiro  roteiroInterativo(...)
 * @param {Array<{ id: string, palavras: Array<{ texto, ini, fim }> }>} narrados  na ordem dos segmentos
 * @returns {{ duracao: number, vozes: Array<{ id, inicio }>, palavras: Array<{ texto, ini, fim }>, marcas: Record<string, number>, eventos: object }}
 */
export function linhaDoTempo(roteiro, narrados) {
  let t = ENTRADA;
  const vozes = [];
  const palavras = [];
  const marcas = {};
  const fins = {};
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
    fins[seg.id] = fimFala;
    t = fimFala + seg.pausaDepois;
  });
  const fimFala = palavras.length ? palavras[palavras.length - 1].fim : t;
  const duracao = Math.ceil((fimFala + SAIDA) * 30) / 30;

  const eventos = {};
  if (roteiro.formato === 'carta') {
    const ini = fins.escolha + 0.15;
    eventos.contador = { ini, fim: ini + CONTADOR_S };
    eventos.revelar = [1, 2, 3].map((p) => marcas[`carta${p}`]);
    // quando a voz diz "um", "dois", "três" no pedido: a carta acende junto
    const limpa = (w) => w.texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');
    eventos.apontar = ['um', 'dois', 'tres'].map((w) => palavras.find((p) => p.ini >= marcas.pedido && limpa(p) === w)?.ini ?? null);
  } else if (roteiro.formato === 'pausa') {
    eventos.rajada = { ini: fins.aviso + 0.15, passo: FLASH_S, n: roteiro.cena.mensagens.length };
  } else if (roteiro.formato === 'frase') {
    eventos.credito = marcas.credito;
    eventos.hoje = marcas.hoje;
    eventos.fecho = marcas.fecho;
    eventos.palavrasFrase = contarPalavras(roteiro.cena.frase);
  } else if (roteiro.formato === 'numero') {
    eventos.exemplo = ['ex_dia', ...roteiro.cena.exemplo.passos.map((_, i) => `ex_passo${i + 1}`)].map((id) => marcas[id]);
    eventos.lista = marcas.lista;
    eventos.numeros = Array.from({ length: 9 }, (_, i) => marcas[`n${i + 1}`]);
  }
  return { duracao, vozes, palavras, marcas, eventos };
}

// ── O que a tela mostra no instante t ──────────────────────────────────────

const limita = (x) => Math.min(1, Math.max(0, x));
export const VIRADA_S = 0.6; // a carta gira em 0,6s

/**
 * Tarô 1909: embaralha (0 a EMBARALHAR_S) e separa em 3 montes (até
 * ENTRADA_1909), puro em t — sem depender de nenhuma marca da narração, já
 * que acontece antes da voz começar. `progresso` é local à fase.
 * @returns {{ fase: 'embaralha'|'montes'|null, progresso: number }} null depois de ENTRADA_1909 (a cena de sempre assume)
 */
export function cenaEmbaralho(t) {
  if (t < EMBARALHAR_S) return { fase: 'embaralha', progresso: limita(t / EMBARALHAR_S) };
  if (t < ENTRADA_1909) return { fase: 'montes', progresso: limita((t - EMBARALHAR_S) / MONTES_S) };
  return { fase: null, progresso: 1 };
}

// ── Deslocar a linha do tempo (Tarô 1909) ──────────────────────────────────
// A linha guardada (garantirInterativo → social_reels_interativos) continua
// CANÔNICA, sem o embaralhar: é ela que o formato "carta" de sempre usa (o
// fallback, se a captura/imagem do 1909 falhar, tem que servir do mesmo
// jeito). Quem monta o vídeo do 1909 desloca uma CÓPIA em ENTRADA_1909
// segundos (duração, marcas de evento, palavras da legenda e o início de cada
// voz) — nunca a linha guardada. Com isso, `cenaCarta`/`Legenda`/o áudio
// continuam lendo o `t` bruto do quadro (sem o cliente ter que recalcular
// nada); só a animação de embaralhar (puramente em `t`, `cenaEmbaralho`) e a
// entrada clássica das cartas (as constantes 0.1/0.16*k de `CenaCarta`, que
// nunca foram marca de narração) precisam saber do deslocamento.

/** Só o formato "carta" tem esse deslocamento (os outros ficam como estão). */
export function deslocarEventosCarta(eventos, seg) {
  return {
    ...eventos,
    contador: { ini: eventos.contador.ini + seg, fim: eventos.contador.fim + seg },
    revelar: eventos.revelar.map((m) => m + seg),
    apontar: (eventos.apontar || []).map((m) => (m == null ? null : m + seg)),
  };
}
export const deslocarPalavras = (palavras, seg) => palavras.map((p) => ({ ...p, ini: p.ini + seg, fim: p.fim + seg }));
export const deslocarVozes = (vozes, seg) => vozes.map((v) => ({ ...v, inicio: v.inicio + seg }));
/**
 * Linha pronta pra filmar/assistir o Tarô 1909: a mesma linha canônica
 * (`linha`, de `linhaDoTempo`/`social_reels_interativos`, formato "carta"),
 * com ENTRADA_1909 a mais de céu sozinho na frente.
 */
export function deslocarLinhaCarta1909(linha) {
  return {
    ...linha,
    duracao: Math.round((linha.duracao + ENTRADA_1909) * 1000) / 1000,
    palavras: deslocarPalavras(linha.palavras, ENTRADA_1909),
    vozes: deslocarVozes(linha.vozes, ENTRADA_1909),
    eventos: deslocarEventosCarta(linha.eventos, ENTRADA_1909),
  };
}

/** Ângulo de cada carta (0 = de costas, 180 = de frente) e o contador. */
export function cenaCarta(eventos, t) {
  const angulos = eventos.revelar.map((r) => Math.round(180 * limita((t - r) / VIRADA_S) * 100) / 100);
  const c = eventos.contador;
  const contando = t >= c.ini && t < c.fim;
  return {
    angulos,
    contador: contando ? Math.ceil(c.fim - t) : null, // 3, 2, 1
    progresso: contando ? limita((t - c.ini) / (c.fim - c.ini)) : t >= c.fim ? 1 : 0,
  };
}

/** Frase da rajada no instante t (índice), ou -1 fora dela. */
export function cenaPausa(eventos, t) {
  const r = eventos.rajada;
  if (t < r.ini || t >= r.ini + r.passo * r.n) return -1;
  return Math.min(r.n - 1, Math.floor((t - r.ini) / r.passo));
}

/** Quantos passos do exemplo já apareceram e qual número está aceso (1–9, 0 antes da lista). */
export function cenaNumero(eventos, t) {
  const passosVisiveis = eventos.exemplo.filter((m) => t >= m).length;
  let aceso = 0;
  eventos.numeros.forEach((m, i) => { if (t >= m) aceso = i + 1; });
  return { passosVisiveis, listaVisivel: t >= eventos.lista, aceso };
}

/** Frase do dia: crédito aparece quando a voz diz o autor; depois a frase sobe e entra o "Pra hoje". */
export function cenaFrase(eventos, t) {
  return {
    credito: limita((t - eventos.credito) / 0.4),
    hoje: limita((t - eventos.hoje + 0.35) / 0.6), // começa a subir um pouco antes da voz
    fecho: limita((t - eventos.fecho) / 0.4),
  };
}

// ── Legenda do post ────────────────────────────────────────────────────────

// Hashtags do formato (dez/2026): 3 a 5, sempre do assunto do vídeo, sem bloco
// genérico. As fixas entram sempre; o resto roda pelo conteúdo do dia (as
// cartas, as práticas, a frase), então dois dias seguidos não saem iguais.
const TAGS_INTERATIVO = {
  carta: { fixas: ['#tarot', '#escolhaumacarta'], rodizio: ['#tarotdodia', '#arcanosmaiores', '#cartadodia', '#autoconhecimento'] },
  pausa: { fixas: ['#pausaovideo'], rodizio: ['#energiadodia', '#autoconhecimento', '#praticadodia', '#seudia'] },
  frase: { fixas: ['#frasedodia'], rodizio: ['#reflexao', '#filosofia', '#autoconhecimento', '#frases'] },
  numero: { fixas: ['#numerologia', '#numerodevida'], rodizio: ['#caminhodevida', '#numerododia', '#autoconhecimento', '#numeros'] },
};
export function hashtagsDoInterativo(r) {
  const t = TAGS_INTERATIVO[r.formato] || TAGS_INTERATIVO.carta;
  const k = semente(`tags:${r.formato}:${JSON.stringify(r.cena || {}).slice(0, 400)}`);
  const rodizio = t.rodizio.map((_, i) => t.rodizio[(i + k) % t.rodizio.length]);
  return [...t.fixas, ...rodizio].slice(0, 3 + (k % 3));
}

// A frase do tema que abre a chamada final ("<frase> Comenta MAPA que a gente
// te manda o link.", ou "<frase> Link na bio." sem o bot; ver ctaDaLegenda em
// lib/social.js).
export const CHAMADA_INTERATIVO = {
  carta: 'Quer ver o que mais fala de você? O mapa grátis junta número, signo, anjo e Kin, pela sua data.',
  pausa: 'Quer o tema do seu dia pela sua data? Começa pelo mapa grátis.',
  frase: 'Quer ver o que o seu mapa diz sobre você? Ele é grátis e sai pela sua data.',
  numero: 'Esse é o número do dia em que você nasceu. Quer o da data inteira, o número de vida? Ele sai no mapa grátis.',
};

const LEGENDAS = {
  // comBot = a rede tem bot de comentário pra responder (só o Instagram).
  // Sem bot (TikTok, YouTube): sem pedir comentário, CTA "link no perfil"
  // (nunca "bio" — não é o termo certo fora do Instagram).
  carta: (r, { respostas = false, comBot = true } = {}) => (comBot
    ? {
        gancho: 'Escolhe uma carta: 1, 2 ou 3.',
        texto: [
          'Vai na primeira que te chamou, antes de pensar. O significado de cada uma vem no fim do vídeo.',
          respostas
            ? 'Comenta o número da sua carta que a gente te manda a pergunta de reflexão dela.'
            : 'Comenta o número da sua carta.',
        ],
        hashtags: hashtagsDoInterativo(r),
        chamada: CHAMADA_INTERATIVO.carta,
        pedeComentario: true,
      }
    : {
        gancho: 'Escolhe uma carta: 1, 2 ou 3.',
        texto: [
          'Vai na primeira que te chamou, antes de pensar. O significado de cada uma vem no fim do vídeo.',
        ],
        hashtags: hashtagsDoInterativo(r),
        cta: CTA_PERFIL,
      }),
  // com o bot, o pedido é o "Comenta MAPA" da chamada (um só por post)
  pausa: (r, { respostas = false } = {}) => ({
    gancho: 'Pausa o vídeo na frase que te chamar.',
    texto: respostas
      ? [`São ${r.cena.mensagens.length} práticas pra hoje, tiradas do Seu Dia.`, 'A que você pegou é a sua: faz antes de dormir.']
      : [`São ${r.cena.mensagens.length} práticas pra hoje, tiradas do Seu Dia. A que você pegou é a sua: faz antes de dormir.`, 'Comenta qual você pegou.'],
    hashtags: hashtagsDoInterativo(r),
    chamada: CHAMADA_INTERATIVO.pausa,
  }),
  frase: (r) => ({
    gancho: `“${r.cena.frase}”`,
    texto: [r.cena.credito, r.cena.hoje],
    hashtags: hashtagsDoInterativo(r),
    chamada: CHAMADA_INTERATIVO.frase,
  }),
  numero: (r, { respostas = false } = {}) => {
    const { dia, numero, passos } = r.cena.exemplo;
    const conta = passos.map(([de, soma]) => `${String(de).split('').join(' + ')} = ${soma}`).join(' → ');
    return {
      gancho: 'Acha o seu número em 5 segundos.',
      texto: [
        `Soma os algarismos do dia em que você nasceu até sobrar um só. Exemplo, dia ${dia}: ${conta}. Número ${numero}.`,
        respostas ? 'Comenta o seu número que a gente te responde o que ele diz.' : 'Comenta o seu número.',
      ],
      hashtags: hashtagsDoInterativo(r),
      chamada: CHAMADA_INTERATIVO.numero,
      pedeComentario: true,
    };
  },
};

/**
 * Legenda do Reels interativo ({ gancho, texto[], hashtags[], chamada, cta?,
 * pedeComentario? }, o formato de montarLegenda, que fecha com a frase do tema
 * + "Comenta MAPA", ou, na carta e no número, que já pedem um comentário, o
 * aviso de que o link vai no direct junto com a resposta (`pedeComentario`),
 * ou `cta`, quando presente; e as hashtags do formato). `respostas` = o bot de comentários está
 * ligado (SOCIAL_RESPOSTAS): só aí a legenda diz que a gente responde.
 * `comBot` = a rede de destino tem bot de comentário (só o Instagram; usado
 * só pelo formato 'carta' — as outras redes pulam os demais formatos).
 */
export const legendaInterativa = (roteiro, { respostas = false, comBot = true } = {}) =>
  LEGENDAS[roteiro.formato](roteiro, { respostas, comBot });
