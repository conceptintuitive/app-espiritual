// lib/psicomatrizTextos.js: conteúdo fixo da página pública
// /quadrado-de-pitagoras (Psicomatriz / Quadrado de Pitágoras). Sem IA:
// textos fixos por casa (1 a 9, pela quantidade de algarismos: vazia, 1, 2,
// 3, 4 ou 5+) e pelas 8 linhas (3 linhas, 3 colunas, 2 diagonais, pela soma
// das 3 casas), com os nomes tradicionais do método (dez/2026, pedido da
// Bianca: Propósito, Família, Hábitos e estabilidade, Autoestima, Vida
// material e dinheiro, Talento, Espiritualidade, Temperamento; a diagonal
// do Temperamento é descrita sem conteúdo sexual, de propósito). Os textos
// de 4 e 5+ de cada casa trazem força e custo juntos ("X muito forte: ...
// O custo é Y, então vale Z"), sempre com o lado forte primeiro. Puro,
// testado em tests/psicomatrizTextos.test.js contra
// lib/manualEstilo.js#problemasDeEstiloManual (gênero marcado, "você veio
// pra", hedge, promessa, contraste "não é X, é Y", linguagem de saúde) e
// contra um teste dedicado que varre o arquivo atrás de travessão e do
// contraste invertido (vírgula seguida da palavra "não" - tipo "agendado
// e não esperado"): o método usa só afirmação direta.
//
// Origem: método MODERNO, inspirado na numerologia pitagórica (a tradição
// dos pitagóricos de reduzir tudo a números). Não é um método documentado
// de Pitágoras, nem milenar. A atribuição a "Alexandrov" aparece em fontes
// russas de numerologia, sem uma fonte primária localizada; por isso a
// página não nomeia um criador.

export const BASE_URL = 'https://intuitiveconcept.com.br';

export const EXEMPLO_DATA = { iso: '1994-12-21', rotulo: '21/12/1994' };

/** Nota sobre a variante "+19" (pedido da Bianca, dez/2026): sem fonte confirmada. */
export const NOTA_VARIANTE_2000 = 'Usamos a fórmula original do método, igual para qualquer ano de nascimento. Alguns sites somam 19 pra quem nasceu depois de 2000; essa variante não faz parte do método original.';

export const ORIGEM_TEXTO = 'A Psicomatriz (ou Quadrado de Pitágoras) é um método moderno de numerologia, inspirado na tradição pitagórica de reduzir datas a números. Não é um sistema milenar, nem foi criado por Pitágoras. A leitura é simbólica, a partir da sua data de nascimento. Não é uma previsão nem um diagnóstico.';

/**
 * As 9 casas da grade (layout clássico, em colunas: 1-2-3 | 4-5-6 | 7-8-9).
 * `textos` por quantidade: '0' (vazia), '1', '2', '3', '4', '5' (5 ou mais).
 * Os textos de '4' e '5' trazem força e custo juntos, de propósito.
 */
