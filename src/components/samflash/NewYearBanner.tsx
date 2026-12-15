import { useState } from "react";

/** Bannière « Bonne année 2027 » compacte : le texte s'écrit lettre par lettre, flammes et éclats animés. */
export function NewYearBanner() {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  const lignes = [
    { texte: "Bonne année", classe: "text-xl font-black text-white", delai: 0 },
    { texte: "2027", classe: "text-3xl font-black ny-feu", delai: 1.2 },
  ];
  return (
    <div className="ny-banner relative mx-auto flex w-full max-w-xl items-center justify-between gap-3 overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-r from-[#1a0b2e] via-[#2a0f1f] to-[#2b1a05] px-4 py-3">
      <span className="ny-shine pointer-events-none absolute inset-y-0 left-0 w-1/3" aria-hidden />
      <div className="relative z-10 flex items-baseline gap-2">
        {lignes.map((l) => (
          <span key={l.texte} className={`ny-typo inline-block overflow-hidden whitespace-nowrap ${l.classe}`} style={{ animationDelay: `${l.delai}s` }}>
            {l.texte}
          </span>
        ))}
        <span className="ny-flamme text-lg" aria-hidden>🔥</span>
        <span className="text-lg" aria-hidden>✨</span>
      </div>
      <button
        type="button"
        onClick={() => setOpen(false)}
        aria-label="Fermer la bannière"
        className="relative z-10 rounded-full border border-white/20 px-3 py-1 text-xs font-semibold text-white/80 transition-transform active:scale-95"
      >
        Fermer
      </button>
      <style>{`
        @keyframes ny-typo { from { width: 0 } to { width: 100% } }
        @keyframes ny-shine { 0% { transform: translateX(-120%) } 100% { transform: translateX(330%) } }
        @keyframes ny-feu { 0%,100% { background-position: 0% 50% } 50% { background-position: 100% 50% } }
        @keyframes ny-flamme { 0%,100% { transform: scale(1) translateY(0) } 50% { transform: scale(1.18) translateY(-2px) } }
        .ny-typo { width: 0; animation: ny-typo 1s steps(11, end) forwards; }
        .ny-typo:nth-child(2) { animation-name: ny-typo; animation-duration: .9s; animation-timing-function: steps(4, end); }
        .ny-feu { background: linear-gradient(90deg, #fde047, #f97316, #ef4444, #fde047); background-size: 200% 100%; -webkit-background-clip: text; background-clip: text; color: transparent; animation: ny-feu 2.6s ease-in-out infinite; }
        .ny-shine { background: linear-gradient(110deg, transparent 30%, rgba(255,255,255,.2) 50%, transparent 70%); animation: ny-shine 3s ease-in-out infinite; }
        .ny-flamme { display: inline-block; animation: ny-flamme 1.2s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) { .ny-typo, .ny-feu, .ny-shine, .ny-flamme { animation: none; width: auto } }
      `}</style>
    </div>
  );
}
