// lib/astroNatal.js — Júpiter, Saturno e os aspectos principais do mapa natal
// pra pergunta da IA do Manual (dez/2026, Fase 1 item 2).
//
// O que entra: o signo de Júpiter (onde a vida se expande), o de Saturno (onde
// a vida cobra maturidade) e 3 aspectos: Sol e Lua, Vênus e Marte, Sol e
// Saturno. Orbe padrão: 8° na conjunção, quadratura, trígono e oposição; 6° no
// sextil.
//
// Sem a hora de nascimento, só entra o que vale pro dia inteiro: a posição é
// conferida em cada hora do dia local (de 0h a 24h nos fusos do Brasil, de −2
// a −5), e o que muda ao longo do dia fica de fora. Na prática, Júpiter e
// Saturno quase nunca mudam de signo no mesmo dia; Vênus e Marte e Sol e
// Saturno quase sempre valem o dia todo; Sol e Lua só entram em ~3% dos mapas
// sem hora (a Lua anda ~13° por dia).
//
// Puro e leve, mas só usado no servidor (lib/manualCruzadoServidor.js e
// gerar-analise): os textos não vão pro pacote do /manual. Os textos passam
// nas regras do Manual (tests/astroNatal.test.js e tests/textosGenero.test.js).

import { longitudesNoInstante, signoDaLongitude } from './calculos.js';

export const ASPECTOS = [
  { tipo: 'conjunção', angulo: 0, orbe: 8 },
  { tipo: 'sextil', angulo: 60, orbe: 6 },
  { tipo: 'quadratura', angulo: 90, orbe: 8 },
  { tipo: 'trígono', angulo: 120, orbe: 8 },
  { tipo: 'oposição', angulo: 180, orbe: 8 },
];

export const PARES = [
  { par: 'sol-lua', a: 'sol', b: 'lua', nome: 'Sol e Lua' },
  { par: 'venus-marte', a: 'venus', b: 'marte', nome: 'Vênus e Marte' },
  { par: 'sol-saturno', a: 'sol', b: 'saturno', nome: 'Sol e Saturno' },
];

// Onde a vida se expande: o que abre caminho, onde a generosidade flui.
export const JUPITER_SIGNO = {
  'Áries': 'Você cresce quando toma a iniciativa. A confiança aparece no movimento, e começar antes de ter todas as respostas abre portas.',
  'Touro': 'Você cresce com constância e prazer concreto. Patrimônio, conforto e relações duradouras se ampliam quando você respeita o próprio ritmo.',
  'Gêmeos': 'Você cresce trocando ideias. Conversa, estudo, escrita e contatos variados abrem caminhos, e a curiosidade é o seu motor.',
  'Câncer': 'Você cresce no cuidado. Família, casa e vínculos de confiança são onde a generosidade flui e a vida se amplia.',
  'Leão': 'Você cresce quando se mostra. Criar, liderar e receber reconhecimento pelo que faz com o coração amplia a sua confiança.',
  'Virgem': 'Você cresce no detalhe útil. Melhorar processos, servir com competência e aprender fazendo trazem expansão aos poucos e com base firme.',
  'Libra': 'Você cresce em parceria. Acordos justos, beleza e boas relações abrem portas, e a diplomacia é onde a sua generosidade aparece.',
  'Escorpião': 'Você cresce indo fundo. Crises, recursos compartilhados e conversas difíceis viram transformação quando você encara em vez de evitar.',
  'Sagitário': 'Você cresce ampliando horizontes. Viagens, estudo, filosofia e ensinar o que sabe trazem sentido, e a fé no caminho puxa o resto.',
  'Capricórnio': 'Você cresce com estrutura. Metas de longo prazo, responsabilidade e uma reputação construída degrau por degrau são a sua forma de expansão.',
  'Aquário': 'Você cresce em grupo e no que é novo. Redes, causas coletivas e ideias à frente do tempo abrem caminhos que o modo tradicional fecha.',
  'Peixes': 'Você cresce pela empatia e pela imaginação. Arte, espiritualidade e ajudar quem precisa ampliam a vida quando você também cuida dos próprios limites.',
};

