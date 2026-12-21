import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { precoManualComSequencia } from "@/lib/sequenciaMapa";

export const runtime = "nodejs";

// Endpoint leve só pra saber se esta análise recebeu o e-mail do dia 6 da
// sequência de quem fez o mapa e não comprou e ainda está dentro das 48h do
// preço reaberto de R$27 — usado por /resultado/[id] pra mostrar o preço e a
// contagem certos, sem a página precisar ler analises.sequencia_d6_email_em
// direto (mesmo cálculo dos 3 checkouts: criar-checkout-mp, criar-checkout e
// pix-manual, via precoManualComSequencia, pra nunca mostrar um preço
// diferente do cobrado). Nenhum dado pessoal; sem o e-mail, fora das 48h ou
// sem a migração 0050, { sequencia: null }.
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "id é obrigatório" }, { status: 400 });

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !supabaseKey) return NextResponse.json({ sequencia: null });

    const supabase = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });
    const { data, error } = await supabase.from("analises").select("id, created_at, sequencia_d6_email_em").eq("id", id).maybeSingle();
    if (error || !data) return NextResponse.json({ sequencia: null });

    const { preco, ativa, expiraEm } = precoManualComSequencia(data);
    if (!ativa) return NextResponse.json({ sequencia: null });
    return NextResponse.json({ sequencia: { preco, expiraEm } });
  } catch (error) {
    // Falha aqui não pode travar a página — só não mostra o preço reaberto
    // (o checkout de verdade recalcula tudo de novo, de forma independente).
    console.error("❌ Erro ao buscar sequência da análise:", error);
    return NextResponse.json({ sequencia: null });
  }
}
