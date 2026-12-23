import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { calcularPlanetas, calcularAscendente, calcularSignoSolar, calcularAnoPessoal, calcularNumeroAlma, calcularNumeroExpressao, calcularNumeroVida } from '@/lib/calculos';
import { gerarPreviewIA, gerarDiagnosticoIA, gerarAmorIA, gerarArquetiposIA, gerarPlano7IA, gerarInterpretacaoTarotIA } from '@/lib/ia';
import { buildDiagnosticoCtx, buildAmorCtx, buildArquetiposCtx, buildPlano7Ctx } from '@/lib/manualgenerator';
import { cruzadoDaLinha, astroDaLinha } from '@/lib/manualCruzadoServidor';
import { sortearCarta } from '@/lib/tarot';
import { NOMES_EXEMPLO, SOBRENOMES_EXEMPLO, QUIZ_AREAS } from '@/lib/reelsMapa';

export const runtime = 'nodejs';
export const maxDuration = 300;

// Setup ÚNICO do Reels "Mapa ao vivo" (lib/reelsMapaVivo.js,
// SOCIAL_REELS_MAPA_VIVO=on) — gera os 8 perfis de teste fixos que a
// gravação (scripts/reels/gravar-mapa-vivo.mjs) alterna pra nunca repetir o
// mesmo vídeo, e grava os ids em `social_reels_mapa_vivo_perfis` (migração
// 0054). Rota admin em vez de script local (dez/2026, a pedido da Bianca):
// roda direto no site, que já tem as credenciais de produção — ela não
// precisa ter NEXT_PUBLIC_SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY/
// ANTHROPIC_API_KEY no próprio computador.
//
//   GET /api/admin/gerar-perfis-mapa-vivo?secret=...            → prévia (não escreve nada)
//   GET /api/admin/gerar-perfis-mapa-vivo?secret=...&apply=1     → gera de verdade
//
// Idempotente: se a tabela já tiver os 8 ids, devolve eles sem criar mais
// nada, mesmo com &apply=1 — rodar de novo por engano nunca duplica.
// Protegida por CRON_SECRET (já existe na Vercel, reaproveitada aqui — não
// é um cron, mas é o mesmo tipo de acesso: só quem tem o secret).
//
// Por perfil: insere 1 linha em `analises` (nome/data/hora/cidade/objetivo
// variados, e-mail @exemplo.com — domínio reservado RFC 2606, nunca entrega
// de verdade), calcula os campos como lib/calculos.js calcula (sem passar
// pela rota /api/gerar-analise — de propósito, pra NÃO disparar Lead da
// Meta/GA4, telefone, atribuição nem nenhum side-effect de marketing) e
// gera as 6 seções de IA iniciais (as mesmas do after() de
// app/api/gerar-analise/route.js: preview, diagnóstico, amor, arquétipos,
// plano de 7 dias, interpretação da carta — custo de IA único e aceitável).
// `origem='teste'` (fora de contarMapasFeitos) e `unsubscribed=true` (nunca
// entra em nenhum cron de e-mail).
//
// Fuso simplificado pra Ascendente (dez/2026): todos os 8 perfis usam
// 'America/Sao_Paulo' (UTC-3 atual, sem horário de verão desde 2019) mesmo
// Belém/PA tecnicamente sendo America/Belem — os dois têm o mesmo offset
// hoje, e são datas de exemplo, não de cliente real; simplificação
// deliberada pra não precisar do lookup de município por IBGE aqui.

