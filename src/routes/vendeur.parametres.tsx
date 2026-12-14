import { createFileRoute, Link } from "@tanstack/react-router";

// Page gelée : bientôt disponible.
export const Route = createFileRoute("/vendeur/parametres")({
  component: ComingSoon,
});

function ComingSoon() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-black px-6 text-center text-white">
      <span className="rounded-full border border-white/15 bg-white/5 px-4 py-1 text-xs font-semibold uppercase tracking-widest text-lime-300 backdrop-blur-xl">
        Bientôt disponible
      </span>
      <h1 className="text-3xl font-extrabold tracking-tight">Cet espace arrive bientôt</h1>
      <p className="max-w-sm text-sm text-white/60">Nous finalisons cette section. Revenez très prochainement.</p>
      <Link to="/" className="mt-2 rounded-full bg-lime-300 px-5 py-2.5 text-sm font-bold text-black">Retour à l'accueil</Link>
    </main>
  );
}
