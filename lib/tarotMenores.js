// lib/tarotMenores.js — 56 Arcanos Menores do tarô (4 naipes × 14 cartas),
// fase seguinte à dos 22 Maiores (lib/tarot.js). Mesmos campos "fase 3" dos
// Maiores (significado, amor, trabalhoDinheiro, voce, conselho, sombra,
// essencia) e as mesmas regras de estilo e repetição (REGRA_SEM_CONTRASTE/
// REGRA_VOCABULARIO via lib/socialEditorial.js#problemasDoTexto; nenhuma
// fórmula de abertura repetida em mais de 2 das 14 cartas de um naipe, por
// campo — proporção equivalente ao "máx. 3 de 22" dos Maiores). Sem
// significadoInvertido: por ora os Menores só têm página de SEO (sem
// tiragem/sorteio/carta do dia), que não precisa de leitura invertida.
//
// Naipe entra um por PR (ver tests/tarotMenores.test.js): este arquivo
// começa só com `copas`; os outros três ficam como array vazio até o PR
// de cada um. `montarNaipe` deriva nome/slug/numero/imagem a partir da
// ordem fixa (Ás, Dois…Dez, Valete, Cavaleiro, Rainha, Rei) — a tabela de
// conteúdo (DADOS_*) só precisa dos 7 campos de texto, na ordem certa.
//
// Vai pro navegador (páginas de SEO, Server Components) — sem imports pesados.

import { slugDoArcano } from './tarot.js';

export const NAIPES = {
  copas: { nome: 'Copas', elemento: 'Água', simbolo: '🏆', tema: 'sentimentos, relações e intuição' },
  espadas: { nome: 'Espadas', elemento: 'Ar', simbolo: '⚔️', tema: 'pensamento, conflito e clareza' },
  paus: { nome: 'Paus', elemento: 'Fogo', simbolo: '🔥', tema: 'ação, vontade e iniciativa' },
  ouros: { nome: 'Ouros', elemento: 'Terra', simbolo: '🪙', tema: 'corpo, trabalho e dinheiro' },
};

export const ORDEM_NUMERO = ['Ás', 'Dois', 'Três', 'Quatro', 'Cinco', 'Seis', 'Sete', 'Oito', 'Nove', 'Dez', 'Valete', 'Cavaleiro', 'Rainha', 'Rei'];

function montarNaipe(naipeKey, cartas) {
  return cartas.map((c, i) => {
    const numero = i + 1;
    const nome = `${ORDEM_NUMERO[i]} de ${NAIPES[naipeKey].nome}`;
    const slug = slugDoArcano(nome);
    const imagem = `/tarot/1909/menores/${naipeKey}/${String(numero).padStart(2, '0')}-${slug}.webp`;
    return { naipe: naipeKey, numero, nome, slug, imagem, ...c };
  });
}

// ── Copas (Água — sentimentos, relações, intuição) ──────────────────────────

