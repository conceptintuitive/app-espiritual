// lib/mapaVivoPerfis.js — setup dos 8 perfis de teste fixos do Reels "Mapa
// ao vivo" (lib/reelsMapaVivo.js, SOCIAL_REELS_MAPA_VIVO=on), chamado pela
// rota admin `app/api/admin/gerar-perfis-mapa-vivo/route.js`.
//
// **1 perfil por chamada (dez/2026, fix de produção)**: a 1ª versão da rota
// gerava os 8 perfis faltantes num `for` só, dentro de uma única resposta —
// no Vercel Hobby, que trava a execução de verdade em 60s não importa o
// `maxDuration` configurado (300 aqui, só vale no plano Pro), isso estourou
// com 504 FUNCTION_INVOCATION_TIMEOUT antes de gravar qualquer id em
// `social_reels_mapa_vivo_perfis` (o insert nessa tabela só acontecia depois
// do loop INTEIRO terminar). `avancarSetupMapaVivo` agora processa só o
// PRÓXIMO perfil que falta a cada chamada com `&apply=1` e devolve
// "N/8 prontos. Chame de novo pra continuar." — a Bianca chama a rota até 8
// vezes (ou até a resposta dizer "completo: true").
//
// **Até 3 seções por chamada, cada uma persistindo sozinha (dez/2026, fix de
// um 2º 504)**: mesmo com 1 perfil por chamada, as 6 seções de IA desse
// perfil rodavam todas em paralelo e só eram salvas num update COMBINADO no
// fim — um perfil com 1 seção lenta ainda estourava os 60s do Hobby, e como
// nada tinha sido persistido ainda, a tentativa seguinte perdia até as
// seções que já tinham terminado rápido. Agora `gerarEPersistirSecoes` tenta
// no máximo `LIMITE_SECOES_POR_CHAMADA` (3) seções por chamada, e cada
// chamada de IA grava a PRÓPRIA seção (`analises.update({ [campo]: valor })`)
// assim que termina, sem esperar as outras da mesma leva — corre contra um
// timer (`limiteMs`, padrão `LIMITE_MS_PADRAO` 45s) via `Promise.race`, então
// a função sempre responde bem antes do limite real de 60s do Hobby, mesmo
// que alguma seção fique presa. Depois da corrida, `gerarOuCompletarPerfil`
// reconsulta a linha em `analises` (fonte da verdade) em vez de confiar no
// que esta chamada tentou gerar — o timer pode ter vencido com alguma
// seção ainda em voo. Com isso, um perfil sem falhas normalmente leva 2
// chamadas pra ficar completo (3 + 3), não 1.
//
// **Reaproveita em vez de duplicar**: antes de inserir em `analises`,
// procura uma linha existente com o mesmo e-mail (`mapavivo<k+1>@exemplo.com`)
// — pode ter sobrado de uma tentativa anterior que estourou o tempo depois
// de já ter inserido a linha mas antes de terminar as 6 seções de IA.
// Encontrando, reaproveita o `id` e gera só as seções de IA que ainda faltam
// (nunca regenera as que já existem). O `id` só entra em
// `social_reels_mapa_vivo_perfis` depois que as 6 estão confirmadas
// presentes — nunca antes, pra nunca registrar um perfil incompleto.
//
// Fuso simplificado pra Ascendente (dez/2026): todos os 8 perfis usam
// 'America/Sao_Paulo' (UTC-3 atual, sem horário de verão desde 2019) mesmo
// Belém/PA tecnicamente sendo America/Belem — os dois têm o mesmo offset
// hoje, e são datas de exemplo, não de cliente real; simplificação
// deliberada pra não precisar do lookup de município por IBGE aqui.

import { calcularPlanetas, calcularAscendente, calcularSignoSolar, calcularAnoPessoal, calcularNumeroAlma, calcularNumeroExpressao, calcularNumeroVida } from './calculos.js';
import { gerarPreviewIA, gerarDiagnosticoIA, gerarAmorIA, gerarArquetiposIA, gerarPlano7IA, gerarInterpretacaoTarotIA } from './ia.js';
import { buildDiagnosticoCtx, buildAmorCtx, buildArquetiposCtx, buildPlano7Ctx } from './manualgenerator.js';
import { cruzadoDaLinha, astroDaLinha } from './manualCruzadoServidor.js';
import { sortearCarta } from './tarot.js';
import { NOMES_EXEMPLO, SOBRENOMES_EXEMPLO, QUIZ_AREAS } from './reelsMapa.js';

