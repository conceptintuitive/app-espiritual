// lib/tarotTiragens.js — tiragens de tarô (fase 2 de "transformar o /tarot no
// tarô mais completo em português, integrado ao mapa"): Sim ou não (1 carta),
// 3 cartas por tema (amor, trabalho ou dinheiro), Decisão (2 caminhos, 4
// cartas) e Relacionamento (4 cartas). Puro e client-safe (vai pro
// navegador, junto com lib/tarot.js). Sem IA.
//
// COMO O TEXTO DE CADA POSIÇÃO É MONTADO ("cada posição com texto próprio por
// carta"): cada posição (a situação, o que pede atenção, o conselho, você, a
// outra pessoa...) usa o significado JÁ existente e aprovado da carta
// (lib/tarot.js — o mesmo texto que aparece em "Tire a sua carta" e nas
// páginas /tarot/[slug]), resolvido pelo lado em que ela saiu (invertida ou
// não, a mesma convenção de app/tarot/TireSuaCarta.js), dentro de uma frase
// de conexão própria da posição (CONECTORES abaixo, fixas, uma por posição).
// O resultado NÃO é o mesmo texto repetido: cada carta tem o seu próprio
// significado, e cada posição pergunta uma coisa diferente dele ("o que isso
// diz sobre a situação" × "o que isso pede de atenção" × "qual o conselho"
// são perguntas diferentes, com respostas diferentes, sobre a mesma carta).
// Essa escolha (em vez de escrever um texto novo e independente pra cada uma
// das 22 cartas × cada posição) é deliberada: mantém a voz da carta
// consistente em toda a leitura e escala sozinha pros 56 Arcanos Menores da
// fase 3, que só precisam ganhar os mesmos três campos (significado,
// significadoInvertido, palavrasChave) pra entrar automaticamente em todas
// as tiragens, como a fase 3 pede.
//
// A ÚNICA tabela com dado novo por carta é INCLINACAO_SIMNAO (Sim ou não):
// não dá pra derivar do significado se uma carta inclina mais pro "sim" ou
// pro "não" — isso é curadoria (a leitura mais citada desse uso do tarô).
// Sempre como reflexão, nunca como previsão garantida: "a carta inclina
// para", nunca "você vai" ou "vai acontecer".

import { ARCANOS_MAIORES, slugDoArcano, imagemDaCarta } from './tarot.js';
import { diaBrasilia } from './quizEtapas.js';

export const TEMAS_TIRAGEM = ['amor', 'trabalho', 'dinheiro'];

export const TIRAGENS = {
  simnao: {
    titulo: 'Sim ou não',
    pergunta: 'Pense numa pergunta de sim ou não e tire uma carta.',
    posicoes: [{ id: 'inclinacao', rotulo: 'A resposta da carta' }],
  },
  tema: {
    titulo: '3 cartas',
    pergunta: 'Escolha o tema e tire 3 cartas: a situação, o que pede atenção e o conselho.',
    posicoes: [
      { id: 'situacao', rotulo: 'A situação' },
      { id: 'atencao', rotulo: 'O que pede atenção' },
      { id: 'conselho', rotulo: 'O conselho' },
    ],
  },
  decisao: {
    titulo: 'Decisão',
    pergunta: 'Pense nos dois caminhos e tire 4 cartas: o que cada um abre e o que cada um pede.',
    posicoes: [
      { id: 'caminho_a_abre', rotulo: 'O que abre', grupo: 'Caminho A' },
      { id: 'caminho_a_pede', rotulo: 'O que pede', grupo: 'Caminho A' },
      { id: 'caminho_b_abre', rotulo: 'O que abre', grupo: 'Caminho B' },
      { id: 'caminho_b_pede', rotulo: 'O que pede', grupo: 'Caminho B' },
    ],
  },
  relacionamento: {
    titulo: 'Relacionamento',
    pergunta: 'Pense na relação e tire 4 cartas: você, a outra pessoa, a relação e o conselho.',
    posicoes: [
      { id: 'voce', rotulo: 'Você' },
      { id: 'outra_pessoa', rotulo: 'A outra pessoa' },
      { id: 'relacao', rotulo: 'A relação' },
      { id: 'conselho', rotulo: 'O conselho' },
    ],
  },
};

const CONECTORES = {
  situacao: (sig) => `A situação tem a marca desta carta: ${sig}`,
  atencao: (sig) => `Isto pede atenção agora: ${sig}`,
  conselho: (sig) => `O conselho que a carta traz: ${sig}`,
  voce: (sig) => `Do seu lado: ${sig}`,
  outra_pessoa: (sig) => `Do lado da outra pessoa: ${sig}`,
  relacao: (sig) => `No que une vocês dois: ${sig}`,
  caminho_a_abre: (sig) => `Esse caminho abre isto: ${sig}`,
  caminho_a_pede: (sig) => `Esse caminho pede isto: ${sig}`,
  caminho_b_abre: (sig) => `Esse caminho abre isto: ${sig}`,
  caminho_b_pede: (sig) => `Esse caminho pede isto: ${sig}`,
};

