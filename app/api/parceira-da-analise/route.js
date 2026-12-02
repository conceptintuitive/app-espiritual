import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { precoManualComParceira } from "@/lib/parceiras";

export const runtime = "nodejs";

// Endpoint leve só pra saber se uma análise veio de um link de parceira e
// ainda está dentro dos 7 dias do preço especial — usado por /resultado/[id]
// pra mostrar "preço especial da <nome>" e o preço certo, sem a página
// precisar ler analises.atribuicao direto (o mesmo cálculo de
// app/api/criar-checkout-mp, app/api/criar-checkout e app/api/pix-manual,
// pra nunca mostrar um preço diferente do cobrado). Nenhum dado pessoal;
// sem parceira, fora da janela de 7 dias ou sem a migração 0037, { parceira: null }.
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "id é obrigatório" }, { status: 400 });

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !supabaseKey) return NextResponse.json({ parceira: null });

    const supabase = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });
    const { data, error } = await supabase.from("analises").select("id, created_at").eq("id", id).maybeSingle();
    if (error || !data) return NextResponse.json({ parceira: null });

    const { preco, parceira } = await precoManualComParceira(supabase, data);
    if (!parceira) return NextResponse.json({ parceira: null });
    return NextResponse.json({ parceira: { nome: parceira.nome, preco } });
  } catch (error) {
    // Falha aqui não pode travar a página — só não mostra o preço especial
    // (o checkout de verdade recalcula tudo de novo, de forma independente).
    console.error("❌ Erro ao buscar parceira da análise:", error);
    return NextResponse.json({ parceira: null });
  }
}
