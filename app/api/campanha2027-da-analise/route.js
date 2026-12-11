import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { precoManualComCampanha2027 } from "@/lib/campanha2027Email";

export const runtime = "nodejs";

// Endpoint leve só pra saber se esta análise recebeu o e-mail da campanha
// "Comece 2027 com o seu Manual" e ainda está dentro das 72h do preço
// especial de R$27 — usado por /resultado/[id] pra mostrar o preço e a
// contagem certos, sem a página precisar ler analises.campanha2027_email_em
// direto (mesmo cálculo dos 3 checkouts: criar-checkout-mp, criar-checkout
// e pix-manual, via precoManualComCampanha2027, pra nunca mostrar um preço
// diferente do cobrado). Nenhum dado pessoal; sem o e-mail, fora das 72h ou
// sem a migração 0042, { campanha2027: null }.
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "id é obrigatório" }, { status: 400 });

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !supabaseKey) return NextResponse.json({ campanha2027: null });

    const supabase = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });
    const { data, error } = await supabase.from("analises").select("id, created_at, campanha2027_email_em").eq("id", id).maybeSingle();
    if (error || !data) return NextResponse.json({ campanha2027: null });

    const { preco, ativa, expiraEm } = precoManualComCampanha2027(data);
    if (!ativa) return NextResponse.json({ campanha2027: null });
    return NextResponse.json({ campanha2027: { preco, expiraEm } });
  } catch (error) {
    // Falha aqui não pode travar a página — só não mostra o preço especial
    // (o checkout de verdade recalcula tudo de novo, de forma independente).
    console.error("❌ Erro ao buscar campanha2027 da análise:", error);
    return NextResponse.json({ campanha2027: null });
  }
}
