import { useState } from "react";

/** Bannière « Bonne année 2027 » : compacte, avec éclairs qui scintillent. Placée sous l'en-tête. */
export function NewYearBanner() {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <div className="ny-banner relative mx-auto flex h-12 w-full max-w-xl items-center justify-between gap-3 overflow-hidden rounded-2xl border border-white/10 bg-black/40 px-4 backdrop-blur-xl">
      <span className="ny-shine pointer-events-none absolute inset-y-0 left-0 w-1/2" aria-hidden />
      <span className="ny-bolts pointer-events-none absolute inset-0 flex items-center justify-around text-sm" aria-hidden>
        <span className="ny-bolt">⚡</span>
        <span className="ny-bolt">⚡</span>
        <span className="ny-bolt">⚡</span>
        <span className="ny-bolt">⚡</span>
        <span className="ny-bolt">⚡</span>
      </span>
      <p className="relative z-10 text-sm font-extrabold">
        Bonne année{" "}
        <span className="bg-gradient-to-r from-sky-300 via-pink-300 to-yellow-200 bg-clip-text text-transparent">2027</span> ✨
      </p>
      <button
        type="button"
        onClick={() => setOpen(false)}
        aria-label="Fermer la bannière"
        className="relative z-10 rounded-full border border-white/15 px-3 py-1 text-xs text-white/70 transition-transform active:scale-95"
      >
        Fermer
      </button>
      <style>{`
        @keyframes ny-shine { 0% { transform: translateX(-120%) } 100% { transform: translateX(260%) } }
        @keyframes ny-blink { 0%,100% { opacity: .15; transform: scale(.9) } 50% { opacity: 1; transform: scale(1.15) } }
        .ny-shine { background: linear-gradient(110deg, transparent 30%, rgba(255,255,255,.22) 50%, transparent 70%); animation: ny-shine 3.2s ease-in-out infinite; }
        .ny-bolt { display: inline-block; animation: ny-blink 1.4s steps(2, end) infinite; }
        .ny-bolt:nth-child(2) { animation-delay: .25s; }
        .ny-bolt:nth-child(3) { animation-delay: .5s; }
        .ny-bolt:nth-child(4) { animation-delay: .75s; }
        .ny-bolt:nth-child(5) { animation-delay: 1s; }
        @media (prefers-reduced-motion: reduce) { .ny-shine, .ny-bolt { animation: none } }
      `}</style>
    </div>
  );
}
