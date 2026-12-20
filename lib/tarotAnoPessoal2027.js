// lib/tarotAnoPessoal2027.js — ponte entre o Ano Pessoal de 2027
// (lib/anoPessoal2027.js, calcularAnoPessoal de lib/calculos.js) e os 22
// Arcanos Maiores (lib/tarot.js): "a carta do seu Ano Pessoal de 2027".
// Puro e client-safe (vai pro navegador, junto com lib/tarot.js).
//
// CORRESPONDÊNCIA USADA (documentar no PR da fase 1 do /tarot):
// o Ano Pessoal de 2027 é sempre um número de 1 a 9, ou um número mestre (11
// ou 22, que a numerologia não reduz mais — ver lib/anoPessoal2027.js). A
// carta é o Arcano Maior do MESMO NÚMERO ROMANO: Ano 1 → I O Mago, Ano 2 → II
// A Sacerdotisa, … Ano 9 → IX O Eremita. É a correspondência numérica direta
// mais citada entre tarô e numerologia (ex.: Mary K. Greer, "Tarot for Your
// Self") — diferente da "carta de nascimento" deste site (lib/tarotNascimento.js),
// que soma dia+mês+ano e reduz até 22, cobrindo as 22 cartas pela vida toda.
//
// MESTRES (11 e 22): mesma regra da carta de nascimento (lib/tarotNascimento.js
// #calcularCartaDeNascimento), não a carta de base. O baralho tem carta de
// número XI, então o 11 usa a própria carta, A Justiça (id 11 em
// ARCANOS_MAIORES) — igual a qualquer soma que dê 11 na carta de nascimento.
// O 22 não tem carta própria (o baralho só vai até XXI/id 21): na carta de
// nascimento, uma soma de 22 vira O Louco (id 0, a carta "sem número" do
// baralho), e o Ano Pessoal 22 segue a mesma regra. O texto de cada um nomeia
// o número mestre, pela mesma lógica das seções "secaoMestre" de
// lib/anoPessoal2027.js.
//
// Os 22 Arcanos (0-21) não cobrem toda a correspondência: a função só aceita
// os valores que calcularAnoPessoal realmente devolve (1-9, 11, 22); 0, 10
// e qualquer outro número não existem em Ano Pessoal e não têm carta aqui.
//
// Textos novos (TEXTO_CARTA_ANO_2027): a descrição do próprio Arcano (o que
// ele já significa no tarô, sem citar o texto de lib/tarot.js nem repetir a
// descrição de lib/anoPessoal2027.js), como reflexão — nunca afirmando que a
// carta e o Ano Pessoal "dizem a mesma coisa": são duas leituras diferentes
// sobre o mesmo número, lado a lado.

import { ARCANOS_MAIORES } from './tarot.js';

/** Ano Pessoal (1–9, 11, 22) → id do Arcano Maior em ARCANOS_MAIORES. */
export const ARCANO_DO_ANO_PESSOAL_2027 = { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 7, 8: 8, 9: 9, 11: 11, 22: 0 };

export const TEXTO_CARTA_ANO_2027 = {
  1: 'A carta que corresponde ao Ano Pessoal 1 em 2027 é O Mago, o Arcano de número I. No tarô, ele representa usar o que já está em mãos para criar algo novo, a mesma energia de abertura que marca o início de um ciclo.',
  2: 'A carta que corresponde ao Ano Pessoal 2 em 2027 é A Sacerdotisa, o Arcano de número II. No tarô, ela representa escuta e percepção interna, um convite a notar o próprio ritmo antes de decidir em conjunto com alguém.',
  3: 'A carta que corresponde ao Ano Pessoal 3 em 2027 é A Imperatriz, o Arcano de número III. No tarô, ela representa criação e expressão, o que nasce de dentro para fora e ganha espaço para aparecer.',
  4: 'A carta que corresponde ao Ano Pessoal 4 em 2027 é O Imperador, o Arcano de número IV. No tarô, ele representa estrutura e método, construir com ordem o que vai sustentar os próximos anos.',
  5: 'A carta que corresponde ao Ano Pessoal 5 em 2027 é O Hierofante, o Arcano de número V. No tarô, ele representa aprendizado e orientação, buscar referência em quem já passou por um caminho parecido antes de seguir em frente.',
  6: 'A carta que corresponde ao Ano Pessoal 6 em 2027 é Os Amantes, o Arcano de número VI. No tarô, ele representa escolha e vínculo, decidir pelo que importa de verdade, inclusive nos compromissos assumidos com quem se ama.',
  7: 'A carta que corresponde ao Ano Pessoal 7 em 2027 é O Carro, o Arcano de número VII. No tarô, ele representa direção e vontade: mesmo num ano que pede mais recolhimento, a clareza sobre o próprio rumo não se perde.',
  8: 'A carta que corresponde ao Ano Pessoal 8 em 2027 é A Força, o Arcano de número VIII. No tarô, ela representa coragem com paciência, a mesma presença que sustenta negociações e resultados concretos.',
  9: 'A carta que corresponde ao Ano Pessoal 9 em 2027 é O Eremita, o Arcano de número IX. No tarô, ele representa recolhimento e sabedoria, o mesmo silêncio que ajuda a fechar um ciclo antes de abrir o próximo.',
  11: 'A carta que corresponde ao Ano Pessoal 11 em 2027 é A Justiça, o Arcano de número XI. No tarô, ela representa escolha e consequência, a relação entre o que se decide e o que vem depois disso. A numerologia trata o 11 como número mestre, e esse tema chega com mais intensidade do que num ano comum.',
  22: 'A carta que corresponde ao Ano Pessoal 22 em 2027 é O Louco, o Arcano sem número do baralho (por isso ele também é a carta do 22 nas tabelas de numerologia do tarô, a mesma regra usada na carta de nascimento deste site). No tarô, ele representa começar sem ter todas as respostas prontas. A numerologia trata o 22 como número mestre, e esse tema chega com mais intensidade do que num ano comum.',
};

/**
 * A carta do Ano Pessoal de 2027, pelo número já calculado (calcularAnoPessoal).
 * @param {number} numero 1–9, 11 ou 22
 * @returns {{ arcanoId: number, nome: string, mestre: boolean, texto: string } | null}
 */
export function cartaDoAnoPessoal2027(numero) {
  const arcanoId = ARCANO_DO_ANO_PESSOAL_2027[numero];
  if (arcanoId == null) return null;
  const mestre = numero === 11 || numero === 22;
  return { arcanoId, nome: ARCANOS_MAIORES[arcanoId].nome, mestre, texto: TEXTO_CARTA_ANO_2027[numero] };
}