const DADOS_COPAS = [
  // Ás de Copas
  {
    significado: 'Um sentimento novo transborda. O coração se abre pra uma afeição, uma criação ou uma virada emocional que ainda está começando.',
    amor: 'Uma afeição nova (ou renovada) está se abrindo, com espaço pra sentir sem se proteger antes de precisar.',
    trabalhoDinheiro: 'Uma ideia ou proposta nasce com entusiasmo genuíno; vale dar o primeiro passo enquanto o ânimo está fresco.',
    voce: 'Há espaço pra sentir primeiro e entender depois: um sentimento novo pede atenção antes de qualquer explicação.',
    conselho: 'Deixar o sentimento aparecer sem precisar justificar já é suficiente por enquanto.',
    sombra: 'Vale observar o sentimento represado: a dificuldade de deixar algo novo entrar, ou de sentir sem controlar.',
    essencia: 'Deixe o sentimento novo entrar.',
  },
  // Dois de Copas
  {
    significado: 'Duas pessoas se encontram em pé de igualdade. Uma conexão nasce, ou se firma, com respeito mútuo.',
    amor: 'Uma troca equilibrada está em jogo: os dois lados dando e recebendo na mesma medida.',
    trabalhoDinheiro: 'Uma parceria de confiança firma essa fase: equipe, sociedade ou aliança que sustenta o que vem.',
    voce: 'O momento pede reconhecer quem está do seu lado e construir junto, sem disputar espaço.',
    conselho: 'Fortalecer a parceria que já existe é o que sustenta essa fase.',
    sombra: 'Um ponto de cuidado: o equilíbrio pode pender pra um lado só, sem a troca ser igual pros dois.',
    essencia: 'Construa junto, em pé de igualdade.',
  },
  // Três de Copas
  {
    significado: 'Uma alegria se multiplica quando é dividida. Celebração, encontro ou reconhecimento entre pessoas que torcem por você.',
    amor: 'A alegria de agora pede companhia: comemorar junto, não guardar pra si.',
    trabalhoDinheiro: 'Um resultado bom nasce de gente trabalhando junto; reconhecer o grupo importa tanto quanto o resultado.',
    voce: 'O momento convida à companhia: dividir uma conquista com quem torceu por ela.',
    conselho: 'Chamar quem já celebrou com você antes faz sentido agora.',
    sombra: 'Repare em comemorar sem quem importa: festejar isolado, ou só pra ser visto.',
    essencia: 'Comemore com quem torce por você.',
  },
  // Quatro de Copas
  {
    significado: 'O olhar está virado pra dentro, meio entediado com o que já tem. Uma oferta nova pode estar passando despercebida.',
    amor: 'O desânimo de agora pode estar escondendo uma oferta real que ainda não foi notada.',
    trabalhoDinheiro: 'Vale reparar numa oportunidade que já está na mesa, mesmo sem parecer empolgante à primeira vista.',
    voce: 'Isso tem a ver com sair do piloto automático: olhar de novo pro que já está disponível.',
    conselho: 'Olhar com atenção pro que já está oferecido pode revelar algo que passou despercebido.',
    sombra: 'Cuidado com a insatisfação sem causa clara: recusar o que é bom só porque não é novo.',
    essencia: 'Repare no que já está oferecido.',
  },
  // Cinco de Copas
  {
    significado: 'Uma perda pesa, mas nem tudo virou. Ainda há o que seguir de pé, mesmo que o olhar esteja fixo no que caiu.',
    amor: 'A mágoa de algo que não deu certo ainda dói, mas existe o que seguiu inteiro, só esperando ser visto.',
    trabalhoDinheiro: 'Um prejuízo ou uma decisão que não funcionou deixa peso, mas uma parte do plano ainda segue de pé.',
    voce: 'Vale virar o olhar: do que se perdeu pro que ainda está disponível, mesmo que doa.',
    conselho: 'Olhar pro que ainda está de pé pode abrir caminho, sem precisar fingir que nada se perdeu.',
    sombra: 'Um detalhe que pode passar batido: ficar preso no que caiu sem notar o que ainda resta.',
    essencia: 'Olhe pro que ainda está de pé.',
  },
  // Seis de Copas
  {
    significado: 'Uma lembrança boa volta à tona. Infância, afeto antigo ou um gesto simples de generosidade marcam o momento.',
    amor: 'Um afeto antigo, ou um jeito mais simples de cuidar, volta a fazer sentido agora.',
    trabalhoDinheiro: 'Um contato ou um jeito de trabalhar de outros tempos pode voltar a ser útil.',
    voce: 'Uma lembrança boa ajuda a lembrar quem você era antes de complicar as coisas.',
    conselho: 'Repetir um gesto simples, do jeito que já funcionou antes, já cabe agora.',
    sombra: 'Convém notar o apego ao passado: querer repetir algo que já não cabe do jeito que era.',
    essencia: 'Um gesto simples costuma bastar.',
  },
  // Sete de Copas
  {
    significado: 'Várias possibilidades aparecem ao mesmo tempo, mas nem todas são reais. O que falta agora é discernir.',
    amor: 'Várias possibilidades parecem boas de longe; vale conferir qual delas é concreta de verdade.',
    trabalhoDinheiro: 'Muitas ideias competem por atenção; escolher uma só pra testar evita se perder em fantasia.',
    voce: 'O convite é discernir: separar o que é real do que só parece bom de longe.',
    conselho: 'Escolher uma possibilidade concreta e testar ajuda a sair da fantasia.',
    sombra: 'O risco aqui é a indecisão por excesso de opção: sonhar com tudo sem escolher nada.',
    essencia: 'Escolha uma possibilidade real.',
  },
  // Oito de Copas
  {
    significado: 'Chega a hora de ir embora de algo que já deu o que tinha pra dar, mesmo que isso custe.',
    amor: 'Afastar-se de algo que já não enche mais pede coragem, mesmo sem ter certeza do que vem depois.',
    trabalhoDinheiro: 'Largar um projeto ou um caminho que não satisfaz mais é uma escolha válida, mesmo incompleta.',
    voce: 'Chegou a hora de ir embora de algo que já cumpriu seu papel, mesmo sem saber bem pra onde.',
    conselho: 'Sair de onde não faz mais sentido, mesmo sem destino certo, costuma valer a pena.',
    sombra: 'Vale observar quem fica só por hábito ou medo de recomeçar, mesmo sem sentido real ali.',
    essencia: 'Vá embora do que já não enche mais.',
  },
  // Nove de Copas
  {
    significado: 'Um desejo se realiza. Satisfação de verdade com o que já foi conquistado, sem precisar de mais nada agora.',
    amor: 'Um desejo do coração se realiza, ou já está bem perto disso.',
    trabalhoDinheiro: 'Um resultado concreto chega: o esforço valeu a pena e dá pra aproveitar.',
    voce: 'Isso tem a ver com reconhecer que já deu certo, em vez de já mirar o próximo desejo.',
    conselho: 'Aproveitar o que já se conquistou, sem pressa de ir atrás do próximo, faz bem agora.',
    sombra: 'Um ponto de cuidado: ter tudo no papel sem sentir prazer real nisso.',
    essencia: 'Aproveite o que já deu certo.',
  },
  // Dez de Copas
  {
    significado: 'Uma felicidade que dura aparece: família, lar ou uma relação que sustenta de verdade, sem drama.',
    amor: 'Uma relação que sustenta, com paz no dia a dia, é o que está em jogo agora.',
    trabalhoDinheiro: 'Uma base estável, financeira ou familiar, sustenta decisões maiores com mais segurança.',
    voce: 'O momento aponta pra uma felicidade que dura, feita de coisas simples repetidas com cuidado.',
    conselho: 'Cuidar do que já sustenta a paz em casa é o que conta agora.',
    sombra: 'Repare numa imagem de harmonia por fora que não bate com o que se sente por dentro.',
    essencia: 'Cuide do que já sustenta a paz.',
  },
  // Valete de Copas
  {
    significado: 'Uma notícia ou convite emocional chega, quase sempre ligado a criatividade, afeto ou um primeiro passo sensível.',
    amor: 'Um convite ou uma mensagem afetiva pode chegar, de um jeito mais sutil do que uma declaração direta.',
    trabalhoDinheiro: 'Uma ideia criativa ainda imatura pede espaço pra crescer, sem pressão de já dar certo.',
    voce: 'A curiosidade ajuda aqui: deixar entrar uma sensibilidade nova, mesmo sem saber onde ela vai dar.',
    conselho: 'Levar a sério um sentimento que ainda parece pequeno ou bobo pode fazer diferença.',
    sombra: 'Cuidado com a sensibilidade em excesso: levar tudo pro lado pessoal, até o que não é sobre você.',
    essencia: 'Leve a sério o que é pequeno.',
  },
  // Cavaleiro de Copas
  {
    significado: 'Um convite romântico ou uma proposta encantadora aparece, movida mais pelo coração do que pelo plano.',
    amor: 'Uma declaração ou um gesto romântico está no ar, sedutor, mas vale ver se tem chão embaixo.',
    trabalhoDinheiro: 'Uma proposta atraente aparece; antes de aceitar, vale conferir se ela se sustenta na prática.',
    voce: 'O chamado aqui é seguir o coração, com os pés ainda no chão, sem se perder no encanto.',
    conselho: 'Seguir o que emociona, mas conferir se tem base real antes de se comprometer, evita decepção.',
    sombra: 'Um detalhe que pode passar batido: palavras bonitas que não viram ação.',
    essencia: 'Siga o coração com os pés no chão.',
  },
  // Rainha de Copas
  {
    significado: 'Uma presença que acolhe sem se perder no sentimento do outro. Intuição e compaixão, com limite claro.',
    amor: 'Acolher o outro sem abrir mão do que sente é o que esse momento pede.',
    trabalhoDinheiro: 'Ler o clima emocional de um grupo ou negociação ajuda a agir com mais cuidado.',
    voce: 'A questão é acolher sem se perder: sentir fundo sem se dissolver no sentimento alheio.',
    conselho: 'Confiar na própria leitura emocional da situação costuma ser o caminho mais seguro agora.',
    sombra: 'Convém notar quando absorver o sentimento alheio tira de vista o que é seu.',
    essencia: 'Acolha sem se perder no sentimento alheio.',
  },
  // Rei de Copas
  {
    significado: 'Uma calma madura segura as emoções sem reprimi-las. Equilíbrio pra lidar com o que é difícil sem explodir nem fugir.',
    amor: 'Equilíbrio emocional ajuda a lidar com uma situação difícil sem drama nem fuga.',
    trabalhoDinheiro: 'Manter a calma numa negociação ou conflito evita uma decisão precipitada.',
    voce: 'Vale manejar o sentimento sem se deixar levar por ele: sentir e ainda assim decidir com clareza.',
    conselho: 'Dar um tempo antes de reagir, só até a emoção baixar, costuma evitar um erro.',
    sombra: 'O risco aqui é a calma que vira frieza: controlar tanto o sentimento que ele deixa de ser sentido.',
    essencia: 'Sinta e ainda assim decida com clareza.',
  },
];