// Onde a vida cobra maturidade: a autoexigência, o medo de falhar e o que se
// constrói com o tempo.
export const SATURNO_SIGNO = {
  'Áries': 'A cobrança está na iniciativa: segurar o impulso por medo de errar e se cobrar depois pela demora. Com o tempo, a coragem vira método.',
  'Touro': 'A cobrança está na segurança material: o medo de faltar dinheiro ou conforto faz segurar demais. Com o tempo, a estabilidade vem da disciplina com os recursos.',
  'Gêmeos': 'A cobrança está na comunicação e no aprendizado: medo de falar besteira ou de saber pouco. Com o tempo, a sua palavra ganha peso e precisão.',
  'Câncer': 'A cobrança está nos vínculos: proteger demais, segurar o choro, carregar a família nas costas. Com o tempo, a maturidade emocional vira abrigo pros outros.',
  'Leão': 'A cobrança está em se mostrar: o medo do julgamento faz esconder o brilho ou exigir aplauso. Com o tempo, a confiança vem do que você cria com consistência.',
  'Virgem': 'A cobrança está na perfeição: revisar mil vezes, se culpar pelo erro pequeno, trabalhar além da conta. Com o tempo, o padrão alto vira competência real.',
  'Libra': 'A cobrança está nas relações: medo de conflito, dificuldade de dizer o que quer, acordos que pesam. Com o tempo, vem a parceria com limites claros.',
  'Escorpião': 'A cobrança está na confiança e no controle: dificuldade de se entregar e de soltar o que já acabou. Com o tempo, a profundidade vira força.',
  'Sagitário': 'A cobrança está nas crenças: duvidar da própria visão ou se agarrar a uma verdade rígida. Com o tempo, a fé ganha base na experiência.',
  'Capricórnio': 'A cobrança está no dever: responsabilidade cedo, o peso de dar conta de tudo, pouca permissão pro descanso. Com o tempo, a autoridade se firma.',
  'Aquário': 'A cobrança está no pertencimento: a sensação de destoar dos grupos e de ter que provar a diferença. Com o tempo, a originalidade vira contribuição.',
  'Peixes': 'A cobrança está nos limites: dificuldade de separar o que é seu do que é dos outros, culpa difusa. Com o tempo, a sensibilidade ganha forma e proteção.',
};

// O que cada aspecto quer dizer em cada par (comportamento, sem previsão).
export const ASPECTO_TEXTO = {
  'sol-lua': {
    'conjunção': 'O que você quer e o que você precisa emocionalmente apontam pro mesmo lado. Muita coerência e foco; o cuidado é enxergar além do próprio ponto de vista.',
    'sextil': 'Vontade e emoção cooperam: quando você escuta o que sente, fica mais fácil agir no que quer.',
    'quadratura': 'O que você quer e o que você precisa emocionalmente brigam por dentro. Esse atrito gera inquietação e também movimento: as decisões mais importantes saem quando os dois lados são ouvidos.',
    'trígono': 'Vontade e emoção fluem juntas, com facilidade de se sentir em casa consigo. O cuidado é a acomodação no conforto.',
    'oposição': 'O que você quer puxa pra um lado e o que você precisa emocionalmente puxa pro outro. Muita coisa se resolve nas relações, quando o outro espelha o lado esquecido.',
  },
  'venus-marte': {
    'conjunção': 'Desejo e afeto andam juntos: quando gosta, age; quando quer, se envolve. Intensidade e iniciativa no amor.',
    'sextil': 'Desejo e afeto cooperam: facilidade de conquistar e de manter a conexão com gestos concretos.',
    'quadratura': 'Desejo e afeto entram em atrito: atração por quem desafia, vontade de proximidade misturada com impaciência. Química forte, que pede acordo.',
    'trígono': 'Desejo e afeto fluem: charme natural, facilidade de atrair e de equilibrar carinho e iniciativa.',
    'oposição': 'Desejo e afeto puxam pra lados opostos: o que atrai nem sempre acolhe. Os relacionamentos ensinam a juntar os dois.',
  },
  'sol-saturno': {
    'conjunção': 'A identidade se forma com seriedade e responsabilidade cedo. Autoexigência alta; a autoridade chega com o tempo e com a consistência.',
    'sextil': 'Disciplina a favor da vontade: facilidade de transformar objetivo em plano e plano em resultado.',
    'quadratura': 'Cobrança interna forte contra a própria vontade: a sensação de ter que provar valor e obstáculos que testam a persistência. Cada obstáculo vencido vira estrutura.',
    'trígono': 'Disciplina natural: paciência, senso de responsabilidade e talento pra construir no longo prazo.',
    'oposição': 'A vontade esbarra em figuras de autoridade e em limites de fora. O aprendizado é assumir a própria autoridade sem esperar a aprovação dos outros.',
  },
};

/** Separação angular entre duas longitudes, de 0 a 180°. */
export function separacao(a, b) {
  return Math.abs((((a - b) % 360) + 540) % 360 - 180);
}

/** O aspecto entre duas longitudes (com o orbe em graus), ou null. */
export function aspectoEntre(a, b) {
  const d = separacao(a, b);
  for (const asp of ASPECTOS) {
    const orbe = Math.abs(d - asp.angulo);
    if (orbe <= asp.orbe) return { tipo: asp.tipo, orbe };
  }
  return null;
}

