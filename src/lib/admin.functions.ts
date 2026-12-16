import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

export type AdminStats = {
  users: number;
  generations: number;
  generationsToday: number;
  errors: number;
  pendingModeration: number;
  activeSubscriptions: number;
  secondsToday: number;
  onlineNow: number;
  active24h: number;
};

export type AdminGeneration = {
  id: string;
  prompt: string;
  media_type: string;
  status: string;
  media_url: string | null;
  error_message: string | null;
  duration_seconds: number;
  created_at: string;
  resolution?: string | null;
  duration?: string | null;
  aspect_ratio?: string | null;
  user_email?: string | null;
};

/** Vérifie le rôle admin via le client authentifié (RLS), jamais via le service role. */
async function assertAdmin(context: {
  supabase: { rpc: (fn: "has_role", args: { _user_id: string; _role: "admin" }) => PromiseLike<{ data: boolean | null; error: unknown }> };
  userId: string;
  claims?: unknown;
}) {
  const claims = context.claims as { email?: unknown } | null;
  const email = typeof claims?.email === "string" ? claims.email.toLowerCase().trim() : "";
  if (email && OWNER_EMAILS.includes(email)) return;
  const { data, error } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (error || data !== true) throw new Error("Accès refusé");
}


export type StaffRole = "admin" | "moderator" | "support" | "finance" | "user";

/** Adresses toujours administratrices, quel que soit le domaine utilisé. */
import { OWNER_EMAILS } from "@/lib/owners";

/** Rôles de l'utilisateur connecté (utilisé pour afficher le bureau d'administration). */
export const getAdminAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId);
    const roles = new Set((data ?? []).map((r) => r.role as StaffRole));

    // L'e-mail vient des claims du jeton : disponible sur tous les domaines.
    const claims = context.claims as { email?: unknown } | null;
    const email = typeof claims?.email === "string" ? claims.email.toLowerCase().trim() : "";

    if (email && OWNER_EMAILS.includes(email)) {
      roles.add("admin");
      // Auto-réparation : garantit le rôle en base pour les propriétaires.
      if (!(data ?? []).some((r) => r.role === "admin")) {
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          await supabaseAdmin
            .from("user_roles")
            .upsert({ user_id: context.userId, role: "admin" }, { onConflict: "user_id,role" });
        } catch {
          // Sans clé serveur, l'accès reste accordé pour cette session.
        }
      }
    }

    const list = [...roles];
    return {
      isAdmin: roles.has("admin"),
      roles: list,
      isStaff: list.some((r) => r !== "user"),
    };
  });

export const getAdminStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const today = new Date().toISOString().slice(0, 10);

    const since5 = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    const since24 = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const [profiles, generations, todayGen, errors, pending, subs, usage, online, active24] = await Promise.all([
      supabaseAdmin.from("profiles").select("id", { count: "exact", head: true }),
      supabaseAdmin.from("generations").select("id", { count: "exact", head: true }),
      supabaseAdmin
        .from("generations")
        .select("id", { count: "exact", head: true })
        .gte("created_at", `${today}T00:00:00Z`),
      supabaseAdmin
        .from("generations")
        .select("id", { count: "exact", head: true })
        .eq("status", "error"),
      supabaseAdmin
        .from("community_gallery")
        .select("id", { count: "exact", head: true })
        .eq("status", "en_attente"),
      supabaseAdmin
        .from("subscriptions")
        .select("id", { count: "exact", head: true })
        .eq("status", "active"),
      supabaseAdmin.from("daily_usage").select("seconds_used").eq("usage_date", today),
      // Colonne last_seen_at ajoutée par la migration « présence » ; 0 tant qu'elle n'existe pas.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (supabaseAdmin.from("profiles") as any)
        .select("id", { count: "exact", head: true })
        .gte("last_seen_at", since5),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (supabaseAdmin.from("profiles") as any)
        .select("id", { count: "exact", head: true })
        .gte("last_seen_at", since24),
    ]);

    const stats: AdminStats = {
      users: profiles.count ?? 0,
      generations: generations.count ?? 0,
      generationsToday: todayGen.count ?? 0,
      errors: errors.count ?? 0,
      pendingModeration: pending.count ?? 0,
      activeSubscriptions: subs.count ?? 0,
      secondsToday: (usage.data ?? []).reduce((sum, r) => sum + (r.seconds_used ?? 0), 0),
      onlineNow: (online as { count: number | null }).count ?? 0,
      active24h: (active24 as { count: number | null }).count ?? 0,
    };
    return stats;
  });

export const listRecentGenerations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("generations")
      .select(
        "id, user_id, prompt, media_type, resolution, duration, aspect_ratio, status, media_url, error_message, duration_seconds, created_at",
      )
      .order("created_at", { ascending: false })
      .limit(40);
    const rows = data ?? [];
    const ids = Array.from(new Set(rows.map((r) => r.user_id).filter(Boolean)));
    const emails = new Map<string, string | null>();
    if (ids.length > 0) {
      const { data: profs } = await supabaseAdmin.from("profiles").select("id, email").in("id", ids);
      for (const p of profs ?? []) emails.set(p.id, p.email);
    }
    return rows.map(({ user_id, ...g }) => ({
      ...g,
      user_email: emails.get(user_id) ?? null,
    })) as AdminGeneration[];
  });