export const TABELA_PERFIS_MAPA_VIVO = 'social_reels_mapa_vivo_perfis';

// As 6 seções de IA iniciais (as mesmas do after() de
// app/api/gerar-analise/route.js: preview, diagnóstico, amor, arquétipos,
// plano de 7 dias, interpretação da carta). Um perfil só é "completo" quando
// as 6 estão presentes.
export const SECOES_IA_MAPA_VIVO = ['preview_gerado', 'diagnostico_gerado', 'amor_gerado', 'arquetipos_gerado', 'plano7_gerado', 'carta_tarot_interpretacao'];

const CIDADE_LATLON = {
  'Vitória, ES': [-20.3155, -40.3128],
  'Recife, PE': [-8.0476, -34.877],
  'Curitiba, PR': [-25.4284, -49.2733],
  'Belo Horizonte, MG': [-19.9167, -43.9345],
  'Salvador, BA': [-12.9777, -38.5016],
  'Belém, PA': [-1.4558, -48.4902],
  'Goiânia, GO': [-16.6869, -49.2648],
  'Florianópolis, SC': [-27.5954, -48.548],
};

// 8 perfis variados (datas escolhidas pra dar números/signos diferentes,
// conferido rodando lib/calculos.js de verdade antes de escrever aqui —
// nenhuma é de uma pessoa real). 4 com hora, 4 sem (variedade real do site).
export const PERFIS_MAPA_VIVO = [
  { data: '1992-03-31', hora: '08:15', cidade: 'Vitória, ES' },
  { data: '1990-07-29', hora: null, cidade: 'Recife, PE' },
  { data: '1995-06-24', hora: '19:40', cidade: 'Curitiba, PR' },
  { data: '1983-01-30', hora: null, cidade: 'Belo Horizonte, MG' },
  { data: '1999-05-21', hora: '12:05', cidade: 'Salvador, BA' },
  { data: '1976-09-09', hora: null, cidade: 'Belém, PA' },
  { data: '2001-12-24', hora: '06:50', cidade: 'Goiânia, GO' },
  { data: '1986-08-26', hora: null, cidade: 'Florianópolis, SC' },
];

function calcularSignoReserva(dataISO) {
  const [, m, d] = dataISO.split('-').map(Number);
  if ((m === 3 && d >= 21) || (m === 4 && d <= 19)) return 'Áries';
  if ((m === 4 && d >= 20) || (m === 5 && d <= 20)) return 'Touro';
  if ((m === 5 && d >= 21) || (m === 6 && d <= 20)) return 'Gêmeos';
  if ((m === 6 && d >= 21) || (m === 7 && d <= 22)) return 'Câncer';
  if ((m === 7 && d >= 23) || (m === 8 && d <= 22)) return 'Leão';
  if ((m === 8 && d >= 23) || (m === 9 && d <= 22)) return 'Virgem';
  if ((m === 9 && d >= 23) || (m === 10 && d <= 22)) return 'Libra';
  if ((m === 10 && d >= 23) || (m === 11 && d <= 21)) return 'Escorpião';
  if ((m === 11 && d >= 22) || (m === 12 && d <= 21)) return 'Sagitário';
  if ((m === 12 && d >= 22) || (m === 1 && d <= 19)) return 'Capricórnio';
  if ((m === 1 && d >= 20) || (m === 2 && d <= 18)) return 'Aquário';
  return 'Peixes';
}

/** Quais das 6 seções de IA ainda faltam numa linha de `analises` (ou objeto parcial com as mesmas colunas). */
export function secoesFaltantes(linha) {
  return SECOES_IA_MAPA_VIVO.filter((campo) => linha?.[campo] == null);
}

export const perfilCompleto = (linha) => secoesFaltantes(linha).length === 0;

