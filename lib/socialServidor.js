// lib/socialServidor.js — banco, geração, publicação e avisos da automação
// social. SÓ SERVIDOR. Conteúdo: lib/social.js (dados + reserva) e
// lib/socialIA.js (texto da IA). Tabelas: migrações 0024 (social_posts,
// social_series, social_tokens) e 0025 (social_conteudos, social_respostas,
// social_alertas, colunas do Reels).
//
// Quem chama:
//   app/api/cron/social-semana  gerarSemana       (domingo: a semana seguinte)
//   app/api/cron/social         postarDia         (7h: story, carrossel, TikTok, início do Reels)
//   app/api/cron/social-hora    avancarReels + responderComentarios + Story da frase (21h)
//   app/api/social/reels/*      trabalhoDoReels + publicarReelsDoArquivo (GitHub Actions)
//   app/api/social/imagem       conteudoParaArte  (as artes)
//   app/api/social/previa       planoDaPrevia
// Reels: card de 9s (0026) → narrado (0028, SOCIAL_REELS_NARRADO) → interativo
// (0029, SOCIAL_REELS_INTERATIVO), cada um caindo no anterior se falhar.

import { Resend } from 'resend';
import {
  temaDoDia, temaDoNarrado, indiceDoNarrado, serieDoTema, dadosDoDia, reservaDoDia, validarConteudo, montarLegenda, tituloCurto, caminhoImagem, planoDosDias,
  comVersaoTikTok, telasDoTikTok, legendaDoTikTok,
  fixosDoPost, hashtagsDoPost, chamadaDoTema, TEMAS_FIXOS,
  somarDias, versaoConteudo, chaveLigada, hojeBrasilia, assinarImagem, redesLigadas,
} from './social.js';
import { REELS } from './reelsAnimacao.js';
import { gerarConteudoDoDia, gerarRoteiroReels, gerarRoteiroRemotion } from './socialIA.js';
import { assuntoDosDados, ctaDoDia, propsDoVideo, legendasDoRoteiro, linkNaBioHoje, temaDoRemotion, contaDoAnoPessoal, textoDaConta, ANO_DA_SERIE, VERSAO_ROTEIRO_REMOTION, contarPalavras as contarPalavrasRemotion, roteiroFixoDoTema, roteiroSignoNumeroDoDia } from './reelsRemotion.js';
import { ANO_PESSOAL_2027 } from './anoPessoal2027.js';
import { calcularAnoPessoal } from './calculos.js';
import {
  tokenInstagram, publicarNoInstagram, publicarCarrossel, criarContainerReels, statusContainer, publicarContainer,
  midiasRecentes, comentariosDaMidia, responderComentario, enviarRespostaPrivada, insightsDaMidia, METRICAS_REELS,
} from './instagram.js';
import { getValidAccessToken, getStoredTokens } from './tiktokOAuth.js';
import { enviarFotoProInbox, postarFotoDireto, enviarVideoProInbox, downloadVideo } from './tiktokContentPosting.js';
import { roteiroReels, trilhaDoDia, iniciarRender, consultarRender } from './socialReels.js';
import { decidirResposta } from './socialComentarios.js';
import { createHash } from 'node:crypto';
import { fechamentoDoDia, textoNarrado, palavrasDoAlinhamento, duracaoDoVideo, VERSAO_ROTEIRO, DURACAO_MAX_NARRADO } from './reelsRoteiro.js';
import { narrar, narracaoConfigurada, limiteMensal, mesBrasilia, cabeNoLimite } from './elevenlabs.js';
import {
  formatoDoDia, formatoDoReel, NOME_FORMATO, FORMATOS_INTERATIVOS, roteiroInterativo, textoDoRoteiro, textoDoSegmento, linhaDoTempo, legendaInterativa, CTA_PERFIL,
  inicioDaChamadaFalada, DIAS_REMOTION, deslocarLinhaCarta1909, ehDiaDeNumerosSituacoes,
} from './reelsInterativo.js';
import { CORTE_CARD } from './reelsVideo.js';
import { ARCANOS_MAIORES } from './tarot.js';
import { TEMAS as TEMAS_SEU_DIA } from './seuDiaTextos.js';
import { NUMERO_PROFUNDO } from './manualgenerator.js';
import { FRASES, fraseDoDia, creditoDaFrase, creditoFalado } from './frases.js';
import { getBaseUrl } from './baseUrl.js';
import { configGithub, dispararReelsSePreciso } from './githubActions.js';
import { legendasTikTokDoDia, formatoPrevistoDoVideo } from './tiktokLegendas.js';
import { roteiroMapa, legendaMapa, escolherItemDoMapa, codigoDoItem, itemDoCodigo, diasDaSerie, DURACAO_MAPA, CORTE_TIKTOK_MAPA } from './reelsMapa.js';
import { contarMapasFeitos } from './mapasFeitos.js';
import { roteiroNumerosSituacoes, legendaNumerosSituacoes, DURACAO_NUMEROS_SITUACOES } from './reelsNumerosSituacoes.js';
import { roteiroLua, legendaLua, luaDeHojeAssumeOReels, DURACAO_LUA } from './reelsLua.js';
import { idDoDia as idDoDiaMapaVivo, legendaMapaVivo, roteiroMapaVivo, textoDoRoteiroMapaVivo, DURACAO_MAPA_VIVO } from './reelsMapaVivo.js';
import { roteiroComentario, legendaComentario, DURACAO_COMENTARIO } from './reelsComentario.js';
import { dataNoComentario, ehOfensivo } from './socialComentarios.js';

const MAX_TENTATIVAS = 3;
const TRAVA_VENCE_MIN = 15; // 'enviando' parado há mais que isso = disparo anterior morreu
const REELS_DESISTE_H = 4; // Reels que não ficou pronto em 4h vira erro

export const EMAIL_ALERTA_PADRAO = 'conceptintuitive@gmail.com';
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

// ── Séries ─────────────────────────────────────────────────────────────────

/** { numero: 3, mente: 10, … } — próximo índice de cada série. {} se a tabela não existe. */
export async function lerEstadoSeries(supabase) {
  const { data, error } = await supabase.from('social_series').select('serie, proximo');
  if (error) return { estado: {}, erro: error.message };
  return { estado: Object.fromEntries((data || []).map((r) => [r.serie, r.proximo])) };
}

/** Garante proximo >= valor (só anda pra frente). */
async function levarSerieAte(supabase, serie, valor) {
  const agora = new Date().toISOString();
  const { data } = await supabase.from('social_series').update({ proximo: valor, updated_at: agora }).eq('serie', serie).lt('proximo', valor).select('serie');
  if (!data?.length) await supabase.from('social_series').upsert({ serie, proximo: valor, updated_at: agora }, { onConflict: 'serie', ignoreDuplicates: true });
}

// ── Conteúdo guardado (social_conteudos) ───────────────────────────────────

export async function lerConteudo(supabase, data) {
  if (!supabase) return null;
  const { data: row, error } = await supabase.from('social_conteudos').select('*').eq('data', data).maybeSingle();
  if (error) return null;
  return row || null;
}

function linhaDeConteudo(dados, conteudo, revisao) {
  return {
    data: dados.data, tema: dados.tema, serie: dados.serie, indice: dados.indice, item: dados.item,
    conteudo, fonte: conteudo.fonte, revisao, versao: versaoConteudo(conteudo), gerado_em: new Date().toISOString(),
  };
}

/**
 * Dados + conteúdo pra desenhar as artes (banco; sem linha, a reserva do
 * índice da URL). Mesma revalidação de garantirConteudoDoDia: se o que está
 * guardado não passa mais nas regras de hoje, desenha a arte com a reserva —
 * senão a imagem (o texto da tela) e a legenda do post saem diferentes (a
 * legenda já revalidada, a imagem não). Sem aviso por e-mail aqui: é a mesma
 * troca que garantirConteudoDoDia já avisa, e esta função é chamada por
 * imagem (várias vezes por post).
 */
export async function conteudoParaArte(supabase, data, indice = null) {
  const row = await lerConteudo(supabase, data);
  const { dados, conteudo } = conteudoDaLinha(data, row, indice);
  return { dados, conteudo, versao: row ? versaoConteudo(conteudo) : '' };
}

/** O bot de comentários está ligado? (a chamada "Comenta MAPA" e o "a gente te responde" dependem dele) */
export const respostasLigadas = () => chaveLigada(process.env.SOCIAL_RESPOSTAS);

/**
 * O conteúdo que sai, a partir da linha guardada (ou da reserva sem linha):
 * os fixos recalculados (fixosDoPost: chamada com ou sem o bot, hashtags,
 * sem travessão) e revalidado contra as regras de hoje. `trocaFixo` = a
 * quarta virou carrossel interativo (dez/2026) e a linha guardada ainda é do
 * tema antigo: sai o post da tabela do tema novo.
 */
export function conteudoDaLinha(data, row, indice = null, { trocar = true } = {}) {
  const respostas = respostasLigadas();
  const temaHoje = temaDoDia(data);
  const trocaFixo = trocar && !!row && TEMAS_FIXOS.includes(temaHoje) && row.tema !== temaHoje;
  const dados = trocaFixo ? dadosDoDia(data, null, temaHoje) : dadosDoDia(data, row?.indice ?? indice ?? 0, row?.tema);
  // `tiktok` = a versão do carrossel pro TikTok, sem o bot (comVersaoTikTok)
  if (!row?.conteudo || trocaFixo) return { dados, conteudo: comVersaoTikTok(reservaDoDia(dados, { respostas }), dados), valido: true, trocaFixo };
  const conteudo = fixosDoPost(row.conteudo, dados, { respostas });
  const v = validarConteudo(conteudo, dados);
  if (v.ok) return { dados, conteudo: comVersaoTikTok(conteudo, dados), valido: true, trocaFixo: false };
  return { dados, conteudo: comVersaoTikTok(reservaDoDia(dados, { respostas }), dados), valido: false, problemas: v.problemas, trocaFixo: false };
}

/** Por que o dia caiu no texto de reserva (revisao de gerarConteudoDoDia, lib/socialIA.js). */
function motivoDaReserva(revisao) {
  return [revisao?.geracao, ...[].concat(revisao?.revisao || []).filter((r) => typeof r === 'string'), ...(revisao?.checagem || [])]
    .filter(Boolean).join('; ') || 'IA reprovada';
}

/**
 * Gera (IA + revisão) e guarda os dias de `inicio` a `inicio + dias - 1`.
 * Dia que já tem conteúdo é pulado (refazer=true gera de novo, com o mesmo
 * item da série). As séries andam aqui, na geração.
 *
 * `refazer` nunca sobrescreve um dia que já começou a sair no ar (dez/2026):
 * se `social_posts` já tem alguma linha desse dia que não é `erro` (post no
 * ar, ou Reels com container/render já criado com a legenda antiga), regerar
 * deixaria a rede que ainda falta postar nesse mesmo dia com um texto
 * diferente do que a(s) outra(s) já publicaram — esses dias entram em
 * `puladosPublicados` e levam um aviso por e-mail, em vez de serem
 * sobrescritos sozinhos.
 */
export async function gerarSemana({ supabase, inicio, dias = 7, refazer = false, chamar }) {
  const datas = Array.from({ length: dias }, (_, k) => somarDias(inicio, k));
  const { data: existentes, error } = await supabase.from('social_conteudos').select('data, indice').in('data', datas);
  if (error) throw new Error(`social_conteudos: ${error.message} (rode a migração 0025)`);
  const { data: postados } = await supabase.from('social_posts').select('data, status').in('data', datas);
  const datasPublicadas = new Set((postados || []).filter((p) => p.status !== 'erro').map((p) => p.data));
  const { estado } = await lerEstadoSeries(supabase);
  const prox = { ...estado };

  const tarefas = [];
  const puladosPublicados = [];
  for (const data of datas) {
    const ja = (existentes || []).find((e) => e.data === data);
    if (ja && !refazer) continue;
    if (ja && refazer && datasPublicadas.has(data)) { puladosPublicados.push(data); continue; }
    const serie = serieDoTema(temaDoDia(data));
    let indice = ja?.indice ?? null;
    if (serie && indice == null) { indice = prox[serie] ?? 0; prox[serie] = indice + 1; }
    tarefas.push({ data, indice });
  }

  const feitos = await Promise.all(tarefas.map(async ({ data, indice }) => {
    const dados = dadosDoDia(data, indice);
    const { conteudo, revisao } = await gerarConteudoDoDia(dados, chamar ? { chamar } : undefined);
    const { error: e } = await supabase.from('social_conteudos').upsert(linhaDeConteudo(dados, conteudo, revisao), { onConflict: 'data' });
    return { data, tema: dados.tema, item: dados.item, fonte: conteudo.fonte, revisao, erro: e?.message || null };
  }));

  for (const [serie, valor] of Object.entries(prox)) if (valor !== estado[serie]) await levarSerieAte(supabase, serie, valor);

  // Reels narrado ligado: o roteiro falado de cada dia também sai agora (a
  // narração fica pro dia, no trabalho do workflow). Falhou = card de 9s no dia.
  // refazer só vale pros dias de `tarefas` (não publicados ainda) — um dia
  // pulado por já estar no ar (puladosPublicados) mantém o roteiro/narração
  // que já tem, pelo mesmo motivo do conteúdo em social_conteudos acima.
  const datasParaRefazer = new Set(tarefas.map((t) => t.data));
  let narrados = null;
  if (narradoLigado() || interativoLigado()) {
    narrados = await Promise.all(datas.map(async (data) => {
      try {
        const l = await garantirRoteiroNarrado({ supabase, data, chamar, refazer: refazer && datasParaRefazer.has(data) });
        return { data, fonte: l.fonte };
      } catch (err) {
        return { data, erro: String(err?.message || err).slice(0, 300) };
      }
    }));
  }

  // Legenda do TikTok de cada dia gerado (depois do roteiro do narrado, que ela usa)
  await Promise.all(feitos.filter((f) => !f.erro).map((f) => legendasTikTokSemFalhar(supabase, f.data)));

  const avisos = feitos.filter((f) => f.fonte === 'reserva' || f.erro).map((f) => ({
    rede: 'geração', tipo: `${f.data} ${f.tema}`,
    erro: f.erro || `saiu com o texto de reserva (${motivoDaReserva(f.revisao)})`,
  }));
  for (const n of narrados || []) if (n.erro) avisos.push({ rede: 'reels narrado', tipo: n.data, erro: `${n.erro}. Nesse dia sai o card de 9s.` });
  for (const data of puladosPublicados) avisos.push({ rede: 'geração', tipo: `${data} refazer`, erro: 'pedido com refazer=1, mas o dia já começou a sair no ar — mantido como está, não regerado.' });
  await avisarErro(inicio, avisos, 'Geração da semana');
  return { gerados: feitos, pulados: datas.length - tarefas.length, puladosPublicados, ...(narrados && { narrados }) };
}

/**
 * Conteúdo do dia pra postar: o guardado, ou gera na hora (IA, com reserva) e
 * guarda. Diferente de gerarSemana (domingo), esse caminho rodava sem avisar
 * por e-mail quando caía na reserva — dia que o cron de domingo pulou (ou não
 * rodou) e o cron das 7h gera na hora. Mesmo aviso, pra não passar batido.
 *
 * Revalida o que já está guardado contra as regras de HOJE antes de
 * devolver (dez/2026): o conteúdo pode ter sido gerado antes de uma mudança
 * de regra (o lote de domingo gera a semana toda de uma vez; uma regra nova
 * entre terça e sábado, por exemplo, não é checada de novo sozinha). Se não
 * passar mais, usa a reserva pra ESTE post (não reescreve a linha guardada,
 * só o que sai pro ar) e avisa por e-mail, com o mesmo formato do aviso de
 * "saiu com reserva" acima.
 */
export async function garantirConteudoDoDia(supabase, data, { chamar } = {}) {
  const row = await lerConteudo(supabase, data);
  if (row) {
    const r = conteudoDaLinha(data, row);
    if (r.trocaFixo) {
      // Quarta gerada antes da troca (tema "mente"): regrava a linha com o
      // carrossel interativo, desde que nada desse dia tenha saído ainda.
      const { data: postados } = await supabase.from('social_posts').select('status').eq('data', data);
      if (!(postados || []).some((p) => p.status !== 'erro')) {
        const linha = linhaDeConteudo(r.dados, r.conteudo, { fixo: true, antes: row.tema });
        const { error } = await supabase.from('social_conteudos').update(linha).eq('data', data);
        if (error) console.warn('⚠️ social_conteudos (quarta interativa):', error.message);
        else await legendasTikTokSemFalhar(supabase, data);
        return { ...row, ...linha };
      }
      // já saiu algo com o tema antigo: o resto do dia segue com ele
      const antigo = conteudoDaLinha(data, row, row.indice, { trocar: false });
      return { ...row, conteudo: antigo.conteudo, versao: versaoConteudo(antigo.conteudo) };
    }
    if (!r.valido) {
      await avisarErro(data, [{
        rede: 'geração', tipo: `${data} ${row.tema}`,
        erro: `o conteúdo já guardado não passa mais nas regras de hoje (gerado antes de uma mudança de regra): ${r.problemas.join('; ')}`,
      }], 'Conteúdo revalidado caiu na reserva');
    }
    return { ...row, conteudo: r.conteudo, versao: versaoConteudo(r.conteudo) };
  }
  const serie = serieDoTema(temaDoDia(data));
  const { estado } = await lerEstadoSeries(supabase);
  const indice = serie ? (estado[serie] ?? 0) : null;
  const dados = dadosDoDia(data, indice);
  const { conteudo, revisao } = await gerarConteudoDoDia(dados, chamar ? { chamar } : undefined);
  const linha = linhaDeConteudo(dados, conteudo, revisao);
  const { error } = await supabase.from('social_conteudos').insert(linha);
  if (!error && serie) await levarSerieAte(supabase, serie, indice + 1);
  if (!error) await legendasTikTokSemFalhar(supabase, data);
  if (conteudo.fonte === 'reserva') {
    await avisarErro(data, [{ rede: 'geração', tipo: `${data} ${dados.tema}`, erro: `saiu com o texto de reserva (${motivoDaReserva(revisao)})` }], 'Post do dia saiu com reserva');
  }
  const guardada = (await lerConteudo(supabase, data)) || linha;
  const r = conteudoDaLinha(data, guardada);
  return { ...guardada, conteudo: r.conteudo, versao: versaoConteudo(r.conteudo) };
}

