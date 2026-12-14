import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { OWNER_EMAILS } from "@/lib/owners";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function assertAdmin(context: any) {
  const claims = context.claims as { email?: unknown } | null;
  const email = typeof claims?.email === "string" ? claims.email.toLowerCase().trim() : "";
  if (email && OWNER_EMAILS.includes(email)) return;
  const { data, error } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (error || data !== true) throw new Error("Accès refusé");
}

export const adminListManualOrders = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = supabaseAdmin as any;
    const { data, error } = await db
      .from("payment_orders")
      .select("id, user_id, price_id, period, amount_local, currency, credits, created_at")
      .eq("status", "awaiting_manual")
      .order("created_at", { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []) as { id: string; user_id: string; price_id: string; period: string; amount_local: number; currency: string; credits: number; created_at: string }[];
  });

/** Marque une commande manuelle payée. Les crédits sont ajoutés une seule fois. */
export const adminMarkOrderPaid = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { applyPaidOrder } = await import("@/lib/payments/orders.server");
    const ok = await applyPaidOrder(data.id);
    if (!ok) throw new Error("Livraison impossible. Consultez les journaux.");
    return { ok: true as const };
  });
