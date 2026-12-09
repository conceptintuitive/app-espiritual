// lib/anoPessoal2027.js — conteúdo fixo da página pública /ano-pessoal-2027
// (calculadora) e das 9 páginas de SEO /ano-pessoal-2027/[numero]. Sem IA:
// textos fixos por Ano Pessoal (1 a 9, lib/numerologia.js — sem número
// mestre, de propósito, ver o comentário lá). Regra própria desta página
// (pedido da Bianca): sempre "para", nunca "pra"; nada de hedge ("tende a",
// "pode levar a", "potencial"); nada de dado inventado (sem "milhares de
// pessoas", selo ou urgência falsa). Puro, testado em
// tests/anoPessoal2027.test.js.

import { anoPessoal2027, contaAnoPessoal2027, mesesPessoais2027 } from './numerologia.js';

export const BASE_URL = 'https://intuitiveconcept.com.br';

// Data de exemplo fixa, usada no texto explicativo da calculadora e na
// página de cada número (bate com tests/numerologia.test.js).
export const EXEMPLO_DATA = { iso: '1990-12-25', rotulo: '25/12' };

export const ANOS_PESSOAIS_2027 = [1, 2, 3, 4, 5, 6, 7, 8, 9];

/**
 * Conteúdo fixo por Ano Pessoal em 2027.
 *   titulo       título curto (resultado da calculadora e H1 da página do número)
 *   tema         1 parágrafo (~80 palavras), o tema do ano
 *   significado  2 parágrafos mais longos, só da página de SEO do número
 *   amor / trabalho / dinheiro / autocuidado  blocos curtos (2–3 frases)
 */
