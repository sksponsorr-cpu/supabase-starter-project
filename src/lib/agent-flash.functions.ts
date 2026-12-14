import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { AGENT_FLASH_SKILLS } from "@/lib/agent-flash/skills";

/** Skills saisis dans le bureau d'administrateur, sinon le texte par défaut du code. */
async function loadSkills(): Promise<string> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data } = await (supabaseAdmin as any).from("agent_flash_skills").select("content").eq("id", "default").maybeSingle();
    if (data?.content && String(data.content).trim().length >= 20) return String(data.content);
  } catch (error) {
    console.error("[agent-flash] skills indisponibles", error);
  }
  return AGENT_FLASH_SKILLS;
}

/** Lien vers un fichier vidéo, si la réponse en contient un. */
function findVideoUrl(text: string): string | null {
  const m = text.match(/https?:\/\/[^\s)"'<>]+\.(?:mp4|webm|mov)(?:\?[^\s)"'<>]*)?/i);
  return m ? m[0] : null;
}

const MODEL_URL = "https://api.kie.ai/gemini/v1/models/gemini-4-neon:streamGenerateContent";
const ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGES = 3;
const MAX_B64_CHARS = 6_000_000;

type AgentInput = {
  mode: "ad" | "edit";
  brief: string;
  duration: number;
  style: string;
  format: string;
  images: { mime: string; data: string }[];
};

const MODE_PROMPTS: Record<AgentInput["mode"], string> = {
  ad: "Mission : créer une publicité animée (motion design) pour le produit décrit. Donne le scénario scène par scène, les animations, les textes et le prompt final.",
  edit: "Mission : monter une vidéo à partir des éléments fournis. Donne le découpage, l'ordre des plans, les transitions, le rythme et les instructions de montage.",
};

export const runAgentFlash = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: AgentInput) => input)
  .handler(async ({ data }) => {
    const brief = (data.brief ?? "").trim();
    if (brief.length < 10) return { ok: false as const, message: "Décrivez votre projet (10 caractères minimum)." };
    if (brief.length > 4000) return { ok: false as const, message: "Description trop longue (4 000 caractères maximum)." };
    if (data.images.length > MAX_IMAGES) return { ok: false as const, message: `${MAX_IMAGES} images maximum.` };
    for (const img of data.images) {
      if (!ALLOWED_MIME.includes(img.mime)) return { ok: false as const, message: "Format d'image non accepté (JPG, PNG ou WebP)." };
      if (img.data.length > MAX_B64_CHARS) return { ok: false as const, message: "Une image est trop lourde (4 Mo maximum)." };
    }

    const key = process.env["KIE_API_KEY"];
    if (!key) return { ok: false as const, message: "Service indisponible pour le moment." };

    const skills = await loadSkills();
    const instructions = `${skills}\n\n${MODE_PROMPTS[data.mode]}\nDurée visée : ${data.duration} s. Style : ${data.style}. Format : ${data.format}.`;
    const parts: Record<string, unknown>[] = [{ text: `${instructions}\n\nBrief :\n${brief}` }];
    for (const img of data.images) parts.push({ inline_data: { mime_type: img.mime, data: img.data } });

    try {
      const res = await fetch(MODEL_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          stream: false,
          contents: [{ role: "user", parts }],
          generationConfig: { thinkingConfig: { includeThoughts: false, thinkingLevel: "high" } },
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        code?: number;
        msg?: string;
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      // Les erreurs arrivent avec HTTP 200 : on lit le code applicatif.
      if (!res.ok || (json.code !== undefined && json.code !== 200)) {
        console.error("[agent-flash] KIE", res.status, json.code, json.msg);
        return { ok: false as const, message: "L'agent n'a pas pu répondre. Réessayez dans un instant." };
      }
      const text = (json.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("").trim();
      if (!text) return { ok: false as const, message: "Réponse vide. Reformulez votre brief." };
      return { ok: true as const, plan: text, videoUrl: findVideoUrl(text) };
    } catch (error) {
      console.error("[agent-flash] réseau", error);
      return { ok: false as const, message: "Connexion impossible. Réessayez." };
    }
  });