function noInstante(dataISO, horaUTC) {
  const L = longitudesNoInstante(dataISO, horaUTC);
  if (!L) return null;
  return {
    jupiter: signoDaLongitude(L.jupiter),
    saturno: signoDaLongitude(L.saturno),
    aspectos: Object.fromEntries(PARES.map((p) => [p.par, aspectoEntre(L[p.a], L[p.b])])),
  };
}

// Sem hora: cada hora do dia local nos fusos do Brasil. 0h em −2 = 2h UTC;
// 24h em −5 = 29h UTC (5h do dia seguinte).
const HORAS_UTC_DO_DIA = Array.from({ length: 28 }, (_, i) => 2 + i).concat(29);

/**
 * Júpiter, Saturno e os aspectos do mapa natal.
 * @param {{ dataNascimento: string, hora?: string|null, utcOffset?: number|null }} p
 *   `utcOffset`: o offset salvo da análise (`offsetSalvo(row) ?? -3`, o mesmo
 *   do Human Design). Só conta com hora.
 * @returns {{ temHora: boolean, jupiter: { signo: string, texto: string }|null,
 *   saturno: { signo: string, texto: string }|null,
 *   aspectos: { par: string, nome: string, tipo: string, orbe: number|null, texto: string }[] } | null}
 */
export function astroNatal({ dataNascimento, hora = null, utcOffset = null }) {
  if (typeof dataNascimento !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dataNascimento)) return null;
  const m = typeof hora === 'string' ? hora.match(/^(\d{1,2}):(\d{2})/) : null;
  const h = m ? Number(m[1]) + Number(m[2]) / 60 : NaN;
  const temHora = Number.isFinite(h) && h >= 0 && h < 24;

  let jupiter = null;
  let saturno = null;
  const aspectos = [];

  if (temHora) {
    const offset = Number.isFinite(utcOffset) ? utcOffset : -3;
    const r = noInstante(dataNascimento, h - offset);
    if (!r) return null;
    jupiter = r.jupiter;
    saturno = r.saturno;
    for (const p of PARES) {
      const a = r.aspectos[p.par];
      if (a) aspectos.push({ par: p.par, nome: p.nome, tipo: a.tipo, orbe: Math.round(a.orbe) });
    }
  } else {
    const amostras = HORAS_UTC_DO_DIA.map((hu) => noInstante(dataNascimento, hu));
    if (amostras.some((a) => !a)) return null;
    const igual = (f) => amostras.every((a) => f(a) === f(amostras[0]));
    if (igual((a) => a.jupiter)) jupiter = amostras[0].jupiter;
    if (igual((a) => a.saturno)) saturno = amostras[0].saturno;
    for (const p of PARES) {
      const tipo0 = amostras[0].aspectos[p.par]?.tipo || null;
      if (tipo0 && igual((a) => a.aspectos[p.par]?.tipo || null)) aspectos.push({ par: p.par, nome: p.nome, tipo: tipo0, orbe: null });
    }
  }

  return {
    temHora,
    jupiter: jupiter && JUPITER_SIGNO[jupiter] ? { signo: jupiter, texto: JUPITER_SIGNO[jupiter] } : null,
    saturno: saturno && SATURNO_SIGNO[saturno] ? { signo: saturno, texto: SATURNO_SIGNO[saturno] } : null,
    aspectos: aspectos.map((a) => ({ ...a, texto: ASPECTO_TEXTO[a.par][a.tipo] })),
  };
}

// ── O bloco da pergunta da IA ────────────────────────────────────────────────

/**
 * O que cada seção do Manual faz com esses dados. `citar` = a seção tem a
 * REGRA DE CITAÇÃO (Diagnóstico e Leitura integrada): pode dizer de onde vem.
 * As outras proíbem planeta pelo nome no texto final.
 */
