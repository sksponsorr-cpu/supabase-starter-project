/** Numéro WhatsApp du support, au format international sans + (ex. 2376XXXXXXXX). Défini dans .env : VITE_SUPPORT_WHATSAPP. */
export const SUPPORT_WHATSAPP = ((import.meta.env["VITE_SUPPORT_WHATSAPP"] as string | undefined))?.replace(/\D/g, "") ?? "";
