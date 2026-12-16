/**
 * Logique serveur de génération de médias (Fal.ai / Grok Imagine).
 * Règle de quota : la réservation est atomique puis remboursée intégralement
 * si le moteur échoue ou si le média n'est pas affichable.
 *
 * Limites offre découverte :
 *  - 5 images par jour
 *  - 9 vidéos par jour, avec une pause de 3 h après la 5ᵉ vidéo
 * Vidéos : 6 secondes maximum, 480p ou 720p.
 */

import { creditCostFor } from "@/lib/credits";
import { createKieCreatorTask, isKieCreatorModel } from "@/lib/services/kie-creator.server";
import { isPricedModel, generationCreditsFor, type PricedResolution } from "@/lib/creator-pricing";
import { isFeatureVisible, parseFeatureFlags } from "@/lib/feature-flags";
import { getCreditConfig } from "@/lib/credits.server";

export type GenerationInput = {
  prompt: string;
  mediaType: "image" | "video";
  resolution: string;
  duration: string;
  aspectRatio: string;
  imageUrl?: string | null;
  imageUrls?: string[] | null;
  videoUrl?: string | null;
  creatorMode?: "text" | "image" | "reference" | "clone" | null;
  project_id?: string | null;
  model?: string | null;
  wallet?: "creator" | "seller" | null;
};

export type GenerationRow = {
  id: string;
  prompt: string;
  media_type: string;
  resolution: string | null;
  duration: string | null;
  aspect_ratio: string | null;
  media_url: string | null;
  storage_path?: string | null;
  status: string;
  duration_seconds: number;
  error_message: string | null;
  created_at: string;
};

export type QuotaReason =
  | "insufficient_credits"
  | "image_daily"
  | "video_daily"
  | "video_pause"
  | "video_seconds"
  | "device_free_used"
  | "subscription_required"
  | "subscription_expired";

export type GenerationResult =
  | { ok: true; id: string | null; status: "ready" | "pending"; mediaUrl?: string; seconds: number }
  | {
      ok: false;
      reason: "quota";
      code: QuotaReason;
      retryAt: string | null;
      remainingSeconds?: number;
      limitSeconds?: number;
      message?: string | null;
    }
  | { ok: false; reason: "error"; message: string; id: string | null };


const SIGNED_URL_TTL = 60 * 60 * 6;

function extensionFor(contentType: string): string {
  if (contentType.includes("video")) return contentType.includes("webm") ? "webm" : "mp4";
  if (contentType.includes("jpeg") || contentType.includes("jpg")) return "jpg";
  if (contentType.includes("webp")) return "webp";
  return "png";
}

/** Régénère des URL signées fraîches à partir des chemins de stockage. */
export async function withFreshUrls<T extends GenerationRow>(rows: T[]): Promise<T[]> {
  const paths = rows.map((r) => r.storage_path).filter((p): p is string => Boolean(p));
  if (paths.length === 0) return rows;

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const signed = new Map<string, string>();

  await Promise.all(
    paths.map(async (path) => {
      const { data } = await supabaseAdmin.storage
        .from("generations")
        .createSignedUrl(path, SIGNED_URL_TTL);
      if (data?.signedUrl) signed.set(path, data.signedUrl);
    }),
  );

  return rows.map((row) =>
    row.storage_path && signed.has(row.storage_path)
      ? { ...row, media_url: signed.get(row.storage_path)! }
      : row,
  );
}

type MediaOutcome =
  | { ok: true; isImmediate: true; bytes: Uint8Array | null; contentType: string; mediaUrl: string | null }
  | { ok: true; isImmediate: false; requestId: string; statusUrl: string; responseUrl: string }
  | { ok: false; error: string };

/** Génération image : Fal.ai (Grok Imagine, repli Flux Schnell). */
async function generateImage(input: GenerationInput): Promise<MediaOutcome> {
  const { isFalConfigured, generateImageWithFal } = await import("@/lib/services/fal.server");
  if (!isFalConfigured()) {
    return { ok: false, error: "Le moteur de génération d'images n'est pas disponible." };
  }
  const result = await generateImageWithFal(input);
  if (!result.ok) return { ok: false, error: result.error };
  if (result.isImmediate) {
    return {
      ok: true,
      isImmediate: true,
      bytes: result.bytes,
      contentType: result.contentType,
      mediaUrl: result.bytes ? null : result.mediaUrl,
    };
  }
  return {
    ok: true,
    isImmediate: false,
    requestId: result.requestId,
    statusUrl: result.statusUrl,
    responseUrl: result.responseUrl,
  };
}

