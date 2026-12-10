// lib/tarotNascimento.js — "A sua carta de nascimento" (/tarot): a data de
// nascimento reduzida a um número de 1 a 22, que aponta um Arcano Maior fixo
// pra vida inteira. Método padrão (Mary K. Greer): dia + mês + ano, cada um
// como número (não dígito a dígito), depois reduz a soma total até sobrar
// ≤ 22 — não até 1 dígito como o Número de Vida, porque são 22 Arcanos, não
// 9 números. Quando a redução dá exatamente 22, a carta é O Louco (id 0): nas
// tabelas de carta de nascimento, O Louco costuma levar também o número 22,
// já que ele não tem número próprio no baralho (é o "sem número"/zero).
//
// Puro e client-safe (vai pro navegador, junto com lib/tarot.js). Os 22
// parágrafos abaixo são texto novo, pensado como tema de fundo que atravessa
// a vida inteira — diferente do "significado" de lib/tarot.js (o que a carta
// pede numa leitura pontual). Mesma regra de marca de sempre, mais "tende
// a"/"tendem a" (hedge) e "você mesma/mesmo" (marca gênero) — nenhum dos dois
// pega no lib/socialEditorial#problemasDoTexto sitewide (ele serve a conteúdo
// de vozes diferentes, onde "tende a" aparece em contexto legítimo, ex.
// lib/blogPosts.js), então o teste deste arquivo confere os dois à parte
// (tests/tarotNascimento.test.js).

/**
 * @param {string} dataISO "YYYY-MM-DD"
 * @returns {{ arcanoId: number, conta: string }}
 */
export function calcularCartaDeNascimento(dataISO) {
  const [ano, mes, dia] = String(dataISO).split('-').map(Number);
  let soma = dia + mes + ano;
  const etapas = [`${dia} + ${mes} + ${ano} = ${soma}`];
  while (soma > 22) {
    const ds = String(soma).split('').map(Number);
    soma = ds.reduce((a, b) => a + b, 0);
    etapas.push(`${ds.join(' + ')} = ${soma}`);
  }
  const arcanoId = soma === 22 ? 0 : soma;
  return { arcanoId, conta: etapas.join(' → ') };
}

/** Parágrafo grátis da carta de nascimento, por id de lib/tarot.js. */
export const CARTA_NASCIMENTO_TEXTO = {
  0: 'Sua carta de nascimento é O Louco. Ao longo da vida, o tema que mais se repete é o de começar sem ter todas as respostas prontas: experimentar, arriscar o primeiro passo e aprender andando, em vez de esperar a certeza total antes de agir.',
  1: 'Sua carta de nascimento é O Mago. O tema que atravessa sua vida é o de transformar ideia em ação concreta: você tem as ferramentas certas à mão e aprende, ano após ano, a usá-las com intenção em vez de deixá-las paradas.',
  2: 'Sua carta de nascimento é A Sacerdotisa. Um fio que se repete na sua vida é a relação entre o que você sente por dentro e o que o mundo espera que você diga em voz alta, e com o tempo você aprende a confiar mais na própria percepção.',
  3: 'Sua carta de nascimento é A Imperatriz. O tema de fundo na sua vida é o cuidado: o que você nutre com atenção, pessoas, projetos, ideias, cresce, e uma das suas aprendizagens de vida é lembrar de cuidar de si com a mesma dedicação.',
  4: 'Sua carta de nascimento é O Imperador. Ao longo da vida, você volta sempre à questão da estrutura: construir com método, organizar o que está ao seu redor e aprender onde termina a disciplina e começa a rigidez.',
  5: 'Sua carta de nascimento é O Hierofante. Um tema que acompanha sua vida é a relação com o que veio antes de você, tradições, famílias, grupos, e o quanto disso você escolhe seguir e o quanto decide questionar.',
  6: 'Sua carta de nascimento é Os Amantes. O fio condutor da sua vida é a escolha: momentos em que duas direções pedem decisão, e uma aprendizagem que se repete é decidir pelo que você valoriza, mesmo quando a opção mais confortável aponta para outro lado.',
  7: 'Sua carta de nascimento é O Carro. O tema que se repete na sua vida é o de manter o rumo em meio a forças que puxam para lados diferentes, aprendendo, com os anos, a reunir energia dispersa numa só direção.',
  8: 'Sua carta de nascimento é A Força. Um tema que atravessa sua vida é a diferença entre força e dureza: você aprende, ao longo do tempo, que presença e paciência pesam mais do que a pressão.',
  9: 'Sua carta de nascimento é O Eremita. O fio que se repete na sua vida é a necessidade de recuar de vez em quando: é no silêncio que as suas decisões mais importantes ganham clareza.',
  10: 'Sua carta de nascimento é A Roda da Fortuna. O tema de fundo na sua vida são os ciclos: fases que começam, terminam e dão lugar a outras, e uma aprendizagem que se repete é a de soltar o que já cumpriu o papel dele.',
  11: 'Sua carta de nascimento é A Justiça. Um tema que acompanha sua vida é a relação entre escolha e consequência: aprender a assumir o que vem das suas próprias decisões, com honestidade, mesmo quando isso custa algo.',
  12: 'Sua carta de nascimento é O Enforcado. O fio que se repete na sua vida é o valor da pausa: momentos em que parar de forçar, em vez de insistir, é o que muda o ângulo de uma situação travada.',
  13: 'Sua carta de nascimento é A Morte. No tarô, essa carta representa transformação: ciclos inteiros que precisam se encerrar para que um espaço novo possa se abrir, um tema que atravessa a vida inteira.',
  14: 'Sua carta de nascimento é A Temperança. O tema de fundo na sua vida é o equilíbrio entre opostos: aprender, aos poucos, a encontrar o meio-termo em áreas onde você vai de um extremo a outro.',
  15: 'Sua carta de nascimento é O Diabo. Um tema que se repete na sua vida é reconhecer os próprios padrões, hábitos e apegos que você ajuda a manter, e perceber que nomear o padrão já é o primeiro passo para soltá-lo.',
  16: 'Sua carta de nascimento é A Torre. O fio que atravessa sua vida é a ruptura que revela o que era falso: estruturas construídas sobre uma base que não era real caem, para dar lugar a algo mais verdadeiro.',
  17: 'Sua carta de nascimento é A Estrela. O tema que se repete na sua vida é a renovação depois de fases difíceis, e uma aprendizagem constante é a de permitir receber o que vem depois da tempestade, sem pressa.',
  18: 'Sua carta de nascimento é A Lua. Um fio que acompanha sua vida é a relação com o que fica nas sombras, medos e intuições pouco claras, e o quanto olhar para eles muda o resultado das suas escolhas.',
  19: 'Sua carta de nascimento é O Sol. O tema de fundo na sua vida é a clareza: momentos em que o que estava confuso se ilumina, e uma aprendizagem que se repete é a de se mostrar como você é, sem se esconder.',
  20: 'Sua carta de nascimento é O Julgamento. O fio que atravessa sua vida é o chamado para revisar a própria história: integrar o que já foi vivido antes de dar o próximo passo, em vez de carregar tudo sem olhar para trás.',
  21: 'Sua carta de nascimento é O Mundo. O tema que se repete na sua vida é a sensação de ciclos que se completam por inteiro: reconhecer o que foi construído antes de já sair correndo para o próximo.',
};

/** Gancho pro Manual depois do parágrafo grátis (sem IA, mesmo texto pras 22 cartas). */
export const ganchoCartaNascimento = (nomeDaCarta) => `No seu Manual: como ${nomeDaCarta} aparece junto do seu número de vida, e o que essa carta pede de você neste ano.`;
