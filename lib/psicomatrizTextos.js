// lib/psicomatrizTextos.js — conteúdo fixo da página pública
// /quadrado-de-pitagoras (Psicomatriz / Quadrado de Pitágoras). Sem IA:
// textos fixos por casa (1 a 9, pela quantidade de algarismos: vazia, 1, 2,
// 3, 4 ou 5+) e pelas 8 linhas (3 linhas, 3 colunas, 2 diagonais, pela soma
// das 3 casas). Puro, testado em tests/psicomatrizTextos.test.js contra
// lib/manualEstilo.js#problemasDeEstiloManual (gênero marcado, "você veio
// pra", hedge, promessa, contraste "não é X, é Y", linguagem de saúde).
//
// Origem: método MODERNO, inspirado na numerologia pitagórica (a tradição
// dos pitagóricos de reduzir tudo a números) — não é um método documentado
// de Pitágoras, nem milenar. A atribuição a "Alexandrov" aparece em fontes
// russas de numerologia, sem uma fonte primária localizada; por isso a
// página não nomeia um criador.

export const BASE_URL = 'https://intuitiveconcept.com.br';

export const EXEMPLO_DATA = { iso: '1994-12-21', rotulo: '21/12/1994' };

/** Nota sobre a variante "+19" (pedido da Bianca, dez/2026): sem fonte confirmada. */
export const NOTA_VARIANTE_2000 = 'Usamos a fórmula original do método, igual para qualquer ano de nascimento. Alguns sites somam 19 pra quem nasceu depois de 2000; essa variante não faz parte do método original.';

export const ORIGEM_TEXTO = 'A Psicomatriz (ou Quadrado de Pitágoras) é um método moderno de numerologia, inspirado na tradição pitagórica de reduzir datas a números. Não é um sistema milenar, nem foi criado por Pitágoras. A leitura é simbólica, a partir da sua data de nascimento — não é uma previsão nem um diagnóstico.';

/**
 * As 9 casas da grade (layout clássico, em colunas: 1-2-3 | 4-5-6 | 7-8-9).
 * `textos` por quantidade: '0' (vazia), '1', '2', '3', '4', '5' (5 ou mais).
 */
