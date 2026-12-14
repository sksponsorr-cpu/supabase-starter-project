import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { adminListManualOrders, adminMarkOrderPaid } from "@/lib/manual-orders.functions";

type Order = { id: string; user_id: string; price_id: string; period: string; amount_local: number; currency: string; credits: number; created_at: string };

/** Commandes en paiement manuel (Guinée) à valider après réception du paiement. */
export function AdminManualOrdersPanel() {
  const list = useServerFn(adminListManualOrders);
  const markPaid = useServerFn(adminMarkOrderPaid);
  const [orders, setOrders] = useState<Order[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = () =>
    list({})
      .then(setOrders)
      .catch((e) => setMessage(e instanceof Error ? e.message : "Chargement impossible."));

  useEffect(() => {
    void load();
  }, []);

  async function onPaid(id: string) {
    if (!window.confirm("Confirmer que le paiement a bien été reçu ? Les crédits seront ajoutés.")) return;
    setBusy(id);
    setMessage(null);
    try {
      await markPaid({ data: { id } });
      setMessage("Commande validée. Crédits ajoutés.");
      await load();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Validation impossible.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="glass mx-auto mt-6 max-w-2xl rounded-3xl p-6 space-y-4">
      <div>
        <h2 className="text-xl font-bold">Paiements manuels (Guinée)</h2>
        <p className="text-sm text-muted-foreground">Après réception du paiement, validez la commande pour ajouter les crédits. Pensez à activer l'abonnement si besoin.</p>
      </div>
      {orders.length === 0 && <p className="text-sm text-muted-foreground">Aucune commande en attente.</p>}
      <div className="space-y-2">
        {orders.map((o) => (
          <div key={o.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
            <div>
              <p className="font-mono text-sm font-bold">{o.id}</p>
              <p className="text-xs text-muted-foreground">
                {o.price_id} · {o.period === "yearly" ? "annuel" : "mensuel"} · {o.amount_local.toLocaleString("fr-FR")} {o.currency} · {o.credits} crédits
              </p>
            </div>
            <button
              type="button"
              disabled={busy === o.id}
              onClick={() => onPaid(o.id)}
              className="rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground disabled:opacity-50"
            >
              Marquer payé
            </button>
          </div>
        ))}
      </div>
      {message && <p className="text-sm text-muted-foreground">{message}</p>}
    </section>
  );
}