/** Génération vidéo : Fal.ai (text-to-video, image-to-video ou montage), ou KIE si le moteur KIE est actif. */
async function generateVideo(input: GenerationInput): Promise<MediaOutcome> {
  // Choix « Grok Imagine » dans la barre de saisie : passe toujours par KIE.
  if (isKieCreatorModel(input.model)) return generateVideoWithKieCreator(input);
  if (input.model === "grok-imagine") return generateVideoWithKie(input);
  if ((await currentVideoProvider()) === "kie") return generateVideoWithKie(input);
  const { isFalConfigured, generateVideoWithFal } = await import("@/lib/services/fal.server");
  if (!isFalConfigured()) {
    return { ok: false, error: "Le moteur de génération vidéo n'est pas disponible." };
  }
  const result = await generateVideoWithFal(input);
  if (!result.ok) return { ok: false, error: result.error };
  if (result.isImmediate) {
    return {
      ok: true,
      isImmediate: true,
      bytes: result.bytes,
      contentType: result.contentType,
      mediaUrl: result.bytes ? null : result.mediaUrl,
    };
  }
  return {
    ok: true,
    isImmediate: false,
    requestId: result.requestId,
    statusUrl: result.statusUrl,
    responseUrl: result.responseUrl,
  };
}

/** Moteur vidéo choisi dans le bureau d'administration. En cas d'erreur de lecture : Fal. */
async function currentVideoProvider(): Promise<"fal" | "kie"> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("app_settings")
      .select("generation_provider")
      .eq("id", "global")
      .maybeSingle();
    return data?.generation_provider === "kie" ? "kie" : "fal";
  } catch {
    return "fal";
  }
}

/** Vidéo via KIE (Grok Imagine). La tâche est suivie ensuite par finalizePendingRow (préfixe « kie: »). */
/** Seedance 2.0, Seedance 2.5 et Veo 3.1 via KIE. Montage et référence non encore branchés. */
async function generateVideoWithKieCreator(input: GenerationInput): Promise<MediaOutcome> {
  if (!isKieCreatorModel(input.model)) {
    return { ok: false, error: "Modèle vidéo inconnu." };
  }
  const resolution = input.resolution === "1080p" || input.resolution === "480p" ? input.resolution : "720p";
  const hasVideo = !!input.videoUrl;
  const list = input.imageUrls?.length ? input.imageUrls : input.imageUrl ? [input.imageUrl] : [];
  const mode = input.creatorMode ?? (hasVideo ? "clone" : list.length ? "image" : "text");
  const result = await createKieCreatorTask({
    model: input.model,
    mode,
    prompt: input.prompt,
    imageUrls: mode === "image" ? list.slice(0, 1) : mode === "reference" && input.model === "veo-3-1" ? list : [],
    referenceImageUrls: mode === "reference" && input.model !== "veo-3-1" ? list : [],
    videoUrls: hasVideo && input.videoUrl ? [input.videoUrl] : [],
    resolution,
    aspectRatio: input.aspectRatio,
    duration: secondsFor(input),
  });
  if (!result.ok) return { ok: false, error: result.message };
  return {
    ok: true,
    isImmediate: false,
    requestId: result.taskId,
    statusUrl: `kie:${result.taskId}`,
    responseUrl: `kie:${result.taskId}`,
  };
}

