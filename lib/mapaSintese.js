// lib/mapaSintese.js — todos os sistemas de uma pessoa juntos + a síntese
// cruzada (onde eles concordam e onde puxam pra lados opostos).
//
// Usado pela faixa "Você também é…" (app/components/VoceTambem.js) e pela aba
// "Meu Mapa" do Seu Dia. Puro (sem window): roda no browser e nos testes.
//
// Cada sistema vota em 1–2 temas (tabelas abaixo, escolhidas pelo significado
// tradicional de cada signo/número/elemento/selo/anjo). Tema com 2+ votos =
// "o que seu mapa repete". Tensão = par de temas opostos que aparecem juntos.
// `eu` = a mesma ideia em primeira pessoa, curta (card do story).

import { calcularSigno, calcularNumeroVida, calcularSignoSolar } from './calculos.js';
import { utcOffsetHoras } from './sky.js';
import { calcularBazi, TRONCOS, RAMOS, ELEMENTOS } from './bazi.js';
import { calcularAnjos, dadosDoAnjo } from './anjos.js';
import { TEXTO_ANJO } from './anjosTextos.js';
import { calcularKin } from './kin.js';
import { TEXTO_SELO } from './kinTextos.js';

// Sem "você veio pra"/"eu vim pra" (dez/2026, regra da marca estendida do
// social pro resultado e pro Manual — ver CLAUDE.md, lib/socialEditorial.js
// CERTEZA_SOCIAL): a frase descreve o padrão, não promete destino.
export const TEMAS = {
  construir: { nome: 'Construir', frase: 'Você constrói coisas que duram: estrutura, constância e resultado concreto.', eu: 'Eu construo coisas que duram.' },
  criar: { nome: 'Criar', frase: 'Você cria e se expressa: ideias, beleza, coisas que ainda não existiam.', eu: 'Eu crio o que ainda não existe.' },
  cuidar: { nome: 'Cuidar', frase: 'Você cuida: nutre pessoas, projetos e vínculos.', eu: 'Eu cuido de gente, de projetos e de vínculos.' },
  liderar: { nome: 'Liderar', frase: 'Você lidera: abre caminho, decide e vai na frente.', eu: 'Eu abro caminho e vou na frente.' },
  saber: { nome: 'Saber', frase: 'Você entende as coisas a fundo e ensina o que aprendeu.', eu: 'Eu entendo as coisas a fundo.' },
  intuir: { nome: 'Intuir', frase: 'Você se guia pela intuição: sente antes de saber, e costuma acertar.', eu: 'Eu sinto antes de saber, e costumo acertar.' },
  transformar: { nome: 'Transformar', frase: 'Você transforma: renasce, muda e faz os outros mudarem.', eu: 'Eu mudo, e faço mudar.' },
  conectar: { nome: 'Conectar', frase: 'Você conecta: pessoas, ideias e mundos diferentes.', eu: 'Eu ligo pessoas e mundos diferentes.' },
  liberdade: { nome: 'Liberdade', frase: 'Você explora: movimento, horizonte e independência.', eu: 'Eu exploro: movimento e horizonte.' },
  ordem: { nome: 'Verdade e ordem', frase: 'Você põe ordem no caos e defende o que é justo.', eu: 'Eu ponho ordem no caos.' },
};

// Exportado pro Reels "Signo × Número" (lib/reelsRemotion.js, dez/2026): só
// expõe a tabela que já existia, sem mudar nada do que ela calcula aqui.
export const TEMA_SIGNO = {
  'Áries': ['liderar', 'liberdade'], 'Touro': ['construir', 'cuidar'], 'Gêmeos': ['conectar', 'saber'],
  'Câncer': ['cuidar', 'intuir'], 'Leão': ['liderar', 'criar'], 'Virgem': ['construir', 'ordem'],
  'Libra': ['conectar', 'criar'], 'Escorpião': ['transformar', 'intuir'], 'Sagitário': ['liberdade', 'saber'],
  'Capricórnio': ['construir', 'liderar'], 'Aquário': ['liberdade', 'transformar'], 'Peixes': ['intuir', 'cuidar'],
};