/**
 * Termine les créations restées « en attente » (l'utilisateur a quitté la page avant la fin) :
 * récupère le média chez fal et le range, ou rembourse en cas d'échec.
 */
export const finalizeStuckGenerations = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { finalizePendingRow } = await import("@/lib/services/generation.server");
    const before = new Date(Date.now() - 2 * 60 * 1000).toISOString();
    const { data: rows } = await supabaseAdmin
      .from("generations")
      .select("*")
      .eq("status", "pending")
      .like("error_message", "fal:%")
      .lt("created_at", before)
      .order("created_at", { ascending: false })
      .limit(15);
    let ready = 0;
    let failed = 0;
    let waiting = 0;
    for (const row of rows ?? []) {
      const r = await finalizePendingRow(row as never, row.user_id);
      if (r.ok && r.status === "ready") ready += 1;
      else if (r.ok && r.status === "error") failed += 1;
      else waiting += 1;
    }
    return { checked: rows?.length ?? 0, ready, failed, waiting };
  });


/** Générations en échec (OpenRouter / Grok Imagine), pour re-traitement. */
export const listFailedGenerations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("generations")
      .select(
        "id, user_id, prompt, media_type, resolution, duration, aspect_ratio, status, media_url, error_message, duration_seconds, created_at",
      )
      .eq("status", "error")
      .order("created_at", { ascending: false })
      .limit(50);
    return data ?? [];
  });


/** Relance une génération en échec pour le compte de son propriétaire. */
export const retryGenerationAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => {
    if (!input?.id) throw new Error("Identifiant manquant");
    return { id: String(input.id) };
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin
      .from("generations")
      .select("user_id, prompt, media_type, resolution, duration, aspect_ratio")
      .eq("id", data.id)
      .maybeSingle();
    if (!row) throw new Error("Génération introuvable");

    const { runGeneration } = await import("@/lib/services/generation.server");
    return await runGeneration(row.user_id, {
      prompt: row.prompt,
      mediaType: row.media_type === "image" ? "image" : "video",
      resolution: row.resolution ?? "720p",
      duration: row.duration ?? "6s",
      aspectRatio: row.aspect_ratio ?? "2:3",
    });
  });

export type AdminPrice = {
  id: string;
  label: string;
  tier: string;
  amount_eur: number;
  amount_eur_yearly: number | null;
  amount_fcfa: number | null;
  amount_fcfa_yearly: number | null;
  active: boolean;
  sort_order: number;
  credits_rate: number | null;
  credits_bonus: number | null;
  credits_fixed: number | null;
  images_free: number | null;
};

/** Liste des offres et de leur prix EUR (admin ou finance). */
export const listAdminPrices = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AdminPrice[]> => {
    const { data } = await context.supabase
      .from("product_prices")
      .select("id, label, tier, amount_eur, amount_eur_yearly, amount_fcfa, amount_fcfa_yearly, active, sort_order, credits_rate, credits_bonus, credits_fixed, images_free")
      .order("sort_order", { ascending: true });
    return (data ?? []).map((row) => ({
      ...row,
      amount_eur: Number(row.amount_eur),
      amount_eur_yearly: row.amount_eur_yearly === null ? null : Number(row.amount_eur_yearly),
      amount_fcfa: row.amount_fcfa === null ? null : Number(row.amount_fcfa),
      amount_fcfa_yearly: row.amount_fcfa_yearly === null ? null : Number(row.amount_fcfa_yearly),
      credits_rate: row.credits_rate === null ? null : Number(row.credits_rate),
      credits_bonus: row.credits_bonus === null ? null : Number(row.credits_bonus),
      credits_fixed: row.credits_fixed === null ? null : Number(row.credits_fixed),
      images_free: row.images_free === null || row.images_free === undefined ? null : Number(row.images_free),
    }));
  });