async function generateVideoWithKie(input: GenerationInput): Promise<MediaOutcome> {
  if (input.videoUrl) {
    return { ok: false, error: "Le montage vidéo n'est pas disponible avec le moteur KIE." };
  }
  const { createGrokVideoTask } = await import("@/lib/services/kie-video.server");
  const resolutions = ["480p", "720p", "1080p"] as const;
  const aspects = ["auto", "1:1", "16:9", "9:16", "3:2", "2:3"] as const;
  const resolution = (resolutions as readonly string[]).includes(input.resolution)
    ? (input.resolution as (typeof resolutions)[number])
    : "480p";
  const aspectRatio = (aspects as readonly string[]).includes(input.aspectRatio)
    ? (input.aspectRatio as (typeof aspects)[number])
    : "auto";

  const result = await createGrokVideoTask({
    prompt: input.prompt,
    imageUrls: input.imageUrl ? [input.imageUrl] : [],
    aspectRatio,
    resolution,
    duration: secondsFor(input),
  });
  if (!result.ok) return { ok: false, error: result.message };
  return {
    ok: true,
    isImmediate: false,
    requestId: result.taskId,
    statusUrl: `kie:${result.taskId}`,
    responseUrl: `kie:${result.taskId}`,
  };
}

/** Interroge KIE pour une tâche vidéo et la ramène au même format que Fal. */
async function checkKieStatus(
  taskId: string,
): Promise<
  | { status: "pending" }
  | { status: "error"; error: string }
  | { status: "completed"; bytes: null; contentType: string; mediaUrl: string | null }
> {
  const { getGrokVideoTask } = await import("@/lib/services/kie-video.server");
  const r = await getGrokVideoTask(taskId);
  if (!r.ok || r.state === "waiting") return { status: "pending" };
  if (r.state === "fail") return { status: "error", error: r.failMsg ?? "Génération refusée" };
  if (!r.resultUrl) return { status: "error", error: "Résultat introuvable" };
  return { status: "completed", bytes: null, contentType: "video/mp4", mediaUrl: r.resultUrl };
}

export function secondsFor(input: GenerationInput): number {
  if (input.mediaType !== "video") return 2;
  const parsed = Number.parseInt(input.duration, 10);
  // Couvre Grok (5, 8, 10), Seedance (4 à 30) et Veo (4, 6, 8).
  return Number.isInteger(parsed) && parsed >= 4 && parsed <= 30 ? parsed : 5;
}

/**
 * Les moteurs (KIE, Fal) ont besoin d'un lien public, pas d'une image encodée dans la requête.
 * La photo envoyée par le navigateur (data URL) est enregistrée d'abord, puis remplacée par son lien.
 */
async function toPublicInputUrl(value: string | null | undefined, userId: string): Promise<string | null> {
  if (!value) return null;
  if (!value.startsWith("data:")) return value;
  const match = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(value);
  if (!match) throw new Error("Format d'image non pris en charge.");
  const contentType = match[1];
  const bytes = new Uint8Array(Buffer.from(match[2], "base64"));
  if (bytes.byteLength === 0 || bytes.byteLength > 10 * 1024 * 1024) {
    throw new Error("Image vide ou trop lourde (10 Mo maximum).");
  }
  const path = `${userId}/inputs/${crypto.randomUUID()}.${extensionFor(contentType)}`;
  const r2 = await import("@/lib/services/r2.server");
  if (r2.isR2Configured()) {
    return await r2.uploadToR2(path, bytes, contentType);
  }
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error: upErr } = await supabaseAdmin.storage.from("generations").upload(path, bytes, { contentType });
  if (upErr) throw new Error("Impossible d'enregistrer la photo.");
  const { data: signed } = await supabaseAdmin.storage
    .from("generations")
    .createSignedUrl(path, SIGNED_URL_TTL);
  if (!signed?.signedUrl) throw new Error("Impossible de préparer la photo.");
  return signed.signedUrl;
}