export const TEMA_NUMERO = {
  1: ['liderar'], 2: ['conectar', 'cuidar'], 3: ['criar', 'conectar'], 4: ['construir', 'ordem'], 5: ['liberdade', 'transformar'],
  6: ['cuidar'], 7: ['saber', 'intuir'], 8: ['liderar', 'construir'], 9: ['cuidar', 'transformar'],
  11: ['intuir', 'conectar'], 22: ['construir', 'liderar'], 33: ['cuidar', 'criar'],
};

// Elemento do Day Master (índice de ELEMENTOS: Madeira, Fogo, Terra, Metal, Água).
const TEMA_ELEMENTO = [['criar', 'liberdade'], ['liderar', 'criar'], ['construir', 'cuidar'], ['ordem', 'construir'], ['intuir', 'saber']];

// Selo do Kin (código 1–20).
const TEMA_SELO = {
  1: 'cuidar', 2: 'conectar', 3: 'intuir', 4: 'construir', 5: 'transformar', 6: 'transformar', 7: 'cuidar', 8: 'criar',
  9: 'intuir', 10: 'cuidar', 11: 'criar', 12: 'saber', 13: 'liberdade', 14: 'intuir', 15: 'saber', 16: 'liderar',
  17: 'intuir', 18: 'ordem', 19: 'transformar', 20: 'liderar',
};

// Anjo (1–72), pelo dom de cada um em lib/anjosTextos.js.
const TEMA_ANJO = [null,
  'liderar', 'conectar', 'construir', 'liberdade', 'ordem', 'criar', 'saber', 'construir', 'cuidar', 'transformar',
  'liderar', 'intuir', 'conectar', 'ordem', 'ordem', 'liderar', 'intuir', 'ordem', 'saber', 'intuir',
  'saber', 'conectar', 'cuidar', 'cuidar', 'intuir', 'conectar', 'liberdade', 'construir', 'transformar', 'construir',
  'construir', 'ordem', 'ordem', 'ordem', 'cuidar', 'construir', 'transformar', 'intuir', 'cuidar', 'criar',
  'liderar', 'ordem', 'construir', 'liderar', 'transformar', 'intuir', 'saber', 'conectar', 'cuidar', 'conectar',
  'transformar', 'transformar', 'saber', 'construir', 'ordem', 'criar', 'liderar', 'liderar', 'saber', 'cuidar',
  'conectar', 'saber', 'conectar', 'criar', 'cuidar', 'intuir', 'transformar', 'cuidar', 'ordem', 'transformar',
  'liderar', 'transformar',
];

// Pares opostos: a ordem não importa. `frase` = a tensão (aberta pra todos);
// `conselho` = o que fazer (só pra quem tem o Manual); `texto` = os dois juntos.
export const TENSOES = [
  { a: 'liberdade', b: 'construir', frase: 'Uma parte de você quer raiz e estabilidade; outra quer estrada.', conselho: 'O equilíbrio é construir algo que te dê liberdade, não uma prisão.', eu: 'Uma parte de mim quer raiz. A outra quer estrada.' },
  { a: 'transformar', b: 'construir', frase: 'Você constrói e, de tempos em tempos, precisa derrubar pra recomeçar.', conselho: 'Derrubar e recomeçar faz parte do seu jeito de construir.', eu: 'Eu construo e, de tempos em tempos, derrubo tudo pra recomeçar.' },
  { a: 'intuir', b: 'ordem', frase: 'Sua cabeça pede lógica e regra; seu corpo sabe antes.', conselho: 'Quando os dois discordarem, decida pela intuição e use a razão pra executar.', eu: 'Minha cabeça pede lógica. Meu corpo sabe antes.' },
  { a: 'liderar', b: 'cuidar', frase: 'Você quer comandar e quer proteger. O risco é carregar todo mundo nas costas.', conselho: 'Lidere cuidando — e deixe que cuidem de você.', eu: 'Eu quero comandar e quero proteger.' },
  { a: 'conectar', b: 'saber', frase: 'Você precisa de gente e precisa de silêncio.', conselho: 'Você precisa dos dois: alterne sem culpa.', eu: 'Eu preciso de gente. E preciso de silêncio.' },
  { a: 'liberdade', b: 'cuidar', frase: 'Você quer voar e quer cuidar de quem ama.', conselho: 'Liberdade com vínculo existe — só precisa ser combinada às claras.', eu: 'Eu quero voar e quero cuidar de quem eu amo.' },
  { a: 'criar', b: 'ordem', frase: 'Sua criatividade quer bagunça; seu senso de ordem quer controle.', conselho: 'Crie primeiro, organize depois — nunca os dois ao mesmo tempo.', eu: 'Minha criatividade quer bagunça. Meu senso de ordem quer controle.' },
];
for (const t of TENSOES) t.texto = `${t.frase} ${t.conselho}`;

