// lib/seuAno.js — os dados da seção "Seu <ano>" do Manual (dez/2026).
//
// A seção é escrita pela IA (gerarSeuAnoIA em lib/ia.js), mas TUDO o que ela
// pode dizer sai daqui, calculado pelo site:
//   - Ano Pessoal do ano-alvo e os 12 Meses Pessoais (lib/calculos.js), com o
//     tema de cada um e a frase "Num Ano N, …" que a Previsão do Ano já usa
//     (lib/transitos12meses.js);
//   - o pilar do ano chinês (ex.: 2027 = Ding Wei, Cabra de Fogo) cruzado com
//     o Day Master da pessoa, do mesmo jeito que o Seu Dia cruza o dia: o Deus
//     do tronco do ano (Dez Deuses), o Deus do que o ramo carrega por dentro,
//     a combinação de troncos, a força do Day Master e as relações do ramo do
//     ano com os 4 ramos do mapa (trio, combinação, choque, punição, dano);
//   - janeiro, que ainda pertence ao ano chinês anterior (o ano chinês vira
//     no Lichun, no começo de fevereiro).
//
// Os textos daqui vão pra pergunta da IA, então seguem as regras do Manual:
// sem gênero marcado, sem evento garantido, sem hedge, sem saúde, sem "não é
// X, é Y" e sem travessão (tests/seuAno.test.js confere).
//
// Puro (sem banco, sem window). Testado em tests/seuAno.test.js.

import { calcularAnoPessoal, calcularMesPessoal } from './calculos.js';
import { ANO_TEMA, MES_TEMA, contextoDoMes } from './transitos12meses.js';
import {
  calcularBazi, pilarDoAnoGregoriano, dezDeuses, relacoesRamos, combinacaoTroncos,
  florDePessego, forcaDiaMestre, longitudeSolar, TRONCOS, RAMOS, ELEMENTOS, DEZ_DEUSES, TRIOS,
} from './bazi.js';
import { DIA_MESTRE } from './baziTextos.js';
import { oAnimal } from './seuDiaTextos.js';

export { rotuloDoMes, anoAlvo } from './seuAnoSecao.js';

export const MESES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

const TZ_BR = 'America/Sao_Paulo';

// ── Começo do ano chinês (Lichun, Sol a 315°) ────────────────────────────────

/**
 * Instante em que o ano chinês começa no ano gregoriano `ano`, no relógio de
 * Brasília. Ex.: 2027 → 3 de fevereiro, 22h43 (já é dia 4 na China).
 * @returns {{ iso: string, dia: number, mes: number, hora: string, texto: string }}
 */
export function inicioDoAnoChines(ano) {
  const diff = (t) => { let d = longitudeSolar(t) - 315; if (d > 180) d -= 360; if (d < -180) d += 360; return d; };
  let a = Date.UTC(ano, 1, 1);
  let b = Date.UTC(ano, 1, 8);
  for (let i = 0; i < 50; i++) { const m = (a + b) / 2; if (diff(m) < 0) a = m; else b = m; }
  const d = new Date(b);
  const [data, hora] = d.toLocaleString('sv-SE', { timeZone: TZ_BR }).split(' ');
  const [, mes, dia] = data.split('-').map(Number);
  const hhmm = hora.slice(0, 5).replace(':', 'h');
  return { iso: d.toISOString(), dia, mes, hora: hhmm, texto: `${dia} de ${MESES[mes - 1].toLowerCase()}, às ${hhmm} (horário de Brasília)` };
}

// ── Textos fixos que vão pra pergunta da IA ──────────────────────────────────