/** Monta os dados fixos e calculados de um perfil (puro, determinístico por `p`/`k` — sem rede). */
export function montarPerfilCandidato(p, k) {
  const nome = `${NOMES_EXEMPLO[k % NOMES_EXEMPLO.length]} ${SOBRENOMES_EXEMPLO[k % SOBRENOMES_EXEMPLO.length]}`;
  const email = `mapavivo${k + 1}@exemplo.com`;
  const area = QUIZ_AREAS[k % QUIZ_AREAS.length];
  const temHora = !!p.hora;
  const utcOffset = temHora ? -3 : null;
  const [lat, lon] = CIDADE_LATLON[p.cidade];

  let signo = calcularSignoReserva(p.data);
  try { signo = calcularSignoSolar(p.data, temHora ? p.hora : null, utcOffset) || signo; } catch { /* mantém a reserva */ }
  const numeroVida = calcularNumeroVida(p.data);
  const anoPessoal = calcularAnoPessoal(p.data);
  const numeroAlma = calcularNumeroAlma(nome);
  const numeroExpressao = calcularNumeroExpressao(nome);
  let planetas = null;
  try { planetas = calcularPlanetas(p.data, temHora ? p.hora : null, utcOffset); } catch { /* fica null */ }
  let signoAscendente = null;
  try { if (temHora) signoAscendente = calcularAscendente(p.data, p.hora, lat, lon, utcOffset); } catch { /* fica null */ }
  const cartaSorteada = sortearCarta();

  const dadosInsert = {
    nome,
    email,
    data_nascimento: p.data,
    hora_nascimento: temHora ? p.hora : null,
    local_nascimento: p.cidade,
    objetivo_principal: area,
    signo,
    numero_vida: numeroVida,
    ano_pessoal: anoPessoal ?? null,
    numero_alma: numeroAlma ?? null,
    numero_expressao: numeroExpressao ?? null,
    signo_lua: planetas?.signoLua ?? null,
    signo_venus: planetas?.signoVenus ?? null,
    signo_marte: planetas?.signoMarte ?? null,
    signo_nodo: planetas?.signoNodo ?? null,
    signo_mercurio: planetas?.signoMercurio ?? null,
    signo_ascendente: signoAscendente ?? null,
    lua_cuspide: planetas?.luaCuspide ?? null,
    latitude: lat,
    longitude: lon,
    carta_tarot: JSON.stringify(cartaSorteada),
    status: 'pendente',
    payment_status: 'pending',
    origem: 'teste',
    unsubscribed: true,
  };

  return { email, area, nome, planetas, signo, numeroVida, utcOffset, cartaSorteada, dadosInsert, data: p.data, hora: p.hora, cidade: p.cidade };
}

// Geradores padrão de cada seção — injetáveis (testes passam um `geradores`
// diferente em vez de mockar a API da Anthropic). `ctx` é o candidato de
// `montarPerfilCandidato` mais `rowCtx`/`id` (ver gerarOuCompletarPerfil).
export const GERADORES_PADRAO = {
  preview_gerado: async (ctx) => (await gerarPreviewIA({ signo: ctx.signo, signoLua: ctx.planetas?.signoLua ?? null, signoVenus: ctx.planetas?.signoVenus ?? null, signoMarte: ctx.planetas?.signoMarte ?? null, numN: ctx.numeroVida })) || null,
  diagnostico_gerado: async (ctx) => { const v = await gerarDiagnosticoIA(buildDiagnosticoCtx(ctx.rowCtx)); return v ? JSON.stringify(v) : null; },
  amor_gerado: async (ctx) => { const v = await gerarAmorIA(buildAmorCtx(ctx.rowCtx)); return v ? JSON.stringify(v) : null; },
  arquetipos_gerado: async (ctx) => { const v = await gerarArquetiposIA(buildArquetiposCtx(ctx.rowCtx)); return v ? JSON.stringify(v) : null; },
  plano7_gerado: async (ctx) => { const v = await gerarPlano7IA(buildPlano7Ctx(ctx.rowCtx)); return v ? JSON.stringify(v) : null; },
  carta_tarot_interpretacao: async (ctx) => { const v = await gerarInterpretacaoTarotIA({ carta: ctx.cartaSorteada, invertida: ctx.cartaSorteada.invertida, signo: ctx.signo, numN: ctx.numeroVida, objetivo: ctx.area, firstName: ctx.nome.split(' ')[0] }); return v ? JSON.stringify(v) : null; },
};

// No máximo 3 seções de IA por chamada (ver o cabeçalho do arquivo) e o
// timer padrão da corrida contra o 504 — exposto pra dar pra testar com um
// valor pequeno sem esperar 45s de verdade.
export const LIMITE_SECOES_POR_CHAMADA = 3;
export const LIMITE_MS_PADRAO = 45000;

