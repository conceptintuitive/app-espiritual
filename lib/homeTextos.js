// lib/homeTextos.js — os textos da landing (/), num arquivo à parte pra passar
// nas regras da marca com teste (tests/homeTextos.test.js): sem travessão, sem
// "eixo", sem "rege", sem "não só X, Y", sem promessa, hedge ou saúde.
//
// Promessa honesta (dez/2026): o mapa grátis mostra o que os sistemas
// concordam, onde a pessoa se divide, a leitura curta e as camadas; ponto
// cego, amor, dinheiro, bloqueios, plano, rituais e "Seu <ano>" são do Manual
// do seu Mapa (pago). Mudou o que o /resultado mostra de graça, ou o que o
// Manual traz, muda aqui.
//
// Leve de propósito: entra no pacote da home (página dos anúncios). Só importa
// os preços de lib/preco.js (constantes).

import { PRECO_MANUAL_JANELA, PRECO_MANUAL_PADRAO, PRECO_ASSINATURA_MENSAL } from './preco.js';
import { textoMapasFeitos as textoMapasHome } from './mapasFeitos.js';

export { textoMapasHome };

const reais = (v) => `R$ ${Number.isInteger(v) ? v : v.toFixed(2).replace('.', ',')}`;

/**
 * O ano da seção "Seu <ano>" de um Manual comprado agora: até setembro, o ano
 * corrente; de outubro em diante, o seguinte (a mesma regra do `anoAlvo` de
 * lib/seuAno.js, que é só do servidor). Relógio de Brasília.
 */
export function anoDoManual(agora = new Date()) {
  const [ano, mes] = agora.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }).split('-').map(Number);
  return mes >= 10 ? ano + 1 : ano;
}

export const ROTULO_CTA = 'Fazer meu mapa grátis · 1 min';

export const PRECO_TEXTO = `Pagamento único de ${reais(PRECO_MANUAL_JANELA)} nas primeiras 24h depois do seu mapa (${reais(PRECO_MANUAL_PADRAO)} depois). Sem assinatura.`;

/** Bloco 1: o que aparece de graça no /resultado. */
export const NO_MAPA_GRATIS = {
  eyebrow: 'Grátis',
  titulo: 'No seu mapa grátis',
  sub: 'O que aparece na tela assim que você termina o quiz.',
  itens: [
    { n: '01', titulo: 'O que os seus sistemas concordam', texto: 'Os temas que se repetem entre signo, número, astrologia chinesa, anjo e Kin. O que aparece em mais de um sistema é o que mais pesa em você.' },
    { n: '02', titulo: 'Onde você se divide', texto: 'As duas forças do seu mapa que puxam pra lados diferentes, com o nome de cada uma.' },
    { n: '03', titulo: 'A sua leitura curta', texto: 'Um parágrafo escrito a partir dos seus dados, sobre o padrão que mais aparece no seu mapa.' },
    { n: '04', titulo: 'As suas camadas', texto: 'Seu signo, seu número de vida, seu animal na astrologia chinesa, seu anjo da guarda e seu Kin Maia, cada um com a página dele pra ler mais.' },
  ],
};

/** Bloco 2: o que é do Manual do seu Mapa (pago, opcional). */
export function noManual(agora = new Date()) {
  const ano = anoDoManual(agora);
  return {
    eyebrow: 'Opcional',
    titulo: 'No Manual do seu Mapa',
    sub: 'A leitura completa, pra quando você quiser ir além do mapa.',
    itens: [
      { titulo: 'Ponto cego', texto: 'O que você repete sem perceber e como isso aparece no dia a dia.' },
      { titulo: 'Amor', texto: 'Como você se vincula e o que desgasta as suas relações.' },
      { titulo: 'Dinheiro', texto: 'A sua relação com ganhar, guardar e gastar.' },
      { titulo: 'Bloqueios', texto: 'O que te trava justamente quando você está perto de avançar.' },
      { titulo: 'Plano de 7 dias e rituais', texto: 'O que fazer, dia a dia, a partir do seu mapa.' },
      { titulo: `Seu ${ano}`, texto: `O seu Ano Pessoal mês a mês e o ano chinês diante do seu mapa.` },
    ],
    preco: PRECO_TEXTO,
    nota: 'Pra ter o Manual, o primeiro passo é o seu mapa grátis.',
  };
}

export const SEU_DIA = {
  eyebrow: 'Minha Área',
  frase: 'O que fazer, o que evitar e as melhores horas, lido pelo seu mapa.',
  teste: '7 dias do Seu Dia Completo grátis, sem cartão',
};