/** Met à jour les prix EUR et l'état d'une offre (admin ou finance via RLS). */
export const updateAdminPrice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: {
    id: string;
    amountFcfa: number;
    amountFcfaYearly: number | null;
    active: boolean;
    creditsRate?: number | null;
    creditsBonus?: number | null;
    creditsFixed?: number | null;
    imagesFree?: number | null;
  }) => {
    if (typeof input?.id !== "string" || input.id.length === 0) throw new Error("Offre invalide");
    const amount = Number(input.amountFcfa);
    if (!Number.isFinite(amount) || amount < 0 || amount > 100000000) throw new Error("Montant invalide");
    let yearly: number | null = null;
    if (input.amountFcfaYearly !== null && input.amountFcfaYearly !== undefined) {
      const y = Number(input.amountFcfaYearly);
      if (!Number.isFinite(y) || y < 0 || y > 1000000000) throw new Error("Montant annuel invalide");
      yearly = Math.round(y);
    }
    const rate = input.creditsRate ?? null;
    if (rate !== null && (!Number.isFinite(Number(rate)) || Number(rate) < 0 || Number(rate) > 1000)) {
      throw new Error("Taux de crédits invalide");
    }
    const bonus = input.creditsBonus ?? null;
    if (bonus !== null && (!Number.isFinite(Number(bonus)) || Number(bonus) < 0 || Number(bonus) > 1000000)) {
      throw new Error("Bonus de crédits invalide");
    }
    const fixed = input.creditsFixed ?? null;
    if (fixed !== null && (!Number.isFinite(Number(fixed)) || Number(fixed) < 0 || Number(fixed) > 1000000)) {
      throw new Error("Crédits fixes invalides");
    }
    const images = input.imagesFree ?? null;
    if (images !== null && (!Number.isFinite(Number(images)) || Number(images) < 0 || Number(images) > 10000000)) {
      throw new Error("Nombre d'images invalide");
    }
    return {
      id: input.id,
      imagesFree: images === null ? null : Math.round(Number(images)),
      amountFcfa: Math.round(amount * 100) / 100,
      amountFcfaYearly: yearly,
      active: Boolean(input.active),
      creditsRate: rate === null ? null : Number(rate),
      creditsBonus: bonus === null ? null : Math.round(Number(bonus)),
      creditsFixed: fixed === null ? null : Math.round(Number(fixed)),
    };
  })
  .handler(async ({ data, context }) => {
    const { data: updated, error } = await context.supabase
      .from("product_prices")
      .update({
        amount_fcfa: data.amountFcfa,
        amount_fcfa_yearly: data.amountFcfaYearly,
        amount_eur: Math.round((data.amountFcfa / 655.957) * 100) / 100,
        amount_eur_yearly: data.amountFcfaYearly === null ? null : Math.round((data.amountFcfaYearly / 655.957) * 100) / 100,
        active: data.active,
        credits_rate: data.creditsRate,
        credits_bonus: data.creditsBonus ?? 0,
        credits_fixed: data.creditsFixed,
        images_free: data.imagesFree,
      })
      .eq("id", data.id)
      .select("id");
    if (error) return { ok: false as const, message: "Mise à jour impossible." };
    // Sans ligne modifiée (droits RLS insuffisants ou offre introuvable), on le signale.
    if (!updated || updated.length === 0) {
      return { ok: false as const, message: "Aucune offre modifiée. Vérifiez vos droits d'administration." };
    }
    return { ok: true as const };
  });

export type AdminOrder = {
  transaction_id: string;
  status: string;
  amount_eur: number;
  amount_local: number;
  currency: string;
  country_code: string;
  payment_method: string;
  customer_email: string;
  created_at: string;
};

/** Dernières commandes de paiement (admin). */
export const listAdminOrders = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AdminOrder[]> => {
    await assertAdmin(context);
    // Paiements FlashPay actuels (payment_orders). Lecture avec les droits administrateur :
    // la politique de sécurité ne laisse voir à chacun que ses propres commandes.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = supabaseAdmin as any;
    const { data } = await db
      .from("payment_orders")
      .select("id, status, amount_local, currency, country_code, mode, payer_email, created_at")
      .order("created_at", { ascending: false })
      .limit(100);
    return ((data ?? []) as Array<{ id: string; status: string; amount_local: number; currency: string; country_code: string; mode: string; payer_email: string | null; created_at: string }>).map((row) => ({
      transaction_id: row.id,
      status: row.status,
      amount_eur: 0,
      amount_local: Number(row.amount_local),
      currency: row.currency,
      country_code: row.country_code,
      payment_method: row.mode,
      customer_email: row.payer_email,
      created_at: row.created_at,
    })) as AdminOrder[];
  });

/**
 * Vérifie une commande auprès de FlashPay (GET /collections/{id}) puis applique le résultat :
 * livraison si « successful » (une seule fois), statut mis à jour si « failed », « cancelled » ou « expired ».
 */
export const adminVerifierCommande = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { transactionId: string }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = supabaseAdmin as any;
    const { data: order } = await db.from("payment_orders").select("id, status").eq("id", data.transactionId).maybeSingle();
    if (!order) return { ok: false as const, status: "unknown", message: "Commande introuvable." };
    if (order.status === "paid") return { ok: true as const, status: "paid", message: "Commande déjà livrée." };

    const { getCollectionStatus } = await import("@/lib/services/flashpay.server");
    const check = await getCollectionStatus(order.id);
    if (!check.ok) return { ok: false as const, status: order.status as string, message: check.message ?? "Vérification impossible pour le moment." };

    if (check.status === "successful") {
      const { applyPaidOrder } = await import("@/lib/payments/orders.server");
      const livree = await applyPaidOrder(order.id);
      return livree
        ? { ok: true as const, status: "paid", message: "Paiement confirmé : crédits ajoutés." }
        : { ok: false as const, status: "pending", message: "Confirmé chez FlashPay mais la livraison a échoué. Voir les journaux." };
    }
    if (check.status === "failed" || check.status === "cancelled" || check.status === "expired") {
      await db.from("payment_orders").update({ status: check.status }).eq("id", order.id);
      return { ok: true as const, status: check.status, message: `Statut FlashPay : ${check.status}.` };
    }
    return { ok: true as const, status: check.status ?? (order.status as string), message: "Toujours en attente chez FlashPay." };
  });