// ── "Por dentro do seu mapa" (SOCIAL_REELS_MAPA=on, domingo) ──────────────
// 15s sem voz (lib/reelsMapa.js): o gancho é o número da segunda ou o signo da
// terça da mesma semana (social_conteudos.item), alternando; o resto é um
// perfil fictício calculado na hora. A legenda leva a contagem REAL de mapas
// (contarMapasFeitos); sem ela, a frase da prova social some.

export const mapaLigado = () => chaveLigada(process.env.SOCIAL_REELS_MAPA);

// ── "Mapa ao vivo" (SOCIAL_REELS_MAPA_VIVO=on, domingo) ────────────────────
// Substitui o "mapa" desenhado acima: em vez de recriar a UI num canvas
// capturado, grava de verdade o site rodando (Playwright, modo celular,
// scripts/reels/gravar-mapa-vivo.mjs) com 1 dos 8 perfis de teste fixos.
// Os ids desses 8 perfis ficam em `social_reels_mapa_vivo_perfis` (migração
// 0054), gerados 1x por GET /api/admin/gerar-perfis-mapa-vivo?secret=...&apply=1
// (rota admin — roda direto no site, que já tem as credenciais de produção;
// não faz parte do pipeline automático). Tabela vazia ou sem a migração =
// `idsMapaVivoDoBanco` devolve `[]`, `idDoDiaMapaVivo` devolve null, e o
// Reels cai pro "mapa" desenhado de sempre, mesmo com a flag ligada.

export const mapaVivoLigado = () => chaveLigada(process.env.SOCIAL_REELS_MAPA_VIVO);

const TABELA_MAPA_VIVO_PERFIS = 'social_reels_mapa_vivo_perfis';

/**
 * Os ids (uuid) dos perfis de teste fixos do Mapa ao vivo, gravados pela
 * rota admin. [] se a tabela estiver vazia ou a migração 0054 não tiver
 * rodado (nunca derruba o resto do Reels por causa disso).
 * @returns {Promise<string[]>}
 */
export async function idsMapaVivoDoBanco(supabase) {
  const { data, error } = await supabase.from(TABELA_MAPA_VIVO_PERFIS).select('analise_id');
  if (error || !data) return [];
  return data.map((r) => r.analise_id).filter(Boolean);
}

/** Nome, data de nascimento, cidade e objetivo do perfil (pra narração/digitação da gravação). Só os campos não sensíveis — são todos fictícios (origem='teste'). */
const CAMINHO_NARRACAO_MAPA_VIVO = 'mapa-vivo-narracao.mp3';
const TABELA_MAPA_VIVO_NARRACAO = 'social_reels_mapa_vivo_narracao';

/**
 * A narração é sempre o MESMO texto fixo (lib/reelsMapaVivo.js, sem IA, sem
 * personalização) — gerada 1 vez só e reaproveitada toda semana (migração
 * 0053, opcional). Sem a migração, ou sem ELEVENLABS_API_KEY/VOICE_ID,
 * devolve null — o vídeo sai mudo, só com a trilha (nunca quebra a
 * gravação por causa disso).
 * @returns {Promise<{ audio: string, duracao: number }|null>}
 */
export async function narracaoMapaVivo(supabase, { fetchFn } = {}) {
  const { data: ja } = await supabase.from(TABELA_MAPA_VIVO_NARRACAO).select('audio_caminho, duracao').eq('id', 'mapa-vivo').maybeSingle();
  if (ja?.audio_caminho) {
    const { data: pub } = supabase.storage.from(bucketReels()).getPublicUrl(ja.audio_caminho);
    if (pub?.publicUrl) return { audio: pub.publicUrl, duracao: Number(ja.duracao) || 0 };
  }
  if (!narracaoConfigurada()) return null;
  try {
    const n = await narrar({ texto: textoDoRoteiroMapaVivo(roteiroMapaVivo()), ...(fetchFn && { fetchFn }) });
    const { error: eUp } = await supabase.storage.from(bucketReels()).upload(CAMINHO_NARRACAO_MAPA_VIVO, n.audio, { contentType: 'audio/mpeg', upsert: true });
    if (eUp) { console.error('⚠️ narração do Mapa ao vivo (Storage):', eUp.message); return null; }
    const { error: eTab } = await supabase.from(TABELA_MAPA_VIVO_NARRACAO).upsert({ id: 'mapa-vivo', audio_caminho: CAMINHO_NARRACAO_MAPA_VIVO, duracao: n.duracao, gerado_em: new Date().toISOString() }, { onConflict: 'id' });
    if (eTab) console.error('⚠️ narração do Mapa ao vivo (migração 0053 rodou?):', eTab.message);
    const { data: pub } = supabase.storage.from(bucketReels()).getPublicUrl(CAMINHO_NARRACAO_MAPA_VIVO);
    return pub?.publicUrl ? { audio: pub.publicUrl, duracao: n.duracao } : null;
  } catch (err) {
    console.error('⚠️ narração do Mapa ao vivo:', err?.message);
    return null;
  }
}

export async function perfilMapaVivoDoId(supabase, id) {
  const { data, error } = await supabase.from('analises').select('nome, data_nascimento, local_nascimento, objetivo_principal').eq('id', id).maybeSingle();
  if (error || !data) return null;
  return {
    id,
    nome: data.nome,
    dataISO: data.data_nascimento || null,
    cidade: data.local_nascimento || null,
    area: data.objetivo_principal || null,
  };
}

// ── "Lua Cheia/Nova" (SOCIAL_REELS_LUA=on, overlay) ────────────────────────
// 14s sem voz (lib/reelsLua.js): assume o Reels do dia sempre que cair uma
// Lua Cheia/Nova de verdade, menos numa quarta/sexta protegida pela série do
// Remotion (Ano Pessoal/Animal Chinês) — ver luaDeHojeAssumeOReels.

export const luaLigada = () => chaveLigada(process.env.SOCIAL_REELS_LUA);

// ── "Respondendo comentário" (SOCIAL_REELS_COMENTARIO=on, segunda condicional) ──
// 12,5s sem voz (lib/reelsComentario.js): só entra se achar 1 comentário de
// data completa no fim de semana; sem isso, cai pra "Cada número quando…"/
// "numero" de sempre (o ramo de sempre, logo abaixo em trabalhoDoReels).

export const comentarioLigado = () => chaveLigada(process.env.SOCIAL_REELS_COMENTARIO);

/**
 * Procura 1 comentário de data completa (dia/mês/ano) feito nos últimos
 * `desdeDias` dias (padrão 4: quinta a domingo antes da segunda), nos posts
 * recentes do Instagram — pro Reels "Respondendo comentário". Descarta o ano
 * e o autor NA HORA: devolve só `{ dia, mes }` (ou null), nunca o
 * texto/usuário/ano/id fora da dedup opcional (social_reels_comentario_usados,
 * migração 0052 — sem ela, não deduplica, nunca trava por causa disso).
 * Comentário ofensivo nunca é escolhido.
 */
export async function comentarioDoFimDeSemana({ supabase, data, desdeDias = 4 }) {
  let ig;
  try {
    ig = await tokenInstagram(supabase);
  } catch {
    return null;
  }
  const desde = Date.parse(`${data}T00:00:00Z`) - desdeDias * 86400000;
  let midias;
  try {
    midias = await midiasRecentes({ token: ig.token, modo: ig.modo, desde });
  } catch {
    return null;
  }
  const { data: usados, error: erroUsados } = await supabase.from('social_reels_comentario_usados').select('comentario_id');
  const jaUsados = new Set(erroUsados ? [] : (usados || []).map((u) => u.comentario_id));
  const hoje = new Date(`${data}T12:00:00Z`);
  for (const m of midias) {
    if (!m.comments_count) continue;
    let comentarios;
    try {
      comentarios = await comentariosDaMidia({ token: ig.token, modo: ig.modo, midia: m.id });
    } catch {
      continue;
    }
    for (const c of comentarios) {
      if (jaUsados.has(c.id) || !c.texto || ehOfensivo(c.texto)) continue;
      const dataISO = dataNoComentario(c.texto, hoje);
      if (!dataISO) continue;
      const [, mes, dia] = dataISO.split('-').map(Number);
      // Trava best-effort: nunca derruba a busca se a migração 0052 faltar.
      await supabase.from('social_reels_comentario_usados').insert({ comentario_id: c.id });
      return { dia, mes };
    }
  }
  return null;
}

/** Número (segunda) ou signo (terça) da semana do domingo `data`. */
export async function itemDoMapaDoDia(supabase, data) {
  const dias = diasDaSerie(data);
  let numero = null;
  let signo = null;
  try {
    const { data: linhas } = await supabase.from('social_conteudos').select('data, tema, item').in('data', [dias.numero, dias.signo]);
    for (const l of linhas || []) {
      if (l.data === dias.numero && l.tema === 'numero') numero = l.item;
      if (l.data === dias.signo && l.tema === 'ponto_cego') signo = l.item;
    }
  } catch (err) {
    console.warn('⚠️ item do Reels do mapa:', String(err?.message || err).slice(0, 200));
  }
  return escolherItemDoMapa(data, { numero, signo });
}

// Contagem de mapas feitos: lib/mapasFeitos.js (também usada pelo /api/stats).
export { contarMapasFeitos };

/** A legenda do post ({ gancho, texto, hashtags, cta }) do Reels do mapa. */
export async function legendaDoMapa(supabase, data, item) {
  return legendaMapa(roteiroMapa(data, item), { mapasFeitos: await contarMapasFeitos(supabase) });
}

// ── Legenda do TikTok (social_conteudos.tiktok_legendas, migração 0043) ────

/** O formato que o Reels do dia deve ter pelas chaves de hoje (o mesmo caminho de trabalhoDoReels). */
export const formatoPrevistoDoReel = (data) => formatoPrevistoDoVideo(formatoDoReel(data, { frase: fraseLigada(), mapa: mapaLigado(), remotion: remotionLigado(), lua: luaLigada() && luaDeHojeAssumeOReels(data) }), {
  interativo: interativoLigado(), narrado: narradoLigado(), frase: fraseLigada(),
});

/**
 * As legendas do TikTok do dia (carrossel + vídeo), montadas sem IA por
 * lib/tiktokLegendas.js e guardadas em social_conteudos.tiktok_legendas.
 * Completa só o que falta (a guardada não muda; conteúdo refeito = versão
 * nova = refaz). `formatoReal` = o formato com que o vídeo saiu de verdade
 * (publicarReelsDoArquivo), que pode ser o de reserva (narrado, card).
 * Sem a migração 0043, devolve montada na hora sem guardar. Sem conteúdo do
 * dia, null.
 */
export async function garantirLegendasTikTok(supabase, data, { row = null, formatoReal = null, mapa = null, agora = new Date() } = {}) {
  row ||= await lerConteudo(supabase, data);
  if (!row?.conteudo) return null;
  const { data: narrado } = await supabase.from(TABELA_NARRADOS).select('roteiro').eq('data', data).maybeSingle();
  const formatoPrevisto = formatoPrevistoDoReel(data);
  // "Por dentro do seu mapa": a legenda do vídeo (com a contagem real de mapas)
  // vai pronta; `mapa` = o item com que o vídeo saiu de verdade
  let fontes = FONTES_INTERATIVO;
  if (formatoPrevisto === 'mapa' || formatoReal === 'mapa') {
    const item = itemDoCodigo(mapa) || await itemDoMapaDoDia(supabase, data);
    fontes = { ...FONTES_INTERATIVO, mapa: { item: codigoDoItem(item), legenda: await legendaDoMapa(supabase, data, item) } };
  }
  if (formatoReal === 'remotion') {
    const { data: rem } = await supabase.from(TABELA_REMOTION).select('roteiro').eq('data', data).maybeSingle();
    if (rem?.roteiro) fontes = { ...fontes, remotion: { legenda: legendasDoRemotion(data, rem.roteiro).tiktok } };
  }
  // o mesmo conteúdo que vai pra arte e pro Instagram (com a chamada do tema e
  // as hashtags do post; texto que não passa mais nas regras = a reserva)
  const { conteudo } = conteudoDaLinha(data, row, null, { trocar: false });
  const { legendas, mudou } = legendasTikTokDoDia({
    data, conteudo, tema: row.tema, versaoConteudo: versaoConteudo(conteudo),
    roteiroNarrado: narrado?.roteiro || null, temaNarrado: temaDoNarrado(data),
    formatoPrevisto, formatoReal, fontes,
    guardadas: row.tiktok_legendas || null, agora,
  });
  if (mudou) {
    const { error } = await supabase.from('social_conteudos').update({ tiktok_legendas: legendas }).eq('data', data);
    if (error) console.warn('⚠️ social_conteudos.tiktok_legendas (migração 0043):', error.message);
  }
  return legendas;
}

/** Igual a garantirLegendasTikTok, mas nunca lança (quem chama segue sem a legenda). */
async function legendasTikTokSemFalhar(supabase, data, opcoes) {
  try {
    return await garantirLegendasTikTok(supabase, data, opcoes);
  } catch (err) {
    console.warn(`⚠️ legenda do TikTok de ${data}:`, String(err?.message || err).slice(0, 300));
    return null;
  }
}

// ── Trava + log (social_posts) ─────────────────────────────────────────────

/**
 * Tenta ficar com o post (dia, rede, tipo). true = pode postar.
 * Cria a linha 'enviando'; se já existe, só pega de volta se deu erro (até 3
 * tentativas) ou se ficou travada em 'enviando' por mais de 15 min. 'ok' e
 * 'aguardando' (Reels renderizando) nunca são pegos de volta.
 */
export async function reivindicar(supabase, linha) {
  const agora = new Date().toISOString();
  const { error } = await supabase.from('social_posts').insert({ ...linha, status: 'enviando', updated_at: agora });
  if (!error) return true;
  if (error.code !== '23505') throw new Error(`social_posts: ${error.message}`);
  const vencida = new Date(Date.now() - TRAVA_VENCE_MIN * 60000).toISOString();
  const { data: atual } = await supabase.from('social_posts').select('tentativas').eq('data', linha.data).eq('rede', linha.rede).eq('tipo', linha.tipo).maybeSingle();
  const tentativas = (atual?.tentativas || 1) + 1;
  const { data, error: e2 } = await supabase.from('social_posts')
    .update({ status: 'enviando', erro: null, tentativas, updated_at: agora })
    .eq('data', linha.data).eq('rede', linha.rede).eq('tipo', linha.tipo)
    .lt('tentativas', MAX_TENTATIVAS)
    .or(`status.eq.erro,and(status.eq.enviando,updated_at.lt.${vencida})`)
    .select('id');
  if (e2) throw new Error(`social_posts: ${e2.message}`);
  return !!data?.length;
}

async function registrar(supabase, { data, rede, tipo }, campos) {
  await supabase.from('social_posts').update({ ...campos, updated_at: new Date().toISOString() }).eq('data', data).eq('rede', rede).eq('tipo', tipo);
}

// ── Avisos por e-mail ──────────────────────────────────────────────────────

export async function avisarErro(data, erros, assunto = 'Post automático falhou') {
  if (!erros.length || !process.env.RESEND_API_KEY) return;
  const para = process.env.SOCIAL_ALERTA_EMAIL || EMAIL_ALERTA_PADRAO;
  const linhas = erros.map((e) => `${e.rede} · ${e.tipo}: ${e.erro}`);
  try {
    await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: 'Intuitive Concept <acesso@intuitiveconcept.com.br>',
      to: para,
      subject: `${assunto} (${data.split('-').reverse().join('/')})`,
      text: `A automação do Instagram/TikTok avisou em ${data}:\n\n${linhas.join('\n')}\n\nPosts: o cron tenta de novo no próximo disparo do dia (até 3 vezes). Log: tabelas social_posts e social_conteudos no Supabase.`,
    });
  } catch (err) {
    console.error('❌ Não consegui mandar o e-mail da automação social:', err.message);
  }
}

/** No máximo 1 e-mail por dia por `chave` (o cron da hora não pode virar spam). */
async function avisarUmaVezPorDia(supabase, chave, data, erros, assunto) {
  if (!erros.length) return;
  const { data: ja } = await supabase.from('social_alertas').select('ultimo').eq('chave', chave).maybeSingle();
  if (ja?.ultimo === data) return;
  await supabase.from('social_alertas').upsert({ chave, ultimo: data }, { onConflict: 'chave' });
  await avisarErro(data, erros, assunto);
}

