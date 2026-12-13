// lib/seuAnoSecao.js — a seção "Seu <ano>" do Manual montada a partir do que
// foi salvo em analises.seu_ano_gerado (texto da IA + `meta` com os números).
// Leve de propósito: entra no pacote do /manual/[id] pelo lib/manualgenerator.js,
// sem levar o BaZi nem a numerologia (os cálculos ficam em lib/seuAno.js, só
// no servidor). Testado em tests/seuAno.test.js.

/**
 * Qual ano a seção cobre: comprou (ou abriu o Manual pela 1ª vez) até
 * setembro = o ano corrente; de outubro em diante = o ano seguinte. Sem
 * renovação automática: o texto gerado fica com o ano em que foi escrito.
 * @param {Date} [agora]
 */
export function anoAlvo(agora = new Date()) {
  const [ano, mes] = agora.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }).split('-').map(Number);
  return mes >= 10 ? ano + 1 : ano;
}

/** Rótulo do mês na seção: "Janeiro · Mês 9, fechamento". */
export function rotuloDoMes(m) {
  const titulo = String(m?.titulo || '').toLowerCase();
  return `${m?.nome || ''} · Mês ${m?.numero}${titulo ? `, ${titulo}` : ''}`;
}

const texto = (v) => (typeof v === 'string' ? v.trim() : '');

/**
 * Seção pronta pro /manual/[id] (tipo 'ano'), ou null se não há texto válido.
 * @param {string|object|null} raw  analises.seu_ano_gerado
 */
export function secaoSeuAno(raw) {
  if (!raw) return null;
  let d;
  try { d = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { return null; }
  const meta = d?.meta;
  if (!meta?.ano || !texto(d.ano) || !Array.isArray(d.meses) || !Array.isArray(meta.meses)) return null;
  const porMes = new Map(d.meses.map((m) => [Number(m?.mes), texto(m?.texto)]));
  const meses = meta.meses
    .map((m) => ({ rotulo: rotuloDoMes(m), texto: porMes.get(Number(m.mes)) || '' }))
    .filter((m) => m.texto);
  if (meses.length < 12) return null;
  return {
    type: 'ano',
    title: ` Seu ${meta.ano} `,
    ano: meta.ano,
    frase: texto(d.frase),
    blocos: [
      { titulo: `O ano: Ano Pessoal ${meta.anoPessoal} e ${meta.pilar}`, texto: texto(d.ano) },
      texto(d.mapa) ? { titulo: `Onde ${meta.oAnimal} toca o seu mapa`, texto: texto(d.mapa) } : null,
    ].filter(Boolean),
    meses,
    praticas: (Array.isArray(d.praticas) ? d.praticas : []).map(texto).filter(Boolean),
  };
}
