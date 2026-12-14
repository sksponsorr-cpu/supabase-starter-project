import crypto from "node:crypto";

// Client serveur FlashPay (mobile money). La clé ne quitte jamais le serveur.
// Variables d'environnement : FLASHPAY_KEY, FLASHPAY_WEBHOOK_SECRET.
const BASE = "https://flasshpay.my/api/v1";

function apiKey(): string {
  const key = process.env["FLASHPAY_KEY"];
  if (!key) throw new Error("Paiement non configuré.");
  return key;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function flashpayRequest(path: string, init: { method?: string; body?: unknown } = {}): Promise<{ ok: boolean; status: number; json: any }> {
  const res = await fetch(`${BASE}${path}`, {
    method: init.method ?? "GET",
    headers: { "X-FlashPay-Key": apiKey(), "Content-Type": "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const json = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, json };
}

/** Statut réel d'une collecte. Seul « successful » autorise la livraison. */
export async function getCollectionStatus(transactionId: string): Promise<{ ok: boolean; status?: string; message?: string }> {
  const r = await flashpayRequest(`/collections/${encodeURIComponent(transactionId)}`);
  if (!r.ok) return { ok: false, message: r.json?.message ?? "Statut indisponible." };
  return { ok: true, status: r.json?.data?.status as string | undefined };
}

/** Vérifie la signature d'un webhook sur le corps brut (HMAC-SHA256 de « timestamp.corps »). */
export function verifyFlashpayWebhook(rawBody: string, timestamp: string, signature: string, secret: string): boolean {
  if (!timestamp || !signature) return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  const expected = crypto.createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