/** O que cada Deus significa como clima de um ANO inteiro (nunca como evento certo). */
export const DEUS_DO_ANO = {
  amigo: {
    curto: 'autonomia e gente parecida com você',
    clima: 'O ano reforça o seu próprio elemento: mais autonomia, mais vontade de fazer do seu jeito e mais gente parecida com você por perto, seja em aliança, seja na disputa pelo mesmo espaço.',
    bemUsado: 'Projetos que dependem da sua iniciativa e parcerias entre iguais, com papéis claros.',
    cuidado: 'Teimosia e dinheiro dividido sem acordo escrito.',
  },
  rival: {
    curto: 'competição e ousadia',
    clima: 'O ano traz o seu elemento com a polaridade oposta: a disputa por espaço, cliente e atenção fica mais visível, e junto vem coragem para arriscar.',
    bemUsado: 'Vender, se posicionar e entrar num mercado novo com a conta feita.',
    cuidado: 'Empréstimo, sociedade sem contrato e gasto por impulso para provar alguma coisa.',
  },
  deusComida: {
    curto: 'criação, prazer e talento',
    clima: 'O ano escoa o seu elemento em criação: as ideias saem com mais facilidade, o prazer no que você faz aumenta e cresce a vontade de ensinar e mostrar.',
    bemUsado: 'Produzir, publicar, ensinar e transformar talento em produto.',
    cuidado: 'Conforto demais e projeto que fica só no prazer, sem prazo.',
  },
  oficialFerido: {
    curto: 'criatividade afiada e questionamento',
    clima: 'O ano escoa o seu elemento com a polaridade oposta: criatividade afiada, vontade de questionar regra e pouca paciência com hierarquia.',
    bemUsado: 'Inovar, escrever, propor um jeito novo de fazer e empreender.',
    cuidado: 'Crítica dita no calor da hora e atrito com quem tem autoridade.',
  },
  riquezaIndireta: {
    curto: 'dinheiro em movimento e oportunidade',
    clima: 'O ano traz o elemento que você controla, com a mesma polaridade: dinheiro em movimento, negócio, venda e oportunidade que pede risco calculado.',
    bemUsado: 'Testar uma fonte nova de renda e negociar com quem decide na hora.',
    cuidado: 'O que entra fácil também sai fácil: gasto sem planilha.',
  },
  riquezaDireta: {
    curto: 'dinheiro construído e patrimônio',
    clima: 'O ano traz o elemento que você controla, com a polaridade oposta: dinheiro construído com constância, preço justo, salário e patrimônio.',
    bemUsado: 'Organizar as finanças, rever preço e fechar acordo de longo prazo.',
    cuidado: 'Apego ao que é garantido a ponto de recusar o que faria crescer.',
  },
  seteMatancas: {
    curto: 'pressão, autoridade e coragem',
    clima: 'O ano traz o elemento que controla o seu, com a mesma polaridade: pressão direta, cobrança, competição e decisões duras. Bem canalizada, essa pressão vira autoridade e coragem.',
    bemUsado: 'Assumir a frente numa situação difícil, escolher as brigas com estratégia e colocar limite.',
    cuidado: 'Responder à pressão com orgulho ou no impulso.',
  },
  oficialDireto: {
    curto: 'estrutura, reputação e compromisso',
    clima: 'O ano traz o elemento que controla o seu, com a polaridade oposta: estrutura, responsabilidade, reputação, regras e compromissos, também os afetivos.',
    bemUsado: 'Formalizar, assumir um cargo ou papel, cumprir prazo e construir reputação.',
    cuidado: 'Rigidez e medo de errar travando a decisão.',
  },
  recursoIndireto: {
    curto: 'intuição e estudo fora do comum',
    clima: 'O ano traz o elemento que gera o seu, com a mesma polaridade: intuição, estudo fora do comum, vontade de recolhimento e de entender as coisas por dentro.',
    bemUsado: 'Estudar, pesquisar, desenvolver um método próprio e desacelerar com propósito.',
    cuidado: 'Isolamento e plano que nunca sai da cabeça.',
  },
  recursoDireto: {
    curto: 'apoio, aprendizado e descanso',
    clima: 'O ano traz o elemento que gera o seu, com a polaridade oposta: apoio, aprendizado, mentoria, certificação e descanso que recupera.',
    bemUsado: 'Pedir ajuda, fazer um curso e se cercar de quem sabe mais.',
    cuidado: 'Esperar demais pelos outros e adiar a ação.',
  },
};

