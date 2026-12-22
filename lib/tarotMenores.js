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

// ── Espadas (Ar — pensamento, conflito, clareza) ────────────────────────────

const DADOS_ESPADAS = [
  // Ás de Espadas
  {
    significado: 'Uma clareza mental corta a confusão. Uma verdade ou ideia nova aparece nítida, pronta pra ser usada.',
    amor: 'Uma conversa direta, sem rodeio, pode esclarecer o que estava confuso entre vocês.',
    trabalhoDinheiro: 'Uma ideia clara corta o excesso de opções: o que fazer fica óbvio quando dito sem enfeite.',
    voce: 'A questão é nomear o que é verdade, mesmo que isso corte algo que você preferia manter.',
    conselho: 'Dizer a verdade de forma direta, sem suavizar demais, costuma destravar a situação.',
    sombra: 'Vale observar a verdade usada como arma: cortar com palavras só pra ferir, não pra esclarecer.',
    essencia: 'Diga a verdade, direto ao ponto.',
  },
  // Dois de Espadas
  {
    significado: 'Uma decisão difícil está parada. Os olhos fechados, as duas espadas em equilíbrio, evitando escolher dói menos por enquanto.',
    amor: 'Uma decisão sobre a relação está sendo adiada, evitando olhar pros dois lados ao mesmo tempo.',
    trabalhoDinheiro: 'Duas opções de peso igual travam a escolha; mais informação ajuda a desempatar.',
    voce: 'Isso tem a ver com parar de evitar uma escolha difícil, mesmo sem ter certeza do lado certo.',
    conselho: 'Tirar a venda e olhar os dois lados de frente, mesmo que doa, destrava a decisão.',
    sombra: 'Um ponto de cuidado: fingir que não precisa escolher só adia o desconforto, não o resolve.',
    essencia: 'Olhe os dois lados antes de decidir.',
  },
  // Três de Espadas
  {
    significado: 'Uma dor atravessa o peito. Uma verdade dolorosa, uma traição ou uma perda pedem espaço pra ser sentidas.',
    amor: 'Uma mágoa funda, de uma traição ou de algo dito sem cuidado, pede espaço pra ser sentida.',
    trabalhoDinheiro: 'Uma notícia ruim ou uma crítica direta dói, mas carrega uma verdade que vale escutar.',
    voce: 'O momento pede deixar a dor passar por inteiro, em vez de empurrar pra debaixo do tapete.',
    conselho: 'Chorar o que doeu, sem pressa de seguir em frente rápido demais, faz parte de atravessar isso.',
    sombra: 'Repare em guardar a dor pra dentro: parecer que está tudo bem quando não está.',
    essencia: 'Deixe a dor passar por inteiro.',
  },
  // Quatro de Espadas
  {
    significado: 'Chegou a hora de parar. Descanso, recolhimento ou pausa depois de um desgaste, antes de agir de novo.',
    amor: 'Uma pausa na relação, sem cobrança de resolver tudo agora, pode ser o que falta.',
    trabalhoDinheiro: 'Parar um pouco antes de decidir evita um erro por cansaço ou pressa.',
    voce: 'Chegou a hora de descansar de verdade, não só de fingir que está tudo sob controle.',
    conselho: 'Dar um tempo antes de voltar à ação, mesmo que pareça perda de tempo, rende clareza depois.',
    sombra: 'Cuidado com descansar demais por medo de voltar: a pausa vira fuga sem perceber.',
    essencia: 'Descanse antes de agir de novo.',
  },
  // Cinco de Espadas
  {
    significado: 'Uma vitória custa caro. Ganhar a discussão pode significar perder alguma coisa mais importante.',
    amor: 'Vencer uma discussão a qualquer custo pode esvaziar a relação, mesmo com a razão do seu lado.',
    trabalhoDinheiro: 'Um conflito foi resolvido, mas o jeito como foi resolvido deixou gente machucada pelo caminho.',
    voce: 'Vale perguntar o que custou essa vitória: o que foi sacrificado pra ganhar a discussão.',
    conselho: 'Escolher as batalhas com mais cuidado evita ganhar a discussão e perder o resto.',
    sombra: 'Repare na necessidade de ter sempre razão: ganhar todo embate, mesmo quando o custo é alto.',
    essencia: 'Escolha as batalhas com cuidado.',
  },
  // Seis de Espadas
  {
    significado: 'Uma travessia tranquila começa. Deixar uma fase difícil pra trás, rumo a uma água mais calma.',
    amor: 'Afastar-se de uma fase turbulenta, mesmo aos poucos, abre caminho pra algo mais estável.',
    trabalhoDinheiro: 'Uma mudança de direção, mesmo que lenta, leva pra uma situação mais estável.',
    voce: 'O momento convida a seguir em frente, deixando uma dificuldade pra trás aos poucos.',
    conselho: 'Seguir em frente, mesmo devagar, já tira você do lugar onde dói.',
    sombra: 'Convém notar a pressa de esquecer: seguir em frente rápido demais sem processar o que ficou pra trás.',
    essencia: 'Siga em frente, mesmo devagar.',
  },
  // Sete de Espadas
  {
    significado: 'Uma estratégia silenciosa está em jogo. Agir sozinho, sem contar tudo, pode parecer necessário, mas tem risco.',
    amor: 'Esconder uma parte da verdade pode parecer mais fácil agora, mas custa confiança depois.',
    trabalhoDinheiro: 'Uma manobra esperta resolve algo no curto prazo, mas vale conferir se não vai custar caro depois.',
    voce: 'O convite é olhar pra onde você está agindo sozinho demais, sem contar com ninguém.',
    conselho: 'Jogar limpo, mesmo que pareça mais lento, evita um problema maior lá na frente.',
    sombra: 'O risco aqui é a esperteza que vira trapaça: ganhar vantagem escondendo o que devia ser dito.',
    essencia: 'Jogue limpo, mesmo que seja mais lento.',
  },
  // Oito de Espadas
  {
    significado: 'Uma sensação de estar preso toma conta, mas as cordas estão mais soltas do que parecem.',
    amor: 'A sensação de estar travado numa situação pode estar maior na cabeça do que na realidade.',
    trabalhoDinheiro: 'Uma situação de trabalho parece sem saída, mas vale olhar de novo: a saída pode estar mais perto do que parece.',
    voce: 'Isso tem a ver com sair da sensação de impotência: a saída existe, só está fora do ângulo de visão.',
    conselho: 'Olhar a situação de um ângulo diferente costuma revelar uma saída que já estava lá.',
    sombra: 'Vale observar o papel de vítima: repetir que não tem saída sem testar se é mesmo verdade.',
    essencia: 'A saída está fora do seu ângulo.',
  },
  // Nove de Espadas
  {
    significado: 'A noite pesa diferente do dia: pensamentos que giram sem parar, maiores do que a situação pede.',
    amor: 'Um medo ou uma preocupação sobre a relação cresce de noite, bem maior do que de dia.',
    trabalhoDinheiro: 'Uma preocupação com o trabalho ou o dinheiro rouba o sono; vale separar o real do imaginado.',
    voce: 'O momento pede separar o medo real do medo que a mente cria sozinha, de madrugada.',
    conselho: 'Escrever o que preocupa, fora da cabeça, ajuda a ver o tamanho real da coisa.',
    sombra: 'Um ponto de cuidado: alimentar o pensamento preocupado em vez de descansar dele.',
    essencia: 'Separe o medo real do imaginado.',
  },
  // Dez de Espadas
  {
    significado: 'Um ciclo termina do jeito mais difícil possível. Doeu o quanto podia doer; daqui só dá pra recomeçar.',
    amor: 'Um fim difícil, com traição ou mentira envolvida, fecha um ciclo que já não tinha mais pra onde ir.',
    trabalhoDinheiro: 'Uma perda ou um fim de ciclo marca o fundo do poço; o que vem depois só pode ser recomeço.',
    voce: 'Isso tem a ver com aceitar que esse ciclo específico acabou, por pior que tenha sido o jeito.',
    conselho: 'Aceitar que esse capítulo fechou, em vez de tentar reanimá-lo, abre espaço pro que vem.',
    sombra: 'Repare em revisitar a dor sem necessidade: reviver o fim várias vezes em vez de deixá-lo pra trás.',
    essencia: 'Aceite que esse ciclo fechou.',
  },
  // Valete de Espadas
  {
    significado: 'Uma mente alerta busca informação. Curiosidade, vigilância e vontade de entender tudo antes de agir.',
    amor: 'Uma conversa direta, movida por curiosidade genuína, pode esclarecer algo que ficou no ar.',
    trabalhoDinheiro: 'Uma ideia nova pede ser investigada a fundo antes de virar ação.',
    voce: 'O chamado aqui é perguntar mais e supor menos: buscar informação antes de tirar conclusão.',
    conselho: 'Fazer a pergunta direta, em vez de ficar supondo, resolve mais rápido.',
    sombra: 'Cuidado com a vigilância que vira desconfiança de tudo e de todos.',
    essencia: 'Pergunte antes de supor.',
  },
  // Cavaleiro de Espadas
  {
    significado: 'Uma ação rápida e direta toma a cena. Determinação que anda na frente, às vezes rápido demais.',
    amor: 'Uma conversa direta, sem rodeio, resolve o que ficar enrolando só prolonga.',
    trabalhoDinheiro: 'Agir rápido numa decisão pode abrir uma vantagem real, se vier com algum cuidado.',
    voce: 'O momento pede ação direta: ir atrás do que quer, sem ficar girando em torno do assunto.',
    conselho: 'Agir logo, mas conferir o caminho antes de sair correndo, evita um erro por pressa.',
    sombra: 'Vale observar a pressa sem pensar: agir rápido demais e atropelar quem está do lado.',
    essencia: 'Aja direto, sem rodeio.',
  },
  // Rainha de Espadas
  {
    significado: 'Um olhar claro, sem ilusão. Limites bem postos e uma comunicação honesta, mesmo quando é difícil.',
    amor: 'Dizer o que pensa com clareza, mesmo que doa um pouco, evita um mal-entendido maior.',
    trabalhoDinheiro: 'Decisões claras, sem se deixar levar por sentimento, resolvem melhor uma situação confusa.',
    voce: 'A questão é manter o limite claro, mesmo que isso pareça frio pra quem está do outro lado.',
    conselho: 'Falar com honestidade, mesmo sem suavizar tudo, costuma ser o caminho mais justo agora.',
    sombra: 'Convém notar a clareza que vira dureza: cortar o sentimento junto com a confusão.',
    essencia: 'Fale com clareza, mesmo que doa.',
  },
  // Rei de Espadas
  {
    significado: 'Uma autoridade que pensa antes de agir. Julgamento claro, estrutura e verdade, sem se perder em sentimento.',
    amor: 'Uma conversa racional, sem drama, pode resolver o que o sentimento sozinho não dava conta.',
    trabalhoDinheiro: 'Uma decisão bem estruturada, baseada em fato e não em impressão, sustenta o próximo passo.',
    voce: 'Vale pensar antes de reagir: usar a cabeça pra organizar o que o sentimento embaralhou.',
    conselho: 'Separar o fato da emoção antes de decidir evita um julgamento precipitado.',
    sombra: 'O risco aqui é a razão sem nenhum sentimento: decidir certo e machucar por falta de tato.',
    essencia: 'Pense antes de reagir.',
  },
];

