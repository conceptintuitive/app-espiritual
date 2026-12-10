// lib/meta.js
// Envia evento "Purchase" para a Meta Conversions API (server-side).
// Usado pelos webhooks de pagamento (Stripe e Mercado Pago) após confirmação.
import { createHash } from "crypto";

function hashEmail(email) {
  if (!email) return undefined;
  return createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
}

export async function sendMetaPurchase({ transactionId, value, currency, email, analiseId }) {
  const pixelId = process.env.NEXT_PUBLIC_META_PIXEL_ID;
  const accessToken = process.env.META_ACCESS_TOKEN;

  if (!pixelId || !accessToken) {
    console.error("❌ NEXT_PUBLIC_META_PIXEL_ID ou META_ACCESS_TOKEN ausentes");
    return;
  }

  try {
    const metaRes = await fetch(
      `https://graph.facebook.com/v21.0/${pixelId}/events`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          access_token: accessToken,
          ...(process.env.META_TEST_EVENT_CODE
            ? { test_event_code: process.env.META_TEST_EVENT_CODE }
            : {}),
          data: [
            {
              event_name: "Purchase",
              event_time: Math.floor(Date.now() / 1000),
              event_id: transactionId,
              action_source: "website",
              user_data: {
                em: [hashEmail(email)].filter(Boolean),
              },
              custom_data: {
                value,
                currency,
                content_ids: [analiseId],
                content_type: "product",
                content_name: "Manual Personalizado",
              },
            },
          ],
        }),
      }
    );

    const metaBody = await metaRes.json().catch(() => ({}));

    if (!metaRes.ok || metaBody.error) {
      console.error("❌ Falha ao enviar Purchase para Meta:", metaRes.status, metaBody);
    } else {
      console.log("✅ Purchase enviado à Meta:", transactionId, metaBody.events_received);
    }
  } catch (err) {
    console.error("❌ Erro ao enviar Purchase para Meta:", err);
  }
}