/** O elemento de um trio, visto do Day Master (pela relação entre elementos). */
export const ELEMENTO_PRO_DM = [
  'o seu próprio elemento (autonomia)',
  'o elemento da sua expressão (criar e mostrar)',
  'o elemento do dinheiro (Riqueza)',
  'o elemento da cobrança e da autoridade (Poder)',
  'o elemento do apoio (Recurso)',
];

/** Área de cada pilar, sem gênero (o mesmo sentido de POSICAO_EXPLICA do Seu Dia). */
export const AREA_DO_PILAR = {
  ano: 'imagem, família e como os outros te veem',
  mes: 'trabalho e carreira',
  dia: 'vida íntima e relação amorosa',
  hora: 'projetos pessoais e o que você cria',
};

export const NOME_PILAR = { ano: 'do ano de nascimento', mes: 'do mês de nascimento', dia: 'do dia de nascimento', hora: 'da hora de nascimento' };

/** O que cada relação entre o ramo do ano e um ramo do mapa quer dizer. */
export const RELACAO_NO_ANO = {
  trio: 'Os dois animais são do mesmo trio do zodíaco chinês: um reforça o outro e essa área ganha vento a favor no ano.',
  combinacao: 'Os dois animais formam um par que se completa: acordo e facilidade nessa área.',
  choque: 'Os dois animais são opostos no zodíaco chinês: essa área fica em movimento, com mudança e instabilidade.',
  punicao: 'Os dois animais fazem parte de um grupo que se desgasta: cobrança, atrito com autoridade e acordo que azeda nessa área.',
  dano: 'Atrito discreto nessa área, sem briga aberta: ruído, mal-entendido e combinado que se perde.',
};

export const NOME_RELACAO = { trio: 'Trio', combinacao: 'Combinação', choque: 'Choque', punicao: 'Punição', dano: 'Dano' };

export const MESMO_ANIMAL = 'O ano é do mesmo animal do seu ano de nascimento: na tradição chinesa, um ano de virada pessoal, que pede escolhas mais conscientes.';
export const FLOR_DE_PESSEGO = 'O ramo do ano é a sua Flor de Pêssego: magnetismo, vida social e atração em alta.';
export const COMBINA_DM = 'O tronco do ano se combina com o seu Day Master (合), a ligação mais forte entre dois troncos: o tema do ano fica colado em você, com atração e compromisso juntos.';

/** Como a força do Day Master muda a leitura do Deus do ano (só quando muda alguma coisa). */
const DEUSES_QUE_PESAM = new Set(['deusComida', 'oficialFerido', 'riquezaIndireta', 'riquezaDireta', 'seteMatancas', 'oficialDireto']);
export const FORCA_NO_ANO = {
  forteComPeso: 'O seu Day Master é forte no mapa: ele tem base para transformar o que o ano exige em resultado.',
  fracoComPeso: 'O seu Day Master tem pouca reserva no mapa: o ano exige mais do que ele repõe, então apoio, pausa e escolha de prioridades contam em dobro.',
  fracoComApoio: 'O seu Day Master tem pouca reserva no mapa e o ano traz justamente o que falta: apoio a favor.',
  forteComApoio: 'O seu Day Master já é forte no mapa e o ano reforça mais do mesmo: o cuidado é com o excesso de confiança.',
};

export function forcaNoAno(nivel, deus) {
  if (nivel === 'equilibrado' || !nivel || !deus) return null;
  const pesa = DEUSES_QUE_PESAM.has(deus);
  if (nivel === 'forte') return pesa ? FORCA_NO_ANO.forteComPeso : FORCA_NO_ANO.forteComApoio;
  return pesa ? FORCA_NO_ANO.fracoComPeso : FORCA_NO_ANO.fracoComApoio;
}

// ── Montagem ─────────────────────────────────────────────────────────────────

