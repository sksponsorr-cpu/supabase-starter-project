import { z } from "zod";
// Paiements FlashPay (mobile money). Serveur uniquement pour tout ce qui touche à la clé.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { SUPPORTED_COUNTRIES, findCountry } from "@/lib/payments/countries";
import { operateurIndisponible } from "@/lib/payments/operateurs";

export type PriceRow = {
  id: string;
  label: string;
  tier: string;
  amount_eur: number;
  amount_eur_yearly: number | null;
  active: boolean;
  sort_order: number;
  credits_rate: number | null;
  credits_bonus: number;
  credits_fixed: number | null;
  images_free: number | null;
  discount_percent: number;
};

export const CREDIT_MIN = 50;
export const CREDIT_MAX = 5000;

const FCFA_PER_EUR = 655.957;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const admin = async (): Promise<any> => (await import("@/integrations/supabase/client.server")).supabaseAdmin;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toEurOffer(row: any) {
  const fcfa = row.amount_fcfa == null ? null : Number(row.amount_fcfa);
  const fcfaY = row.amount_fcfa_yearly == null ? null : Number(row.amount_fcfa_yearly);
  return {
    ...row,
    amount_eur: fcfa !== null ? fcfa / FCFA_PER_EUR : Number(row.amount_eur ?? 0),
    amount_eur_yearly: fcfaY !== null ? fcfaY / FCFA_PER_EUR : row.amount_eur_yearly == null ? null : Number(row.amount_eur_yearly),
  };
}

/** Lecture publique des offres (table product_prices), réductions incluses. */
export const listPrices = createServerFn({ method: "GET" }).handler(async (): Promise<PriceRow[]> => {
  const { publicSupabase } = await import("@/lib/payments/public-client.server");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data } = await (publicSupabase() as any)
    .from("product_prices")
    .select("id, label, tier, amount_eur, amount_eur_yearly, amount_fcfa, amount_fcfa_yearly, active, sort_order, credits_rate, credits_bonus, credits_fixed, images_free, discount_percent")
    .eq("active", true)
    .order("sort_order", { ascending: true });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return ((data ?? []) as any[]).map((row) => toEurOffer(row)).map((row) => ({
    ...row,
    amount_eur: Number(row.amount_eur),
    amount_eur_yearly: row.amount_eur_yearly === null ? null : Number(row.amount_eur_yearly),
    credits_rate: row.credits_rate == null ? null : Number(row.credits_rate),
    credits_bonus: Number(row.credits_bonus ?? 0),
    credits_fixed: row.credits_fixed == null ? null : Number(row.credits_fixed),
    images_free: row.images_free == null ? null : Number(row.images_free),
    discount_percent: Number(row.discount_percent ?? 0),
  }));
});

export const listCountries = createServerFn({ method: "GET" }).handler(async () => SUPPORTED_COUNTRIES);

/** Moyens de paiement d'un pays, tels que renvoyés par FlashPay (jamais saisis à la main). */
export const listPaymentMethods = createServerFn({ method: "GET" })
  .inputValidator((input: { countryCode: string }) => input)
  .handler(async ({ data }) => {
    const country = findCountry(data.countryCode);
    if (!country) return { ok: false as const, message: "Pays non pris en charge." };
    const { flashpayRequest } = await import("@/lib/services/flashpay.server");
    const r = await flashpayRequest(`/payment-methods?country_code=${country.code}`);
    if (!r.ok) return { ok: false as const, message: r.json?.message ?? "Moyens de paiement indisponibles." };
    // Forme documentée : { payment_methods: [{ payment_method, label }] }. On accepte aussi l'ancienne forme.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const json: any = r.json ?? {};
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const list: any[] = Array.isArray(json.payment_methods)
      ? json.payment_methods
      : Array.isArray(json.data)
        ? json.data
        : (json.data?.methods ?? json.data?.payment_methods ?? []);
    return {
      ok: true as const,
      methods: list
        .map((m) => ({
          code: String(m.payment_method ?? m.code ?? m.id ?? m.name ?? ""),
          label: String(m.label ?? m.payment_method ?? m.name ?? m.code ?? ""),
          mobileFormat: (m.mobile_format ?? null) as string | null,
          length: (m.length ?? null) as number | null,
          prefix: (m.prefix ?? null) as string | null,
          disponible: !operateurIndisponible(country.code, String(m.payment_method ?? m.code ?? ""), String(m.label ?? "")),
        }))
        .filter((m) => m.code.length > 0),
    };
  });

