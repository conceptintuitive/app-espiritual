// Prévia da automação social: story, carrossel, Reels e legenda de hoje e dos
// próximos dias, mais exemplos da resposta automática a comentários. Não
// posta nada.
//   GET /api/social/previa?secret=CRON_SECRET[&inicio=AAAA-MM-DD][&dias=8]
// Reels narrado (migração 0028): cada dia mostra o roteiro (os 3 ganchos, o
// escolhido em destaque), o áudio do ElevenLabs, o link pra assistir com som e
// o MP4 de prévia (se o workflow rodou com previa=sim). Pra gerar o roteiro e a
// narração de UM dia antes de ligar SOCIAL_REELS_NARRADO (gasta IA + caracteres):
//   &narrado=AAAA-MM-DD&gerar=1[&refazer=1]
// Reels interativo (migração 0029): o rodízio da semana no topo e, nos dias
// de carta/pausa/número, o roteiro (das tabelas do site), as cartas, as frases
// ou os números, a legenda, as respostas do bot e, depois de narrado, o áudio
// de cada trecho e o link pra assistir. Pra narrar UM dia antes de ligar
// SOCIAL_REELS_INTERATIVO (gasta caracteres do ElevenLabs, sem IA):
//   &interativo=AAAA-MM-DD&gerar=1[&formato=carta|pausa|numero|frase]
// Reels em Remotion (Fase 2, migração 0048): por dia, o roteiro (gancho, fala,
// cenas com texto de tela e ícone, legendas do Instagram e do TikTok) e a voz.
// Gerar UM dia antes de ligar SOCIAL_REELS_REMOTION (gasta IA + caracteres):
//   &remotion=AAAA-MM-DD&gerar=1[&refazer=1]
// O vídeo: workflow com previa=sim e formato=remotion.
// Frase do dia (SOCIAL_FRASE_DO_DIA, migração 0030): por dia, a frase da tabela
// fixa (lib/frases.js), o card do Story das 21h e, na sexta, o Reel da frase.
// Desempenho dos Reels por dia da semana (insights do Instagram dos últimos 56
// dias, precisa da permissão de insights no token); &insights=0 pula.
// Funil das redes por formato (migração 0031, lib/utmSocialServidor.js):
// visitas → quiz → teste grátis → assinatura (+ Manual) e o link da bio;
// &funil=0 pula.
// Funil do quiz por etapa (contador anônimo, migrações 0034 e 0039,
// lib/quizEtapas.js): viu a home → abriu → etapas 2–4 → concluiu → viu a
// oferta do Manual → clicou em comprar → Pix gerado, por origem; &funilquiz=0
// pula, &diasquiz=N muda o período (padrão 14).
// Estilo do Manual (migração 0040, lib/manualEstilo.js REGRA_VOCABULARIO):
// quantas vezes cada seção regenerou por problema de estilo e quantas
// resolveram na 2ª tentativa; &estilo=0 pula, &diasestilo=N muda o período
// (padrão 14).
// Mostra o conteúdo já gerado (social_conteudos, da IA); dia ainda não gerado
// aparece com o texto de reserva, andando as séries a partir do banco. As
// imagens usam as mesmas URLs assinadas que as redes vão baixar.

import { temaDoRemotion } from '@/lib/reelsRemotion';
import { createClient } from '@supabase/supabase-js';
import {
  hojeBrasilia, dataValida, energiaDoDia, montarLegenda, caminhoImagem, assinarImagem, redesLigadas, chaveLigada, diaDaSemana, dataCurta, TEMAS,
} from '@/lib/social';
import {
  planoDaPrevia, limiteRespostasPorHora, motorReels, narradoLigado, TABELA_NARRADOS, garantirRoteiroNarrado, garantirNarracao,
  remotionLigado, TABELA_REMOTION, garantirRoteiroRemotion, legendasDoRemotion,
  usoDoMes, bucketReels, caminhoDaPrevia, interativoLigado, TABELA_INTERATIVOS, garantirInterativo, FONTES_INTERATIVO,
  fraseLigada, urlStoryFrase, HORA_STORY_FRASE, desempenhoDosReels, contadorDiretas,
  mapaLigado, itemDoMapaDoDia, contarMapasFeitos,
} from '@/lib/socialServidor';
import { roteiroMapa, legendaMapa, escolherItemDoMapa, codigoDoItem } from '@/lib/reelsMapa';
import { fraseDoDia, creditoDaFrase, frasesNoRodizio, FRASES, ehDominioPublico } from '@/lib/frases';
import { METRICAS_REELS } from '@/lib/instagram';
import {
  FORMATO_POR_DIA, FORMATOS_INTERATIVOS, NOME_FORMATO, formatoDoDia, formatoDoReel, DIA_FRASE, DIA_MAPA, DIAS_REMOTION, roteiroInterativo, textoDoSegmento, textoDoRoteiro, legendaInterativa,
} from '@/lib/reelsInterativo';
import { narracaoConfigurada, limiteMensal, mesBrasilia } from '@/lib/elevenlabs';
import { contarPalavras, duracaoDoVideo } from '@/lib/reelsRoteiro';
import { modoInstagram } from '@/lib/instagram';
import { decidirResposta } from '@/lib/socialComentarios';
import { trilhaDoDia } from '@/lib/socialReels';
import { TRILHAS_DO_REPOSITORIO, itemDoDia } from '@/lib/reelsVideo';
import { funilSocial, sinaisDasVisitas } from '@/lib/utmSocialServidor';
import { CAMINHO_DA_BIO, taxa } from '@/lib/utmSocial';
import { funilQuiz } from '@/lib/quizEtapasServidor';
import { ETAPAS, taxa as taxaQuiz, maiorPerda } from '@/lib/quizEtapas';
import { regeneracoesEstilo } from '@/lib/manualEstiloServidor';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

// Comentários de exemplo (inventados, só pra mostrar o comportamento).
const EXEMPLOS = [
  { id: 'ex1', texto: 'Nasci em 14/07/1990!' },
  { id: 'ex2', texto: '12.03.85 aqui' },
  { id: 'ex3', texto: 'a minha é 3 de outubro de 1988' },
  { id: 'ex4', texto: '29/02/1996 e a do meu marido 05/06/1994' },
  { id: 'ex5', texto: 'isso é golpe, 01/01/1990' },
  { id: 'ex6', texto: 'amei esse post' },
  { id: 'ex7', texto: '31/02/1990' },
  { id: 'ex8', texto: 'MAPA' },
  { id: 'ex9', texto: 'quero o mápa 🙏' },
  { id: 'ex10', texto: '04/01' }, // dia/mês sem ano (dez/2026): pede o ano, sem direct
  { id: 'ex11', texto: '4 de janeiro' },
];

