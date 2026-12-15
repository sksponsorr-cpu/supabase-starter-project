import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check, Globe2, Sparkles } from "lucide-react";
import { listPrices, quotePrice, type PriceRow } from "@/lib/payments.functions";
import { SUPPORTED_COUNTRIES, getFlagEmoji, formatLocalAmount, findCountry } from "@/lib/payments/countries";
import { AVANTAGES } from "@/lib/plan-features";
import { CheckoutSheet } from "@/components/samflash/CheckoutSheet";

type Period = "monthly" | "yearly";
type Quote = { amountLocal: number; originalLocal: number | null; currency: string; discountPercent: number; discountEur: number; credits: number };

/** Couleurs des cartes, dans l'ordre des offres (la première est bleue, la deuxième verte, la troisième jaune). */
const TEINTES = [
  { carte: "bg-[#14233a]", titre: "text-sky-300", bouton: "bg-white text-black" },
  { carte: "bg-[#c8f04a]", titre: "text-[#11170a]", bouton: "bg-white text-black" },
  { carte: "bg-[#1f1530]", titre: "text-pink-300", bouton: "bg-white text-black" },
];

/**
 * Page des offres façon Higgsfield : bascule mensuel/annuel, cartes défilantes colorées,
 * tableau de comparaison. Les prix viennent de la base et sont convertis dans la devise du pays.
 */