/** Exécute une génération complète pour un utilisateur donné. */
export async function runGeneration(
  userId: string,
  input: GenerationInput,
): Promise<GenerationResult> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const seconds = secondsFor(input);
  const isVideo = input.mediaType === "video";

  const { data: profile } = await supabaseAdmin.from("profiles").select("role").eq("id", userId).maybeSingle();
  const isAdmin = profile?.role === "admin";

  // Durée par vidéo selon l'offre et le modèle : refus côté serveur (l'interface affiche déjà le cadenas).
  if (isVideo && !isAdmin) {
    const { activePlan } = await import("@/lib/access.server");
    const { clipCapFor } = await import("@/lib/video-duration-limits");
    const { plan } = await activePlan(userId);
    const cap = clipCapFor(plan, input.model as import("@/lib/creator-models").ModelId | undefined);
    if (seconds > cap) {
      return {
        ok: false,
        reason: "error",
        id: null,
        message: `Durée trop longue pour ton offre : ${cap} s maximum avec ce modèle. Passe à l'offre supérieure.`,
      };
    }
  }

  // Publication : les modèles créateur ne sont lancés que si l'interrupteur est publié (admin : toujours).
  if (isKieCreatorModel(input.model) || isPricedModel(input.model)) {
    const { data: flagRow } = await supabaseAdmin
      .from("app_settings")
      .select("feature_flags")
      .eq("id", "global")
      .maybeSingle();
    const flags = parseFeatureFlags((flagRow as { feature_flags?: unknown } | null)?.feature_flags);
    if (!isFeatureVisible("creator_studio", flags, isAdmin)) {
      return { ok: false, reason: "error", message: "Cette fonctionnalité n'est pas encore disponible.", id: null };
    }
  }

  // Contrôle d'accès préalable : aucun appel au moteur si l'utilisateur n'a
  // ni abonnement actif ni offre gratuite disponible sur cet appareil.
  const { checkGenerationAccess, freeCreditCost } = await import("@/lib/services/access.server");
  const access = await checkGenerationAccess(userId, input.mediaType, isVideo ? seconds : 0, {
    model: input.model,
    resolution: input.resolution,
    wallet: input.wallet === "seller" ? "seller" : "creator",
  });
  if (!access.allowed) {
    return {
      ok: false,
      reason: "quota",
      code: access.code as QuotaReason,
      retryAt: null,
      remainingSeconds: access.remainingSeconds,
      limitSeconds: access.limitSeconds,
      message: access.message,
    };
  }

  // Abonnés : décompte en crédits. Gratuit : quota existant inchangé.
  const isFreeUser = !isAdmin && access.planType === "free";
  let creditCost: number | null = !isAdmin
    ? isFreeUser
      ? freeCreditCost(input.mediaType)
      : (input.mediaType === "video" && isPricedModel(input.model)
          ? generationCreditsFor(input.model, (input.resolution === "1080p" || input.resolution === "480p" ? input.resolution : "720p") as PricedResolution, seconds)
          : null) ?? creditCostFor(input.mediaType, seconds, input.resolution, await getCreditConfig())
    : null;
  if (creditCost !== null) {
    const useSeller = input.wallet === "seller";
    const { data: spent, error: spendError } = useSeller
      ? await supabaseAdmin.rpc("spend_seller_credits", { p_user: userId, p_amount: creditCost })
      : await supabaseAdmin.rpc("spend_credits", {
          p_user: userId,
          p_amount: creditCost,
          p_ref: crypto.randomUUID(),
        });
    if (spendError) throw new Error(spendError.message);
    if (!spent) {
      return {
        ok: false,
        reason: "quota",
        code: "insufficient_credits",
        retryAt: null,
        remainingSeconds: 0,
        limitSeconds: 0,
      };
    }
  }
  if (creditCost === null && !isAdmin) {
  // Pas de limite quotidienne en secondes : seuls les crédits limitent la création.
  const enforceDailySeconds = false;
  if (isVideo && enforceDailySeconds) {
    // Pipeline strict : abonnement valide + solde de secondes suffisant,
    // vérifiés en base avant tout appel au moteur de génération.
    const { data: reserved, error: reserveError } = await supabaseAdmin.rpc(
      "reserve_video_seconds",
      { _user_id: userId, _seconds: seconds },
    );
    if (reserveError) throw new Error(reserveError.message);

    const row = Array.isArray(reserved) ? reserved[0] : reserved;
    if (!row?.allowed) {
      return {
        ok: false,
        reason: "quota",
        code: (row?.reason ?? "video_seconds") as QuotaReason,
        retryAt: row?.period_end ?? null,
        remainingSeconds: row?.remaining_seconds ?? 0,
        limitSeconds: row?.limit_seconds ?? 0,
      };
    }
  } else {
    const { data: reserved, error: reserveError } = await supabaseAdmin.rpc("reserve_media_quota", {
      _user_id: userId,
      _media_type: input.mediaType,
    });
    if (reserveError) throw new Error(reserveError.message);

    const row = Array.isArray(reserved) ? reserved[0] : reserved;
    if (!row?.allowed) {
      return {
        ok: false,
        reason: "quota",
        code: (row?.reason ?? "image_daily") as QuotaReason,
        retryAt: row?.retry_at ?? null,
      };
    }
  }
  }

  let debited = !isAdmin;
  const refund = async () => {
    if (!debited) return;
    debited = false;
    if (creditCost !== null && input.wallet === "seller") {
      await supabaseAdmin.rpc("add_seller_credits", { p_user: userId, p_amount: creditCost });
      return;
    }
    if (creditCost !== null) {
      await supabaseAdmin.rpc("add_credits", {
        p_user: userId,
        p_amount: creditCost,
        p_kind: "remboursement",
        p_ref: "echec-generation",
      });
      return;
    }
    if (isVideo) {
      await supabaseAdmin.rpc("refund_video_seconds", { _user_id: userId, _seconds: seconds });
    } else {
      await supabaseAdmin.rpc("refund_media_quota", {
        _user_id: userId,
        _media_type: input.mediaType,
      });
    }
  };


  const persist = async (fields: {
    mediaUrl: string | null;
    storagePath: string | null;
    status: string;
    errorMessage: string | null;
    providerTaskId?: string | null;
  }) => {
    const { data: inserted, error: insertError } = await supabaseAdmin
      .from("generations")
      .insert({
        user_id: userId,
        prompt: input.prompt,
        media_type: input.mediaType,
        resolution: input.resolution,
        duration: input.duration,
        aspect_ratio: input.aspectRatio,
        project_id: input.project_id || null,
        media_url: fields.mediaUrl,
        storage_path: fields.storagePath,
        duration_seconds: fields.status === "ready" ? seconds : 0,
        status: fields.status,
        error_message: fields.errorMessage,
        provider_task_id: fields.providerTaskId ?? null,
        credits_spent: creditCost,
      })
      .select("id")
      .single();
    if (insertError) {
      console.error("[GENERATION-PERSIST] insertion échouée:", insertError.message);
      return null;
    }
    return inserted?.id ?? null;
  };

  try {
    const outcome =
      input.mediaType === "image"
        ? await generateImage({ ...input, imageUrl: await toPublicInputUrl(input.imageUrl, userId) })
        : await generateVideo({
            ...input,
            imageUrl: await toPublicInputUrl(input.imageUrl, userId),
            imageUrls: input.imageUrls
              ? await Promise.all(input.imageUrls.map((u) => toPublicInputUrl(u, userId) as Promise<string>))
              : null,
          });
    if (!outcome.ok) throw new Error(outcome.error);

    if (outcome.isImmediate) {
      let mediaUrl = outcome.mediaUrl;
      let storagePath: string | null = null;
const r2 = await import("@/lib/services/r2.server");
      if (outcome.bytes && r2.isR2Configured()) {
        mediaUrl = await r2.uploadToR2(
          `${userId}/${crypto.randomUUID()}.${extensionFor(outcome.contentType)}`,
          outcome.bytes,
          outcome.contentType,
        );
        outcome.bytes = null;
      }
      if (outcome.bytes) {
        const path = `${userId}/${crypto.randomUUID()}.${extensionFor(outcome.contentType)}`;
        const { error: upErr } = await supabaseAdmin.storage
          .from("generations")
          .upload(path, outcome.bytes, { contentType: outcome.contentType });
        if (upErr) throw new Error(upErr.message);

        const { data: signed } = await supabaseAdmin.storage
          .from("generations")
          .createSignedUrl(path, SIGNED_URL_TTL);
        storagePath = path;
        mediaUrl = signed?.signedUrl ?? null;
      }

      if (!mediaUrl) throw new Error("Média indisponible : aucun crédit n'a été débité");

      const id = await persist({ mediaUrl, storagePath, status: "ready", errorMessage: null });
      if (!id) throw new Error("Enregistrement de la génération impossible");

      if (id) {
        await supabaseAdmin.from("community_gallery").insert({
          generation_id: id,
          user_id: userId,
          prompt: input.prompt,
          media_type: input.mediaType,
          media_url: mediaUrl,
          storage_path: storagePath,
          status: "en_attente",
        });
      }

      return { ok: true, id, status: "ready", mediaUrl, seconds };
    } else {
      // Async / queued case
      const payloadStr = JSON.stringify({
        request_id: outcome.requestId,
        status_url: outcome.statusUrl,
        response_url: outcome.responseUrl,
      });

      const id = await persist({
        mediaUrl: null,
        storagePath: null,
        status: "pending",
        errorMessage: `fal:${payloadStr}`,
        providerTaskId: outcome.requestId,
      });
      if (!id) throw new Error("Enregistrement de la génération impossible");

      return { ok: true, id, status: "pending", seconds };
    }
  } catch (error) {
    await refund();
    console.error("[GENERATION-ERROR] runGeneration failed:", error);
    const { sanitizeGenerationError } = await import("@/lib/services/fal.server");
    const sanitized = sanitizeGenerationError(error);
    const id = await persist({
      mediaUrl: null,
      storagePath: null,
      status: "error",
      errorMessage: sanitized,
    });
    return { ok: false, reason: "error", message: sanitized, id };
  }
}