// ── Imagens ────────────────────────────────────────────────────────────────

/** URL pública e assinada da arte. */
export function urlImagem(baseUrl, segredo, { data, formato, indice = null, v = '', texto = '', visual = '' }) {
  return `${baseUrl}${caminhoImagem({ data, formato, indice, v, texto, visual }, segredo)}`;
}

/** As URLs do dia: story, telas do carrossel e as peças do Reels. */
export function urlsDoDia(baseUrl, segredo, { data, indice, versao, conteudo }) {
  const u = (formato) => urlImagem(baseUrl, segredo, { data, formato, indice, v: versao });
  return {
    story: u('story'),
    telas: conteudo.telas.map((_, k) => u(`c${k + 1}`)),
    // TikTok (sem bot): as telas da versão própria nos temas que pedem
    // comentário, e a última com "link no perfil" (formatos t1…t7)
    telasTikTok: telasDoTikTok(conteudo).map((_, k) => u(`t${k + 1}`)),
    reels: { ceu: u('ceu'), r1: u('r1'), r2: u('r2'), r3: u('r3') },
  };
}

/**
 * URL assinada da capa do Reels (cover_url da Graph API, dez/2026): alto
 * contraste, com o gancho de VERDADE do que vai no vídeo — não sempre o do
 * carrossel do dia (`conteudo.reels.gancho`), porque o Reels narrado fala de
 * outro assunto de propósito e o interativo tem o gancho do próprio formato
 * (ex. "Escolhe uma carta: 1, 2 ou 3."). `gancho` nulo cai no do carrossel.
 */
export function urlCapa(baseUrl, segredo, { data, indice, versao, gancho = null, visual = '' }) {
  return urlImagem(baseUrl, segredo, { data, formato: 'capa', indice, v: versao, texto: gancho || '', visual });
}

/** Baixa a arte uma vez antes de mandar pra rede: confirma que gera (e esquenta o cache). */
async function conferirImagem(url) {
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error(`a arte não gerou (HTTP ${r.status}): ${url.split('?')[0]}`);
  const tipo = r.headers.get('content-type') || '';
  if (!/jpeg|png/.test(tipo)) throw new Error(`a arte não veio em JPEG/PNG (${tipo})`);
  await r.arrayBuffer();
}

// ── O dia ──────────────────────────────────────────────────────────────────

/**
 * O `scope` salvo (string "a,b,c", ou vazio/null num token antigo salvo
 * antes de o scope ser registrado) cobre o escopo pedido? Sem scope salvo,
 * não bloqueia — é o comportamento de sempre pra token legado. Função pura
 * (sem rede/banco) só pra esta checagem dar pra testar sem a conta de
 * verdade. Testes em tests/socialCron.test.js.
 */
export function temEscopoTikTok(scopeSalvo, escopoNecessario) {
  if (!scopeSalvo) return true;
  return String(scopeSalvo).split(/[,\s]+/).includes(escopoNecessario);
}

/**
 * Token do TikTok, conferindo o escopo que a operação que vai chamar
 * precisa de verdade (dez/2026, bug achado pela Bianca): video.upload
 * (Upload to inbox — rascunhos, usado por padrão e sempre pro Reels) e
 * video.publish (Direct Post, só com TIKTOK_DIRECT_POST=on e aprovação em
 * /admin/tiktok) são escopos DIFERENTES, pra operações diferentes — um não
 * serve pelo outro. Antes, essa checagem aceitava qualquer um dos dois pra
 * qualquer operação (por isso um token só com video.publish passava aqui e
 * só falhava, sem aviso claro, na chamada de verdade pro TikTok). Mesmo
 * padrão de erro do ESCOPO_INBOX em app/api/tiktok/publish/route.js.
 */
export async function tokenTikTok(escopo = 'video.upload') {
  const salvo = await getStoredTokens();
  if (!temEscopoTikTok(salvo?.scope, escopo)) {
    throw new Error(`o token do TikTok não tem o escopo ${escopo} (tem: ${salvo.scope}): reconecte em /api/tiktok/connect`);
  }
  return getValidAccessToken();
}

/**
 * Posta o dia: story + carrossel no Instagram, carrossel no TikTok (rascunho,
 * ou Direct Post se aprovado na tela /admin/tiktok e TIKTOK_DIRECT_POST=on) e,
 * no motor Creatomate (SOCIAL_REELS=creatomate), começa o Reels. Idempotente por (dia, rede, tipo).
 */
export async function postarDia({ supabase, data, redes, baseUrl, segredo, chamar, esperarReelsMs = 120000 }) {
  const resultado = [];
  const erros = [];

  // Sem a tabela de trava, não posta (não dá pra garantir 1 por dia).
  const { error: semTabela } = await supabase.from('social_posts').select('id').limit(1);
  if (semTabela) {
    const erro = /fetch failed|ENOTFOUND|ECONN|timeout/i.test(semTabela.message || '')
      ? `Supabase sem resposta (${semTabela.message}). Nada foi postado; o próximo disparo tenta de novo.`
      : `Tabela social_posts indisponível (${semTabela.message}). Rode as migrações 0024 e 0025.`;
    await avisarErro(data, [{ rede: 'todas', tipo: '-', erro }]);
    return { resultado, erros: [{ rede: 'todas', tipo: '-', erro }] };
  }

  const row = await garantirConteudoDoDia(supabase, data, { chamar });
  const c = row.conteudo;
  const urls = urlsDoDia(baseUrl, segredo, row);
  const legenda = montarLegenda(c.legenda, { respostas: respostasLigadas() });

  const tarefas = [];
  if (redes.includes('instagram')) tarefas.push({ rede: 'instagram', tipo: 'story' });
  for (const rede of redes) tarefas.push({ rede, tipo: 'feed' });
  // Reels: aqui só no motor Creatomate; no motor GitHub (padrão), quem
  // começa é o workflow (trabalhoDoReels / publicarReelsDoArquivo).
  if (redes.includes('instagram') && motorReels() === 'creatomate') tarefas.push({ rede: 'instagram', tipo: 'reels' });

  let ig = null;
  let tokenTt = null;

  for (const t of tarefas) {
    const linha = {
      data, rede: t.rede, tipo: t.tipo,
      tema: t.tipo === 'story' ? 'energia' : row.tema, serie: t.tipo === 'story' ? null : row.serie,
      indice: t.tipo === 'story' ? null : row.indice, item: t.tipo === 'story' ? null : row.item,
    };
    let minha = false;
    try {
      minha = await reivindicar(supabase, linha);
      if (!minha) { resultado.push({ ...t, pulado: 'já postado ou em andamento' }); continue; }

      if (t.rede === 'instagram' && !ig) {
        ig = await tokenInstagram(supabase);
        if (ig.aviso) console.warn('⚠️', ig.aviso);
      }

      let postId;
      if (t.tipo === 'story') {
        await conferirImagem(urls.story);
        postId = (await publicarNoInstagram({ token: ig.token, modo: ig.modo, tipo: 'story', imageUrl: urls.story })).id;
      } else if (t.tipo === 'feed' && t.rede === 'instagram') {
        for (const u of urls.telas) await conferirImagem(u);
        postId = (await publicarCarrossel({ token: ig.token, modo: ig.modo, imageUrls: urls.telas, legenda })).id;
      } else if (t.tipo === 'feed') {
        for (const u of urls.telasTikTok) await conferirImagem(u);
        // a legenda do TikTok (link no perfil, até 5 hashtags); a caixa de
        // entrada ignora a descrição, mas o Direct Post usa
        const legendaTt = (await legendasTikTokSemFalhar(supabase, data, { row }))?.carrossel
          || montarLegenda({ ...legendaDoTikTok(c), cta: CTA_PERFIL });
        const ap = row.tiktok_aprovacao;
        const usaDirectPost = chaveLigada(process.env.TIKTOK_DIRECT_POST) && ap?.aprovado;
        tokenTt ||= await tokenTikTok(usaDirectPost ? 'video.publish' : 'video.upload');
        if (usaDirectPost) {
          postId = (await postarFotoDireto({
            accessToken: tokenTt, imageUrls: urls.telasTikTok, titulo: ap.titulo || tituloCurto(c.legenda.gancho), descricao: ap.descricao || legendaTt,
            privacyLevel: ap.privacy_level, disableComment: !!ap.disable_comment, autoAddMusic: ap.auto_add_music !== false,
            brandContent: !!ap.brand_content_toggle, brandOrganic: !!ap.brand_organic_toggle,
          })).publish_id;
          t.modo = 'direct_post';
        } else {
          postId = (await enviarFotoProInbox({ accessToken: tokenTt, imageUrls: urls.telasTikTok, titulo: tituloCurto(c.legenda.gancho), descricao: legendaTt })).publish_id;
        }
      } else {
        // Reels: só começa o render; o vídeo é publicado por avancarReels.
        for (const u of Object.values(urls.reels)) await conferirImagem(u);
        const renderId = await iniciarRender({ source: roteiroReels({ urls: urls.reels, trilha: trilhaDoDia(data) }), metadata: data });
        await registrar(supabase, linha, { status: 'aguardando', etapa: 'render', externo_id: renderId, erro: null });
        resultado.push({ ...t, ok: true, aguardando: 'render' });
        continue;
      }
      await registrar(supabase, linha, { status: 'ok', post_id: postId, erro: null });
      resultado.push({ ...t, ok: true, post_id: postId });
    } catch (err) {
      const msg = String(err?.message || err).slice(0, 800);
      console.error(`❌ social ${t.rede}/${t.tipo}:`, msg);
      if (minha) await registrar(supabase, linha, { status: 'erro', erro: msg });
      erros.push({ ...t, erro: msg });
      resultado.push({ ...t, ok: false, erro: msg });
    }
  }

  // Tenta terminar o Reels ainda neste disparo; o que sobrar, o cron da hora termina.
  if (tarefas.some((t) => t.tipo === 'reels')) {
    const r = await avancarReels({ supabase, esperarMs: esperarReelsMs, avisar: false });
    resultado.push(...r.resultado);
    erros.push(...r.erros);
  }

  await avisarErro(data, erros);
  return { resultado, erros, tema: row.tema, item: row.item, fonte: row.fonte };
}

// ── Reels: render → container → publicado ──────────────────────────────────

/**
 * Anda os Reels em 'aguardando' (etapa render → container → publicado).
 * Repete a cada 10s até `esperarMs` (0 = uma passada só).
 */
export async function avancarReels({ supabase, esperarMs = 0, avisar = true, baseUrl = getBaseUrl(), segredo = process.env.CRON_SECRET }) {
  const fim = Date.now() + esperarMs;
  const resultado = [];
  const erros = [];
  let ig = null;
  for (;;) {
    const { data: rows, error } = await supabase.from('social_posts').select('*').eq('tipo', 'reels').eq('status', 'aguardando').limit(5);
    if (error || !rows?.length) break;
    for (const row of rows) {
      const chave = { data: row.data, rede: row.rede, tipo: 'reels' };
      try {
        const idade = Date.now() - Date.parse(row.created_at || row.updated_at);
        if (row.etapa === 'render') {
          const r = await consultarRender(row.externo_id);
          if (r.status === 'failed') throw new Error(`Creatomate: ${r.erro || 'render falhou'}`);
          if (r.status !== 'succeeded') {
            if (idade > REELS_DESISTE_H * 3600000) throw new Error(`o render não ficou pronto em ${REELS_DESISTE_H}h (status ${r.status})`);
            continue;
          }
          ig ||= await tokenInstagram(supabase);
          const { conteudo } = await conteudoParaArte(supabase, row.data, row.indice);
          const coverUrl = urlCapa(baseUrl, segredo, { data: row.data, indice: row.indice, versao: versaoConteudo(conteudo) });
          const container = await criarContainerReels({ token: ig.token, modo: ig.modo, videoUrl: r.url, coverUrl, legenda: montarLegenda(conteudo.legenda, { respostas: respostasLigadas() }) });
          await registrar(supabase, chave, { etapa: 'container', externo_id: container });
        } else if (row.etapa === 'container') {
          ig ||= await tokenInstagram(supabase);
          const st = await statusContainer({ token: ig.token, modo: ig.modo, container: row.externo_id });
          if (st === 'ERROR' || st === 'EXPIRED') throw new Error(`Instagram: container do Reels ${st}`);
          if (st !== 'FINISHED') {
            if (idade > REELS_DESISTE_H * 3600000) throw new Error(`o Instagram não processou o Reels em ${REELS_DESISTE_H}h`);
            continue;
          }
          const id = await publicarContainer({ token: ig.token, modo: ig.modo, container: row.externo_id });
          await registrar(supabase, chave, { status: 'ok', etapa: 'publicado', post_id: id, erro: null });
          resultado.push({ rede: 'instagram', tipo: 'reels', ok: true, post_id: id });
        } else {
          throw new Error(`etapa desconhecida: ${row.etapa}`);
        }
      } catch (err) {
        const msg = String(err?.message || err).slice(0, 800);
        await registrar(supabase, chave, { status: 'erro', erro: msg });
        erros.push({ rede: 'instagram', tipo: 'reels', erro: msg });
        resultado.push({ rede: 'instagram', tipo: 'reels', ok: false, erro: msg });
      }
    }
    if (Date.now() + 10000 > fim) break;
    await espera(10000);
  }
  if (avisar && erros.length) await avisarErro(hojeBrasilia(), erros, 'Reels automático falhou');
  return { resultado, erros };
}

// ── Comentários ────────────────────────────────────────────────────────────

export const limiteRespostasPorHora = () => Math.min(50, Math.max(1, Number(process.env.SOCIAL_RESPOSTAS_POR_HORA) || 20));

/**
 * Mídias do Instagram (id → { formato, data }) dos Reels interativos de
 * carta/número publicados nos últimos 7 dias: só nelas "1/2/3" e "1–9"
 * ganham resposta. Sem a migração 0029, vazio (o bot segue só com datas).
 */
export async function reelsInterativosPublicados(supabase, hojeISO = hojeBrasilia()) {
  const mapa = new Map();
  try {
    const { data: posts } = await supabase.from('social_posts').select('data, post_id')
      .eq('rede', 'instagram').eq('tipo', 'reels').eq('status', 'ok').gte('data', somarDias(hojeISO, -7));
    const comId = (posts || []).filter((p) => p.post_id);
    if (!comId.length) return mapa;
    const { data: rows, error } = await supabase.from(TABELA_INTERATIVOS).select('data, formato, publicado_em').in('data', comId.map((p) => p.data));
    if (error) return mapa;
    for (const p of comId) {
      const r = (rows || []).find((x) => x.data === p.data && x.publicado_em && ['carta', 'numero'].includes(x.formato));
      if (r) mapa.set(String(p.post_id), { formato: r.formato, data: r.data });
    }
  } catch {
    // sem as tabelas: segue só com datas
  }
  return mapa;
}

/**
 * Mapa post_id (carrossel do feed) -> tema, só pros dois temas de "comenta
 * sua data" (comenta_ano, comenta_psico; dez/2026), pro bot saber qual
 * sistema responder em cada post (ver lib/socialComentarios.js#decidirResposta).
 * Sem isso (ou tabela ausente), cai no número de vida de sempre.
 */
export async function comentaFeedPublicado(supabase, hojeISO = hojeBrasilia()) {
  const mapa = new Map();
  try {
    const { data: posts } = await supabase.from('social_posts').select('post_id, tema')
      .eq('rede', 'instagram').eq('tipo', 'feed').eq('status', 'ok').gte('data', somarDias(hojeISO, -7))
      .in('tema', ['comenta_ano', 'comenta_psico']);
    for (const p of posts || []) if (p.post_id) mapa.set(String(p.post_id), p.tema);
  } catch {
    // sem a tabela: segue sem saber o tema (número de vida, como sempre)
  }
  // Reels do Remotion (dias da série ou do rodízio fixo depois de 20/01,
  // lib/reelsRemotion.js#temaDoRemotion): o bot responde com o sistema certo
  // pra cada um — Ano Pessoal de 2027 pela série, anjo/animal pela data,
  // compatibilidade pelos 2 signos (ver lib/socialComentarios.js#decidirResposta).
  const TAG_POR_TEMA_REMOTION = { ano_pessoal: 'serie_ano', anjo: 'serie_anjo', compatibilidade: 'serie_compat', animal_chines: 'serie_animal' };
  try {
    const { data: reels } = await supabase.from('social_posts').select('post_id, data')
      .eq('rede', 'instagram').eq('tipo', 'reels').eq('status', 'ok').eq('formato', 'remotion')
      .gte('data', somarDias(hojeISO, -7));
    for (const p of reels || []) {
      const tag = p.post_id && TAG_POR_TEMA_REMOTION[temaDoRemotion(p.data, DIAS_REMOTION).tipo];
      if (tag) mapa.set(String(p.post_id), tag);
    }
  } catch {
    // sem a coluna formato (0030): segue como antes
  }
  // "Respondendo comentário" (dez/2026): o Reels publicado como
  // 'comentario_data' tem a resposta própria (anjo da guarda + signo,
  // respostaParaAnjoESignoDiaMes) — nunca o número de vida de sempre.
  try {
    const { data: comentarioPosts } = await supabase.from('social_posts').select('post_id')
      .eq('rede', 'instagram').eq('tipo', 'reels').eq('status', 'ok').eq('formato', 'comentario_data')
      .gte('data', somarDias(hojeISO, -7));
    for (const p of comentarioPosts || []) if (p.post_id) mapa.set(String(p.post_id), 'comentario_data');
  } catch {
    // sem a coluna formato (0030): segue como antes
  }
  return mapa;
}

