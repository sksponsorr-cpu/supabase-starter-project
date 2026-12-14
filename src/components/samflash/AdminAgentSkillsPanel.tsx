import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { adminGetAgentSkills, adminSaveAgentSkills } from "@/lib/agent-flash-skills.functions";

/** Skills de l'Agent Flash : texte lu par Gemini 4 Neon à chaque génération. */
export function AdminAgentSkillsPanel() {
  const get = useServerFn(adminGetAgentSkills);
  const save = useServerFn(adminSaveAgentSkills);
  const [content, setContent] = useState("");
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    get({})
      .then((r) => {
        setContent(r.content);
        setUpdatedAt(r.updatedAt);
      })
      .catch((e) => setMessage(e instanceof Error ? e.message : "Chargement impossible."));
  }, [get]);

  async function onSave() {
    setBusy(true);
    setMessage(null);
    try {
      await save({ data: { content } });
      setUpdatedAt(new Date().toISOString());
      setMessage("Skills enregistrés. Ils seront utilisés dès la prochaine génération.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Enregistrement impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="glass mx-auto mt-6 max-w-3xl rounded-3xl p-6 space-y-4">
      <div>
        <h2 className="text-xl font-bold">Skills Agent Flash</h2>
        <p className="text-sm text-muted-foreground">Consignes motion design lues par l'agent à chaque génération. {updatedAt ? `Dernière modification : ${new Date(updatedAt).toLocaleString("fr-FR")}` : "Texte par défaut actif."}</p>
      </div>
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        rows={18}
        className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 font-mono text-xs leading-relaxed outline-none focus:border-primary"
      />
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-muted-foreground">{content.length} caractères</span>
        <button type="button" disabled={busy || content.trim().length < 20} onClick={onSave} className="rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground disabled:opacity-50">
          Enregistrer les skills
        </button>
      </div>
      {message && <p className="text-sm text-muted-foreground">{message}</p>}
    </section>
  );
}