export type AdminSubscription = {
  id: string;
  user_id: string;
  tier: string;
  status: string;
  ends_at: string | null;
  created_at: string;
  email: string | null;
};

export const listAdminSubscriptions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AdminSubscription[]> => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    
    const { data: subs } = await supabaseAdmin
      .from("subscriptions")
      .select("id, user_id, tier, status, ends_at, created_at")
      .order("ends_at", { ascending: true })
      .limit(100);

    const subscriptions = subs ?? [];
    
    // Récupération des e-mails en mémoire
    const userIds = [...new Set(subscriptions.map(s => s.user_id))];
    const { data: profiles } = await supabaseAdmin
      .from("profiles")
      .select("id, email")
      .in("id", userIds);
      
    const emailMap = new Map(profiles?.map(p => [p.id, p.email]));

    return subscriptions.map(sub => ({
      id: sub.id,
      user_id: sub.user_id,
      tier: sub.tier,
      status: sub.status,
      ends_at: sub.ends_at,
      created_at: sub.created_at,
      email: emailMap.get(sub.user_id) ?? null,
    }));
  });

export type TimeSeriesData = {
  date: string;
  generations: number;
  images: number;
  videos: number;
  failed: number;
};

export const getAdminTimeSeries = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<TimeSeriesData[]> => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Calcul pour les 14 derniers jours
    const now = new Date();
    const past = new Date(now.getTime() - 14 * 24 * 3600 * 1000);
    const startDateStr = past.toISOString().slice(0, 10) + "T00:00:00Z";

    const { data } = await supabaseAdmin
      .from("generations")
      .select("created_at, media_type, status")
      .gte("created_at", startDateStr);

    const map = new Map<string, TimeSeriesData>();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 3600 * 1000);
      const dStr = d.toISOString().slice(0, 10);
      map.set(dStr, { date: dStr, generations: 0, images: 0, videos: 0, failed: 0 });
    }

    if (data) {
      for (const row of data) {
        const dStr = row.created_at.slice(0, 10);
        const entry = map.get(dStr);
        if (entry) {
          entry.generations++;
          if (row.status === "error") {
            entry.failed++;
          } else {
            if (row.media_type === "image") entry.images++;
            else if (row.media_type === "video") entry.videos++;
          }
        }
      }
    }
    return Array.from(map.values());
  });

export type FinancialMetrics = {
  mrr: number;
  revenueThisMonth: number;
  totalRevenue: number;
  activeSubscribersByTier: Record<string, number>;
  churnRate: number;
  monthlyRevenueHistory: { month: string; revenue: number }[];
};

export const getFinancialDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<FinancialMetrics> => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Fetch all successful orders
    const { data: orders } = await supabaseAdmin
      .from("orders")
      .select("amount_eur, period, created_at, status")
      .eq("status", "payee");

    // Fetch all subscriptions
    const { data: subs } = await supabaseAdmin
      .from("subscriptions")
      .select("tier, status, created_at, is_active");

    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 3600 * 1000);
    const firstOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    let mrr = 0;
    let revenueThisMonth = 0;
    let totalRevenue = 0;
    const monthlyRevenueMap = new Map<string, number>();

    // Initialiser les 6 derniers mois pour le graphique
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthStr = d.toISOString().slice(0, 7); // YYYY-MM
      monthlyRevenueMap.set(monthStr, 0);
    }

    if (orders) {
      for (const order of orders) {
        const amount = Number(order.amount_eur) || 0;
        const createdDate = new Date(order.created_at);
        const monthStr = order.created_at.slice(0, 7); // YYYY-MM

        // Total revenue
        totalRevenue += amount;

        // Revenue this month
        if (createdDate >= firstOfThisMonth) {
          revenueThisMonth += amount;
        }

        // MRR (orders in last 30 days)
        if (createdDate >= thirtyDaysAgo) {
          if (order.period === "yearly" || order.period === "annually") {
            mrr += amount / 12;
          } else {
            mrr += amount;
          }
        }

        // Monthly history
        if (monthlyRevenueMap.has(monthStr)) {
          monthlyRevenueMap.set(monthStr, monthlyRevenueMap.get(monthStr)! + amount);
        }
      }
    }

    const activeSubscribersByTier: Record<string, number> = {};
    let totalSubs = 0;
    let inactiveSubs = 0;

    if (subs) {
      for (const sub of subs) {
        totalSubs++;
        const isActive = sub.status === "active" || sub.is_active === true;
        
        if (isActive) {
          const tier = sub.tier || "unknown";
          activeSubscribersByTier[tier] = (activeSubscribersByTier[tier] || 0) + 1;
        } else {
          inactiveSubs++;
        }
      }
    }

    const churnRate = totalSubs > 0 ? (inactiveSubs / totalSubs) * 100 : 0;
    const monthlyRevenueHistory = Array.from(monthlyRevenueMap.entries()).map(([month, revenue]) => ({
      month,
      revenue: Math.round(revenue * 100) / 100,
    }));

    return {
      mrr: Math.round(mrr * 100) / 100,
      revenueThisMonth: Math.round(revenueThisMonth * 100) / 100,
      totalRevenue: Math.round(totalRevenue * 100) / 100,
      activeSubscribersByTier,
      churnRate: Math.round(churnRate * 100) / 100,
      monthlyRevenueHistory,
    };
  });