export const ANO_PESSOAL_2027 = {
  1: {
    titulo: 'Ano 1: o ano do recomeço',
    tema: 'O Ano 1 abre um ciclo novo de nove anos em 2027. É o ano de dar o primeiro passo, decidir por conta própria e abrir uma porta que estava fechada. A energia empurra para frente: parado, o ano incomoda; em movimento, ele rende. O que você começar em 2027 marca o tom dos próximos anos — por isso vale escolher com atenção o que merece ser aberto agora, em vez de recomeçar tudo ao mesmo tempo.',
    significado: 'O Ano Pessoal 1 em 2027 chega depois do fechamento de um ciclo de nove anos. É um ano de decisão individual: a pergunta certa não é "o que os outros esperam de mim", mas "o que eu quero abrir agora". A numerologia descreve esse ciclo como o de maior iniciativa dos nove — e também o de maior solidão produtiva, porque o começo costuma ser uma decisão que uma pessoa toma sozinha, antes de qualquer apoio aparecer.\n\nQuem está em Ano Pessoal 1 em 2027 sente impaciência com processos lentos e com pessoas que ainda estão decidindo. Usar essa energia bem significa escolher poucas frentes e dar o primeiro passo nelas, em vez de abrir dez portas ao mesmo tempo e não sustentar nenhuma.',
    amor: 'Relações que estavam travadas ganham um empurrão: você toma a iniciativa em vez de esperar o outro se mover primeiro. Quem está solteiro tem mais chances de dar início a algo novo. Quem já tem um relacionamento pode propor um recomeço dentro da própria relação, em vez de fora dela.',
    trabalho: 'É o ano de abrir um projeto, mudar de área ou assumir uma ideia que ainda estava só no papel. Esperar o momento perfeito custa mais do que testar agora e ajustar o rumo com o tempo.',
    dinheiro: 'Gastos com algo novo — um curso, um equipamento, o primeiro investimento numa ideia — abrem caminho para o retorno dos próximos anos. Fechar um negócio que estava parado por indecisão ajuda a destravar o fluxo de caixa.',
    autocuidado: 'A vontade de sair correndo é forte, e o corpo cobra a conta quando a pressa vira rotina. Pausas curtas e intencionais mantêm o ritmo sustentável ao longo do ano.',
  },
  2: {
    titulo: 'Ano 2: o ano da parceria',
    tema: 'O Ano 2 desacelera o ritmo depois do impulso do Ano 1. Em 2027, o foco sai do "eu" e vai para o "nós": acordos, parcerias e a paciência de esperar o outro chegar no mesmo ponto. O que cresce neste ano cresce em dupla ou em grupo — forçar uma decisão sozinho custa mais do que negociar com calma. É um ano de escutar antes de agir e de ajustar o passo com quem está ao seu lado.',
    significado: 'O Ano Pessoal 2 em 2027 é o ano da cooperação dentro do ciclo de nove anos. Depois do impulso individual do Ano 1, a numerologia descreve este período como o de construir junto: sociedades, casamentos, equipes e qualquer combinação que dependa de duas pessoas concordando.\n\nA maior armadilha deste ano é a impaciência com o ritmo do outro. Decisões que em 2026 saíam rápido agora exigem conversa, ajuste e, muitas vezes, um prazo mais longo do que o planejado. Quem aceita esse ritmo em vez de lutar contra ele fecha os melhores acordos do ciclo inteiro.',
    amor: 'O ano favorece aproximação, compromisso e decisões em conjunto — noivado, mudança para morar junto, um projeto a dois. Discussões rendem menos do que conversas combinadas com calma e sem pressa.',
    trabalho: 'Parcerias e sociedades funcionam melhor do que empreender sozinho. Um projeto que depende de outra pessoa concordar tem mais chance de avançar neste ano do que num Ano 1 ou num Ano 8.',
    dinheiro: 'Negociações em dupla — divisão de sociedade, acordo de pagamento, revisão de contrato — pedem paciência: a primeira proposta raramente é a final. Decisões financeiras tomadas em conjunto saem mais sólidas do que as tomadas isoladamente.',
    autocuidado: 'A tendência é se dedicar tanto ao outro que o próprio descanso fica em último lugar. Reservar um tempo só seu, sem culpa, equilibra o ano de cooperação.',
    secaoMestre: {
      titulo: 'E se o meu Ano Pessoal passar pelo 11?',
      texto: 'Antes de chegar ao Ano 2, a soma de algumas datas de nascimento passa pelo número 11, que a numerologia trata como mestre. Quem tem Ano Pessoal 11 em 2027 vive a mesma energia de parceria e cooperação descrita acima, com uma intensidade maior: percepção mais aguda sobre o outro, e também mais exigência nos acordos que fizer. O conteúdo desta página vale para quem tem Ano 11, com essa camada a mais.',
    },
  },
  3: {
    titulo: 'Ano 3: o ano de aparecer',
    tema: 'No Ano 3, a energia de 2027 vai para fora: comunicar, criar e mostrar o que você vem construindo. É um ano de contatos novos, visibilidade e leveza depois da fase mais interna do Ano 2. O risco é se espalhar em frentes demais e não aprofundar nenhuma — por isso o ano rende mais quando você escolhe um ou dois projetos para comunicar bem, em vez de tentar aparecer em tudo ao mesmo tempo.',
    significado: 'O Ano Pessoal 3 em 2027 é o ano da expressão dentro do ciclo de nove anos. Depois de construir uma base de parceria no Ano 2, a energia se volta para comunicar, criar e se colocar em público — seja num trabalho, numa rede social, numa apresentação ou numa conversa que estava sendo evitada.\n\nA numerologia associa este número à leveza e ao contato social, mas também à dispersão: é fácil começar várias conversas, vários conteúdos, vários planos de visibilidade e não terminar nenhum. O ano rende mais para quem escolhe uma mensagem principal e repete essa mensagem com consistência.',
    amor: 'A comunicação melhora: conversas difíceis ficam mais fáceis de iniciar, e novos encontros surgem em ambientes sociais. O risco é a leveza virar superficialidade — vale balancear charme com presença real.',
    trabalho: 'Apresentações, lançamentos e qualquer trabalho que dependa de comunicação ganham força. Ideias criativas têm mais espaço para serem ouvidas do que num ano mais fechado como o 4 ou o 7.',
    dinheiro: 'Ganhos ligados a comunicação, vendas ou criação aparecem com mais facilidade. Gastos por impulso social — sair, presentear, aparecer — pedem atenção para não sair do orçamento combinado.',
    autocuidado: 'O corpo e a voz pedem cuidado num ano de tanta exposição: dormir bem e descansar a mente entre um compromisso social e outro evita o desgaste de falar o ano inteiro sem pausa.',
  },
  4: {
    titulo: 'Ano 4: o ano da construção',
    tema: 'O Ano 4 é o ano do trabalho que sustenta os próximos, depois da leveza do Ano 3. Em 2027, rotina, método e disciplina pesam mais do que inspiração. O brilho fica para depois: o que for bem construído agora evita retrabalho nos anos seguintes. Constância rende mais do que motivação — e o ano costuma parecer mais devagar do que é, porque a base que se constrói sem pressa é a que sustenta o peso dos anos que vêm.',
    significado: 'O Ano Pessoal 4 em 2027 é o ano da estrutura dentro do ciclo de nove anos. Depois da expressão do Ano 3, a numerologia descreve este período como o de colocar ordem: organizar finanças, rever contratos, construir rotinas e terminar o que tinha sido deixado para depois.\n\nEste número costuma ser visto como o mais exigente do ciclo, mas também o mais sólido: o que se constrói num Ano 4 bem aproveitado sustenta o avanço do Ano 5 em diante. A principal armadilha é confundir disciplina com rigidez — organizar a vida não precisa significar abandonar toda flexibilidade.',
    amor: 'Relações ganham mais solidez quando os combinados — financeiros, de rotina, de convivência — ficam claros. É um ano melhor para construir uma base do que para romances de início rápido.',
    trabalho: 'Projetos que dependem de método, planejamento e constância avançam bem. Pular etapas para acelerar o resultado costuma gerar retrabalho já no mesmo ano.',
    dinheiro: 'É o ano certo para organizar as contas, pagar dívidas antigas e montar uma reserva, mesmo que o progresso pareça lento mês a mês. O que é construído com disciplina aqui sustenta os anos seguintes.',
    autocuidado: 'Rotina em excesso pode apagar o descanso: marcar pausas na agenda, com a mesma seriedade com que se marca o trabalho, evita o esgotamento físico de um ano tão cheio de tarefas.',
    secaoMestre: {
      titulo: 'E se o meu Ano Pessoal passar pelo 22?',
      texto: 'Antes de chegar ao Ano 4, a soma de algumas datas de nascimento passa pelo número 22, que a numerologia trata como mestre. Quem tem Ano Pessoal 22 em 2027 vive a mesma energia de construção e estrutura descrita acima, em escala maior: um projeto que pede mais tempo e mais responsabilidade para amadurecer. O conteúdo desta página vale para quem tem Ano 22, com essa camada a mais.',
    },
  },
  5: {
    titulo: 'Ano 5: o ano da mudança',
    tema: 'Depois da estrutura do Ano 4, o Ano 5 traz movimento: viagens, mudanças de rota e experiências novas. Em 2027, o ano pede para testar, arriscar com critério e deixar o plano respirar. Segurar o controle demais cansa mais neste ano do que em qualquer outro do ciclo. A energia favorece quem está disposto a mudar de direção quando algo para de funcionar, em vez de insistir num plano que já mostrou seus limites.',
    significado: 'O Ano Pessoal 5 em 2027 é o ponto central do ciclo de nove anos, e também o mais imprevisível. Depois da base construída no Ano 4, a numerologia descreve este período como o da liberdade: mudanças de emprego, de cidade, de rotina ou de relacionamento aparecem com mais frequência do que nos outros anos.\n\nO desafio deste número não é a falta de oportunidades, e sim o excesso delas: várias portas se abrem ao mesmo tempo, e a dispersão é o maior risco. Quem usa bem este ano testa o que é novo sem abandonar de vez o que já estava funcionando.',
    amor: 'Relações ganham ares novos — viagens a dois, uma mudança de cidade, uma fase menos rotineira. Para quem está solteiro, encontros fora do círculo habitual têm mais chance de acontecer.',
    trabalho: 'Propostas inesperadas, mudanças de função ou de empresa aparecem com frequência. É um ano melhor para se adaptar rápido do que para seguir um plano fixo escrito no Ano 4.',
    dinheiro: 'Oscilações de renda são mais comuns neste ano — por isso vale manter uma reserva mais confortável do que o normal. Gastos com experiências, mais do que com bens fixos, costumam valer mais a pena.',
    autocuidado: 'O ritmo acelerado desgasta o sono e a alimentação regular. Manter pelo menos uma rotina fixa — mesmo que pequena — ajuda o corpo a acompanhar tanta mudança.',
  },
  6: {
    titulo: 'Ano 6: o ano do cuidado',
    tema: 'O Ano 6 traz casa, família e relacionamentos para o primeiro plano depois do movimento do Ano 5. Em 2027, é o ano de assumir compromissos com quem você ama e de ajustar a vida doméstica. O cuidado vale também para você mesmo: quem passa o ano cuidando de todo mundo ao redor precisa reservar parte dessa energia para a própria pausa, ou chega ao fim do ano esgotado.',
    significado: 'O Ano Pessoal 6 em 2027 é o ano da responsabilidade afetiva dentro do ciclo de nove anos. Depois da liberdade do Ano 5, a numerologia descreve este período como o de assumir — um compromisso, uma casa, o cuidado com alguém da família, uma reforma, um casamento.\n\nÉ também o ano em que mais se pede equilíbrio entre cuidar dos outros e cuidar de si. A tendência natural deste número é se colocar em último lugar na própria lista de prioridades — e é exatamente essa tendência que, levada ao extremo, desgasta o ano que, de resto, é generoso em afeto e estabilidade.',
    amor: 'É um dos anos mais favoráveis a casamento, noivado, filhos ou qualquer decisão que amplie o compromisso. Relações à distância pedem atenção especial: a proximidade física tem mais peso neste ano do que nos outros.',
    trabalho: 'Funções que envolvem cuidado, ensino, saúde ou atendimento ganham espaço e reconhecimento. Projetos em casa — reforma, mudança, organização do espaço — também avançam bem.',
    dinheiro: 'Gastos com família, casa e compromissos assumidos aumentam; vale planejar esse aumento com antecedência em vez de ser pego de surpresa. É um ano ruim para prometer ajuda financeira que compromete a própria reserva.',
    autocuidado: 'Cuidar de todo mundo sem guardar nada para si é o maior risco do ano. Agendar o próprio descanso com a mesma prioridade que se agenda o compromisso dos outros evita o esgotamento.',
  },
  7: {
    titulo: 'Ano 7: o ano da introspecção',
    tema: 'O Ano 7 desacelera de propósito depois do ano cheio de compromissos do Ano 6. Em 2027, é o ano de estudar, refletir, rever crenças e confiar mais na percepção do que na pressa. Decisões grandes rendem mais quando esperam a clareza chegar, em vez de serem forçadas pela pressa de resolver tudo rápido. É um ano de menos movimento visível e mais trabalho interno — o que não significa que nada esteja acontecendo.',
    significado: 'O Ano Pessoal 7 em 2027 é o ano da pausa estratégica dentro do ciclo de nove anos. Depois do ano de compromissos do Ano 6, a numerologia descreve este período como o de recolhimento: estudar algo a fundo, revisar planos, buscar respostas que a rotina do dia a dia não deixa espaço para encontrar.\n\nQuem tenta manter o mesmo ritmo acelerado dos anos anteriores costuma se frustrar neste ciclo — o Ano 7 impõe pausas, de um jeito ou de outro. Aceitar o recuo em vez de resistir a ele é o que separa um Ano 7 produtivo de um ano de frustração constante.',
    amor: 'Relações ganham profundidade quando há espaço para conversas mais sérias e menos agenda social. Para quem está solteiro, este ano favorece mais a reflexão sobre o que se busca do que novos encontros.',
    trabalho: 'Estudo, pesquisa, especialização e qualquer trabalho que exija concentração silenciosa rendem bem. Decisões de carreira tomadas às pressas neste ano precisam de ajuste depois.',
    dinheiro: 'É um ano melhor para estudar sobre investimentos do que para fazer movimentos arriscados. Revisar o orçamento com calma, sem pressa de resolver tudo de uma vez, traz mais clareza do que ação imediata.',
    autocuidado: 'O corpo pede mais silêncio do que o normal: dormir cedo, reduzir estímulos e respeitar a vontade de ficar mais em casa evita a sensação de estar sempre cansado sem motivo aparente.',
  },
  8: {
    titulo: 'Ano 8: o ano do resultado',
    tema: 'O Ano 8 traz o retorno do que foi construído nos anos anteriores. Em 2027, é hora de negociar, assumir autoridade e cuidar dos números de perto — dinheiro, reconhecimento e posição ganham destaque depois da pausa do Ano 7. Poder e responsabilidade andam juntos neste ciclo: quanto mais você assume o controle da própria situação financeira e profissional, mais o ano devolve em resultado concreto.',
    significado: 'O Ano Pessoal 8 em 2027 é o ano da colheita material dentro do ciclo de nove anos. Depois da introspecção do Ano 7, a numerologia descreve este período como o de resultados visíveis: promoções, negócios que se concretizam, dinheiro que estava em aberto sendo resolvido.\n\nO que diferencia um Ano 8 bem aproveitado de um ano frustrante é a disposição para assumir responsabilidade e negociar diretamente, em vez de esperar que o reconhecimento chegue por si só. É um ano que recompensa quem pede o que é seu com clareza.',
    amor: 'Relações que envolvem questões práticas — moradia, finanças compartilhadas, planejamento a longo prazo — ganham espaço. É um ano em que decisões de peso sobre o relacionamento saem do campo das ideias para o concreto.',
    trabalho: 'Promoções, negociações salariais e fechamento de negócios importantes têm mais chance de avançar. É o momento de assumir mais responsabilidade, não de evitá-la por medo da exposição.',
    dinheiro: 'É um dos anos mais favoráveis para negociar valores, cobrar o que é devido e fechar contratos que estavam travados. Também pede atenção redobrada aos números: o que não é acompanhado de perto pode escapar do controle.',
    autocuidado: 'A pressão por resultado pode ocupar todo o espaço da agenda. Separar um tempo fixo de descanso, mesmo num ano de tanta cobrança externa, evita que o corpo pague a conta do sucesso profissional.',
  },
  9: {
    titulo: 'Ano 9: o ano do fechamento',
    tema: 'O Ano 9 encerra o ciclo de nove anos. Em 2027, é hora de terminar o que já cumpriu o papel, soltar o que não serve mais e abrir espaço para o próximo Ano 1. Começos grandes rendem menos agora; fechamentos bem feitos rendem muito. É um ano de olhar para trás com honestidade, perdoar o que precisa ser perdoado e se despedir do que já deu o que tinha para dar.',
    significado: 'O Ano Pessoal 9 em 2027 fecha o ciclo de nove anos que, para muita gente, começou com um Ano Pessoal 1 em algum momento anterior. A numerologia descreve este período como o da revisão: olhar para os últimos nove anos, reconhecer o que foi conquistado e encerrar o que ainda estava em aberto antes que o próximo ciclo comece.\n\nIniciar projetos grandes num Ano 9 costuma custar mais caro do que esperar o Ano 1 seguinte — a energia deste ano favorece terminar, não começar. Relações, trabalhos e hábitos que já cumpriram o seu papel se encerram sozinhos, com ou sem a cooperação da pessoa.',
    amor: 'Relações que já não têm mais o que entregar se encerram neste ano, com ou sem conflito. Para quem segue numa relação sólida, é um ano de perdão e de fechar mágoas antigas antes de seguir adiante.',
    trabalho: 'É o momento de terminar projetos pendentes e encerrar o que já não faz sentido continuar. Novos empreendimentos grandes rendem mais se esperarem o próximo Ano 1, em 2028.',
    dinheiro: 'Dívidas antigas, pendências e contas em aberto pedem resolução neste ano. É um ano melhor para fechar o que está pendente do que para começar um investimento de longo prazo.',
    autocuidado: 'Encerrar ciclos costuma trazer um misto de alívio e tristeza. Dar espaço para esse processo, em vez de se cobrar para "já estar bem", é a forma mais honesta de atravessar o Ano 9.',
  },
};