/** Calcul du prix à payer : réduction du forfait, puis conversion dans la devise du pays. */
async function computeQuote(productId: string, countryCode: string, period: "monthly" | "yearly") {
  const country = findCountry(countryCode);
  if (!country) return { ok: false as const, message: "Pays non pris en charge." };
  const db = await admin();
  const { data: row } = await db
    .from("product_prices")
    .select("id, amount_eur, amount_eur_yearly, credits_rate, credits_bonus, credits_fixed, discount_percent")
    .eq("id", productId)
    .eq("active", true)
    .maybeSingle();
  if (!row) return { ok: false as const, message: "Offre introuvable." };

  const baseEur = period === "yearly" && row.amount_eur_yearly != null ? Number(row.amount_eur_yearly) : Number(row.amount_eur);
  const discountPercent = Math.min(100, Math.max(0, Number(row.discount_percent ?? 0)));
  const discountEur = Math.round(baseEur * discountPercent) / 100;
  const payableEur = baseEur - discountEur;

  const { convertFromEur } = await import("@/lib/services/fx.server");
  const conv = await convertFromEur(payableEur, country.currency, country.zeroDecimal);
  if (!conv.ok) return { ok: false as const, message: conv.message };

  // Prix d'origine (avant réduction), affiché barré quand une réduction existe.
  const origine = discountPercent > 0 ? await convertFromEur(baseEur, country.currency, country.zeroDecimal) : null;

  const credits =
    (row.credits_fixed != null ? Number(row.credits_fixed) : Math.floor(Number(row.credits_rate ?? 0) * payableEur)) +
    Number(row.credits_bonus ?? 0);

  return {
    ok: true as const,
    amountEur: payableEur,
    baseEur,
    discountPercent,
    discountEur,
    amountLocal: conv.amount,
    originalLocal: origine && origine.ok ? origine.amount : null,
    currency: country.currency,
    zeroDecimal: country.zeroDecimal,
    credits,
  };
}

export const quotePrice = createServerFn({ method: "POST" })
  .inputValidator((input: { productId: string; countryCode: string; period?: "monthly" | "yearly"; credits?: number; promoCode?: string }) => input)
  .handler(async ({ data }) => computeQuote(data.productId, data.countryCode, data.period ?? "monthly"));

