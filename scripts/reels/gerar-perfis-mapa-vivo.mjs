/**
 * Setup ÚNICO do Reels "Mapa ao vivo" (lib/reelsMapaVivo.js,
 * SOCIAL_REELS_MAPA_VIVO=on) — gera os 8 perfis de teste fixos que a
 * gravação (scripts/reels/gravar-mapa-vivo.mjs) alterna pra nunca repetir o
 * mesmo vídeo. NÃO faz parte do pipeline automático: roda manualmente, 1 vez
 * (ou de novo só se quiser trocar o conjunto de perfis).
 *
 * O que faz, por perfil: insere 1 linha em `analises` (nome/data/hora/cidade/
 * objetivo variados, e-mail @exemplo.com — domínio reservado RFC 2606, nunca
 * entrega de verdade), calcula os campos como lib/calculos.js calcula (sem
 * passar pela rota /api/gerar-analise — de propósito, pra NÃO disparar Lead
 * da Meta/GA4, telefone, atribuição nem nenhum side-effect de marketing) e
 * gera as 6 seções de IA iniciais (as mesmas do after() de
 * app/api/gerar-analise/route.js: preview, diagnóstico, amor, arquétipos,
 * plano de 7 dias, interpretação da carta — custo de IA único e aceitável).
 * `origem='teste'` (fora de contarMapasFeitos) e `unsubscribed=true` (nunca
 * entra em nenhum cron de e-mail — lembretes, sequência, cortesia; é
 * reforço: nenhum desses 8 e-mails é de verdade, então a entrega falharia
 * igual, mas assim nem tenta).
 *
 * Uso (precisa de NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY e
 * ANTHROPIC_API_KEY reais no .env.local ou no ambiente — PRODUÇÃO, porque é
 * de lá que o Reels vai ler):
 *   node scripts/reels/gerar-perfis-mapa-vivo.mjs
 *
 * No final, imprime os 8 ids — cole todos, separados por vírgula, na env var
 * SOCIAL_REELS_MAPA_VIVO_IDS (Vercel) antes de ligar a flag
 * SOCIAL_REELS_MAPA_VIVO.
 *
 * Fuso simplificado pra Ascendente (dez/2026): todos os 8 perfis usam
 * 'America/Sao_Paulo' (UTC-3 atual, sem horário de verão desde 2019) mesmo
 * Belém/PA tecnicamente sendo America/Belem — os dois têm o mesmo offset
 * hoje, e são datas de exemplo, não de cliente real; simplificação
 * deliberada pra não precisar do lookup de município por IBGE aqui.
 */

import { readFileSync } from 'fs';
import { resolve } from 'path';

const envPath = resolve(process.cwd(), '.env.local');
try {
  const lines = readFileSync(envPath, 'utf8').split('\n');
  for (const line of lines) {
    const [k, ...rest] = line.split('=');
    if (k && rest.length && !process.env[k.trim()]) process.env[k.trim()] = rest.join('=').trim();
  }
} catch {
  console.warn('⚠️  .env.local não encontrado — seguindo só com as variáveis já no ambiente');
}

for (const v of ['NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'ANTHROPIC_API_KEY']) {
  if (!process.env[v]) {
    console.error(`❌ ${v} não encontrada. Esse script precisa rodar com as credenciais de PRODUÇÃO (ver o cabeçalho do arquivo).`);
    process.exit(1);
  }
}

const { createClient } = await import('@supabase/supabase-js');
const { calcularPlanetas, calcularAscendente, calcularSignoSolar, calcularAnoPessoal, calcularNumeroAlma, calcularNumeroExpressao, calcularNumeroVida } = await import('../../lib/calculos.js');
const { gerarPreviewIA, gerarDiagnosticoIA, gerarAmorIA, gerarArquetiposIA, gerarPlano7IA, gerarInterpretacaoTarotIA } = await import('../../lib/ia.js');
const { buildDiagnosticoCtx, buildAmorCtx, buildArquetiposCtx, buildPlano7Ctx } = await import('../../lib/manualgenerator.js');
const { cruzadoDaLinha, astroDaLinha } = await import('../../lib/manualCruzadoServidor.js');
const { sortearCarta } = await import('../../lib/tarot.js');
const { NOMES_EXEMPLO, SOBRENOMES_EXEMPLO, QUIZ_AREAS } = await import('../../lib/reelsMapa.js');

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

// 8 perfis variados (datas escolhidas pra dar números/signos diferentes,
// conferido rodando lib/calculos.js de verdade antes de escrever aqui —
// nenhuma é de uma pessoa real). 4 com hora, 4 sem (variedade real do site).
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

const ids = [];
for (let k = 0; k < PERFIS.length; k++) {
  const p = PERFIS[k];
  const nome = `${NOMES_EXEMPLO[k % NOMES_EXEMPLO.length]} ${SOBRENOMES_EXEMPLO[k % SOBRENOMES_EXEMPLO.length]}`;
  const email = `mapavivo${k + 1}@exemplo.com`;
  const area = QUIZ_AREAS[k % QUIZ_AREAS.length];
  const temHora = !!p.hora;
  const utcOffset = temHora ? -3 : null; // America/Sao_Paulo, sem DST (ver nota do cabeçalho)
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

  console.log(`\n[${k + 1}/8] ${nome} · ${p.data} ${p.hora || '(sem hora)'} · ${p.cidade} → ${signo}, número ${numeroVida}`);
  const { data: inserida, error } = await supabase.from('analises').insert(dadosInsert).select('id').single();
  if (error) {
    console.error(`❌ falhou o insert: ${error.message}`);
    process.exit(1);
  }
  const analiseId = inserida.id;
  const rowCtx = { ...dadosInsert, id: analiseId };
  rowCtx.__cruzado = cruzadoDaLinha({ ...rowCtx, fuso_iana: 'America/Sao_Paulo', utc_offset_nascimento: utcOffset });
  rowCtx.__astro = astroDaLinha({ ...rowCtx, utc_offset_nascimento: utcOffset });

  console.log('  ⏳ gerando as 6 seções iniciais (Anthropic)...');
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
    if (eUp) console.error(`  ⚠️ falhou salvar as seções de IA: ${eUp.message}`);
    else console.log(`  ✅ salvo: ${Object.keys(extras).join(', ')}`);
  } else {
    console.warn('  ⚠️ nenhuma seção de IA saiu — confira ANTHROPIC_API_KEY');
  }

  ids.push(analiseId);
}

console.log('\n✅ Pronto. Cole esta linha inteira em SOCIAL_REELS_MAPA_VIVO_IDS (Vercel), e só depois ligue SOCIAL_REELS_MAPA_VIVO:\n');
console.log(ids.join(','));
