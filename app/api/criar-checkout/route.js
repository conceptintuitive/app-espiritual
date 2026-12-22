// app/api/criar-checkout/route.js
import { NextResponse } from "next/server";
import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";
import { precoManualComParceira } from "@/lib/parceiras";
import { precoManualComCampanha2027PorId } from "@/lib/campanha2027Email";
import { precoManualComSequenciaPorId } from "@/lib/sequenciaMapa";
import { precoManualComIndicacaoPorId } from "@/lib/indicacao";
import { salvarAtribuicao } from "@/lib/ga4";

export const runtime = "nodejs"; // força Node (Stripe não roda no Edge)

function getBaseUrl() {
  // 1) Preferido (você controla)
  if (process.env.NEXT_PUBLIC_BASE_URL) return process.env.NEXT_PUBLIC_BASE_URL;

  // 2) Vercel
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;

  // 3) Dev
  return "http://localhost:3000";
}

export async function POST(request) {
  try {
    // ✅ valida ENV AQUI DENTRO (não no topo)
    const stripeSecret = process.env.STRIPE_SECRET_KEY;
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!stripeSecret) {
      return NextResponse.json(
        { error: "Missing STRIPE_SECRET_KEY" },
        { status: 500 }
      );
    }
    if (!supabaseUrl) {
      return NextResponse.json(
        { error: "Missing NEXT_PUBLIC_SUPABASE_URL" },
        { status: 500 }
      );
    }
    if (!supabaseKey) {
      return NextResponse.json(
        { error: "Missing SUPABASE_SERVICE_ROLE_KEY" },
        { status: 500 }
      );
    }

    // ✅ cria clientes aqui dentro
    const stripe = new Stripe(stripeSecret, { apiVersion: "2023-10-16" });
    const supabase = createClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false },
    });

  // Único ponto do fluxo de pagamento onde a requisição vem direto do
  // navegador do cliente — o webhook (Stripe/MP chamando nosso servidor)
  // nunca tem esse contexto, então guardamos aqui pra usar depois no evento
  // Purchase da Meta Conversions API (client_ip_address/client_user_agent).
  const clientIp = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
  const userAgent = request.headers.get("user-agent") || null;

  const body = await request.json().catch(() => null);
const analiseId = body?.analiseId;

if (!analiseId) {
  return NextResponse.json(
    { error: "ID da análise é obrigatório" },
    { status: 400 }
  );
}

const { data: analise, error: analiseError } = await supabase
  .from("analises")
  .select("id,nome,email,payment_status,created_at")
  .eq("id", analiseId)
  .single();

// 👇 COLOCA AQUI
console.log("analise encontrada:", analise);
console.log("payment_status:", analise?.payment_status);

if (analiseError || !analise) {
  return NextResponse.json(
    { error: "Análise não encontrada", details: analiseError?.message || null },
    { status: 404 }
  );
}

if (analise.payment_status === "paid") {
  return NextResponse.json(
    { error: "Esta análise já foi paga" },
    { status: 400 }
  );
}

    const baseUrl = getBaseUrl();

    // Preço de lançamento (R$27) vale só nas 24h após a análise ser gerada
    // ("só hoje") — depois disso cobra o valor padrão (R$47). lib/preco.js
    // é a fonte única dessa regra (mesmo cálculo do checkout via Mercado
    // Pago e do countdown em /resultado); com 7 dias (em vez de 24h) de R$27
    // garantido se a análise veio de um link de parceira ativa
    // (lib/parceiras.js), ou 72h se recebeu o e-mail da campanha "Comece
    // 2027 com o seu Manual" (lib/campanha2027Email.js, parceira tem
    // prioridade), ou 48h se recebeu o e-mail do dia 6 da sequência de quem
    // fez o mapa e não comprou (lib/sequenciaMapa.js), ou R$17 por 7 dias se
    // esta análise indicou alguém que fez o próprio mapa (lib/indicacao.js,
    // atrás da flag INDICACAO). *100 porque o Stripe trabalha em centavos, MP não.
    const { preco: precoBaseReais, parceira } = await precoManualComParceira(supabase, analise);
    const campanha2027 = parceira ? { ativa: false } : await precoManualComCampanha2027PorId(supabase, analise);
    const sequencia = (parceira || campanha2027.ativa) ? { ativa: false } : await precoManualComSequenciaPorId(supabase, analise);
    const indicacao = (parceira || campanha2027.ativa || sequencia.ativa) ? { ativa: false } : await precoManualComIndicacaoPorId(supabase, analise);
    const precoManualReais = campanha2027.ativa ? campanha2027.preco : (sequencia.ativa ? sequencia.preco : (indicacao.ativa ? indicacao.preco : precoBaseReais));
    const precoManual = Math.round(precoManualReais * 100);

    const sessionParams = {
  mode: "payment",
  payment_method_types: ["card", "boleto"],
  line_items: [
    {
      price_data: {
        currency: "brl",
        product_data: {
          name: "Manual do seu Mapa — Intuitive Concept",
          description: `Relatório personalizado completo para ${analise.nome ?? "você"}`,
        },
        unit_amount: precoManual,
      },
      quantity: 1,
    },
  ],
  success_url: `${baseUrl}/manual/${analiseId}?session_id={CHECKOUT_SESSION_ID}`,
  cancel_url: `${baseUrl}/resultado/${analiseId}`,
  metadata: {
    analise_id: analiseId,
    customer_name: analise.nome ?? "",
    ...(parceira && { parceira_codigo: parceira.codigo }),
  },
  allow_promotion_codes: true,
};

    // ✅ Só manda customer_email se existir
    if (analise.email) sessionParams.customer_email = analise.email;

    const session = await stripe.checkout.sessions.create(sessionParams);

    const { error: upErr } = await supabase
      .from("analises")
      .update({
        stripe_session_id: session.id,
        updated_at: new Date().toISOString(),
      })
      .eq("id", analiseId);

    if (upErr) {
      return NextResponse.json(
        { error: "Falha ao salvar session no Supabase", details: upErr.message },
        { status: 500 }
      );
    }

    // Melhor esforço, em update separado do crítico acima — se a coluna
    // ainda não existir (deploy antes da migração rodar), isso não pode
    // quebrar a criação do checkout. Sem isso salvo, o Purchase da Meta só
    // sai sem IP/user-agent, exatamente como já era antes desta mudança.
    const { error: trackingErr } = await supabase
      .from("analises")
      .update({ checkout_ip: clientIp, checkout_user_agent: userAgent })
      .eq("id", analiseId);
    if (trackingErr) {
      console.error("⚠️ Não foi possível salvar checkout_ip/checkout_user_agent (coluna existe?):", trackingErr.message);
    }
    // Atribuição do Google Ads pro purchase do GA4 (best effort, migração 0023).
    if (body?.atribuicao) await salvarAtribuicao(supabase, analiseId, body.atribuicao);

    return NextResponse.json({
      success: true,
      url: session.url,
      sessionId: session.id,
    });
  } catch (error) {
    console.error("❌ Erro ao criar checkout:", error);
    return NextResponse.json(
      {
        error: "Erro ao criar checkout",
        details: error?.message || String(error),
      },
      { status: 500 }
    );
  }
}