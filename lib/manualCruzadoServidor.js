// lib/manualCruzadoServidor.js — os outros sistemas da análise pras perguntas
// da IA do Manual (gerar-analise, gerar-manual-completo, webhook-mp).
//
// Só servidor: leva o Human Design (efeméride de precisão). O fuso é o mesmo
// da seção "O que os seus sistemas repetem" no browser (fusoDaAnalise), pra o
// texto da IA e a seção nunca discordarem do anjo ou do Kin.
// Best effort: qualquer erro devolve null e as seções saem como antes.

import { dadosCruzados, fusoDaAnalise } from './manualCruzado.js';
import { calcularHumanDesign } from './humanDesign.js';
import { offsetSalvo, buscarOffsetNascimento } from './sky.js';
import { astroNatal } from './astroNatal.js';
import { focosDaSecao } from './manualCruzadoFoco.js';

/**
 * @param {{ data_nascimento?: string, hora_nascimento?: string|null, longitude?: number|string|null,
 *   fuso_iana?: string|null, utc_offset_nascimento?: number|string|null }} row
 */
export function cruzadoDaLinha(row) {
  try {
    const data = row?.data_nascimento;
    if (!data) return null;
    const hora = typeof row.hora_nascimento === 'string' && row.hora_nascimento ? row.hora_nascimento.slice(0, 5) : null;
    const lon = row.longitude === null || row.longitude === undefined || row.longitude === '' ? null : Number(row.longitude);
    // Mesmo offset do /human-design/[id] e dos Complementos do Manual.
    const hd = hora ? calcularHumanDesign(data, hora, offsetSalvo(row) ?? -3) : null;
    const d = dadosCruzados({ dataNascimento: data, hora, tz: fusoDaAnalise(row), lon: Number.isFinite(lon) ? lon : null, hd });
    if (!d) return null;
    // Linhas a mais do Amor e do Dinheiro (lib/manualCruzadoFoco.js). Erro aqui
    // não derruba o resto do bloco.
    try {
      const ano = row.ano_pessoal === null || row.ano_pessoal === undefined || row.ano_pessoal === '' ? null : Number(row.ano_pessoal);
      d.focos = focosDaSecao(d, { dataNascimento: data, anoPessoal: Number.isFinite(ano) ? ano : null });
    } catch (err) {
      console.error('[manualCruzadoFoco] falhou:', err?.message || err);
    }
    return d;
  } catch (err) {
    console.error('[manualCruzado] falhou:', err?.message || err);
    return null;
  }
}

/**
 * Júpiter, Saturno e os aspectos do mapa natal (lib/astroNatal.js) pra pergunta
 * das seções do Manual. Com hora, o mesmo offset do Human Design; sem hora, só
 * o que vale pro dia inteiro. Best effort: erro = null e as seções saem como antes.
 * @param {{ data_nascimento?: string, hora_nascimento?: string|null, utc_offset_nascimento?: number|string|null }} row
 */
export function astroDaLinha(row) {
  try {
    const data = row?.data_nascimento;
    if (!data) return null;
    const hora = typeof row.hora_nascimento === 'string' && row.hora_nascimento ? row.hora_nascimento.slice(0, 5) : null;
    return astroNatal({ dataNascimento: data, hora, utcOffset: hora ? (offsetSalvo(row) ?? -3) : null });
  } catch (err) {
    console.error('[astroNatal] falhou:', err?.message || err);
    return null;
  }
}

/**
 * A linha com `__cruzado`, `__astro` (e `fuso_iana`/`utc_offset_nascimento`) pros build*Ctx. Busca o offset e o fuso em consulta
 * separada (as colunas das migrações 0015/0016 podem faltar).
 * @param {import('@supabase/supabase-js').SupabaseClient} supabase
 * @param {string} id
 * @param {object} row
 */
export async function comCruzado(supabase, id, row) {
  let extra = {};
  try {
    const utc = await buscarOffsetNascimento(supabase, id);
    extra.utc_offset_nascimento = utc;
    const { data, error } = await supabase.from('analises').select('fuso_iana').eq('id', id).maybeSingle();
    if (!error && data?.fuso_iana) extra.fuso_iana = data.fuso_iana;
  } catch {}
  const linha = { ...row, ...extra };
  // Devolve também o fuso e o offset: a seção "Seu <ano>" (lib/seuAnoServidor.js)
  // usa o mesmo fuso pro pilar da hora do BaZi. Os outros build*Ctx ignoram.
  return { ...linha, __cruzado: cruzadoDaLinha(linha), __astro: astroDaLinha(linha) };
}
