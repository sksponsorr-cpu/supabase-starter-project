import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { expiryFor, planTypeFor } from "@/lib/plans";
import { isCreditProduct } from "@/lib/credits";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabaseAdmin as any;

/**
 * Livre une commande payée, une seule fois.
 * Le passage à « paid » est atomique : deux appels simultanés ne livrent pas deux fois.
 */
export async function applyPaidOrder(orderId: string): Promise<boolean> {
  const { data: order } = await db.from("payment_orders").select("id, user_id, price_id, period, credits, status, payer_email").eq("id", orderId).maybeSingle();
  if (!order) return false;
  if (order.status === "paid") return true;
  // Vérification : l'e-mail saisi au paiement doit être celui du compte qui reçoit les crédits.
  if (order.payer_email) {
    const { data: compte } = await supabaseAdmin.auth.admin.getUserById(order.user_id);
    if ((compte?.user?.email ?? "").toLowerCase() !== String(order.payer_email).toLowerCase()) {
      console.error("[PAIEMENT] e-mail différent du compte, activation refusée", orderId);
      return false;
    }
  }

  const { data: claimed } = await db
    .from("payment_orders")
    .update({ status: "paid", paid_at: new Date().toISOString() })
    .eq("id", orderId)
    .neq("status", "paid")
    .select("id");
  if (!claimed?.length) return true;

  const productId = String(order.price_id ?? "");
  const yearly = order.period === "yearly";
  const credits = Number(order.credits ?? 0);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rpc = async (name: string, args: Record<string, unknown>) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabaseAdmin as any).rpc(name, args);
    if (error) throw error;
  };

  try {
    if (productId.startsWith("seller_pack_")) {
      // Packs vendeur : crédits versés sur le solde vendeur.
      if (credits > 0) await rpc("add_seller_credits", { p_user: order.user_id, p_amount: credits });
    } else if (isCreditProduct(productId)) {
      // Recharges et pass : crédits ajoutés, sans abonnement.
      if (credits > 0) {
        await rpc("add_credits", {
          p_user: order.user_id,
          p_amount: credits,
          p_kind: productId.startsWith("pass_") ? "pass" : "recharge",
          p_ref: orderId,
        });
      }
    } else {
      // Abonnement : activation de la formule, puis crédits du mois.
      const { data: price } = await db.from("product_prices").select("tier").eq("id", productId).maybeSingle();
      const tier = price?.tier ?? null;
      const planType = planTypeFor(productId, yearly ? "yearly" : "monthly");
      const endsAt = expiryFor(planType);
      const { data: existing } = await db.from("subscriptions").select("id").eq("user_id", order.user_id).maybeSingle();
      if (existing) {
        const { error } = await db
          .from("subscriptions")
          .update({ tier, plan_type: planType, status: "active", is_active: true, started_at: new Date().toISOString(), ends_at: endsAt })
          .eq("id", existing.id);
        if (error) throw error;
      } else {
        const { error } = await db
          .from("subscriptions")
          .insert({ user_id: order.user_id, tier, plan_type: planType, status: "active", is_active: true, ends_at: endsAt });
        if (error) throw error;
      }
      if (credits > 0) {
        await rpc("add_credits", {
          p_user: order.user_id,
          p_amount: credits,
          p_kind: yearly ? "annuel_mensuel" : "abonnement",
          p_ref: orderId,
        });
      }
      // E-mail de bienvenue : un échec d'envoi ne bloque jamais la livraison.
      try {
        const { data: profile } = await db.from("profiles").select("email, full_name").eq("id", order.user_id).maybeSingle();
        const toEmail = profile?.email ?? order.payer_email;
        if (toEmail) {
          const { sendSubscriptionWelcomeEmail, getPlanDisplayName, getPlanQuotaText } = await import("@/lib/services/brevo.server");
          await sendSubscriptionWelcomeEmail({
            toEmail,
            toName: profile?.full_name ?? null,
            planName: getPlanDisplayName(productId, tier),
            quotaText: getPlanQuotaText(productId, tier),
            startedAt: new Date().toISOString(),
            endsAt,
          });
        }
      } catch (emailError) {
        console.error("[BREVO-WELCOME] e-mail de bienvenue non envoyé", emailError);
      }
    }
  } catch (error) {
    // Remise en attente pour qu'une nouvelle vérification livre la commande.
    await db.from("payment_orders").update({ status: "pending", paid_at: null }).eq("id", orderId);
    console.error("[FLASHPAY] livraison échouée", orderId, error);
    return false;
  }
  return true;
}