export type AdminUserItem = {
  id: string;
  email: string | null;
  full_name: string | null;
  created_at: string;
  last_sign_in_at: string | null;
  tier: string;
  plan_label: string;
  subscription_status: string | null;
  ends_at: string | null;
};

export type ListAdminUsersResult = {
  users: AdminUserItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

/**
 * Liste paginée des utilisateurs inscrits (50 par page), avec recherche par email.
 */
export const listAdminUsers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { page?: number; search?: string }) =>
    z
      .object({
        page: z.number().int().min(1).default(1),
        search: z.string().optional(),
      })
      .parse(input ?? {}),
  )
  .handler(async ({ data, context }): Promise<ListAdminUsersResult> => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const page = data.page ?? 1;
    const pageSize = 50;
    const offset = (page - 1) * pageSize;
    const search = (data.search ?? "").trim().toLowerCase();

    let query = supabaseAdmin
      .from("profiles")
      .select("id, email, full_name, created_at", { count: "exact" })
      .order("created_at", { ascending: false });

    if (search) {
      query = query.ilike("email", `%${search}%`);
    }

    const { data: profiles, count, error } = await query.range(offset, offset + pageSize - 1);
    if (error) {
      console.error("[ADMIN] Erreur lors de la récupération des utilisateurs:", error);
      return { users: [], total: 0, page, pageSize, totalPages: 1 };
    }

    const rows = profiles ?? [];
    const userIds = rows.map((p) => p.id);

    // Récupération des abonnements correspondants
    const { data: subs } =
      userIds.length > 0
        ? await supabaseAdmin
            .from("subscriptions")
            .select("user_id, tier, status, ends_at, is_active")
            .in("user_id", userIds)
        : { data: [] };

    const subsMap = new Map((subs ?? []).map((s) => [s.user_id, s]));

    // Récupération des données auth (dernière connexion)
    const authList = await Promise.all(
      userIds.map(async (id) => {
        try {
          const res = await supabaseAdmin.auth.admin.getUserById(id);
          return { id, lastSignIn: res.data?.user?.last_sign_in_at ?? null };
        } catch {
          return { id, lastSignIn: null };
        }
      }),
    );
    const authMap = new Map(authList.map((a) => [a.id, a.lastSignIn]));

    const users: AdminUserItem[] = rows.map((p) => {
      const sub = subsMap.get(p.id);
      const isSubActive =
        sub &&
        (sub.status === "active" || sub.is_active === true) &&
        (!sub.ends_at || new Date(sub.ends_at) > new Date());

      let planLabel = "Gratuit";
      if (isSubActive && sub?.tier) {
        if (sub.tier === "superhearly" || sub.tier === "superhearly_monthly") {
          planLabel = "Super Grok Heavy";
        } else if (sub.tier === "super_grok_plus") {
          planLabel = "Super Grok Plus";
        } else if (
          sub.tier === "super_grok" ||
          sub.tier === "super_grok_monthly" ||
          sub.tier === "super_grok_annuel"
        ) {
          planLabel = "Super Grok";
        } else {
          planLabel = sub.tier;
        }
      }

      return {
        id: p.id,
        email: p.email,
        full_name: p.full_name,
        created_at: p.created_at,
        last_sign_in_at: authMap.get(p.id) ?? null,
        tier: sub?.tier ?? "free",
        plan_label: planLabel,
        subscription_status: sub?.status ?? null,
        ends_at: sub?.ends_at ?? null,
      };
    });

    const total = count ?? 0;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));

    return {
      users,
      total,
      page,
      pageSize,
      totalPages,
    };
  });

export type AdminUserDetail = {
  id: string;
  email: string | null;
  full_name: string | null;
  created_at: string;
  last_sign_in_at: string | null;
  signup_method: string;
  tier: string;
  plan_label: string;
  subscription_status: string | null;
  subscription_ends_at: string | null;
  is_subscribed: boolean;
  remaining_seconds_today: number | null;
  limit_seconds_today: number | null;
  total_images: number;
  total_videos: number;
  total_generations: number;
  recent_orders: {
    transaction_id: string;
    amount_eur: number;
    currency: string;
    status: string;
    created_at: string;
    payment_method: string;
  }[];
  support_tickets_count: number;
};

/**
 * Fiche détaillée en lecture seule d'un utilisateur pour l'administration.
 */
