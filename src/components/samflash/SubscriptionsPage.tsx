import { useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check, Globe2, Sparkles } from "lucide-react";
import { listPrices, quotePrice, type PriceRow } from "@/lib/payments.functions";
import { SUPPORTED_COUNTRIES, getFlagEmoji, formatLocalAmount, findCountry } from "@/lib/payments/countries";
import { PROMO_BANNER } from "@/lib/promo-banner";
import { CheckoutSheet } from "@/components/samflash/CheckoutSheet";

type Period = "monthly" | "yearly";
type Quote = {
  amountLocal: number; currency: string; discountPercent: number; discountEur: number; credits: number;
};

/** Points forts par offre (identifiant product_prices). Tout le reste vient de la base. */
const FEATURES: Record<string, string[]> = {
  base: ["Veo 3.1 toute durée, 720p", "Grok Imagine inclus", "Clonage vidéo"],
  plus: ["Tous les modèles, dont Seedance", "Export 1080p", "Priorité de génération"],
};

const ACCENTS = [
  { ring: "border-sky-400/60", glow: "from-sky-500/35 to-sky-500/5", btn: "bg-sky-400 text-black", text: "text-sky-300" },
  { ring: "border-pink-400/60", glow: "from-pink-500/35 to-pink-500/5", btn: "bg-pink-400 text-black", text: "text-pink-300" },
  { ring: "border-yellow-300/70", glow: "from-yellow-300/90 to-yellow-200/60", btn: "bg-black text-yellow-300", text: "text-yellow-200", hot: true },
];

/**
 * Page d'abonnement complète : bannière promo, bascule mensuel/annuel, cartes défilantes,
 * informations propres à chaque cycle, tableau de comparaison. Prix et réductions viennent de la base.
 */
