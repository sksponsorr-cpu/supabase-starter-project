import { useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Check, Loader2, Smartphone, X, AlertTriangle, ExternalLink } from "lucide-react";
import { listPaymentMethods, quotePrice, startPayment, getOrderStatus, signalerPaiementBloque } from "@/lib/payments.functions";
import { SUPPORTED_COUNTRIES, formatLocalAmount, getFlagEmoji, normalizeMobile, findCountry, mobileForFlashpay } from "@/lib/payments/countries";
import { SUPPORT_WHATSAPP } from "@/lib/support";
import { FRAIS_OPERATEUR_PERCENT, montantAvecFraisOperateur } from "@/lib/payments/operateurs";
import { useAuth } from "@/hooks/useAuth";

type Step = "country" | "method" | "manual" | "details" | "waiting" | "done" | "failed";
type Method = { code: string; label: string; mobileFormat: string | null; length: number | null; prefix: string | null; disponible?: boolean };
type Quote = {
  amountLocal: number; currency: string; discountPercent: number; discountEur: number; credits: number; baseEur: number;
};

const POLL_MS = 4000;
const POLL_MAX = 90; // environ 6 minutes

/**
 * Paiement mobile money FlashPay : pays, opérateur, coordonnées, puis confirmation sur le téléphone.
 * Le paiement n'est livré qu'une fois le statut « successful » vérifié côté serveur.
 */