export const getAdminUserDetail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string }) =>
    z.object({ userId: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data, context }): Promise<AdminUserDetail> => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const userId = data.userId;
    const today = new Date().toISOString().slice(0, 10);

    // 1. Profil
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("id, email, full_name, created_at")
      .eq("id", userId)
      .maybeSingle();

    if (!profile) {
      throw new Error("Utilisateur introuvable");
    }

    // 2. Auth user (dernière connexion + méthode)
    let lastSignInAt: string | null = null;
    let signupMethod = "Email";
    try {
      const { data: authData } = await supabaseAdmin.auth.admin.getUserById(userId);
      const authUser = authData?.user;
      lastSignInAt = authUser?.last_sign_in_at ?? null;
      const provider =
        authUser?.app_metadata?.["provider"] ||
        (authUser?.identities && authUser.identities[0]?.provider);
      if (provider === "google") {
        signupMethod = "Google";
      } else if (provider === "email") {
        signupMethod = "Email";
      } else if (provider) {
        signupMethod = String(provider);
      }
    } catch {
      // ignore
    }

    // 3. Abonnement, Quotas, Générations, Commandes et Support
    const [subRes, quotaRes, usageRes, imgRes, vidRes, ordersRes, supportRes] =
      await Promise.all([
        supabaseAdmin
          .from("subscriptions")
          .select("tier, status, ends_at, is_active")
          .eq("user_id", userId)
          .order("started_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabaseAdmin
          .from("user_quotas")
          .select("daily_video_limit_seconds, daily_video_remaining_seconds, quota_period_end")
          .eq("user_id", userId)
          .maybeSingle(),
        supabaseAdmin
          .from("daily_usage")
          .select("seconds_used, tier")
          .eq("user_id", userId)
          .eq("usage_date", today)
          .maybeSingle(),
        supabaseAdmin
          .from("generations")
          .select("id", { count: "exact", head: true })
          .eq("user_id", userId)
          .eq("media_type", "image"),
        supabaseAdmin
          .from("generations")
          .select("id", { count: "exact", head: true })
          .eq("user_id", userId)
          .eq("media_type", "video"),
        supabaseAdmin
          .from("orders")
          .select("transaction_id, amount_eur, currency, status, created_at, payment_method")
          .or(`user_id.eq.${userId},customer_email.eq.${profile.email || "nomatch"}`)
          .order("created_at", { ascending: false })
          .limit(10),
        supabaseAdmin
          .from("support_messages")
          .select("id", { count: "exact", head: true })
          .eq("user_id", userId),
      ]);

    const sub = subRes.data;
    const isSubActive =
      sub &&
      (sub.status === "active" || sub.is_active === true) &&
      (!sub.ends_at || new Date(sub.ends_at) > new Date());

    let planLabel = "Gratuit";
    let defaultLimitSeconds = 30;
    if (isSubActive && sub?.tier) {
      if (sub.tier === "superhearly" || sub.tier === "superhearly_monthly") {
        planLabel = "Super Grok Heavy";
        defaultLimitSeconds = 1200;
      } else if (sub.tier === "super_grok_plus") {
        planLabel = "Super Grok Plus";
        defaultLimitSeconds = 400;
      } else if (
        sub.tier === "super_grok" ||
        sub.tier === "super_grok_monthly" ||
        sub.tier === "super_grok_annuel"
      ) {
        planLabel = "Super Grok";
        defaultLimitSeconds = 200;
      } else {
        planLabel = sub.tier;
      }
    }

    // Secondes restantes aujourd'hui si abonné
    let remainingSeconds: number | null = null;
    let quotaLimit: number | null = null;
    if (isSubActive) {
      const quota = quotaRes.data;
      const usage = usageRes.data;
      if (quota) {
        const periodOver = quota.quota_period_end
          ? new Date(quota.quota_period_end) < new Date()
          : true;
        quotaLimit = quota.daily_video_limit_seconds ?? defaultLimitSeconds;
        remainingSeconds = periodOver
          ? quotaLimit
          : (quota.daily_video_remaining_seconds ?? quotaLimit);
      } else if (usage) {
        quotaLimit = defaultLimitSeconds;
        remainingSeconds = Math.max(0, defaultLimitSeconds - (usage.seconds_used ?? 0));
      } else {
        quotaLimit = defaultLimitSeconds;
        remainingSeconds = defaultLimitSeconds;
      }
    }

    const totalImages = imgRes.count ?? 0;
    const totalVideos = vidRes.count ?? 0;

    return {
      id: profile.id,
      email: profile.email,
      full_name: profile.full_name,
      created_at: profile.created_at,
      last_sign_in_at: lastSignInAt,
      signup_method: signupMethod,
      tier: sub?.tier ?? "free",
      plan_label: planLabel,
      subscription_status: sub?.status ?? null,
      subscription_ends_at: sub?.ends_at ?? null,
      is_subscribed: !!isSubActive,
      remaining_seconds_today: remainingSeconds,
      limit_seconds_today: quotaLimit,
      total_images: totalImages,
      total_videos: totalVideos,
      total_generations: totalImages + totalVideos,
      recent_orders: (ordersRes.data ?? []).map((o) => ({
        transaction_id: o.transaction_id,
        amount_eur: Number(o.amount_eur),
        currency: o.currency,
        status: o.status,
        created_at: o.created_at,
        payment_method: o.payment_method,
      })),
      support_tickets_count: supportRes.count ?? 0,
    };
  });

/**
 * Envoie un email direct à un utilisateur depuis sa fiche d'administration.
 */
