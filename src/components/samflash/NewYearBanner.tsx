import { useState } from "react";

/** Bannière « Bonne année 2027 » en verre, animée. À placer en haut de la page création. */
export function NewYearBanner() {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <div className="ny-banner glass relative mx-auto mb-4 flex max-w-xl items-center justify-between gap-3 overflow-hidden rounded-3xl px-5 py-3">
      <span className="ny-shine pointer-events-none absolute inset-0" aria-hidden />
      <div className="relative z-10">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-sky-300">Sam Flash</p>
        <p className="text-lg font-extrabold">
          Bonne année <span className="bg-gradient-to-r from-sky-300 via-pink-300 to-yellow-200 bg-clip-text text-transparent">2027</span> ✨
        </p>
      </div>
      <button
        type="button"
        onClick={() => setOpen(false)}
        aria-label="Fermer"
        className="relative z-10 rounded-full border border-white/15 px-3 py-1 text-xs text-muted-foreground transition-transform active:scale-95"
      >
        Fermer
      </button>
      <style>{`
        @keyframes ny-float { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-3px) } }
        @keyframes ny-shine { 0% { transform: translateX(-120%) } 100% { transform: translateX(120%) } }
        .ny-banner { animation: ny-float 5s ease-in-out infinite; }
        .ny-shine { background: linear-gradient(110deg, transparent 35%, rgba(255,255,255,.18) 50%, transparent 65%); animation: ny-shine 3.2s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) { .ny-banner, .ny-shine { animation: none } }
      `}</style>
    </div>
  );
}