const SLUG_SIGNO = {
  'Áries': 'aries', 'Touro': 'touro', 'Gêmeos': 'gemeos', 'Câncer': 'cancer', 'Leão': 'leao', 'Virgem': 'virgem',
  'Libra': 'libra', 'Escorpião': 'escorpiao', 'Sagitário': 'sagitario', 'Capricórnio': 'capricornio', 'Aquário': 'aquario', 'Peixes': 'peixes',
};

/**
 * Todos os sistemas da pessoa. Cada item: { chave, sistema, valor, sub, href, temas }.
 * `temas` vazio = não vota na síntese (ex.: Céu).
 * @param {{ dataNascimento: string, hora?: string|null, cidade?: { tz?: string, lon?: number }|null }} p
 */
export function sistemasDaPessoa({ dataNascimento, hora = null, cidade = null }) {
  const [, m, d] = dataNascimento.split('-').map(Number);
  const tz = cidade?.tz || 'America/Sao_Paulo';
  const out = [];

  // Sol real (a tabela fixa erra o dia da troca de signo); offset do fuso da cidade quando há hora.
  const offsetSol = hora ? utcOffsetHoras({ data: dataNascimento, hora, tz }) : null;
  const signo = calcularSignoSolar(dataNascimento, hora, offsetSol) || calcularSigno(d, m);
  out.push({ chave: 'signos', sistema: 'Signo solar', valor: signo, sub: 'O que move você', href: `/signos/${SLUG_SIGNO[signo]}`, temas: TEMA_SIGNO[signo] || [] });

  const numero = calcularNumeroVida(dataNascimento);
  out.push({ chave: 'numerologia', sistema: 'Número de vida', valor: String(numero), sub: 'Sua missão em números', href: `/numerologia/numero-${numero}`, temas: TEMA_NUMERO[numero] || [] });

  try {
    const mapa = calcularBazi({ data: dataNascimento, hora, tz, lon: typeof cidade?.lon === 'number' ? cidade.lon : null });
    const animal = RAMOS[mapa.ano.ramo].animal;
    const elemAno = ELEMENTOS[TRONCOS[mapa.ano.tronco].elemento].nome;
    const dm = TRONCOS[mapa.diaMestre];
    out.push({
      chave: 'astrologia-chinesa', sistema: 'Astrologia chinesa', valor: `${animal} de ${elemAno}`,
      sub: `Por dentro, você é ${ELEMENTOS[dm.elemento].nome} ${dm.yang ? 'Yang' : 'Yin'}`, href: '/astrologia-chinesa',
      temas: TEMA_ELEMENTO[dm.elemento],
    });
  } catch {}

  try {
    const a = calcularAnjos({ data: dataNascimento, hora, tz });
    const g = dadosDoAnjo(a.guardiao);
    out.push({ chave: 'anjo', sistema: 'Anjo da guarda', valor: g.nome, sub: TEXTO_ANJO[g.n].dom, href: '/anjo-da-guarda', temas: [TEMA_ANJO[g.n]] });
    if (a.mente) {
      const mt = dadosDoAnjo(a.mente);
      out.push({ chave: 'anjo-mente', sistema: 'Anjo da mente', valor: mt.nome, sub: TEXTO_ANJO[mt.n].dom, href: `/anjo-da-guarda/${mt.slug}`, temas: [TEMA_ANJO[mt.n]] });
    }
  } catch {}

  try {
    const k = calcularKin({ data: dataNascimento, hora });
    out.push({
      chave: 'kin-maia', sistema: `Kin Maia ${k.kin}`, valor: k.nome, sub: TEXTO_SELO[k.selo.codigo].palavras.join(' · '),
      href: '/kin-maia', temas: [TEMA_SELO[k.selo.codigo]],
    });
  } catch {}

  out.push({ chave: 'ceu', sistema: 'Céu do nascimento', valor: 'O seu céu', sub: 'As estrelas exatas da sua hora', href: '/ceu', temas: [] });
  return out;
}