export const sendAdminEmailToUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string; subject: string; message: string }) =>
    z
      .object({
        userId: z.string().uuid("Identifiant utilisateur invalide"),
        subject: z.string().trim().min(1, "L'objet est requis").max(200, "Objet trop long"),
        message: z.string().trim().min(1, "Le message est requis").max(10000, "Message trop long"),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // 1. Lecture de l'email de l'utilisateur cible côté serveur (JAMAIS depuis le client)
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("email, full_name")
      .eq("id", data.userId)
      .maybeSingle();

    let targetEmail = profile?.email;
    if (!targetEmail) {
      const { data: authUser } = await supabaseAdmin.auth.admin.getUserById(data.userId);
      targetEmail = authUser?.user?.email ?? null;
    }

    if (!targetEmail) {
      throw new Error("Impossible de trouver l'adresse email de cet utilisateur");
    }

    // 2. Envoi via Brevo
    const { sendAdminDirectEmail } = await import("@/lib/services/brevo.server");
    const sendResult = await sendAdminDirectEmail({
      toEmail: targetEmail,
      subject: data.subject.trim(),
      messageBody: data.message.trim(),
    });

    if (!sendResult.ok) {
      throw new Error(sendResult.error || "Échec de l'envoi de l'email");
    }

    // 3. Journalisation dans admin_actions
    try {
      await supabaseAdmin.from("admin_actions").insert({
        admin_id: context.userId,
        target_user_id: data.userId,
        action: "send_email",
        details: {
          recipient_email: targetEmail,
          subject: data.subject.trim(),
          body_length: data.message.length,
        },
      });
    } catch (logErr) {
      console.error("[ADMIN] Erreur log admin_actions send_email:", logErr);
    }

    return { ok: true as const, message: `Email envoyé avec succès à ${targetEmail}.` };
  });


/** Prévient l'utilisateur par e-mail (Brevo). Retourne true si l'e-mail est parti. */
async function notifyUserByEmail(userId: string, subject: string, messageBody: string): Promise<boolean> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: profile } = await (supabaseAdmin as any).from("profiles").select("email").eq("id", userId).maybeSingle();
    const email = (profile as { email?: string | null } | null)?.email;
    if (!email) return false;
    const { sendAdminDirectEmail } = await import("@/lib/services/brevo.server");
    const res = await sendAdminDirectEmail({ toEmail: email, subject, messageBody });
    if (!res.ok) console.error("[ADMIN] E-mail non envoyé:", res.error);
    return res.ok;
  } catch (e) {
    console.error("[ADMIN] Erreur e-mail:", e);
    return false;
  }
}

export type AdminAddSubscriptionInput = {
  userId: string;
  /** Abonnement (super_grok_*) OU pack de crédits (ex. pack_essai, pass_*). */
  plan: string;
  reason: string;
  /** Optionnel : nombre de crédits exact à ajouter (remplace le nombre de l'offre). */
  credits?: number;
};

const SUBSCRIPTION_PLANS = [
  "sam_flash_light",
  "sam_flash_pro",
  "sam_flash_pro_annuel",
  "sam_flash_custom",
  "super_grok_monthly",
  "super_grok_annuel",
  "super_grok_plus",
  "superhearly_monthly",
] as const;

/** Offre Sam Flash -> identifiant de produit (table product_prices). */
const SAM_FLASH_PRODUCT: Record<string, string> = {
  sam_flash_light: "base",
  sam_flash_pro: "plus",
  sam_flash_pro_annuel: "plus",
  sam_flash_custom: "custom",
};

/**
 * Attribue manuellement une offre avec motif obligatoire :
 *  - abonnement : active l'abonnement + ajoute les crédits de l'offre ;
 *  - pack (pack_essai, pass_...) : ajoute seulement les crédits, sans abonnement ;
 *  - `credits` renseigné : ce nombre exact est ajouté (ex. 10 crédits).
 */