const nomeTronco = (t) => `${ELEMENTOS[TRONCOS[t].elemento].nome} ${TRONCOS[t].yang ? 'Yang' : 'Yin'}`;
const nomeDoPilar = (p) => `${TRONCOS[p.tronco].pinyin} ${RAMOS[p.ramo].pinyin}, ${RAMOS[p.ramo].animal} de ${ELEMENTOS[TRONCOS[p.tronco].elemento].nome}`;

/** Primeira frase de um texto. */
const primeiraFrase = (t) => (String(t || '').match(/^[^.!?]+[.!?]/) || [String(t || '')])[0].trim();

/**
 * Tudo o que a seção "Seu <ano>" pode usar, calculado.
 * @param {{ dataNascimento: string, hora?: string|null, tz?: string|null, lon?: number|null, ano: number }} p
 */
export function dadosDoAno({ dataNascimento, hora = null, tz = null, lon = null, ano }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dataNascimento || '')) || !Number.isInteger(ano)) return null;
  const horaOk = typeof hora === 'string' && /^\d{1,2}:\d{2}/.test(hora) ? hora.slice(0, 5) : null;
  const mesNasc = Number(dataNascimento.slice(5, 7));

  // Numerologia
  const anoPessoal = calcularAnoPessoal(dataNascimento, ano);
  const tema = ANO_TEMA[anoPessoal] || null;
  const meses = MESES.map((nome, i) => {
    const numero = calcularMesPessoal(dataNascimento, ano, i + 1);
    const t = MES_TEMA[numero] || {};
    return {
      mes: i + 1,
      nome,
      numero,
      titulo: t.titulo || '',
      contexto: contextoDoMes(anoPessoal, numero) || primeiraFrase(t.texto),
      foco: Array.isArray(t.foco) ? t.foco[0] : '',
      aniversario: i + 1 === mesNasc,
    };
  });

  // BaZi
  const mapa = calcularBazi({ data: dataNascimento, hora: horaOk, tz: tz || TZ_BR, lon: Number.isFinite(lon) ? lon : null });
  const dm = mapa.diaMestre;
  const textoDM = DIA_MESTRE[dm];
  const forca = forcaDiaMestre(mapa);
  const pilar = pilarDoAnoGregoriano(ano);
  const deus = dezDeuses(dm, pilar.tronco);
  const ocultoPrincipal = RAMOS[pilar.ramo].ocultos[0];
  const deusOculto = dezDeuses(dm, ocultoPrincipal);
  const elemCombina = combinacaoTroncos(pilar.tronco, dm);
  const flor = florDePessego(mapa.dia.ramo);

  const relacoes = [];
  for (const pos of ['ano', 'mes', 'dia', 'hora']) {
    const p = mapa[pos];
    if (!p) continue;
    const tipos = relacoesRamos(pilar.ramo, p.ramo);
    relacoes.push({
      pilar: pos,
      animal: RAMOS[p.ramo].animal,
      area: AREA_DO_PILAR[pos],
      mesmoAnimal: pos === 'ano' && p.ramo === pilar.ramo,
      tipos: tipos.map((tipo) => {
        const r = { tipo, texto: RELACAO_NO_ANO[tipo] };
        if (tipo === 'trio') {
          const trio = TRIOS.find((t) => t.ramos.includes(pilar.ramo) && t.ramos.includes(p.ramo));
          r.elemento = ELEMENTOS[trio.elemento].nome;
          r.proDM = ELEMENTO_PRO_DM[(trio.elemento - TRONCOS[dm].elemento + 5) % 5];
        }
        return r;
      }),
    });
  }

  // Janeiro (e o comecinho de fevereiro): ainda o ano chinês anterior
  const inicio = inicioDoAnoChines(ano);
  const pilarAnterior = pilarDoAnoGregoriano(ano - 1);
  const deusAnterior = dezDeuses(dm, pilarAnterior.tronco);

  return {
    ano,
    numerologia: {
      anoPessoal,
      titulo: tema?.titulo || '',
      texto: tema?.texto || '',
      meses,
    },
    bazi: {
      temHora: !!mapa.hora,
      diaMestre: {
        nome: nomeTronco(dm),
        pinyin: TRONCOS[dm].pinyin,
        imagem: textoDM?.imagem || '',
        essencia: primeiraFrase(textoDM?.essencia),
        // só o nome da sombra ("Rigidez", "Sensibilidade à crítica"): o resto do texto tem travessão
        sombra: String(textoDM?.sombra || '').split(/[.—]/)[0].trim(),
        forca: forca.nivel,
      },
      pilar: {
        nome: nomeDoPilar(pilar),
        animal: RAMOS[pilar.ramo].animal,
        elemento: ELEMENTOS[TRONCOS[pilar.tronco].elemento].nome,
        apelido: `${RAMOS[pilar.ramo].animal} de ${ELEMENTOS[TRONCOS[pilar.tronco].elemento].nome}`,
        oAnimal: oAnimal(RAMOS[pilar.ramo].animal),
        tronco: nomeTronco(pilar.tronco),
        inicio,
      },
      deus: { chave: deus, nome: DEZ_DEUSES[deus].nome, ...DEUS_DO_ANO[deus] },
      deusOculto: deusOculto === deus ? null : {
        chave: deusOculto, nome: DEZ_DEUSES[deusOculto].nome, tronco: nomeTronco(ocultoPrincipal), curto: DEUS_DO_ANO[deusOculto].curto,
      },
      combinaDiaMestre: elemCombina === null ? null : { elemento: ELEMENTOS[elemCombina].nome, texto: COMBINA_DM },
      forcaNoAno: forcaNoAno(forca.nivel, deus),
      florDePessego: flor === pilar.ramo,
      relacoes,
      janeiro: {
        apelido: `${RAMOS[pilarAnterior.ramo].animal} de ${ELEMENTOS[TRONCOS[pilarAnterior.tronco].elemento].nome}`,
        anoChines: ano - 1,
        deus: DEZ_DEUSES[deusAnterior].nome,
        deusCurto: DEUS_DO_ANO[deusAnterior].curto,
        florDePessego: flor === pilarAnterior.ramo,
      },
    },
  };
}