// ── Quem conta num tema (regra de nov/2026) ───────────────────────────────
// - Um voto por sistema: são 5 (signo, número, astrologia chinesa, anjo e
//   Kin). Anjo da guarda e anjo da mente são um sistema só ("anjo").
// - Signo e anjo da guarda saem os dois da posição do Sol: com o signo
//   votando, o anjo da guarda não conta de novo (nem aparece na lista). O
//   anjo da mente sai da hora e conta.
// Vale pra tudo que usa a síntese: Meu Mapa, card do story, topo do
// /resultado, seção "O que os seus sistemas repetem" do Manual e a pergunta
// da IA (lib/manualCruzado.js).

const FAMILIA = { signos: 'signo', numerologia: 'numero', 'astrologia-chinesa': 'chinesa', anjo: 'anjo', 'anjo-mente': 'anjo', 'kin-maia': 'kin' };
const ORDEM_FAMILIA = ['signo', 'numero', 'chinesa', 'anjo', 'kin'];

function contarVotos(lista) {
  const temSigno = lista.some((s) => s.chave === 'signos');
  const quem = temSigno ? lista.filter((s) => s.chave !== 'anjo') : lista;
  const familias = ORDEM_FAMILIA.filter((f) => quem.some((s) => (FAMILIA[s.chave] || s.chave) === f));
  return { quem: quem.map((s) => s.sistema), familias, votos: familias.length };
}

/**
 * Síntese cruzada.
 * @returns {{ repete: Array<{ tema: string, nome: string, frase: string, eu: string, sistemas: string[], familias: string[], votos: number }>,
 *   tensao: { a: string, b: string, nomeA: string, nomeB: string, texto: string, sistemasA: string[], sistemasB: string[] } | null,
 *   ranking: Array<{ tema: string, votos: number }> }}
 */
export function sinteseDoMapa(sistemas) {
  const porTema = {};
  for (const s of sistemas) {
    for (const t of new Set(s.temas)) {
      if (!t) continue;
      (porTema[t] ||= []).push(s);
    }
  }
  const conta = Object.fromEntries(Object.entries(porTema).map(([t, lista]) => [t, contarVotos(lista)]));
  // Empate: ordem fixa de TEMAS (estável entre visitas).
  const ordem = Object.keys(TEMAS);
  const ranking = Object.entries(conta)
    .map(([tema, c]) => ({ tema, votos: c.votos }))
    .sort((x, y) => y.votos - x.votos || ordem.indexOf(x.tema) - ordem.indexOf(y.tema));

  const repete = ranking.filter((r) => r.votos >= 2).slice(0, 2)
    .map((r) => ({ tema: r.tema, nome: TEMAS[r.tema].nome, frase: TEMAS[r.tema].frase, eu: TEMAS[r.tema].eu, sistemas: conta[r.tema].quem, familias: conta[r.tema].familias, votos: r.votos }));

  let tensao = null;
  let melhor = 0;
  for (const t of TENSOES) {
    if (!conta[t.a] || !conta[t.b]) continue;
    const peso = conta[t.a].votos + conta[t.b].votos;
    if (peso > melhor) {
      melhor = peso;
      tensao = { a: t.a, b: t.b, nomeA: TEMAS[t.a].nome, nomeB: TEMAS[t.b].nome, texto: t.texto, frase: t.frase, conselho: t.conselho, eu: t.eu, sistemasA: conta[t.a].quem, sistemasB: conta[t.b].quem };
    }
  }
  return { repete, tensao, ranking };
}