/* ------------------------------------------------------------------ */
/* Finalisation des générations asynchrones (Fal.ai)                    */
/* ------------------------------------------------------------------ */

/** Au-delà de ce délai, une tâche encore "pending" est considérée comme perdue. */
const PENDING_TIMEOUT_MS = 10 * 60 * 1000;

type PendingRowInput = {
  id: string;
  user_id?: string;
  prompt: string;
  media_type: string;
  resolution?: string | null;
  duration: string | null;
  aspect_ratio: string | null;
  status: string;
  error_message: string | null;
  created_at: string;
};

export type PendingFinalizeResult =
  | { ok: true; status: "ready"; mediaUrl: string | null }
  | { ok: true; status: "pending" }
  | { ok: true; status: "error"; error: string }
  | { ok: false; error: string };

async function refundPendingRow(row: PendingRowInput, userId: string): Promise<void> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  if (row.media_type === "video") {
    const seconds = secondsFor({ mediaType: "video", duration: row.duration ?? "5" } as GenerationInput);
    await supabaseAdmin.rpc("refund_video_seconds", { _user_id: userId, _seconds: seconds });
  } else {
    await supabaseAdmin.rpc("refund_media_quota", { _user_id: userId, _media_type: row.media_type });
  }
}

/** Passe la ligne en "error" puis rembourse une seule fois (garde-fou contre les doublons). */
async function failPendingRow(
  row: PendingRowInput,
  userId: string,
  message: string,
): Promise<PendingFinalizeResult> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: claimed } = await supabaseAdmin
    .from("generations")
    .update({ status: "error", error_message: message })
    .eq("id", row.id)
    .eq("status", "pending")
    .select("id");
  if (claimed?.length) await refundPendingRow(row, userId);
  return { ok: true, status: "error", error: message };
}