export function SubscriptionsPage({ initialPlan }: { initialPlan?: string }) {
  const fetchPrices = useServerFn(listPrices);
  const fetchQuote = useServerFn(quotePrice);
  const [rows, setRows] = useState<PriceRow[]>([]);
  const [country, setCountry] = useState<string>("CM");
  const [period, setPeriod] = useState<Period>("monthly");
  const [quotes, setQuotes] = useState<Record<string, Quote | null>>({});
  const [loading, setLoading] = useState(true);
  const [checkout, setCheckout] = useState<string | null>(initialPlan ?? null);
  const [active, setActive] = useState(0);
  const track = useRef<HTMLDivElement>(null);

  const countryInfo = useMemo(() => findCountry(country), [country]);
  const isManual = !!countryInfo?.manual;

  useEffect(() => {
    fetchPrices({}).then((r) => setRows(r)).catch(() => setRows([])).finally(() => setLoading(false));
  }, [fetchPrices]);

  useEffect(() => {
    let alive = true;
    setQuotes({});
    Promise.all(
      rows.map((r) =>
        fetchQuote({ data: { productId: r.id, countryCode: country, period } })
          .then((q) => [r.id, q.ok ? (q as unknown as Quote) : null] as const)
          .catch(() => [r.id, null] as const),
      ),
    ).then((pairs) => {
      if (alive) setQuotes(Object.fromEntries(pairs));
    });
    return () => {
      alive = false;
    };
  }, [rows, country, period, fetchQuote]);

  const onScroll = () => {
    const el = track.current;
    if (!el || !el.children[1]) return;
    const step = (el.children[1] as HTMLElement).offsetLeft - (el.children[0] as HTMLElement).offsetLeft;
    setActive(Math.round(el.scrollLeft / step));
  };

  const highlightId = rows.length > 1 ? rows[1].id : rows[0]?.id;

  return (
    <div className="sp-root relative min-h-screen overflow-hidden bg-[#03050c] text-white">
      <div className="sp-aurora pointer-events-none fixed inset-0 -z-0" aria-hidden />
      <main className="relative z-10 mx-auto max-w-md px-5 pb-24 pt-6">
        {/* Bannière promo (texte et réduction : src/lib/promo-banner.ts) */}
        {PROMO_BANNER.enabled && (
          <section className="sp-promo relative mb-6 flex items-center justify-between gap-3 overflow-hidden rounded-[26px] border border-white/15 px-5 py-4 backdrop-blur-2xl">
            <div className="sp-sweep pointer-events-none absolute inset-0" aria-hidden />
            <div className="relative">
              <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-yellow-200">{PROMO_BANNER.tag}</p>
              <p className="mt-1 text-sm font-semibold">{PROMO_BANNER.title}</p>
            </div>
            <span className="relative rounded-2xl bg-yellow-300 px-3 py-2 text-xl font-black text-black sp-pulse">-{PROMO_BANNER.percent}%</span>
          </section>
        )}

        <h1 className="text-center text-[28px] font-extrabold leading-tight tracking-tight">
          Tous les outils IA dans un seul <span className="bg-gradient-to-r from-sky-300 via-pink-300 to-yellow-200 bg-clip-text text-transparent">abonnement</span>
        </h1>

        {/* Pays : les prix se calculent dans la devise choisie */}
        <label className="mt-5 flex items-center gap-3 rounded-2xl border border-white/12 bg-white/[0.05] px-4 py-3 backdrop-blur-xl">
          <Globe2 className="h-4 w-4 text-sky-300" />
          <select
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="w-full bg-transparent text-sm outline-none"
          >
            {SUPPORTED_COUNTRIES.map((c) => (
              <option key={c.code} value={c.code} className="bg-[#0b0f1e]">
                {getFlagEmoji(c.code)} {c.name} · {c.currency}{c.manual ? " (paiement manuel)" : ""}
              </option>
            ))}
          </select>
        </label>

        {/* Bascule mensuel / annuel */}
        <div className="relative mx-auto mt-6 grid max-w-[340px] grid-cols-2 rounded-full border border-white/12 bg-white/[0.05] p-1.5 backdrop-blur-xl">
          <span
            className={`absolute bottom-1.5 top-1.5 left-1.5 w-[calc(50%-6px)] rounded-full bg-gradient-to-r from-sky-500 to-pink-500 transition-transform duration-500 ease-[cubic-bezier(.2,.8,.2,1)] ${period === "yearly" ? "translate-x-full" : ""}`}
          />
          {(["monthly", "yearly"] as Period[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`relative z-10 flex items-center justify-center gap-2 rounded-full py-2.5 text-sm font-bold transition-colors ${period === p ? "text-white" : "text-white/55"}`}
            >
              {p === "monthly" ? "Mensuel" : "Annuel"}
              {p === "yearly" && <span className="rounded-md bg-yellow-300 px-1.5 py-0.5 text-[10px] font-black text-black">-70%</span>}
            </button>
          ))}
        </div>

        {/* Cartes des offres */}
        {loading ? (
          <div aria-busy="true" aria-label="Chargement des offres" className="mt-7 flex min-h-[440px] justify-center gap-4 overflow-hidden"><div className="h-[420px] w-[min(82vw,320px)] shrink-0 animate-pulse rounded-3xl bg-white/5" /><div className="hidden h-[420px] w-[min(82vw,320px)] shrink-0 animate-pulse rounded-3xl bg-white/5 sm:block" /></div>
        ) : (
          <>
            <div
              ref={track}
              onScroll={onScroll}
              className="sp-track mt-7 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {rows.map((r, i) => {
                const q = quotes[r.id];
                const accent = ACCENTS[Math.min(i, ACCENTS.length - 1)];
                const hot = r.id === highlightId;
                const features = FEATURES[r.id] ?? ["Tous les outils IA", "Crédits renouvelés chaque mois"];
                return (
                  <article
                    key={r.id}
                    style={{ animationDelay: `${i * 90}ms` }}
                    className={`sp-card relative w-[82%] shrink-0 snap-center rounded-[30px] border p-6 backdrop-blur-2xl transition-transform duration-500 hover:-translate-y-1 ${accent.ring} ${hot ? "bg-gradient-to-b " + accent.glow + " text-[#15120a]" : "bg-white/[0.05]"}`}
                  >
                    {hot && (
                      <span className="absolute -top-3 right-5 rounded-full bg-[#0b0d16] px-3 py-1 text-[11px] font-bold text-yellow-300 ring-1 ring-yellow-300/50">
                        <Sparkles className="mr-1 inline h-3 w-3" />Le plus populaire
                      </span>
                    )}
                    <p className={`text-lg font-extrabold ${hot ? "text-[#15120a]" : accent.text}`}>{r.label}</p>
                    <p className={`mt-1 text-xs ${hot ? "text-[#2b2508]" : "text-white/55"}`}>
                      {r.tier === "pro" ? "Pour les créateurs" : "Pour créer chaque jour"}
                    </p>

                    <div className="mt-5 min-h-[64px]">
                      {q ? (
                        <>
                          {q.discountPercent > 0 && (
                            <span className={`mb-1 inline-block rounded-md px-2 py-0.5 text-[11px] font-black ${hot ? "bg-[#111] text-yellow-300" : "bg-yellow-300 text-black"}`}>
                              -{q.discountPercent} %
                            </span>
                          )}
                          <p className={`text-[30px] font-black tracking-tight ${hot ? "text-[#15120a]" : "text-white"}`}>
                            {formatLocalAmount(q.amountLocal, q.currency)}
                            <span className={`ml-1 text-sm font-medium ${hot ? "text-[#2b2508]" : "text-white/55"}`}>{period === "yearly" ? "/ an" : "/ mois"}</span>
                          </p>
                        </>
                      ) : (
                        <p className={`text-sm ${hot ? "text-[#2b2508]" : "text-white/55"}`}>{isManual ? "Prix sur demande" : "Prix indisponible"}</p>
                      )}
                    </div>

                    <p className={`mt-2 text-sm font-semibold ${hot ? "text-[#15120a]" : accent.text}`}>
                      {q ? `${q.credits.toLocaleString("fr-FR")} crédits inclus` : ""}
                    </p>

                    <ul className="mt-5 space-y-2.5">
                      {features.map((f) => (
                        <li key={f} className={`flex items-start gap-2 text-sm ${hot ? "text-[#2b2508]" : "text-white/80"}`}>
                          <Check className={`mt-0.5 h-4 w-4 shrink-0 ${hot ? "text-[#7a5e00]" : accent.text}`} />
                          {f}
                        </li>
                      ))}
                    </ul>

                    <button
                      type="button"
                      onClick={() => setCheckout(r.id)}
                      disabled={!q && !isManual}
                      className={`mt-6 w-full rounded-full py-3.5 text-sm font-extrabold transition-transform active:scale-[.97] disabled:opacity-50 ${hot ? "bg-[#111] text-white" : accent.btn}`}
                    >
                      {isManual ? "Demander le paiement manuel" : `Choisir ${r.label}`}
                    </button>
                  </article>
                );
              })}
            </div>

            <div className="mt-3 flex justify-center gap-2">
              {rows.map((r, i) => (
                <span key={r.id} className={`h-1.5 rounded-full transition-all duration-300 ${i === active ? "w-6 bg-sky-400" : "w-1.5 bg-white/25"}`} />
              ))}
            </div>

            {/* Informations propres au cycle choisi : elles changent avec le mensuel ou l'annuel */}
            <div key={period} className="sp-info mt-6 rounded-3xl border border-white/12 bg-white/[0.05] p-5 text-sm text-white/75 backdrop-blur-xl">
              {period === "yearly" ? (
                <>
                  <p className="font-bold text-yellow-200">Annuel</p>
                  <p className="mt-1">Paiement unique pour 12 mois. Les crédits du mois sont crédités chaque mois sur la durée de l'offre.</p>
                </>
              ) : (
                <>
                  <p className="font-bold text-sky-300">Mensuel</p>
                  <p className="mt-1">Renouvelé chaque mois. Résiliable à tout moment depuis votre compte.</p>
                </>
              )}
              {isManual && <p className="mt-3 text-yellow-200">Pour {countryInfo?.name}, le paiement est manuel : demandez-le au support.</p>}
            </div>

            {/* Tableau de comparaison */}
            <section className="mt-6 overflow-hidden rounded-3xl border border-white/12 bg-white/[0.04] backdrop-blur-xl">
              <div className="grid grid-cols-[1.4fr_1fr_1fr] gap-2 border-b border-white/10 px-4 py-3 text-xs font-bold text-white/60">
                <span>Offre</span>
                {rows.slice(0, 2).map((r, i) => (
                  <span key={r.id} className={`text-center ${i === 1 ? "text-pink-300" : "text-sky-300"}`}>{r.label}</span>
                ))}
              </div>
              {[
                { k: "Crédits par mois", v: (id: string) => (quotes[id]?.credits ?? "—").toString() },
                { k: "Réduction", v: (id: string) => (quotes[id]?.discountPercent ? `-${quotes[id]?.discountPercent} %` : "—") },
                { k: "Paiement", v: () => (isManual ? "Manuel" : "Mobile money") },
              ].map((line) => (
                <div key={line.k} className="grid grid-cols-[1.4fr_1fr_1fr] gap-2 border-b border-white/5 px-4 py-3 text-sm last:border-0">
                  <span className="text-white/75">{line.k}</span>
                  {rows.slice(0, 2).map((r) => (
                    <span key={r.id} className="text-center font-semibold">{line.v(r.id)}</span>
                  ))}
                </div>
              ))}
            </section>

            <p className="mt-6 text-center text-xs leading-relaxed text-white/45">
              Les prix sont affichés dans la devise du pays choisi. Les crédits non utilisés expirent après 10 jours.
            </p>
          </>
        )}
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

      <style>{`
        .sp-aurora { background:
          radial-gradient(40% 35% at 12% 8%, rgba(56,189,248,.35), transparent 70%),
          radial-gradient(35% 30% at 92% 32%, rgba(236,72,153,.30), transparent 70%),
          radial-gradient(40% 30% at 50% 100%, rgba(250,204,21,.20), transparent 70%);
          filter: blur(28px); animation: sp-drift 16s ease-in-out infinite alternate; }
        @keyframes sp-drift { from { transform: translate(0,0) scale(1) } to { transform: translate(-3%,4%) scale(1.06) } }
        .sp-sweep { background: linear-gradient(110deg, transparent 35%, rgba(255,255,255,.22) 50%, transparent 65%); animation: sp-sweep 3.6s ease-in-out infinite; transform: translateX(-120%); }
        @keyframes sp-sweep { to { transform: translateX(120%) } }
        .sp-promo { background: linear-gradient(120deg, rgba(56,189,248,.28), rgba(236,72,153,.25) 60%, rgba(250,204,21,.18)); }
        .sp-pulse { animation: sp-pulse 2.4s ease-in-out infinite; }
        @keyframes sp-pulse { 50% { transform: scale(1.07) rotate(-2deg) } }
        .sp-card { animation: sp-in .7s cubic-bezier(.2,.8,.2,1) both; }
        @keyframes sp-in { from { opacity: 0; transform: translateY(18px) scale(.97); filter: blur(6px) } to { opacity: 1; transform: none; filter: blur(0) } }
        .sp-info { animation: sp-fade .5s ease both; }
        @keyframes sp-fade { from { opacity: 0; transform: translateY(8px) } to { opacity: 1; transform: none } }
        @media (prefers-reduced-motion: reduce) { .sp-aurora, .sp-sweep, .sp-pulse, .sp-card, .sp-info { animation: none !important } }
      `}</style>
    </div>
  );
}