/**
 * Posts do Instagram dos últimos 7 dias, pelo post_id: o formato (pra UTM do
 * link do "Comenta MAPA": 'carrossel' no feed, o formato do Reels) e, nos
 * carrosséis interativos da quarta (dez/2026), { formato, data } pro bot
 * responder "1/2/3" (carta) e "1–9" (número) como nos Reels interativos.
 */
export async function postsPublicados(supabase, hojeISO = hojeBrasilia()) {
  const formatos = new Map();
  const feedInterativos = new Map();
  try {
    const consulta = (campos) => supabase.from('social_posts').select(campos)
      .eq('rede', 'instagram').eq('status', 'ok').gte('data', somarDias(hojeISO, -7));
    let { data: posts, error } = await consulta('data, post_id, tipo, tema, formato');
    if (error) ({ data: posts } = await consulta('data, post_id, tipo, tema')); // sem a 0030
    for (const p of posts || []) {
      if (!p.post_id) continue;
      const id = String(p.post_id);
      if (p.tipo === 'feed') {
        formatos.set(id, 'carrossel');
        if (p.tema === 'carta') feedInterativos.set(id, { formato: 'carta', data: p.data });
        if (p.tema === 'acha_numero') feedInterativos.set(id, { formato: 'numero', data: p.data });
      } else if (p.tipo === 'reels' && p.formato) {
        formatos.set(id, p.formato);
      }
    }
  } catch {
    // sem a tabela: segue sem UTM de formato e sem o bot da quarta
  }
  return { formatos, feedInterativos };
}

/**
 * Responde comentários com data de nascimento nos posts dos últimos 7 dias
 * (número de vida, ou Ano Pessoal/Psicomatriz nos posts de sábado/terça) e,
 * nos Reels interativos de carta/número, a escolha ("2", "sou 7").
 * Guarda SÓ o id do comentário (social_respostas), antes de responder (trava).
 * Não loga texto, data nem usuário.
 *
 * Toda resposta (dez/2026) manda PRIMEIRO o direct com o link do /comecar
 * (precisa de instagram_manage_messages, ver
 * lib/instagram.js#enviarRespostaPrivada; em 12/12/2026 já funcionava): na
 * data, no número e na carta, a mesma leitura + o link; no "MAPA", só o link.
 * Se o direct sair, a resposta pública diz que o link foi pro direct (no
 * "MAPA", a frase curta); se falhar, termina em "Seu mapa é grátis: link na
 * bio." Com o direct já enviado, a trava fica mesmo se a resposta pública
 * falhar (nunca 2 directs).
 *
 * Dia/mês sem ano (dez/2026): `comentariosDoAutor` (lib/socialComentarios.js)
 * usa os outros comentários da mesma pessoa já trazidos por
 * `comentariosDaMidia` pra pedir o ano uma vez só e pra juntar com um ano que
 * ela mande depois — sem nenhuma consulta nova nem dado novo guardado.
 */
export async function responderComentarios({ supabase, limite = limiteRespostasPorHora(), pausaMs = 2500, hoje }) {
  const out = { respondidas: 0, vistas: 0, ignoradas: 0, diretas: 0, diretasFalhas: 0, erros: [] };
  const { error: semTabela } = await supabase.from('social_respostas').select('comentario_id').limit(1);
  if (semTabela) {
    out.erros.push({ rede: 'instagram', tipo: 'comentários', erro: `Tabela social_respostas indisponível (${semTabela.message}). Rode a migração 0025.` });
    return out;
  }
  const ig = await tokenInstagram(supabase);
  const proprioId = process.env.INSTAGRAM_USER_ID;
  const midias = await midiasRecentes({ token: ig.token, modo: ig.modo, desde: Date.now() - 7 * 86400000 });
  const interativos = await reelsInterativosPublicados(supabase);
  const comentaFeed = await comentaFeedPublicado(supabase);
  const { formatos, feedInterativos } = await postsPublicados(supabase);

  for (const m of midias) {
    if (out.respondidas >= limite) break;
    if (!m.comments_count) continue;
    let comentarios;
    try {
      comentarios = await comentariosDaMidia({ token: ig.token, modo: ig.modo, midia: m.id });
    } catch (err) {
      out.erros.push({ rede: 'instagram', tipo: 'comentários', erro: err.message });
      continue;
    }
    const ids = comentarios.map((c) => c.id);
    const { data: jaRespondidos } = ids.length
      ? await supabase.from('social_respostas').select('comentario_id').in('comentario_id', ids)
      : { data: [] };
    const ja = new Set((jaRespondidos || []).map((r) => r.comentario_id));

    for (const c of comentarios) {
      if (out.respondidas >= limite) break;
      out.vistas++;
      if (ja.has(c.id)) continue;
      // Outros comentários da MESMA pessoa nesse mesmo post (dez/2026, dia/mês
      // sem ano): já vêm no `comentarios` desta mídia, não é uma consulta nova.
      const comentariosDoAutor = c.de
        ? comentarios.filter((x) => x.id !== c.id && x.de === c.de).map((x) => ({ texto: x.texto }))
        : [];
      const dec = decidirResposta({
        id: c.id, texto: c.texto, proprio: !!proprioId && c.de === proprioId,
        interativo: interativos.get(String(m.id)) || feedInterativos.get(String(m.id)) || null,
        comentaFeed: comentaFeed.get(String(m.id)) || null,
        formatoPost: formatos.get(String(m.id)) || null,
        comentariosDoAutor,
      }, hoje);
      if (!dec.responder) { out.ignoradas++; continue; }
      // trava: só quem gravar o id responde
      const { error: e } = await supabase.from('social_respostas').insert({ comentario_id: c.id, modelo: dec.modelo });
      if (e) continue;
      // Direct primeiro (dez/2026), em TODA resposta: a mesma leitura + o
      // link do /comecar (os posts que pedem data, número ou carta não pedem
      // "MAPA" também; o link chega por aqui). Precisa de
      // instagram_manage_messages (lib/instagram.js#enviarRespostaPrivada);
      // erro aqui (permissão revogada, comentário com mais de 7 dias) só troca
      // a resposta pública pela versão com "link na bio".
      let direto = false;
      if (dec.direto) {
        try {
          await enviarRespostaPrivada({ token: ig.token, modo: ig.modo, comentario: c.id, mensagem: dec.direto });
          out.diretas++;
          direto = true;
        } catch (err) {
          out.diretasFalhas++;
          // Fica só no log do servidor, nunca em social_respostas: não guardamos
          // o texto do direct nem nada da pessoa, só que esta tentativa falhou.
          console.error(`⚠️ direct falhou (tipo ${dec.tipo}):`, err.message);
        }
      }
      let parar = false;
      try {
        await responderComentario({ token: ig.token, modo: ig.modo, comentario: c.id, mensagem: direto ? dec.texto : (dec.textoSemDireto || dec.texto) });
        out.respondidas++;
      } catch (err) {
        // com o direct já enviado, a trava fica (nunca mandar o link 2 vezes);
        // sem ele, tenta de novo na próxima hora
        if (!direto) await supabase.from('social_respostas').delete().eq('comentario_id', c.id);
        out.erros.push({ rede: 'instagram', tipo: 'comentários', erro: err.message });
        parar = /limit|bloque|spam|#4\b|código (4|17|32|613)\b/i.test(err.message); // limite da Meta: para por esta hora
      }
      if (dec.direto) {
        // Best-effort: sem a migração 0041 a coluna não existe, o update falha
        // em silêncio e a prévia mostra "sem a migração 0041" no contador.
        const { error: eDireto } = await supabase.from('social_respostas').update({ direto }).eq('comentario_id', c.id);
        if (eDireto) console.warn('⚠️ social_respostas.direto (migração 0041):', eDireto.message);
      }
      if (parar) break;
      if (pausaMs) await espera(pausaMs);
    }
  }
  return out;
}

// ── Reels pelo GitHub Actions (motor padrão) ───────────────────────────────

/**
 * Motor do Reels pela variável SOCIAL_REELS: "on"/"github" = GitHub Actions
 * (padrão, de graça; scripts/reels/gerar.mjs), "creatomate" = Creatomate
 * (alternativa paga), vazio/"off" = sem Reels.
 */
export function motorReels(valor = process.env.SOCIAL_REELS) {
  const v = String(valor || '').trim().toLowerCase();
  if (v === 'creatomate') return 'creatomate';
  if (v === 'github' || chaveLigada(v)) return 'github';
  return null;
}

export const bucketReels = () => process.env.SOCIAL_REELS_BUCKET || 'reels';
const DIAS_NO_BUCKET = 7;

/** Apaga do bucket os vídeos com mais de 7 dias (o Instagram já copiou). Best effort. */
async function limparReelsAntigos(supabase, data) {
  try {
    const limite = somarDias(data, -DIAS_NO_BUCKET);
    const { data: arquivos } = await supabase.storage.from(bucketReels()).list('', { limit: 100 });
    const velhos = (arquivos || []).map((a) => a.name).filter((n) => /^\d{4}-\d{2}-\d{2}-/.test(n) && n.slice(0, 10) < limite);
    if (velhos.length) await supabase.storage.from(bucketReels()).remove(velhos);
    return velhos;
  } catch {
    return [];
  }
}

/** Caminho do vídeo no bucket: "AAAA-MM-DD-<versão do texto>.mp4". */
export const caminhoDoReels = (data, versao) => `${data}-${versao || 'r'}.mp4`;
/** Vídeo de prévia (workflow com previa=sim): nunca vai pro Instagram. */
export const caminhoDaPrevia = (data) => `${data}-previa.mp4`;
/** Vídeo do TikTok (dez/2026): o do Instagram cortado antes da chamada, "AAAA-MM-DD-<versão>-tt.mp4". */
export const caminhoTikTokDoReels = (caminho) => String(caminho || '').replace(/\.mp4$/, '-tt.mp4');
/** Formatos interativos que não vão pro TikTok (pedem "1/2/3" ou "1–9" e lá não tem bot). */
export const INTERATIVO_SEM_BOT_NO_TIKTOK = ['pausa', 'numero'];

// ── Reels narrado (SOCIAL_REELS_NARRADO=on, migração 0028) ─────────────────
// Roteiro (IA + revisão, lib/socialIA.js) → narração (ElevenLabs, com a trava
// de caracteres do mês) → o workflow filma a página no modo narrado. Qualquer
// falha no caminho = o Reels sai no card antigo de 9s (nunca fica sem post).

export const narradoLigado = () => chaveLigada(process.env.SOCIAL_REELS_NARRADO);
export const TABELA_NARRADOS = 'social_reels_narrados';
const hashCurto = (t) => createHash('sha256').update(String(t)).digest('hex').slice(0, 10);
/** MP3 da narração no bucket (na raiz, pra limpeza de 7 dias pegar junto). */
export const caminhoDaNarracao = (data, texto) => `${data}-narracao-${hashCurto(texto)}.mp3`;

/** Roteiro narrado do dia: o guardado, ou gera agora (IA) e guarda. Lança se a IA não entregar. */
export async function garantirRoteiroNarrado({ supabase, data, chamar, refazer = false }) {
  const { data: ja, error } = await supabase.from(TABELA_NARRADOS).select('*').eq('data', data).maybeSingle();
  if (error) throw new Error(`${TABELA_NARRADOS}: ${error.message} (rode a migração 0028)`);
  // roteiro do formato antigo (30–40s, com virada): refaz no formato de até 20s
  if (ja && !refazer && ja.roteiro?.versao === VERSAO_ROTEIRO) return ja;
  // Assunto próprio, diferente do carrossel do dia (temaDoNarrado), com o item
  // tirado longe de onde a série do carrossel está (indiceDoNarrado).
  const tema = temaDoNarrado(data);
  const { data: serieRow } = await supabase.from('social_series').select('proximo').eq('serie', tema).maybeSingle();
  const dados = dadosDoDia(data, indiceDoNarrado(data, tema, serieRow?.proximo ?? 0), tema);
  const fechamento = fechamentoDoDia(data, { comentarios: chaveLigada(process.env.SOCIAL_RESPOSTAS) });
  const { roteiro, revisao } = await gerarRoteiroReels(dados, { chamar, fechamento });
  if (!roteiro) {
    const motivo = [revisao.geracao, ...revisao.rodadas.filter((r) => typeof r === 'string'), ...(revisao.checagem || [])].filter(Boolean).join('; ');
    throw new Error(`roteiro narrado reprovado (${motivo.slice(0, 300) || 'IA'})`);
  }
  // o que é fixo do assunto do narrado (não do carrossel do dia): o elemento
  // visual da tela (o número grande ou o glifo do signo), as hashtags e a
  // frase da chamada da legenda
  roteiro.visual = dados.tema === 'numero' ? { tipo: 'numero', valor: String(dados.fatos.numero_de_vida) }
    : dados.tema === 'ponto_cego' ? { tipo: 'signo', valor: dados.grande, nome: dados.fatos.signo } : null;
  roteiro.hashtags = hashtagsDoPost(dados);
  roteiro.chamada = chamadaDoTema(dados);
  const linha = {
    data, tema: dados.tema, roteiro, fonte: roteiro.fonte, revisao, texto: textoNarrado(roteiro),
    // roteiro novo = narração nova
    audio_caminho: null, palavras: null, duracao: null, narrado_em: null, gerado_em: new Date().toISOString(),
  };
  const { error: e2 } = await supabase.from(TABELA_NARRADOS).upsert(linha, { onConflict: 'data' });
  if (e2) throw new Error(`${TABELA_NARRADOS}: ${e2.message}`);
  return linha;
}

/** Caracteres já narrados no mês (trava de custo do ElevenLabs). */
export async function usoDoMes(supabase, mes) {
  const { data, error } = await supabase.from('social_narracao_uso').select('caracteres').eq('mes', mes);
  if (error) throw new Error(`social_narracao_uso: ${error.message} (rode a migração 0028)`);
  return (data || []).reduce((s, r) => s + (Number(r.caracteres) || 0), 0);
}

/**
 * Narração do roteiro (ElevenLabs), uma vez por texto: com o MP3 já no bucket,
 * devolve o que tem. Lança se passar do limite do mês ou se o ElevenLabs falhar.
 */
// folga: segundos de vídeo depois da fala. O narrado leva 1s; o Remotion (video/src/tempo.js)
// encaixa o respiro até os 20s, então basta a voz terminar 0,4s antes.
export async function garantirNarracao({ supabase, linha, fetchFn, agora = Date.now(), tabela = TABELA_NARRADOS, folga = 1 }) {
  if (linha.audio_caminho && Array.isArray(linha.palavras) && linha.palavras.length) return linha;
  if (!narracaoConfigurada()) throw new Error('ELEVENLABS_API_KEY ou ELEVENLABS_VOICE_ID não configurada');
  const mes = mesBrasilia(agora);
  const usado = await usoDoMes(supabase, mes);
  const limite = limiteMensal();
  if (!cabeNoLimite({ usado, texto: linha.texto, limite })) {
    throw new Error(`limite do ElevenLabs do mês atingido (${usado} de ${limite} caracteres; ELEVENLABS_LIMITE_MES)`);
  }
  const contar = async (n) => {
    // conta já: o ElevenLabs cobrou, mesmo que algo falhe daqui pra frente
    const { error: eUso } = await supabase.from('social_narracao_uso').insert({ mes, data: linha.data, caracteres: n.caracteres });
    if (eUso) console.error('⚠️ social_narracao_uso:', eUso.message);
  };
  let n = await narrar({ texto: linha.texto, ...(fetchFn && { fetchFn }) });
  await contar(n);
  // No máximo 20s de vídeo (dez/2026): passou, narra de novo 1x um pouco mais
  // rápido; ainda passou, o Reels sai no card de 9s (o erro sobe pro trabalho).
  if (n.duracao + folga > DURACAO_MAX_NARRADO) {
    if (!cabeNoLimite({ usado: usado + n.caracteres, texto: linha.texto, limite })) throw new Error(`a narração passou de ${DURACAO_MAX_NARRADO}s e não cabe outra no limite do mês`);
    n = await narrar({ texto: linha.texto, velocidade: 1.12, ...(fetchFn && { fetchFn }) });
    await contar(n);
    if (n.duracao + folga > DURACAO_MAX_NARRADO) throw new Error(`a narração ficou com ${n.duracao.toFixed(1)}s, o vídeo passaria de ${DURACAO_MAX_NARRADO}s`);
  }
  const palavras = palavrasDoAlinhamento(n.alinhamento);
  if (palavras.length < 10) throw new Error('a narração voltou sem o tempo das palavras');
  const caminho = caminhoDaNarracao(linha.data, linha.texto);
  const { error: eUp } = await supabase.storage.from(bucketReels()).upload(caminho, n.audio, { contentType: 'audio/mpeg', upsert: true });
  if (eUp) throw new Error(`Supabase Storage (MP3): ${eUp.message} (o bucket "${bucketReels()}" aceita audio/mpeg? migração 0028)`);
  const atualiza = { audio_caminho: caminho, palavras, duracao: n.duracao, narrado_em: new Date(agora).toISOString() };
  const { error: e2 } = await supabase.from(tabela).update(atualiza).eq('data', linha.data);
  if (e2) throw new Error(`${tabela}: ${e2.message}`);
  return { ...linha, ...atualiza };
}

