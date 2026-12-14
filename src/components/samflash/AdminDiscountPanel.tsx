import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { adminListDiscounts, adminSetDiscount } from "@/lib/discounts.functions";

type Row = { id: string; label: string; amount_eur: number; discount_percent: number; sort_order: number };

/** Réductions par forfait : la valeur saisie ici s'applique sur la page des abonnements et au paiement. */
export function AdminDiscountPanel() {
  const list = useServerFn(adminListDiscounts);
  const save = useServerFn(adminSetDiscount);
  const [rows, setRows] = useState<Row[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    list({})
      .then((r) => {
        setRows(r);
        setDrafts(Object.fromEntries(r.map((x) => [x.id, String(x.discount_percent)])));
      })
      .catch((e) => setMessage(e instanceof Error ? e.message : "Chargement impossible."));
  }, [list]);

  async function onSave(id: string) {
    setBusyId(id);
    setMessage(null);
    try {
      const r = await save({ data: { id, percent: Number(drafts[id]) } });
      setRows((prev) => prev.map((x) => (x.id === id ? { ...x, discount_percent: r.percent } : x)));
      setMessage("Réduction enregistrée.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Enregistrement impossible.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="glass mx-auto mt-6 max-w-2xl rounded-3xl p-6 space-y-4">
      <div>
        <h2 className="text-xl font-bold">Réductions par forfait</h2>
        <p className="text-sm text-muted-foreground">Appliquées sur la page des abonnements et au paiement. 0 = pas de réduction.</p>
      </div>
      <div className="space-y-2">
        {rows.map((r) => (
          <div key={r.id} className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
            <div>
              <p className="font-semibold">{r.label}</p>
              <p className="text-xs text-muted-foreground">Actuel : -{r.discount_percent} %</p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                max={100}
                value={drafts[r.id] ?? ""}
                onChange={(e) => setDrafts((d) => ({ ...d, [r.id]: e.target.value }))}
                className="w-20 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-right text-sm outline-none focus:border-primary"
              />
              <span className="text-sm">%</span>
              <button
                type="button"
                disabled={busyId === r.id}
                onClick={() => onSave(r.id)}
                className="rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground disabled:opacity-50"
              >
                Enregistrer
              </button>
            </div>
          </div>
        ))}
      </div>
      {message && <p className="text-sm text-muted-foreground">{message}</p>}
    </section>
  );
}
