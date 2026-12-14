import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Clapperboard, Film, Loader2, Upload, X, Copy, Check } from "lucide-react";
import { runAgentFlash } from "@/lib/agent-flash.functions";

export const Route = createFileRoute("/agent-flash")({
  head: () => ({ meta: [{ title: "Agent Flash — Sam flash" }] }),
  component: AgentFlashPage,
});

type Mode = "ad" | "edit";
const STYLES = ["Motion design", "Minimaliste", "Dynamique", "Luxe", "Néon"];
const FORMATS = ["9:16 (mobile)", "16:9 (YouTube)", "1:1 (carré)"];

const TITLES: Record<Mode, { title: string; hint: string; icon: typeof Clapperboard }> = {
  ad: { title: "Créer une pub", hint: "Pub animée pour votre produit", icon: Clapperboard },
  edit: { title: "Monter une vidéo", hint: "Assemblez vos plans et vos textes", icon: Film },
};

function fileToBase64(file: File): Promise<{ mime: string; data: string }> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => {
      const s = String(r.result);
      resolve({ mime: file.type, data: s.slice(s.indexOf(",") + 1) });
    };
    r.onerror = () => reject(new Error("Lecture impossible"));
    r.readAsDataURL(file);
  });
}

/** Extrait le fichier HTML complet d'une réponse, s'il y en a un. */
function extractHtml(text: string): string | null {
  const fenced = text.match(/```html\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : text;
  const start = candidate.toLowerCase().indexOf("<!doctype html");
  if (start === -1) return null;
  const end = candidate.toLowerCase().lastIndexOf("</html>");
  return end === -1 ? null : candidate.slice(start, end + "</html>".length);
}

function AgentFlashPage() {
  const run = useServerFn(runAgentFlash);
  const [mode, setMode] = useState<Mode | null>(null);
  const [brief, setBrief] = useState("");
  const [duration, setDuration] = useState(15);
  const [style, setStyle] = useState(STYLES[0]);
  const [format, setFormat] = useState(FORMATS[0]);
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [plan, setPlan] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function submit() {
    if (!mode) return;
    setBusy(true);
    setError(null);
    setPlan(null);
    try {
      const images = await Promise.all(files.slice(0, 3).map(fileToBase64));
      const r = await run({ data: { mode, brief, duration, style, format, images } });
      if (r.ok) {
        setPlan(r.plan);
        setVideoUrl(r.videoUrl);
      }
      else setError(r.message);
    } catch {
      setError("Connexion impossible. Réessayez.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#03050c] px-5 pb-24 pt-8 text-white">
      <div className="pointer-events-none fixed inset-0" aria-hidden style={{
        background: "radial-gradient(40% 35% at 15% 10%,rgba(56,189,248,.28),transparent 70%),radial-gradient(35% 30% at 90% 30%,rgba(236,72,153,.22),transparent 70%),radial-gradient(35% 30% at 50% 100%,rgba(250,204,21,.14),transparent 70%)",
        filter: "blur(28px)",
      }} />
      <main className="relative z-10 mx-auto max-w-md">
        <p className="text-center text-xs uppercase tracking-[0.3em] text-sky-300">Sam Flash</p>
        <h1 className="mt-2 text-center text-[28px] font-extrabold tracking-tight">Agent Flash</h1>
        <p className="mt-2 text-center text-sm text-white/60">Que voulez-vous créer aujourd'hui ?</p>

        {/* Choix du mode */}
        <div className="mt-7 grid grid-cols-2 gap-3">
          {(["ad", "edit"] as Mode[]).map((m) => {
            const C = TITLES[m];
            const on = mode === m;
            return (
              <button
                key={m}
                type="button"
                onClick={() => { setMode(m); setPlan(null); setError(null); }}
                className={`rounded-[26px] border p-5 text-left backdrop-blur-2xl transition-all duration-500 hover:-translate-y-1 ${on ? "border-sky-300/70 bg-gradient-to-b from-sky-400/25 to-white/[0.03] shadow-[0_24px_60px_-30px_rgba(56,189,248,.8)]" : "border-white/12 bg-white/[0.05]"}`}
              >
                <C.icon className={`h-6 w-6 ${on ? "text-sky-300" : "text-white/70"}`} />
                <p className="mt-4 font-bold">{C.title}</p>
                <p className="mt-1 text-xs text-white/55">{C.hint}</p>
              </button>
            );
          })}
        </div>

        {mode && (
          <section className="mt-6 space-y-4 rounded-[28px] border border-white/12 bg-white/[0.05] p-5 backdrop-blur-2xl animate-[af-in_.6s_cubic-bezier(.2,.8,.2,1)_both]">
            <label className="block space-y-2 text-sm">
              <span className="text-white/75">{mode === "ad" ? "Votre produit et votre message" : "Vos plans, textes et consignes de montage"}</span>
              <textarea
                value={brief}
                onChange={(e) => setBrief(e.target.value)}
                rows={5}
                maxLength={4000}
                placeholder={mode === "ad" ? "Ex. Café glacé à la vanille, cible jeunes actifs, ton joyeux, call to action : « Goûtez-le aujourd'hui »." : "Ex. Trois plans de notre atelier, texte d'accroche au début, musique douce, fin sur notre logo."}
                className="w-full rounded-2xl border border-white/12 bg-white/[0.06] px-4 py-3 text-sm outline-none transition-colors focus:border-sky-300/70"
              />
            </label>

            <label className="block space-y-2 text-sm">
              <span className="text-white/75">Images (produit, plans) · 3 maximum</span>
              <div className="flex flex-wrap items-center gap-2">
                {files.map((f, i) => (
                  <span key={i} className="flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.06] px-3 py-1.5 text-xs">
                    {f.name.slice(0, 18)}
                    <button type="button" onClick={() => setFiles(files.filter((_, j) => j !== i))} aria-label="Retirer"><X className="h-3 w-3" /></button>
                  </span>
                ))}
                {files.length < 3 && (
                  <span className="flex cursor-pointer items-center gap-2 rounded-2xl border border-dashed border-sky-300/40 px-4 py-3 text-xs text-sky-200 transition-colors hover:bg-sky-300/10">
                    <Upload className="h-4 w-4" /> Ajouter
                    <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) setFiles([...files, f].slice(0, 3));
                      e.target.value = "";
                    }} />
                  </span>
                )}
              </div>
            </label>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <label className="space-y-2">
                <span className="text-white/75">Durée · {duration} s</span>
                <input type="range" min={5} max={30} value={duration} onChange={(e) => setDuration(Number(e.target.value))} className="w-full accent-sky-400" />
              </label>
              <label className="space-y-2">
                <span className="text-white/75">Format</span>
                <select value={format} onChange={(e) => setFormat(e.target.value)} className="w-full rounded-xl border border-white/12 bg-white/[0.06] px-3 py-2 outline-none">
                  {FORMATS.map((f) => <option key={f} value={f} className="bg-[#0b0f1e]">{f}</option>)}
                </select>
              </label>
            </div>

            <div className="space-y-2 text-sm">
              <span className="text-white/75">Style d'animation</span>
              <div className="flex flex-wrap gap-2">
                {STYLES.map((s) => (
                  <button key={s} type="button" onClick={() => setStyle(s)} className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${style === s ? "bg-sky-300 text-black" : "border border-white/12 text-white/70 hover:border-sky-300/60"}`}>{s}</button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={submit}
              disabled={busy || brief.trim().length < 10}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-sky-400 to-pink-400 py-3.5 text-sm font-extrabold text-black transition-transform active:scale-[.97] disabled:opacity-50"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {busy ? "L'agent prépare votre plan…" : "Générer le plan"}
            </button>
            {error && <p className="text-center text-sm text-rose-300">{error}</p>}
          </section>
        )}

        {plan && (
          <section className="mt-6 rounded-[28px] border border-emerald-300/25 bg-emerald-300/[0.06] p-5 backdrop-blur-2xl animate-[af-in_.6s_cubic-bezier(.2,.8,.2,1)_both]">
            <div className="flex items-center justify-between">
              <p className="font-bold text-emerald-200">Votre plan</p>
              <button type="button" onClick={async () => { await navigator.clipboard.writeText(plan); setCopied(true); setTimeout(() => setCopied(false), 1500); }} className="flex items-center gap-1.5 rounded-full border border-white/12 px-3 py-1.5 text-xs">
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} {copied ? "Copié" : "Copier"}
              </button>
            </div>
            {videoUrl && (
              <div className="mt-4 space-y-3">
                <video src={videoUrl} controls playsInline className="w-full rounded-2xl border border-white/12 bg-black" />
                <a href={videoUrl} download className="block w-full rounded-full border border-white/15 py-3 text-center text-sm font-bold transition-colors hover:border-emerald-300/60">
                  Télécharger la vidéo
                </a>
              </div>
            )}
            {(() => {
              const html = extractHtml(plan);
              if (!html) return <div className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-white/85">{plan}</div>;
              const download = () => {
                const url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
                const a = document.createElement("a");
                a.href = url;
                a.download = "pub-sam-flash.html";
                a.click();
                URL.revokeObjectURL(url);
              };
              return (
                <div className="mt-4 space-y-3">
                  {/* Sandbox sans allow-same-origin : la pub n'a aucun accès aux données du site */}
                  <iframe
                    title="Aperçu de la publicité"
                    sandbox="allow-scripts"
                    srcDoc={html}
                    className="h-[520px] w-full rounded-2xl border border-white/12 bg-black"
                  />
                  <button type="button" onClick={download} className="w-full rounded-full border border-white/15 py-3 text-sm font-bold transition-colors hover:border-emerald-300/60">
                    Télécharger le fichier HTML
                  </button>
                </div>
              );
            })()}
          </section>
        )}
      </main>

      <style>{`
        @keyframes af-in { from { opacity: 0; transform: translateY(16px) scale(.98); filter: blur(6px) } to { opacity: 1; transform: none; filter: blur(0) } }
        @media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important } }
      `}</style>
    </div>
  );
}