// ── Reels em Remotion (SOCIAL_REELS_REMOTION=on, migração 0048) ────────────
// Fase 2 do plano dos Reels: no dia do narrado, o roteiro sai no formato do
// Remotion (lib/reelsRemotion.js: gancho de comportamento, 35–55 palavras,
// cenas com texto de tela e ícone, legendas por rede), a mesma voz do
// ElevenLabs, e o vídeo é montado pelo projeto video/ no GitHub Actions.
// Qualquer falha = o dia volta pro narrado de sempre (e, se ele falhar, o card).

export const remotionLigado = () => chaveLigada(process.env.SOCIAL_REELS_REMOTION);
export const TABELA_REMOTION = 'social_reels_remotion';

/** Roteiro Remotion do dia: o guardado, ou gera agora (IA) e guarda. Lança se a IA não entregar. */
/**
 * Fatos da série "Ano Pessoal 2027" pro roteiro: o tema do ano (texto fixo de
 * lib/anoPessoal2027.js), a conta e um exemplo de data que dá esse Ano Pessoal
 * (contaDoAnoPessoal, a mesma que o vídeo anima, conferida com calcularAnoPessoal).
 */
export function dadosDoAnoPessoal(ano) {
  const t = ANO_PESSOAL_2027[ano];
  // a mesma conta que o vídeo anima na tela (contaDoAnoPessoal)
  const conta = contaDoAnoPessoal(ano, ANO_DA_SERIE);
  const confere = conta && calcularAnoPessoal(`2000-${conta.mes.padStart(2, '0')}-${conta.dia.padStart(2, '0')}`, ANO_DA_SERIE) === ano;
  const exemplo = confere ? textoDaConta(conta) : null;
  const primeiras = (t.tema.match(/[^.!?]+[.!?]+/g) || [t.tema]).slice(0, 3).join(' ').trim();
  return {
    tema: 'ano_pessoal',
    fatos: {
      ano_pessoal: ano, titulo: t.titulo, tema_do_ano: primeiras,
      como_calcular: `Some os algarismos do dia e do mês do aniversário com os de 2027; se passar de 9, some os algarismos de novo até sobrar um número de 1 a 9. Na fala, diga só "soma o dia e o mês do seu aniversário com 2027": a conta detalhada aparece animada na tela.`,
      exemplo_de_conta: exemplo,
    },
  };
}

/** Dados do roteiro do dia: a série do Ano Pessoal, número/signo alternando, ou o tema do narrado. */
async function dadosDoRemotion(supabase, data) {
  const t = temaDoRemotion(data, DIAS_REMOTION);
  if (t.tipo === 'ano_pessoal') return dadosDoAnoPessoal(t.ano);
  const tema = t.tipo === 'numero' ? 'numero' : t.tipo === 'signo' ? 'ponto_cego' : temaDoNarrado(data);
  const { data: serieRow } = await supabase.from('social_series').select('proximo').eq('serie', tema).maybeSingle();
  return dadosDoDia(data, indiceDoNarrado(data, tema, serieRow?.proximo ?? 0), tema);
}

export async function garantirRoteiroRemotion({ supabase, data, chamar, refazer = false }) {
  const { data: ja, error } = await supabase.from(TABELA_REMOTION).select('*').eq('data', data).maybeSingle();
  if (error) throw new Error(`${TABELA_REMOTION}: ${error.message} (rode a migração 0048)`);
  if (ja && !refazer && ja.roteiro?.versao === VERSAO_ROTEIRO_REMOTION) return ja;

  // Anjo, compatibilidade e animal chinês (dez/2026): roteiro fixo, sem IA —
  // não há nada pra personalizar no vídeo (a personalização é da resposta do
  // bot), então refazer todo dia só custaria chamada de IA à toa. Signo ×
  // Número (dez/2026) também é fixo, sem IA, mas MUDA por dia (o par da vez,
  // ver roteiroSignoNumeroDoDia) — por isso não está em ROTEIRO_BRUTO_FIXO.
  const tipoTema = temaDoRemotion(data, DIAS_REMOTION).tipo;
  const fixo = roteiroFixoDoTema(tipoTema) ?? (tipoTema === 'signo_numero' ? roteiroSignoNumeroDoDia(data, DIAS_REMOTION) : null);
  if (fixo) {
    const guardado = { ...fixo.roteiro, assunto: fixo.assunto, cta: fixo.cta.tipo };
    const linha = {
      data, tema: tipoTema, roteiro: guardado, fonte: 'fixo', revisao: null, texto: fixo.roteiro.narracao,
      audio_caminho: null, palavras: null, duracao: null, narrado_em: null, gerado_em: new Date().toISOString(),
    };
    const { error: eFixo } = await supabase.from(TABELA_REMOTION).upsert(linha, { onConflict: 'data' });
    if (eFixo) throw new Error(`${TABELA_REMOTION}: ${eFixo.message}`);
    return linha;
  }

  const dados = await dadosDoRemotion(supabase, data);
  const assunto = assuntoDosDados(dados);
  if (!assunto) throw new Error(`tema "${dados.tema}" sem assunto pro Remotion`);
  const cta = ctaDoDia(data, assunto);
  const { roteiro, revisao } = await gerarRoteiroRemotion(dados, { assunto, cta, ...(chamar && { chamar }) });
  if (!roteiro) {
    const motivo = [revisao.geracao, ...revisao.rodadas.filter((r) => typeof r === 'string'), ...(revisao.checagem || [])].filter(Boolean).join('; ');
    throw new Error(`roteiro do Remotion reprovado (${motivo.slice(0, 300) || 'IA'})`);
  }
  const guardado = { ...roteiro, versao: VERSAO_ROTEIRO_REMOTION, assunto, cta: cta.tipo };
  const linha = {
    data, tema: dados.tema, roteiro: guardado, fonte: roteiro.fonte, revisao, texto: roteiro.narracao,
    audio_caminho: null, palavras: null, duracao: null, narrado_em: null, gerado_em: new Date().toISOString(),
  };
  const { error: e2 } = await supabase.from(TABELA_REMOTION).upsert(linha, { onConflict: 'data' });
  if (e2) throw new Error(`${TABELA_REMOTION}: ${e2.message}`);
  return linha;
}

/** Legendas do Reels Remotion do dia (Instagram e TikTok); "link na bio" 1 a cada 3 dias. */
export const legendasDoRemotion = (data, roteiro) => legendasDoRoteiro(roteiro, { linkNaBio: linkNaBioHoje(data) });

// ── Reels interativo (SOCIAL_REELS_INTERATIVO=on, migração 0029) ──────────
// "Escolhe uma carta" (ter e sáb), "Pausa o vídeo" (qua), "Ache seu número"
// (seg); nos outros dias, o narrado. Roteiro das tabelas do site (sem IA,
// lib/reelsInterativo.js) → 1 narração por trecho (a fala antes do contador,
// a revelação depois) → linha do tempo (quando cada carta vira, cada número
// acende). Qualquer falha = o dia sai no narrado e, se ele falhar, no card.

export const interativoLigado = () => chaveLigada(process.env.SOCIAL_REELS_INTERATIVO);
// Tarô 1909 animado (dez/2026): só muda o visual do formato "carta" — mesmo
// sorteio do dia, mesma narração, mesmo bot. Falhou a captura/imagem = cai
// pro "carta" de sempre (o fallback de sempre, no robô do GitHub Actions).
export const tarot1909Ligado = () => chaveLigada(process.env.SOCIAL_REELS_TAROT_1909);
// "Cada número quando…" (dez/2026): só a segunda, no lugar do "numero" de
// sempre (Ache seu número) — sem voz e sem IA (lib/reelsNumerosSituacoes.js).
// Falhou a captura = o robô pede &semnumeros=1 e cai pro "numero" de sempre
// (o ramo dos FORMATOS_INTERATIVOS, logo abaixo, continua de pé).
export const numerosSituacoesLigado = () => chaveLigada(process.env.SOCIAL_REELS_NUMEROS_SITUACOES);
export const TABELA_INTERATIVOS = 'social_reels_interativos';
export const FONTES_INTERATIVO = {
  arcanos: ARCANOS_MAIORES, temasSeuDia: TEMAS_SEU_DIA, numeroProfundo: NUMERO_PROFUNDO,
  fraseDoDia: (data) => fraseDoDia(data), creditoDaFrase, creditoFalado,
};
/** MP3 de um trecho do interativo no bucket (raiz: a limpeza de 7 dias pega junto). */
export const caminhoDoTrecho = (data, id, texto) => `${data}-interativo-${id}-${hashCurto(texto)}.mp3`;

/**
 * O Reels interativo do dia pronto pra filmar: roteiro + 1 MP3 por trecho +
 * linha do tempo, guardados em social_reels_interativos. Trecho já narrado
 * com o mesmo texto não é narrado de novo (o ElevenLabs cobra por caractere).
 * Lança se a migração faltar, passar do limite do mês ou o ElevenLabs falhar.
 */
export async function garantirInterativo({ supabase, data, formato = formatoDoDia(data), fetchFn, agora = Date.now() }) {
  if (!FORMATOS_INTERATIVOS.includes(formato)) throw new Error(`"${formato}" não é formato interativo`);
  const { data: ja, error } = await supabase.from(TABELA_INTERATIVOS).select('*').eq('data', data).maybeSingle();
  if (error) throw new Error(`${TABELA_INTERATIVOS}: ${error.message} (rode a migração 0029)`);
  const roteiro = roteiroInterativo(data, formato, FONTES_INTERATIVO, { respostas: respostasLigadas() });
  const texto = textoDoRoteiro(roteiro);
  if (ja?.formato === formato && ja.texto === texto && ja.linha?.palavras?.length && ja.segmentos?.length === roteiro.segmentos.length) return ja;

  const antigos = ja?.formato === formato && Array.isArray(ja.segmentos) ? ja.segmentos : [];
  const trechos = roteiro.segmentos.map((seg) => {
    const t = textoDoSegmento(seg);
    const caminho = caminhoDoTrecho(data, seg.id, t);
    const pronto = antigos.find((a) => a.id === seg.id && a.audio_caminho === caminho && a.palavras?.length);
    return { seg, texto: t, caminho, pronto };
  });
  const falta = trechos.filter((x) => !x.pronto);
  if (falta.length) {
    if (!narracaoConfigurada()) throw new Error('ELEVENLABS_API_KEY ou ELEVENLABS_VOICE_ID não configurada');
    const mes = mesBrasilia(agora);
    const usado = await usoDoMes(supabase, mes);
    const limite = limiteMensal();
    if (!cabeNoLimite({ usado, texto: falta.map((x) => x.texto).join(' '), limite })) {
      throw new Error(`limite do ElevenLabs do mês atingido (${usado} de ${limite} caracteres; ELEVENLABS_LIMITE_MES)`);
    }
  }
  const base = { data, formato, roteiro, texto, gerado_em: ja?.texto === texto ? ja.gerado_em : new Date(agora).toISOString() };
  const segmentos = trechos.filter((x) => x.pronto).map((x) => x.pronto);
  for (const x of falta) {
    const n = await narrar({ texto: x.texto, ...(fetchFn && { fetchFn }) });
    const { error: eUso } = await supabase.from('social_narracao_uso').insert({ mes: mesBrasilia(agora), data, caracteres: n.caracteres });
    if (eUso) console.error('⚠️ social_narracao_uso:', eUso.message);
    const palavras = palavrasDoAlinhamento(n.alinhamento);
    if (palavras.length < 3) throw new Error(`a narração do trecho "${x.seg.id}" voltou sem o tempo das palavras`);
    const { error: eUp } = await supabase.storage.from(bucketReels()).upload(x.caminho, n.audio, { contentType: 'audio/mpeg', upsert: true });
    if (eUp) throw new Error(`Supabase Storage (MP3): ${eUp.message} (o bucket "${bucketReels()}" aceita audio/mpeg? migração 0028)`);
    segmentos.push({ id: x.seg.id, audio_caminho: x.caminho, duracao: n.duracao, palavras });
    // guarda trecho a trecho: se o próximo falhar, este não é cobrado de novo
    const { error: eParcial } = await supabase.from(TABELA_INTERATIVOS).upsert({ ...base, segmentos, linha: null, narrado_em: null, publicado_em: null }, { onConflict: 'data' });
    if (eParcial) throw new Error(`${TABELA_INTERATIVOS}: ${eParcial.message}${formato === 'frase' ? ' (o formato frase vem da migração 0030)' : ''}`);
  }
  const ordenados = roteiro.segmentos.map((seg) => segmentos.find((x) => x.id === seg.id));
  const linha = linhaDoTempo(roteiro, ordenados);
  const pronta = { ...base, segmentos: ordenados, linha, narrado_em: new Date(agora).toISOString(), publicado_em: null };
  const { error: e2 } = await supabase.from(TABELA_INTERATIVOS).upsert(pronta, { onConflict: 'data' });
  if (e2) throw new Error(`${TABELA_INTERATIVOS}: ${e2.message}`);
  return pronta;
}

/** O que a página do interativo precisa pra filmar (o workflow entrega por window.__carregar). */
export function narracaoDoInterativo(supabase, row) {
  const url = (c) => supabase.storage.from(bucketReels()).getPublicUrl(c)?.data?.publicUrl || null;
  return {
    formato: row.formato,
    cena: row.roteiro.cena,
    eventos: row.linha.eventos,
    palavras: row.linha.palavras,
    duracao: row.linha.duracao,
    vozes: row.linha.vozes.map((v) => ({ id: v.id, inicio: v.inicio, audio: url(row.segmentos.find((x) => x.id === v.id).audio_caminho) })),
  };
}

/**
 * O que o workflow do GitHub tem que fazer hoje: a página da animação
 * (assinada), a trilha e uma URL de upload assinada do Supabase Storage. Ou
 * { pular } se não há nada a fazer.
 * Com SOCIAL_REELS_NARRADO=on: roteiro + narração prontos → { narrado: true,
 * pagina (modo narrado), duracao (fala + ~1s), narracao: { audio, palavras } };
 * se algo falhar, o trabalho do card de 9s, com `aviso` (e e-mail 1x por dia).
 * Com SOCIAL_REELS_INTERATIVO=on, nos dias de carta/pausa/número (rodízio de
 * lib/reelsInterativo.js): { narrado: true, interativo: <formato>, pagina
 * (modo interativo), narracao: { vozes: [{ audio, inicio }], palavras,
 * eventos, cena } }; nos outros dias, o narrado (a chave liga os dois). Falha
 * no interativo = narrado, com `aviso` (e e-mail 1x por dia); falha nos dois =
 * card de 9s.
 * `card` força o card (o workflow pede isso se o vídeo narrado falhar lá);
 * `semInterativo` pula o interativo (o workflow pede se o vídeo dele falhar).
 * `previa` (workflow com previa=sim): sem as travas de publicação, vídeo em
 * "AAAA-MM-DD-previa.mp4"; o workflow não publica. Formato = o do rodízio do
 * dia, ou `formato` (carta, pausa, numero ou narrado) pra ver qualquer um.
 */