export async function storeFinalMedia(
  userId: string,
  bytes: Uint8Array,
  contentType: string,
): Promise<{ mediaUrl: string | null; storagePath: string | null }> {
  const path = `${userId}/${crypto.randomUUID()}.${extensionFor(contentType)}`;
  const r2 = await import("@/lib/services/r2.server");
  if (r2.isR2Configured()) {
    const url = await r2.uploadToR2(path, bytes, contentType);
    return { mediaUrl: url, storagePath: null };
  }
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error: upErr } = await supabaseAdmin.storage.from("generations").upload(path, bytes, { contentType });
  if (upErr) throw new Error(upErr.message);
  const { data: signed } = await supabaseAdmin.storage
    .from("generations")
    .createSignedUrl(path, SIGNED_URL_TTL);
  return { mediaUrl: signed?.signedUrl ?? null, storagePath: path };
}

/**
 * Interroge Fal.ai pour une ligne "pending" (error_message = "fal:{...}").
 * - terminée : média stocké, ligne passée en "ready", ajoutée à la galerie
 * - en échec : ligne en "error", crédit remboursé
 * - en cours : "pending" (sauf si trop ancienne : traitée comme perdue et remboursée)
 */
export async function finalizePendingRow(
  row: PendingRowInput,
  userId: string,
): Promise<PendingFinalizeResult> {
  if (row.status !== "pending") {
    return row.status === "ready"
      ? { ok: true, status: "ready", mediaUrl: null }
      : { ok: true, status: "error", error: row.error_message ?? "Génération indisponible" };
  }

  const genericError =
    "Une erreur est survenue pendant la génération. Réessayez. Vos crédits ne sont pas décomptés.";
  const raw = row.error_message ?? "";
  if (!raw.startsWith("fal:")) return { ok: false, error: "Pas de tâche asynchrone associée" };

  let payload: { status_url?: string; response_url?: string };
  try {
    payload = JSON.parse(raw.slice(4));
  } catch {
    return failPendingRow(row, userId, genericError);
  }
  if (!payload.status_url || !payload.response_url) {
    return failPendingRow(row, userId, genericError);
  }

  const { checkModelStatus, sanitizeGenerationError } = await import("@/lib/services/fal.server");
  const kind = row.media_type === "video" ? "video" : "image";
  const result = payload.status_url.startsWith("kie:")
    ? await checkKieStatus(payload.status_url.slice(4))
    : await checkModelStatus(payload.status_url, payload.response_url, kind);

  if (result.status === "pending") {
    const age = Date.now() - new Date(row.created_at).getTime();
    if (age < PENDING_TIMEOUT_MS) return { ok: true, status: "pending" };
    return failPendingRow(
      row,
      userId,
      "La génération a pris trop de temps. Réessayez. Vos crédits ne sont pas décomptés.",
    );
  }

  if (result.status === "error") {
    console.error("[generation] échec fournisseur", row.id, result.error);
    return failPendingRow(row, userId, sanitizeGenerationError(result.error));
  }

  // status === "completed"
  const stored = result.bytes
    ? await storeFinalMedia(userId, result.bytes, result.contentType)
    : await storeRemoteMedia(userId, result.mediaUrl);
  if (!stored.mediaUrl) {
    return failPendingRow(row, userId, "Média généré mais inaccessible. Vos crédits ne sont pas décomptés.");
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: claimed } = await supabaseAdmin
    .from("generations")
    .update({
      status: "ready",
      media_url: stored.mediaUrl,
      storage_path: stored.storagePath,
      error_message: null,
      duration_seconds:
        row.media_type === "video"
          ? secondsFor({ mediaType: "video", duration: row.duration ?? "5" } as GenerationInput)
          : 0,
    })
    .eq("id", row.id)
    .eq("status", "pending")
    .select("id");

  if (claimed?.length) {
    await supabaseAdmin.from("community_gallery").insert({
      generation_id: row.id,
      user_id: userId,
      prompt: row.prompt,
      media_type: row.media_type,
      media_url: stored.mediaUrl,
      storage_path: stored.storagePath,
      status: "en_attente",
    });
  }

  return { ok: true, status: "ready", mediaUrl: stored.mediaUrl };
}