export function SubscriptionsPage({ initialPlan }: { initialPlan?: string }) {
  const fetchPrices = useServerFn(listPrices);
  const fetchQuote = useServerFn(quotePrice);
  const [rows, setRows] = useState<PriceRow[]>([]);
  const [country, setCountry] = useState<string>("CM");
  const [period, setPeriod] = useState<Period>("monthly");
  const [quotes, setQuotes] = useState<Record<string, Quote | null>>({});
  const [raisons, setRaisons] = useState<Record<string, string>>({});
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);
  const [checkout, setCheckout] = useState<string | null>(initialPlan ?? null);
  const [actif, setActif] = useState(0);
  const piste = useRef<HTMLDivElement>(null);

  const maxReduction = Math.max(0, ...Object.values(quotes).map((q) => q?.discountPercent ?? 0));
  const pays = findCountry(country);
  const manuel = !!pays?.manual;

  useEffect(() => {
    setChargement(true);
    setErreur(null);
    fetchPrices({})
      .then((r) => setRows(r))
      .catch(() => setErreur("Impossible de charger les offres pour le moment."))
      .finally(() => setChargement(false));
  }, [fetchPrices]);

  useEffect(() => {
    let vivant = true;
    setQuotes({});
    setRaisons({});
    Promise.all(
      rows.map((r) =>
        fetchQuote({ data: { productId: r.id, countryCode: country, period } })
          .then((q) => [r.id, q.ok ? (q as unknown as Quote) : null, q.ok ? "" : q.message] as const)
          .catch(() => [r.id, null, "Prix indisponible pour le moment."] as const),
      ),
    ).then((paires) => {
      if (!vivant) return;
      setQuotes(Object.fromEntries(paires.map(([id, q]) => [id, q])));
      setRaisons(Object.fromEntries(paires.map(([id, , m]) => [id, m])));
    });
    return () => {
      vivant = false;
    };
  }, [rows, country, period, fetchQuote]);

  const surScroll = () => {
    const el = piste.current;
    if (!el || !el.children[1]) return;
    const pas = (el.children[1] as HTMLElement).offsetLeft - (el.children[0] as HTMLElement).offsetLeft;
    setActif(Math.round(el.scrollLeft / pas));
  };

  return (
    <div className="min-h-screen bg-[#05060b] text-white">
      <main className="mx-auto max-w-md px-4 pb-24 pt-6">
        {maxReduction > 0 && (
          <p className="text-center text-sm font-semibold text-white/80">
            Réduction sur les forfaits <span className="font-black text-[#c8f04a]">jusqu'à -{maxReduction}%</span>
          </p>
        )}

        <h1 className="mt-3 text-center text-[30px] font-extrabold leading-tight">
          Tous les outils IA dans un seul abonnement
        </h1>

        <label className="mt-5 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3">
          <Globe2 className="h-4 w-4 text-white/60" />
          <select value={country} onChange={(e) => setCountry(e.target.value)} className="w-full bg-transparent text-sm outline-none">
            {SUPPORTED_COUNTRIES.map((c) => (
              <option key={c.code} value={c.code} className="bg-[#0b0d16]">
                {getFlagEmoji(c.code)} {c.name} · {c.currency}{c.manual ? " (paiement manuel)" : ""}
              </option>
            ))}
          </select>
        </label>

        <div className="mx-auto mt-6 grid max-w-[340px] grid-cols-2 rounded-full border border-white/10 bg-white/[0.04] p-1">
          {(["monthly", "yearly"] as Period[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`flex items-center justify-center gap-2 rounded-full py-2.5 text-sm font-bold transition-colors ${period === p ? "bg-white text-black" : "text-white/60"}`}
            >
              {p === "monthly" ? "Mensuel" : "Annuel"}
              {p === "yearly" && maxReduction > 0 && (
                <span className="rounded-md bg-[#ff2d55] px-1.5 py-0.5 text-[10px] font-black text-white">-{maxReduction}%</span>
              )}
            </button>
          ))}
        </div>

        {/* Cartes : hauteur fixe dès le départ, donc rien ne bouge au chargement */}
        <div className="mt-7 min-h-[430px]">
          {chargement ? (
            <div aria-busy="true" className="flex gap-4 overflow-hidden">
              <div className="h-[420px] w-[82%] shrink-0 animate-pulse rounded-[28px] bg-white/[0.06]" />
              <div className="h-[420px] w-[82%] shrink-0 animate-pulse rounded-[28px] bg-white/[0.06]" />
            </div>
          ) : erreur ? (
            <div className="rounded-3xl border border-white/10 p-6 text-center text-sm text-white/70">
              <p>{erreur}</p>
              <button type="button" onClick={() => window.location.reload()} className="mt-4 rounded-full bg-white px-5 py-2 font-bold text-black">Réessayer</button>
            </div>
          ) : rows.length === 0 ? (
            <p className="text-center text-sm text-white/60">Aucune offre n'est disponible pour le moment.</p>
          ) : (
            <>
              <div ref={piste} onScroll={surScroll} className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {rows.map((r, i) => {
                  const q = quotes[r.id];
                  const t = TEINTES[Math.min(i, TEINTES.length - 1)] ?? TEINTES[0]!;
                  const sombre = i !== 1;
                  const texte = sombre ? "text-white" : "text-[#11170a]";
                  const doux = sombre ? "text-white/60" : "text-[#11170a]/70";
                  return (
                    <article key={r.id} className={`relative w-[82%] shrink-0 snap-center overflow-hidden rounded-[28px] p-6 ${t.carte} ${texte}`}>
                      {i === 1 && (
                        <span className="absolute right-4 top-4 flex items-center gap-1 rounded-full bg-white/25 px-3 py-1 text-[11px] font-bold text-[#11170a]">
                          <Sparkles className="h-3 w-3" />Most popular
                        </span>
                      )}
                      <p className={`text-2xl font-extrabold ${i === 1 ? "text-[#11170a]" : t.titre}`}>{r.label}</p>
                      <p className={`mt-1 text-sm ${doux}`}>{r.tier === "pro" ? "Pour les créateurs" : "Pour créer chaque jour"}</p>

                      <div className="mt-6 min-h-[64px]">
                        {q ? (
                          <>
                            {q.discountPercent > 0 && q.originalLocal != null && (
                              <p className={`text-base line-through ${doux}`}>{formatLocalAmount(q.originalLocal, q.currency)}</p>
                            )}
                            <p className="text-[34px] font-black tracking-tight">
                              {formatLocalAmount(q.amountLocal, q.currency)}
                              <span className={`ml-1 text-sm font-medium ${doux}`}>/ {period === "yearly" ? "an" : "mois"}</span>
                            </p>
                            {q.discountPercent > 0 && (
                              <p className="mt-1 text-xs font-bold text-[#c8f04a]">Réduction de {q.discountPercent} %</p>
                            )}
                          </>
                        ) : (
                          <p className={`text-sm ${doux}`}>{manuel ? "Prix sur demande" : raisons[r.id] || "Prix en cours de calcul…"}</p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setCheckout(r.id)}
                        disabled={!q && !manuel}
                        className={`mt-4 w-full rounded-full py-3 text-sm font-extrabold transition-transform active:scale-[.97] disabled:opacity-50 ${t.bouton}`}
                      >
                        {manuel ? "Demander le paiement manuel" : `Choisir ${r.label}`}
                      </button>

                      {/* Liste à l'image de Higgsfield : une ligne par avantage */}
                      <ul className="mt-6 space-y-3 border-t border-current/15 pt-5">
                        {q && (
                          <li className="flex items-center gap-2 text-base font-bold">
                            <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full ${i === 1 ? "bg-[#11170a] text-[#c8f04a]" : "bg-[#c8f04a] text-black"}`}>✦</span>
                            {q.credits.toLocaleString("fr-FR")} crédits / mois
                          </li>
                        )}
                        {(AVANTAGES[r.id] ?? []).slice(0, 3).map((f) => (
                          <li key={f.titre} className={`flex items-start gap-2 text-sm ${doux}`}>
                            <Check className="mt-0.5 h-4 w-4 shrink-0" />
                            <span>
                              {f.titre}
                              {f.bientot && <span className="ml-1 rounded bg-white/15 px-1 text-[10px] font-bold">Bientôt</span>}
                              {f.sous && <span className="block text-xs opacity-70">{f.sous}</span>}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </article>
                  );
                })}
              </div>
              <div className="mt-4 flex justify-center gap-2">
                {rows.map((r, i) => (
                  <span key={r.id} className={`h-1.5 rounded-full transition-all duration-300 ${i === actif ? "w-5 bg-white" : "w-1.5 bg-white/30"}`} />
                ))}
              </div>
            </>
          )}
        </div>

        {/* Tableau de comparaison, avec un bouton par colonne */}
        {!chargement && rows.length > 0 && (
          <section className="mt-10 overflow-hidden rounded-3xl border border-white/10">
            <div className="grid grid-cols-[1.2fr_1fr_1fr] gap-2 px-4 py-4">
              <span className="text-xs text-white/50">Comparer</span>
              {rows.slice(0, 2).map((r) => (
                <div key={r.id} className="text-center">
                  <p className="text-sm font-bold">{r.label}</p>
                  <button type="button" onClick={() => setCheckout(r.id)} disabled={!quotes[r.id] && !manuel} className="mt-2 rounded-full bg-[#c8f04a] px-4 py-1.5 text-xs font-extrabold text-black disabled:opacity-40">Get</button>
                </div>
              ))}
            </div>
            {[
              { k: "Prix", v: (id: string) => (quotes[id] ? formatLocalAmount(quotes[id]!.amountLocal, quotes[id]!.currency) : "—") },
              { k: "Crédits / mois", v: (id: string) => (quotes[id] ? quotes[id]!.credits.toLocaleString("fr-FR") : "—") },
              { k: "Réduction", v: (id: string) => (quotes[id]?.discountPercent ? `-${quotes[id]!.discountPercent} %` : "—") },
              { k: "Paiement", v: () => (manuel ? "Manuel" : "Mobile money") },
            ].map((ligne) => (
              <div key={ligne.k} className="grid grid-cols-[1.2fr_1fr_1fr] gap-2 border-t border-white/10 px-4 py-3 text-sm">
                <span className="text-white/70">{ligne.k}</span>
                {rows.slice(0, 2).map((r) => (
                  <span key={r.id} className="text-center font-semibold">{ligne.v(r.id)}</span>
                ))}
              </div>
            ))}
          </section>
        )}

        <section className="mt-10 space-y-8">
          <h2 className="text-lg font-bold">Tous les avantages</h2>
          {rows.map((r) => (
            <div key={r.id}>
              <p className="mb-3 text-base font-bold">{r.label}</p>
              <ul className="space-y-2">
                {(AVANTAGES[r.id] ?? []).map((f) => (
                  <li key={f.titre} className="flex items-start gap-2 text-sm text-white/70">
                    <Check className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      {f.titre}
                      {f.bientot && <span className="ml-1 rounded bg-white/15 px-1 text-[10px] font-bold">Bientôt</span>}
                      {f.sous && <span className="block text-xs opacity-70">{f.sous}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
        <p className="mt-6 text-center text-xs leading-relaxed text-white/40">
          Les prix sont affichés dans la devise du pays choisi. Les crédits non utilisés expirent après 10 jours.
        </p>
      </main>

      {checkout && (
        <CheckoutSheet
          productId={checkout}
          productLabel={rows.find((r) => r.id === checkout)?.label ?? "Abonnement"}
          period={period}
          countryCode={country}
          onClose={() => setCheckout(null)}
        />
      )}
    </div>
  );
}