// Uma rodada da revisão (ou a lista de rodadas) em uma linha.
function textoRevisao(r) {
  if (!r) return '';
  const rodadas = [].concat(r);
  const uma = (x) => {
    if (typeof x === 'string') return x;
    if (x.aprovado === true) return 'aprovado';
    const p = (x.problemas || []).join('; ');
    return `reescrito${p ? ` (${p})` : ''}`;
  };
  if (rodadas.length === 1 && rodadas[0]?.aprovado === true) return 'Revisão da IA: aprovado de primeira';
  return `Revisão da IA: ${rodadas.map((x, k) => `${rodadas.length > 1 ? `${k + 1}ª rodada ` : ''}${uma(x)}`).join(' → ')}`;
}

function blocoComentarios(diretas) {
  const linhas = EXEMPLOS.map((c, k) => {
    const d = decidirResposta({ id: `exemplo-${k}`, texto: c.texto });
    const extra = d.direto ? `<br><small>No direct: ${esc(d.direto).replace(/\n/g, '<br>')}</small>` : '';
    return `<tr><td>${esc(c.texto)}</td><td>${d.responder ? `<strong>Responde (modelo ${d.modelo + 1}):</strong> ${esc(d.texto)}${extra}` : `Não responde: ${esc(d.motivo)}`}</td></tr>`;
  }).join('');
  // Direct (migração 0041): toda resposta manda primeiro o direct com o link
  // do mapa; se ele falhar, a pública termina em "link na bio".
  const direct = diretas?.semMigracao ? 'Direct: sem a migração 0041, não dá pra contar (o bot segue respondendo e mandando o direct; só a contagem fica de fora).'
    : diretas?.erro ? `Direct: ${diretas.erro}`
      : diretas ? `Direct (além da pública, últimos ${diretas.dias} dias): ${diretas.enviados} enviados, ${diretas.falharam} falharam.` : '';
  return `<section class="dia" id="comentarios"><h2>Resposta automática a comentários <small>${chaveLigada(process.env.SOCIAL_RESPOSTAS) ? `ligada · até ${limiteRespostasPorHora()} por hora` : 'desligada (SOCIAL_RESPOSTAS)'} · guarda só o id do comentário</small></h2>
  <table><thead><tr><th>Comentário de exemplo</th><th>O que acontece</th></tr></thead><tbody>${linhas}</tbody></table>
  ${direct ? `<p class="meta">${esc(direct)}</p>` : ''}</section>`;
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const segredo = process.env.CRON_SECRET;
  if (!segredo || searchParams.get('secret') !== segredo) return new Response('Não autorizado', { status: 401 });

  const inicio = dataValida(searchParams.get('inicio')) ? searchParams.get('inicio') : hojeBrasilia();
  const n = Math.min(15, Math.max(1, Number(searchParams.get('dias')) || 8));

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const supabase = url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;
  // Gerar o narrado de um dia, sob pedido (antes de ligar a chave).
  const avisos = [];
  const diaNarrado = dataValida(searchParams.get('narrado')) ? searchParams.get('narrado') : null;
  if (diaNarrado && searchParams.get('gerar') === '1' && supabase) {
    try {
      const linha = await garantirRoteiroNarrado({ supabase, data: diaNarrado, refazer: searchParams.get('refazer') === '1' });
      await garantirNarracao({ supabase, linha });
      avisos.push(`Reels narrado de ${dataCurta(diaNarrado)} gerado.`);
    } catch (err) {
      avisos.push(`Reels narrado de ${dataCurta(diaNarrado)}: ${err.message}`);
    }
  }

  // Gerar o Remotion de um dia, sob pedido (antes de ligar a chave).
  const diaRemotion = dataValida(searchParams.get('remotion')) ? searchParams.get('remotion') : null;
  if (diaRemotion && searchParams.get('gerar') === '1' && supabase) {
    try {
      const linha = await garantirRoteiroRemotion({ supabase, data: diaRemotion, refazer: searchParams.get('refazer') === '1' });
      await garantirNarracao({ supabase, linha, tabela: TABELA_REMOTION });
      avisos.push(`Reels em Remotion de ${dataCurta(diaRemotion)} gerado.`);
    } catch (err) {
      avisos.push(`Reels em Remotion de ${dataCurta(diaRemotion)}: ${err.message}`);
    }
  }

  // Narrar o interativo de um dia, sob pedido (antes de ligar a chave).
  const diaInterativo = dataValida(searchParams.get('interativo')) ? searchParams.get('interativo') : null;
  if (diaInterativo && searchParams.get('gerar') === '1' && supabase) {
    const formato = FORMATOS_INTERATIVOS.includes(searchParams.get('formato')) ? searchParams.get('formato') : formatoDoDia(diaInterativo);
    try {
      await garantirInterativo({ supabase, data: diaInterativo, formato });
      avisos.push(`Reels interativo (${NOME_FORMATO[formato]}) de ${dataCurta(diaInterativo)} narrado.`);
    } catch (err) {
      avisos.push(`Reels interativo de ${dataCurta(diaInterativo)}: ${err.message}`);
    }
  }

  const { dias, aviso } = await planoDaPrevia(supabase, inicio, n);
  if (aviso) avisos.push(aviso);

  // Narrados guardados + uso do mês (sem a migração 0028: avisa e segue).
  let narrados = new Map();
  let uso = null;
  if (supabase) {
    const { data: rows, error } = await supabase.from(TABELA_NARRADOS).select('*').in('data', dias.map((d) => d.data));
    if (error) avisos.push(`Reels narrado: ${error.message} (rode a migração 0028)`);
    narrados = new Map((rows || []).map((r) => [r.data, r]));
    try { uso = await usoDoMes(supabase, mesBrasilia()); } catch { uso = null; }
  }
  let remotions = new Map();
  if (supabase) {
    const { data: rows, error } = await supabase.from(TABELA_REMOTION).select('*').in('data', dias.map((d) => d.data));
    if (error) avisos.push(`Reels em Remotion: ${error.message} (rode a migração 0048)`);
    remotions = new Map((rows || []).map((r) => [r.data, r]));
  }
  let interativos = new Map();
  if (supabase) {
    const { data: rows, error } = await supabase.from(TABELA_INTERATIVOS).select('*').in('data', dias.map((d) => d.data));
    if (error) avisos.push(`Reels interativo: ${error.message} (rode a migração 0029)`);
    interativos = new Map((rows || []).map((r) => [r.data, r]));
  }
  const publico = (caminho) => (supabase ? supabase.storage.from(bucketReels()).getPublicUrl(caminho).data?.publicUrl : null);
  const previasMp4 = new Map(await Promise.all(dias.map(async (d) => {
    const u = publico(caminhoDaPrevia(d.data));
    const ok = u ? await fetch(u, { method: 'HEAD' }).then((r) => r.ok).catch(() => false) : false;
    return [d.data, ok ? u : null];
  })));

  const redes = redesLigadas(process.env.SOCIAL_AUTOMACAO);
  const motor = motorReels();
  const reelsLigado = !!motor;
  const NOME_MOTOR = { github: 'GitHub Actions', creatomate: 'Creatomate' };
  const animacao = (d) => {
    const q = new URLSearchParams();
    if (d.indice != null) q.set('i', String(d.indice));
    if (d.versao) q.set('v', d.versao);
    q.set('t', assinarImagem({ data: d.data, formato: 'reels', indice: d.indice, v: d.versao || '' }, segredo));
    return esc(`/social/reels/${d.data}?${q.toString()}`);
  };
  const img = (d, formato) => esc(caminhoImagem({ data: d.data, formato, indice: d.indice, v: d.versao }, segredo));
  const animacaoNarrada = (d) => {
    const q = new URLSearchParams();
    if (d.indice != null) q.set('i', String(d.indice));
    if (d.versao) q.set('v', d.versao);
    q.set('n', '1');
    q.set('t', assinarImagem({ data: d.data, formato: 'reels-narrado', indice: d.indice, v: d.versao || '' }, segredo));
    return esc(`/social/reels/${d.data}?${q.toString()}`);
  };
  const linkGerar = (data, refazer = false) => {
    const q = new URLSearchParams(searchParams);
    q.set('narrado', data);
    q.set('gerar', '1');
    if (refazer) q.set('refazer', '1'); else q.delete('refazer');
    return esc(`?${q.toString()}#d-${data}`);
  };
  const blocoNarrado = (d) => {
    const r = narrados.get(d.data);
    if (!r) {
      return `<div class="narrado"><h3>Reels narrado</h3><p class="meta">Ainda sem roteiro pra este dia. <a href="${linkGerar(d.data)}">Gerar roteiro e narração deste dia</a> (gasta IA e uns 550 caracteres do ElevenLabs).</p></div>`;
    }
    const rt = r.roteiro || {};
    const ganchos = (rt.ganchos || []).map((g, k) => `<li${k === rt.escolhido ? ' class="escolhido"' : ''}>${esc(g)}${k === rt.escolhido ? ' <small>← escolhido</small>' : ''}</li>`).join('');
    const audio = r.audio_caminho ? publico(r.audio_caminho) : null;
    const duracaoVideo = Array.isArray(r.palavras) && r.palavras.length ? duracaoDoVideo(r.palavras) : null;
    const mp4 = previasMp4.get(d.data);
    return `<div class="narrado">
      <h3>Reels narrado · ${contarPalavras(r.texto)} palavras · roteiro: ${esc(r.fonte)}${duracaoVideo ? ` · vídeo de ${duracaoVideo.toFixed(1)}s` : ''}</h3>
      <div class="artes">
        <div class="textos">
          <p class="rot">3 ganchos</p><ol class="ganchos">${ganchos}</ol>
          ${rt.redefinicao ? `<p class="rot">A redefinição (virada)</p><p>${esc(rt.redefinicao)}</p>` : ''}
          ${rt.porque ? `<p class="rot">O porquê (roteiro antigo)</p><p>${esc(rt.porque)}</p>` : ''}
          ${rt.virada ? `<p class="rot">A virada (roteiro antigo)</p><p>${esc(rt.virada)}</p>` : ''}
          <p class="rot">A prática</p><p>${esc(rt.pratica)}</p>
          <p class="rot">Fechamento (${esc(rt.fechamentoTipo)})</p><p>${esc(rt.fechamento)}</p>
          <p class="rot">Legenda do Reels narrado</p><pre>${esc(montarLegenda({ gancho: rt.legenda?.gancho || '', texto: rt.legenda?.texto || [], hashtags: rt.hashtags || [], chamada: rt.chamada }, { respostas: chaveLigada(process.env.SOCIAL_RESPOSTAS) }))}</pre>
        </div>
        <div class="textos">
          ${audio ? `<p class="rot">Narração (ElevenLabs)</p><audio controls preload="none" src="${esc(audio)}"></audio>
          <p><a href="${animacaoNarrada(d)}" target="_blank" rel="noreferrer">Assistir o vídeo com som</a> (a mesma página que o GitHub filma)</p>`
          : `<p class="meta">Sem narração ainda. <a href="${linkGerar(d.data)}">Narrar este dia</a></p>`}
          ${mp4 ? `<p class="rot">MP4 de prévia (workflow com previa=sim)</p><video controls preload="none" width="270" src="${esc(mp4)}"></video>` : '<p class="meta">MP4 de prévia: Actions → Reels diário → Run workflow com esta data e previa = sim.</p>'}
          <p class="meta"><a href="${linkGerar(d.data, true)}">Refazer o roteiro e a narração</a></p>
        </div>
      </div>
    </div>`;
  };

  const linkRemotion = (data, refazer = false) => {
    const q = new URLSearchParams(searchParams);
    q.set('remotion', data);
    q.set('gerar', '1');
    if (refazer) q.set('refazer', '1'); else q.delete('refazer');
    return esc(`?${q.toString()}#d-${data}`);
  };
  const blocoRemotion = (d) => {
    const r = remotions.get(d.data);
    if (!r) {
      return `<div class="narrado"><h3>Reels em Remotion ${remotionLigado() ? '(ligado)' : '(SOCIAL_REELS_REMOTION desligada)'}</h3><p class="meta">Ainda sem roteiro pra este dia. <a href="${linkRemotion(d.data)}">Gerar roteiro e voz deste dia</a> (gasta IA e uns 300 caracteres do ElevenLabs).</p></div>`;
    }
    const rt = r.roteiro || {};
    const leg = legendasDoRemotion(d.data, rt);
    const audio = r.audio_caminho ? publico(r.audio_caminho) : null;
    const cenas = (rt.cenas || []).map((c, k) => `<li>${esc(c.visual)}${c.texto_tela ? ` · tela: <b>${esc(c.texto_tela)}</b>` : ''} <small>(frase ${k + 1})</small></li>`).join('');
    const mp4 = previasMp4.get(d.data);
    return `<div class="narrado">
      <h3>Reels em Remotion ${remotionLigado() ? '(ligado)' : '(desligado)'} · ${contarPalavras(r.texto)} palavras · roteiro: ${esc(r.fonte)} · pedido: ${esc(rt.cta)}</h3>
      <div class="artes">
        <div class="textos">
          <p class="rot">Gancho</p><p>${esc(rt.gancho)}</p>
          <p class="rot">Fala inteira</p><p>${esc(rt.narracao)}</p>
          <p class="rot">Cenas</p><ol class="ganchos">${cenas}</ol>
        </div>
        <div class="textos">
          <p class="rot">Legenda do Instagram</p><pre>${esc(leg.instagram)}</pre>
          <p class="rot">Legenda do TikTok</p><pre>${esc(leg.tiktok)}</pre>
          ${audio ? `<p class="rot">Voz (ElevenLabs)</p><audio controls preload="none" src="${esc(audio)}"></audio>` : `<p class="meta">Sem voz ainda. <a href="${linkRemotion(d.data)}">Narrar este dia</a></p>`}
          ${mp4 ? `<p class="rot">MP4 de prévia</p><video controls preload="none" width="270" src="${esc(mp4)}"></video>` : '<p class="meta">Vídeo: Actions → Reels diário → Run workflow com esta data, previa = sim e formato = remotion.</p>'}
          <p class="meta"><a href="${linkRemotion(d.data, true)}">Refazer o roteiro e a voz</a></p>
        </div>
      </div>
    </div>`;
  };

  const animacaoInterativa = (d) => {
    const q = new URLSearchParams();
    if (d.indice != null) q.set('i', String(d.indice));
    if (d.versao) q.set('v', d.versao);
    q.set('n', '2');
    q.set('t', assinarImagem({ data: d.data, formato: 'reels-interativo', indice: d.indice, v: d.versao || '' }, segredo));
    return esc(`/social/reels/${d.data}?${q.toString()}`);
  };
  const linkInterativo = (data, formato) => {
    const q = new URLSearchParams(searchParams);
    q.set('interativo', data);
    q.set('gerar', '1');
    q.set('formato', formato);
    q.delete('narrado');
    q.delete('refazer');
    return esc(`?${q.toString()}#d-${data}`);
  };
  const respostasBot = chaveLigada(process.env.SOCIAL_RESPOSTAS);
  const blocoInterativo = (d) => {
    const guardado = interativos.get(d.data);
    // a prévia mostra o formato de cada dia como sai com as chaves ligadas
    const formato = guardado?.formato || formatoDoReel(d.data, { frase: true });
    if (!FORMATOS_INTERATIVOS.includes(formato)) return '';
    const r = roteiroInterativo(d.data, formato, FONTES_INTERATIVO, { respostas: respostasBot });
    const pronto = guardado?.formato === formato && guardado.linha?.palavras?.length;
    const trechos = r.segmentos.map((seg, k) => {
      const narr = pronto ? guardado.segmentos.find((x) => x.id === seg.id) : null;
      const pausa = seg.pausaDepois ? ` <small>· depois, ${seg.pausaDepois.toFixed(1)}s sem voz (${{ carta: 'contador 3-2-1', pausa: 'rajada de frases', frase: 'respiro antes do "Pra hoje"' }[formato] || 'pausa'})</small>` : '';
      return `<p class="rot">Trecho ${k + 1}${narr ? ` · entra aos ${guardado.linha.vozes[k].inicio.toFixed(1)}s` : ''}</p><p>${esc(textoDoSegmento(seg))}${pausa}</p>${narr ? `<audio controls preload="none" src="${esc(publico(narr.audio_caminho))}"></audio>` : ''}`;
    }).join('');
    let cena = '';
    if (formato === 'carta') {
      cena = `<p class="rot">As 3 cartas do dia (sorteio fixo pela data)</p><ol>${r.cartas.map((c) => `<li><strong>${esc(c.nome)}</strong> (${esc(c.romano)}): ${esc(c.frase)}</li>`).join('')}</ol>`;
    } else if (formato === 'pausa') {
      cena = `<p class="rot">As ${r.cena.mensagens.length} práticas (0,4s cada, do "Faça" do Seu Dia)</p><ol>${r.cena.mensagens.map((m) => `<li>${esc(m)}</li>`).join('')}</ol>`;
    } else if (formato === 'frase') {
      cena = `<p class="rot">Na tela</p><p>“${esc(r.cena.frase)}”<br><small>${esc(r.cena.credito)}</small></p><p class="rot">Pra hoje (texto nosso)</p><p>${esc(r.cena.hoje)}</p>`;
    } else {
      const { dia, numero, passos } = r.cena.exemplo;
      cena = `<p class="rot">Exemplo na tela</p><p>dia ${dia}: ${passos.map(([de, so]) => `${String(de).split('').join(' + ')} = ${so}`).join(' → ')} → ${numero}</p>
        <p class="rot">Os 9 números (essência do Manual)</p><ol>${r.cena.numeros.map((x) => `<li>${esc(x.curta)}</li>`).join('')}</ol>`;
    }
    const exemplos = formato === 'carta' ? ['2', 'carta 3', 'escolhi a um!', 'amei', '14/07/1990'] : formato === 'numero' ? ['7', 'sou o 4', 'nasci dia 28', '1 ou 2?', '14/07/1990'] : formato === 'frase' ? [] : ['peguei a terceira', '3'];
    const bot = exemplos.map((texto, k) => {
      const dec = decidirResposta({ id: `previa-${d.data}-${k}`, texto, interativo: { formato, data: d.data } });
      const noDireto = dec.direto ? `<br><small>No direct: ${esc(dec.direto).replace(/\n/g, '<br>')}</small>` : '';
      return `<tr><td>${esc(texto)}</td><td>${dec.responder ? `${esc(dec.texto)}${noDireto}` : `Não responde: ${esc(dec.motivo)}`}</td></tr>`;
    }).join('');
    const mp4 = previasMp4.get(d.data);
    return `<div class="narrado interativo">
      <h3>${formato === 'frase' ? `Reels da frase do dia ${fraseLigada() ? '(ligado)' : '(desligado: SOCIAL_FRASE_DO_DIA)'}` : 'Reels interativo'} · ${esc(NOME_FORMATO[formato])} · ${contarPalavras(textoDoRoteiro(r))} palavras · sem IA (tabelas do site)${pronto ? ` · vídeo de ${Number(guardado.linha.duracao).toFixed(1)}s` : ''}</h3>
      <div class="artes">
        <div class="textos">${trechos}${cena}
          <p class="rot">Legenda do Reels interativo</p><pre>${esc(montarLegenda(legendaInterativa(r, { respostas: respostasBot }), { respostas: respostasBot }))}</pre>
        </div>
        <div class="textos">
          ${pronto ? `<p><a href="${animacaoInterativa(d)}" target="_blank" rel="noreferrer">Assistir o vídeo com som</a> (a mesma página que o GitHub filma)</p>` : `<p class="meta">Sem narração ainda. <a href="${linkInterativo(d.data, formato)}">Narrar este dia</a> (uns ${textoDoRoteiro(r).length} caracteres do ElevenLabs, sem IA).</p>`}
          ${mp4 ? `<p class="rot">MP4 de prévia</p><video controls preload="none" width="270" src="${esc(mp4)}"></video>` : '<p class="meta">MP4 de prévia: Actions → Reels diário → Run workflow com esta data, previa = sim (e o formato, se quiser outro).</p>'}
          ${exemplos.length ? `<p class="rot">Bot nos comentários deste Reels ${respostasBot ? '(ligado)' : '(desligado: SOCIAL_RESPOSTAS)'}</p>
          <table><tbody>${bot}</tbody></table>` : ''}
        </div>
      </div>
    </div>`;
  };
  const formatoDoReels = (d) => {
    const f = formatoDoReel(d.data, { frase: fraseLigada(), mapa: mapaLigado(), remotion: remotionLigado() });
    if (f === 'remotion') return 'Remotion (roteiro da IA, 12–20s)';
    if (f === 'mapa') return 'Por dentro do seu mapa (15s, sem voz)';
    if (f === 'frase') return 'Frase do dia';
    if (interativoLigado() && FORMATOS_INTERATIVOS.includes(f)) return `interativo, ${NOME_FORMATO[f]}`;
    if (narradoLigado() || interativoLigado()) return 'narrado';
    return motor ? 'card de 9s' : `sem Reels (SOCIAL_REELS) · no rodízio: ${NOME_FORMATO[f]}`;
  };
  const rodizio = `<section class="dia"><h2>Reels da semana <small>${interativoLigado() ? 'interativo ligado (SOCIAL_REELS_INTERATIVO=on): carta, pausa e número nos dias abaixo, narrado nos outros; falhou = narrado, depois card' : 'interativo desligado (SOCIAL_REELS_INTERATIVO): o rodízio abaixo é o que sai quando ligar'}</small></h2>
  <table><thead><tr><th>Dia</th><th>Formato</th></tr></thead><tbody>${FORMATO_POR_DIA.map((f, k) => `<tr><td>${DIAS[k]}</td><td>${DIAS_REMOTION.includes(k) ? `Remotion ${remotionLigado() ? '(ligado' : '(com SOCIAL_REELS_REMOTION=on; desligado'}, falhou = ${k === DIA_FRASE ? 'Frase do dia' : esc(NOME_FORMATO[f])})` : k === DIA_MAPA ? `Por dentro do seu mapa ${mapaLigado() ? '(ligado)' : '(com SOCIAL_REELS_MAPA=on; desligado, sai o narrado)'}` : k === DIA_FRASE ? `Frase do dia ${fraseLigada() ? '(ligada)' : '(com SOCIAL_FRASE_DO_DIA=on; desligada, sai o narrado)'}` : `${esc(NOME_FORMATO[f])}${f === 'narrado' ? ' (roteiro da IA, #158)' : ''}`}</td></tr>`).join('')}</tbody></table>${temasDoRemotionHtml(inicio)}</section>`;

  // Frase do dia: o Story das 21h de cada dia (mesma frase do Reel da sexta)
  const verificadas = frasesNoRodizio();
  const blocoFrase = (d) => {
    const f = fraseDoDia(d.data);
    if (!f) return `<div class="narrado"><h3>Frase do dia</h3><p class="meta">Nenhuma frase verificada em lib/frases.js.</p></div>`;
    const url = esc(urlStoryFrase('', segredo, d.data, f));
    return `<div class="narrado">
      <h3>Frase do dia · Story às ${HORA_STORY_FRASE}h ${fraseLigada() ? '(ligado)' : '(desligado: SOCIAL_FRASE_DO_DIA)'} · ${ehDominioPublico(f) ? 'domínio público' : 'autor com direitos'} · ${esc(f.id)}</h3>
      <div class="artes">
        <figure><img src="${url}" width="202" height="360" alt="Story da frase" loading="lazy"><figcaption>Story da frase</figcaption></figure>
        <div class="textos"><p>“${esc(f.frase)}”</p><p class="meta">${esc(creditoDaFrase(f))} (${esc(f.ano)}) · fonte: ${esc(f.fonte)}</p><p class="rot">Pra hoje (só no Reel da sexta)</p><p>${esc(f.hoje)}</p></div>
      </div>
    </div>`;
  };

  // Desempenho dos Reels por dia da semana (insights do Instagram)
  let desempenho = '';
  if (supabase && searchParams.get('insights') !== '0') {
    try {
      const r = await desempenhoDosReels({ supabase });
      const nomes = { reach: 'alcance', views: 'visualizações', saved: 'salvamentos', shares: 'compartilhamentos', likes: 'curtidas', comments: 'comentários' };
      const corpo = r.linhas.length
        ? `<table><thead><tr><th>Dia</th><th>Reels</th><th>Formato</th>${METRICAS_REELS.map((m) => `<th>${nomes[m]} (média)</th>`).join('')}</tr></thead><tbody>${r.linhas.map((l) => `<tr><td>${l.nome}</td><td>${l.reels}</td><td>${esc(l.formatos)}</td>${METRICAS_REELS.map((m) => `<td>${l.media[m].toLocaleString('pt-BR')}</td>`).join('')}</tr>`).join('')}</tbody></table>`
        : '<p class="meta">Ainda sem Reels publicados com post_id nos últimos 56 dias.</p>';
      desempenho = `<section class="dia"><h2>Desempenho dos Reels por dia da semana <small>últimos 56 dias · ${r.reels} Reels medidos · formato gravado a partir da migração 0030 · com menos de ~4 Reels por dia, é cedo pra decidir</small></h2>
      ${r.erro ? `<p class="aviso">Insights: ${esc(r.erro)}. O token precisa da permissão de insights (instagram_manage_insights).</p>` : ''}${corpo}</section>`;
    } catch (err) {
      desempenho = `<section class="dia"><h2>Desempenho dos Reels por dia da semana</h2><p class="aviso">${esc(err.message)}</p></section>`;
    }
  }

  // Funil das redes por formato (migração 0031): visitas → quiz → teste → assinatura
  let funil = '';
  if (supabase && searchParams.get('funil') !== '0') {
    try {
      const f = await funilSocial({ supabase });
      const site = 'https://intuitiveconcept.com.br';
      const bio = Object.entries(CAMINHO_DA_BIO).map(([rede, c]) => `${rede === 'instagram' ? 'Instagram' : 'TikTok'}: <code>${site}${c}</code>`).join(' · ');
      const linha = (l, total = false) => `<tr${total ? ' class="total"' : ''}><td>${total ? 'Total' : `${esc(l.rede)} · ${esc(l.rotulo)}${l.provavel ? ' <small>(provável)</small>' : ''}`}</td><td>${l.visitas}</td><td>${l.quiz} <small>${taxa(l.quiz, l.visitas)}</small></td><td>${l.teste} <small>${taxa(l.teste, l.quiz)}</small></td><td>${l.assinatura} <small>${taxa(l.assinatura, l.teste)}</small></td><td>${l.manual} <small>${taxa(l.manual, l.quiz)}</small></td></tr>`;
      const corpo = f.linhas.length
        ? `<table><thead><tr><th>Rede · formato</th><th>Visitas</th><th>Quiz <small>/visitas</small></th><th>Teste grátis <small>/quiz</small></th><th>Assinatura <small>/teste</small></th><th>Manual pago <small>/quiz</small></th></tr></thead><tbody>${f.linhas.map((l) => linha(l)).join('')}${linha(f.total, true)}</tbody></table>`
        : '<p class="meta">Ainda sem visitas das redes com UTM nos últimos 56 dias.</p>';
      // Sinais das visitas (migração 0049): robô, ficou 5s, rolou/tocou
      const sv = await sinaisDasVisitas({ supabase, dias: 14 });
      const pct = (n, d) => (d ? `${Math.round((100 * n) / d)}%` : '–');
      const linhasSinais = Object.entries(sv.porRede).map(([rede, r]) => `<tr><td>${esc(rede)}</td><td>${r.visitas}</td><td>${r.medidas}</td><td>${r.robo} <small>${pct(r.robo, r.medidas)}</small></td><td>${r.ficou} <small>${pct(r.ficou, r.medidas)}</small></td><td>${r.interagiu} <small>${pct(r.interagiu, r.medidas)}</small></td><td><small>${esc(Object.entries(r.navegadores).map(([n, q]) => `${n} ${q}`).join(' · '))}</small></td></tr>`).join('');
      const sinais = sv.erro
        ? `<p class="aviso">Sinais das visitas: ${esc(sv.erro)}</p>`
        : `<h3>Sinais das visitas <small>últimos 14 dias · "medidas" = visitas depois da migração 0049 · % sobre as medidas</small></h3>${linhasSinais ? `<table><thead><tr><th>Rede</th><th>Visitas</th><th>Medidas</th><th>Robô</th><th>Ficou 5s</th><th>Rolou/tocou</th><th>Navegador</th></tr></thead><tbody>${linhasSinais}</tbody></table>` : '<p class="meta">Sem visitas no período.</p>'}`;
      funil = `<section class="dia" id="funil"><h2>Funil das redes por formato <small>chegadas desde ${dataCurta(f.desde)} · pessoas contadas 1x por linha · "provável" = visita pelo link da bio, contada pro Reel publicado no dia da chegada (link em legenda e comentário não é clicável)</small></h2>
      <p class="meta">Link da bio: ${bio}</p>
      ${f.avisos.map((a) => `<p class="aviso">${esc(a)}</p>`).join('')}${corpo}${sinais}</section>`;
    } catch (err) {
      funil = `<section class="dia"><h2>Funil das redes por formato</h2><p class="aviso">${esc(err.message)}</p></section>`;
    }
  }

  // Funil do quiz por etapa (contador anônimo, migração 0034): todo mundo, com
  // ou sem aceite de cookies. &funilquiz=0 pula; &diasquiz=N muda o período.
  let funilQuizHtml = '';
  if (supabase && searchParams.get('funilquiz') !== '0') {
    try {
      const diasQuiz = Math.min(90, Math.max(1, Number(searchParams.get('diasquiz')) || 14));
      const fq = await funilQuiz({ supabase, dias: diasQuiz });
      const nomeOrigem = { instagram: 'Instagram', tiktok: 'TikTok', meta: 'Meta (anúncio)', google: 'Google', outro: 'Outra campanha', direto: 'Direto / sem campanha', total: 'Total' };
      const celula = (n, base) => `<td>${n.toLocaleString('pt-BR')}${base != null ? ` <small>${taxaQuiz(n, base)}</small>` : ''}</td>`;
      const linhaQ = (l) => {
        const e = l.etapas;
        const p = maiorPerda(e);
        const celulas = e.map((n, i) => celula(n, i > 0 ? e[i - 1] : null)).join('');
        return `<tr${l.origem === 'total' ? ' class="total"' : ''}><td>${esc(nomeOrigem[l.origem] || l.origem)}</td>${celulas}<td>${taxaQuiz(e[5], e[1])}</td><td>${taxaQuiz(e[8], e[5])}</td><td><small>${p ? `${esc(ETAPAS[p.de].rotulo)} → ${esc(ETAPAS[p.para].rotulo)} (−${Math.round(p.perda * 100)}%)` : '–'}</small></td></tr>`;
      };
      const corpoQ = fq.linhas.length
        ? `<table><thead><tr><th>Origem</th>${ETAPAS.map((x) => `<th>${esc(x.rotulo)}${x.n > 0 ? ' <small>/anterior</small>' : ''}</th>`).join('')}<th>Concluiu <small>/abriu</small></th><th>Pix <small>/concluiu</small></th><th>Maior perda</th></tr></thead><tbody>${fq.linhas.map(linhaQ).join('')}${linhaQ(fq.total)}</tbody></table>`
        : '<p class="meta">Ainda sem etapas contadas no período.</p>';
      funilQuizHtml = `<section class="dia" id="funil-quiz"><h2>Funil do quiz por etapa <small>sessões desde ${dataCurta(fq.desde)} (${diasQuiz} dias) · cada sessão conta 1x por etapa · inclui quem não aceitou cookies (o GA4 não vê essas pessoas) · origem = campanha da visita, ou a última guardada no aparelho</small></h2>
      ${fq.erro ? `<p class="aviso">Contador do quiz: ${esc(fq.erro)}</p>` : ''}${corpoQ}</section>`;
    } catch (err) {
      funilQuizHtml = `<section class="dia"><h2>Funil do quiz por etapa</h2><p class="aviso">${esc(err.message)}</p></section>`;
    }
  }

  // Estilo do Manual: quantas seções regeneraram por problema (gênero,
  // destino, hedge, promessa, saúde, contraste) e quantas ficaram resolvidas.
  let estiloHtml = '';
  if (supabase && searchParams.get('estilo') !== '0') {
    try {
      const diasEstilo = Math.min(90, Math.max(1, Number(searchParams.get('diasestilo')) || 14));
      const re = await regeneracoesEstilo({ supabase, dias: diasEstilo });
      const linhaE = (l) => `<tr${l.secao === 'total' ? ' class="total"' : ''}><td>${esc(l.secao)}</td><td>${l.total}</td><td>${l.resolvido}</td><td>${l.naoResolvido}</td></tr>`;
      const corpoE = re.linhas.length
        ? `<table><thead><tr><th>Seção</th><th>Regenerou</th><th>Resolveu na 2ª</th><th>Salvou com problema</th></tr></thead><tbody>${re.linhas.map(linhaE).join('')}${linhaE(re.total)}</tbody></table>`
        : '<p class="meta">Nenhuma regeneração por estilo no período (bom sinal, ou o detector não achou nada pra regenerar).</p>';
      estiloHtml = `<section class="dia" id="estilo-ia"><h2>Estilo do Manual (regenerações) <small>desde ${dataCurta(re.desde)} (${diasEstilo} dias) · "Salvou com problema" = a 2ª tentativa não melhorou, o Manual segue do mesmo jeito</small></h2>
      ${re.erro ? `<p class="aviso">${esc(re.erro)}</p>` : ''}${corpoE}</section>`;
    } catch (err) {
      estiloHtml = `<section class="dia"><h2>Estilo do Manual (regenerações)</h2><p class="aviso">${esc(err.message)}</p></section>`;
    }
  }

  // Direct nos comentários (migração 0041): quantos saíram e quantos falharam
  // (instagram_manage_messages, 7 dias do comentário etc.) — nunca derruba a
  // resposta pública, que sempre sai primeiro. Mostrado dentro de blocoComentarios().
  let diretas = null;
  if (supabase && searchParams.get('direct') !== '0') {
    const diasDireto = Math.min(90, Math.max(1, Number(searchParams.get('diasdirect')) || 14));
    diretas = { dias: diasDireto, ...(await contadorDiretas({ supabase, dias: diasDireto }).catch((err) => ({ erro: err.message }))) };
  }

  // "Por dentro do seu mapa" (domingo): o item da semana, a página pra assistir
  // e a legenda com a contagem real de mapas (mostrado mesmo com a chave desligada)
  const mapasDoDia = new Map();
  const domingos = dias.filter((d) => formatoDoReel(d.data, { mapa: true }) === 'mapa');
  if (domingos.length) {
    const mapasFeitos = supabase ? await contarMapasFeitos(supabase) : null;
    for (const d of domingos) {
      const item = supabase ? await itemDoMapaDoDia(supabase, d.data) : escolherItemDoMapa(d.data);
      const codigo = codigoDoItem(item);
      const q = new URLSearchParams();
      if (d.indice != null) q.set('i', String(d.indice));
      if (d.versao) q.set('v', d.versao);
      q.set('n', '3');
      q.set('m', codigo);
      q.set('t', assinarImagem({ data: d.data, formato: 'reels-mapa', indice: d.indice, v: d.versao || '', visual: codigo }, segredo));
      mapasDoDia.set(d.data, { codigo, mapasFeitos, link: `/social/reels/${d.data}?${q.toString()}`, legenda: montarLegenda(legendaMapa(roteiroMapa(d.data, item), { mapasFeitos })) });
    }
  }

  const blocos = dias.map((d) => {
    const m = mapasDoDia.get(d.data);
    const e = energiaDoDia(d.data, d.conteudo.story);
    const c = d.conteudo;
    const telas = c.telas.map((_, k) => `<img src="${img(d, `c${k + 1}`)}" width="288" height="360" alt="Tela ${k + 1}" loading="lazy">`).join('');
    const quadros = ['r1', 'r2', 'r3'].map((r) => `<div class="quadro"><img src="${img(d, 'ceu')}" width="180" height="320" alt="" loading="lazy"><img class="sobre" src="${img(d, r)}" width="180" height="320" alt="" loading="lazy"></div>`).join('');
    const rev = textoRevisao(d.revisao?.revisao);
    // SOCIAL_TRILHAS manda; vazia, o GitHub usa a do repositório (o Creatomate sai mudo)
    const urlTrilha = trilhaDoDia(d.data);
    const trilha = urlTrilha ? urlTrilha.split('/').pop() : motor === 'creatomate' ? null : `${itemDoDia(d.data, TRILHAS_DO_REPOSITORIO)} (do repositório)`;
    return `
    <section class="dia" id="d-${d.data}">
      <h2>${DIAS[diaDaSemana(d.data)]} ${dataCurta(d.data)} · ${esc(TEMAS[d.tema].rotulo)} <small>Reels: ${esc(formatoDoReels(d))} · ${esc(d.dados.item)}${d.dados.posicao ? ` · item ${d.dados.posicao} de ${d.dados.total}` : ''} · texto: ${esc(d.fonte)}${rev ? ` · ${esc(rev)}` : ''}${d.aprovacao?.aprovado ? ' · TikTok: aprovado pra Direct Post' : ''}</small></h2>
      ${m ? `<h3>Reels: Por dentro do seu mapa · 15s, sem voz, perfil fictício ${mapaLigado() ? '(ligado)' : '(desligado: SOCIAL_REELS_MAPA; sai o formato de sempre)'}</h3>
      <p><a href="${esc(m.link)}" target="_blank" rel="noreferrer">Assistir o vídeo</a> (a mesma página que o GitHub filma) · item da semana: ${esc(m.codigo)} · mapas feitos: ${m.mapasFeitos == null ? 'contagem indisponível (a legenda sai sem o número)' : m.mapasFeitos}</p>
      <pre>${esc(m.legenda)}</pre>` : ''}
      <h3>Carrossel (Instagram + TikTok)</h3>
      <div class="fila">${telas}</div>
      <div class="artes">
        <figure><img src="${img(d, 'story')}" width="270" height="480" alt="Story" loading="lazy"><figcaption>Story · Instagram</figcaption></figure>
        <figure><div class="fila reels">${quadros}</div><figcaption><a href="${animacao(d)}" target="_blank" rel="noreferrer">Ver a animação</a> · Reels (9s) ${reelsLigado ? `via ${NOME_MOTOR[motor]}` : '· desligado (SOCIAL_REELS)'}: céu com zoom lento; gancho 0–4s, virada 4,6–7s, chamada 7,3–9s · trilha: ${trilha ? esc(trilha) : 'nenhuma (SOCIAL_TRILHAS)'}</figcaption></figure>
        <div class="textos">
          <h3>Legenda (carrossel e Reels de 9s)</h3>
          <pre>${esc(montarLegenda(c.legenda, { respostas: chaveLigada(process.env.SOCIAL_RESPOSTAS) }))}</pre>
          <h3>Story</h3>
          <pre>${esc([e.titulo, e.frase, ...e.linhas.map((l) => `${l.rotulo}: ${l.valor} — ${l.nota}`)].join('\n'))}</pre>
        </div>
      </div>
      ${blocoFrase(d)}
      ${blocoInterativo(d)}
      ${blocoRemotion(d)}
      ${blocoNarrado(d)}
    </section>`;
  }).join('');

  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">
<title>Prévia dos posts</title>
<style>
  :root { color-scheme: dark; }
  body { margin: 0; background: #07040d; color: #f3e9da; font: 15px/1.5 system-ui, sans-serif; }
  main { max-width: 1280px; margin: 0 auto; padding: 24px 16px 80px; }
  h1 { font-weight: 400; font-size: 28px; margin: 0 0 6px; color: #f2c77b; }
  .meta { color: #b9a9c9; margin: 0 0 4px; font-size: 14px; }
  .aviso { color: #ffdca0; border: 1px solid rgba(242,199,123,.3); padding: 10px 12px; border-radius: 10px; }
  .dia { border-top: 1px solid rgba(242,199,123,.2); padding: 22px 0; }
  h2 { font-weight: 400; font-size: 22px; margin: 0 0 14px; }
  h2 small { display: block; color: #b9a9c9; font-size: 13px; letter-spacing: .04em; }
  h3 { font-size: 12px; letter-spacing: .12em; text-transform: uppercase; color: #f2c77b; margin: 0 0 8px; font-weight: 500; }
  .fila { display: flex; gap: 10px; overflow-x: auto; padding-bottom: 8px; margin-bottom: 14px; }
  .fila img { flex: 0 0 auto; border-radius: 8px; background: #140c22; }
  .quadro { position: relative; flex: 0 0 auto; width: 180px; height: 320px; }
  .quadro img { position: absolute; inset: 0; border-radius: 8px; }
  .quadro .sobre { background: transparent; }
  .artes { display: flex; flex-wrap: wrap; gap: 18px; align-items: flex-start; }
  figure { margin: 0; } figure > img { display: block; border-radius: 8px; max-width: 100%; height: auto; background: #140c22; }
  figcaption { color: #b9a9c9; font-size: 12px; margin-top: 6px; max-width: 560px; }
  figcaption a { color: #f2c77b; }
  .textos { flex: 1 1 320px; min-width: 0; }
  pre { white-space: pre-wrap; word-break: break-word; background: rgba(255,255,255,.04); padding: 12px; border-radius: 8px; margin: 0 0 16px; font: 13px/1.5 ui-monospace, monospace; }
  table { border-collapse: collapse; width: 100%; font-size: 14px; }
  td, th { text-align: left; vertical-align: top; padding: 8px 10px; border-bottom: 1px solid rgba(242,199,123,.15); }
  th { color: #f2c77b; font-weight: 500; font-size: 12px; letter-spacing: .1em; text-transform: uppercase; }
  .narrado { margin-top: 18px; padding-top: 16px; border-top: 1px dashed rgba(242,199,123,.25); }
  .narrado p { margin: 0 0 10px; }
  .narrado .rot { margin: 12px 0 4px; font-size: 11px; letter-spacing: .12em; text-transform: uppercase; color: #b9a9c9; }
  .narrado a { color: #f2c77b; }
  .ganchos { margin: 0 0 10px; padding-left: 20px; }
  .interativo ol { margin: 0 0 10px; padding-left: 20px; }
  .interativo small { color: #b9a9c9; }
  .ganchos li { margin: 2px 0; color: #b9a9c9; }
  .ganchos li.escolhido { color: #f3e9da; }
  .ganchos small { color: #f2c77b; }
  audio { width: 100%; max-width: 420px; margin-bottom: 8px; }
  td small { color: #b9a9c9; } tr.total td { color: #f2c77b; border-top: 1px solid rgba(242,199,123,.4); }
  code { font: 13px ui-monospace, monospace; color: #f2c77b; }
</style></head><body><main>
<h1>Prévia dos posts automáticos</h1>
<p class="meta">${dataCurta(dias[0].data)} a ${dataCurta(dias[dias.length - 1].data)} · nada aqui é postado.</p>
<p class="meta">Automação: ${redes.length ? `ligada (${redes.join(' + ')})` : 'desligada (SOCIAL_AUTOMACAO)'} · Reels: ${reelsLigado ? `ligado (${NOME_MOTOR[motor]})` : 'desligado'} · Instagram: ${process.env.INSTAGRAM_ACCESS_TOKEN && process.env.INSTAGRAM_USER_ID ? `configurado (${modoInstagram() === 'facebook' ? 'graph.facebook.com' : 'graph.instagram.com'})` : 'falta token/ID'} · TikTok: ${chaveLigada(process.env.TIKTOK_DIRECT_POST) ? 'Direct Post nos dias aprovados, rascunho nos outros' : 'rascunhos'}</p>
<p class="meta">Frase do dia: ${fraseLigada() ? `ligada (SOCIAL_FRASE_DO_DIA=on): Story às ${HORA_STORY_FRASE}h todo dia e o Reel da sexta` : 'desligada (SOCIAL_FRASE_DO_DIA)'} · ${verificadas.length} de ${FRASES.length} frases verificadas (${verificadas.filter(ehDominioPublico).length} em domínio público)</p>
<p class="meta">Reels narrado: ${narradoLigado() ? 'ligado (SOCIAL_REELS_NARRADO=on)' : 'desligado (SOCIAL_REELS_NARRADO); o Reels sai no card de 9s'} · ElevenLabs: ${narracaoConfigurada() ? 'configurado' : 'falta ELEVENLABS_API_KEY/ELEVENLABS_VOICE_ID'} · uso do mês: ${uso == null ? '? (migração 0028)' : `${uso.toLocaleString('pt-BR')} de ${limiteMensal().toLocaleString('pt-BR')} caracteres`}</p>
${avisos.map((a) => `<p class="aviso">${esc(a)}</p>`).join('')}
${rodizio}
${funil}
${funilQuizHtml}
${estiloHtml}
${desempenho}
${blocoComentarios(diretas)}
${blocos}
</main></body></html>`;

  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
}

// Tema dos próximos 6 dias de Remotion: série Ano Pessoal 2027 até 20/01, depois número e signo alternando.
function temasDoRemotionHtml(inicio) {
  const itens = [];
  for (let k = 0; itens.length < 6 && k < 60; k++) {
    const d = new Date(Date.parse(`${inicio}T12:00:00Z`) + k * 86400000).toISOString().slice(0, 10);
    if (!DIAS_REMOTION.includes(new Date(`${d}T12:00:00Z`).getUTCDay())) continue;
    const t = temaDoRemotion(d, DIAS_REMOTION);
    const rotulo = t.tipo === 'ano_pessoal' ? `Ano Pessoal ${t.ano} (série 2027)` : t.tipo === 'numero' ? 'número de vida' : t.tipo === 'signo' ? 'signo' : 'tema do narrado';
    itens.push(`${d.slice(8, 10)}/${d.slice(5, 7)}: ${rotulo}`);
  }
  return `<p class="meta">Tema do Remotion nos próximos dias dele: ${itens.join(' · ')}</p>`;
}