/** Copie un média distant chez nous. Si la copie échoue, on garde l'URL fournisseur. */
async function storeRemoteMedia(
  userId: string,
  url: string | null,
): Promise<{ mediaUrl: string | null; storagePath: string | null }> {
  if (!url) return { mediaUrl: null, storagePath: null };
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const bytes = new Uint8Array(await res.arrayBuffer());
    return await storeFinalMedia(userId, bytes, res.headers.get("content-type") ?? "video/mp4");
  } catch (e) {
    console.error("[generation] copie du média impossible, URL fournisseur conservée", e);
    return { mediaUrl: url, storagePath: null };
  }
}

/**
 * Vidéos perdues : marquées en échec (délai dépassé) alors que le fournisseur a fini.
 * Elles sont livrées sans être recréditées, car le remboursement a déjà eu lieu.
 */
export async function recoverLostKieGenerations(): Promise<{ checked: number; recovered: number; waiting: number }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const since = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();
  const { data: rows } = await supabaseAdmin
    .from("generations")
    .select("id, user_id, duration, provider_task_id")
    .eq("status", "error")
    .eq("media_type", "video")
    .not("provider_task_id", "is", null)
    .gte("created_at", since)
    .limit(30);

  const out = { checked: 0, recovered: 0, waiting: 0 };
  for (const row of (rows ?? []) as { id: string; user_id: string; duration: string | null; provider_task_id: string }[]) {
    out.checked++;
    const r = await checkKieStatus(row.provider_task_id);
    if (r.status !== "completed" || !r.mediaUrl) {
      out.waiting++;
      continue;
    }
    const stored = await storeRemoteMedia(row.user_id, r.mediaUrl);
    if (!stored.mediaUrl) {
      out.waiting++;
      continue;
    }
    const { data: claimed } = await supabaseAdmin
      .from("generations")
      .update({
        status: "ready",
        media_url: stored.mediaUrl,
        storage_path: stored.storagePath,
        error_message: null,
        duration_seconds: secondsFor({ mediaType: "video", duration: row.duration ?? "5" } as GenerationInput),
      })
      .eq("id", row.id)
      .eq("status", "error")
      .select("id");
    if (claimed?.length) out.recovered++;
  }
  return out;
}

