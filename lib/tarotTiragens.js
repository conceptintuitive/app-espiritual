// lib/tarotTiragens.js — tiragens de tarô (fase 2 de "transformar o /tarot no
// tarô mais completo em português, integrado ao mapa"): Sim ou não (1 carta),
// 3 cartas por tema (Amor, Trabalho e dinheiro, Você), Decisão (2 caminhos, 4
// cartas) e Relacionamento (4 cartas). Puro e client-safe (vai pro
// navegador, junto com lib/tarot.js). Sem IA.
//
// COMO O TEXTO DE CADA POSIÇÃO É MONTADO ("cada posição com texto próprio por
// carta"): cada carta tem, em lib/tarot.js, os campos `amor`/`trabalhoDinheiro`/
// `voce`/`conselho`/`sombra`/`essencia` (fase 3) além de `significado`/
// `significadoInvertido` (fase 2, usados só nas páginas de cada carta e no
// Sim ou não). `essencia` (frase curta, até 8 palavras) não tem posição
// própria — só alimenta a quintessência e o fecho da síntese (ver abaixo).
// Nenhum dos 6 campos novos começa anunciando o tema ("No amor,", "Na vida
// prática,", "Quando o assunto é..."): a pessoa já escolheu o tema no
// seletor, então o texto começa direto pelo conteúdo — achado em produção,
// dez/2026 (testado: no máximo 3 das 22 cartas por campo podem começar
// assim). Por posição:
//   situação (tema) / o que abre (Decisão) → o campo do TEMA escolhido
//     (amor/trabalhoDinheiro/voce), direto — é o que faz o tema mudar o texto
//     de verdade, não só o convite final.
//   o que pede atenção (tema) / o que pede (Decisão) → o campo `sombra`,
//     direto (correção de produção, dez/2026: antes usava `significadoInvertido`
//     dentro de uma frase de conexão — "Isto pede atenção agora: X" — com
//     previsão de evento e linguagem de saúde vazando pro texto; `sombra` é
//     escrito do zero com as mesmas regras dos outros 4 campos).
//   você / a outra pessoa / a relação (Relacionamento, sem seletor) → sempre
//     o campo `amor` (a leitura mais óbvia pra uma tiragem de relacionamento).
//   o conselho (tema e Relacionamento) → o campo `conselho`, direto (um só
//     por carta, não varia por tema).
//   a resposta (Sim ou não) → INCLINACAO_SIMNAO + significado/invertido —
//     a ÚNICA posição que ainda lê `significadoInvertido`, porque é a única
//     tiragem onde a carta sai mesmo invertida (`sortearSemRepeticao`,
//     correção de produção, dez/2026: as outras 3 tiragens não sorteiam mais
//     invertida — nenhuma posição delas lia o lado invertido pra valer, só
//     mostrava o rótulo "(invertida)" sem efeito no texto).
// O nome da posição "você" (Relacionamento, "do seu lado nessa relação") e o
// nome do campo `voce` (tema "Você", autoconhecimento) são a mesma palavra
// mas coisas diferentes: a posição "você" NUNCA lê `carta.voce` — sempre
// `carta.amor`, por isso a função abaixo trata cada posição por um branch
// explícito, nunca por um `carta[posicaoId]` genérico (que pegaria o campo
// errado nessa posição).
//
// A ÚNICA tabela com dado novo por carta é INCLINACAO_SIMNAO (Sim ou não):
// não dá pra derivar do significado se uma carta inclina mais pro "sim" ou
// pro "não" — isso é curadoria (a leitura mais citada desse uso do tarô).
// Sempre como reflexão, nunca como previsão garantida: "a carta inclina
// para", nunca "você vai" ou "vai acontecer".
//
// SÍNTESE ("O que as suas cartas dizem juntas", só nas 3 tiragens de mais de
// 1 carta — Sim ou não tira 1 carta só, não tem "juntas" pra sintetizar):
// por regras fixas, sem IA. (1) Peso: Arcanos Maiores × Menores na tiragem
// (hoje sempre 100% Maiores; a conta já lê `naipe` de cada carta, então
// funciona sozinha quando a fase 3 trouxer os Menores, que têm naipe).
// (2) Quintessência (`linhaQuintessencia`, técnica tradicional do tarô):
// soma o número de cada carta (o Louco entra como 0, igual ao `id` dele —
// mesma convenção de `lib/tarotAnoPessoal2027.js`) e reduz somando os
// dígitos até caber de 1 a 22; dar exatamente 22 aponta pro Louco (id 0,
// mesma regra de lá). O resultado é "a carta que resume a tiragem", com a
// `essencia` dela (campo novo em lib/tarot.js — frase curta, até 8 palavras,
// mesmas regras dos outros 5 campos; antes usava a 1ª frase do `significado`,
// que podia sair longa demais). Aparece em TODA tiragem de mais de 1 carta,
// sem depender de elemento — por isso nunca falta, nem quando faltar
// elemento nas outras linhas (ver item 3). (3) Elemento dominante
// (ELEMENTO_ARCANO, correspondência tradicional da Golden Dawn — mesma
// fonte da fase 4 pros signos/planetas, documentada abaixo), só com maioria
// CLARA (`elementoDominante`: pelo menos 2 cartas e mais do que qualquer
// outro elemento — correção de produção, dez/2026: um empate, ex. 1 Fogo/1
// Água/1 Terra, dizia "O Fogo domina" mesmo sem maioria nenhuma); empatado
// (inclusive 1-1-1 ou 1-1-1-1), a linha vira `linhaEquilibrio` ("os
// elementos estão equilibrados entre..."), nunca um elemento inventado. Com
// maioria clara, o que ele pede no tema (Amor/Trabalho e dinheiro/Você,
// escolhido na tiragem de 3 cartas e também na Decisão desde a fase 3;
// sempre "Amor" no Relacionamento, que não tem seletor). (4) Relação entre duas posições por
// elemento (`compararElementos`: mesmo elemento = "combinam"; mesma
// polaridade ativa/passiva, ex. Fogo×Ar = "se completam"; polaridades
// diferentes = "se desafiam", a mesma lógica de polaridade dos signos do
// zodíaco): Relacionamento compara você × a outra pessoa, Decisão compara
// Caminho A × Caminho B (pelas cartas que abrem cada um), 3 cartas liga
// situação → conselho. Carta sem elemento dos dois lados (nenhuma hoje,
// mas Arcano Menor fora do naipe clássico pode não ter — defensivo pra
// fase 3) cai pra `compararPorQuintessencia` (número reduzido de cada
// carta, mesma lógica de mesmo/completam/desafiam pela paridade
// ímpar=ativo/par=passivo) em vez de só sumir a linha. (5) Fecho retomando
// a ESSÊNCIA do conselho (não "o que a carta já mostrou", nem o texto
// inteiro do conselho — `FECHO_SINTESE.comConselho(essencia)` usa a frase
// curta direto, já pronta pra entrar depois de "Para o próximo passo:")
// ou, na Decisão, que não tem posição de conselho, a essência das duas
// cartas "pede" (`FECHO_SINTESE.decisao(essA, essB)`). Como o peso (1) e a
// quintessência (2) nunca faltam, e o fecho (5) também não (toda tiragem
// tem conselho ou os dois "pede" da Decisão), a síntese nunca sai com
// menos de 3 linhas, mesmo se elemento e relação (3-4) sumirem os dois.
//
// ELEMENTO_ARCANO / REGENTE_ARCANO: correspondência tradicional da Golden
// Dawn (a mesma citada em praticamente toda introdução a tarô e astrologia
// esotérica) — 4 Arcanos com elemento direto (O Louco=Ar, O Enforcado=Água,
// O Julgamento=Fogo, O Mundo=Terra), 12 com um signo do zodíaco (ex. A Força
// =Leão, A Justiça=Libra — pelo arquétipo da carta, não pelo número dela) e
// 6 com um planeta (O Mago=Mercúrio, A Sacerdotisa=Lua, A Imperatriz=Vênus,
// A Roda da Fortuna=Júpiter, A Torre=Marte, O Sol=Sol). O elemento de cada
// signo segue o zodíaco (Fogo: Áries/Leão/Sagitário; Terra: Touro/Virgem/
// Capricórnio; Ar: Gêmeos/Libra/Aquário; Água: Câncer/Escorpião/Peixes); o
// de cada planeta segue a associação mais citada nessa mesma tradição
// (Mercúrio=Ar, Lua=Água, Vênus=Terra, Júpiter=Fogo, Marte=Fogo, Sol=Fogo).
// REGENTE_ARCANO guarda o signo/planeta por carta pra reaproveitar na fase 4
// ("carta regida pelo signo solar ou lunar da pessoa").
//
// GUARDAR NO APARELHO (`salvarTiragemDoDia`/`lerTiragemDoDia`): só o sorteio
// cru — tipo, tema, dia e, por carta, posicaoId/id/invertida. NUNCA o texto
// nem a síntese prontos: se o texto de uma carta mudar (ex.: a reescrita da
// Justiça, dez/2026), quem já tinha tirado a carta naquele dia e recarregar
// a página não pode continuar vendo o texto velho. `cartasHidratadas(leitura)`
// recalcula tudo (nome, imagem, elemento, texto da posição) a partir do
// sorteio cru, sempre na hora de mostrar — tanto pra uma leitura recém-tirada
// quanto pra uma recarregada do localStorage. `sinteseDaLeitura` espera a
// leitura JÁ hidratada (`{ tipo, tema, cartas: cartasHidratadas(leitura) }`)
// — quem chama (app/tarot/Tiragens.js) guarda a crua e hidrata só na hora de
// montar o que vai pra tela, pra texto e síntese nunca ficarem presos ao que
// foi salvo.

