// lib/manualCruzadoFoco.js — o que entra a mais no bloco dos outros sistemas
// (blocoCruzadoParaIA, lib/manualCruzado.js) nas seções de Amor e Dinheiro do
// Manual (dez/2026, Fase 1 item 3).
//
// Amor: o Day Master no amor e o palácio do cônjuge (o animal do pilar do dia),
// a Flor de Pêssego (contada pelo ramo do dia, como no resto do site) e, com
// hora, o Perfil do Human Design no amor.
// Dinheiro: a linha da Vida material da Psicomatriz (casas 4, 5 e 6: Saúde,
// Lógica e Trabalho) e o Ano Pessoal.
//
// Só servidor (cruzadoDaLinha, lib/manualCruzadoServidor.js): os textos não
// vão pro pacote do /manual, onde a seção "O que os seus sistemas repetem"
// usa dadosCruzados no browser. Os textos de fora (DIA_MESTRE, ANIMAIS,
// Psicomatriz, ANO_TEMA) já passam nas regras do Manual; os daqui também
// (tests/manualCruzadoFoco.test.js e tests/textosGenero.test.js).

import { florDePessego, RAMOS, TRONCOS, ELEMENTOS } from './bazi.js';
import { DIA_MESTRE, ANIMAIS } from './baziTextos.js';
import { calcularPsicomatriz } from './psicomatriz.js';
import { CASAS, LINHAS_TEXTOS, tierDaLinha, chaveDaCasa } from './psicomatrizTextos.js';
import { ANO_TEMA } from './transitos12meses.js';

// Cada linha do Perfil do Human Design no amor (o Perfil "3/5" junta a 3 e a 5).
export const LINHA_HD_AMOR = {
  1: 'Linha 1: precisa conhecer a pessoa a fundo antes de se entregar. A segurança no vínculo vem de entender o terreno.',
  2: 'Linha 2: precisa de tempo a sós e de espaço próprio. O vínculo funciona quando o outro chama e respeita esse recolhimento.',
  3: 'Linha 3: aprende na prática, por tentativa e erro. Vínculos se fazem e se desfazem até achar o que funciona, e cada tropeço vira saber.',
  4: 'Linha 4: o amor nasce da rede de amizades e da convivência. Amizade primeiro; a estabilidade do vínculo pesa muito.',
  5: 'Linha 5: o outro projeta expectativas em você. A atração é forte, e o desafio é mostrar quem você é por trás da projeção.',
  6: 'Linha 6: busca uma parceria à altura de um ideal e observa muito antes de confiar. A confiança cresce com a maturidade.',
};

// Onde a Flor de Pêssego pesa quando aparece num pilar do mapa.
export const FLOR_NO_PILAR = {
  ano: 'visível na primeira impressão e no círculo social',
  mes: 'visível no ambiente de trabalho',
  hora: 'que cresce com a maturidade e aparece nos projetos próprios',
};
const NOME_PILAR = { ano: 'do ano', mes: 'do mês', hora: 'da hora' };

function listaPt(itens) {
  const l = itens.filter(Boolean);
  if (l.length <= 1) return l[0] || '';
  return `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}`;
}