// `agendada`: a execução veio do `schedule` do GitHub (reserva), não do disparo
// do site nem da mão. O agendamento do GitHub atrasa horas e, desde dez/2026,
// rodava depois da meia-noite e publicava o Reels do dia de madrugada: antes
// das 7h de Brasília (HORA_DISPARAR_REELS, a mesma hora em que o site começa a
// disparar), ela só recebe `pular`.
export async function trabalhoDoReels({ supabase, data, baseUrl, segredo, card = false, semInterativo = false, semMapa = false, semMapaVivo = false, semRemotion = false, semNumeros = false, semLua = false, semComentario = false, previa = false, formato = null, agendada = false, agora = new Date(), chamar, fetchFn }) {
  if (!previa) {
    if (agendada && horaBrasilia(agora) < HORA_DISPARAR_REELS) return { pular: `execução agendada do GitHub antes das ${HORA_DISPARAR_REELS}h de Brasília: o Reels sai pelo disparo do site, a partir das ${HORA_DISPARAR_REELS}h` };
    if (motorReels() !== 'github') return { pular: `SOCIAL_REELS não está no modo GitHub (valor: ${process.env.SOCIAL_REELS || 'vazio'})` };
    if (!redesLigadas(process.env.SOCIAL_AUTOMACAO).includes('instagram')) return { pular: 'automação do Instagram desligada (SOCIAL_AUTOMACAO)' };
    const { data: ja, error } = await supabase.from('social_posts').select('status, tentativas').eq('data', data).eq('rede', 'instagram').eq('tipo', 'reels').maybeSingle();
    if (error) throw new Error(`social_posts: ${error.message}`);
    if (ja?.status === 'ok') return { pular: `o Reels de ${data} já foi publicado` };
    if (ja?.status === 'aguardando') return { pular: `o Reels de ${data} já está com o Instagram, processando` };
    if (ja?.status === 'erro' && (ja.tentativas || 1) >= MAX_TENTATIVAS) return { pular: `o Reels de ${data} falhou ${MAX_TENTATIVAS} vezes` };
  }

  const row = await garantirConteudoDoDia(supabase, data, chamar ? { chamar } : undefined);
  const caminho = previa ? caminhoDaPrevia(data) : caminhoDoReels(data, row.versao);
  const { data: up, error: e2 } = await supabase.storage.from(bucketReels()).createSignedUploadUrl(caminho, { upsert: true });
  if (e2 || !up?.signedUrl) throw new Error(`Supabase Storage: ${e2?.message || 'sem URL de upload'} (o bucket "${bucketReels()}" existe? migração 0026)`);
  if (!previa) await limparReelsAntigos(supabase, data);

  // `visual` também vai assinado (o item do Reels do mapa, ?m=)
  const pagina = (formato, extra = {}, visual = '') => {
    const q = new URLSearchParams();
    if (row.indice != null) q.set('i', String(row.indice));
    if (row.versao) q.set('v', row.versao);
    for (const [k, v] of Object.entries(extra)) q.set(k, v);
    q.set('t', assinarImagem({ data, formato, indice: row.indice, v: row.versao || '', visual }, segredo));
    return `${baseUrl}/social/reels/${data}?${q.toString()}`;
  };
  const trabalho = {
    data, ...REELS, narrado: false,
    pagina: pagina('reels'),
    trilha: trilhaDoDia(data),
    // a anon key é pública (já vai no JS do site); o que autoriza o upload é o token da URL
    upload: { url: up.signedUrl, caminho, apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || null },
    ...(previa && { previa: true }),
  };
  // Vídeo do TikTok (dez/2026): lá não tem bot, então vai o mesmo MP4 cortado
  // antes da chamada falada ("Comenta MAPA…", "link na bio"). `corte` =
  // { ate, fade } (null = vai inteiro); o workflow sobe o cortado nesta 2ª URL.
  const tiktokLigado = !previa && redesLigadas(process.env.SOCIAL_AUTOMACAO).includes('tiktok');
  const comCorte = async (t, corte) => {
    if (!tiktokLigado || !corte) return t;
    const caminhoTt = caminhoTikTokDoReels(caminho);
    const { data: upTt, error: eTt } = await supabase.storage.from(bucketReels()).createSignedUploadUrl(caminhoTt, { upsert: true });
    // sem a URL, o workflow não tem onde subir o cortado: o TikTok fica sem o vídeo (semTikTok)
    const upload = eTt || !upTt?.signedUrl ? null : { url: upTt.signedUrl, caminho: caminhoTt, apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || null };
    return { ...t, tiktok: { ...corte, upload } };
  };
  if (card) return comCorte(trabalho, CORTE_CARD);

  // o formato do dia sem o Remotion: o de reserva da quarta (pausa) e da sexta (frase)
  const formatoSemRemotion = formatoDoReel(data, { frase: fraseLigada(), mapa: mapaLigado() && !semMapa });
  // o formato do dia sem a Lua: o que sairia normalmente (mapa/remotion/etc.)
  const formatoSemLua = formatoDoReel(data, { frase: fraseLigada(), mapa: mapaLigado() && !semMapa, remotion: remotionLigado() && !semRemotion });
  let formatoDia = previa && formato ? formato : formatoDoReel(data, {
    frase: fraseLigada(), mapa: mapaLigado() && !semMapa, remotion: remotionLigado() && !semRemotion,
    lua: luaLigada() && !semLua && luaDeHojeAssumeOReels(data),
  });
  const avisos = [];

  // Lua Cheia/Nova (overlay, nunca numa quarta/sexta protegida pela série do
  // Remotion — luaDeHojeAssumeOReels já garantiu isso antes de formatoDia
  // chegar a 'lua'). Sem voz e sem banco, puro pela data. Nunca vai pro
  // TikTok (mesma regra do "numero"/"Cada número quando…": sem bot, sem
  // "Comenta MAPA"). `roteiro` só vem null numa corrida de borda do dia
  // virando no meio do cálculo; cai pro formato de sempre do dia (a mesma
  // cascata do Remotion/mapa); falhou a captura lá no GitHub = o script pede
  // &semlua=1 e cai no mesmo lugar.
  if (formatoDia === 'lua') {
    const roteiro = !semLua && roteiroLua(data);
    if (roteiro) return comCorte({ ...trabalho, lua: true, duracao: DURACAO_LUA, pagina: pagina('reels-lua', { n: '5' }) }, null);
    formatoDia = formatoSemLua;
  }

  // Remotion (quarta e sexta, DIAS_REMOTION). O vídeo já termina no pedido de
  // ação de verdade (sem "Comenta MAPA" nem "link na bio" na fala), então vai
  // inteiro pro TikTok, sem corte. Falhou aqui = o formato de antes do dia
  // (pausa / frase), com a cascata de sempre; falhou o render lá no GitHub =
  // o script pede &semremotion=1 e cai no mesmo lugar.
  if (formatoDia === 'remotion') {
    if (!semRemotion) {
      try {
        const linha = await garantirNarracao({ supabase, linha: await garantirRoteiroRemotion({ supabase, data, chamar }), fetchFn, tabela: TABELA_REMOTION, folga: 0.4 });
        const { data: pub } = supabase.storage.from(bucketReels()).getPublicUrl(linha.audio_caminho);
        const props = propsDoVideo(linha.roteiro, linha.palavras, { assunto: linha.roteiro.assunto });
        return {
          ...trabalho,
          narrado: true,
          remotion: { ...props, voz: pub?.publicUrl },
          duracao: duracaoDoVideo(linha.palavras, REELS.fps),
          // Só na prévia: o roteiro e o link do MP4, pro log do workflow (nada pessoal).
          ...(previa && {
            roteiroPrevia: {
              fonte: linha.fonte, palavras: contarPalavrasRemotion(linha.texto || linha.roteiro.narracao), gancho: linha.roteiro.gancho, narracao: linha.roteiro.narracao,
              cenas: linha.roteiro.cenas, legendas: legendasDoRemotion(data, linha.roteiro), hashtags: linha.roteiro.hashtags,
              mp4: supabase.storage.from(bucketReels()).getPublicUrl(caminho)?.data?.publicUrl || null,
            },
          }),
        };
      } catch (err) {
        if (previa) throw err;
        const msg = String(err?.message || err).slice(0, 500);
        const reservaLigada = formatoSemRemotion === 'frase' ? fraseLigada() : FORMATOS_INTERATIVOS.includes(formatoSemRemotion) && interativoLigado();
        const destino = reservaLigada ? `o "${NOME_FORMATO[formatoSemRemotion]}"` : narradoLigado() || interativoLigado() ? 'o narrado' : 'o card de 9s';
        await avisarUmaVezPorDia(supabase, 'reels-remotion', data, [{ rede: 'instagram', tipo: 'reels remotion', erro: `${msg}. Saiu ${destino}.` }], `Reels em Remotion caiu n${destino}`);
        avisos.push(`remotion falhou, foi pr${destino}: ${msg}`);
      }
    }
    formatoDia = formatoSemRemotion;
  }
  // "Mapa ao vivo" (domingo, antes do "mapa" desenhado): grava de verdade o
  // site rodando com 1 dos 8 perfis fixos, cujos ids ficam em
  // `social_reels_mapa_vivo_perfis` (migração 0054, gravados 1x pela rota
  // admin GET /api/admin/gerar-perfis-mapa-vivo). Tabela vazia (ou sem a
  // migração) = cai direto pro "mapa" desenhado logo abaixo, mesmo com a
  // flag ligada. Falhou a gravação lá no GitHub = o script pede
  // &semmapavivo=1 e cai no mesmo lugar. Nunca vai pro TikTok (ver a
  // exclusão mais abaixo, junto de numerosSituacoes/lua/comentario —
  // decisão de escopo, não pedido explícito: cortar um vídeo gravado de
  // verdade na hora certa é mais arriscado que cortar os outros formatos,
  // que são renderização determinística).
  if (formatoDia === 'mapa' && !semMapa) {
    if (!semMapaVivo && mapaVivoLigado()) {
      const id = idDoDiaMapaVivo(data, await idsMapaVivoDoBanco(supabase));
      if (id) {
        const perfil = await perfilMapaVivoDoId(supabase, id);
        if (perfil) {
          const narracao = previa ? null : await narracaoMapaVivo(supabase, { fetchFn });
          return {
            ...trabalho,
            // ?gravacao=1: o site não conta isso como visita/funil real
            // (contarEtapa, GA4; ver lib/gravacaoMapaVivo.js).
            mapaVivo: { ...perfil, resultadoUrl: `${baseUrl}/resultado/${id}?gravacao=1`, siteUrl: baseUrl, narracao },
            duracao: DURACAO_MAPA_VIVO,
            pagina: `${baseUrl}/`,
          };
        }
      }
    }
    const codigo = codigoDoItem(await itemDoMapaDoDia(supabase, data));
    return comCorte({ ...trabalho, mapa: codigo, duracao: DURACAO_MAPA, pagina: pagina('reels-mapa', { n: '3', m: codigo }, codigo) }, CORTE_TIKTOK_MAPA);
  }
  // "Respondendo comentário" (segunda, condicional): só entra se achar 1
  // comentário de data completa no fim de semana (comentarioDoFimDeSemana,
  // que já descarta o ano e o autor); sem isso, cai pra "Cada número
  // quando…"/"numero" de sempre (os ramos logo abaixo). Falhou a captura lá
  // no GitHub = o script pede &semcomentario=1 e cai no mesmo lugar.
  if (!semComentario && formatoDia === 'numero' && ehDiaDeNumerosSituacoes(data) && comentarioLigado()) {
    const achado = await comentarioDoFimDeSemana({ supabase, data });
    if (achado) {
      const visualComentario = `${achado.dia}-${achado.mes}`;
      return comCorte({ ...trabalho, comentario: achado, duracao: DURACAO_COMENTARIO, pagina: pagina('reels-comentario', { n: '6', c: visualComentario }, visualComentario) }, null);
    }
  }
  // "Cada número quando…" (segunda): sem voz e sem banco, puro pela data. Só
  // na segunda (ehDiaDeNumerosSituacoes) — a sexta também é "numero" na
  // FORMATO_POR_DIA de base, mas não entra aqui; `&previa=1&formato=numeros_situacoes`
  // força pra testar em qualquer dia. Falhou a captura lá no GitHub = o script
  // pede &semnumeros=1 e cai pro "numero" de sempre, no ramo logo abaixo.
  const numerosForcado = previa && formatoDia === 'numeros_situacoes';
  if (!semNumeros && (numerosForcado || (formatoDia === 'numero' && ehDiaDeNumerosSituacoes(data) && numerosSituacoesLigado()))) {
    return comCorte({ ...trabalho, numerosSituacoes: true, duracao: DURACAO_NUMEROS_SITUACOES, pagina: pagina('reels-numeros', { n: '4' }) }, null);
  }
  // a frase do dia tem chave própria; carta, pausa e número, a do interativo
  const ligado = formatoDia === 'frase' ? fraseLigada() : interativoLigado();
  if (!semInterativo && FORMATOS_INTERATIVOS.includes(formatoDia) && (previa || ligado)) {
    try {
      const row = await garantirInterativo({ supabase, data, formato: formatoDia, fetchFn });
      const comTarot1909 = row.formato === 'carta' && tarot1909Ligado();
      // A linha guardada (row.linha) nunca muda: é o fallback, se a captura
      // ou as imagens do 1909 falharem lá no GitHub, continua sendo o
      // "carta" de sempre no próximo disparo. O deslocamento (embaralhar +
      // montes) só entra na cópia que vai pra tela/pro ffmpeg.
      const narracaoBase = narracaoDoInterativo(supabase, row);
      const narracao = comTarot1909 ? deslocarLinhaCarta1909(narracaoBase) : narracaoBase;
      return comCorte({
        ...trabalho,
        narrado: true,
        interativo: row.formato,
        duracao: narracao.duracao,
        pagina: comTarot1909 ? pagina('reels-interativo', { n: '2', v1909: '1' }, '1909') : pagina('reels-interativo', { n: '2' }),
        narracao,
      }, INTERATIVO_SEM_BOT_NO_TIKTOK.includes(row.formato) ? null : inicioDaChamadaFalada(narracao.palavras));
    } catch (err) {
      if (previa) throw err;
      const msg = String(err?.message || err).slice(0, 500);
      const nome = NOME_FORMATO[formatoDia];
      const destino = narradoLigado() || interativoLigado() ? 'o narrado' : 'o card de 9s';
      await avisarUmaVezPorDia(supabase, 'reels-interativo', data, [{ rede: 'instagram', tipo: `reels ${nome}`, erro: `${msg}. Saiu ${destino}.` }], `Reels "${nome}" caiu n${destino}`);
      avisos.push(`${formatoDia === 'frase' ? 'frase do dia' : 'interativo'} falhou, foi pr${destino}: ${msg}`);
    }
  }
  if (!(previa || narradoLigado() || interativoLigado())) return comCorte({ ...trabalho, ...(avisos.length && { aviso: avisos.join(' | ') }) }, CORTE_CARD);

  try {
    const linha = await garantirNarracao({ supabase, linha: await garantirRoteiroNarrado({ supabase, data, chamar }), fetchFn });
    const { data: pub } = supabase.storage.from(bucketReels()).getPublicUrl(linha.audio_caminho);
    return comCorte({
      ...trabalho,
      narrado: true,
      duracao: duracaoDoVideo(linha.palavras, REELS.fps),
      pagina: pagina('reels-narrado', { n: '1' }),
      narracao: { audio: pub?.publicUrl, palavras: linha.palavras, duracao: Number(linha.duracao), visual: linha.roteiro?.visual || null },
      ...(avisos.length && { aviso: avisos.join(' | ') }),
    }, inicioDaChamadaFalada(linha.palavras));
  } catch (err) {
    if (previa) throw err;
    const msg = String(err?.message || err).slice(0, 500);
    await avisarUmaVezPorDia(supabase, 'reels-narrado', data, [{ rede: 'instagram', tipo: 'reels narrado', erro: `${msg}. Saiu o card de 9s.` }], 'Reels narrado caiu no card de 9s');
    return comCorte({ ...trabalho, aviso: [...avisos, `narrado falhou, saiu o card de 9s: ${msg}`].join(' | ') }, CORTE_CARD);
  }
}

/**
 * O workflow subiu o MP4: cria o container REELS no Instagram com a URL
 * pública do vídeo. Trava de 1 por dia (social_posts); a publicação final é do
 * avancarReels (quando o Instagram termina de processar).
 */
