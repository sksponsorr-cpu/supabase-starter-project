import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { OWNER_EMAILS } from "@/lib/owners";
import { AGENT_FLASH_SKILLS } from "@/lib/agent-flash/skills";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function assertAdmin(context: any) {
  const claims = context.claims as { email?: unknown } | null;
  const email = typeof claims?.email === "string" ? claims.email.toLowerCase().trim() : "";
  if (email && OWNER_EMAILS.includes(email)) return;
  const { data, error } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (error || data !== true) throw new Error("Accès refusé");
}

export const adminGetAgentSkills = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data } = await (supabaseAdmin as any).from("agent_flash_skills").select("content, updated_at").eq("id", "default").maybeSingle();
    return {
      content: (data?.content as string | undefined) ?? AGENT_FLASH_SKILLS,
      updatedAt: (data?.updated_at as string | undefined) ?? null,
      isCustom: !!data,
    };
  });

export const adminSaveAgentSkills = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { content: string }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const content = (data.content ?? "").trim();
    if (content.length < 20) throw new Error("Les skills doivent contenir au moins 20 caractères.");
    if (content.length > 100000) throw new Error("Skills trop longs (100 000 caractères maximum).");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabaseAdmin as any)
      .from("agent_flash_skills")
      .upsert({ id: "default", content, updated_at: new Date().toISOString() });
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });
