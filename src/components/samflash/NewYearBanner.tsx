/** « Bonne année 2027 » : texte animé qui s'écrit, scintille et sort, puis recommence en boucle. */
export function NewYearBanner() {
  const texte = "Bonne année 2027 · Joyeuse fête à vous";
  return (
    <div className="ny-boucle pointer-events-none mx-auto flex w-full justify-center px-4 text-center" aria-live="polite">
      <p className="ny-lettres text-2xl font-black tracking-tight sm:text-3xl">
        {texte.split("").map((c, i) => (
          <span key={i} className="ny-lettre" style={{ animationDelay: `${i * 0.05}s` }}>{c === " " ? "\u00A0" : c}</span>
        ))}
      </p>
      <style>{`
        @keyframes ny-entree { 0% { opacity: 0; transform: translateY(10px) scale(.9); filter: blur(6px) } 100% { opacity: 1; transform: none; filter: none } }
        @keyframes ny-scintille { 0%,100% { text-shadow: 0 0 6px rgba(56,189,248,.4) } 50% { text-shadow: 0 0 18px rgba(244,114,182,.9), 0 0 4px #fde047 } }
        @keyframes ny-boucle { 0% { opacity: 0 } 12% { opacity: 1 } 80% { opacity: 1 } 92%,100% { opacity: 0 } }
        .ny-boucle { animation: ny-boucle 7s ease-in-out infinite; }
        .ny-lettres { background: linear-gradient(90deg, #7dd3fc, #f9a8d4, #fde047); -webkit-background-clip: text; background-clip: text; color: transparent; animation: ny-scintille 1.4s ease-in-out infinite; }
        .ny-lettre { display: inline-block; opacity: 0; animation: ny-entree .45s ease both; }
        @media (prefers-reduced-motion: reduce) { .ny-boucle, .ny-lettres, .ny-lettre { animation: none; opacity: 1; } }
      `}</style>
    </div>
  );
}