const TABELA_PERFIS = 'social_reels_mapa_vivo_perfis';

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
const PERFIS = [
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

async function gerarUmPerfil(supabase, p, k) {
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

  const { data: inserida, error } = await supabase.from('analises').insert(dadosInsert).select('id').single();
  if (error) throw new Error(`insert falhou: ${error.message}`);
  const analiseId = inserida.id;
  const rowCtx = { ...dadosInsert, id: analiseId };
  rowCtx.__cruzado = cruzadoDaLinha({ ...rowCtx, fuso_iana: 'America/Sao_Paulo', utc_offset_nascimento: utcOffset });
  rowCtx.__astro = astroDaLinha({ ...rowCtx, utc_offset_nascimento: utcOffset });

  const [previewR, diagnosticoR, amorR, arquetiposR, plano7R, tarotR] = await Promise.allSettled([
    gerarPreviewIA({ signo, signoLua: planetas?.signoLua ?? null, signoVenus: planetas?.signoVenus ?? null, signoMarte: planetas?.signoMarte ?? null, numN: numeroVida }),
    gerarDiagnosticoIA(buildDiagnosticoCtx(rowCtx)),
    gerarAmorIA(buildAmorCtx(rowCtx)),
    gerarArquetiposIA(buildArquetiposCtx(rowCtx)),
    gerarPlano7IA(buildPlano7Ctx(rowCtx)),
    gerarInterpretacaoTarotIA({ carta: cartaSorteada, invertida: cartaSorteada.invertida, signo, numN: numeroVida, objetivo: area, firstName: nome.split(' ')[0] }),
  ]);
  const extras = {};
  if (previewR.status === 'fulfilled' && previewR.value) extras.preview_gerado = previewR.value;
  if (diagnosticoR.status === 'fulfilled' && diagnosticoR.value) extras.diagnostico_gerado = JSON.stringify(diagnosticoR.value);
  if (amorR.status === 'fulfilled' && amorR.value) extras.amor_gerado = JSON.stringify(amorR.value);
  if (arquetiposR.status === 'fulfilled' && arquetiposR.value) extras.arquetipos_gerado = JSON.stringify(arquetiposR.value);
  if (plano7R.status === 'fulfilled' && plano7R.value) extras.plano7_gerado = JSON.stringify(plano7R.value);
  if (tarotR.status === 'fulfilled' && tarotR.value) extras.carta_tarot_interpretacao = JSON.stringify(tarotR.value);
  if (Object.keys(extras).length) {
    const { error: eUp } = await supabase.from('analises').update(extras).eq('id', analiseId);
    if (eUp) console.error(`⚠️ perfil ${k + 1}: falhou salvar as seções de IA: ${eUp.message}`);
  }
  return { id: analiseId, nome, data: p.data, hora: p.hora, cidade: p.cidade, signo, numeroVida, secoesGeradas: Object.keys(extras) };
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const secret = searchParams.get('secret');
  const apply = searchParams.get('apply') === '1';

  if (!process.env.CRON_SECRET || secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

  const { data: existentes, error: eSel } = await supabase.from(TABELA_PERFIS).select('analise_id');
  if (eSel) {
    return NextResponse.json({ error: `tabela ${TABELA_PERFIS} indisponível (migração 0054 rodou?): ${eSel.message}` }, { status: 500 });
  }
  const idsExistentes = (existentes || []).map((r) => r.analise_id).filter(Boolean);

  // Idempotente: já tem os 8 (ou mais, por segurança) — devolve sem criar nada,
  // mesmo com &apply=1. Rodar de novo por engano nunca duplica.
  if (idsExistentes.length >= PERFIS.length) {
    return NextResponse.json({ apply, ja_existia: true, total: idsExistentes.length, ids: idsExistentes });
  }

  if (!apply) {
    return NextResponse.json({
      apply: false,
      ja_existia: false,
      existentes: idsExistentes.length,
      faltam: PERFIS.length - idsExistentes.length,
      mensagem: `Prévia: ${idsExistentes.length}/${PERFIS.length} perfis já existem. Chame com &apply=1 pra gerar o resto. Isso insere em \`analises\` e chama a Anthropic de verdade (custo de IA único).`,
    });
  }

  // Só gera os que faltam (defensivo: nunca deveria faltar menos de 8 sem já
  // ter batido no `idsExistentes.length >= PERFIS.length` acima, mas evita
  // duplicar se a tabela ficou num estado parcial por algum motivo).
  const faltam = PERFIS.slice(idsExistentes.length);
  const gerados = [];
  const erros = [];
  for (let k = 0; k < faltam.length; k++) {
    const indiceReal = idsExistentes.length + k;
    try {
      const perfil = await gerarUmPerfil(supabase, faltam[k], indiceReal);
      gerados.push(perfil);
    } catch (err) {
      erros.push({ perfil: indiceReal + 1, erro: String(err?.message || err) });
    }
  }

  if (gerados.length) {
    const { error: eIns } = await supabase.from(TABELA_PERFIS).insert(gerados.map((g) => ({ analise_id: g.id })));
    if (eIns) erros.push({ erro: `falhou gravar os ids em ${TABELA_PERFIS}: ${eIns.message}` });
  }

  const todosIds = [...idsExistentes, ...gerados.map((g) => g.id)];
  return NextResponse.json({ apply: true, criados: gerados.length, erros, total: todosIds.length, ids: todosIds, perfis: gerados });
}
