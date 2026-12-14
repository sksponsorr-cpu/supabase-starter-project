import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, ArrowRight, Plug } from "lucide-react";
import { McpConnectSheet } from "@/components/samflash/McpConnectSheet";
import { ToolLogo } from "@/components/samflash/ToolLogo";
import { aiAccess } from "@/lib/chat.functions";

export const Route = createFileRoute("/outils-ai")({
  head: () => ({
    meta: [
      { title: "Plus outils AI — Sam flash 2.0" },
      { name: "description", content: "Chat IA, programmation, clonage vidéo et avatars IA, avec un seul portefeuille de crédits." },
    ],
  }),
  component: ToolsPage,
});

type ToolId = "clonage-video" | "flash-edit";

type Tool = {
  id: ToolId;
  name: string;
  logo: string;
  logo2?: string;
  description: string;
  price: string;
  /** Ouvert à tous les utilisateurs (sinon réservé à l'admin, « Bientôt disponible » pour les autres). */
  openToAll?: boolean;
};

const TOOLS: Tool[] = [
  {
    id: "clonage-video",
    name: "Clonage vidéo",
    logo: "/tools/clonage-video.png",
    description: "Donnez les mouvements d'une vidéo à un autre personnage.",
    price: "À partir de 0,9 crédit / seconde",
    openToAll: true,
  },
  {
    id: "flash-edit",
    name: "Flash Edit",
    logo: "/tools/flash-edit.png",
    description: "Modifiez une vidéo avec une consigne : angles de caméra, couleurs, personnages de référence.",
    price: "Selon la durée et la résolution, affiché avant lancement",
    openToAll: true,
  },
];

/** Lien vers la bonne page selon l'outil. */
function OpenLink({ id, className, children }: { id: ToolId; className?: string; children: React.ReactNode }) {
  if (id === "clonage-video") {
    return (
      <Link to="/clonage-video" className={className}>
        {children}
      </Link>
    );
  }
  if (id === "flash-edit") {
    return (
      <Link to="/flash-edit" className={className}>
        {children}
      </Link>
    );
  }
  return (
    <Link to="/avatar-ai" className={className}>
      {children}
    </Link>
  );
}

function ToolsPage() {
  const checkAccess = useServerFn(aiAccess);
  const [enabled, setEnabled] = useState(false);
  const [mcpOpen, setMcpOpen] = useState(false);
  useEffect(() => {
    checkAccess({})
      .then((r) => setEnabled(r.enabled))
      .catch(() => setEnabled(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <main className="min-h-screen bg-background px-5 pb-12 pt-6 text-foreground">
      <div className="mx-auto max-w-2xl">
        <Link to="/app" className="inline-flex items-center gap-2 text-sm text-muted-foreground">
          <ArrowLeft className="h-4 w-4" /> Retour au studio
        </Link>

        <h1 className="mt-4 text-3xl font-semibold tracking-tight">Plus outils AI</h1>
        <p className="mt-2 text-[15px] text-muted-foreground">
          Tous ces outils utilisent le même portefeuille de crédits que le reste de Sam flash.
        </p>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {TOOLS.map((tool) => {
            const open = tool.openToAll === true || enabled;
            const body = (
              <>
                <div className="flex h-36 items-center justify-center bg-zinc-100">
                  <div className="flex items-center justify-center gap-3">
                          <ToolLogo src={tool.logo} name={tool.name} className="h-28 w-28" />
                          {tool.logo2 && <ToolLogo src={tool.logo2} name={tool.name} className="h-28 w-28" />}
                        </div>
                </div>
                <div className="flex flex-1 flex-col gap-2 p-5">
                  <h2 className="text-lg font-semibold">{tool.name}</h2>
                  <p className="text-sm leading-relaxed text-zinc-600">{tool.description}</p>
                  <div className="mt-auto flex items-center justify-between pt-4">
                    <span className="text-xs font-medium text-zinc-500">{tool.price}</span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-4 py-2 text-sm font-medium ${
                        open ? "bg-zinc-900 text-white" : "bg-zinc-200 text-zinc-500"
                      }`}
                    >
                      {open ? "Ouvrir" : "Bientôt disponible"} {open && <ArrowRight className="h-4 w-4" />}
                    </span>
                  </div>
                </div>
              </>
            );
            return (
              <article key={tool.id} className="flex flex-col overflow-hidden rounded-3xl glass text-foreground transition-transform duration-300 hover:-translate-y-1">
                {open ? (
                  <OpenLink id={tool.id} className="flex flex-1 flex-col">
                    {body}
                  </OpenLink>
                ) : (
                  <div className="flex flex-1 flex-col opacity-90">{body}</div>
                )}
              </article>
            );
          })}

          <article className="flex flex-col overflow-hidden rounded-3xl glass text-foreground transition-transform duration-300 hover:-translate-y-1">
            <button type="button" onClick={() => setMcpOpen(true)} className="flex flex-1 flex-col text-left">
              <div className="flex h-36 items-center justify-center bg-zinc-100">
                <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-zinc-900 text-white">
                  <Plug className="h-9 w-9" />
                </span>
              </div>
              <div className="flex flex-1 flex-col gap-2 p-5">
                <h2 className="text-lg font-semibold">Connexion MCP</h2>
                <p className="text-sm leading-relaxed text-zinc-600">Utilise Sam Flash depuis Claude ou ChatGPT, étape par étape.</p>
                <div className="mt-auto flex items-center justify-between pt-4">
                  <span className="text-xs font-medium text-zinc-500">Crédits débités de ton compte</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-zinc-900 px-4 py-2 text-sm font-medium text-white">
                    Ouvrir <ArrowRight className="h-4 w-4" />
                  </span>
                </div>
              </div>
            </button>
          </article>
        </div>
      </div>
      <McpConnectSheet open={mcpOpen} onClose={() => setMcpOpen(false)} />
    </main>
  );
}
