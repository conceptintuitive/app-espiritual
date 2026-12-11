// lib/manualEstiloServidor.js — só servidor. Lê o log de regenerações por
// estilo do Manual (migração 0040, gravado por lib/ia.js chamarClaude) pra
// prévia. Regra pura (o resumo) em lib/manualEstilo.js.
import { diaBrasilia } from './quizEtapas.js';
import { resumoEstiloIA } from './manualEstilo.js';

const somarDias = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

/** Resumo das regenerações por estilo dos últimos `dias` dias (contando hoje). */
export async function regeneracoesEstilo({ supabase, dias = 14, hoje = diaBrasilia() }) {
  const desde = somarDias(hoje, -(dias - 1));
  const { data, error } = await supabase
    .from('ia_estilo_regeneracoes')
    .select('secao, resolvido')
    .gte('criado_em', `${desde}T00:00:00Z`)
    .limit(5000);
  if (error) return { ...resumoEstiloIA([]), desde, erro: `${error.message} (migração 0040?)` };
  return { ...resumoEstiloIA(data), desde };
}