/** Point d'entrée planifié : termine les créations en attente et récupère les vidéos perdues. */
export async function runGenerationRecovery() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const before = new Date(Date.now() - 2 * 60 * 1000).toISOString();
  const { data: pending } = await supabaseAdmin
    .from("generations")
    .select("*")
    .eq("status", "pending")
    .like("error_message", "fal:%")
    .lt("created_at", before)
    .order("created_at", { ascending: false })
    .limit(50);

  let ready = 0;
  let failed = 0;
  let waiting = 0;
  for (const row of pending ?? []) {
    const r = await finalizePendingRow(row as never, row.user_id);
    if (r.ok && r.status === "ready") ready += 1;
    else if (r.ok && r.status === "error") failed += 1;
    else waiting += 1;
  }
  const lost = await recoverLostKieGenerations();
  return { pending: { checked: pending?.length ?? 0, ready, failed, waiting }, lost };
}

/**
 * Récupère une génération précise (owner) : en attente → finalisation ; en échec avec identifiant
 * fournisseur → livraison si le fournisseur a terminé, sans recréditer.
 */
export async function recoverGenerationById(
  id: string,
): Promise<{ ok: true; outcome: "ready" | "pending" | "failed" | "unrecoverable"; message: string } | { ok: false; message: string }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: row } = await supabaseAdmin.from("generations").select("*").eq("id", id).maybeSingle();
  if (!row) return { ok: false, message: "Génération introuvable." };

  if (row.status === "pending") {
    const r = await finalizePendingRow(row as never, row.user_id);
    if (!r.ok) return { ok: false, message: r.error };
    if (r.status === "ready") return { ok: true, outcome: "ready", message: "Vidéo récupérée." };
    if (r.status === "error") return { ok: true, outcome: "failed", message: r.error };
    return { ok: true, outcome: "pending", message: "Toujours en cours chez le fournisseur." };
  }

  if (row.status === "error" && row.media_type === "video") {
    if (!row.provider_task_id) {
      return { ok: true, outcome: "unrecoverable", message: "Pas d'identifiant fournisseur : génération trop ancienne pour être retrouvée." };
    }
    const r = await checkKieStatus(row.provider_task_id);
    if (r.status === "error") return { ok: true, outcome: "failed", message: r.error };
    if (r.status === "pending") return { ok: true, outcome: "pending", message: "Toujours en cours chez le fournisseur." };
    const stored = await storeRemoteMedia(row.user_id, r.mediaUrl);
    if (!stored.mediaUrl) return { ok: true, outcome: "pending", message: "Résultat reçu mais copie impossible. Réessaie." };
    const { data: claimed } = await supabaseAdmin
      .from("generations")
      .update({
        status: "ready",
        media_url: stored.mediaUrl,
        storage_path: stored.storagePath,
        error_message: null,
        duration_seconds: secondsFor({ mediaType: "video", duration: row.duration ?? "5" } as GenerationInput),
      })
      .eq("id", row.id)
      .eq("status", "error")
      .select("id");
    return claimed?.length
      ? { ok: true, outcome: "ready", message: "Vidéo récupérée et ajoutée à tes créations." }
      : { ok: false, message: "Cette génération a déjà été mise à jour." };
  }

  return { ok: true, outcome: "failed", message: row.error_message ?? "Aucune récupération possible." };
}