/** Uma frase curta por Mês Pessoal (1–9), reaproveitada nos 12 meses de quem tem aquele Ano Pessoal. */
export const FRASE_MES_PESSOAL_2027 = {
  1: 'Mês de abrir algo novo: dê o primeiro passo antes de ter certeza total.',
  2: 'Mês de parceria: escute mais e decida em conjunto, sem forçar o ritmo do outro.',
  3: 'Mês de aparecer: comunique o que você está construindo, em vez de guardar para depois.',
  4: 'Mês de base: organize a rotina e cumpra o que já foi prometido.',
  5: 'Mês de movimento: mude de rota se o plano atual parou de funcionar.',
  6: 'Mês de cuidado: dedique tempo à família e aos compromissos já assumidos.',
  7: 'Mês de pausa: estude, reflita e evite decisões tomadas às pressas.',
  8: 'Mês de resultado: negocie com firmeza e cobre o que é seu.',
  9: 'Mês de fechamento: termine o que está pendente antes de começar outra coisa.',
};

export const NOME_MES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

/**
 * Nota sobre número mestre (11 -> base 2, 22 -> base 4), mostrada na
 * calculadora quando a soma passa por um deles antes do dígito final
 * (lib/numerologia.js). O número exibido no resultado continua 1–9; isso é
 * só uma camada a mais de informação.
 */
