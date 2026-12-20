// lib/tarot.js — 22 Arcanos Maiores + sorteio com chance de inversão.
// Vai pro navegador (usado pelo Seu Dia e pela página /tarot), então fica sem
// imports pesados de propósito.

import { diaBrasilia } from './quizEtapas.js';

export const ARCANOS_MAIORES = [
  {
    id: 0,
    nome: 'O Louco',
    simbolo: '🌟',
    palavrasChave: ['Início', 'Liberdade', 'Salto de fé'],
    significado: 'Um novo ciclo começa. Convite para agir sem certezas, confiar no movimento e deixar o controle de lado.',
    significadoInvertido: 'Impulsividade sem direção. O medo de errar paralisa o primeiro passo.',
        amor: 'No amor, o foco é abrir mão do roteiro pronto: começar algo novo sem saber exatamente onde vai dar.',
    trabalhoDinheiro: 'Na vida prática, uma virada pede coragem pra sair da rota conhecida, mesmo sem saber o caminho inteiro.',
    voce: 'Por dentro, o momento convida a começar de novo: dar o primeiro passo mesmo sem ter todas as respostas prontas.',
    conselho: 'Confiar no movimento ajuda: o primeiro passo importa mais do que ter o caminho inteiro planejado.',
    sombra: 'Vale observar a impulsividade sem direção: o medo de errar pode estar segurando o primeiro passo.',
  },
  {
    id: 1,
    nome: 'O Mago',
    simbolo: '✦',
    palavrasChave: ['Manifestação', 'Vontade', 'Ação criativa'],
    significado: 'Você tem as ferramentas. O momento pede uso consciente do que já existe em você, não espera.',
    significadoInvertido: 'Potencial disperso. Energia sem foco ou uso manipulado do poder pessoal.',
        amor: 'Agir é o que este momento pede no amor: dizer o que sente, procurar, dar o primeiro passo que estava parado.',
    trabalhoDinheiro: 'No trabalho e no dinheiro, os recursos já estão com você: habilidades, contatos, ideias que só esperam uma ação concreta.',
    voce: 'Na sua vida interior, o momento pede recomeçar: usar o que você já sabe fazer, com mais intenção do que antes.',
    conselho: 'Comece pelo que já está ao seu alcance: um recurso simples, usado com atenção, vale mais do que esperar por mais.',
    sombra: 'Um ponto de cuidado: energia e talento espalhados demais, sem foco que sustente uma ação só.',
  },
  {
    id: 2,
    nome: 'A Sacerdotisa',
    simbolo: '🌙',
    palavrasChave: ['Intuição', 'Mistério', 'Saber interno'],
    significado: 'A resposta já está em você. Momento de silêncio, escuta interna e confiança no que não é visível.',
    significadoInvertido: 'Desconexão da própria voz. Decisões guiadas por barulho externo, com pouco espaço pra percepção real.',
        amor: 'Nos relacionamentos, a questão central é a escuta interna: a resposta sobre o que fazer já está em você, antes de qualquer conselho de fora.',
    trabalhoDinheiro: 'No campo profissional, vale confiar na própria leitura da situação, mesmo sem todos os dados na mesa.',
    voce: 'Olhando pra dentro, o momento pede silêncio: parar de buscar respostas fora e escutar o que você já sabe.',
    conselho: 'A sugestão aqui é confiar na própria intuição: ela sabe mais sobre esta situação do que parece à primeira vista.',
    sombra: 'Repare na desconexão da própria voz: decisões levadas por opinião alheia, com pouco espaço pra ouvir a percepção real.',
  },
  {
    id: 3,
    nome: 'A Imperatriz',
    simbolo: '🌿',
    palavrasChave: ['Abundância', 'Criação', 'Cuidado'],
    significado: 'Ciclo de crescimento e cuidado. O que você nutre agora vai florescer. Cuidar sem perder de vista a própria necessidade.',
    significadoInvertido: 'Autocuidado negligenciado. Dar demais e receber de menos cria esgotamento invisível.',
        amor: 'No amor, o convite é nutrir com cuidado, sem esquecer de cuidar de quem cuida.',
    trabalhoDinheiro: 'Na vida prática, o foco é cultivar com constância o que já está em andamento, cuidando também do próprio limite.',
    voce: 'No seu momento interno, isso tem a ver com cuidar de quem cuida: dar à própria necessidade a mesma atenção dada aos outros.',
    conselho: 'Vale cuidar do que você já está cultivando, sem deixar a própria necessidade de lado.',
    sombra: 'Cuidado com o autocuidado deixado de lado: dar demais e receber de menos, sem notar o próprio limite.',
  },
  {
    id: 4,
    nome: 'O Imperador',
    simbolo: '⚔️',
    palavrasChave: ['Estrutura', 'Autoridade', 'Disciplina'],
    significado: 'Construção com método. Liderar a própria vida com clareza e estabelecer limites que protegem o que importa.',
    significadoInvertido: 'Rigidez ou abdicação de poder. Controle excessivo ou incapacidade de assumir responsabilidade.',
        amor: 'Nos relacionamentos, o que pesa agora é dar estrutura ao que importa: combinar limites claros, sem perder a abertura para o outro.',
    trabalhoDinheiro: 'Quando o assunto é trabalho ou dinheiro, construir com método é o que sustenta: organizar o que existe antes de assumir mais responsabilidade.',
    voce: 'No íntimo, tudo gira em torno de liderar a própria vida com clareza: decidir onde termina o cuidado e começa o controle em excesso.',
    conselho: 'A sugestão é estabelecer limites que protegem o que importa, sem transformar estrutura em rigidez.',
    sombra: 'Atenção à rigidez ou à abdicação de poder: controle em excesso de um lado, dificuldade de assumir responsabilidade do outro.',
  },
  {
    id: 5,
    nome: 'O Hierofante',
    simbolo: '🏛️',
    palavrasChave: ['Tradição', 'Orientação', 'Pertencimento'],
    significado: 'Buscar sabedoria em quem já caminhou. Respeitar o que foi construído sem perder a própria perspectiva.',
    significadoInvertido: 'Conformismo sufocante ou rebeldia sem direção. Romper regras sem saber o que construir no lugar.',
        amor: 'Na vida amorosa, o que foi herdado de exemplos anteriores pesa: respeitar o que funciona, sem deixar de questionar o que não serve mais.',
    trabalhoDinheiro: 'No lado prático, vale buscar orientação em quem já passou por um caminho parecido, sem abrir mão da própria leitura da situação.',
    voce: 'No seu momento interno, o que você aprendeu com quem veio antes pesa, e já é hora de questionar o que não serve mais com a própria experiência.',
    conselho: 'Ouvir quem já trilhou esse caminho faz diferença, guardando espaço pra própria perspectiva.',
    sombra: 'Um sinal pra observar: conformismo que sufoca ou rebeldia sem rumo, romper regras sem saber o que construir no lugar.',
  },
  {
    id: 6,
    nome: 'Os Amantes',
    simbolo: '💞',
    palavrasChave: ['Escolha', 'União', 'Valores'],
    significado: 'Um momento de decisão alinhada com o que você realmente valoriza, não com o que parece mais seguro.',
    significadoInvertido: 'Desalinhamento interno. Escolhas feitas por medo ou para agradar levam a caminhos errados.',
        amor: 'Uma escolha pesa no amor agora: entre o que é confortável e o que combina com os seus valores.',
    trabalhoDinheiro: 'Na rotina de trabalho, duas direções pedem decisão. A mais alinhada com os seus valores pesa mais do que a mais segura.',
    voce: 'No íntimo, vale revisitar se as escolhas recentes combinam com o que você valoriza de verdade.',
    conselho: 'Decidir a partir dos seus valores é o caminho, deixando de lado o que só parece mais confortável.',
    sombra: 'Vale notar o desalinhamento interno: escolhas feitas por medo ou pra agradar, afastadas do que combina de verdade.',
  },
  {
    id: 7,
    nome: 'O Carro',
    simbolo: '🏹',
    palavrasChave: ['Conquista', 'Direção', 'Determinação'],
    significado: 'Avançar com foco. Você tem o que é preciso para vencer, mas exige dominar impulsos contrários.',
    significadoInvertido: 'Dispersão de energia. Forças internas conflitantes travam o movimento mesmo quando o caminho está claro.',
        amor: 'No amor, a prioridade é manter o rumo: duas vontades internas puxando pra lados diferentes pedem a mesma direção.',
    trabalhoDinheiro: 'Na vida prática, avançar com foco é o que conta, reunindo numa só direção a energia que hoje está dispersa.',
    voce: 'Internamente, o momento chama pra dominar impulsos contrários: a direção já está clara, falta reunir a energia pra seguir nela.',
    conselho: 'Focar numa só direção ajuda: a energia reunida vale mais do que a dispersa em várias frentes.',
    sombra: 'Fica o alerta para a dispersão de energia: forças internas puxando em direções opostas, mesmo com o caminho claro.',
  },
  {
    id: 8,
    nome: 'A Força',
    simbolo: '🦁',
    palavrasChave: ['Coragem', 'Paciência', 'Domínio suave'],
    significado: 'O verdadeiro poder não grita. Agir com presença e gentileza é mais efetivo que força bruta.',
    significadoInvertido: 'Dúvida sobre a própria capacidade. Ou uso de força onde sutileza resolveria.',
        amor: 'Para o amor, o que importa agora é a força tranquila: presença e paciência resolvem mais do que a pressão.',
    trabalhoDinheiro: 'No trabalho e no dinheiro, a questão central é sustentar com calma uma posição difícil, sem recorrer à pressão como primeira saída.',
    voce: 'Na própria vida interna, isso leva a confiar na própria capacidade: ela é maior do que a dúvida está deixando parecer.',
    conselho: 'Agir com presença e gentileza resolve mais do que a força bruta.',
    sombra: 'Atenção à dúvida sobre a própria capacidade: ou ao impulso de usar força onde sutileza resolveria melhor.',
  },
  {
    id: 9,
    nome: 'O Eremita',
    simbolo: '🕯️',
    palavrasChave: ['Solidão', 'Busca interior', 'Sabedoria'],
    significado: 'Recuar para dentro tem um propósito: o silêncio necessário para ouvir o que importa antes de agir.',
    significadoInvertido: 'Isolamento como fuga. Evitar conexão por medo de ser visto ou julgado.',
        amor: 'Na vida amorosa, o foco é a pausa com propósito: um tempo a sós pra ouvir o que importa antes de voltar a se aproximar.',
    trabalhoDinheiro: 'Nas finanças, recuar pra pensar é o que pede este momento: uma decisão importante pede silêncio antes da próxima ação.',
    voce: 'No seu mundo interno, o momento convida a buscar o silêncio necessário pra ouvir o que importa, sem transformar a pausa em fuga da própria vida.',
    conselho: 'Vale reservar um tempo a sós antes de agir: a clareza chega mais fácil no silêncio do que na pressa.',
    sombra: 'Vale observar o isolamento usado como fuga: evitar conexão por medo de ser visto ou julgado.',
  },
  {
    id: 10,
    nome: 'A Roda da Fortuna',
    simbolo: '☯️',
    palavrasChave: ['Ciclo', 'Mudança', 'Destino'],
    significado: 'Tudo muda. Um ciclo se fecha e outro começa. Soltar o que passou é o que permite o novo entrar.',
    significadoInvertido: 'Resistência à mudança. Apego ao que já não serve cria estagnação.',
        amor: 'Na vida amorosa, o ciclo que está virando pede espaço agora: um jeito antigo de se relacionar dando lugar a outro.',
    trabalhoDinheiro: 'Quando o assunto é trabalho ou dinheiro, a mudança de fase pede atenção agora: segurar o que já cumpriu o papel atrasa o que vem a seguir.',
    voce: 'Por dentro, o momento pede soltar o que já passou: é isso que abre espaço pro que vem a seguir.',
    conselho: 'Soltar o que já cumpriu o seu papel abre espaço, mesmo sem saber exatamente o que vem no lugar.',
    sombra: 'Um ponto de cuidado: resistência à mudança, apego ao que já não serve mais, segurando o movimento.',
  },
  {
    id: 11,
    nome: 'A Justiça',
    simbolo: '⚖️',
    palavrasChave: ['Equilíbrio', 'Verdade', 'Consequência'],
    significado: 'O tema agora é colher o que foi plantado. Honestidade total, com as escolhas feitas e as que ainda precisam ser feitas.',
    significadoInvertido: 'Desonestidade consigo mesmo. Evitar responsabilidade pelas próprias decisões.',
        amor: 'Nos relacionamentos, a honestidade com as próprias escolhas é o que pede cuidado agora: assumir o que já foi decidido, mesmo quando pesa.',
    trabalhoDinheiro: 'No lado prático, o que pesa agora é colher o resultado de decisões já tomadas, com clareza sobre o que ainda falta decidir.',
    voce: 'Olhando pra dentro, isso tem a ver com assumir a responsabilidade pelas próprias escolhas, sem transferir pra fora o que é seu de carregar.',
    conselho: 'Olhar com honestidade pra própria parte nessa situação já é um começo, antes de decidir o próximo passo.',
    sombra: 'Repare na desonestidade consigo mesmo: o hábito de evitar responsabilidade pelas próprias decisões.',
  },
  {
    id: 12,
    nome: 'O Enforcado',
    simbolo: '🌊',
    palavrasChave: ['Pausa', 'Entrega', 'Nova perspectiva'],
    significado: 'Parar voluntariamente muda o ângulo. O que parecia bloqueio pode ser o momento certo de soltar o controle.',
    significadoInvertido: 'Resistência à pausa. Forçar movimento quando o ciclo pede espera cria mais enredo.',
        amor: 'No campo afetivo, o foco é parar de forçar: soltar o controle muda o ângulo mais do que insistir no mesmo ponto.',
    trabalhoDinheiro: 'No dia a dia prático, a pausa estratégica é o que conta: esperar o momento certo muda o resultado mais do que empurrar agora.',
    voce: 'Na sua vida interior, tudo gira em torno de soltar o controle por um tempo: o que parecia travado pode só estar pedindo um ângulo novo.',
    conselho: 'Parar voluntariamente muda o ângulo mais do que continuar empurrando.',
    sombra: 'Cuidado com a resistência à pausa: forçar o movimento quando o momento pede espera só enreda mais.',
  },
  {
    id: 13,
    nome: 'A Morte',
    simbolo: '🌑',
    palavrasChave: ['Transformação', 'Fim de ciclo', 'Renascimento'],
    significado: 'Uma transformação em curso: o que precisa morrer para que algo novo possa nascer está pedindo passagem.',
    significadoInvertido: 'Agarrar-se ao que já acabou. Medo de transformação que atrasa o inevitável.',
        amor: 'Para o amor, a questão central é uma transformação necessária: uma fase precisa se encerrar pra outra começar de verdade.',
    trabalhoDinheiro: 'No campo profissional, o foco é encerrar um ciclo que já cumpriu o seu papel, pra abrir espaço ao que vem a seguir.',
    voce: 'No seu momento interno, isso leva a deixar morrer o que já não cabe mais, mesmo sem saber ainda o que vai nascer no lugar.',
    conselho: 'Permitir que um ciclo se feche é o que resolve, mesmo que isso doa, pra abrir espaço ao que ainda vai nascer.',
    sombra: 'Vale notar o apego ao que já acabou: o medo de transformar atrasando o que já pede encerramento.',
  },
  {
    id: 14,
    nome: 'A Temperança',
    simbolo: '✨',
    palavrasChave: ['Equilíbrio', 'Integração', 'Fluxo'],
    significado: 'Misturar opostos com sabedoria. O excesso em qualquer direção cria desequilíbrio, o meio é o caminho.',
    significadoInvertido: 'Extremos sem moderação. Excesso ou carência em alguma área da vida pedindo atenção.',
        amor: 'Quando o assunto é amor, o convite é encontrar o meio-termo entre dois extremos que puxam a relação pra lados opostos.',
    trabalhoDinheiro: 'No trabalho e no dinheiro, o que conta agora é equilibrar excesso e falta: nenhum extremo sustenta por muito tempo.',
    voce: 'No íntimo, o momento puxa pra misturar com sabedoria o que parece oposto, sem precisar escolher só um lado.',
    conselho: 'Buscar o meio-termo muda o resultado: o equilíbrio sustenta mais do que qualquer extremo.',
    sombra: 'Atenção aos extremos sem moderação: excesso numa área da vida e carência em outra, pedindo equilíbrio.',
  },
  {
    id: 15,
    nome: 'O Diabo',
    simbolo: '🔗',
    palavrasChave: ['Sombra', 'Apego', 'Ilusão de prisão'],
    significado: 'O que te prende, você criou. A corrente existe, mas não é tão pesada quanto parece. Liberdade começa em nomear o padrão.',
    significadoInvertido: 'Libertação que ainda não foi completada. Ver a corrente mas ainda não ter coragem de soltar.',
        amor: 'No terreno amoroso, o que pesa agora é um padrão que se repete: nomear o que prende já é o primeiro passo pra soltar.',
    trabalhoDinheiro: 'Na rotina de trabalho, um apego que pesa mais do que parece é o que pede cuidado agora: vale nomear o que está prendendo a situação.',
    voce: 'Internamente, isso é sobre olhar pro próprio padrão sem julgamento: a corrente existe, mas é mais leve do que parece de longe.',
    conselho: 'Nomear o padrão que está prendendo a situação é o primeiro passo pra soltar.',
    sombra: 'Um sinal pra observar: a corrente já foi vista, mas falta coragem de soltar de vez.',
  },
  {
    id: 16,
    nome: 'A Torre',
    simbolo: '⚡',
    palavrasChave: ['Ruptura', 'Revelação', 'Queda do falso'],
    significado: 'O que foi construído sobre base falsa vai cair. A ruptura dói mas limpa o terreno para algo real.',
    significadoInvertido: 'Resistência à queda inevitável. Sustentar o que já não funciona por medo do vazio.',
        amor: 'Na relação, a prioridade é a base frágil: promessas ou acordos sustentados mais por medo de perder do que por escolha de verdade.',
    trabalhoDinheiro: 'No lado prático, uma estrutura que já pede revisão chama atenção: um projeto, um cargo ou um acordo construído sobre uma base frágil.',
    voce: 'Internamente, o que ainda sustenta algo que já pede mudança merece revisão: hora de olhar pro que ficou pra trás.',
    conselho: 'Revisar o que está sustentado mais por medo do que por escolha é o caminho mais honesto agora.',
    sombra: 'Fica o alerta para sustentar algo que já pede revisão: o medo do vazio pode estar segurando uma queda necessária.',
  },
  {
    id: 17,
    nome: 'A Estrela',
    simbolo: '⭐',
    palavrasChave: ['Esperança', 'Renovação', 'Fé'],
    significado: 'Depois da tempestade, algo se restaura. Permita-se receber o que o momento está oferecendo sem pressa.',
    significadoInvertido: 'Descrença que bloqueia a recepção. Dificuldade de confiar que o ciclo bom pode acontecer.',
        amor: 'No campo afetivo, o que importa agora é a renovação depois de uma fase difícil: permitir-se receber o que está sendo oferecido, sem pressa.',
    trabalhoDinheiro: 'Quando o assunto é trabalho ou dinheiro, a questão central é a virada depois de um período apertado: um espaço se abrindo aos poucos.',
    voce: 'Na própria vida interna, o momento convida a confiar que um ciclo bom pode mesmo acontecer, mesmo depois de uma fase difícil.',
    conselho: 'Permitir-se receber o que o momento está oferecendo faz diferença, sem pressa e sem desconfiança.',
    sombra: 'Vale observar a descrença que bloqueia a recepção: dificuldade de confiar que um ciclo bom pode mesmo vir.',
  },
  {
    id: 18,
    nome: 'A Lua',
    simbolo: '🌕',
    palavrasChave: ['Ilusão', 'Inconsciente', 'Medo'],
    significado: 'O que está nas sombras influencia tudo. O que você evita olhar de frente é o que está ditando o resultado.',
    significadoInvertido: 'Confusão que se clarifica. Os medos perdem força quando expostos à consciência.',
        amor: 'Quando o assunto é amor, a questão central é o que fica nas sombras: um medo ou uma dúvida não dita pesando mais do que deveria.',
    trabalhoDinheiro: 'Nas finanças, o foco é a confusão que precisa de mais clareza antes da próxima decisão.',
    voce: 'Olhando pra dentro, o momento puxa pra olhar de frente pro que normalmente fica evitado: é isso que está pesando no resultado.',
    conselho: 'Olhar de frente pro que normalmente fica evitado abre espaço: os medos perdem força quando ganham consciência.',
    sombra: 'Repare na confusão que ainda paira: o medo que segue escondido pesa mais do que o que já foi olhado de frente.',
  },
  {
    id: 19,
    nome: 'O Sol',
    simbolo: '☀️',
    palavrasChave: ['Clareza', 'Vitalidade', 'Alegria'],
    significado: 'Clareza e energia. O que estava obscuro se ilumina. Momento de expressar e agir com autenticidade.',
    significadoInvertido: 'Brilho bloqueado. Dificuldade em se expressar ou receber reconhecimento por insegurança.',
        amor: 'No terreno amoroso, o convite é a clareza: o que estava confuso se ilumina, e dá pra se mostrar como é, sem esconder nada.',
    trabalhoDinheiro: 'No dia a dia prático, o que conta agora é a vitalidade: energia e clareza suficientes pra agir e aparecer pelo que já foi feito.',
    voce: 'No seu mundo interno, o momento chama pra se expressar com autenticidade, sem deixar a insegurança abafar o que já está claro.',
    conselho: 'Agir e se mostrar com autenticidade ajuda: a clareza já está aí, falta só usá-la.',
    sombra: 'Cuidado com o brilho bloqueado: insegurança dificultando se expressar ou receber reconhecimento.',
  },
  {
    id: 20,
    nome: 'O Julgamento',
    simbolo: '🔔',
    palavrasChave: ['Chamado', 'Reavaliação', 'Recomeço consciente'],
    significado: 'Um chamado para revisão profunda. O passado foi vivido, agora é hora de integrar e responder ao que a vida pede.',
    significadoInvertido: 'Autocrítica paralisante. Julgamento de si mesmo que impede o movimento necessário.',
        amor: 'Na relação, a prioridade é revisitar a própria história, antes de dar o próximo passo.',
    trabalhoDinheiro: 'Na rotina de trabalho, integrar o que já foi vivido pede atenção agora, antes de responder ao que a fase atual está pedindo.',
    voce: 'Por dentro, isso leva a parar de se julgar pelo que já passou, e usar essa experiência pra decidir o próximo passo.',
    conselho: 'Integrar o que já foi vivido é o que funciona, sem travar no julgamento sobre o que já passou.',
    sombra: 'Vale notar a autocrítica paralisante: julgar-se com dureza pode estar impedindo o movimento necessário.',
  },
  {
    id: 21,
    nome: 'O Mundo',
    simbolo: '🌍',
    palavrasChave: ['Completude', 'Realização', 'Integração'],
    significado: 'Um ciclo se completa com inteireza. Reconhecer o que foi construído e estar pronta para o próximo nível.',
    significadoInvertido: 'Ciclo incompleto. Sensação de estar quase lá mas algo ainda não foi integrado.',
        amor: 'No campo afetivo, reconhecer o que já foi construído pede espaço agora, antes de pensar no próximo passo da relação.',
    trabalhoDinheiro: 'Nas finanças, um ciclo se completando é o que pede cuidado agora: hora de reconhecer o que foi construído até aqui.',
    voce: 'Na sua vida interior, isso tem a ver com reconhecer a própria inteireza: o que foi construído já vale ser celebrado, mesmo com o que ainda falta.',
    conselho: 'Reconhecer o que já foi construído muda o resultado, antes de seguir pro próximo nível.',
    sombra: 'Um ponto de cuidado: o ciclo que ainda não se fechou, a sensação de quase lá, com algo que ainda falta integrar.',
  },
];