import { ARCANOS_MAIORES, slugDoArcano, imagemDaCarta } from './tarot.js';
import { diaBrasilia } from './quizEtapas.js';

export const TEMAS_TIRAGEM = ['amor', 'trabalhoDinheiro', 'voce'];

export const TIRAGENS = {
  simnao: {
    titulo: 'Sim ou não',
    frase: 'Uma resposta rápida pra uma pergunta direta.',
    pergunta: 'Pense numa pergunta de sim ou não e tire uma carta.',
    posicoes: [{ id: 'inclinacao', rotulo: 'A resposta da carta' }],
  },
  tema: {
    titulo: '3 cartas',
    frase: 'A situação, o que pede atenção e o conselho, sobre amor, trabalho e dinheiro ou você.',
    pergunta: 'Escolha o tema e tire 3 cartas: a situação, o que pede atenção e o conselho.',
    temaSelecionavel: true,
    posicoes: [
      { id: 'situacao', rotulo: 'A situação' },
      { id: 'atencao', rotulo: 'O que pede atenção' },
      { id: 'conselho', rotulo: 'O conselho' },
    ],
  },
  decisao: {
    titulo: 'Decisão',
    frase: 'Dois caminhos lado a lado: o que cada um abre e o que cada um pede.',
    pergunta: 'Escolha o tema e tire 4 cartas: o que cada caminho abre e o que cada um pede.',
    temaSelecionavel: true,
    posicoes: [
      { id: 'caminho_a_abre', rotulo: 'O que abre', grupo: 'Caminho A' },
      { id: 'caminho_a_pede', rotulo: 'O que pede', grupo: 'Caminho A' },
      { id: 'caminho_b_abre', rotulo: 'O que abre', grupo: 'Caminho B' },
      { id: 'caminho_b_pede', rotulo: 'O que pede', grupo: 'Caminho B' },
    ],
  },
  relacionamento: {
    titulo: 'Relacionamento',
    frase: 'Você, a outra pessoa, a relação e o conselho.',
    pergunta: 'Pense na relação e tire 4 cartas: você, a outra pessoa, a relação e o conselho.',
    posicoes: [
      { id: 'voce', rotulo: 'Você' },
      { id: 'outra_pessoa', rotulo: 'A outra pessoa' },
      { id: 'relacao', rotulo: 'A relação' },
      { id: 'conselho', rotulo: 'O conselho' },
    ],
  },
};