/** Sim ou não, por id de ARCANOS_MAIORES: 'sim' | 'nao' | 'depende'. */
export const INCLINACAO_SIMNAO = {
  0: 'sim', 1: 'sim', 2: 'depende', 3: 'sim', 4: 'sim', 5: 'depende', 6: 'depende',
  7: 'sim', 8: 'sim', 9: 'depende', 10: 'depende', 11: 'depende', 12: 'nao', 13: 'nao',
  14: 'depende', 15: 'nao', 16: 'nao', 17: 'sim', 18: 'nao', 19: 'sim', 20: 'depende', 21: 'sim',
};

const FRASE_INCLINACAO = {
  sim: 'A carta inclina para o sim.',
  nao: 'A carta inclina para o não.',
  depende: 'A carta pede mais clareza antes de decidir.',
};

/** Texto de uma posição, pra uma carta já sorteada (id + invertida). */
export function textoDaPosicao(cartaId, invertida, posicaoId) {
  const carta = ARCANOS_MAIORES[cartaId];
  const sig = invertida ? carta.significadoInvertido : carta.significado;
  if (posicaoId === 'inclinacao') {
    const lean = INCLINACAO_SIMNAO[cartaId];
    return `${FRASE_INCLINACAO[lean]} ${sig}`;
  }
  return CONECTORES[posicaoId](sig);
}

/** Sorteia `n` cartas distintas (sem repetir), cada uma com 30% de chance de sair invertida. */
function sortearSemRepeticao(n) {
  const ids = ARCANOS_MAIORES.map((c) => c.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids.slice(0, n).map((id) => ({ id, invertida: Math.random() < 0.3 }));
}

/**
 * Tira uma leitura completa: sorteia as cartas das posições do tipo e monta
 * o texto de cada uma.
 * @param {'simnao'|'tema'|'decisao'|'relacionamento'} tipo
 * @param {{ tema?: 'amor'|'trabalho'|'dinheiro' }} [opcoes]
 */
export function tirarLeitura(tipo, { tema = null } = {}) {
  const config = TIRAGENS[tipo];
  if (!config) return null;
  const sorteio = sortearSemRepeticao(config.posicoes.length);
  const cartas = config.posicoes.map((pos, i) => {
    const { id, invertida } = sorteio[i];
    const carta = ARCANOS_MAIORES[id];
    return {
      posicaoId: pos.id,
      rotulo: pos.rotulo,
      grupo: pos.grupo || null,
      id,
      nome: carta.nome,
      simbolo: carta.simbolo,
      slug: slugDoArcano(carta.nome),
      imagem: imagemDaCarta(id),
      invertida,
      texto: textoDaPosicao(id, invertida, pos.id),
    };
  });
  return { tipo, tema, dia: diaBrasilia(), cartas };
}

// ── Guardar a tiragem do dia no aparelho ────────────────────────────────────

function chave(tipo, tema) {
  return `ic_tarot_tiragem_${tipo}${tema ? `_${tema}` : ''}`;
}

/** A tiragem já feita hoje pra esse tipo (+tema), ou null (ainda não tirou / já virou o dia). */
export function lerTiragemDoDia(tipo, tema = null) {
  try {
    const raw = window.localStorage.getItem(chave(tipo, tema));
    if (!raw) return null;
    const leitura = JSON.parse(raw);
    if (leitura?.dia !== diaBrasilia()) return null;
    return leitura;
  } catch {
    return null;
  }
}

export function salvarTiragemDoDia(leitura) {
  try { window.localStorage.setItem(chave(leitura.tipo, leitura.tema), JSON.stringify(leitura)); } catch {}
}

/** Texto do convite final, ligado ao tema/tipo da tiragem (sem IA). */
export const CTA_TIRAGEM_TEXTO = {
  simnao: 'Essa é uma leitura pontual. No seu mapa grátis dá pra ver o padrão de fundo, não só o momento.',
  decisao: 'A carta mostra um recorte. No seu mapa grátis dá pra ver o que já é seu de costume nessas escolhas.',
  relacionamento: 'Essa leitura é sobre hoje. No seu mapa grátis dá pra ver o seu jeito de se relacionar, o pano de fundo.',
  tema_amor: 'Quer ver o que o seu mapa diz sobre amor, além desta leitura? É grátis.',
  tema_trabalho: 'Quer ver o que o seu mapa diz sobre trabalho, além desta leitura? É grátis.',
  tema_dinheiro: 'Quer ver o que o seu mapa diz sobre dinheiro, além desta leitura? É grátis.',
};

export function ctaDaTiragem(tipo, tema) {
  return CTA_TIRAGEM_TEXTO[tipo === 'tema' ? `tema_${tema}` : tipo];
}
