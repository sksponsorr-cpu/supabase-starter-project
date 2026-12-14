import { useState } from "react";

/** Bannière « Bonne année 2027 » en grand format, motion design : texte qui s'anime, confettis, éclat. */
export function NewYearBanner() {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  const confettis = Array.from({ length: 14 }, (_, i) => i);
  return (
    <div className="ny-banner relative mx-auto w-full max-w-2xl overflow-hidden rounded-[28px] border border-white/10 bg-gradient-to-br from-[#0b1d3a] via-[#2a0f3d] to-[#3a2a06] px-6 py-7 text-center shadow-[0_0_60px_-12px_rgba(56,189,248,.45)]">
      <span className="ny-shine pointer-events-none absolute inset-y-0 left-0 w-1/2" aria-hidden />
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        {confettis.map((i) => (
          <span
            key={i}
            className="ny-confetti absolute top-0 block h-2 w-2 rounded-sm"
            style={{
              left: `${(i * 37) % 100}%`,
              background: ["#38bdf8", "#f472b6", "#fde047", "#a3e635"][i % 4],
              animationDelay: `${(i % 7) * 0.35}s`,
            }}
          />
        ))}
      </div>
      <p className="ny-kicker relative z-10 text-xs font-bold uppercase tracking-[0.35em] text-sky-300">Sam Flash · Joyeuse fête</p>
      <p className="relative z-10 mt-2 text-[44px] font-black leading-none tracking-tight">
        <span className="ny-word inline-block">Bonne</span>{" "}
        <span className="ny-word inline-block" style={{ animationDelay: ".15s" }}>année</span>
      </p>
      <p className="ny-year relative z-10 mt-1 bg-gradient-to-r from-sky-300 via-pink-300 to-yellow-200 bg-clip-text text-[64px] font-black leading-none text-transparent">
        2027 ✨
      </p>
      <button
        type="button"
        onClick={() => setOpen(false)}
        aria-label="Fermer la bannière"
        className="relative z-10 mt-5 rounded-full border border-white/20 px-4 py-1.5 text-xs font-semibold text-white/80 transition-transform active:scale-95"
      >
        Fermer
      </button>
      <style>{`
        @keyframes ny-shine { 0% { transform: translateX(-120%) } 100% { transform: translateX(260%) } }
        @keyframes ny-word { from { opacity: 0; transform: translateY(18px) scale(.9) } to { opacity: 1; transform: none } }
        @keyframes ny-year { 0%,100% { transform: scale(1) } 50% { transform: scale(1.06) } }
        @keyframes ny-fall { 0% { transform: translateY(-20px) rotate(0deg); opacity: 0 } 15% { opacity: 1 } 100% { transform: translateY(170px) rotate(260deg); opacity: 0 } }
        .ny-shine { background: linear-gradient(110deg, transparent 30%, rgba(255,255,255,.22) 50%, transparent 70%); animation: ny-shine 3.4s ease-in-out infinite; }
        .ny-word { animation: ny-word .8s cubic-bezier(.2,.8,.2,1) both; }
        .ny-year { animation: ny-word .9s .3s cubic-bezier(.2,.8,.2,1) both, ny-year 2.4s 1.2s ease-in-out infinite; }
        .ny-confetti { animation: ny-fall 3.2s linear infinite; }
        @media (prefers-reduced-motion: reduce) { .ny-shine, .ny-word, .ny-year, .ny-confetti { animation: none } }
      `}</style>
    </div>
  );
}