export async function publicarReelsDoArquivo({ supabase, data, caminho, narrado = false, remotion = false, interativo = null, mapa = null, mapaVivo = null, numerosSituacoes = false, lua = false, comentario = null, caminhoTikTok = null, semTikTok = false, baseUrl = getBaseUrl(), segredo = process.env.CRON_SECRET }) {
  if (!new RegExp(`^${data}-[0-9a-z]{1,16}\\.mp4$`).test(caminho || '')) throw new Error('caminho do vídeo inválido');
  if (caminho === caminhoDaPrevia(data)) throw new Error('vídeo de prévia não vai pro Instagram');
  if (caminhoTikTok && caminhoTikTok !== caminhoTikTokDoReels(caminho)) throw new Error('caminho do vídeo do TikTok inválido');
  const videoTikTokUrl = caminhoTikTok ? supabase.storage.from(bucketReels()).getPublicUrl(caminhoTikTok)?.data?.publicUrl || null : null;
  const { data: pub } = supabase.storage.from(bucketReels()).getPublicUrl(caminho);
  const videoUrl = pub?.publicUrl;
  const head = await fetch(videoUrl, { method: 'HEAD' }).catch(() => null);
  if (!head?.ok) throw new Error(`o vídeo não está no bucket (HTTP ${head?.status ?? 'sem resposta'})`);

  const row = await garantirConteudoDoDia(supabase, data);
  // Narrado: a legenda é a do roteiro (com a chamada e as hashtags do tema).
  let legenda = row.conteudo.legenda;
  let visualNarrado = '';
  if (narrado) {
    const { data: n } = await supabase.from(TABELA_NARRADOS).select('tema, roteiro').eq('data', data).maybeSingle();
    // hashtags e chamada do assunto DO NARRADO (outro tema que o carrossel do
    // dia): antes herdava as do carrossel e a Sombra de Gêmeos saiu com #compatibilidade
    if (n?.roteiro?.legenda?.gancho) {
      legenda = {
        gancho: n.roteiro.legenda.gancho, texto: n.roteiro.legenda.texto || [],
        hashtags: n.roteiro.hashtags || hashtagsDoPost({ tema: n.tema, data, fatos: {} }),
        chamada: n.roteiro.chamada || null,
      };
      // capa = a 1ª frase falada + o número grande ou o glifo do signo
      if (n.roteiro.visual?.valor) visualNarrado = `grande:${n.roteiro.visual.valor}`;
    }
  }
  // Remotion (Fase 2): legenda pronta do roteiro (2–3 linhas + salva/manda,
  // "link na bio" 1 a cada 3 dias), sem a chamada fixa do tema.
  let legendaPronta = null;
  let remotionRow = null;
  if (remotion) {
    const { data: r } = await supabase.from(TABELA_REMOTION).select('roteiro').eq('data', data).maybeSingle();
    if (r?.roteiro?.narracao) {
      remotionRow = r;
      legendaPronta = legendasDoRemotion(data, r.roteiro).instagram;
      legenda = { ...legenda, gancho: r.roteiro.gancho };
      visualNarrado = r.roteiro.assunto?.tipo === 'numero' ? `grande:${r.roteiro.assunto.valor}` : '';
    }
  }
  // Interativo: a legenda do formato (pede o comentário) e a marca de que este
  // Reels saiu interativo (publicado_em), que liga o bot de "1/2/3" e "1–9" nele.
  let interativoRow = null;
  if (interativo) {
    if (!FORMATOS_INTERATIVOS.includes(interativo)) throw new Error('formato interativo inválido');
    const { data: r } = await supabase.from(TABELA_INTERATIVOS).select('data, formato, roteiro').eq('data', data).maybeSingle();
    if (r?.formato === interativo && r.roteiro) {
      interativoRow = r;
      legenda = legendaInterativa(r.roteiro, { respostas: chaveLigada(process.env.SOCIAL_RESPOSTAS) });
    }
  }
  // "Por dentro do seu mapa": a legenda do formato, com a contagem real de mapas
  const itemMapa = mapa ? itemDoCodigo(mapa) : null;
  if (mapa && !itemMapa) throw new Error('item do Reels do mapa inválido');
  if (itemMapa) legenda = await legendaDoMapa(supabase, data, itemMapa);
  // "Cada número quando…": a legenda da situação da semana, puro pela data
  if (numerosSituacoes) legenda = legendaNumerosSituacoes(roteiroNumerosSituacoes(data));
  // "Lua Cheia/Nova": a legenda do roteiro do dia, puro pela data (astronomia real)
  if (lua) {
    const roteiro = roteiroLua(data);
    if (!roteiro) throw new Error('hoje não é dia de Lua Cheia/Nova');
    legenda = legendaLua(roteiro);
  }
  // "Respondendo comentário": a legenda do roteiro, a partir do { dia, mes }
  // já achado em trabalhoDoReels (nunca o texto/usuário/ano original)
  if (comentario) legenda = legendaComentario(roteiroComentario(comentario.dia, comentario.mes));
  // "Mapa ao vivo": legenda fixa (`cta`, nunca "Comenta MAPA" — este formato não tem bot)
  if (mapaVivo) legenda = legendaMapaVivo();
  const linha = { data, rede: 'instagram', tipo: 'reels', tema: row.tema, serie: row.serie, indice: row.indice, item: row.item };
  // Trava própria por rede (dez/2026, bug achado pela Bianca): antes, um
  // Instagram já publicado num disparo anterior fazia a função retornar
  // aqui, e o bloco do TikTok (mais abaixo) nunca era alcançado de novo —
  // se o TikTok tivesse falhado (ou se SOCIAL_AUTOMACAO não tivesse 'tiktok'
  // ainda naquele dia), não existia jeito de tentar de novo sozinho no
  // próximo disparo do workflow. Agora o Instagram só pula o que já é dele
  // (a trava de `linha`); o bloco do TikTok, mais abaixo, sempre é
  // alcançado e decide por conta própria (a trava de `linhaTt`) se ainda
  // precisa tentar.
  let resultado = { pulado: 'já publicado ou em andamento' };
  if (await reivindicar(supabase, linha)) {
    try {
      const ig = await tokenInstagram(supabase);
      // Elemento visual da capa (dez/2026): as 3 cartas numeradas, a grade 1–9
      // com o número do dia em destaque, ou, no narrado, o número de vida grande
      // / o glifo do signo do assunto (a pausa fica só com o texto).
      const visual = interativoRow?.formato === 'carta' ? 'cartas'
        : interativoRow?.formato === 'numero' && interativoRow.roteiro?.cena?.exemplo?.numero != null ? `numero:${interativoRow.roteiro.cena.exemplo.numero}`
          : !interativoRow && !itemMapa ? visualNarrado : '';
      const coverUrl = urlCapa(baseUrl, segredo, { data, indice: row.indice, versao: versaoConteudo(row.conteudo), gancho: legenda.gancho, visual });
      const container = await criarContainerReels({ token: ig.token, modo: ig.modo, videoUrl, coverUrl, legenda: legendaPronta || montarLegenda(legenda, { respostas: respostasLigadas() }) });
      await registrar(supabase, linha, { status: 'aguardando', etapa: 'container', externo_id: container, erro: null });
      // rótulo do formato pros insights da prévia (coluna da 0030; sem ela, segue sem rótulo)
      // 'tarot_1909' é um rótulo só de medição (lib/reelsInterativo.js segue
      // tratando tudo isso como "carta" — bot, lookup da linha guardada,
      // FORMATOS_INTERATIVOS — pra Bianca comparar o visual novo com o de
      // sempre no desempenhoDosReels depois de 2 semanas.
      const formato = mapaVivo ? 'mapa_vivo' : itemMapa ? 'mapa' : numerosSituacoes ? 'numeros_situacoes' : lua ? 'lua' : comentario ? 'comentario_data' : (interativo === 'carta' && tarot1909Ligado() ? 'tarot_1909' : interativo) || (remotionRow ? 'remotion' : narrado ? 'narrado' : 'card');
      const { error: eFormato } = await supabase.from('social_posts').update({ formato }).eq('data', data).eq('rede', 'instagram').eq('tipo', 'reels');
      if (eFormato) console.warn('⚠️ social_posts.formato (migração 0030):', eFormato.message);
      if (interativoRow) {
        const { error: eMarca } = await supabase.from(TABELA_INTERATIVOS).update({ publicado_em: new Date().toISOString() }).eq('data', data);
        if (eMarca) console.error('⚠️ social_reels_interativos.publicado_em:', eMarca.message);
      }
      resultado = { ok: true, container, videoUrl };
    } catch (err) {
      const msg = String(err?.message || err).slice(0, 800);
      await registrar(supabase, linha, { status: 'erro', erro: msg });
      await avisarErro(data, [{ rede: 'instagram', tipo: 'reels', erro: msg }], 'Reels automático falhou');
      throw err;
    }
  }

  // Pula nos formatos que ainda pedem "comenta 1/2/3" — não existe bot de
  // comentário no TikTok, então essa legenda ficaria sem resposta por lá.
  // 'carta' saiu da lista em dez/2026: o vídeo vai cortado antes da chamada
  // falada (caminhoTikTok) e a legenda do TikTok é a versão sem bot
  // (legendaInterativa com comBot:false — sem pedir comentário, "link no
  // perfil"); no Instagram continua pedindo (o bot responde com a leitura
  // completa de lib/tarotReflexao.js).
  // Vídeo do TikTok (dez/2026): o cortado antes da chamada falada
  // (caminhoTikTok). `semTikTok` = o corte era preciso e falhou lá no GitHub:
  // o TikTok fica sem o vídeo hoje (não vai o do Instagram, que fala do bot).
  if (semTikTok) resultado = { ...resultado, tiktok: 'sem vídeo: o corte da chamada falhou no GitHub' };
  // "Cada número quando…", "Lua Cheia/Nova" e "Respondendo comentário" nunca
  // vão pro TikTok: sem bot, sem personalização — o mesmo "sem IA, sem voz"
  // que já é a regra do "numero" de sempre (INTERATIVO_SEM_BOT_NO_TIKTOK),
  // estendida aqui porque nenhum dos três passa pelo parâmetro `interativo`.
  // "Respondendo comentário" em especial não faz sentido lá: o TikTok não
  // tem bot de comentário, e todo o formato é construído em volta de uma
  // resposta que só existe no Instagram. Decisão de escopo: a Bianca não
  // pediu TikTok especificamente pra nenhum dos três; dá pra ligar depois.
  else if (!numerosSituacoes && !lua && !comentario && !mapaVivo && redesLigadas(process.env.SOCIAL_AUTOMACAO).includes('tiktok') && !INTERATIVO_SEM_BOT_NO_TIKTOK.includes(interativo)) {
    const linhaTt = { ...linha, rede: 'tiktok' };
    if (await reivindicar(supabase, linhaTt)) {
      // a legenda do vídeo pra colar no TikTok, com o formato que saiu de
      // verdade (pode ser o de reserva: narrado ou card)
      await legendasTikTokSemFalhar(supabase, data, { row, formatoReal: itemMapa ? 'mapa' : interativoRow?.formato || (remotionRow ? 'remotion' : narrado ? 'narrado' : 'card'), mapa });
      try {
        const tokenTt = await tokenTikTok();
        const buffer = await downloadVideo(videoTikTokUrl || videoUrl);
        const { publish_id: postId } = await enviarVideoProInbox({ accessToken: tokenTt, buffer });
        // externo_id também (dez/2026, bug achado pela Bianca): status 'ok'
        // só quer dizer que o TikTok ACEITOU o upload — o processamento é
        // assíncrono (fetchPublishStatus), e sem o publish_id guardado não
        // dava pra consultar depois se ele realmente chegou na caixa de
        // entrada. Ver app/api/social/tiktok-status/route.js.
        await registrar(supabase, linhaTt, { status: 'ok', post_id: postId, externo_id: postId, erro: null });
      } catch (err) {
        const msg = String(err?.message || err).slice(0, 800);
        await registrar(supabase, linhaTt, { status: 'erro', erro: msg });
        await avisarErro(data, [{ rede: 'tiktok', tipo: 'reels', erro: msg }], 'Reels automático falhou');
      }
    }
  }

  return resultado;
}

/** Hora (0–23) em Brasília. */
const horaBrasilia = (agora) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', hourCycle: 'h23' }).format(agora));
export const HORA_COBRAR_REELS = 12;
// A partir desta hora, o cron da hora dispara o workflow do Reels se ele ainda
// não saiu (lib/githubActions.js; o agendamento do GitHub não é confiável).
export const HORA_DISPARAR_REELS = 7;

// ── Frase do dia (SOCIAL_FRASE_DO_DIA=on, migração 0030) ───────────────────
// Story às 21h (pelo cron da hora, a partir do disparo das 21h) e o Reel
// narrado da sexta (formato 'frase' do interativo). Frase da tabela fixa de
// lib/frases.js, só as verificadas; a mesma no Story e no Reel do dia.

export const fraseLigada = () => chaveLigada(process.env.SOCIAL_FRASE_DO_DIA);
export const HORA_STORY_FRASE = 21;

/** URL assinada do Story da frase (o índice da frase na tabela vai na URL). */
export function urlStoryFrase(baseUrl, segredo, data, f) {
  const v = versaoConteudo({ id: f.id, frase: f.frase, credito: creditoDaFrase(f) });
  return urlImagem(baseUrl, segredo, { data, formato: 'frase', indice: FRASES.indexOf(f), v });
}

/**
 * Posta o Story da frase do dia no Instagram. 1 por dia (trava `story_frase`
 * em social_posts), até 3 tentativas como os outros posts. Lança se a trava
 * não existir (migração 0030).
 */
export async function postarStoryFrase({ supabase, data, baseUrl, segredo }) {
  const f = fraseDoDia(data);
  if (!f) return { pulado: 'nenhuma frase verificada em lib/frases.js' };
  const linha = { data, rede: 'instagram', tipo: 'story_frase', tema: 'frase', serie: null, indice: FRASES.indexOf(f), item: f.id };
  let minha;
  try {
    minha = await reivindicar(supabase, linha);
  } catch (err) {
    throw new Error(`${err.message} (o tipo story_frase vem da migração 0030)`);
  }
  if (!minha) return { pulado: 'já postado ou em andamento' };
  try {
    const ig = await tokenInstagram(supabase);
    const url = urlStoryFrase(baseUrl, segredo, data, f);
    await conferirImagem(url);
    const { id } = await publicarNoInstagram({ token: ig.token, modo: ig.modo, tipo: 'story', imageUrl: url });
    await registrar(supabase, linha, { status: 'ok', post_id: id, erro: null });
    return { ok: true, post_id: id, frase: f.id };
  } catch (err) {
    const msg = String(err?.message || err).slice(0, 800);
    await registrar(supabase, linha, { status: 'erro', erro: msg });
    return { erro: msg, frase: f.id };
  }
}

/** O que roda de hora em hora: termina Reels pendentes, responde comentários e, a partir das 21h, o Story da frase. */
export async function tarefasDaHora({ supabase, data, agora = new Date(), baseUrl = getBaseUrl(), segredo = process.env.CRON_SECRET, github = configGithub(), fetchGithub = globalThis.fetch }) {
  const reels = await avancarReels({ supabase, avisar: false });
  let disparo = null;
  if (motorReels() === 'github' && horaBrasilia(agora) >= HORA_DISPARAR_REELS) {
    const { data: hoje } = await supabase.from('social_posts').select('status').eq('data', data).eq('rede', 'instagram').eq('tipo', 'reels').maybeSingle();
    if (!hoje) {
      // Ainda não saiu: o site dispara o workflow (o agendamento do GitHub atrasa ou pula).
      try {
        disparo = await dispararReelsSePreciso({ config: github, hoje: data, fetchImpl: fetchGithub });
      } catch (err) {
        disparo = { disparado: false, erro: String(err?.message || err).slice(0, 300) };
      }
      // Até o meio-dia sem Reels: avisa por e-mail (1x por dia).
      if (horaBrasilia(agora) >= HORA_COBRAR_REELS) {
        const dica = !github
          ? ' Configure GITHUB_TOKEN_REELS na Vercel pra o site disparar o workflow sozinho.'
          : disparo?.erro ? ` O disparo pelo site falhou: ${disparo.erro}` : '';
        reels.erros.push({ rede: 'instagram', tipo: 'reels', erro: `o Reels de hoje não chegou do GitHub Actions. Veja a aba Actions do repositório (workflow "Reels diário").${dica}` });
      }
    }
  }
  let comentarios = null;
  if (chaveLigada(process.env.SOCIAL_RESPOSTAS)) {
    try {
      comentarios = await responderComentarios({ supabase });
    } catch (err) {
      comentarios = { respondidas: 0, erros: [{ rede: 'instagram', tipo: 'comentários', erro: err.message }] };
    }
  }
  let frase = null;
  if (fraseLigada() && horaBrasilia(agora) >= HORA_STORY_FRASE) {
    try {
      frase = await postarStoryFrase({ supabase, data, baseUrl, segredo });
    } catch (err) {
      frase = { erro: String(err?.message || err).slice(0, 500) };
    }
  }
  // Réveillon 2027 (carrossel 13/12, Story 28/12): o agendamento do GitHub
  // sozinho atrasa ou pula (mesmo motivo do Reels diário, ver dispararReelsSePreciso
  // acima) — o cron da hora é a rede de segurança, só nessas 2 datas, sem
  // mexer em nada do resto desta função.
  let reveillon = null;
  if (data === '2026-12-10') {
    try {
      reveillon = await publicarReveillonReel({ supabase, baseUrl });
    } catch (err) {
      reveillon = { ok: false, erros: [{ rede: 'todas', tipo: 'reveillon_reels', erro: String(err?.message || err).slice(0, 500) }] };
    }
  } else if (data === '2026-12-13') {
    try {
      reveillon = await publicarCarrosselReveillon({ supabase, baseUrl });
    } catch (err) {
      reveillon = { ok: false, erros: [{ rede: 'todas', tipo: 'reveillon_feed', erro: String(err?.message || err).slice(0, 500) }] };
    }
  } else if (data === '2026-12-28') {
    try {
      reveillon = await publicarStoryReveillonLembrete({ supabase, baseUrl });
    } catch (err) {
      reveillon = { ok: false, erro: String(err?.message || err).slice(0, 500) };
    }
  }

  await avisarUmaVezPorDia(supabase, 'reels', data, reels.erros, 'Reels automático falhou');
  await avisarUmaVezPorDia(supabase, 'comentarios', data, comentarios?.erros || [], 'Resposta automática a comentários falhou');
  if (frase?.erro) await avisarUmaVezPorDia(supabase, 'frase', data, [{ rede: 'instagram', tipo: 'story da frase do dia', erro: frase.erro }], 'Story da frase do dia falhou');
  return { reels, disparo, comentarios, frase, reveillon };
}

// ── Desempenho dos Reels (prévia) ──────────────────────────────────────────

const DIAS_DA_SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

/**
 * Desempenho dos Reels publicados nos últimos `dias`, por dia da semana (e o
 * formato de cada dia, quando a migração 0030 já gravou). Média por Reels de
 * cada métrica de METRICAS_REELS. Pra decidir o rodízio com dado, não com
 * palpite. { linhas, reels, erro? }; erro = sem permissão de insights etc.
 */
export async function desempenhoDosReels({ supabase, dias = 56, hoje = hojeBrasilia(), maxReels = 60 }) {
  const desde = somarDias(hoje, -dias);
  let { data: posts, error } = await supabase.from('social_posts').select('data, post_id, formato')
    .eq('rede', 'instagram').eq('tipo', 'reels').eq('status', 'ok').gte('data', desde);
  if (error && /formato/.test(error.message)) {
    ({ data: posts, error } = await supabase.from('social_posts').select('data, post_id')
      .eq('rede', 'instagram').eq('tipo', 'reels').eq('status', 'ok').gte('data', desde));
  }
  if (error) return { linhas: [], reels: 0, erro: `social_posts: ${error.message}` };
  const lista = (posts || []).filter((p) => p.post_id).sort((a, b) => (a.data < b.data ? 1 : -1)).slice(0, maxReels);
  if (!lista.length) return { linhas: [], reels: 0 };
  const ig = await tokenInstagram(supabase);
  const medidos = [];
  let erro = null;
  for (let i = 0; i < lista.length; i += 5) {
    const lote = await Promise.all(lista.slice(i, i + 5).map(async (p) => {
      try {
        return { ...p, m: await insightsDaMidia({ token: ig.token, modo: ig.modo, midia: p.post_id }) };
      } catch (err) {
        erro ||= err.message;
        return null;
      }
    }));
    medidos.push(...lote.filter(Boolean));
    if (!medidos.length && erro) break; // sem permissão: não insiste
  }
  const porDia = new Map();
  for (const p of medidos) {
    const dia = new Date(`${p.data}T12:00:00Z`).getUTCDay();
    if (!porDia.has(dia)) porDia.set(dia, { dia, nome: DIAS_DA_SEMANA[dia], reels: 0, formatos: new Map(), soma: {} });
    const g = porDia.get(dia);
    g.reels += 1;
    const f = p.formato || 'sem rótulo';
    g.formatos.set(f, (g.formatos.get(f) || 0) + 1);
    for (const k of METRICAS_REELS) g.soma[k] = (g.soma[k] || 0) + (Number(p.m[k]) || 0);
  }
  const linhas = [...porDia.values()].sort((a, b) => ((a.dia + 6) % 7) - ((b.dia + 6) % 7)).map((g) => ({
    dia: g.dia, nome: g.nome, reels: g.reels,
    formatos: [...g.formatos].map(([f, n]) => `${f}${n > 1 ? ` ×${n}` : ''}`).join(', '),
    media: Object.fromEntries(METRICAS_REELS.map((k) => [k, Math.round((g.soma[k] || 0) / g.reels)])),
  }));
  return { linhas, reels: medidos.length, ...(erro && { erro }) };
}

