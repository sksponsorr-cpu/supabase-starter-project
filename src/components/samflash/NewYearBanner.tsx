import { useEffect, useState } from "react";

/** « Bonne année 2027 » : le texte s'écrit lettre par lettre, puis sort en fondu. Pas de carte. */
export function NewYearBanner() {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const t = window.setTimeout(() => setVisible(false), 6500);
    return () => window.clearTimeout(t);
  }, []);
  if (!visible) return null;
  const texte = "Bonne année 2027 · Joyeuse fête à vous";
  return (
    <div className="ny-intro pointer-events-none mx-auto flex w-full justify-center px-4 text-center" aria-live="polite">
      <p className="ny-lettres text-lg font-extrabold tracking-tight sm:text-2xl">
        {texte.split("").map((c, i) => (
          <span key={i} className="ny-lettre" style={{ animationDelay: `${i * 0.045}s` }}>{c === " " ? "\u00A0" : c}</span>
        ))}
      </p>
      <style>{`
        @keyframes ny-lettre { from { opacity: 0; transform: translateY(8px); filter: blur(4px) } to { opacity: 1; transform: none; filter: none } }
        @keyframes ny-sortie { from { opacity: 1; transform: translateY(0) } to { opacity: 0; transform: translateY(-14px) } }
        .ny-lettre { display: inline-block; opacity: 0; animation: ny-lettre .4s ease both; }
        .ny-intro { animation: ny-sortie .6s ease 6s both; }
        @media (prefers-reduced-motion: reduce) { .ny-lettre { opacity: 1; animation: none } .ny-intro { animation: none; display: none } }
      `}</style>
    </div>
  );
}