// Nesta seção, sempre "para" por extenso (decisão de dez/2026). As tabelas
// que vêm de fora (Ano Pessoal e Meses do lib/transitos12meses.js, também da
// Previsão do Ano) usam "pra" e "pro"; trocar lá mudaria aquela página, então a
// troca é feita aqui, no bloco que vai pra IA e na resposta dela (gerarSeuAnoIA).
const CONTRACOES = { pra: 'para', pras: 'para as', pro: 'para o', pros: 'para os' };
const RE_CONTRACAO = /(?<![a-zA-Zà-úÀ-Ú])(pras?|pros?)(?![a-zA-Zà-úÀ-Ú-])/gi;

/** "pra"/"pras"/"pro"/"pros" por extenso, mantendo a maiúscula do começo. */
export function semPra(texto) {
  return String(texto ?? '').replace(RE_CONTRACAO, (m) => {
    const t = CONTRACOES[m.toLowerCase()];
    return m[0] === m[0].toUpperCase() ? t[0].toUpperCase() + t.slice(1) : t;
  });
}

/**
 * semPra só fora de aspas: pra pergunta da IA, onde as regras gerais do Manual
 * (lib/manualEstilo.js, iguais em todas as seções) usam "pra" no texto corrido
 * e citam frases proibidas entre aspas ("você veio pra"), que ficam como estão.
 */