export const CASAS = {
  1: {
    titulo: 'Caráter',
    textos: {
      0: 'A casa do Caráter está vazia na sua grade. A sua vontade aparece mais pelas escolhas do dia a dia do que por um traço fixo de personalidade.',
      1: 'Um algarismo na casa do Caráter mostra vontade própria, mas ainda em construção — decidir fica mais fácil com prática e repetição.',
      2: 'Dois algarismos na casa do Caráter dão uma vontade equilibrada: firme o bastante pra decidir, flexível o bastante pra ouvir o outro lado.',
      3: 'Três algarismos na casa do Caráter marcam uma vontade forte: decisão rápida e dificuldade em aceitar ser contrariado.',
      4: 'Quatro algarismos na casa do Caráter concentram uma vontade muito forte, quase teimosia — rende em comando, custa em flexibilidade.',
      5: 'Cinco algarismos ou mais na casa do Caráter mostram uma vontade extrema: domínio de quem está por perto e pouco espaço pra ceder.',
    },
  },
  2: {
    titulo: 'Energia',
    textos: {
      0: 'A casa da Energia está vazia. A sensibilidade emocional se desenvolve com atenção consciente ao que você sente, mais do que por natureza.',
      1: 'Um algarismo na casa da Energia indica sensibilidade presente, mas discreta — as emoções aparecem sem tomar conta da cena.',
      2: 'Dois algarismos na casa da Energia trazem equilíbrio emocional: sensibilidade suficiente pra perceber o outro, sem se perder nisso.',
      3: 'Três algarismos na casa da Energia marcam alta sensibilidade: você capta detalhes emocionais que passam despercebidos pra maioria.',
      4: 'Quatro algarismos na casa da Energia concentram uma sensibilidade intensa, que pede descanso emocional regular pra não virar sobrecarga.',
      5: 'Cinco algarismos ou mais na casa da Energia mostram uma sensibilidade no limite: capta tudo ao redor, inclusive o que não quer captar.',
    },
  },
  3: {
    titulo: 'Interesse',
    textos: {
      0: 'A casa do Interesse está vazia. A curiosidade cresce aqui quando o assunto tem aplicação prática visível, em vez de vir pronta.',
      1: 'Um algarismo na casa do Interesse mostra curiosidade pontual: você se interessa fundo por um assunto de cada vez.',
      2: 'Dois algarismos na casa do Interesse trazem curiosidade equilibrada: espaço pra explorar mais de um assunto sem dispersar.',
      3: 'Três algarismos na casa do Interesse marcam curiosidade ampla: facilidade pra aprender coisas novas em várias áreas.',
      4: 'Quatro algarismos na casa do Interesse concentram uma curiosidade muito ampla, que pede foco pra não virar coisa inacabada.',
      5: 'Cinco algarismos ou mais na casa do Interesse mostram uma curiosidade sem limite: muitos começos, risco real de nenhum fim.',
    },
  },
  4: {
    titulo: 'Saúde',
    textos: {
      0: 'A casa da Saúde está vazia na grade. A resistência física aqui depende mais do cuidado diário do que de uma base automática.',
      1: 'Um algarismo na casa da Saúde indica resistência física moderada — o corpo responde bem quando o descanso é respeitado.',
      2: 'Dois algarismos na casa da Saúde trazem equilíbrio físico: energia suficiente pro dia a dia, sem exagero nem fragilidade.',
      3: 'Três algarismos na casa da Saúde marcam resistência física acima da média: o corpo aguenta rotinas puxadas com folga.',
      4: 'Quatro algarismos na casa da Saúde concentram muita resistência física, o que às vezes leva a ignorar sinais de cansaço real.',
      5: 'Cinco algarismos ou mais na casa da Saúde mostram uma resistência quase extrema — o corpo avisa tarde quando precisa parar.',
    },
  },
  5: {
    titulo: 'Lógica',
    textos: {
      0: 'A casa da Lógica está vazia. O raciocínio analítico se fortalece aqui com método e prática, mais do que com intuição pura.',
      1: 'Um algarismo na casa da Lógica mostra raciocínio presente, melhor quando apoiado em dados concretos do que em suposições.',
      2: 'Dois algarismos na casa da Lógica trazem raciocínio equilibrado: clareza pra organizar ideias sem perder a visão do todo.',
      3: 'Três algarismos na casa da Lógica marcam raciocínio forte: facilidade pra analisar, comparar e chegar a conclusões rápidas.',
      4: 'Quatro algarismos na casa da Lógica concentram um raciocínio muito analítico, que às vezes deixa o lado emocional da decisão de fora.',
      5: 'Cinco algarismos ou mais na casa da Lógica mostram um raciocínio extremamente analítico — difícil de convencer sem prova concreta.',
    },
  },
  6: {
    titulo: 'Trabalho',
    textos: {
      0: 'A casa do Trabalho está vazia. A habilidade manual aparece aqui com prática repetida, não de saída.',
      1: 'Um algarismo na casa do Trabalho indica disposição moderada pro trabalho prático, melhor em tarefas de curta duração.',
      2: 'Dois algarismos na casa do Trabalho trazem equilíbrio: disposição constante pro trabalho, sem excesso nem resistência.',
      3: 'Três algarismos na casa do Trabalho marcam forte disposição prática: você entrega trabalho manual ou operacional com facilidade.',
      4: 'Quatro algarismos na casa do Trabalho concentram uma disposição intensa pro trabalho, que pode ocupar tempo demais da rotina.',
      5: 'Cinco algarismos ou mais na casa do Trabalho mostram uma disposição ao trabalho quase sem limite — o descanso precisa ser agendado, não esperado.',
    },
  },
  7: {
    titulo: 'Sorte',
    textos: {
      0: 'A casa da Sorte está vazia. Aqui, o que funciona vem do esforço construído aos poucos, não de um dom pronto.',
      1: 'Um algarismo na casa da Sorte mostra um talento nato discreto, que precisa de uso repetido pra aparecer de verdade.',
      2: 'Dois algarismos na casa da Sorte trazem talentos natos equilibrados: facilidade em mais de uma área, sem depender só disso.',
      3: 'Três algarismos na casa da Sorte marcam talento nato forte: coisas saem com uma facilidade que chama atenção de quem vê de fora.',
      4: 'Quatro algarismos na casa da Sorte concentram talento nato em excesso, o que às vezes leva a não desenvolver esse dom com disciplina.',
      5: 'Cinco algarismos ou mais na casa da Sorte mostram um talento nato muito concentrado — o risco é confiar só nele e nunca treinar.',
    },
  },
  8: {
    titulo: 'Dever',
    textos: {
      0: 'A casa do Dever está vazia. O senso de responsabilidade se constrói aqui com compromissos assumidos aos poucos, não de forma automática.',
      1: 'Um algarismo na casa do Dever indica responsabilidade presente, mais forte quando o compromisso tem prazo claro.',
      2: 'Dois algarismos na casa do Dever trazem equilíbrio: responsabilidade suficiente pra cumprir o combinado sem virar rigidez.',
      3: 'Três algarismos na casa do Dever marcam forte senso de responsabilidade: compromisso assumido raramente fica pelo caminho.',
      4: 'Quatro algarismos na casa do Dever concentram um senso de dever muito forte, que às vezes assume responsabilidade além do necessário.',
      5: 'Cinco algarismos ou mais na casa do Dever mostram um senso de responsabilidade extremo — difícil delegar ou dizer não a um pedido.',
    },
  },
  9: {
    titulo: 'Memória',
    textos: {
      0: 'A casa da Memória está vazia. Anotar e repetir ajuda mais aqui do que confiar só na lembrança.',
      1: 'Um algarismo na casa da Memória mostra capacidade de memória moderada, melhor quando o conteúdo é repetido algumas vezes.',
      2: 'Dois algarismos na casa da Memória trazem equilíbrio: boa retenção de informação, sem exigir repetição constante.',
      3: 'Três algarismos na casa da Memória marcam memória forte: detalhes e datas ficam guardados sem muito esforço.',
      4: 'Quatro algarismos na casa da Memória concentram uma memória muito forte, que às vezes guarda detalhes antigos difíceis de soltar.',
      5: 'Cinco algarismos ou mais na casa da Memória mostram uma memória quase fotográfica — pouco se perde, inclusive o que seria mais leve esquecer.',
    },
  },
};

