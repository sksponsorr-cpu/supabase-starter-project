// Chat IA retiré : accès désactivé.
import { createServerFn } from "@tanstack/react-start";

export const aiAccess = createServerFn({ method: "GET" })
  .inputValidator((d: any) => d ?? {})
  .handler(async () => ({ allowed: false, reason: "bientôt disponible" }));