export function semPraForaDeAspas(texto) {
  return String(texto ?? '').split(/("[^"\n]*"|“[^”\n]*”)/).map((p, i) => (i % 2 ? p : semPra(p))).join('');
}

/** O que a seção guarda junto com o texto da IA (pra desenhar sem recalcular). */
export function metaDoAno(d) {
  return {
    ano: d.ano,
    anoPessoal: d.numerologia.anoPessoal,
    anoTitulo: d.numerologia.titulo,
    pilar: d.bazi.pilar.apelido,
    oAnimal: d.bazi.pilar.oAnimal,
    meses: d.numerologia.meses.map(({ mes, nome, numero, titulo }) => ({ mes, nome, numero, titulo })),
  };
}

/**
 * Os dados em texto, pra pergunta da IA. Só fatos calculados; nada que a IA
 * precise adivinhar.
 */
export function blocoDoAnoParaIA(d) {
  if (!d) return '';
  const { numerologia: n, bazi: b } = d;
  const linhas = [];
  linhas.push(`=== NUMEROLOGIA DE ${d.ano} ===`);
  linhas.push(`Ano Pessoal ${n.anoPessoal}: "${n.titulo}". ${n.texto}`);
  linhas.push('Meses Pessoais (o número de cada mês do calendário):');
  for (const m of n.meses) {
    linhas.push(`- ${m.nome}: Mês ${m.numero} (${m.titulo}). ${m.contexto}${m.aniversario ? ' [mês do aniversário]' : ''}`);
  }

  linhas.push('');
  linhas.push(`=== ASTROLOGIA CHINESA (BaZi) EM ${d.ano} ===`);
  linhas.push(`Day Master (o centro do mapa chinês): ${b.diaMestre.nome} (${b.diaMestre.pinyin}), ${b.diaMestre.imagem}. ${b.diaMestre.essencia} Sombra: ${b.diaMestre.sombra}.`);
  linhas.push(`Força do Day Master no mapa: ${b.diaMestre.forca}.`);
  linhas.push(`Pilar do ano chinês: ${b.pilar.nome} (tronco ${b.pilar.tronco}). Começa em ${b.pilar.inicio.texto}.`);
  linhas.push(`Deus do ano para este Day Master: ${b.deus.nome} (${b.deus.curto}). ${b.deus.clima} Bem usado: ${b.deus.bemUsado} Cuidado: ${b.deus.cuidado}`);
  if (b.deusOculto) linhas.push(`Por dentro, o ramo do ano carrega ${b.deusOculto.tronco}, que para este Day Master é ${b.deusOculto.nome} (${b.deusOculto.curto}).`);
  if (b.combinaDiaMestre) linhas.push(`Combinação de troncos: ${b.combinaDiaMestre.texto} (elemento formado: ${b.combinaDiaMestre.elemento}).`);
  if (b.forcaNoAno) linhas.push(b.forcaNoAno);
  if (b.florDePessego) linhas.push(FLOR_DE_PESSEGO);
  linhas.push(`Ramo do ano (${b.pilar.animal}) diante dos animais do mapa:`);
  for (const r of b.relacoes) {
    const partes = [];
    if (r.mesmoAnimal) partes.push(MESMO_ANIMAL);
    for (const t of r.tipos) partes.push(`${NOME_RELACAO[t.tipo]}: ${t.texto}${t.elemento ? ` O trio é de ${t.elemento}, que para este Day Master é ${t.proDM}.` : ''}`);
    linhas.push(`- ${r.animal} ${NOME_PILAR[r.pilar]} (área: ${r.area}): ${partes.length ? partes.join(' ') : 'nenhuma relação com o ramo do ano.'}`);
  }
  if (!b.temHora) linhas.push('Sem hora de nascimento: o pilar da hora não existe neste mapa. Não fale dele.');
  linhas.push(`Janeiro e o comecinho de fevereiro ainda são o ano chinês de ${b.janeiro.anoChines}, ${b.janeiro.apelido}: para este Day Master, ${b.janeiro.deus} (${b.janeiro.deusCurto}).${b.janeiro.florDePessego ? ' Esse ano anterior é a Flor de Pêssego desta pessoa (magnetismo e atração em alta).' : ''}`);
  return semPra(linhas.join('\n'));
}