/**
 * As 8 linhas (3 linhas, 3 colunas, 2 diagonais), nomeadas pelas 3 casas que
 * combinam. `textos` por soma das 3 casas: 'vazia' (0), 'baixa' (1–2),
 * 'media' (3–4), 'alta' (5+).
 */
export const LINHAS_TEXTOS = {
  linha1: {
    titulo: 'Caráter, Energia e Interesse',
    casas: [1, 2, 3],
    textos: {
      vazia: 'Essa combinação de vontade, sensibilidade e curiosidade não aparece forte na sua grade — o jeito de agir se apoia mais nas outras casas.',
      baixa: 'Vontade, sensibilidade e curiosidade aparecem em doses moderadas: um jeito de agir mais observador do que impulsivo.',
      media: 'Vontade, sensibilidade e curiosidade aparecem com força parecida: decisão, emoção e interesse costumam andar juntos nas suas escolhas.',
      alta: 'Vontade, sensibilidade e curiosidade se concentram bastante nessa linha: um jeito de agir intenso, que sente e decide rápido.',
    },
  },
  linha2: {
    titulo: 'Saúde, Lógica e Trabalho',
    casas: [4, 5, 6],
    textos: {
      vazia: 'Saúde, raciocínio e disposição pro trabalho não se destacam nessa linha — o corpo e a rotina pedem construção mais consciente.',
      baixa: 'Saúde, raciocínio e disposição pro trabalho aparecem em doses moderadas: uma base física e mental estável, sem grandes picos.',
      media: 'Saúde, raciocínio e disposição pro trabalho aparecem com força parecida: uma base física e mental sólida pra sustentar a rotina.',
      alta: 'Saúde, raciocínio e disposição pro trabalho se concentram bastante nessa linha: capacidade grande de produzir, com atenção ao limite do corpo.',
    },
  },
  linha3: {
    titulo: 'Sorte, Dever e Memória',
    casas: [7, 8, 9],
    textos: {
      vazia: 'Talento nato, responsabilidade e memória não se destacam nessa linha — o que vem de fora conta menos do que o que se constrói.',
      baixa: 'Talento nato, responsabilidade e memória aparecem em doses moderadas: dons discretos, que crescem com uso.',
      media: 'Talento nato, responsabilidade e memória aparecem com força parecida: facilidade natural, cumprida com compromisso real.',
      alta: 'Talento nato, responsabilidade e memória se concentram bastante nessa linha: muito potencial pronto, que pede disciplina pra não se perder.',
    },
  },
  coluna1: {
    titulo: 'Caráter, Saúde e Sorte',
    casas: [1, 4, 7],
    textos: {
      vazia: 'Vontade, saúde e talento nato não se destacam nessa coluna — a base de ação se apoia mais no esforço construído do que num traço de nascença.',
      baixa: 'Vontade, saúde e talento nato aparecem em doses moderadas: uma base de ação estável, sem grandes extremos.',
      media: 'Vontade, saúde e talento nato aparecem com força parecida: uma base sólida pra agir e sustentar o que é decidido.',
      alta: 'Vontade, saúde e talento nato se concentram bastante nessa coluna: uma base de ação forte, com espaço de sobra pra realizar.',
    },
  },
  coluna2: {
    titulo: 'Energia, Lógica e Dever',
    casas: [2, 5, 8],
    textos: {
      vazia: 'Sensibilidade, raciocínio e responsabilidade não se destacam nessa coluna — o dia a dia pede mais estrutura externa pra se organizar.',
      baixa: 'Sensibilidade, raciocínio e responsabilidade aparecem em doses moderadas: uma rotina organizada sem rigidez.',
      media: 'Sensibilidade, raciocínio e responsabilidade aparecem com força parecida: facilidade pra organizar o dia a dia e cumprir o combinado.',
      alta: 'Sensibilidade, raciocínio e responsabilidade se concentram bastante nessa coluna: rotina muito organizada, às vezes rígida demais.',
    },
  },
  coluna3: {
    titulo: 'Interesse, Trabalho e Memória',
    casas: [3, 6, 9],
    textos: {
      vazia: 'Curiosidade, disposição pro trabalho e memória não se destacam nessa coluna — os talentos aqui pedem mais repetição pra firmar.',
      baixa: 'Curiosidade, disposição pro trabalho e memória aparecem em doses moderadas: talentos presentes, que crescem com prática.',
      media: 'Curiosidade, disposição pro trabalho e memória aparecem com força parecida: facilidade real pra aprender e aplicar o que aprende.',
      alta: 'Curiosidade, disposição pro trabalho e memória se concentram bastante nessa coluna: grande capacidade de aprender, lembrar e produzir.',
    },
  },
  diagonal1: {
    titulo: 'Caráter, Lógica e Memória',
    casas: [1, 5, 9],
    textos: {
      vazia: 'Vontade, raciocínio e memória não se destacam nessa diagonal — decisões se apoiam mais na intuição do momento do que no planejamento.',
      baixa: 'Vontade, raciocínio e memória aparecem em doses moderadas: um jeito de decidir equilibrado entre pensar e sentir.',
      media: 'Vontade, raciocínio e memória aparecem com força parecida: facilidade pra planejar e lembrar o que já funcionou antes.',
      alta: 'Vontade, raciocínio e memória se concentram bastante nessa diagonal: planejamento forte, apoiado numa memória que raramente falha.',
    },
  },
  diagonal2: {
    titulo: 'Interesse, Lógica e Sorte',
    casas: [3, 5, 7],
    textos: {
      vazia: 'Curiosidade, raciocínio e talento nato não se destacam nessa diagonal — o aprendizado aqui pede mais tempo e repetição.',
      baixa: 'Curiosidade, raciocínio e talento nato aparecem em doses moderadas: facilidade discreta pra aprender coisas novas.',
      media: 'Curiosidade, raciocínio e talento nato aparecem com força parecida: facilidade real pra entender assuntos novos com rapidez.',
      alta: 'Curiosidade, raciocínio e talento nato se concentram bastante nessa diagonal: muita facilidade pra aprender, que rende mais com prática que com talento sozinho.',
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
