// lib/reveillon2027.js — conteúdo especial de Réveillon (/cor-do-reveillon-2027,
// dez/2026). Sem IA: tabela fixa de cor por Ano Pessoal (mesmos temas de
// ANO_TEMA em lib/transitos12meses.js, comprimidos numa frase, com uma cor
// associada). O Ano Pessoal de cada visitante é calculado com
// calcularAnoPessoal (lib/calculos.js), reaproveitado, não reimplementado
// aqui. Puro, testado em tests/reveillon2027.test.js (problemasDoTexto de
// lib/socialEditorial.js + checagem própria de "sorte"/promessa, pedidas
// pela Bianca pra este conteúdo).

export const ANO_UNIVERSAL_2027 = 11; // 2+0+2+7 = 11, fica (número mestre)

/**
 * Cor + tema (1 frase, sem promessa/sorte) por Ano Pessoal. 33 é raro (poucas
 * combinações de data batem nele) mas existe de verdade no sistema — cor
 * proposta (bronze) pra completar o trio de metais com 11 (prata) e 22
 * (dourado); a confirmar.
 */
export const CORES_ANO_PESSOAL = {
  1: { cor: 'vermelho', hex: '#C62828', tema: 'Ano de começar: ação, iniciativa e decisão rápida.' },
  2: { cor: 'laranja', hex: '#E65100', tema: 'Ano de parceria: acordos, escuta e paciência com o outro.' },
  3: { cor: 'amarelo', hex: '#F9A825', tema: 'Ano de aparecer: comunicação, contatos novos e leveza.' },
  4: { cor: 'verde', hex: '#2E7D32', tema: 'Ano de construir a base: rotina, método e trabalho que sustenta.' },
  5: { cor: 'azul-claro', hex: '#29B6F6', tema: 'Ano de mudança: movimento, viagem e experiências novas.' },
  6: { cor: 'azul-marinho', hex: '#0D47A1', tema: 'Ano de cuidado: família, relações e compromissos assumidos.' },
  7: { cor: 'violeta', hex: '#7B1FA2', tema: 'Ano de olhar pra dentro: estudo, reflexão e percepção mais aguda.' },
  8: { cor: 'vinho', hex: '#7B1E3A', tema: 'Ano de resultado: reconhecimento, negociação e posição.' },
  9: { cor: 'branco', hex: '#F2EFE9', tema: 'Ano de fechar ciclo: soltar o que já cumpriu o papel.' },
  11: { cor: 'prata', hex: '#B9BAC0', tema: 'Ano mestre da intuição: percepção mais aguda, parceria em escala maior.', mestre: true },
  22: { cor: 'dourado', hex: '#C9A227', tema: 'Ano mestre das grandes obras: planejar algo que leva tempo pra amadurecer.', mestre: true },
  33: { cor: 'bronze', hex: '#8C6239', tema: 'Ano mestre da entrega: ensinar, orientar e liderar pelo exemplo.', mestre: true },
};

export const ANOS_PESSOAIS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 22, 33];

/** A cor de um Ano Pessoal, ou null se o número não existir na tabela. */
export function corDoAnoPessoal(anoPessoal) {
  return CORES_ANO_PESSOAL[anoPessoal] || null;
}

const BASE_URL = 'https://intuitiveconcept.com.br';

/** Nota discreta embaixo do resultado da calculadora: o Ano Pessoal usa o ano civil. */
export const NOTA_ANO_CIVIL = 'Usamos o ano civil, que muda em 1º de janeiro. Algumas escolas contam o Ano Pessoal a partir do aniversário; nesse caso, a sua cor da virada é a do ano anterior.';

export function metaReveillon() {
  const title = 'Qual a cor do seu Ano Pessoal em 2027? | Intuitive Concept';
  const description = 'Descubra a cor do seu Ano Pessoal em 2027 pela numerologia: calcule com a sua data de nascimento e veja o tema do ano.';
  return { title, description, url: `${BASE_URL}/cor-do-reveillon-2027` };
}

// ── Divulgação temporária (dez/2026–jan/2027) ───────────────────────────────
// Item no menu Descobrir (app/components/SiteNav.js), faixa da home
// (app/page.js) e link na Previsão do Ano (app/previsao-do-ano/[id]) — todos
// checam reveillonAtivo() a cada render (data do navegador/servidor no
// instante da visita), então tudo some sozinho depois do corte, sem deploy.
export const CORTE_REVEILLON = '2027-01-06T23:59:59-03:00';
export const reveillonAtivo = (agora = new Date()) => agora.getTime() <= new Date(CORTE_REVEILLON).getTime();