/** Linhas da Flor de Pêssego. `ramos.hora` null = sem hora. */
export function linhaFlor(ramos) {
  const flor = florDePessego(ramos.dia);
  const animal = RAMOS[flor]?.animal;
  if (!animal) return null;
  const pilares = ['ano', 'mes', 'hora'].filter((p) => ramos[p] !== null && ramos[p] !== undefined && ramos[p] === flor);
  if (pilares.length === 1) {
    return `Flor de Pêssego (ramo do ${animal}, contada pelo ramo do dia): aparece no pilar ${NOME_PILAR[pilares[0]]}. Magnetismo e charme de nascença, ${FLOR_NO_PILAR[pilares[0]]}. O cuidado é diferenciar atenção de vínculo.`;
  }
  if (pilares.length > 1) {
    return `Flor de Pêssego (ramo do ${animal}, contada pelo ramo do dia): aparece nos pilares ${listaPt(pilares.map((p) => NOME_PILAR[p]))}. Magnetismo forte, que chama atenção onde você chega. O cuidado é diferenciar atenção de vínculo.`;
  }
  if (ramos.hora === null || ramos.hora === undefined) {
    return `Flor de Pêssego (ramo do ${animal}, contada pelo ramo do dia): fora dos pilares do ano e do mês (sem a hora de nascimento, o pilar da hora não entra).`;
  }
  return `Flor de Pêssego (ramo do ${animal}, contada pelo ramo do dia): fora dos pilares do mapa. A conexão nasce mais da convivência do que do primeiro impacto.`;
}

/**
 * O que entra a mais no Amor.
 * @param {{ bazi?: { diaMestre: number, ramos: { ano: number, mes: number, dia: number, hora: number|null } }|null,
 *   hd?: { perfil?: string }|null }} d  o resultado de dadosCruzados
 * @returns {string[]}
 */
export function focoAmor(d) {
  const linhas = [];
  const b = d?.bazi;
  if (b) {
    const dm = TRONCOS[b.diaMestre];
    const t = DIA_MESTRE[b.diaMestre];
    if (dm && t?.amor) linhas.push(`Astrologia chinesa, o seu elemento por dentro (${ELEMENTOS[dm.elemento].nome} ${dm.yang ? 'Yang' : 'Yin'}, ${t.imagem}) no amor: ${t.amor}`);
    const conjuge = ANIMAIS[b.ramos.dia];
    if (conjuge?.intimo) linhas.push(`Palácio do cônjuge (o animal do pilar do dia, ${RAMOS[b.ramos.dia].animal}): ${conjuge.intimo}`);
    const flor = linhaFlor(b.ramos);
    if (flor) linhas.push(flor);
  }
  const m = String(d?.hd?.perfil || '').match(/^([1-6])\/([1-6])$/);
  if (m) linhas.push(`Human Design, Perfil ${m[1]}/${m[2]}, no amor: ${LINHA_HD_AMOR[m[1]]} ${LINHA_HD_AMOR[m[2]]}`);
  return linhas;
}

/**
 * O que entra a mais no Dinheiro.
 * @param {{ dataNascimento: string, anoPessoal?: number|null }} p
 * @returns {string[]}
 */
export function focoDinheiro({ dataNascimento, anoPessoal = null }) {
  const linhas = [];
  const pm = calcularPsicomatriz(dataNascimento);
  if (pm) {
    const soma = pm.linhas.linha2;
    linhas.push(`Psicomatriz (método moderno de numerologia pela data), linha da Vida material e dinheiro: ${LINHAS_TEXTOS.linha2.textos[tierDaLinha(soma)]}`);
    for (const n of LINHAS_TEXTOS.linha2.casas) {
      const q = pm.grade[n] || 0;
      linhas.push(`Casa ${n}, ${CASAS[n].titulo} (${q === 0 ? 'vazia' : `${q} ${q === 1 ? 'algarismo' : 'algarismos'}`}): ${CASAS[n].textos[chaveDaCasa(q)]}`);
    }
  }
  const tema = ANO_TEMA[Number(anoPessoal)];
  if (tema) linhas.push(`Ano Pessoal ${Number(anoPessoal)}, o ciclo atual (${tema.titulo.toLowerCase()}): ${tema.texto}`);
  return linhas;
}

/**
 * Os focos por seção, pra `d.focos` (lib/manualCruzadoServidor.js).
 * @returns {{ amor: string[], dinheiro: string[] }}
 */
export function focosDaSecao(d, { dataNascimento, anoPessoal = null }) {
  return { amor: focoAmor(d), dinheiro: focoDinheiro({ dataNascimento, anoPessoal }) };
}