// "Mais de 1.700 mapas feitos": fonte única em lib/mapasFeitos.js (dez/2026,
// a mesma usada pelo /resultado), importada acima como textoMapasHome (nome
// antigo) e reexportada pra não quebrar quem já importa de lib/homeTextos.

/**
 * Perguntas frequentes. `teste` = TESTE_SEU_DIA_ATIVO (a resposta do grátis
 * bate com os Termos, seção 5: o teste é sem cartão, começa quando a pessoa
 * cria a Minha Área e não cobra sozinho).
 */
export function faqsDaHome({ teste = false, agora = new Date() } = {}) {
  const ano = anoDoManual(agora);
  const gratis = 'O seu mapa: o que os seus sistemas concordam, onde você se divide, uma leitura curta e as suas camadas (signo, número, astrologia chinesa, anjo e Kin). Tudo na tela, sem pagar nada.'
    + (teste
      ? ' E, ao criar a sua Minha Área depois do mapa, 7 dias do Seu Dia Completo (o que fazer, o que evitar e as melhores horas de cada dia), sem cartão e sem cobrança automática. Depois dos 7 dias, o resumo do seu dia continua grátis.'
      : ' Depois do mapa, o resumo do seu dia na Minha Área também é grátis.');
  return [
    { q: 'Como funciona o mapa?', a: 'Você responde 4 perguntas e a gente calcula 5 sistemas a partir da sua data de nascimento: astrologia, numerologia, astrologia chinesa, anjo da guarda e Kin Maia. Depois cruza os cinco. O que se repete entre eles é o que mais aparece em você, e onde eles discordam mostra onde você se divide.' },
    { q: 'O que eu recebo de graça?', a: gratis },
    { q: 'Tem algo pago?', a: `Sim, e é opcional. O Manual do seu Mapa é a leitura completa: ponto cego, amor, dinheiro, bloqueios, plano de 7 dias, rituais e Seu ${ano}. Pagamento único de ${reais(PRECO_MANUAL_JANELA)} nas primeiras 24h depois do mapa (${reais(PRECO_MANUAL_PADRAO)} depois), e ele vem com 30 dias do Seu Dia Completo. Depois disso, o Seu Dia Completo é uma assinatura opcional de ${reais(PRECO_ASSINATURA_MENSAL)} por mês. O mapa e o resumo do dia continuam grátis.` },
    { q: 'Preciso saber minha hora de nascimento?', a: 'Não. O mapa funciona só com a sua data de nascimento. A hora é opcional e, quando informada, acrescenta o Ascendente e o anjo da mente.' },
    { q: 'Meus dados estão seguros?', a: 'Sim. Seus dados são usados só para gerar o seu mapa e nunca são compartilhados com terceiros. Você pode cancelar as comunicações quando quiser.' },
    { q: 'Quanto tempo demora?', a: 'Menos de 1 minuto para preencher o quiz. O resultado aparece na tela logo depois.' },
  ];
}

export const FAQ_SUB = 'Transparência total, sem pegadinhas.';

export const CTA_FINAL = {
  titulo: 'O que se repete em você tem nome.',
  destaque: 'Veja no seu mapa.',
  sub: 'Quiz de 1 minuto. Resultado imediato. Grátis.',
  nota: 'Seus dados são protegidos e usados só para gerar o seu mapa.',
};

/** Todo texto desta tela, pra o teste passar no detector. */
export function todosOsTextos(opcoes = {}) {
  const m = noManual(opcoes.agora);
  return [
    ROTULO_CTA, PRECO_TEXTO,
    NO_MAPA_GRATIS.eyebrow, NO_MAPA_GRATIS.titulo, NO_MAPA_GRATIS.sub, ...NO_MAPA_GRATIS.itens.flatMap((i) => [i.titulo, i.texto]),
    m.eyebrow, m.titulo, m.sub, m.preco, m.nota, ...m.itens.flatMap((i) => [i.titulo, i.texto]),
    SEU_DIA.eyebrow, SEU_DIA.frase, SEU_DIA.teste,
    ...[true, false].flatMap((teste) => faqsDaHome({ ...opcoes, teste }).flatMap((f) => [f.q, f.a])),
    FAQ_SUB, CTA_FINAL.titulo, CTA_FINAL.destaque, CTA_FINAL.sub, CTA_FINAL.nota,
    textoMapasHome(1734),
  ];
}