/**
 * Quantos Direct saíram/falharam nos últimos `dias` (migração 0041,
 * social_respostas.direto). Pra /api/social/previa. Sem a migração, devolve
 * `semMigracao: true` (a coluna não existe: a prévia mostra o aviso).
 */
export async function contadorDiretas({ supabase, dias = 14, hoje = hojeBrasilia() }) {
  const desde = somarDias(hoje, -dias);
  const { data, error } = await supabase.from('social_respostas').select('direto')
    .not('direto', 'is', null).gte('respondido_em', desde);
  if (error) {
    if (/direto|column/i.test(error.message)) return { enviados: 0, falharam: 0, semMigracao: true };
    return { enviados: 0, falharam: 0, erro: error.message };
  }
  const linhas = data || [];
  return { enviados: linhas.filter((r) => r.direto === true).length, falharam: linhas.filter((r) => r.direto === false).length };
}

// ── Conteúdo especial de Réveillon 2027 (fora do rodízio diário) ───────────
// 1 carrossel (13/12) + 1 Story lembrete (28/12), publicados uma vez cada —
// não geram nada aqui (as artes são lib/reveillon2027Conteudo.js +
// app/api/social/_arte/respostaArteReveillon.js, sempre as mesmas) e não
// mexem em nenhuma linha/tabela/tipo do rodízio diário: tipo próprio
// ('reveillon_feed'/'reveillon_story', migração 0035), mesma trava
// (reivindicar/registrar) e mesmo aviso por e-mail (avisarErro) do resto da
// automação, só pra nunca postar 2x. O Reel (10/12) tem rota própria (ver
// trabalhoReveillonReel/publicarReveillonReel) porque precisa do vídeo já
// renderizado antes de publicar.

const caminhoDaNarracaoReveillon = (texto) => `reveillon-2027-narracao-${hashCurto(texto)}.mp3`;
const caminhoDoVideoReveillon = () => 'reveillon-2027-reel.mp4';

/**
 * Narração do Reel de Réveillon (ElevenLabs), uma vez só: com o MP3 já
 * gerado, devolve o que tem guardado em `reveillon_reel`. Mesma trava de
 * custo mensal do Reels diário (social_narracao_uso) — soma no mesmo total.
 */
export async function garantirNarracaoReveillon({ supabase, fetchFn, agora = Date.now() }) {
  const { ROTEIRO_REEL } = await import('./reveillon2027Conteudo.js');
  const { data: ja, error } = await supabase.from('reveillon_reel').select('*').eq('id', 'reveillon-2027').maybeSingle();
  if (error) throw new Error(`reveillon_reel: ${error.message} (rode a migração 0035)`);
  if (ja?.audio_caminho && Array.isArray(ja.palavras) && ja.palavras.length) return ja;
  if (!narracaoConfigurada()) throw new Error('ELEVENLABS_API_KEY ou ELEVENLABS_VOICE_ID não configurada');
  const mes = mesBrasilia(agora);
  const usado = await usoDoMes(supabase, mes);
  const limite = limiteMensal();
  if (!cabeNoLimite({ usado, texto: ROTEIRO_REEL, limite })) {
    throw new Error(`limite do ElevenLabs do mês atingido (${usado} de ${limite} caracteres; ELEVENLABS_LIMITE_MES)`);
  }
  const n = await narrar({ texto: ROTEIRO_REEL, ...(fetchFn && { fetchFn }) });
  const { error: eUso } = await supabase.from('social_narracao_uso').insert({ mes, data: '2026-12-10', caracteres: n.caracteres });
  if (eUso) console.error('⚠️ social_narracao_uso:', eUso.message);
  const palavras = palavrasDoAlinhamento(n.alinhamento);
  if (palavras.length < 10) throw new Error('a narração voltou sem o tempo das palavras');
  const caminho = caminhoDaNarracaoReveillon(ROTEIRO_REEL);
  const { error: eUp } = await supabase.storage.from(bucketReels()).upload(caminho, n.audio, { contentType: 'audio/mpeg', upsert: true });
  if (eUp) throw new Error(`Supabase Storage (MP3): ${eUp.message}`);
  const linha = { id: 'reveillon-2027', roteiro: ROTEIRO_REEL, audio_caminho: caminho, palavras, duracao: n.duracao, gerado_em: new Date(agora).toISOString(), erro: null };
  const { error: e2 } = await supabase.from('reveillon_reel').upsert(linha, { onConflict: 'id' });
  if (e2) throw new Error(`reveillon_reel: ${e2.message}`);
  return linha;
}

/**
 * O que o GitHub Actions precisa pra filmar o Reel de Réveillon: a narração
 * (gerando agora se ainda não tiver), a página assinada e uma URL de upload
 * assinada do bucket. `{ pronto: true }` se o vídeo já estiver marcado
 * (nada a fazer — gerar-reveillon.mjs para sem filmar de novo).
 */
export async function trabalhoReveillonReel({ supabase, baseUrl, segredo }) {
  const { data: ja } = await supabase.from('reveillon_reel').select('video_caminho').eq('id', 'reveillon-2027').maybeSingle();
  if (ja?.video_caminho) return { pronto: true };
  const linha = await garantirNarracaoReveillon({ supabase });
  const { data: pubAudio } = supabase.storage.from(bucketReels()).getPublicUrl(linha.audio_caminho);
  const caminho = caminhoDoVideoReveillon();
  const { data: up, error: eUp } = await supabase.storage.from(bucketReels()).createSignedUploadUrl(caminho, { upsert: true });
  if (eUp || !up?.signedUrl) throw new Error(`Supabase Storage: ${eUp?.message || 'sem URL de upload'} (o bucket "${bucketReels()}" existe?)`);
  const pagina = `${baseUrl}/social/reveillon/reel?t=${assinarImagem({ data: '2026-12-13', formato: 'reveillon-reel' }, segredo)}`;
  return {
    pagina,
    duracao: Number(linha.duracao) + 1,
    trilha: null,
    narracao: { palavras: linha.palavras, duracao: Number(linha.duracao), audio: pubAudio?.publicUrl || null },
    upload: { url: up.signedUrl, caminho },
  };
}

/** Marca o vídeo do Reel de Réveillon como pronto (chamado pelo GitHub Actions depois do upload). */
export async function marcarReveillonReelPronto({ supabase, caminho }) {
  if (caminho !== caminhoDoVideoReveillon()) throw new Error('caminho inesperado');
  const { error } = await supabase.from('reveillon_reel').update({ video_caminho: caminho, updated_at: new Date().toISOString() }).eq('id', 'reveillon-2027');
  if (error) throw new Error(`reveillon_reel: ${error.message}`);
  return { ok: true };
}

/**
 * Publica o Reel de Réveillon (10/12) no Instagram e no TikTok, a partir do
 * vídeo já renderizado (trabalhoReveillonReel/gerar-reveillon.mjs, rodado
 * dias antes). Nunca renderiza nada aqui — só publica o que já existe.
 */
/** Detector dos posts sociais no texto fixo do Réveillon: com problema, não publica e avisa. */
async function reveillonBloqueado(peca, data, tipo, problemasDoReveillon) {
  const problemas = problemasDoReveillon(peca);
  if (!problemas.length) return null;
  const erro = { rede: 'todas', tipo, erro: `texto fixo bloqueado pelo detector dos posts (lib/reveillon2027Conteudo.js): ${problemas.join('; ')}` };
  await avisarErro(data, [erro], 'Post do réveillon bloqueado pelo detector');
  return { ok: false, erros: [erro] };
}

export async function publicarReveillonReel({ supabase, baseUrl }) {
  const { legendaReel, DATA_REEL, problemasDoReveillon } = await import('./reveillon2027Conteudo.js');
  const bloqueio = await reveillonBloqueado('reel', DATA_REEL, 'reveillon_reels', problemasDoReveillon);
  if (bloqueio) return bloqueio;
  const { data: linha } = await supabase.from('reveillon_reel').select('video_caminho').eq('id', 'reveillon-2027').maybeSingle();
  if (!linha?.video_caminho) return { ok: false, erro: 'o vídeo ainda não foi renderizado (gerar-reveillon.mjs)' };
  const { data: pub } = supabase.storage.from(bucketReels()).getPublicUrl(linha.video_caminho);
  const videoUrl = pub?.publicUrl;
  const redes = redesLigadas(process.env.SOCIAL_AUTOMACAO);
  const erros = [];
  let algumOk = false;
  let bufferVideo = null;
  const getBufferVideo = async () => (bufferVideo ??= await downloadVideo(videoUrl));

  if (redes.includes('instagram')) {
    const linhaPost = { data: DATA_REEL, rede: 'instagram', tipo: 'reveillon_reels' };
    if (await reivindicar(supabase, linhaPost)) {
      try {
        const ig = await tokenInstagram(supabase);
        const container = await criarContainerReels({ token: ig.token, modo: ig.modo, videoUrl, legenda: legendaReel() });
        await registrar(supabase, linhaPost, { status: 'aguardando', etapa: 'container', externo_id: container, erro: null });
        algumOk = true;
      } catch (err) {
        const msg = String(err?.message || err).slice(0, 800);
        await registrar(supabase, linhaPost, { status: 'erro', erro: msg });
        erros.push({ rede: 'instagram', tipo: 'reveillon_reels', erro: msg });
      }
    } else algumOk = true;
  }

  if (redes.includes('tiktok')) {
    const linhaPost = { data: DATA_REEL, rede: 'tiktok', tipo: 'reveillon_reels' };
    if (await reivindicar(supabase, linhaPost)) {
      try {
        const tokenTt = await tokenTikTok();
        const buffer = await getBufferVideo();
        const { publish_id: postId } = await enviarVideoProInbox({ accessToken: tokenTt, buffer });
        // externo_id também — ver o mesmo comentário no Reels diário, acima.
        await registrar(supabase, linhaPost, { status: 'ok', post_id: postId, externo_id: postId, erro: null });
        algumOk = true;
      } catch (err) {
        const msg = String(err?.message || err).slice(0, 800);
        await registrar(supabase, linhaPost, { status: 'erro', erro: msg });
        erros.push({ rede: 'tiktok', tipo: 'reveillon_reels', erro: msg });
      }
    } else algumOk = true;
  }

  if (erros.length) await avisarErro(DATA_REEL, erros, 'Reel do réveillon falhou');
  return { ok: algumOk, erros };
}

/**
 * Publica o carrossel especial de Réveillon (Instagram + TikTok, se
 * SOCIAL_AUTOMACAO incluir cada rede). Idempotente: chamar de novo depois de
 * publicado não faz nada.
 */
export async function publicarCarrosselReveillon({ supabase, baseUrl }) {
  const { legendaCarrossel, DATA_CARROSSEL, urlImagemReveillon, problemasDoReveillon } = await import('./reveillon2027Conteudo.js');
  const bloqueio = await reveillonBloqueado('carrossel', DATA_CARROSSEL, 'reveillon_feed', problemasDoReveillon);
  if (bloqueio) return bloqueio;
  const segredo = process.env.CRON_SECRET;
  const urls = Array.from({ length: 7 }, (_, k) => urlImagemReveillon(baseUrl, segredo, `rv${k + 1}`));
  const redes = redesLigadas(process.env.SOCIAL_AUTOMACAO);
  const erros = [];
  let algumOk = false;

  if (redes.includes('instagram')) {
    const linha = { data: DATA_CARROSSEL, rede: 'instagram', tipo: 'reveillon_feed' };
    if (await reivindicar(supabase, linha)) {
      try {
        const ig = await tokenInstagram(supabase);
        const { id } = await publicarCarrossel({ token: ig.token, modo: ig.modo, imageUrls: urls, legenda: legendaCarrossel() });
        await registrar(supabase, linha, { status: 'ok', post_id: id, erro: null });
        algumOk = true;
      } catch (err) {
        const msg = String(err?.message || err).slice(0, 800);
        await registrar(supabase, linha, { status: 'erro', erro: msg });
        erros.push({ rede: 'instagram', tipo: 'reveillon_feed', erro: msg });
      }
    } else algumOk = true;
  }

  if (redes.includes('tiktok')) {
    const linha = { data: DATA_CARROSSEL, rede: 'tiktok', tipo: 'reveillon_feed' };
    if (await reivindicar(supabase, linha)) {
      try {
        const tokenTt = await tokenTikTok();
        const legenda = legendaCarrossel({ semBio: true });
        const { publish_id: postId } = await enviarFotoProInbox({ accessToken: tokenTt, imageUrls: urls, titulo: 'Qual cor deu pra você?', descricao: legenda });
        await registrar(supabase, linha, { status: 'ok', post_id: postId, erro: null });
        algumOk = true;
      } catch (err) {
        const msg = String(err?.message || err).slice(0, 800);
        await registrar(supabase, linha, { status: 'erro', erro: msg });
        erros.push({ rede: 'tiktok', tipo: 'reveillon_feed', erro: msg });
      }
    } else algumOk = true;
  }

  if (erros.length) await avisarErro(DATA_CARROSSEL, erros, 'Carrossel do réveillon falhou');
  return { ok: algumOk, erros };
}

/** Publica o Story lembrete do dia 28/12 (só Instagram; Stories não têm bot nem carrossel). */
export async function publicarStoryReveillonLembrete({ supabase, baseUrl }) {
  const { DATA_STORY_LEMBRETE, urlImagemReveillon, problemasDoReveillon } = await import('./reveillon2027Conteudo.js');
  const bloqueio = await reveillonBloqueado('story', DATA_STORY_LEMBRETE, 'reveillon_story', problemasDoReveillon);
  if (bloqueio) return { ok: false, erro: bloqueio.erros[0].erro };
  const linha = { data: DATA_STORY_LEMBRETE, rede: 'instagram', tipo: 'reveillon_story' };
  if (!(await reivindicar(supabase, linha))) return { pulado: 'já publicado ou em andamento' };
  try {
    const ig = await tokenInstagram(supabase);
    const url = urlImagemReveillon(baseUrl, process.env.CRON_SECRET, 'storyrv');
    const { id } = await publicarNoInstagram({ token: ig.token, modo: ig.modo, tipo: 'story', imageUrl: url });
    await registrar(supabase, linha, { status: 'ok', post_id: id, erro: null });
    return { ok: true };
  } catch (err) {
    const msg = String(err?.message || err).slice(0, 800);
    await registrar(supabase, linha, { status: 'erro', erro: msg });
    await avisarErro(DATA_STORY_LEMBRETE, [{ rede: 'instagram', tipo: 'reveillon_story', erro: msg }], 'Story do réveillon falhou');
    return { ok: false, erro: msg };
  }
}

// ── Prévia ─────────────────────────────────────────────────────────────────

/**
 * Os n dias a partir de `inicio`: o conteúdo guardado (se já foi gerado) ou o
 * plano com o texto de reserva, andando as séries a partir do banco.
 */
export async function planoDaPrevia(supabase, inicio, n) {
  let estado = {};
  let aviso = null;
  let guardados = [];
  if (supabase) {
    const r = await lerEstadoSeries(supabase);
    estado = r.estado;
    if (r.erro) aviso = 'Sem a tabela social_series (migração 0024): as séries começam do primeiro item.';
    const datas = Array.from({ length: n }, (_, k) => somarDias(inicio, k));
    const { data: rows, error } = await supabase.from('social_conteudos').select('*').in('data', datas);
    if (error) aviso = `${aviso ? `${aviso} ` : ''}Sem a tabela social_conteudos (migração 0025): a prévia mostra o texto de reserva.`;
    guardados = rows || [];
  } else {
    aviso = 'Supabase não configurado: a prévia mostra o texto de reserva, com as séries do primeiro item.';
  }
  const dias = planoDosDias(inicio, n, estado).map((d) => {
    const row = guardados.find((r) => r.data === d.data);
    // o mesmo caminho do post de verdade (fixos recalculados, quarta interativa)
    const { dados, conteudo } = conteudoDaLinha(d.data, row || null, d.indice);
    return { ...d, indice: dados.indice, dados, conteudo, versao: row ? versaoConteudo(conteudo) : '', fonte: row ? conteudo.fonte : 'reserva (ainda não gerado)', revisao: row?.revisao || null, aprovacao: row?.tiktok_aprovacao || null };
  });
  return { dias, aviso };
}