export const MESTRE_ANO_PESSOAL_2027 = {
  11: { base: 2, frase: 'Seu ano é 11, um número mestre. A base dele é a energia do Ano 2, que você lê abaixo, com uma intensidade maior.' },
  22: { base: 4, frase: 'Seu ano é 22, um número mestre. A base dele é a energia do Ano 4, que você lê abaixo, com uma intensidade maior.' },
};

/** Os 12 meses de 2027 com número e frase, a partir do Ano Pessoal. */
export function mesesDoAno(anoPessoal) {
  return mesesPessoais2027(anoPessoal).map(({ mes, numero }) => ({
    mes,
    nome: NOME_MES[mes - 1],
    numero,
    frase: FRASE_MES_PESSOAL_2027[numero],
  }));
}

/** Resultado completo da calculadora a partir de uma data de nascimento ISO. */
export function resultadoAnoPessoal2027(dataNascimentoISO) {
  const calc = anoPessoal2027(dataNascimentoISO);
  if (!calc) return null;
  const { numero, mestre } = calc;
  return {
    numero,
    mestre,
    mestreFrase: mestre ? MESTRE_ANO_PESSOAL_2027[mestre].frase : null,
    ...ANO_PESSOAL_2027[numero],
    meses: mesesDoAno(numero),
  };
}

