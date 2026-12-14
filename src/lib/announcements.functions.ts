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

type AnnouncementInput = {
  subject: string;
  body: string;
  dryRun?: boolean;
  offset?: number; // index de départ dans la liste des destinataires
  limit?: number;  // taille du lot (max 100)
};

export const sendAnnouncementEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: AnnouncementInput) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const subject = (data.subject ?? "").trim();
    const body = (data.body ?? "").trim();
    if (!subject || !body) throw new Error("Objet et message requis");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = supabaseAdmin as any;
    const emails: string[] = [];
    for (let from = 0; ; from += 1000) {
      const { data: rows, error } = await db
        .from("profiles")
        .select("email")
        .not("email", "is", null)
        .order("id", { ascending: true })
        .range(from, from + 999);
      if (error) throw new Error(error.message);
      if (!rows?.length) break;
      for (const r of rows as { email: string | null }[]) {
        if (r.email) emails.push(r.email.toLowerCase().trim());
      }
      if (rows.length < 1000) break;
    }
    const recipients = [...new Set(emails)];
    if (data.dryRun) return { total: recipients.length, sent: 0, failed: 0, nextOffset: null as number | null };

    const start = Math.max(0, data.offset ?? 0);
    const size = Math.min(Math.max(1, data.limit ?? 50), 100);
    const end = Math.min(start + size, recipients.length);
    const { sendAdminDirectEmail } = await import("@/lib/services/brevo.server");
    let sent = 0;
    let failed = 0;
    for (const toEmail of recipients.slice(start, end)) {
      const res = await sendAdminDirectEmail({ toEmail, subject, messageBody: body });
      if (res.ok) sent++;
      else failed++;
      await new Promise((r) => setTimeout(r, 150));
    }
    return {
      total: recipients.length,
      sent,
      failed,
      nextOffset: end < recipients.length ? end : null,
    };
  });