/** Nomes pra mostrar numa lista: os dois anjos viram um item ("Anjo da guarda e da mente"). */
export function nomesDosSistemas(nomes) {
  const temos = new Set(nomes);
  if (!temos.has('Anjo da guarda') || !temos.has('Anjo da mente')) return nomes;
  return nomes.filter((n) => n !== 'Anjo da mente').map((n) => (n === 'Anjo da guarda' ? 'Anjo da guarda e da mente' : n));
}

// ── Prévia do Manual na aba Meu Mapa (quem ainda não tem o Manual) ─────────
// Títulos fixos por tema/tensão, sem IA: mostram o que o Manual do seu Mapa
// traz pra ESTA pessoa. O começo do texto aparece borrado (enfeite).

const NOME_CURTO = { ordem: 'Ordem' }; // "Verdade e ordem" não cabe numa frase
const curto = (t) => NOME_CURTO[t] || TEMAS[t].nome;

// "Seu jeito de amar como alguém que …" — sem "veio pra" (ver TEMAS acima)
const AMOR_TEMA = {
  construir: 'constrói', criar: 'cria', cuidar: 'cuida', liderar: 'lidera',
  saber: 'entende tudo a fundo', intuir: 'sente antes de saber', transformar: 'transforma',
  conectar: 'conecta', liberdade: 'precisa de liberdade', ordem: 'põe ordem no caos',
};
// "Onde … te faz ganhar (e perder) dinheiro"
const DINHEIRO_TEMA = {
  construir: 'a vontade de Construir', criar: 'a Criatividade', cuidar: 'o Cuidado com os outros', liderar: 'a Liderança',
  saber: 'a sede de Saber', intuir: 'a Intuição', transformar: 'a vontade de Transformar', conectar: 'a Conexão com as pessoas',
  liberdade: 'a Liberdade', ordem: 'a busca por Ordem',
};

/**
 * Três seções do Manual com o título personalizado pelos temas da pessoa.
 * @param {ReturnType<typeof sinteseDoMapa>} sintese
 * @returns {Array<{ chave: string, titulo: string, inicio: string }>}
 */
export function previaDoManual(sintese) {
  const t1 = sintese.repete[0]?.tema || sintese.ranking[0]?.tema || 'construir';
  const t2 = sintese.repete[1]?.tema || sintese.ranking[1]?.tema || t1;
  const tensao = sintese.tensao;
  const d = DINHEIRO_TEMA[t2];
  return [
    tensao
      ? { chave: 'tensao', titulo: `Por que você se divide entre ${curto(tensao.a)} e ${curto(tensao.b)}, e como parar de escolher`,
        inicio: 'Essa divisão aparece em mais de um sistema do seu mapa, e explica por que você começa num caminho e sente falta do outro logo depois.' }
      : { chave: 'repete', titulo: `Por que seu mapa repete ${curto(t1)}, e o que fazer com isso`,
        inicio: 'Quando vários sistemas apontam pro mesmo lugar, ali está o eixo em volta do qual a sua vida gira.' },
    { chave: 'amor', titulo: `Seu jeito de amar como alguém que ${AMOR_TEMA[t1]}`,
      inicio: 'No amor, você chega com tudo e, quando sente que o outro não acompanha, faz um movimento que quase ninguém percebe.' },
    { chave: 'dinheiro', titulo: `Onde ${d} te faz ganhar (e perder) dinheiro`,
      inicio: `${d[0].toUpperCase()}${d.slice(1)} abre portas pra você no trabalho, e é a mesma coisa que faz o dinheiro escapar quando você menos espera.` },
  ];
}

