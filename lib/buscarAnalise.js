// Lê a análise pela rota do servidor (/api/analise/[id]); o navegador não acessa mais o Supabase direto.
export async function buscarAnalise(id) {
  const res = await fetch(`/api/analise/${encodeURIComponent(id)}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(res.status === 404 ? 'Não encontrado' : 'Erro ao carregar');
  return res.json();
}