/** Sim ou não, por id de ARCANOS_MAIORES: 'sim' | 'nao' | 'depende'. */
export const INCLINACAO_SIMNAO = {
  0: 'sim', 1: 'sim', 2: 'depende', 3: 'sim', 4: 'sim', 5: 'depende', 6: 'depende',
  7: 'sim', 8: 'sim', 9: 'depende', 10: 'depende', 11: 'depende', 12: 'nao', 13: 'nao',
  14: 'depende', 15: 'nao', 16: 'nao', 17: 'sim', 18: 'nao', 19: 'sim', 20: 'depende', 21: 'sim',
};

const FRASE_INCLINACAO = {
  sim: 'A carta inclina para o sim.',
  nao: 'A carta inclina para o não.',
  depende: 'A carta pede mais clareza antes de decidir.',
};

const POSICOES_AMOR_FIXO = ['voce', 'outra_pessoa', 'relacao']; // Relacionamento, sem seletor de tema
const POSICOES_TEMA = ['situacao', 'caminho_a_abre', 'caminho_b_abre']; // usam o campo do tema escolhido
const POSICOES_SOMBRA = ['atencao', 'caminho_a_pede', 'caminho_b_pede']; // usam o campo carta.sombra, direto

/**
 * Texto de uma posição, pra uma carta já sorteada (id + invertida).
 * @param {'amor'|'trabalhoDinheiro'|'voce'|null} [tema] só importa pras
 *   posições de POSICOES_TEMA (situação / o que abre); as outras ignoram.
 */
export function textoDaPosicao(cartaId, invertida, posicaoId, tema = null) {
  const carta = ARCANOS_MAIORES[cartaId];
  if (posicaoId === 'inclinacao') {
    const sig = invertida ? carta.significadoInvertido : carta.significado;
    const lean = INCLINACAO_SIMNAO[cartaId];
    return `${FRASE_INCLINACAO[lean]} ${sig}`;
  }
  if (posicaoId === 'conselho') return carta.conselho;
  if (POSICOES_AMOR_FIXO.includes(posicaoId)) return carta.amor;
  if (POSICOES_TEMA.includes(posicaoId)) return carta[tema] || carta.amor;
  if (POSICOES_SOMBRA.includes(posicaoId)) return carta.sombra;
  return carta.significado;
}

// ── Elemento tradicional de cada Arcano Maior (Golden Dawn) ─────────────────

/** id → { tipo: 'elemento'|'planeta'|'signo', nome } — pra reaproveitar na fase 4. */
export const REGENTE_ARCANO = {
  0: { tipo: 'elemento', nome: 'Ar' },
  1: { tipo: 'planeta', nome: 'Mercúrio' },
  2: { tipo: 'planeta', nome: 'Lua' },
  3: { tipo: 'planeta', nome: 'Vênus' },
  4: { tipo: 'signo', nome: 'Áries' },
  5: { tipo: 'signo', nome: 'Touro' },
  6: { tipo: 'signo', nome: 'Gêmeos' },
  7: { tipo: 'signo', nome: 'Câncer' },
  8: { tipo: 'signo', nome: 'Leão' },
  9: { tipo: 'signo', nome: 'Virgem' },
  10: { tipo: 'planeta', nome: 'Júpiter' },
  11: { tipo: 'signo', nome: 'Libra' },
  12: { tipo: 'elemento', nome: 'Água' },
  13: { tipo: 'signo', nome: 'Escorpião' },
  14: { tipo: 'signo', nome: 'Sagitário' },
  15: { tipo: 'signo', nome: 'Capricórnio' },
  16: { tipo: 'planeta', nome: 'Marte' },
  17: { tipo: 'signo', nome: 'Aquário' },
  18: { tipo: 'signo', nome: 'Peixes' },
  19: { tipo: 'planeta', nome: 'Sol' },
  20: { tipo: 'elemento', nome: 'Fogo' },
  21: { tipo: 'elemento', nome: 'Terra' },
};