export const addAdminSubscriptionToUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: AdminAddSubscriptionInput) =>
    z
      .object({
        userId: z.string().uuid("Identifiant utilisateur invalide"),
        plan: z.string().trim().min(1).max(60),
        reason: z.string().trim().min(3, "Un motif d'au moins 3 caractères est obligatoire").max(500, "Motif trop long"),
        credits: z.number().int().min(1).max(1000000).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { expiryFor } = await import("@/lib/plans");

    const isSubscription = (SUBSCRIPTION_PLANS as readonly string[]).includes(data.plan);
    // Offre sans abonnement (ex. « Offre d'essai ») : on retrouve son identifiant dans product_prices,
    // quel que soit le nom envoyé par la page (pack_essai, essai, trial...).
    let packId: string | null = null;
    if (!isSubscription) {
      const wanted = data.plan.trim();
      const candidates = /essai|trial/i.test(wanted)
        ? ["pack_essai", wanted]
        : wanted.startsWith("pack_") || wanted.startsWith("pass_")
          ? [wanted]
          : [wanted, "pack_" + wanted, "pass_" + wanted];
      for (const id of candidates) {
        const { data: row } = await supabaseAdmin.from("product_prices").select("id").eq("id", id).maybeSingle();
        if (row) {
          packId = id;
          break;
        }
      }
      if (!packId) throw new Error("Offre inconnue : " + data.plan);
    }
    const isPack = packId !== null;

    let endsAt: string | null = null;
    let tier = "pack";
    let productId = packId ?? data.plan;
    let yearly = false;

    if (isSubscription) {
      const planType = data.plan as (typeof SUBSCRIPTION_PLANS)[number];
      if (planType in SAM_FLASH_PRODUCT) {
        // Offre Sam Flash : identifiant et tier lus dans product_prices (même source que la vente).
        productId = SAM_FLASH_PRODUCT[planType];
        yearly = planType === "sam_flash_pro_annuel";
        const { data: priceRow } = await supabaseAdmin
          .from("product_prices")
          .select("tier")
          .eq("id", productId)
          .maybeSingle();
        tier = (priceRow as { tier?: string | null } | null)?.tier ?? productId;
      } else {
        tier =
          planType === "superhearly_monthly"
            ? "superhearly"
            : planType === "super_grok_plus"
              ? "super_grok_plus"
              : "super_grok";
        productId = planType === "superhearly_monthly" ? "heavy" : planType === "super_grok_plus" ? "plus" : "base";
        yearly = planType === "super_grok_annuel";
      }
      endsAt = expiryFor(planType);

      const { data: existing } = await supabaseAdmin
        .from("subscriptions")
        .select("id")
        .eq("user_id", data.userId)
        .maybeSingle();

      const row = {
        tier,
        plan_type: planType,
        status: "active",
        is_active: true,
        started_at: new Date().toISOString(),
        ends_at: endsAt,
      };
      if (existing) {
        const { error } = await supabaseAdmin.from("subscriptions").update(row).eq("id", existing.id);
        if (error) {
          console.error("[ADMIN] Erreur update subscriptions:", error);
          throw new Error("Échec de la mise à jour de l'abonnement en base.");
        }
      } else {
        const { error } = await supabaseAdmin.from("subscriptions").insert({ user_id: data.userId, ...row });
        if (error) {
          console.error("[ADMIN] Erreur insert subscriptions:", error);
          throw new Error("Échec de l'activation de l'abonnement en base.");
        }
      }
    }

    // Crédits : nombre saisi par l'admin, sinon celui de l'offre (même calcul qu'un achat).
    let creditsGranted = data.credits ?? 0;
    if (creditsGranted === 0 && isPack) {
      const { data: priceRow } = await supabaseAdmin
        .from("product_prices")
        .select("credits_fixed")
        .eq("id", productId)
        .maybeSingle();
      creditsGranted = Math.round(Number((priceRow as { credits_fixed?: number | null } | null)?.credits_fixed ?? 0));
    }
    if (creditsGranted === 0) {
      const { data: fromOffer } = await supabaseAdmin.rpc("monthly_credits", {
        p_product: productId,
        p_yearly: yearly,
      });
      creditsGranted = Number(fromOffer ?? 0);
    }
    if (creditsGranted > 0) {
      const { error: creditError } = await supabaseAdmin.rpc("add_credits", {
        p_user: data.userId,
        p_amount: creditsGranted,
        p_kind: isSubscription ? (yearly ? "annuel_mensuel" : "abonnement") : productId.startsWith("pass_") ? "pass" : "recharge",
        p_ref: crypto.randomUUID(),
      });
      if (creditError) {
        console.error("[ADMIN] Erreur add_credits:", creditError);
        throw new Error("L'ajout des crédits a échoué.");
      }
    } else if (!isSubscription) {
      throw new Error("Aucun crédit à ajouter : renseignez un nombre de crédits.");
    }

    try {
      await supabaseAdmin.from("admin_actions").insert({
        admin_id: context.userId,
        target_user_id: data.userId,
        action: isSubscription ? "add_subscription" : "add_credits",
        details: { plan: data.plan, product: productId, tier, reason: data.reason.trim(), ends_at: endsAt, credits_granted: creditsGranted },
      });
    } catch (logErr) {
      console.error("[ADMIN] Erreur log admin_actions:", logErr);
    }

    const sent = await notifyUserByEmail(
      data.userId,
      isSubscription ? "Votre abonnement Sam Flash est actif" : `${creditsGranted} crédits ajoutés à votre compte Sam Flash`,
      isSubscription
        ? `Votre abonnement Sam Flash est actif jusqu'au ${new Date(endsAt as string).toLocaleDateString("fr-FR")}.\n\n${creditsGranted} crédits ont été ajoutés à votre compte.`
        : `${creditsGranted} crédits viennent d'être ajoutés à votre compte Sam Flash 2.0.`,
    );
    const mailNote = sent ? " E-mail envoyé." : " (E-mail non envoyé.)";
    return {
      ok: true as const,
      message:
        (isSubscription
          ? `Abonnement ${tier} activé jusqu'au ${new Date(endsAt as string).toLocaleDateString("fr-FR")} · ${creditsGranted} crédits ajoutés.`
          : `${creditsGranted} crédits ajoutés.`) + mailNote,
    };
  });
