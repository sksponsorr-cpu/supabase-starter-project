import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { adminFindUserByEmail, adminGrantCustomPlan } from "@/lib/admin-credits.functions";

/** Activer un abonnement pour un compte : recherche par e-mail, puis durée, crédits et motif. */
export function AdminActivatePlanPanel() {
  const find = useServerFn(adminFindUserByEmail);
  const grant = useServerFn(adminGrantCustomPlan);
  const [email, setEmail] = useState("");
  const [userId, setUserId] = useState<string | null>(null);
  const [userLabel, setUserLabel] = useState<string>("");
  const [months, setMonths] = useState(1);
  const [credits, setCredits] = useState(150);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function search() {
    setBusy(true);
    setMessage(null);
    setUserId(null);
    try {
      const r = await find({ data: { email: email.trim() } });
      if (!r.ok) {
        setMessage(r.message);
        return;
      }
      setUserId((r.user as { id?: string }).id ?? null);
      setUserLabel(((r.user as { email?: string | null }).email ?? email) as string);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Recherche impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function activate() {
    if (!userId) return;
    if (!window.confirm(`Activer ${months} mois et ajouter ${credits} crédits pour ${userLabel} ?`)) return;
    setBusy(true);
    setMessage(null);
    try {
      const r = await grant({ data: { userId, credits, months, reason } });
      setMessage(r.ok ? "Abonnement activé et crédits ajoutés." : r.message);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Activation impossible.");
    } finally {
      setBusy(false);
    }
  }

  const canActivate = !!userId && reason.trim().length >= 3 && credits >= 1 && !busy;

  return (
    <section className="glass mx-auto mt-6 max-w-2xl rounded-3xl p-6 space-y-4">
      <div>
        <h2 className="text-xl font-bold">Activer un forfait</h2>
        <p className="text-sm text-muted-foreground">Utile après un paiement manuel, ou pour offrir un abonnement. L'action est journalisée.</p>
      </div>

      <div className="flex gap-2">
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="E-mail du compte"
          className="flex-1 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm outline-none focus:border-primary"
        />
        <button type="button" disabled={busy || !email.trim()} onClick={search} className="rounded-full border border-white/15 px-5 text-sm font-semibold disabled:opacity-50">
          Rechercher
        </button>
      </div>

      {userId && (
        <div className="space-y-3 rounded-2xl border border-emerald-400/25 bg-emerald-400/5 p-4">
          <p className="text-sm">Compte trouvé : <span className="font-semibold">{userLabel}</span></p>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 text-xs text-muted-foreground">
              Durée (mois)
              <select value={months} onChange={(e) => setMonths(Number(e.target.value))} className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-foreground">
                {[1, 2, 3, 6, 12].map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </label>
            <label className="space-y-1 text-xs text-muted-foreground">
              Crédits à ajouter
              <input type="number" min={1} value={credits} onChange={(e) => setCredits(Number(e.target.value))} className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-foreground" />
            </label>
          </div>
          <label className="block space-y-1 text-xs text-muted-foreground">
            Motif (obligatoire)
            <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex. paiement manuel reçu, réf. sf-…" className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-foreground" />
          </label>
          <button type="button" disabled={!canActivate} onClick={activate} className="w-full rounded-full bg-primary py-3 text-sm font-bold text-primary-foreground disabled:opacity-50">
            Activer l'abonnement
          </button>
        </div>
      )}

      {message && <p className="text-sm text-muted-foreground">{message}</p>}
    </section>
  );
}