// ── Paus (Fogo — ação, vontade, iniciativa) ─────────────────────────────────

const DADOS_PAUS = [
  // Ás de Paus
  {
    significado: 'Uma faísca de inspiração pede ação. Uma ideia, um projeto ou um impulso criativo nasce com força total.',
    amor: 'Um impulso novo de aproximação, cheio de energia, pode mover algo que estava parado.',
    trabalhoDinheiro: 'Uma ideia nova chega com força: o momento pede começar antes que o ânimo esfrie.',
    voce: 'O chamado é começar: dar o primeiro passo num projeto que já está pulsando por dentro.',
    conselho: 'Agir enquanto o entusiasmo está fresco evita que a ideia esfrie na gaveta.',
    sombra: 'Vale observar o entusiasmo que não vira ação: ideias acumuladas sem nenhum primeiro passo.',
    essencia: 'Comece enquanto o entusiasmo está fresco.',
  },
  // Dois de Paus
  {
    significado: 'Um plano toma forma. Olhar pro horizonte, decidir o próximo passo maior, com o mundo todo como opção.',
    amor: 'Pensar no futuro da relação, com um plano mais concreto, pede ser colocado na mesa agora.',
    trabalhoDinheiro: 'Um plano maior está em jogo: sair do que já é confortável pra mirar mais longe.',
    voce: 'Isso tem a ver com decidir pra onde ir, em vez de só segurar o que já construiu.',
    conselho: 'Olhar pro horizonte e escolher uma direção, mesmo arriscada, ajuda a sair do lugar.',
    sombra: 'Repare em planejar demais sem agir: ficar só olhando o mapa sem dar o passo.',
    essencia: 'Escolha uma direção e vá.',
  },
  // Três de Paus
  {
    significado: 'Os primeiros resultados aparecem no horizonte. Expansão em andamento, com paciência pro que ainda está vindo.',
    amor: 'Um investimento feito na relação começa a mostrar sinal de retorno, mesmo que ainda não completo.',
    trabalhoDinheiro: 'Um plano colocado em movimento começa a dar sinais; vale olhar pro horizonte com calma.',
    voce: 'O momento pede paciência com o que já foi plantado, enquanto o resultado ainda amadurece.',
    conselho: 'Confiar no que já foi colocado em movimento, sem acelerar antes da hora, ajuda agora.',
    sombra: 'Um ponto de cuidado: perder o foco no que já deu certo, de olho só no próximo passo.',
    essencia: 'Confie no que já está em movimento.',
  },
  // Quatro de Paus
  {
    significado: 'Uma conquista pede celebração. Uma base firme, um marco alcançado, um motivo real de festejar junto.',
    amor: 'Um marco da relação, como morar junto ou um ciclo de estabilidade, merece ser celebrado.',
    trabalhoDinheiro: 'Uma base sólida foi construída; um resultado concreto já pode ser comemorado.',
    voce: 'O convite é celebrar uma conquista real, em vez de já mirar o próximo degrau.',
    conselho: 'Parar pra comemorar o que já foi construído, antes de seguir, vale o tempo.',
    sombra: 'Cuidado com a pressa de não celebrar nada: emendar uma meta na outra sem reconhecer o que já foi feito.',
    essencia: 'Celebre o que já foi construído.',
  },
  // Cinco de Paus
  {
    significado: 'Vozes divergentes competem ao mesmo tempo. Tensão, disputa ou um atrito que ainda não virou briga de verdade.',
    amor: 'Um desacordo ruidoso, sem ninguém realmente ouvindo o outro, está deixando o clima tenso.',
    trabalhoDinheiro: 'Várias pessoas competindo pela mesma coisa atrapalham o progresso; vale alinhar antes de seguir.',
    voce: 'A questão é a competição sem necessidade: disputar um espaço que não precisava ser disputado.',
    conselho: 'Parar pra ouvir o outro lado, em vez de só insistir no próprio ponto, destrava o atrito.',
    sombra: 'Vale observar a disputa por disputa: competir só pra não perder, sem lembrar o motivo real.',
    essencia: 'Ouça o outro lado antes de insistir.',
  },
  // Seis de Paus
  {
    significado: 'Uma vitória pública chega. Reconhecimento, orgulho justo, o trabalho sendo visto por quem importa.',
    amor: 'Um gesto reconhecido publicamente, ou um orgulho mostrado sem medo, fortalece a relação agora.',
    trabalhoDinheiro: 'Um esforço é reconhecido por fora: um resultado visível que confirma o caminho certo.',
    voce: 'Isso tem a ver com aceitar o reconhecimento sem diminuir o próprio mérito.',
    conselho: 'Aceitar o elogio sem desviar o olhar, só por um momento, faz bem agora.',
    sombra: 'Repare no orgulho que exagera: inflar a própria vitória até afastar quem também ajudou.',
    essencia: 'Aceite o reconhecimento sem diminuir o mérito.',
  },
  // Sete de Paus
  {
    significado: 'Uma posição pede defesa. Segurar o que já foi conquistado, mesmo com gente questionando de todo lado.',
    amor: 'Defender um limite ou uma escolha da relação, mesmo sob pressão de fora, é o que cabe agora.',
    trabalhoDinheiro: 'Manter a posição conquistada, mesmo com concorrência ou crítica, pede firmeza sem abrir mão do que é justo.',
    voce: 'O momento pede segurar a própria posição, mesmo com gente discordando ao redor.',
    conselho: 'Manter o pé firme no que você já decidiu, sem precisar convencer todo mundo, ajuda a atravessar essa fase.',
    sombra: 'O risco aqui é a defesa que vira briga por tudo: discordar de qualquer coisa só por hábito.',
    essencia: 'Mantenha o pé firme no que decidiu.',
  },
  // Oito de Paus
  {
    significado: 'Tudo acelera de uma vez. Notícias, viagens ou decisões se movem rápido, sem tempo de pensar muito.',
    amor: 'As coisas andam rápido agora: uma conversa, uma viagem ou uma definição acontece sem demora.',
    trabalhoDinheiro: 'Vários movimentos acontecem ao mesmo tempo; vale acompanhar de perto pra não perder o ritmo.',
    voce: 'O chamado é se mover rápido: o momento não pede tanta análise quanto ação direta.',
    conselho: 'Aproveitar o embalo de agora, sem travar em excesso de planejamento, funciona melhor.',
    sombra: 'Vale observar a pressa que atropela os detalhes: ir rápido demais e deixar coisa importante pra trás.',
    essencia: 'Aproveite o embalo, sem travar.',
  },
  // Nove de Paus
  {
    significado: 'Quase lá, mas o corpo já sente o cansaço. Persistência na última etapa, com a guarda ainda erguida.',
    amor: 'Depois de atravessar várias dificuldades juntos, falta só mais um pouco de persistência.',
    trabalhoDinheiro: 'Um projeto está quase no fim; o cansaço bate, mas falta só a última etapa.',
    voce: 'Isso tem a ver com persistir mesmo cansado, sem baixar a guarda antes da hora certa.',
    conselho: 'Descansar um pouco sem desistir, bem na reta final, mantém você inteiro até o fim.',
    sombra: 'Convém notar a desconfiança generalizada: esperar ataque de todo lado depois de tanto desgaste.',
    essencia: 'Persista, mesmo cansado, até o fim.',
  },
  // Dez de Paus
  {
    significado: 'Um peso grande demais está sendo carregado sozinho. Responsabilidade acumulada, sem ninguém dividir a carga.',
    amor: 'Carregar sozinho o peso emocional da relação cobra um preço; dividir a carga ajudaria.',
    trabalhoDinheiro: 'Acumular responsabilidade demais, sem delegar nada, deixa a carga pesada demais pra uma pessoa só.',
    voce: 'O momento pede largar um pouco do peso: nem tudo precisa ser carregado por você sozinho.',
    conselho: 'Dividir a carga com alguém, em vez de carregar tudo sozinho, alivia o caminho.',
    sombra: 'Repare em carregar peso que nem é seu: assumir responsabilidade que deveria ser de outra pessoa.',
    essencia: 'Divida a carga, não carregue tudo sozinho.',
  },
  // Valete de Paus
  {
    significado: 'Um entusiasmo contagiante busca o próximo projeto. Curiosidade, espírito livre e vontade genuína de explorar.',
    amor: 'Uma empolgação nova, meio aventureira, traz energia fresca pra relação.',
    trabalhoDinheiro: 'Uma ideia animada pede espaço pra ser testada, mesmo sem todos os detalhes resolvidos.',
    voce: 'O convite é explorar com curiosidade genuína, sem precisar ter o plano todo fechado antes.',
    conselho: 'Testar a ideia nova logo, em vez de esperar o momento perfeito, mantém o entusiasmo vivo.',
    sombra: 'Cuidado com o entusiasmo que não sustenta: começar com força e abandonar no meio.',
    essencia: 'Explore com curiosidade, sem plano fechado.',
  },
  // Cavaleiro de Paus
  {
    significado: 'Uma energia impulsiva busca aventura. Ação rápida, paixão intensa, vontade de ir atrás do novo.',
    amor: 'Uma paixão intensa e um pouco impulsiva move a relação pra frente, com ritmo acelerado.',
    trabalhoDinheiro: 'Um movimento ousado, sem medo de sair da rota segura, pode abrir uma porta nova.',
    voce: 'Vale seguir a vontade de agir, mas sem deixar o impulso decidir tudo sozinho.',
    conselho: 'Agir com paixão, mas segurar o impulso de largar tudo pela metade, sustenta o resultado.',
    sombra: 'Um ponto de cuidado: começar com intensidade e sumir assim que o tédio bate.',
    essencia: 'Aja com paixão, sem largar pela metade.',
  },
  // Rainha de Paus
  {
    significado: 'Uma presença confiante e calorosa puxa as pessoas ao redor. Determinação independente, sem perder o brilho.',
    amor: 'Uma presença confiante, sem depender da aprovação do outro, fortalece a relação.',
    trabalhoDinheiro: 'Liderar com confiança e calor humano, sem perder a firmeza, rende resultado e respeito junto.',
    voce: 'A questão é ocupar espaço com naturalidade, sem pedir licença pra brilhar.',
    conselho: 'Confiar na própria energia, sem esperar validação de fora, sustenta essa fase.',
    sombra: 'Repare na confiança que vira competição: precisar ser sempre o centro das atenções.',
    essencia: 'Ocupe espaço com naturalidade.',
  },
  // Rei de Paus
  {
    significado: 'Uma liderança visionária toma a frente. Coragem empreendedora, carisma natural e visão de longo prazo.',
    amor: 'Uma visão clara de futuro, compartilhada com entusiasmo, pode guiar a relação pra um novo patamar.',
    trabalhoDinheiro: 'Uma decisão ousada, com visão de longo prazo, pode abrir um caminho maior do que o atual.',
    voce: 'Vale liderar com visão: enxergar além do problema imediato e guiar o próximo passo.',
    conselho: 'Pensar grande, mas sem perder o chão debaixo dos pés, sustenta essa liderança.',
    sombra: 'O risco aqui é o carisma que vira arrogância: liderar sem espaço pra ouvir ninguém.',
    essencia: 'Lidere com visão, sem perder o chão.',
  },
];