/** id → 'fogo'|'agua'|'ar'|'terra', derivado de REGENTE_ARCANO. */
export const ELEMENTO_ARCANO = {
  0: 'ar', 1: 'ar', 2: 'agua', 3: 'terra', 4: 'fogo', 5: 'terra', 6: 'ar', 7: 'agua',
  8: 'fogo', 9: 'terra', 10: 'fogo', 11: 'ar', 12: 'agua', 13: 'agua', 14: 'fogo',
  15: 'terra', 16: 'fogo', 17: 'ar', 18: 'agua', 19: 'fogo', 20: 'fogo', 21: 'terra',
};

const NOME_ELEMENTO = { fogo: 'Fogo', agua: 'Água', ar: 'Ar', terra: 'Terra' };
const POLARIDADE_ELEMENTO = { fogo: 'ativo', ar: 'ativo', agua: 'passivo', terra: 'passivo' };

/** 'mesmo' | 'completam' (mesma polaridade ativa/passiva) | 'desafiam' (polaridades diferentes). */
function compararElementos(a, b) {
  if (a === b) return 'mesmo';
  return POLARIDADE_ELEMENTO[a] === POLARIDADE_ELEMENTO[b] ? 'completam' : 'desafiam';
}

/**
 * Sorteia `n` cartas distintas (sem repetir). `comInvertida` (correção de
 * produção, dez/2026: só o Sim ou não lê de verdade o lado da carta —
 * `textoDaPosicao` nas outras 3 tiragens nunca varia por `invertida`, então
 * sortear 30% de chance de "(invertida)" nelas só mostrava um rótulo sem
 * efeito no texto) liga os 30% de chance de sair invertida; sem ele, toda
 * carta sai no lado normal.
 */