/**
 * Tenta gerar até `LIMITE_SECOES_POR_CHAMADA` das seções de `faltando`
 * (subconjunto de SECOES_IA_MAPA_VIVO), em paralelo — cada uma grava a
 * PRÓPRIA coluna em `analises` assim que a chamada de IA volta, sem esperar
 * as outras da mesma leva nem devolver nada pra quem chamou persistir depois
 * (é o que faz o fix funcionar: se o processo morrer no meio, o que já foi
 * gravado fica gravado). Cada tarefa engole o próprio erro — uma seção que
 * rejeitar ou devolver vazio nunca derruba as outras nem vira unhandled
 * rejection. Corre contra um timer (`limiteMs`) via `Promise.race`, então
 * esta função sempre volta bem antes do limite real do Hobby, mesmo com
 * alguma seção lenta ainda em voo quando o timer vence. Não devolve nada:
 * quem chama deve reconsultar o banco pra saber o que realmente persistiu,
 * nunca confiar em agregar isto na mão (o timer pode vencer a corrida antes
 * de todas as tarefas resolverem).
 */
async function gerarEPersistirSecoes(supabase, analiseId, ctx, faltando, { geradores = GERADORES_PADRAO, limiteMs = LIMITE_MS_PADRAO } = {}) {
  const aTentar = faltando.slice(0, LIMITE_SECOES_POR_CHAMADA);
  const tarefas = aTentar.map(async (campo) => {
    try {
      const valor = await geradores[campo](ctx);
      if (!valor) return;
      await supabase.from('analises').update({ [campo]: valor }).eq('id', analiseId);
    } catch { /* a próxima chamada tenta de novo; o select fresco decide o que falta */ }
  });
  let timer;
  const corridaContraOTempo = new Promise((resolve) => { timer = setTimeout(resolve, limiteMs); });
  try {
    await Promise.race([Promise.allSettled(tarefas), corridaContraOTempo]);
  } finally {
    // Limpa o timer mesmo quando ele não venceu a corrida — senão o handle
    // fica pendurado até os `limiteMs` completos (45s por padrão), atrasando
    // a resposta real desta função à toa (e os testes, que não têm nada de
    // lento rodando de verdade).
    clearTimeout(timer);
  }
}

/**
 * Garante o perfil `k` (índice 0-7 em `perfis`): acha uma linha existente em
 * `analises` pelo e-mail (reaproveita em vez de duplicar) ou cria uma nova,
 * depois tenta gerar até 3 das seções de IA que ainda faltam (cada uma
 * persiste sozinha, ver `gerarEPersistirSecoes`) e reconsulta a linha pra
 * saber o estado real.
 * Devolve `{ id, nome, data, hora, cidade, signo, numeroVida, completo, faltam, prontasSecoes }`.
 */
export async function gerarOuCompletarPerfil(supabase, p, k, { geradores, limiteMs } = {}) {
  const candidato = montarPerfilCandidato(p, k);
  const { email, dadosInsert } = candidato;

  const { data: existentes, error: eSel } = await supabase
    .from('analises')
    .select(`id, ${SECOES_IA_MAPA_VIVO.join(', ')}`)
    .eq('email', email)
    .order('created_at', { ascending: false })
    .limit(1);
  if (eSel) throw new Error(`select por e-mail (${email}) falhou: ${eSel.message}`);

  let analiseId;
  let linhaAtual;
  if (existentes && existentes.length) {
    analiseId = existentes[0].id;
    linhaAtual = existentes[0];
  } else {
    const { data: inserida, error: eIns } = await supabase.from('analises').insert(dadosInsert).select('id').single();
    if (eIns) throw new Error(`insert falhou: ${eIns.message}`);
    analiseId = inserida.id;
    linhaAtual = { id: analiseId, ...Object.fromEntries(SECOES_IA_MAPA_VIVO.map((c) => [c, null])) };
  }

  const resumo = { id: analiseId, nome: candidato.nome, data: candidato.data, hora: candidato.hora, cidade: candidato.cidade, signo: candidato.signo, numeroVida: candidato.numeroVida };

  const faltandoAntes = secoesFaltantes(linhaAtual);
  if (faltandoAntes.length === 0) {
    return { ...resumo, completo: true, faltam: [], prontasSecoes: SECOES_IA_MAPA_VIVO.length };
  }

  const rowCtx = { ...dadosInsert, id: analiseId };
  rowCtx.__cruzado = cruzadoDaLinha({ ...rowCtx, fuso_iana: 'America/Sao_Paulo', utc_offset_nascimento: candidato.utcOffset });
  rowCtx.__astro = astroDaLinha({ ...rowCtx, utc_offset_nascimento: candidato.utcOffset });

  await gerarEPersistirSecoes(supabase, analiseId, { ...candidato, rowCtx }, faltandoAntes, { geradores, limiteMs });

  // Fonte da verdade: reconsulta em vez de confiar no que esta chamada
  // tentou gerar — o timer pode ter vencido a corrida com alguma seção
  // ainda em voo, então só o banco sabe o que realmente persistiu.
  const { data: linhaFrescaLista, error: eSel2 } = await supabase
    .from('analises')
    .select(SECOES_IA_MAPA_VIVO.join(', '))
    .eq('id', analiseId)
    .limit(1);
  if (eSel2) throw new Error(`select fresco (${analiseId}) falhou: ${eSel2.message}`);
  const linhaFresca = (linhaFrescaLista && linhaFrescaLista[0]) || linhaAtual;

  const faltandoDepois = secoesFaltantes(linhaFresca);
  return { ...resumo, completo: faltandoDepois.length === 0, faltam: faltandoDepois, prontasSecoes: SECOES_IA_MAPA_VIVO.length - faltandoDepois.length };
}