export const CASAS = {
  1: {
    titulo: 'Caráter',
    textos: {
      0: 'A casa do Caráter está vazia na sua grade. A sua vontade aparece mais pelas escolhas do dia a dia do que por um traço fixo de personalidade.',
      1: 'Um algarismo na casa do Caráter mostra vontade própria, ainda em construção. Decidir fica mais fácil com prática e repetição.',
      2: 'Dois algarismos na casa do Caráter dão uma vontade equilibrada: firme o bastante pra decidir, flexível o bastante pra ouvir o outro lado.',
      3: 'Três algarismos na casa do Caráter marcam uma vontade forte: decisão rápida e dificuldade em aceitar um não.',
      4: 'Vontade muito forte, quase teimosia: rende em comando e em decisões rápidas. O custo é a flexibilidade, então vale treinar ouvir antes de decidir.',
      5: 'Vontade muito forte: você decide, assume o comando e faz acontecer. O custo é ceder pouco, então vale escolher bem onde insistir.',
    },
  },
  2: {
    titulo: 'Energia',
    textos: {
      0: 'A casa da Energia está vazia. O pique e a disposição do dia a dia crescem com sono regular e preparo físico, mais do que por natureza.',
      1: 'Um algarismo na casa da Energia indica disposição presente, ainda discreta. O pique aparece aos poucos, sem dominar o ambiente.',
      2: 'Dois algarismos na casa da Energia trazem energia equilibrada: disposição suficiente pro dia a dia, com espaço de sobra pra descansar.',
      3: 'Três algarismos na casa da Energia marcam energia alta: disposição forte, bom pique físico e um carisma que chama atenção no grupo.',
      4: 'Energia muito forte: disposição de sobra, pique físico alto e um carisma que naturalmente atrai gente ao redor. O custo é um ritmo difícil de desacelerar, então vale programar descanso de verdade.',
      5: 'Energia no limite: pique e carisma fortes o bastante pra puxar qualquer ambiente e liderar com naturalidade. O custo é a dificuldade de parar, então vale reservar tempo de descanso com a mesma disciplina que se dá ao trabalho.',
    },
  },
  3: {
    titulo: 'Interesse',
    textos: {
      0: 'A casa do Interesse está vazia. A afinidade com ordem, método e precisão técnica se constrói aqui pela prática, mais do que por inclinação natural.',
      1: 'Um algarismo na casa do Interesse mostra afinidade pontual com método e técnica: você se organiza bem quando o assunto pede precisão.',
      2: 'Dois algarismos na casa do Interesse trazem equilíbrio: gosto por ordem e precisão técnica, sem exigir rigidez constante.',
      3: 'Três algarismos na casa do Interesse marcam forte interesse por ciência e técnica: você busca entender como as coisas funcionam, com atenção a detalhes e processos.',
      4: 'Interesse por ciência e técnica muito forte: facilidade real pra entender sistemas, processos e detalhes técnicos. O custo é uma exigência de ordem e precisão difícil de relaxar, então vale aceitar imprecisão quando ela não muda o resultado.',
      5: 'Interesse por ciência, ordem e precisão no limite: você enxerga estrutura onde outros veem bagunça e corrige detalhes que quase ninguém nota. O custo é travar diante do que foge do método, então vale treinar lidar com imprevisto sem perder o rumo.',
    },
  },
  4: {
    titulo: 'Saúde',
    textos: {
      0: 'A casa da Saúde está vazia na grade. A resistência física aqui depende mais do cuidado diário do que de uma base automática.',
      1: 'Um algarismo na casa da Saúde indica resistência física moderada. O corpo responde bem quando o descanso é respeitado.',
      2: 'Dois algarismos na casa da Saúde trazem equilíbrio físico: energia suficiente pro dia a dia, sem exagero nem fragilidade.',
      3: 'Três algarismos na casa da Saúde marcam resistência física acima da média: o corpo aguenta rotinas puxadas com folga.',
      4: 'Resistência física muito forte: o corpo aguenta rotinas puxadas e se recupera rápido. O custo é ignorar sinais de cansaço real, então vale parar antes que o corpo obrigue a isso.',
      5: 'Resistência física no limite: o corpo responde bem a praticamente qualquer exigência física. O custo é um aviso tardio quando o limite chega, então vale criar pausas fixas na rotina em vez de esperar o corpo pedir.',
    },
  },
  5: {
    titulo: 'Lógica',
    textos: {
      0: 'A casa da Lógica está vazia. O raciocínio analítico se fortalece aqui com método e prática, mais do que com intuição pura.',
      1: 'Um algarismo na casa da Lógica mostra raciocínio presente, melhor quando apoiado em dados concretos do que em suposições.',
      2: 'Dois algarismos na casa da Lógica trazem raciocínio equilibrado: clareza pra organizar ideias sem perder a visão do todo.',
      3: 'Três algarismos na casa da Lógica marcam raciocínio forte: facilidade pra analisar, comparar e chegar a conclusões rápidas.',
      4: 'Raciocínio muito analítico: decisões bem fundamentadas, com baixa margem de erro técnico. O custo é deixar o lado emocional de fora, então vale abrir espaço pra escutar o que foge do dado e do número.',
      5: 'Raciocínio extremamente analítico: dificilmente alguém convence você sem prova concreta, e isso evita decisões por impulso. O custo é demorar demais pra decidir quando falta dado, então vale aceitar uma margem de incerteza às vezes.',
    },
  },
  6: {
    titulo: 'Trabalho',
    textos: {
      0: 'A casa do Trabalho está vazia. A habilidade manual aqui se constrói com prática repetida ao longo do tempo.',
      1: 'Um algarismo na casa do Trabalho indica disposição moderada pro trabalho prático, melhor em tarefas de curta duração.',
      2: 'Dois algarismos na casa do Trabalho trazem equilíbrio: disposição constante pro trabalho, sem excesso nem resistência.',
      3: 'Três algarismos na casa do Trabalho marcam forte disposição prática: você entrega trabalho manual ou operacional com facilidade.',
      4: 'Disposição pro trabalho muito forte: você produz bastante e entrega com qualidade, até em tarefas repetitivas. O custo é ocupar tempo demais da rotina com trabalho, então vale reservar hora fixa pra parar.',
      5: 'Disposição pro trabalho no limite: produtividade alta o tempo todo, em praticamente qualquer tarefa prática. O custo é não conseguir parar por conta própria, então o descanso precisa entrar na agenda como um compromisso fixo.',
    },
  },
  7: {
    titulo: 'Sorte',
    textos: {
      0: 'A casa da Sorte está vazia. O que funciona aqui vem do esforço construído com o tempo, resultado de prática e repetição.',
      1: 'Um algarismo na casa da Sorte mostra um talento nato discreto, que precisa de uso repetido pra aparecer de verdade.',
      2: 'Dois algarismos na casa da Sorte trazem talentos natos equilibrados: facilidade em mais de uma área, sem depender só disso.',
      3: 'Três algarismos na casa da Sorte marcam talento nato forte: coisas saem com uma facilidade que chama atenção de quem vê de fora.',
      4: 'Talento nato em excesso: as coisas saem fáceis, sem muito esforço aparente. O custo é não desenvolver esse dom com disciplina, então vale treinar mesmo quando sai fácil de primeira.',
      5: 'Talento nato muito concentrado: as coisas saem fáceis em várias áreas ao mesmo tempo. O custo é confiar só no talento e nunca treinar de verdade, então vale praticar mesmo o que já sai bem.',
    },
  },
  8: {
    titulo: 'Dever',
    textos: {
      0: 'A casa do Dever está vazia. O senso de responsabilidade se constrói aqui aos poucos, com compromissos assumidos um de cada vez.',
      1: 'Um algarismo na casa do Dever indica responsabilidade presente, mais forte quando o compromisso tem prazo claro.',
      2: 'Dois algarismos na casa do Dever trazem equilíbrio: responsabilidade suficiente pra cumprir o combinado sem virar rigidez.',
      3: 'Três algarismos na casa do Dever marcam forte senso de responsabilidade: compromisso assumido raramente fica pelo caminho.',
      4: 'Senso de responsabilidade muito forte: compromisso cumprido quase sempre, mesmo sob pressão. O custo é assumir responsabilidade além do necessário, então vale perguntar antes se aquilo é mesmo seu.',
      5: 'Senso de responsabilidade no limite: compromisso levado a sério sempre, em qualquer circunstância. O custo é a dificuldade de delegar ou recusar um pedido, então vale treinar dizer que não dá antes de aceitar por hábito.',
    },
  },
  9: {
    titulo: 'Memória',
    textos: {
      0: 'A casa da Memória está vazia. Anotar e repetir ajuda mais aqui do que confiar só na lembrança.',
      1: 'Um algarismo na casa da Memória mostra capacidade de memória moderada, melhor quando o conteúdo é repetido algumas vezes.',
      2: 'Dois algarismos na casa da Memória trazem equilíbrio: boa retenção de informação, sem exigir repetição constante.',
      3: 'Três algarismos na casa da Memória marcam memória forte: detalhes e datas ficam guardados sem muito esforço.',
      4: 'Memória muito forte: detalhes, datas e conversas antigas ficam guardados com clareza, por anos. O custo é segurar lembranças difíceis de soltar, então vale praticar deixar ir o que já não serve.',
      5: 'Memória quase fotográfica: pouco se perde, incluindo detalhes que a maioria esqueceria sem esforço. O custo é lembrar até do que seria mais leve esquecer, então vale escolher conscientemente o que vale a pena revisitar.',
    },
  },
};