function sortearSemRepeticao(n, comInvertida) {
  const ids = ARCANOS_MAIORES.map((c) => c.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids.slice(0, n).map((id) => ({ id, invertida: comInvertida && Math.random() < 0.3 }));
}

/**
 * Tira uma leitura completa: só sorteia as cartas das posições do tipo (id +
 * invertida por posição) — a forma CRUA, pronta pra guardar no aparelho.
 * Pra mostrar (texto, nome, elemento...), use `cartasHidratadas`.
 * @param {'simnao'|'tema'|'decisao'|'relacionamento'} tipo
 * @param {{ tema?: 'amor'|'trabalhoDinheiro'|'voce' }} [opcoes]
 */
export function tirarLeitura(tipo, { tema = null } = {}) {
  const config = TIRAGENS[tipo];
  if (!config) return null;
  const sorteio = sortearSemRepeticao(config.posicoes.length, tipo === 'simnao');
  const cartas = config.posicoes.map((pos, i) => ({
    posicaoId: pos.id,
    id: sorteio[i].id,
    invertida: sorteio[i].invertida,
  }));
  return { tipo, tema, dia: diaBrasilia(), cartas };
}

/**
 * "Hidrata" uma leitura crua (de `tirarLeitura` ou `lerTiragemDoDia`) com
 * tudo que o render e a síntese precisam, calculado na hora a partir de
 * lib/tarot.js — nunca lido do que foi salvo, pra uma correção de texto
 * valer até pra tiragem já tirada hoje.
 * @returns {Array<object>}
 */
export function cartasHidratadas(leitura) {
  if (!leitura) return [];
  const config = TIRAGENS[leitura.tipo];
  return leitura.cartas.map((cRaw) => {
    const pos = config.posicoes.find((p) => p.id === cRaw.posicaoId);
    const carta = ARCANOS_MAIORES[cRaw.id];
    return {
      posicaoId: cRaw.posicaoId,
      rotulo: pos?.rotulo,
      grupo: pos?.grupo || null,
      id: cRaw.id,
      nome: carta.nome,
      simbolo: carta.simbolo,
      slug: slugDoArcano(carta.nome),
      imagem: imagemDaCarta(cRaw.id),
      invertida: cRaw.invertida,
      naipe: carta.naipe ?? null, // Arcano Maior = sem naipe; Arcano Menor (fase 3) terá
      elemento: ELEMENTO_ARCANO[cRaw.id] ?? carta.elemento ?? null,
      texto: textoDaPosicao(cRaw.id, cRaw.invertida, cRaw.posicaoId, leitura.tema),
      essencia: carta.essencia,
    };
  });
}

// ── Síntese: "O que as suas cartas dizem juntas" ────────────────────────────
// Só nas tiragens de mais de 1 carta (tema, decisao, relacionamento).

export const PESO_SINTESE = {
  so_maiores: 'As {n} cartas desta tiragem são Arcanos Maiores: a tiragem fala de uma questão grande da sua vida.',
  maioria_maiores: 'A maior parte das cartas desta tiragem são Arcanos Maiores: a tiragem fala de uma questão grande da sua vida.',
  equilibrado: 'Entre Arcanos Maiores e Menores, esta tiragem junta uma questão grande da vida com os detalhes do dia a dia.',
  maioria_menores: 'A maior parte das cartas desta tiragem são Arcanos Menores: a tiragem fala do dia a dia da sua vida.',
  so_menores: 'As {n} cartas desta tiragem são Arcanos Menores: a tiragem fala do dia a dia da sua vida.',
};

export const ELEMENTO_SINTESE = {
  fogo: {
    amor: 'O Fogo domina esta tiragem: no amor, o tema pede iniciativa, dizer o que sente e dar o primeiro passo.',
    trabalhoDinheiro: 'O Fogo domina esta tiragem: no trabalho e no dinheiro, o tema pede ação concreta, sair do planejamento parado e seguir em frente.',
    voce: 'O Fogo domina esta tiragem: por dentro, o tema pede decidir e agir, sem ficar só pensando.',
    generico: 'O Fogo domina esta tiragem: o tema pede ação e iniciativa, sair do planejamento parado e seguir em frente.',
  },
  agua: {
    amor: 'A Água domina esta tiragem: no amor, o tema pede escuta e sensibilidade, com tempo pra sentir antes de responder.',
    trabalhoDinheiro: 'A Água domina esta tiragem: no trabalho e no dinheiro, o tema pede intuição e paciência com o tempo das coisas.',
    voce: 'A Água domina esta tiragem: por dentro, o tema pede espaço pra sentir antes de decidir.',
    generico: 'A Água domina esta tiragem: o tema pede sensibilidade e tempo pra sentir antes de agir.',
  },
  ar: {
    amor: 'O Ar domina esta tiragem: no amor, o tema pede clareza na comunicação, dizer o que está pensando de verdade.',
    trabalhoDinheiro: 'O Ar domina esta tiragem: no trabalho e no dinheiro, o tema pede organizar as ideias antes do próximo passo.',
    voce: 'O Ar domina esta tiragem: por dentro, o tema pede clareza mental, colocar os pensamentos em ordem.',
    generico: 'O Ar domina esta tiragem: o tema pede clareza de pensamento antes do próximo passo.',
  },
  terra: {
    amor: 'A Terra domina esta tiragem: no amor, o tema pede constância: construir aos poucos, sem esperar um salto.',
    trabalhoDinheiro: 'A Terra domina esta tiragem: no trabalho e no dinheiro, o tema pede método e paciência com o processo.',
    voce: 'A Terra domina esta tiragem: por dentro, o tema pede estabilidade, um passo de cada vez.',
    generico: 'A Terra domina esta tiragem: o tema pede constância e um passo de cada vez.',
  },
};

export const RELACAO_SINTESE = {
  relacionamento: {
    mesmo: (el) => `Você e a outra pessoa saem no mesmo elemento (${el}): um jeito parecido de lidar com a situação.`,
    completam: (a, b) => `O seu elemento (${a}) e o da outra pessoa (${b}) se completam: jeitos diferentes que podem se equilibrar.`,
    desafiam: (a, b) => `O seu elemento (${a}) e o da outra pessoa (${b}) se desafiam: jeitos bem diferentes de lidar com a mesma situação.`,
  },
  decisao: {
    mesmo: (el) => `Os dois caminhos saem no mesmo elemento (${el}): a diferença entre eles está mais no destino do que no tipo de energia que pedem.`,
    completam: (a, b) => `O Caminho A é de ${a} e o Caminho B é de ${b}: energias que se completam, cada uma com um jeito próprio de sustentar a escolha.`,
    desafiam: (a, b) => `O Caminho A é de ${a} e o Caminho B é de ${b}: energias que se desafiam, vale sentir qual delas já é mais familiar agora.`,
  },
  tema: {
    mesmo: (el) => `A situação e o conselho saem no mesmo elemento (${el}): o caminho sugerido já está na mesma linha de energia da situação atual.`,
    completam: (a, b) => `A situação é de ${a} e o conselho é de ${b}: o conselho traz um tipo de energia que completa o que a situação já tem.`,
    desafiam: (a, b) => `A situação é de ${a} e o conselho é de ${b}: o conselho pede um tipo de energia diferente do que a situação está trazendo agora.`,
  },
};

// Reserva pra quando falta elemento dos dois lados (nenhuma carta hoje cai
// nisso; defensivo pra quando a fase 3 trouxer Arcano Menor fora do naipe
// clássico): a mesma comparação, mas pelo número reduzido de cada carta
// (`compararPorQuintessencia`) em vez do elemento.
export const RELACAO_SINTESE_NUMERO = {
  relacionamento: {
    mesmo: (n) => `Você e a outra pessoa saem no mesmo número (${n}): um jeito parecido de lidar com a situação.`,
    completam: (a, b) => `O seu número (${a}) e o da outra pessoa (${b}) se completam: jeitos diferentes que podem se equilibrar.`,
    desafiam: (a, b) => `O seu número (${a}) e o da outra pessoa (${b}) se desafiam: jeitos bem diferentes de lidar com a mesma situação.`,
  },
  decisao: {
    mesmo: (n) => `Os dois caminhos saem no mesmo número (${n}): a diferença entre eles está mais no destino do que no tipo de energia que pedem.`,
    completam: (a, b) => `O Caminho A reduz a ${a} e o Caminho B reduz a ${b}: energias que se completam, cada uma com um jeito próprio de sustentar a escolha.`,
    desafiam: (a, b) => `O Caminho A reduz a ${a} e o Caminho B reduz a ${b}: energias que se desafiam, vale sentir qual delas já é mais familiar agora.`,
  },
  tema: {
    mesmo: (n) => `A situação e o conselho saem no mesmo número (${n}): o caminho sugerido já está na mesma linha de energia da situação atual.`,
    completam: (a, b) => `A situação reduz a ${a} e o conselho reduz a ${b}: o conselho traz um tipo de energia que completa o que a situação já tem.`,
    desafiam: (a, b) => `A situação reduz a ${a} e o conselho reduz a ${b}: o conselho pede um tipo de energia diferente do que a situação está trazendo agora.`,
  },
};

/** Depois de ":" ou "," no meio da frase, minúscula — a essência é escrita como frase solta (maiúscula, com ponto), mas aqui entra como continuação. */
function comoClausula(essencia) {
  const semPonto = essencia.endsWith('.') ? essencia.slice(0, -1) : essencia;
  return semPonto.charAt(0).toLowerCase() + semPonto.slice(1);
}

export const FECHO_SINTESE = {
  comConselho: (essencia) => `Para o próximo passo: ${comoClausula(essencia)}.`,
  // Nomeia os dois caminhos. A essência é escrita como oração independente
  // (sujeito + verbo próprios, ex. "Buscar o equilíbrio é o que falta"), então
  // não cabe como objeto de um verbo ("o Caminho A pede X") — "no Caminho A,"
  // só localiza a oração, sem forçar concordância.
  decisao: (essenciaA, essenciaB) => `Para decidir: no Caminho A, ${comoClausula(essenciaA)}; no Caminho B, ${comoClausula(essenciaB)}.`,
};

const LINHA_RESERVA_SINTESE = 'Olhando pra todas as cartas juntas, cada posição soma ao conjunto: vale reler cada uma com esse conjunto em mente.';

const PARES_RELACAO = {
  tema: ['situacao', 'conselho'],
  relacionamento: ['voce', 'outra_pessoa'],
  decisao: ['caminho_a_abre', 'caminho_b_abre'],
};

function linhaPeso(cartas) {
  const menores = cartas.filter((c) => c.naipe != null).length;
  const maiores = cartas.length - menores;
  let chave;
  if (menores === 0) chave = 'so_maiores';
  else if (maiores === 0) chave = 'so_menores';
  else if (maiores > menores) chave = 'maioria_maiores';
  else if (menores > maiores) chave = 'maioria_menores';
  else chave = 'equilibrado';
  return PESO_SINTESE[chave].replace('{n}', String(cartas.length));
}

// ── Quintessência: a carta que resume a tiragem ─────────────────────────────
// Técnica tradicional do tarô: soma o número de cada carta e reduz até caber
// de 1 a 22 (a faixa dos Arcanos Maiores), somando os dígitos quantas vezes
// for preciso. O Louco entra na soma como 0 (mesmo valor do `id` dele); se a
// soma reduzida der exatamente 22, a regra é a mesma do Ano Pessoal 2027
// (lib/tarotAnoPessoal2027.js): aponta pro Louco (id 0), não pra uma 23ª
// carta que não existe.

function somaDigitos(n) {
  return String(n).split('').reduce((s, d) => s + Number(d), 0);
}

/** Reduz `soma` até 1–22; 22 vira 0 (O Louco), mesma regra do Ano Pessoal 2027. */
export function reduzParaArcano(soma) {
  let n = soma;
  while (n > 22) n = somaDigitos(n);
  return n === 22 ? 0 : n;
}

/** A carta que resume a tiragem (soma o id de cada carta e reduz). */
function cartaQuintessencia(cartas) {
  const soma = cartas.reduce((s, c) => s + c.id, 0);
  return ARCANOS_MAIORES[reduzParaArcano(soma)];
}

/** @param {string[]} essenciasDoFecho — se a carta coincidir com o fecho, não repete a frase. */
function linhaQuintessencia(cartas, essenciasDoFecho) {
  const carta = cartaQuintessencia(cartas);
  if (essenciasDoFecho.includes(carta.essencia)) return `A carta que resume esta tiragem: ${carta.nome} (${carta.id}).`;
  return `A carta que resume esta tiragem: ${carta.nome} (${carta.id}). ${carta.essencia}`;
}

// Reduz um id (0–21) a um único dígito (0–9), pra comparar cartas sem
// elemento conhecido (ver linhaRelacao). Ímpar = ativo, par = passivo — a
// mesma lógica de polaridade usada pros elementos (Fogo/Ar ativos,
// Água/Terra passivos), só que pelo número em vez do elemento.
function reduzUmDigito(n) {
  let x = n;
  while (x > 9) x = somaDigitos(x);
  return x;
}

function compararPorQuintessencia(idA, idB) {
  const a = reduzUmDigito(idA);
  const b = reduzUmDigito(idB);
  if (a === b) return { cmp: 'mesmo', a, b };
  const parA = a % 2 === 0 ? 'passivo' : 'ativo';
  const parB = b % 2 === 0 ? 'passivo' : 'ativo';
  return { cmp: parA === parB ? 'completam' : 'desafiam', a, b };
}

/**
 * Elemento dominante, só com maioria CLARA (pelo menos 2 cartas e mais do
 * que qualquer outro elemento) — correção de produção, dez/2026: num empate
 * (1 Fogo, 1 Água, 1 Terra) a versão anterior sempre devolvia o primeiro da
 * lista fixa ('fogo', 'agua', 'ar', 'terra') e a síntese dizia "O Fogo
 * domina" mesmo sem Fogo dominar nada. Empate (inclusive de 1-1-1 ou
 * 1-1-1-1) devolve null, e `linhaElemento` cai pra `linhaEquilibrio`.
 */
function elementoDominante(cartas) {
  const contagem = {};
  for (const c of cartas) if (c.elemento) contagem[c.elemento] = (contagem[c.elemento] || 0) + 1;
  let max = null;
  let maxN = 0;
  let empatados = 0;
  for (const el of ['fogo', 'agua', 'ar', 'terra']) {
    const n = contagem[el] || 0;
    if (n > maxN) { max = el; maxN = n; empatados = 1; }
    else if (n > 0 && n === maxN) { empatados++; }
  }
  if (maxN < 2 || empatados > 1) return null;
  return max;
}

/** Linha de equilíbrio quando não há elemento dominante (ver elementoDominante). */
function linhaEquilibrio(cartas) {
  const presentes = [...new Set(cartas.map((c) => c.elemento).filter(Boolean))];
  if (presentes.length < 2) return null;
  const nomes = presentes.map((el) => NOME_ELEMENTO[el]);
  const lista = nomes.length === 2 ? nomes.join(' e ') : `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}`;
  return `Os elementos desta tiragem estão equilibrados entre ${lista}: nenhum domina sozinho, cada carta pede uma leitura própria.`;
}

function linhaElemento(elemento, temaEfetivo, cartas) {
  if (!elemento) return linhaEquilibrio(cartas);
  const porTema = ELEMENTO_SINTESE[elemento];
  return (temaEfetivo && porTema[temaEfetivo]) || porTema.generico;
}

function linhaRelacao(tipo, cartas) {
  const par = PARES_RELACAO[tipo];
  if (!par) return null;
  const c1 = cartas.find((c) => c.posicaoId === par[0]);
  const c2 = cartas.find((c) => c.posicaoId === par[1]);
  if (!c1 || !c2) return null;
  if (c1.elemento && c2.elemento) {
    const cmp = compararElementos(c1.elemento, c2.elemento);
    const fns = RELACAO_SINTESE[tipo];
    return cmp === 'mesmo' ? fns.mesmo(NOME_ELEMENTO[c1.elemento]) : fns[cmp](NOME_ELEMENTO[c1.elemento], NOME_ELEMENTO[c2.elemento]);
  }
  // Falta elemento dos dois lados: compara pela quintessência em vez de sumir a linha.
  const { cmp, a, b } = compararPorQuintessencia(c1.id, c2.id);
  const fns = RELACAO_SINTESE_NUMERO[tipo];
  return cmp === 'mesmo' ? fns.mesmo(a) : fns[cmp](a, b);
}

/** Essências que o fecho vai citar (1 na conselho, 2 na Decisão) — pra quintessência não repetir a mesma frase. */
function essenciasDoFecho(tipo, cartas) {
  if (tipo === 'decisao') {
    const a = cartas.find((c) => c.posicaoId === 'caminho_a_pede');
    const b = cartas.find((c) => c.posicaoId === 'caminho_b_pede');
    return [a?.essencia, b?.essencia].filter(Boolean);
  }
  const conselho = cartas.find((c) => c.posicaoId === 'conselho');
  return conselho ? [conselho.essencia] : [];
}

function linhaFecho(tipo, cartas) {
  if (tipo === 'decisao') {
    const a = cartas.find((c) => c.posicaoId === 'caminho_a_pede');
    const b = cartas.find((c) => c.posicaoId === 'caminho_b_pede');
    return a && b ? FECHO_SINTESE.decisao(a.essencia, b.essencia) : null;
  }
  const conselho = cartas.find((c) => c.posicaoId === 'conselho');
  return conselho ? FECHO_SINTESE.comConselho(conselho.essencia) : null;
}

/**
 * "O que as suas cartas dizem juntas": por regras fixas (peso, quintessência,
 * elemento dominante, relação entre duas posições, fecho). Peso, quintessência
 * e fecho nunca faltam, então a síntese nunca sai com menos de 3 linhas.
 * null pro Sim ou não (1 carta só, não tem "juntas" pra sintetizar).
 * @returns {string[] | null}
 */
export function sinteseDaLeitura(leitura) {
  if (!leitura || leitura.tipo === 'simnao') return null;
  const { tipo, tema, cartas } = leitura;
  const linhas = [linhaPeso(cartas), linhaQuintessencia(cartas, essenciasDoFecho(tipo, cartas))];
  const elemento = elementoDominante(cartas);
  const temaEfetivo = tipo === 'relacionamento' ? 'amor' : tema;
  const linhaEl = linhaElemento(elemento, temaEfetivo, cartas);
  if (linhaEl) linhas.push(linhaEl);
  const linhaRel = linhaRelacao(tipo, cartas);
  if (linhaRel) linhas.push(linhaRel);
  const fecho = linhaFecho(tipo, cartas);
  if (fecho) linhas.push(fecho);
  if (linhas.length < 3) linhas.push(LINHA_RESERVA_SINTESE);
  return linhas;
}

// ── Guardar a tiragem do dia no aparelho ────────────────────────────────────

function chave(tipo, tema) {
  return `ic_tarot_tiragem_${tipo}${tema ? `_${tema}` : ''}`;
}

/** A tiragem já feita hoje pra esse tipo (+tema), ou null (ainda não tirou / já virou o dia). */
export function lerTiragemDoDia(tipo, tema = null) {
  try {
    const raw = window.localStorage.getItem(chave(tipo, tema));
    if (!raw) return null;
    const leitura = JSON.parse(raw);
    if (leitura?.dia !== diaBrasilia()) return null;
    return leitura;
  } catch {
    return null;
  }
}

export function salvarTiragemDoDia(leitura) {
  try { window.localStorage.setItem(chave(leitura.tipo, leitura.tema), JSON.stringify(leitura)); } catch {}
}

/**
 * Texto acima do convite final, ligado ao tema/tipo da tiragem E ao estado
 * do mapa/Manual no aparelho (`estado` de `useEstadoMapa`, o mesmo que já
 * decide o texto do botão <CtaMapa /> — os dois têm que mudar juntos, senão
 * o texto convida pra algo que o botão embaixo não faz: ex. "É grátis" pra
 * quem já tem o Manual). Sem IA.
 */
export const CTA_TIRAGEM_TEXTO = {
  simnao: {
    'sem-mapa': 'Essa é uma leitura pontual. No seu mapa grátis dá pra ver o padrão de fundo por trás do momento.',
    mapa: 'Essa é uma leitura pontual. O mapa grátis que você já fez mostra o padrão de fundo por trás do momento.',
    manual: 'Essa é uma leitura pontual. O seu Manual já tem o padrão de fundo por trás do momento.',
  },
  decisao: {
    'sem-mapa': 'A carta mostra um recorte. No seu mapa grátis dá pra ver como você costuma decidir.',
    mapa: 'A carta mostra um recorte. O mapa grátis que você já fez mostra como você costuma decidir.',
    manual: 'A carta mostra um recorte. O seu Manual já fala sobre como você costuma decidir.',
  },
  relacionamento: {
    'sem-mapa': 'Essa leitura é sobre hoje. No seu mapa grátis dá pra ver o seu jeito de se relacionar, o pano de fundo.',
    mapa: 'Essa leitura é sobre hoje. O mapa grátis que você já fez mostra o seu jeito de se relacionar, o pano de fundo.',
    manual: 'Essa leitura é sobre hoje. O seu Manual já tem o seu jeito de se relacionar, o pano de fundo.',
  },
  tema_amor: {
    'sem-mapa': 'Quer ver o que o seu mapa diz sobre amor, além desta leitura? É grátis.',
    mapa: 'O mapa grátis que você já fez também fala sobre amor, além desta leitura.',
    manual: 'O seu Manual também fala sobre amor, com mais profundidade do que esta leitura.',
  },
  tema_trabalhoDinheiro: {
    'sem-mapa': 'Quer ver o que o seu mapa diz sobre trabalho e dinheiro, além desta leitura? É grátis.',
    mapa: 'O mapa grátis que você já fez também fala sobre trabalho e dinheiro, além desta leitura.',
    manual: 'O seu Manual também fala sobre trabalho e dinheiro, com mais profundidade do que esta leitura.',
  },
  tema_voce: {
    'sem-mapa': 'Quer ver o que o seu mapa diz sobre você, além desta leitura? É grátis.',
    mapa: 'O mapa grátis que você já fez também fala sobre você, além desta leitura.',
    manual: 'O seu Manual também fala sobre você, com mais profundidade do que esta leitura.',
  },
};

/** @param {'sem-mapa'|'mapa'|'manual'} [estado] de `useEstadoMapa` (app/components/CtaMapa.js). */
export function ctaDaTiragem(tipo, tema, estado = 'sem-mapa') {
  const chaveCta = tipo === 'tema' ? `tema_${tema}` : tipo;
  return CTA_TIRAGEM_TEXTO[chaveCta]?.[estado];
}