// ── Destaque do /resultado (topo do Mapa grátis) ───────────────────────────
// A convergência principal (repete[0] da síntese, já com a regra do Sol) e a
// tensão, com quem votou (sistema + valor). Sem IA. Com 2 sistemas o texto
// nomeia ("Seu signo e seu número concordam"); com 3 ou mais, conta ("3 dos
// seus 5 sistemas repetem"). Nunca vêm os dois vazios (1955–2007).

const NOME_FAMILIA = {
  signo: ['seu signo', 'meu signo'], numero: ['seu número', 'meu número'], chinesa: ['sua astrologia chinesa', 'minha astrologia chinesa'],
  anjo: ['seu anjo', 'meu anjo'], kin: ['seu Kin', 'meu Kin'],
};
const rotuloDoSistema = (s) => String(s || '').replace(/^Kin Maia \d+$/, 'Kin Maia');
const maiuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const juntar = (xs) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs[xs.length - 1]}`);

/**
 * @param {ReturnType<typeof sistemasDaPessoa>} sistemas
 * @param {ReturnType<typeof sinteseDoMapa>} [sintese]
 * @returns {{ total: number,
 *   convergencia: { tema: string, nome: string, frase: string, eu: string, sistemas: number, rotulo: string, rotuloEu: string,
 *     quem: Array<{ sistema: string, valor: string }> } | null,
 *   tensao: { a: string, b: string, nomeA: string, nomeB: string, frase: string, eu: string, quemA: Array<{ sistema: string, valor: string }>, quemB: Array<{ sistema: string, valor: string }> } | null }}
 */
export function destaqueDoMapa(sistemas, sintese = sinteseDoMapa(sistemas)) {
  const porNome = Object.fromEntries(sistemas.map((s) => [s.sistema, s]));
  const quem = (nomes) => nomes.filter((n) => porNome[n]).map((n) => {
    const s = porNome[n];
    const kin = /^Kin Maia (\d+)$/.exec(s.sistema);
    // A astrologia chinesa vota pelo elemento do dia (Day Master), não pelo animal do ano.
    const valor = kin ? `${kin[1]} · ${s.valor}`
      : s.chave === 'astrologia-chinesa' ? s.sub.replace(/^Por dentro, você é /, '')
        : s.valor;
    return { sistema: rotuloDoSistema(s.sistema), valor };
  });
  const total = new Set(sistemas.filter((s) => s.temas.length && FAMILIA[s.chave]).map((s) => FAMILIA[s.chave])).size;

  const r = sintese.repete[0];
  let convergencia = null;
  if (r) {
    const n = r.votos;
    const nomes = (i) => juntar(r.familias.map((f) => NOME_FAMILIA[f][i]));
    convergencia = {
      tema: r.tema, nome: r.nome, frase: r.frase, eu: r.eu, sistemas: n,
      rotulo: n === 2 ? `${maiuscula(nomes(0))} concordam` : `${n} dos seus ${total} sistemas repetem`,
      rotuloEu: n === 2 ? `${maiuscula(nomes(1))} concordam` : `${n} dos meus ${total} sistemas repetem`,
      quem: quem(r.sistemas),
    };
  }
  const t = sintese.tensao;
  return {
    total,
    convergencia,
    tensao: t ? { a: t.a, b: t.b, nomeA: t.nomeA, nomeB: t.nomeB, frase: t.frase, eu: t.eu, quemA: quem(t.sistemasA), quemB: quem(t.sistemasB) } : null,
  };
}