/**
 * As 8 linhas (3 linhas, 3 colunas, 2 diagonais), com os nomes tradicionais
 * do método. `textos` por soma das 3 casas: 'vazia' (0), 'baixa' (1–2),
 * 'media' (3–4), 'alta' (5+). `casas` tem que bater com lib/psicomatriz.js#LINHAS.
 */
export const LINHAS_TEXTOS = {
  linha1: {
    titulo: 'Autoestima',
    casas: [1, 2, 3],
    textos: {
      vazia: 'A linha da Autoestima não aparece forte na sua grade. A confiança em si cresce mais com conquistas concretas do que com certeza prévia.',
      baixa: 'A linha da Autoestima aparece em doses moderadas: confiança presente, que varia conforme o contexto e quem está por perto.',
      media: 'A linha da Autoestima aparece com boa força: confiança firme o bastante pra sustentar decisões mesmo sob questionamento alheio.',
      alta: 'A linha da Autoestima se concentra bastante na sua grade: confiança forte, quase inabalável diante de crítica. A atenção aqui é continuar ouvindo opinião de fora mesmo quando ela incomoda.',
    },
  },
  linha2: {
    titulo: 'Vida material e dinheiro',
    casas: [4, 5, 6],
    textos: {
      vazia: 'A linha da Vida material não aparece forte na sua grade. A relação com dinheiro se organiza mais por planejamento ativo do que por facilidade natural.',
      baixa: 'A linha da Vida material aparece em doses moderadas: equilíbrio financeiro possível, com atenção recomendada em períodos de gasto maior.',
      media: 'A linha da Vida material aparece com boa força: facilidade real pra organizar dinheiro e sustentar estabilidade financeira.',
      alta: 'A linha da Vida material se concentra bastante na sua grade: facilidade forte pra organizar recursos e cuidar do lado concreto da vida. A atenção aqui é equilibrar essa facilidade com outras medidas de sucesso na vida.',
    },
  },
  linha3: {
    titulo: 'Talento',
    casas: [7, 8, 9],
    textos: {
      vazia: 'A linha do Talento não aparece forte na sua grade. As habilidades aqui se constroem com prática repetida, mais do que com dom de nascença.',
      baixa: 'A linha do Talento aparece em doses moderadas: habilidades discretas, que crescem bastante com uso repetido.',
      media: 'A linha do Talento aparece com boa força: facilidade natural em mais de uma área, cumprida com disciplina real.',
      alta: 'A linha do Talento se concentra bastante na sua grade: muita facilidade natural em várias áreas ao mesmo tempo. A atenção aqui é escolher onde investir esse talento, em vez de espalhar energia entre frentes demais.',
    },
  },
  coluna1: {
    titulo: 'Propósito',
    casas: [1, 4, 7],
    textos: {
      vazia: 'A linha do Propósito não aparece forte na sua grade. O rumo de vida se define mais pela experiência do dia a dia do que por uma meta clara desde cedo.',
      baixa: 'A linha do Propósito aparece em doses moderadas: direção presente, mas ainda aberta a mudar de rumo com alguma frequência.',
      media: 'A linha do Propósito aparece com boa força: senso de direção presente, que ajuda a manter o foco em metas de médio prazo.',
      alta: 'A linha do Propósito se concentra bastante na sua grade: senso de missão forte, que empurra na direção de metas grandes mesmo diante de obstáculos. A atenção aqui é manter o presente no radar enquanto persegue o próximo objetivo.',
    },
  },
  coluna2: {
    titulo: 'Família',
    casas: [2, 5, 8],
    textos: {
      vazia: 'A linha da Família não aparece forte na sua grade. Os laços familiares pedem construção consciente, mais do que vêm prontos.',
      baixa: 'A linha da Família aparece em doses moderadas: vínculo presente, sem fusão nem distância extrema com quem é da sua família.',
      media: 'A linha da Família aparece com boa força: vínculo e senso de pertencimento fortes, que ajudam a sustentar decisões importantes da vida.',
      alta: 'A linha da Família se concentra bastante na sua grade: vínculo familiar forte, presente até em decisões que parecem individuais. A atenção aqui é separar o que é desejo próprio do que é expectativa de quem está por perto.',
    },
  },
  coluna3: {
    titulo: 'Hábitos e estabilidade',
    casas: [3, 6, 9],
    textos: {
      vazia: 'A linha de Hábitos e estabilidade não aparece forte na sua grade. A rotina se firma mais por repetição consciente do que por tendência natural.',
      baixa: 'A linha de Hábitos e estabilidade aparece em doses moderadas: alguma constância no dia a dia, com espaço pra variar de vez em quando.',
      media: 'A linha de Hábitos e estabilidade aparece com boa força: rotina firme o bastante pra sustentar compromissos de longo prazo.',
      alta: 'A linha de Hábitos e estabilidade se concentra bastante na sua grade: constância forte, que sustenta qualquer rotina por muito tempo. A atenção aqui é abrir espaço pra mudança quando ela realmente for necessária.',
    },
  },
  diagonal1: {
    titulo: 'Espiritualidade',
    casas: [1, 5, 9],
    textos: {
      vazia: 'A linha da Espiritualidade não aparece forte na sua grade. A conexão com algo maior se constrói mais pela prática e pela reflexão do que por uma busca espontânea.',
      baixa: 'A linha da Espiritualidade aparece em doses moderadas: interesse presente por questões maiores da vida, sem se tornar central no dia a dia.',
      media: 'A linha da Espiritualidade aparece com boa força: busca de sentido presente, que ajuda a atravessar momentos difíceis com mais clareza.',
      alta: 'A linha da Espiritualidade se concentra bastante na sua grade: busca por sentido forte, presente em praticamente toda decisão importante. A atenção aqui é equilibrar essa busca com as questões práticas do dia a dia.',
    },
  },
  diagonal2: {
    titulo: 'Temperamento',
    casas: [3, 5, 7],
    textos: {
      vazia: 'A linha do Temperamento não aparece forte na sua grade. O temperamento aqui é mais estável, com poucos picos de intensidade emocional.',
      baixa: 'A linha do Temperamento aparece em doses moderadas: reações emocionais presentes, mas controladas na maior parte do tempo.',
      media: 'A linha do Temperamento aparece com boa força: intensidade emocional presente, que aparece mais em momentos de pressão real.',
      alta: 'A linha do Temperamento se concentra bastante na sua grade: temperamento intenso, com reações fortes diante de qualquer provocação. A atenção aqui é dar um intervalo antes de reagir, pra escolher a resposta em vez de só sentir o impulso.',
    },
  },
};

/** Tier da linha (vazia/baixa/media/alta) a partir da soma das 3 casas. */
export function tierDaLinha(soma) {
  if (!soma) return 'vazia';
  if (soma <= 2) return 'baixa';
  if (soma <= 4) return 'media';
  return 'alta';
}

/** Chave de texto da casa ('0' a '5', onde '5' é "5 ou mais"). */
export function chaveDaCasa(quantidade) {
  return String(Math.min(quantidade || 0, 5));
}

export function metaPsicomatriz() {
  const title = 'Quadrado de Pitágoras e Psicomatriz: calcule grátis pela data de nascimento | Intuitive Concept';
  const description = 'Monte a sua Psicomatriz (Quadrado de Pitágoras) pela numerologia: os 4 números de trabalho, a grade 3×3 e o que cada casa e cada linha mostram. Cálculo grátis, com as contas passo a passo.';
  return { title, description, url: `${BASE_URL}/quadrado-de-pitagoras` };
}