export const FOCO_ASTRO = {
  sintese: { foco: 'Use como cor de fundo do retrato, sem virar o assunto.' },
  diagnostico: { citar: true, foco: 'Saturno (e o aspecto entre Sol e Saturno, se estiver na lista) mostra onde a cobrança interna trava o objetivo. O aspecto entre Sol e Lua, se estiver na lista, mostra se o que você quer e o que você precisa concordam.' },
  tipoPessoa: { foco: 'Júpiter (e o aspecto entre Sol e Lua, se estiver na lista) ajuda a mostrar como você age no dia a dia e onde você se expande.' },
  amor: { foco: 'Se houver aspecto entre Vênus e Marte, ele é o centro aqui: como desejo e afeto convivem. O aspecto entre Sol e Lua, se houver, mostra o que você precisa sentir numa relação.' },
  arquetipos: { foco: 'Júpiter reforça o arquétipo que expande; Saturno, o que amadurece com esforço.' },
  pontoCego: { foco: 'Saturno (e o aspecto entre Sol e Saturno, se estiver na lista) mostra a cobrança que você não enxerga. Use só se combinar com o ponto cego desta leitura.' },
  bloqueios: { foco: 'Saturno mostra onde o bloqueio é medo de falhar. Quadratura e oposição, se estiverem na lista, mostram o atrito que se repete.' },
  dinheiro: { foco: 'Júpiter mostra onde o dinheiro cresce com mais facilidade; Saturno, onde ele pede disciplina e paciência.' },
  rituais: { foco: 'Saturno indica onde a constância precisa de ritual; Júpiter, o que renova a energia.' },
  objetivo: { foco: 'Júpiter mostra o caminho que amplia o objetivo; Saturno, o esforço que ele cobra.' },
  leitura: { citar: true, foco: 'Júpiter e os aspectos que fluem (conjunção, sextil, trígono) ajudam a descrever a vida no eixo; Saturno e os de atrito (quadratura, oposição), a vida fora do eixo.' },
  plano7: { foco: 'Saturno ajuda a escolher a prática de constância da semana; Júpiter, o que dá ânimo.' },
  calendario: { foco: 'Use Saturno pra dosar a cobrança das semanas e Júpiter pra escolher onde abrir espaço.' },
  fechamento: { foco: 'Júpiter pode inspirar o tom de abertura do fechamento.' },
};

// O exemplo usa a posição real da pessoa (um signo fixo no exemplo vira citação errada).
function regraNomeCitar(astro) {
  const ex = [];
  const planeta = astro.saturno ? `Saturno em ${astro.saturno.signo}` : astro.jupiter ? `Júpiter em ${astro.jupiter.signo}` : null;
  if (planeta) ex.push(`"o seu ${planeta}"`);
  const a = astro.aspectos[0];
  if (a) {
    const [p1, p2] = a.nome.split(' e ');
    ex.push(`"o seu ${p1} em ${a.tipo} com ${p2 === 'Lua' ? 'a Lua' : p2}"`);
  }
  return `Júpiter, Saturno e os aspectos também valem como fonte na REGRA DE CITAÇÃO quando sustentarem a afirmação${ex.length ? ` (ex.: ${ex.join(', ')})` : ''}. Nunca explique o que é um aspecto e nunca escreva grau ou orbe no texto.`;
}
const REGRA_NOME_TRADUZIR = 'Não cite planeta nem aspecto pelo nome no texto final (nada de "Saturno", "quadratura", "trígono" ou "orbe"): traduza em comportamento.';

/**
 * O bloco que entra no fim da pergunta da IA. '' = nada (sem dados, seção sem foco).
 * @param {ReturnType<typeof astroNatal>} astro
 * @param {keyof typeof FOCO_ASTRO} secao
 */
export function blocoAstroParaIA(astro, secao) {
  if (!astro) return '';
  const cfg = FOCO_ASTRO[secao];
  if (!cfg) return '';
  const linhas = [];
  if (astro.jupiter) linhas.push(`Júpiter em ${astro.jupiter.signo}, onde a vida se expande: ${astro.jupiter.texto}`);
  if (astro.saturno) linhas.push(`Saturno em ${astro.saturno.signo}, onde a vida cobra maturidade: ${astro.saturno.texto}`);
  for (const a of astro.aspectos) {
    linhas.push(`${a.nome} em ${a.tipo}${Number.isFinite(a.orbe) ? ` (orbe de ${a.orbe}°)` : ''}: ${a.texto}`);
  }
  if (!linhas.length) return '';
  const nenhum = !astro.aspectos.length ? '\nNenhum aspecto principal entre Sol e Lua, Vênus e Marte ou Sol e Saturno.' : '';
  const semHora = astro.temHora ? '' : '\n(Sem a hora de nascimento: aqui só entra o que vale pro dia inteiro.)';

  return `

=== JÚPITER, SATURNO E ASPECTOS DO MAPA NATAL ===
${linhas.join('\n')}${nenhum}${semHora}

COMO USAR NESTA SEÇÃO: ${cfg.foco}
REGRAS DESTES DADOS:
• Reforçam o signo, a Lua, Vênus, Marte e o número, que continuam sendo a base. Use só o que está escrito acima, sem inventar posição ou aspecto; se algo contradiz o resto da leitura, fique com o resto.
• ${cfg.citar ? regraNomeCitar(astro) : REGRA_NOME_TRADUZIR}`;
}
