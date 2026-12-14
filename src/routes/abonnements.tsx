import { createFileRoute } from "@tanstack/react-router";
import { SubscriptionsPage } from "@/components/samflash/SubscriptionsPage";

/**
 * Page publique des abonnements : https://www.sam-flash.lat/abonnements
 * Une offre ouverte a son lien : https://www.sam-flash.lat/abonnements?plan=plus
 */
export const Route = createFileRoute("/abonnements")({
  validateSearch: (search: Record<string, unknown>): { plan?: string } => ({
    plan: typeof search.plan === "string" ? search.plan : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Abonnements — Sam flash" },
      { name: "description", content: "Offres Sam flash : compte gratuit et abonnements. Veo 3.1, Grok Imagine et Seedance." },
    ],
  }),
  component: AbonnementsPage,
});

function AbonnementsPage() {
  const { plan } = Route.useSearch();
  return <SubscriptionsPage key={plan ?? "offres"} initialPlan={plan} />;
}