export function CheckoutSheet({
  productId,
  productLabel,
  period = "monthly",
  credits,
  countryCode,
  onClose,
}: {
  productId: string;
  productLabel: string;
  period?: "monthly" | "yearly";
  credits?: number;
  countryCode?: string;
  promoCode?: string | null;
  onClose: () => void;
}) {
  const fetchMethods = useServerFn(listPaymentMethods);
  const fetchQuote = useServerFn(quotePrice);
  const pay = useServerFn(startPayment);
  const fetchStatus = useServerFn(getOrderStatus);
  const fetchSignal = useServerFn(signalerPaiementBloque);
  const relancer = () => { if (transactionId) fetchSignal({ data: { transactionId } }).catch(() => {}); };

  const initialCountry = countryCode && findCountry(countryCode) ? countryCode : "";
  const [step, setStep] = useState<Step>(initialCountry ? "method" : "country");
  const [country, setCountry] = useState(initialCountry);
  const [methods, setMethods] = useState<Method[]>([]);
  const [loadingMethods, setLoadingMethods] = useState(false);
  const [method, setMethod] = useState<Method | null>(null);
  const [prenom, setPrenom] = useState("");
  const [nomFamille, setNomFamille] = useState("");
  const [email, setEmail] = useState("");
  const { user, profile } = useAuth();
  useEffect(() => { if (user?.email) setEmail(user.email); }, [user?.email]);
  // Nom et prénom pré-remplis depuis le compte (modifiables).
  useEffect(() => {
    const full = (profile?.full_name ?? "").trim();
    if (!full) return;
    const parts = full.split(/\s+/);
    if (!prenom) setPrenom(parts[0] ?? "");
    if (!nomFamille) setNomFamille(parts.slice(1).join(" "));
  }, [profile?.full_name]);
  const emailValide = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const memeCompte = !!user?.email && email.trim().toLowerCase() === user.email.toLowerCase();
  const [mobile, setMobile] = useState("");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [transactionId, setTransactionId] = useState<string | null>(null);
  const [manualRef, setManualRef] = useState<string | null>(null);
  const [delivered, setDelivered] = useState<number>(0);
  const pollRef = useRef<number>(0);

  const countryInfo = useMemo(() => findCountry(country), [country]);
  const normalized = useMemo(() => {
    if (!countryInfo || !mobile.trim()) return null;
    try {
      return normalizeMobile(mobile, countryInfo);
    } catch {
      return null;
    }
  }, [mobile, countryInfo]);

  // Numéro refusé si la longueur ou le préfixe de l'opérateur ne correspond pas.
  const mobileErreur = useMemo(() => {
    if (!method || !normalized) return null;
    const chiffres = normalized.local;
    if (method.length && chiffres.length !== method.length) return `Le numéro doit comporter ${method.length} chiffres pour ${method.label}.`;
    if (!method.length && (chiffres.length < 8 || chiffres.length > 12)) return "Numéro incomplet ou trop long.";
    if (method.prefix) {
      const prefixes = method.prefix.split(",").map((x) => x.trim()).filter(Boolean);
      if (prefixes.length && !prefixes.some((p) => chiffres.startsWith(p))) return `Le numéro doit commencer par ${prefixes.join(" ou ")} pour ${method.label}.`;
    }
    return null;
  }, [method, normalized]);

  // Prix et moyens de paiement quand le pays change
  useEffect(() => {
    if (!country) return;
    let alive = true;
    setQuoteError(null);
    setQuote(null);
    setLoadingMethods(true);
    fetchQuote({ data: { productId, countryCode: country, period } })
      .then((q) => {
        if (!alive) return;
        if (q.ok) setQuote(q as unknown as Quote);
        else setQuoteError(q.message);
      })
      .catch(() => alive && setQuoteError("Prix indisponible pour le moment."));
    fetchMethods({ data: { countryCode: country } })
      .then((r) => {
        if (!alive) return;
        if (r.ok) setMethods(r.methods);
        else setError(r.message);
      })
      .catch(() => alive && setError("Moyens de paiement indisponibles."))
      .finally(() => alive && setLoadingMethods(false));
    return () => {
      alive = false;
    };
  }, [country, productId, period, fetchQuote, fetchMethods]);

  // Suivi du statut après lancement du paiement
  useEffect(() => {
    if (step !== "waiting" || !transactionId) return;
    let tries = 0;
    const tick = async () => {
      tries++;
      try {
        const r = await fetchStatus({ data: { transactionId } });
        if (r.status === "paid") {
          setDelivered(credits ?? quote?.credits ?? 0);
          setStep("done");
          return;
        }
        if (r.status === "failed" || r.status === "cancelled" || r.status === "expired") {
          setError(r.status === "expired" ? "Le délai de confirmation est dépassé." : "Paiement non abouti.");
          relancer();
          setStep("failed");
          return;
        }
      } catch {
        // on réessaie
      }
      if (tries >= POLL_MAX) {
        setError("Votre paiement est toujours en attente de confirmation. Un e-mail vous a été envoyé avec la marche à suivre.");
        relancer();
        setStep("failed");
        return;
      }
      pollRef.current = window.setTimeout(tick, POLL_MS);
    };
    pollRef.current = window.setTimeout(tick, POLL_MS);
    return () => window.clearTimeout(pollRef.current);
  }, [step, transactionId, fetchStatus, credits, quote?.credits]);

  async function submitDirect() {
    if (!method || !prenom.trim() || !nomFamille.trim() || !normalized || !emailValide) return;
    if (!memeCompte) { setError("L'e-mail doit être celui de votre compte."); return; }
    setBusy(true);
    setError(null);
    try {
      const r = await pay({
        data: {
          productId,
          countryCode: country,
          period,
          mode: "direct",
          paymentMethod: method.code,
          name: `${prenom.trim()} ${nomFamille.trim()}`,
          firstName: prenom.trim(),
          lastName: nomFamille.trim(),
          email: email.trim(),
          mobile: mobileForFlashpay(countryInfo!, normalized!),
        },
      });
      if (!r.ok) {
        setError(r.message);
        return;
      }
      setTransactionId(r.transactionId);
      setStep("waiting");
    } catch {
      setError("Connexion impossible. Réessayez.");
    } finally {
      setBusy(false);
    }
  }

  async function requestManual() {
    setBusy(true);
    setError(null);
    try {
      const r = await pay({ data: { productId, countryCode: country, period, mode: "manual" } });
      if (!r.ok) {
        setError(r.message);
        return;
      }
      setManualRef(r.transactionId);
    } catch {
      setError("Connexion impossible. Réessayez.");
    } finally {
      setBusy(false);
    }
  }

  const back = () => {
    setError(null);
    if (step === "manual") setStep("country");
    else if (step === "details") setStep("method");
    else if (step === "method") setStep("country");
    else if (step === "failed") setStep("details");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center">
      <div className="ck-sheet relative w-full max-w-md overflow-hidden rounded-t-[28px] border border-emerald-400/20 bg-white/[0.06] p-6 shadow-[0_40px_90px_-40px_rgba(16,185,129,0.6)] backdrop-blur-2xl sm:rounded-[28px]">
        <div className="ck-glow pointer-events-none absolute -top-24 left-1/2 h-48 w-48 -translate-x-1/2 rounded-full bg-emerald-400/25 blur-3xl" aria-hidden />

        <div className="relative z-10 flex items-center justify-between">
          {step !== "country" && step !== "waiting" && step !== "done" ? (
            <button type="button" onClick={back} aria-label="Retour" className="ck-btn rounded-full border border-white/10 p-2">
              <ArrowLeft className="h-4 w-4" />
            </button>
          ) : <span />}
          <p className="text-xs uppercase tracking-[0.22em] text-emerald-300">{productLabel}</p>
          <button type="button" onClick={onClose} aria-label="Fermer" className="ck-btn rounded-full border border-white/10 p-2">
            <X className="h-4 w-4" />
          </button>
        </div>

        {quote && step !== "done" && (
          <div className="relative z-10 mt-5 rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.07] p-4 text-center">
            <p className="text-3xl font-extrabold tracking-tight text-emerald-200">{formatLocalAmount(quote.amountLocal, quote.currency)}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {quote.discountPercent > 0 ? `Réduction de ${quote.discountPercent} % appliquée · ` : ""}
              {quote.credits.toLocaleString("fr-FR")} crédits
            </p>
          </div>
        )}
        {quoteError && <p className="relative z-10 mt-4 text-sm text-destructive">{quoteError}</p>}

        {step === "country" && (
          <div className="relative z-10 mt-6 animate-[ck-in_.45s_ease_both]">
            <h3 className="text-lg font-bold">Choisissez votre pays</h3>
            <p className="mt-1 text-sm text-muted-foreground">Le paiement se fait en monnaie locale, par mobile money.</p>
            <div className="mt-4 grid max-h-[46vh] grid-cols-2 gap-2 overflow-y-auto pr-1">
              {SUPPORTED_COUNTRIES.map((c, i) => (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => {
                    setCountry(c.code);
                    setStep(c.manual ? "manual" : "method");
                  }}
                  style={{ animationDelay: `${i * 22}ms` }}
                  className="ck-tile animate-[ck-in_.5s_ease_both] rounded-2xl border border-white/10 bg-white/[0.05] p-3 text-left transition-all duration-300 hover:-translate-y-0.5 hover:border-emerald-400/60 hover:bg-emerald-400/10"
                >
                  <span className="text-xl">{getFlagEmoji(c.code)}</span>
                  <p className="mt-1 text-sm font-semibold leading-tight">{c.name}</p>
                  <p className="text-[11px] text-muted-foreground">{c.currency}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        {step === "method" && countryInfo?.manual && (
          <ManualWhatsApp productLabel={productLabel} period={period} amount={quote ? formatLocalAmount(quote.amountLocal, quote.currency) : ""} credits={quote?.credits ?? 0} countryName={countryInfo?.name ?? ""} />
        )}
        {step === "method" && !countryInfo?.manual && (
          <div className="relative z-10 mt-6 animate-[ck-in_.45s_ease_both]">
            <h3 className="text-lg font-bold">{countryInfo ? `${getFlagEmoji(country)} ${countryInfo.name}` : ""}</h3>
            
            {loadingMethods ? (
              <div className="mt-8 flex justify-center"><Loader2 className="h-6 w-6 animate-spin text-emerald-300" /></div>
            ) : (
              <div className="mt-4 grid gap-2">
                {methods.map((m, i) => (
                  <button
                    key={m.code}
                    type="button"
                    disabled={m.disponible === false}
                    onClick={() => {
                      if (m.disponible === false) return;
                      setMethod(m);
                      setStep("details");
                    }}
                    style={{ animationDelay: `${i * 60}ms` }}
                    className="ck-tile flex animate-[ck-in_.5s_ease_both] items-center justify-between rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-4 text-left transition-all duration-300 hover:-translate-y-0.5 hover:border-emerald-400/60 hover:bg-emerald-400/10"
                  >
                    <span className="flex items-center gap-3 font-semibold"><Smartphone className="h-4 w-4 text-emerald-300" />{m.label}</span>
                    <span className={m.disponible === false ? "text-xs text-white/50" : "text-emerald-300"}>{m.disponible === false ? "Indisponible" : "›"}</span>
                  </button>
                ))}
              </div>
            )}
            {!loadingMethods && methods.length === 0 && (
              <p className="mt-4 text-sm text-muted-foreground">
                Aucun opérateur mobile n'est disponible pour ce pays pour le moment. Choisissez un autre pays ou réessayez plus tard.
              </p>
            )}
          </div>
        )}

        {step === "manual" && (
          <ManualWhatsApp
            productLabel={productLabel}
            period={period}
            amount={quote ? formatLocalAmount(quote.amountLocal, quote.currency) : ""}
            credits={quote?.credits ?? 0}
            countryName={countryInfo?.name ?? ""}
          />
        )}

        {step === "details" && (
          <div className="relative z-10 mt-6 animate-[ck-in_.45s_ease_both] space-y-4">
            <h3 className="text-lg font-bold">Vos coordonnées</h3>
            <p className="text-sm text-muted-foreground">{method?.label} · {countryInfo?.name}</p>
            <div className="grid grid-cols-2 gap-3">
              <input
                value={prenom}
                onChange={(e) => setPrenom(e.target.value)}
                placeholder="Prénom"
                className="w-full rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-3 text-sm outline-none transition-colors focus:border-emerald-400"
              />
              <input
                value={nomFamille}
                onChange={(e) => setNomFamille(e.target.value)}
                placeholder="Nom"
                className="w-full rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-3 text-sm outline-none transition-colors focus:border-emerald-400"
              />
            </div>
            <input
              value={email}
              readOnly
              inputMode="email"
              placeholder="E-mail de votre compte"
              className="w-full rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-3 text-sm outline-none transition-colors focus:border-emerald-400"
            />
            {email && !memeCompte && <p className="text-xs text-red-400">Utilisez l'e-mail de votre compte pour que l'abonnement soit activé.</p>}
            {method && <input
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              inputMode="tel"
              placeholder={countryInfo ? `+${countryInfo.dial} numéro mobile` : "Numéro mobile"}
              className="w-full rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-3 text-sm outline-none transition-colors focus:border-emerald-400"
            />}
            {quote && method && (
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3 text-xs text-muted-foreground">
                <div className="flex justify-between"><span>Montant du forfait</span><span>{formatLocalAmount(quote.amountLocal, quote.currency)}</span></div>
                <div className="mt-1 flex justify-between"><span>Frais de l'opérateur ({FRAIS_OPERATEUR_PERCENT} %)</span><span>+ {formatLocalAmount(montantAvecFraisOperateur(quote.amountLocal).frais, quote.currency)}</span></div>
                <div className="mt-2 flex justify-between border-t border-white/10 pt-2 text-sm font-semibold text-white"><span>Total à payer</span><span>{formatLocalAmount(montantAvecFraisOperateur(quote.amountLocal).total, quote.currency)}</span></div>
                <p className="mt-2">Les frais de l'opérateur sont ajoutés au montant du forfait. Ils figurent dans le total ci-dessus.</p>
              </div>
            )}
            {method && normalized && !mobileErreur && <p className="text-xs text-emerald-300">Numéro : {normalized.international}</p>}
            {method && mobileErreur && <p className="text-xs text-red-400">{mobileErreur}</p>}
            <button
              type="button"
              onClick={submitDirect}
              disabled={busy || !method || !prenom.trim() || !nomFamille.trim() || !emailValide || !memeCompte || !quote || !normalized || !!mobileErreur}
              className="ck-btn flex w-full items-center justify-center gap-2 rounded-full bg-emerald-400 py-3.5 text-sm font-bold text-black transition-transform disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Payer {quote ? formatLocalAmount(montantAvecFraisOperateur(quote.amountLocal).total, quote.currency) : ""}
            </button>
          </div>
        )}

        {step === "waiting" && (
          <div className="relative z-10 mt-8 flex flex-col items-center gap-4 text-center animate-[ck-in_.5s_ease_both]">
            <div className="ck-pulse flex h-20 w-20 items-center justify-center rounded-full bg-emerald-400/15">
              <Smartphone className="h-9 w-9 text-emerald-300" />
            </div>
            <h3 className="text-lg font-bold">Validez sur votre téléphone</h3>
            <p className="max-w-xs text-sm text-muted-foreground">Confirmez la demande de paiement envoyée par votre opérateur. Nous vérifions automatiquement.</p>
            <Loader2 className="h-5 w-5 animate-spin text-emerald-300" />
          </div>
        )}

        {step === "done" && (
          <div className="relative z-10 mt-8 flex flex-col items-center gap-4 text-center animate-[ck-in_.5s_ease_both]">
            <div className="ck-pop flex h-20 w-20 items-center justify-center rounded-full bg-emerald-400 text-black">
              <Check className="h-10 w-10" />
            </div>
            <h3 className="text-xl font-extrabold">Paiement confirmé</h3>
            <p className="text-sm text-muted-foreground">{delivered.toLocaleString("fr-FR")} crédits ajoutés à votre compte.</p>
            <button type="button" onClick={onClose} className="mt-2 rounded-full bg-white px-6 py-3 text-sm font-bold text-black">Continuer</button>
          </div>
        )}

        {(step === "method" && !countryInfo?.manual) || step === "details" ? (
          <p className="relative z-10 mt-4 text-center text-xs text-muted-foreground">
            Paiement sécurisé avec{" "}
            <a href="https://flasshpay.my" target="_blank" rel="noopener noreferrer" className="font-semibold text-emerald-300 underline underline-offset-2">flasshpay.my</a>
          </p>
        ) : null}
        {step === "failed" && (
          <div className="relative z-10 mt-8 flex flex-col items-center gap-4 text-center animate-[ck-in_.5s_ease_both]">
            <AlertTriangle className="h-10 w-10 text-amber-300" />
            <p className="text-sm">{error ?? "Paiement non abouti."}</p>
            <button type="button" onClick={() => { setStep("details"); setError(null); }} className="rounded-full border border-white/15 px-6 py-3 text-sm font-semibold">Réessayer</button>
            <a href={`https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(`Bonjour, mon paiement Sam Flash n'a pas abouti. Référence : ${transactionId ?? ""}`)}`} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-emerald-300 underline underline-offset-2">Contacter le support</a>
          </div>
        )}

        {error && !countryInfo?.manual && step !== "failed" && <p className="relative z-10 mt-4 text-center text-sm text-destructive">{error}</p>}
      </div>

      <style>{`
        @keyframes ck-in { from { opacity: 0; transform: translateY(14px) scale(.98); filter: blur(6px) } to { opacity: 1; transform: none; filter: blur(0) } }
        @keyframes ck-glow { 0%,100% { transform: translate(-50%,0) scale(1) } 50% { transform: translate(-50%,8px) scale(1.12) } }
        @keyframes ck-pulse { 0%,100% { box-shadow: 0 0 0 0 rgba(52,211,153,.5) } 70% { box-shadow: 0 0 0 26px rgba(52,211,153,0) } }
        @keyframes ck-pop { 0% { transform: scale(.4); opacity: 0 } 70% { transform: scale(1.12) } 100% { transform: scale(1); opacity: 1 } }
        .ck-glow { animation: ck-glow 6s ease-in-out infinite }
        .ck-pulse { animation: ck-pulse 1.8s ease-out infinite }
        .ck-pop { animation: ck-pop .6s cubic-bezier(.2,.8,.2,1) both }
        .ck-btn { transition: transform .2s, filter .2s }
        .ck-btn:hover { filter: brightness(1.08) }
        .ck-btn:active { transform: scale(.97) }
        @media (prefers-reduced-motion: reduce) { .ck-glow, .ck-pulse, .ck-pop, .ck-tile { animation: none !important } }
      `}</style>
    </div>
  );
}

/** Paiement manuel (pays sans mobile money) : envoi automatique au support sur WhatsApp. */
function ManualWhatsApp({ productLabel, period, amount, credits, countryName }: { productLabel: string; period: string; amount: string; credits: number; countryName: string }) {
  const { user, profile } = useAuth();
  const email = user?.email ?? "";
  const nom = profile?.full_name ?? "";
  const message = [
    "Bonjour, je souhaite payer manuellement mon abonnement Sam Flash.",
    `Forfait : ${productLabel}`,
    `Période : ${period === "yearly" ? "annuel" : "mensuel"}`,
    `Montant : ${amount}`,
    `Crédits : ${credits}`,
    `Pays : ${countryName}`,
    `Nom : ${nom}`,
    `E-mail du compte : ${email}`,
  ].join("\n");
  const lien = SUPPORT_WHATSAPP ? `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(message)}` : "";
  return (
    <div className="relative z-10 mt-6 animate-[ck-in_.45s_ease_both] space-y-4">
      <h3 className="text-lg font-bold">{productLabel}</h3>
      <p className="text-sm text-muted-foreground">{amount} · {credits} crédits</p>
      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-sm">
        <p className="text-xs text-muted-foreground">Votre compte</p>
        <p className="mt-1 font-semibold">{nom || "—"}</p>
        <p className="text-muted-foreground">{email}</p>
      </div>
      {lien ? (
        <a href={lien} target="_blank" rel="noopener noreferrer" className="ck-btn flex w-full items-center justify-center gap-2 rounded-full bg-emerald-400 py-3.5 text-sm font-bold text-black">
          Envoyer au support sur WhatsApp
        </a>
      ) : (
        <p className="text-sm text-muted-foreground">Le paiement manuel est indisponible pour le moment.</p>
      )}
    </div>
  );
}