// ── Ouros (Terra — corpo, trabalho, dinheiro) ───────────────────────────────

const DADOS_OUROS = [
  // Ás de Ouros
  {
    significado: 'Uma oportunidade concreta aparece. Uma semente material, prática, pronta pra ser cultivada com cuidado.',
    amor: 'Um gesto concreto de cuidado, palpável e prático, fortalece a relação agora.',
    trabalhoDinheiro: 'Uma oportunidade real de ganho ou crescimento aparece; vale agarrar e cuidar dela com atenção.',
    voce: 'O momento convida a plantar algo concreto: um projeto, uma economia, um recomeço prático.',
    conselho: 'Começar algo concreto agora, mesmo pequeno, planta a base de um crescimento maior.',
    sombra: 'Vale observar a oportunidade deixada de lado por desconfiança ou medo de errar.',
    essencia: 'Plante algo concreto agora.',
  },
  // Dois de Ouros
  {
    significado: 'Vários compromissos pedem equilíbrio ao mesmo tempo. Flexibilidade pra lidar com prioridades que mudam.',
    amor: 'Equilibrar a relação com outras responsabilidades da vida pede jogo de cintura, não perfeição.',
    trabalhoDinheiro: 'Vários compromissos financeiros ou de trabalho disputam atenção; organizar prioridades ajuda a não deixar nada cair.',
    voce: 'Isso tem a ver com se adaptar sem perder o rumo, mesmo com várias bolas no ar.',
    conselho: 'Priorizar o que é urgente de verdade, em vez de tentar dar conta de tudo igual, evita sobrecarga.',
    sombra: 'Repare em assumir compromisso demais por medo de dizer não a alguma coisa.',
    essencia: 'Priorize o que é urgente de verdade.',
  },
  // Três de Ouros
  {
    significado: 'Um trabalho em equipe constrói algo sólido. Habilidade reconhecida, colaboração que sustenta o resultado.',
    amor: 'Construir algo junto, com cada um contribuindo com o que sabe fazer melhor, fortalece a relação.',
    trabalhoDinheiro: 'Um projeto em equipe, com papéis bem definidos, sustenta um resultado difícil de alcançar sozinho.',
    voce: 'O convite é reconhecer a habilidade de quem está ao seu lado, em vez de tentar fazer tudo sozinho.',
    conselho: 'Pedir ajuda numa área que você ainda não domina fortalece o resultado final.',
    sombra: 'Cuidado com querer fazer tudo sozinho por orgulho, mesmo quando ajuda está disponível.',
    essencia: 'Construa junto, não sozinho.',
  },
  // Quatro de Ouros
  {
    significado: 'Segurar com força demais. Uma necessidade de controle e segurança que, levada ao extremo, trava o movimento.',
    amor: 'Segurar a relação com controle demais, por medo de perder, pode sufocar o que já existe.',
    trabalhoDinheiro: 'Guardar recursos com cautela faz sentido, mas guardar demais, com medo de qualquer risco, trava o crescimento.',
    voce: 'Isso tem a ver com soltar um pouco o controle, mesmo que a segurança pareça exigir o contrário.',
    conselho: 'Soltar o controle em algum ponto, mesmo que pareça arriscado, abre espaço pro que vem.',
    sombra: 'Um ponto de cuidado: confundir segurança com acúmulo, guardando tanto que nada circula mais.',
    essencia: 'Solte o controle em algum ponto.',
  },
  // Cinco de Ouros
  {
    significado: 'Um momento de aperto financeiro ou emocional deixa a sensação de estar do lado de fora. A ajuda está mais perto do que parece.',
    amor: 'Uma fase difícil, com sensação de desamparo, pode estar escondendo um apoio que já está por perto.',
    trabalhoDinheiro: 'Um aperto financeiro real pede atenção, mas existe ajuda disponível que ainda não foi pedida.',
    voce: 'O momento pede pedir ajuda, em vez de insistir em atravessar essa fase difícil sozinho.',
    conselho: 'Pedir apoio, mesmo que pareça difícil admitir a dificuldade, pode mudar o rumo dessa fase.',
    sombra: 'Vale observar o orgulho que impede de pedir ajuda, mesmo com apoio disponível por perto.',
    essencia: 'Peça ajuda, ela está por perto.',
  },
  // Seis de Ouros
  {
    significado: 'Uma troca de recursos acontece, dar e receber. Generosidade que equilibra quem tem mais e quem precisa mais agora.',
    amor: 'Dar e receber em equilíbrio, sem que um lado carregue sempre o peso, fortalece a relação.',
    trabalhoDinheiro: 'Um recurso, favor ou investimento circula entre vocês; importa que a troca seja justa dos dois lados.',
    voce: 'A questão é equilibrar dar e receber, sem se acostumar a só um dos dois papéis.',
    conselho: 'Notar quando é hora de receber, não só de dar, mantém a troca sustentável.',
    sombra: 'Repare no desequilíbrio de poder numa ajuda: quem dá demais pode cobrar controle em troca.',
    essencia: 'Equilibre dar e receber.',
  },
  // Sete de Ouros
  {
    significado: 'Um momento de avaliação. Parar pra conferir se o que foi plantado está mesmo valendo o esforço.',
    amor: 'Vale parar pra avaliar se o esforço colocado na relação está trazendo o retorno esperado.',
    trabalhoDinheiro: 'Um projeto em andamento pede uma pausa de avaliação: continuar assim, ou ajustar o rumo.',
    voce: 'O momento pede paciência com o que ainda está crescendo, sem desistir cedo demais.',
    conselho: 'Avaliar o progresso com calma, sem pressa de colher antes da hora, evita decisão precipitada.',
    sombra: 'Convém notar a impaciência com resultado lento: querer colher antes do que plantou amadurecer.',
    essencia: 'Avalie o progresso antes de seguir.',
  },
  // Oito de Ouros
  {
    significado: 'Prática repetida constrói domínio. Dedicação a um ofício, um detalhe de cada vez, sem pressa de pular etapas.',
    amor: 'Investir tempo e atenção nos pequenos detalhes do dia a dia fortalece a relação aos poucos.',
    trabalhoDinheiro: 'Aperfeiçoar uma habilidade com prática constante constrói um domínio que nenhum atalho sustenta.',
    voce: 'Isso tem a ver com dedicar tempo real a uma habilidade, em vez de buscar o caminho mais rápido.',
    conselho: 'Repetir e aperfeiçoar um detalhe de cada vez constrói um domínio sólido com o tempo.',
    sombra: 'Vale observar a perfeição que trava: nunca achar que está pronto o suficiente pra mostrar o trabalho.',
    essencia: 'Aperfeiçoe um detalhe de cada vez.',
  },
  // Nove de Ouros
  {
    significado: 'Uma independência conquistada com esforço próprio. Conforto, refinamento e prazer no que foi construído sozinho.',
    amor: 'Uma relação saudável com a própria companhia fortalece qualquer vínculo, sem depender dele pra se sentir completo.',
    trabalhoDinheiro: 'Um resultado conquistado com esforço próprio sustenta um conforto real, sem depender de ninguém.',
    voce: 'O convite é aproveitar o que você construiu sozinho, com prazer, sem culpa.',
    conselho: 'Desfrutar do conforto conquistado, sem pressa de já buscar mais, faz bem agora.',
    sombra: 'Repare no isolamento disfarçado de independência: evitar companhia por hábito, não por escolha real.',
    essencia: 'Aproveite o que construiu sozinho.',
  },
  // Dez de Ouros
  {
    significado: 'Um legado se consolida. Estrutura de longo prazo, família, patrimônio, algo construído pra durar gerações.',
    amor: 'Uma relação com raízes profundas, pensada em longo prazo, sustenta uma estrutura que dura.',
    trabalhoDinheiro: 'Um patrimônio ou uma estrutura financeira sólida se consolida, pensada além do momento presente.',
    voce: 'O convite é construir algo que dure além de você, não só pro agora.',
    conselho: 'Pensar em longo prazo, mesmo que o retorno demore a aparecer, sustenta esse momento.',
    sombra: 'Um ponto de cuidado: medir o valor da família só pelo dinheiro, esquecendo o resto.',
    essencia: 'Construa algo que dure além de você.',
  },
  // Valete de Ouros
  {
    significado: 'Um estudo dedicado começa. Curiosidade prática, vontade de aprender algo que vai render fruto real.',
    amor: 'Aprender junto algo novo, com dedicação genuína, aproxima vocês de um jeito concreto.',
    trabalhoDinheiro: 'Uma oportunidade de aprendizado prático pede dedicação; o esforço de agora vira base mais tarde.',
    voce: 'O chamado é estudar com disciplina, sem pressa de já dominar tudo de uma vez.',
    conselho: 'Dedicar tempo real a aprender algo novo, com paciência, constrói uma base sólida.',
    sombra: 'Cuidado com estudar sem nunca aplicar: acumular teoria sem testar nada na prática.',
    essencia: 'Dedique tempo a aprender com calma.',
  },
  // Cavaleiro de Ouros
  {
    significado: 'Um esforço constante e metódico avança devagar, mas sem parar. Confiabilidade acima de velocidade.',
    amor: 'Constância no dia a dia, mesmo sem grandes gestos, constrói confiança real na relação.',
    trabalhoDinheiro: 'Um trabalho metódico, passo a passo, rende um resultado sólido, mesmo que lento.',
    voce: 'Vale manter o ritmo constante, sem comparar o seu passo com o de quem anda mais rápido.',
    conselho: 'Seguir no ritmo possível, sem acelerar por comparação, sustenta o resultado no longo prazo.',
    sombra: 'O risco aqui é a rotina que vira estagnação: repetir o mesmo passo sem nunca ajustar nada.',
    essencia: 'Mantenha o ritmo, sem comparar.',
  },
  // Rainha de Ouros
  {
    significado: 'Um cuidado prático e caloroso sustenta quem está perto. Abundância que se expressa em conforto real.',
    amor: 'Um cuidado prático, como um gesto concreto de atenção, sustenta a relação no dia a dia.',
    trabalhoDinheiro: 'Administrar recursos com cuidado prático, sem luxo nem aperto, sustenta um conforto real e duradouro.',
    voce: 'A questão é cuidar de forma prática, com os pés no chão, sem precisar de grandes gestos.',
    conselho: 'Cuidar com atenção aos detalhes concretos do dia a dia sustenta o que mais importa.',
    sombra: 'O cuidado pode virar controle: administrar tudo ao redor sem deixar espaço pro outro decidir.',
    essencia: 'Cuide com atenção aos detalhes concretos.',
  },
  // Rei de Ouros
  {
    significado: 'Uma autoridade construída com constância. Domínio prático, fartura conquistada com esforço e generosidade pra dividir.',
    amor: 'Uma presença estável e provedora, sem rigidez, sustenta a relação com segurança real.',
    trabalhoDinheiro: 'Um domínio sólido sobre recursos, construído com tempo e constância, sustenta decisões maiores agora.',
    voce: 'Vale construir estabilidade real, tijolo por tijolo, sem atalho nem pressa.',
    conselho: 'Usar a estabilidade conquistada pra apoiar quem está por perto, não só pra acumular, fortalece esse papel.',
    sombra: 'Repare no apego ao controle sobre recursos: medir tudo pelo que rende, inclusive as pessoas.',
    essencia: 'Construa estabilidade, tijolo por tijolo.',
  },
];

export const CARTAS_MENORES = {
  copas: montarNaipe('copas', DADOS_COPAS),
  espadas: montarNaipe('espadas', DADOS_ESPADAS),
  paus: montarNaipe('paus', DADOS_PAUS),
  ouros: montarNaipe('ouros', DADOS_OUROS),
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