/**
 * Sorteia um arcano maior aleatoriamente.
 * 30% de chance de vir invertida.
 * @returns {{ id: number, nome: string, simbolo: string, palavrasChave: string[],
 *             significado: string, significadoInvertido: string, invertida: boolean }}
 */
export function sortearCarta() {
  const carta = ARCANOS_MAIORES[Math.floor(Math.random() * ARCANOS_MAIORES.length)];
  const invertida = Math.random() < 0.3;
  return { ...carta, invertida };
}

/** "A Roda da Fortuna" → "a-roda-da-fortuna" */
export function slugDoArcano(nome) {
  return nome.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/** Caminho da ilustração de 1909 (Pamela Colman Smith, domínio público) de uma carta. */
export const imagemDaCarta = (id) => `/tarot/1909/${String(id).padStart(2, '0')}-${slugDoArcano(ARCANOS_MAIORES[id].nome)}.webp`;

// ── Carta do dia (coletiva, igual pra todo mundo) ──────────────────────────
// Mesmo algoritmo de sorteio determinístico de lib/reelsInterativo.js
// (semente/aleatorio/embaralhar), duplicado aqui de propósito: aquele arquivo
// é só servidor (gera o Reels), e este precisa ir pro navegador. Usar a mesma
// semente (`carta:${dataISO}`) faz a "carta de hoje" do /tarot bater com a 1ª
// carta do Reels "Escolhe uma carta" do dia, quando esse formato está no ar.
function semente(texto) {
  let h = 2166136261;
  for (const c of String(texto)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return h;
}
function aleatorio(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function embaralhar(lista, seed) {
  const r = aleatorio(seed);
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * A carta coletiva do dia: a mesma pra todo mundo, sorteada pela data (sem
 * inversão — é uma leitura só, não pessoal).
 * @param {string} dataISO "YYYY-MM-DD" (default: hoje em Brasília)
 */
export function cartaDoDia(dataISO = diaBrasilia()) {
  return embaralhar(ARCANOS_MAIORES, semente(`carta:${dataISO}`))[0];
}

// Prompts em inglês para geração de imagem via Pollinations.ai
// NÃO incluir texto/nomes — o overlay é feito via HTML/CSS
export const TAROT_PROMPTS_EN = {
  'O Louco':           'joyful wanderer at cliff edge with small white dog, sun rising over mountain peaks, boundless horizon, carefree spirit, colorful knapsack',
  'O Mago':            'robed magician with wand raised toward sky, altar with chalice sword wand and pentacle, cosmic energy beams, infinity symbol above head',
  'A Sacerdotisa':     'veiled priestess seated between two marble pillars, crescent moon crown, scroll on lap, mysterious veil, sacred feminine power',
  'A Imperatriz':      'crowned empress on lush throne in forest, flowing golden robes, wheat field, pomegranates, Venus shield, divine feminine abundance',
  'O Imperador':       'armored emperor on carved stone throne, mountain peaks behind, golden ankh scepter, geometric patterns, sovereign authority',
  'O Hierofante':      'robed high priest on ornate sacred throne, two acolytes kneeling, triple crown, two crossed keys, sacred ceremony pillars',
  'Os Amantes':        'two figures beneath radiant archangel blessing, garden of eden, tree of knowledge, blazing sun above, divine union and choice',
  'O Carro':           'armored warrior on chariot pulled by black and white sphinxes, walled city, star canopy, victory and willpower',
  'A Força':           'graceful woman gently closing lion mouth with flowers, golden infinity symbol above head, lemniscate, gentle strength',
  'O Eremita':         'cloaked wise elder on snowy mountain peak holding lantern with six-pointed star, wooden staff, stars above, solitary wisdom',
  'A Roda da Fortuna': 'cosmic wheel with mystical symbols sphinx on top serpent descending, four winged creatures in corners, fate cycles universe',
  'A Justiça':         'robed figure holding balanced scales and upright sword, two stone pillars, red veil behind, cardinal virtue truth',
  'O Enforcado':       'serene figure hanging upside down from tau cross by one ankle, golden halo of light, hands behind back, surrender and new perspective',
  'A Morte':           'skeletal figure in black armor riding white horse, white rose banner, fallen king at feet, sun rising between towers',
  'A Temperança':      'winged angel pouring liquid between golden cups, one foot in water one on grass, mountain path and solar crown, divine alchemy',
  'O Diabo':           'horned baphomet on dark stone pedestal, two chained figures below, inverted pentagram torch, shadow materialism chains',
  'A Torre':           'stone tower struck by lightning bolt, crown flying off top, two figures falling into darkness, storm clouds dramatic light',
  'A Estrela':         'serene woman kneeling pouring water under eight-pointed starlit sky, birds in tree, hope renewal cosmic peace',
  'A Lua':             'full moon between two stone towers, wolf and dog howling at moon, crayfish emerging from dark pool, mysterious path into distance',
  'O Sol':             'radiant sun with human face shining, joyful child on white horse, abundant sunflowers, stone wall, pure vitality',
  'O Julgamento':      'archangel with golden trumpet above clouds, figures rising from open coffins below, mountains of ice, cosmic awakening rebirth',
  'O Mundo':           'dancing figure wrapped in purple sash inside victory wreath of leaves, four living creatures at corners, two wands, wholeness completion',
};
