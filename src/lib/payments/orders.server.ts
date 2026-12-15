import { supabaseAdmin } from "@/integrations/supabase/client.server";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabaseAdmin as any;

/**
 * Livre une commande payée, une seule fois.
 * Le passage à « paid » est atomique : deux appels simultanés ne livrent pas deux fois.
 */
export async function applyPaidOrder(orderId: string): Promise<boolean> {
  const { data: order } = await db.from("payment_orders").select("id, user_id, credits, status, payer_email").eq("id", orderId).maybeSingle();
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

  if (order.credits > 0) {
    const { error } = await supabaseAdmin.rpc("add_credits", {
      p_user: order.user_id,
      p_amount: order.credits,
      p_kind: "achat",
      p_ref: orderId,
    });
    if (error) {
      // Remise en attente pour qu'une nouvelle vérification livre la commande.
      await db.from("payment_orders").update({ status: "pending", paid_at: null }).eq("id", orderId);
      console.error("[FLASHPAY] livraison échouée", orderId, error);
      return false;
    }
  }
  return true;
}
