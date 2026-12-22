import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { indicacaoAtiva, precoManualComIndicacaoPorId } from "@/lib/indicacao";

export const runtime = "nodejs";

// Endpoint leve pra /resultado/[id] saber (1) se a indicação está ligada
// (INDICACAO=on — controla se mostra o bloco "Mande pra alguém e ganhe o seu
// Manual por R$17") e (2) se ESTA análise ainda está dentro dos 7 dias do
// preço especial por ter indicado alguém (mesmo cálculo dos 3 checkouts via
// lib/indicacao.js, pra nunca mostrar um preço diferente do cobrado).
// Desligada, migração 0051 ausente, ou qualquer erro: { ligada: false,
// indicacao: null } — a página só não mostra o bloco nem o preço especial.
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "id é obrigatório" }, { status: 400 });

    if (!indicacaoAtiva()) return NextResponse.json({ ligada: false, indicacao: null });

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !supabaseKey) return NextResponse.json({ ligada: false, indicacao: null });

    const supabase = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });
    const { data, error } = await supabase.from("analises").select("id, created_at").eq("id", id).maybeSingle();
    if (error || !data) return NextResponse.json({ ligada: true, indicacao: null });

    const { preco, ativa, expiraEm } = await precoManualComIndicacaoPorId(supabase, data);
    return NextResponse.json({ ligada: true, indicacao: ativa ? { preco, expiraEm } : null });
  } catch (error) {
    console.error("❌ Erro ao buscar indicação da análise:", error);
    return NextResponse.json({ ligada: false, indicacao: null });
  }
}
