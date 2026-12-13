// lib/seuAnoServidor.js — a seção "Seu <ano>" do Manual no servidor
// (app/api/gerar-manual-completo). Separado do lib/seuAno.js pra a coluna e o
// fuso ficarem fora do que é puro.

import { dadosDoAno, anoAlvo } from './seuAno.js';
import { fusoDaAnalise } from './manualCruzado.js';

/** Mesmo primeiro nome dos outros build*Ctx (lib/manualgenerator.js). */
function primeiroNome(nome) {
  return String(nome || '').trim().replace(/\s+/g, ' ').split(' ')[0] || 'Você';
}

/**
 * Contexto do gerarSeuAnoIA (lib/ia.js) a partir da linha da análise. O ano é
 * o de quando a seção é gerada (anoAlvo: até setembro o corrente, depois o
 * seguinte). Precisa de `fuso_iana`/`utc_offset_nascimento` na linha pro pilar
 * da hora (comCruzado já junta os dois); sem eles, Brasília.
 * @param {object} row
 * @param {Date} [agora]
 */
export function buildSeuAnoCtx(row, agora = new Date()) {
  const hora = typeof row?.hora_nascimento === 'string' && row.hora_nascimento ? row.hora_nascimento.slice(0, 5) : null;
  const lonNum = row?.longitude === null || row?.longitude === undefined || row?.longitude === '' ? null : Number(row.longitude);
  let dados = null;
  try {
    dados = dadosDoAno({
      dataNascimento: row?.data_nascimento,
      hora,
      tz: fusoDaAnalise(row),
      lon: Number.isFinite(lonNum) ? lonNum : null,
      ano: anoAlvo(agora),
    });
  } catch (err) {
    console.error('[seuAno] dados falharam:', err?.message || err);
  }
  return {
    firstName: primeiroNome(row?.nome),
    resumoAnterior: row?.__resumoAnterior || '',
    signo: row?.signo || '',
    numN: row?.numero_vida ?? null,
    objetivo: row?.objetivo_principal || '',
    relacaoStatus: row?.relacao_status || '',
    trabalhoStatus: row?.trabalho_status || '',
    dados,
  };
}

/**
 * A seção ainda falta? Consulta separada: sem a migração 0044 a coluna não
 * existe, o select dá erro e a seção simplesmente não é gerada.
 * @param {import('@supabase/supabase-js').SupabaseClient} supabase
 * @param {string} id
 */
export async function seuAnoPendente(supabase, id) {
  try {
    const { data, error } = await supabase.from('analises').select('seu_ano_gerado').eq('id', id).maybeSingle();
    if (error) return false;
    return !data?.seu_ano_gerado;
  } catch {
    return false;
  }
}
