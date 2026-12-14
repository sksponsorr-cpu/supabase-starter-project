import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/webhooks/flashpay")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["FLASHPAY_WEBHOOK_SECRET"];
        if (!secret) return new Response("non configuré", { status: 500 });

        const raw = await request.text();
        const { verifyFlashpayWebhook, getCollectionStatus } = await import("@/lib/services/flashpay.server");
        const timestamp = request.headers.get("x-flashpay-timestamp") ?? "";
        const signature = request.headers.get("x-flashpay-signature") ?? "";
        if (!verifyFlashpayWebhook(raw, timestamp, signature, secret)) {
          return new Response("signature invalide", { status: 401 });
        }

        let body: { event?: string; data?: { transaction_id?: string } };
        try {
          body = JSON.parse(raw);
        } catch {
          return new Response("corps invalide", { status: 400 });
        }

        if (body.event === "transaction.successful" && body.data?.transaction_id) {
          const orderId = body.data.transaction_id;
          // On revérifie le statut auprès de FlashPay avant de livrer.
          const check = await getCollectionStatus(orderId);
          if (check.ok && check.status === "successful") {
            const { applyPaidOrder } = await import("@/lib/payments/orders.server");
            await applyPaidOrder(orderId);
          }
        }
        return new Response("ok", { status: 200 });
      },
    },
  },
});