/**
 * Avança o setup em 1 passo: sem `apply`, só mostra a prévia; com `apply`,
 * gera (ou completa) só o PRÓXIMO perfil que falta e devolve o progresso —
 * nunca os 8 na mesma chamada (ver o cabeçalho do arquivo, fix do 504).
 * Idempotente: com os 8 já em `tabelaPerfis`, não faz nada mesmo com `apply`.
 */
export async function avancarSetupMapaVivo(supabase, { apply = false, perfis = PERFIS_MAPA_VIVO, tabelaPerfis = TABELA_PERFIS_MAPA_VIVO, geradores, limiteMs } = {}) {
  const { data: existentes, error: eSel } = await supabase.from(tabelaPerfis).select('analise_id');
  if (eSel) {
    return { erro: true, status: 500, mensagem: `tabela ${tabelaPerfis} indisponível (migração 0054 rodou?): ${eSel.message}` };
  }
  const idsExistentes = (existentes || []).map((r) => r.analise_id).filter(Boolean);

  // Idempotente: já tem os 8 (ou mais, por segurança) — devolve sem criar
  // nada, mesmo com &apply=1. Rodar de novo por engano nunca duplica.
  if (idsExistentes.length >= perfis.length) {
    return { apply, ja_existia: true, total: idsExistentes.length, ids: idsExistentes };
  }

  if (!apply) {
    return {
      apply: false,
      ja_existia: false,
      existentes: idsExistentes.length,
      faltam: perfis.length - idsExistentes.length,
      mensagem: `Prévia: ${idsExistentes.length}/${perfis.length} perfis já existem. Chame com &apply=1 pra gerar o próximo (1 perfil por chamada, pra caber no tempo de execução da Vercel). Isso insere em \`analises\` e chama a Anthropic de verdade (custo de IA único).`,
    };
  }

  const k = idsExistentes.length;
  const p = perfis[k];
  let resultado;
  try {
    resultado = await gerarOuCompletarPerfil(supabase, p, k, { geradores, limiteMs });
  } catch (err) {
    return { apply: true, perfil: k + 1, erro: true, mensagem: `Perfil ${k + 1} falhou: ${String(err?.message || err)}` };
  }

  if (!resultado.completo) {
    return {
      apply: true,
      ja_existia: false,
      perfil: k + 1,
      incompleto: true,
      secoes_prontas: resultado.prontasSecoes,
      secoes_total: SECOES_IA_MAPA_VIVO.length,
      faltam_secoes: resultado.faltam,
      mensagem: `Perfil ${k + 1}: ${resultado.prontasSecoes} de ${SECOES_IA_MAPA_VIVO.length} seções. Chame de novo pra continuar.`,
    };
  }

  const { error: eIns } = await supabase.from(tabelaPerfis).insert({ analise_id: resultado.id });
  if (eIns) {
    return { apply: true, perfil: k + 1, erro: true, mensagem: `Perfil ${k + 1} gerado, mas falhou gravar em ${tabelaPerfis}: ${eIns.message}` };
  }

  const prontos = idsExistentes.length + 1;
  const todosIds = [...idsExistentes, resultado.id];
  if (prontos >= perfis.length) {
    return { apply: true, ja_existia: false, perfil: k + 1, total: perfis.length, prontos, completo: true, ids: todosIds, mensagem: `${prontos}/${perfis.length} prontos. Todos os perfis foram gerados.` };
  }
  return { apply: true, ja_existia: false, perfil: k + 1, total: perfis.length, prontos, completo: false, mensagem: `${prontos}/${perfis.length} prontos. Chame de novo pra continuar.` };
}