/** Crée une commande puis une collecte FlashPay : mode direct (mobile money) ou hébergé. */
export const startPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: {
    productId: string;
    countryCode: string;
    period?: "monthly" | "yearly";
    mode: "direct" | "hosted" | "manual";
    paymentMethod?: string;
    name?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    mobile?: string;
  }) => input)
  .handler(async ({ data, context }) => {
    const period = data.period ?? "monthly";
    const quote = await computeQuote(data.productId, data.countryCode, period);
    if (!quote.ok) return quote;
    if (quote.amountLocal <= 0) return { ok: false as const, message: "Montant invalide." };

    const compte = String((context.claims as { email?: string }).email ?? "").toLowerCase();
    if (data.mode !== "manual" && data.email && data.email.trim().toLowerCase() !== compte) {
      return { ok: false as const, message: "L'e-mail doit être celui de votre compte." };
    }

    if (data.mode !== "hosted" && data.mode !== "manual" && data.paymentMethod && operateurIndisponible(data.countryCode, data.paymentMethod)) {
      return { ok: false as const, message: "Cet opérateur est momentanément indisponible. Choisissez un autre moyen de paiement." };
    }

    const orderId = `sf-${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
    const db = await admin();
    const { error: insertError } = await db.from("payment_orders").insert({
      id: orderId,
      user_id: context.userId,
      price_id: data.productId,
      period,
      country_code: data.countryCode,
      currency: quote.currency,
      amount_local: quote.amountLocal,
      credits: quote.credits,
      mode: data.mode,
      status: data.mode === "manual" ? "awaiting_manual" : "pending",
      payer_email: data.email?.trim().toLowerCase() ?? null,
    });
    if (insertError) return { ok: false as const, message: `Commande impossible à créer : ${insertError.message}` };
    if (data.mode === "manual") {
      return { ok: true as const, transactionId: orderId, checkoutUrl: null, status: "awaiting_manual" as const, credits: quote.credits };
    }

    const { flashpayRequest } = await import("@/lib/services/flashpay.server");
    const base = {
      country_code: data.countryCode,
      amount: quote.amountLocal,
      transaction_id: orderId,
      description: `Sam Flash : ${data.productId}`,
    };

    let response;
    if (data.mode === "hosted") {
      const { resolvePublicOrigin } = await import("@/lib/public-origin.server");
      const origin = await resolvePublicOrigin();
      response = await flashpayRequest("/collections", {
        method: "POST",
        body: {
          ...base,
          checkout: "hosted",
          customer: { first_name: data.firstName ?? "", last_name: data.lastName ?? "", email: data.email ?? "" },
          payer_name: data.name ?? "",
          payer_email: data.email ?? "",
          callback_url: `${origin}/app?order=${orderId}`,
          failed_callback_url: `${origin}/app?order=${orderId}&status=failed`,
        },
      });
    } else {
      if (!data.paymentMethod || !data.name || !data.mobile) {
        await db.from("payment_orders").update({ status: "failed" }).eq("id", orderId);
        return { ok: false as const, message: "Nom, numéro et opérateur sont requis." };
      }
      response = await flashpayRequest("/collections", {
        method: "POST",
        body: { ...base, payment_method: data.paymentMethod, name: data.name, mobile: data.mobile, pass_digital_charge: false },
      });
    }

    if (!response.ok) {
      await db.from("payment_orders").update({ status: "failed" }).eq("id", orderId);
      return { ok: false as const, message: response.json?.message ?? "Paiement refusé. Réessayez." };
    }

    return {
      ok: true as const,
      transactionId: orderId,
      checkoutUrl: (response.json?.data?.checkout_url ?? null) as string | null,
      status: "pending" as const,
      credits: quote.credits,
    };
  });

/** Statut d'une commande. Livraison seulement après un statut « successful » vérifié chez FlashPay. */
export const getOrderStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { transactionId: string }) => input)
  .handler(async ({ data, context }) => {
    const db = await admin();
    const { data: order } = await db
      .from("payment_orders")
      .select("id, status")
      .eq("id", data.transactionId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!order) return { ok: false as const, status: "unknown" as const, message: "Commande introuvable." };
    if (order.status === "paid") return { ok: true as const, status: "paid" as const };
    if (order.status === "awaiting_manual") return { ok: true as const, status: "awaiting_manual" as const };

    const { getCollectionStatus } = await import("@/lib/services/flashpay.server");
    const check = await getCollectionStatus(order.id);
    if (!check.ok) return { ok: true as const, status: "pending" as const };

    if (check.status === "successful") {
      const { applyPaidOrder } = await import("@/lib/payments/orders.server");
      const delivered = await applyPaidOrder(order.id);
      return { ok: true as const, status: delivered ? ("paid" as const) : ("pending" as const) };
    }
    if (check.status === "failed" || check.status === "cancelled" || check.status === "expired") {
      await db.from("payment_orders").update({ status: check.status }).eq("id", order.id);
      return { ok: true as const, status: check.status as "failed" | "cancelled" | "expired" };
    }
    return { ok: true as const, status: "pending" as const };
  });

export const getPublicOrderStatus = createServerFn({ method: "POST" })
  .inputValidator((input: { transactionId: string }) =>
    z.object({ transactionId: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const PAID = ["paid", "success", "successful", "succeeded", "completed", "complete", "settled"];
    const FAILED = ["failed", "failure", "cancelled", "canceled", "expired", "declined", "rejected"];

    const { data: order } = await supabaseAdmin
      .from("orders")
      .select(
        "transaction_id, provider_transaction_id, status, amount_local, currency, provider_message, error_message, tier, product_id, period",
      )
      .eq("transaction_id", data.transactionId)
      .maybeSingle();
    if (!order) return { ok: false as const, message: "Commande introuvable." };

    const planLabel =
      order.product_id === "plus" || order.product_id === "pro" || order.tier === "super_grok_plus"
        ? "Sam Flash Pro"
        : order.product_id === "base" || order.product_id === "light" || order.tier === "super_grok_monthly"
          ? "Sam Flash Light"
          : "Sam Flash";

    if (order.status !== "en_attente") {
      return { ok: true as const, order: { ...order, planLabel } };
    }

    const { fetchPaymentLinkStatus } = await import("@/lib/services/swychr.server");
    const remote = await fetchPaymentLinkStatus(order.provider_transaction_id ?? order.transaction_id);
    if (!remote.ok || !remote.data.status) {
      return { ok: true as const, order: { ...order, planLabel } };
    }

    const normalized = remote.data.status?.toLowerCase() ?? "";
    let next: "payee" | "echouee" | null = null;
    if (PAID.includes(normalized)) next = "payee";
    else if (FAILED.includes(normalized)) next = "echouee";
    if (!next) return { ok: true as const, order: { ...order, planLabel } };

    const { applyOrderOutcome } = await import("@/lib/payments/webhook.server");
    await applyOrderOutcome(order.transaction_id, next, remote.data.status, remote.data.raw);

    return {
      ok: true as const,
      order: { ...order, status: next, provider_message: remote.data.status, planLabel },
    };
  });

/**
 * Relance le client par e-mail, une seule fois, si le paiement a échoué
 * ou reste en attente depuis plus de 5 minutes. Le statut doit d'abord avoir été vérifié
 * (getOrderStatus) : cette fonction ne fait que prévenir le client.
 */
export const signalerPaiementBloque = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { transactionId: string }) => input)
  .handler(async ({ data, context }) => {
    const db = await admin();
    const { data: order } = await db
      .from("payment_orders")
      .select("id, status, created_at, relance_envoyee_at")
      .eq("id", data.transactionId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!order) return { ok: false as const, message: "Commande introuvable." };
    if (order.relance_envoyee_at) return { ok: true as const, sent: false as const };

    const bloque = order.status === "failed" || order.status === "cancelled" || order.status === "expired";
    const attenteLongue =
      order.status === "pending" && Date.now() - new Date(order.created_at).getTime() >= 5 * 60 * 1000;
    if (!bloque && !attenteLongue) return { ok: false as const, message: "Aucune relance nécessaire." };

    const email = String((context.claims as { email?: string }).email ?? "");
    if (!email) return { ok: false as const, message: "E-mail du compte introuvable." };

    const { sendBrevoEmail } = await import("@/lib/services/brevo.server");
    const { SUPPORT_WHATSAPP } = await import("@/lib/support");
    const texteSupport = `Bonjour, mon paiement Sam Flash n'a pas abouti. Référence : ${order.id}`;
    const lien = `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(texteSupport)}`;
    const motif = bloque
      ? "Votre paiement n'a pas abouti."
      : "Votre paiement est toujours en attente de confirmation depuis plus de 5 minutes.";
    const html = `<p>${motif}</p><p>Référence : <strong>${order.id}</strong></p><p>Vous pouvez réessayer depuis Sam Flash, ou contacter le support :</p><p><a href="${lien}">Contacter le support sur WhatsApp</a></p>`;
    const envoi = await sendBrevoEmail({
      to: [{ email }],
      subject: "Sam Flash : votre paiement",
      htmlContent: html,
      textContent: `${motif} Référence : ${order.id}. Support WhatsApp : ${lien}`,
    });
    if (!envoi.ok) return { ok: false as const, message: "Relance impossible pour le moment." };

    await db.from("payment_orders").update({ relance_envoyee_at: new Date().toISOString() }).eq("id", order.id);
    return { ok: true as const, sent: true as const };
  });
