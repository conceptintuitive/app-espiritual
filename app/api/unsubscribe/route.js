import { createClient } from "@supabase/supabase-js";
import { admin, emailDoDescadastro } from "@/lib/seuDiaServidor";

export const runtime = "nodejs";

function pagina(mensagem) {
  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Descadastro</title>
</head>
<body style="margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;background:#0f0f14;color:#fff;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:20px;">
  <div style="max-width:440px;text-align:center;background:#1a1a24;border-radius:18px;padding:36px 28px;">
    <p style="font-size:34px;margin:0 0 12px;">✋</p>
    <h1 style="font-size:20px;margin:0 0 10px;">${mensagem}</h1>
    <p style="color:#999;font-size:14px;margin:0;">Se mudar de ideia, é só voltar ao site quando quiser.</p>
  </div>
</body>
</html>`;
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");

  // ?camp=<token>: campanhas que não são nem o Manual (id) nem o Seu Dia (sd)
  // — ex. a campanha única "Cor do Réveillon 2027" — e que, por isso, mandam
  // pra gente que pode estar só numa tabela, só na outra, ou nas duas.
  // Descadastra as DUAS de uma vez (mais correto que o ?id=, que só marca a
  // linha da análise que gerou aquele e-mail específico).
  const camp = searchParams.get("camp");
  if (camp) {
    const email = emailDoDescadastro(camp);
    if (!email) {
      return new Response(pagina("Link inválido."), { status: 400, headers: { "Content-Type": "text/html; charset=utf-8" } });
    }
    try {
      await Promise.all([
        admin().from("analises").update({ unsubscribed: true }).eq("email", email),
        admin().from("seu_dia_perfis").update({ email_diario: false }).eq("email", email),
      ]);
    } catch (error) {
      console.error("❌ Erro ao descadastrar (campanha):", error);
    }
    return new Response(pagina("Você não vai mais receber nossos emails."), {
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }

  // ?sd=<token>: e-mails do Seu Dia (o dia às 7h e os do fim do teste).
  // Grava seu_dia_perfis.email_diario = false, que corta todos eles.
  const sd = searchParams.get("sd");
  if (sd) {
    const email = emailDoDescadastro(sd);
    if (!email) {
      return new Response(pagina("Link inválido."), { status: 400, headers: { "Content-Type": "text/html; charset=utf-8" } });
    }
    try {
      await admin().from("seu_dia_perfis").update({ email_diario: false }).eq("email", email);
    } catch (error) {
      console.error("❌ Erro ao descadastrar (Seu Dia):", error);
    }
    return new Response(pagina("Você não vai mais receber o seu dia por e-mail."), {
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }

  if (!id) {
    return new Response(pagina("Link inválido."), {
      status: 400,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }

  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY,
      { auth: { persistSession: false } }
    );
    await supabase.from("analises").update({ unsubscribed: true }).eq("id", id);
  } catch (error) {
    console.error("❌ Erro ao descadastrar:", error);
  }

  return new Response(pagina("Você não vai mais receber nossos emails."), {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
