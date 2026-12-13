// lib/reelsMapa.js — o Reels semanal "Por dentro do seu mapa" (dez/2026,
// chave SOCIAL_REELS_MAPA=on; domingo, no lugar do narrado). ~15s, sem voz
// (só a trilha), no motor de Reels que já existe (página filmada quadro a
// quadro pelo GitHub Actions). Testado em tests/reelsMapa.test.js.
//
//   0,0–2,8s   gancho de identificação com o item da série da semana: o
//              número de vida da segunda (tema Padrões) ou o signo da terça
//              (tema Sombra), alternando a cada semana
//   2,8–7,6s   o quiz de verdade (as mesmas 4 etapas da home) preenchido
//              rápido com um perfil FICTÍCIO (perfilDeExemplo: nome unissex,
//              data calculada pra bater com o número/signo, cidade, sem hora)
//   7,6–8,0s   "Cruzando os seus 5 sistemas…"
//   8,0–10,9s  o resultado (topo do /resultado: nome, arquétipo, signo ·
//              número · anjo · Kin, "O que o seu mapa cruzou")
//   10,9–13,4s "O que o seu Manual revela" (secoesReveladas, as mesmas 3 do
//              /resultado) com o borrado
//   13,4–15,0s "Seu mapa é grátis: link na bio."
// Do 2,8s ao 13,4s fica a etiqueta "PERFIL FICTÍCIO DE EXEMPLO": nunca dado
// de cliente, e quem assiste sabe disso.
//
// Puro: os cálculos do mapa vêm de lib/mapaSintese.js (os mesmos do site), o
// sorteio é determinístico pela data (mesmo vídeo em qualquer máquina).

import { semente, NOME_FORMATO } from './reelsInterativo.js';
import { sistemasDaPessoa, sinteseDoMapa, destaqueDoMapa } from './mapaSintese.js';
import { secoesReveladas } from './resultadoManual.js';
import { getArquetipoPrincipal } from './arquetipoCard.js';
import { calcularNumeroVida, calcularSigno } from './calculos.js';

export const DURACAO_MAPA = 15;
export const NOME_MAPA = NOME_FORMATO.mapa; // domingo: DIA_MAPA/formatoDoReel em lib/reelsInterativo.js
export const FECHO_MAPA = 'Seu mapa é grátis: link na bio.';
export const ETIQUETA_MAPA = 'PERFIL FICTÍCIO DE EXEMPLO';

const SIGNOS = ['Áries', 'Touro', 'Gêmeos', 'Câncer', 'Leão', 'Virgem', 'Libra', 'Escorpião', 'Sagitário', 'Capricórnio', 'Aquário', 'Peixes'];
const SLUG_SIGNO = ['aries', 'touro', 'gemeos', 'cancer', 'leao', 'virgem', 'libra', 'escorpiao', 'sagitario', 'capricornio', 'aquario', 'peixes'];
const NUMEROS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 22, 33];
// nomes que servem pra qualquer gênero (a regra da marca vale até pro exemplo)
export const NOMES_EXEMPLO = ['Alex', 'Dani', 'Cris', 'Ariel', 'Sam', 'Noa'];
export const SOBRENOMES_EXEMPLO = ['Rocha', 'Lima', 'Costa', 'Alves', 'Ramos', 'Moura'];
export const CIDADES_EXEMPLO = ['Vitória, ES', 'Recife, PE', 'Curitiba, PR', 'Belo Horizonte, MG', 'Salvador, BA', 'Belém, PA', 'Goiânia, GO', 'Florianópolis, SC'];
// as mesmas opções do quiz da home (app/page.js)
export const QUIZ_AREAS = ['Amor e Relacionamentos', 'Carreira e Propósito', 'Dinheiro e Abundância', 'Autoconhecimento'];
export const QUIZ_PADROES = ['O tempo todo', 'Às vezes', 'Não tenho certeza'];

