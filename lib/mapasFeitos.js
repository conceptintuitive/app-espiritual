// lib/mapasFeitos.js — quantos mapas já foram feitos no site (prova social
// real). `contarMapasFeitos` é só servidor (precisa do Supabase com service
// role), usada pelo /api/stats (home e oferta do /resultado) e pela legenda
// do Reels "Por dentro do seu mapa" (lib/socialServidor.js reexporta).
// `textoMapasFeitos` é pura e client-safe: fonte única do texto "Mais de N
// mapas feitos" (dez/2026, antes a home e o /resultado arredondavam e
// formatavam cada um do seu jeito — home na centena, "mapas feitos";
// resultado na dezena a partir de 15, "mapas feitos por aqui"). A home
// reexporta como `textoMapasHome` (lib/homeTextos.js) pra não quebrar quem
// já importa de lá.
import { isTestEmail } from './testEmails.js';

/**
 * Mapas feitos no site (linhas de `analises`), sem compra de teste
 * (origem='teste') nem quiz de e-mail de TEST_EMAILS. null se a contagem
 * falhar: quem mostra esconde a frase (nunca um número inventado).
 */
export async function contarMapasFeitos(supabase) {
  try {
    const { count, error } = await supabase.from('analises').select('id', { count: 'exact', head: true }).or('origem.is.null,origem.neq.teste');
    if (error || typeof count !== 'number') return null;
    const testes = (process.env.TEST_EMAILS || '').split(',').map((e) => e.trim()).filter(Boolean);
    if (!testes.length) return count;
    const { data: deTeste } = await supabase.from('analises').select('email').in('email', testes).or('origem.is.null,origem.neq.teste');
    return count - (deTeste || []).filter((r) => isTestEmail(r.email)).length;
  } catch {
    return null;
  }
}

/** "Mais de 1.700 mapas feitos" (arredondado pra baixo na centena; < 100 ou sem número, null — nunca um número inventado). */
export function textoMapasFeitos(total) {
  if (typeof total !== 'number' || !Number.isFinite(total) || total < 100) return null;
  return `Mais de ${(Math.floor(total / 100) * 100).toLocaleString('pt-BR')} mapas feitos`;
}