export const FAQ_ANO_PESSOAL_2027 = [
  {
    p: 'O que é o Ano Pessoal?',
    r: 'É um número da numerologia que muda todo ano e mostra o tema do seu ciclo atual — o que o ano favorece e o que pede atenção. Ele é diferente do Número de Vida, que é fixo e não muda nunca.',
  },
  {
    p: 'Como calcular o Ano Pessoal de 2027?',
    r: 'Some os dígitos do dia e do mês do seu nascimento com os dígitos de 2027 (2+0+2+7). Reduza o resultado somando os algarismos de novo até sobrar um número só, de 1 a 9.',
  },
  {
    p: 'Quando o Ano Pessoal de 2027 começa?',
    r: 'Em 1º de janeiro de 2027. Até essa data, o seu Ano Pessoal ainda é o de 2026.',
  },
];

export function metaPrincipal2027() {
  const title = 'Ano Pessoal 2027: calcule o seu grátis | Intuitive Concept';
  const description = 'Descubra o seu Ano Pessoal em 2027 pela numerologia: o tema do ano, amor, trabalho, dinheiro, autocuidado e o Mês Pessoal de cada um dos 12 meses. Cálculo grátis e na hora.';
  return { title, description, url: `${BASE_URL}/ano-pessoal-2027` };
}

export function metaDoAnoPessoal2027(numero) {
  const dados = ANO_PESSOAL_2027[numero];
  if (!dados) return null;
  const title = `Ano Pessoal ${numero} em 2027: significado e previsão | Intuitive Concept`;
  const description = `O que o Ano Pessoal ${numero} significa em 2027: o tema do ano, amor, trabalho, dinheiro e autocuidado, pela numerologia.`;
  return { title, description, url: `${BASE_URL}/ano-pessoal-2027/${numero}` };
}

/** A conta do exemplo fixo (EXEMPLO_DATA), pro texto explicativo da calculadora. */
export function exemploConta() {
  return contaAnoPessoal2027(EXEMPLO_DATA.iso);
}