const somarDias = (dataISO, n) => new Date(Date.parse(`${dataISO}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

// ── O item da semana ───────────────────────────────────────────────────────

/** As datas do carrossel de número (segunda) e de signo (terça) da semana que termina no domingo. */
export const diasDaSerie = (domingoISO) => ({ numero: somarDias(domingoISO, -6), signo: somarDias(domingoISO, -5) });

/**
 * Número ou signo da semana: alterna a cada semana; sem o item daquele tipo
 * (dia não gerado), usa o outro; sem nenhum, sorteia pela data.
 * @param {string} dataISO
 * @param {{ numero?: string|number|null, signo?: string|null }} itens  social_conteudos.item da segunda e da terça
 * @returns {{ tipo: 'numero'|'signo', valor: number|string }}
 */
export function escolherItemDoMapa(dataISO, { numero = null, signo = null } = {}) {
  const n = NUMEROS.includes(Number(numero)) ? Number(numero) : null;
  const s = SIGNOS.includes(signo) ? signo : null;
  const semana = Math.floor(Date.parse(`${dataISO}T12:00:00Z`) / (7 * 86400000));
  const querNumero = semana % 2 === 0;
  if (querNumero && n != null) return { tipo: 'numero', valor: n };
  if (!querNumero && s) return { tipo: 'signo', valor: s };
  if (n != null) return { tipo: 'numero', valor: n };
  if (s) return { tipo: 'signo', valor: s };
  const k = semente(`mapa:item:${dataISO}`);
  return querNumero ? { tipo: 'numero', valor: NUMEROS[k % 9] } : { tipo: 'signo', valor: SIGNOS[k % 12] };
}

/** "numero:7" / "signo:Câncer" (vai assinado na URL da página, campo `visual`). */
export const codigoDoItem = (item) => `${item.tipo}:${item.valor}`;
export function itemDoCodigo(codigo) {
  const m = /^(numero|signo):(.+)$/.exec(String(codigo || ''));
  if (!m) return null;
  if (m[1] === 'numero') return NUMEROS.includes(Number(m[2])) ? { tipo: 'numero', valor: Number(m[2]) } : null;
  return SIGNOS.includes(m[2]) ? { tipo: 'signo', valor: m[2] } : null;
}

// ── O perfil fictício ──────────────────────────────────────────────────────

const dataBR = (iso) => iso.split('-').reverse().join('/');

/**
 * Um perfil de exemplo, fictício, que bate com o item (o número de vida ou o
 * signo do gancho) e tem convergência no mapa (pra tela do resultado ter o
 * que mostrar), de preferência uma convergência em que o próprio número/signo
 * do gancho vota. Determinístico pela data. Sem hora (o quiz funciona sem ela).
 * Anos de 1970 a 2005: o número 2 só sai com soma 20 (anos 2000+), o 33 só
 * com soma 33.
 */
export function perfilDeExemplo(dataISO, item) {
  const k = semente(`mapa:perfil:${dataISO}:${codigoDoItem(item)}`);
  const familia = item.tipo === 'numero' ? 'numero' : 'signo';
  const ANOS = 36; // 1970–2005
  let reserva = null;
  for (let tentativa = 0; tentativa < ANOS; tentativa++) {
    const ano = 1970 + ((k + tentativa * 7) % ANOS);
    const dias = [];
    for (let d = 0; d < 366; d++) {
      const iso = somarDias(`${ano}-01-01`, d);
      if (!iso.startsWith(String(ano))) break;
      const [, mm, dd] = iso.split('-').map(Number);
      const ok = item.tipo === 'numero'
        ? calcularNumeroVida(iso) === item.valor
        // longe da troca de signo (2 dias de folga), pra o Sol real não discordar da tabela
        : calcularSigno(dd, mm) === item.valor && calcularSigno(...diaVizinho(iso, -2)) === item.valor && calcularSigno(...diaVizinho(iso, 2)) === item.valor;
      if (ok) dias.push(iso);
    }
    for (let j = 0; j < Math.min(dias.length, 40); j++) {
      const iso = dias[(k + j * 13) % dias.length];
      const sistemas = sistemasDaPessoa({ dataNascimento: iso });
      if (item.tipo === 'signo' && sistemas.find((s) => s.chave === 'signos')?.valor !== item.valor) continue;
      const sintese = sinteseDoMapa(sistemas);
      const destaque = destaqueDoMapa(sistemas, sintese);
      if (!destaque.convergencia) continue;
      const perfil = {
        nome: NOMES_EXEMPLO[k % NOMES_EXEMPLO.length],
        sobrenome: SOBRENOMES_EXEMPLO[(k >>> 9) % SOBRENOMES_EXEMPLO.length],
        dataNascimento: iso,
        dataBR: dataBR(iso),
        cidade: CIDADES_EXEMPLO[(k >>> 3) % CIDADES_EXEMPLO.length],
        area: QUIZ_AREAS[(k >>> 5) % QUIZ_AREAS.length],
        padrao: QUIZ_PADROES[(k >>> 7) % 2], // "O tempo todo" ou "Às vezes"
        sistemas, destaque,
      };
      if (sintese.repete[0].familias.includes(familia)) return perfil;
      reserva ||= perfil;
    }
  }
  if (reserva) return reserva;
  throw new Error(`nenhum perfil de exemplo pra ${codigoDoItem(item)}`);
}
function diaVizinho(iso, n) {
  const [, mm, dd] = somarDias(iso, n).split('-').map(Number);
  return [dd, mm];
}

// ── O roteiro (tudo que aparece na tela) ───────────────────────────────────

/** O gancho em 2 linhas. */
export function ganchoDoMapa(item) {
  return item.tipo === 'numero'
    ? [`Número de vida ${item.valor}?`, 'Olha como fica um mapa assim por dentro.']
    : [`É de ${item.valor}?`, 'Olha como fica um mapa assim por dentro.'];
}

/**
 * Tudo o que o vídeo mostra, pronto pra página (só texto e números).
 * @returns {{ item, gancho: string[], perfil: object, quiz: object[], resultado: object, revela: object[], fecho: string, etiqueta: string }}
 */
export function roteiroMapa(dataISO, item) {
  const p = perfilDeExemplo(dataISO, item);
  const valor = (chave) => p.sistemas.find((s) => s.chave === chave);
  const signo = valor('signos')?.valor;
  const numero = Number(valor('numerologia')?.valor);
  const anjo = valor('anjo')?.valor;
  const kin = p.sistemas.find((s) => s.chave === 'kin-maia');
  const kinNumero = /(\d+)/.exec(kin?.sistema || '')?.[1];
  const arquetipo = getArquetipoPrincipal({ signo, numeroVida: numero, objetivoPrincipal: p.area });
  const c = p.destaque.convergencia;
  const revela = secoesReveladas({ signo, numero }).map(({ chave, rotulo, titulo, texto, borrado }) => ({ chave, rotulo, titulo, texto, borrado }));
  return {
    item,
    gancho: ganchoDoMapa(item),
    perfil: { nome: p.nome, data: p.dataBR, cidade: p.cidade },
    // e-mail de exemplo num domínio reservado pra isso (RFC 2606), nunca de alguém
    quiz: [
      { etapa: 1, pergunta: 'Qual área da sua vida está mais travada agora?', opcoes: QUIZ_AREAS, escolha: p.area },
      { etapa: 2, pergunta: 'Você sente que repete os mesmos padrões, mesmo tentando mudar?', opcoes: QUIZ_PADROES, escolha: p.padrao },
      { etapa: 3, pergunta: 'Qual é a sua data de nascimento?', campos: [{ rotulo: 'Data de nascimento', valor: p.dataBR }, { rotulo: 'Cidade onde nasceu', valor: p.cidade }], semHora: 'Não sei minha hora de nascimento' },
      { etapa: 4, pergunta: 'Quase lá! Onde enviamos seu resultado?', campos: [{ rotulo: 'Seu nome completo (de nascimento)', valor: `${p.nome} ${p.sobrenome}` }, { rotulo: 'Seu e-mail', valor: `${p.nome.toLowerCase()}@exemplo.com` }], botao: 'Ver meu mapa agora' },
    ],
    resultado: {
      nome: p.nome,
      arquetipo: arquetipo.nome,
      linha: [signo, `Número ${numero}`, anjo, kinNumero ? `Kin ${kinNumero}` : null].filter(Boolean).join(' · '),
      cruzou: c ? { rotulo: c.rotulo, nome: c.nome, frase: c.frase } : null,
    },
    revela,
    fecho: FECHO_MAPA,
    etiqueta: ETIQUETA_MAPA,
  };
}

// ── Linha do tempo (o estado da tela no instante t) ────────────────────────

export const TEMPOS_MAPA = {
  gancho: [0, 2.8],
  quiz: [2.8, 7.6],
  carregando: [7.6, 8.0],
  resultado: [8.0, 10.9],
  revela: [10.9, 13.4],
  fecho: [13.4, DURACAO_MAPA],
};
// Vídeo do TikTok (dez/2026): termina antes do fecho ("link na bio"), com fade
// de 0,3s; o "Link no perfil." fica na legenda (argumentosCorteTikTok).
export const CORTE_TIKTOK_MAPA = { ate: TEMPOS_MAPA.fecho[0], fade: 0.3 };
const PASSO_QUIZ = (TEMPOS_MAPA.quiz[1] - TEMPOS_MAPA.quiz[0]) / 4; // 1,2s por etapa
const TRANSICAO = 0.25;

const limita = (x) => Math.min(1, Math.max(0, x));
const arred = (x) => Math.round(x * 1000) / 1000;
/** Opacidade de uma cena que entra e sai com fade de TRANSICAO. */
function presenca(t, [ini, fim], { entra = true, sai = true } = {}) {
  if (t < ini || t > fim) return 0;
  const a = entra ? limita((t - ini) / TRANSICAO) : 1;
  const b = sai ? limita((fim - t) / TRANSICAO) : 1;
  return arred(Math.min(a, b));
}
/** Quantos caracteres de `texto` já foram "digitados" entre ini e fim. */
const digitado = (texto, t, ini, fim) => Math.round(String(texto).length * limita((t - ini) / Math.max(fim - ini, 0.001)));

/**
 * O que a tela mostra em t. Puro: a página só desenha.
 * @param {ReturnType<typeof roteiroMapa>} r
 */
export function cenaMapa(r, t) {
  const [q0] = TEMPOS_MAPA.quiz;
  const passo = Math.min(3, Math.max(0, Math.floor((t - q0) / PASSO_QUIZ)));
  const local = t - q0 - passo * PASSO_QUIZ; // 0 → 1,2 dentro da etapa
  const etapa = r.quiz[passo];
  const quiz = {
    opacidade: presenca(t, TEMPOS_MAPA.quiz),
    etapa: etapa.etapa,
    entrada: arred(limita(local / 0.2)), // cada etapa entra deslizando
    progresso: arred((passo + limita(local / PASSO_QUIZ)) / 4),
    escolhida: etapa.opcoes ? local >= 0.55 : false,
    toque: etapa.opcoes ? arred(limita((local - 0.45) / 0.25) * (1 - limita((local - 0.8) / 0.3))) : 0,
    campos: (etapa.campos || []).map((c, i) => {
      const [ini, fim] = etapa.etapa === 3 ? [[0.1, 0.5], [0.5, 0.9]][i] : [[0.08, 0.38], [0.38, 0.72]][i];
      return digitado(c.valor, t, q0 + passo * PASSO_QUIZ + ini, q0 + passo * PASSO_QUIZ + fim);
    }),
    semHora: etapa.etapa === 3 && local >= 0.95,
    botao: etapa.etapa === 4 ? arred(limita((local - 0.75) / 0.15)) : 0,
  };
  const [r0] = TEMPOS_MAPA.resultado;
  const [v0] = TEMPOS_MAPA.revela;
  return {
    gancho: presenca(t, TEMPOS_MAPA.gancho, { entra: false }),
    ganchoLinha2: arred(limita((t - 0.5) / 0.4)),
    quiz,
    carregando: presenca(t, TEMPOS_MAPA.carregando),
    resultado: presenca(t, TEMPOS_MAPA.resultado),
    // as linhas do resultado entram uma a uma
    resultadoLinhas: [0, 0.25, 0.5, 0.95, 1.2].map((d) => arred(limita((t - r0 - d) / 0.35))),
    revela: presenca(t, TEMPOS_MAPA.revela),
    revelaLinhas: [0, 0.35, 0.75, 1.15].map((d) => arred(limita((t - v0 - d) / 0.35))),
    fecho: presenca(t, TEMPOS_MAPA.fecho, { sai: false }),
    etiqueta: presenca(t, [TEMPOS_MAPA.quiz[0], TEMPOS_MAPA.revela[1]]),
  };
}

// ── Legenda do post ────────────────────────────────────────────────────────

/** "Mais de 1.700 mapas já foram feitos no site." (arredondado pra baixo na centena; < 100, null). */
export function textoMapasFeitos(total) {
  const n = Number(total);
  if (!Number.isFinite(n) || n < 100) return null;
  const redondo = Math.floor(n / 100) * 100;
  return `Mais de ${redondo.toLocaleString('pt-BR')} mapas já foram feitos no site.`;
}

/** Hashtags do tema do item (3 a 5, sem bloco genérico: o montarLegenda só completa até 3). */
export function hashtagsDoMapa(item) {
  if (item.tipo === 'numero') return ['#numerodevida', '#mapaastral', '#numerologia', '#autoconhecimento'];
  return [`#${SLUG_SIGNO[SIGNOS.indexOf(item.valor)]}`, '#mapaastral', '#signos', '#astrologia'];
}

/** A frase do tema antes do "Comenta MAPA" (ou do "Link na bio." sem o bot), no montarLegenda. */
export const CHAMADA_MAPA_REELS = 'Quer ver o seu mapa por dentro?';

/**
 * Legenda ({ gancho, texto[], hashtags[], chamada }, o formato do montarLegenda:
 * a chamada vira "… Comenta MAPA que a gente te manda o link." com o bot).
 * `mapasFeitos` = total real de mapas (contarMapasFeitos no servidor); sem
 * ele, a frase da prova social não entra (nunca um número inventado).
 */
export function legendaMapa(roteiro, { mapasFeitos = null } = {}) {
  const prova = textoMapasFeitos(mapasFeitos);
  return {
    gancho: roteiro.gancho.join(' '),
    texto: [
      'O quiz leva 1 minuto. No vídeo: as respostas, o resultado grátis e o começo do Manual do seu Mapa. O perfil é fictício, só de exemplo.',
      ...(prova ? [prova] : []),
      'Funciona sem a hora de nascimento.',
    ],
    hashtags: hashtagsDoMapa(roteiro.item),
    chamada: CHAMADA_MAPA_REELS,
  };
}