export const CARTAS_MENORES = {
  copas: montarNaipe('copas', DADOS_COPAS),
  espadas: [],
  paus: [],
  ouros: [],
};

/** Todas as cartas prontas (naipes ainda vazios não aparecem), pra sitemap/listagens. */
export function todasAsCartasMenores() {
  return Object.values(CARTAS_MENORES).flat();
}

/** Uma carta pelo naipe e pelo slug (ou null). */
export function cartaMenorPorSlug(naipeKey, slug) {
  return (CARTAS_MENORES[naipeKey] || []).find((c) => c.slug === slug) || null;
}

/** Vizinhos dentro do mesmo naipe (o Rei volta pro Ás). */
export function vizinhosMenor(naipeKey, numero) {
  const cartas = CARTAS_MENORES[naipeKey] || [];
  const n = cartas.length;
  if (!n) return { anterior: null, proximo: null };
  return { anterior: cartas[(numero - 2 + n) % n], proximo: cartas[numero % n] };
}

const cortar = (texto, max) => (texto.length <= max ? texto : `${texto.slice(0, max - 1).trim()}…`);

/** <title> e description de uma página de Arcano Menor. */
export function metaDoArcanoMenor(carta) {
  return {
    title: `${carta.nome} no Tarô: significado, amor, trabalho e dinheiro | Intuitive Concept`,
    description: cortar(`${carta.nome} (${NAIPES[carta.naipe].nome}, Arcano Menor). ${carta.significado}`, 158),
  };
}
