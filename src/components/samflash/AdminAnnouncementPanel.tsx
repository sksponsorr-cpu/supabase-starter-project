import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { sendAnnouncementEmail } from "@/lib/announcements.functions";

export function AdminAnnouncementPanel() {
  const send = useServerFn(sendAnnouncementEmail);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  async function count() {
    setBusy(true);
    setResult(null);
    try {
      const r = await send({ data: { subject: subject || "x", body: body || "x", dryRun: true } });
      setResult(`${r.total} destinataire(s) inscrit(s) avec un e-mail.`);
    } catch (e) {
      setResult(e instanceof Error ? e.message : "Erreur");
    } finally {
      setBusy(false);
    }
  }

  async function sendAll() {
    if (!window.confirm("Envoyer cette annonce à tous les utilisateurs inscrits ? Cette action est irréversible.")) return;
    setBusy(true);
    let offset: number | null = 0;
    let sent = 0;
    let failed = 0;
    let total = 0;
    try {
      while (offset !== null) {
        const r = await send({ data: { subject, body, offset, limit: 50 } });
        sent += r.sent;
        failed += r.failed;
        total = r.total;
        offset = r.nextOffset;
        setResult(`Envoi en cours : ${sent + failed} / ${total}`);
      }
      setResult(`Terminé. Envoyés : ${sent} · Échecs : ${failed} · Total : ${total}`);
    } catch (e) {
      setResult(`Interrompu après ${sent} envoi(s). ${e instanceof Error ? e.message : ""}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="glass mx-auto mt-6 max-w-2xl rounded-3xl p-6 space-y-4">
      <div>
        <h2 className="text-xl font-bold">Annonce par e-mail</h2>
        <p className="text-sm text-muted-foreground">Envoyée à tous les comptes inscrits, par lots de 50, via Brevo.</p>
      </div>
      <input
        value={subject}
        onChange={(e) => setSubject(e.target.value)}
        placeholder="Objet, ex. Flash est maintenant opérationnel"
        className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm outline-none focus:border-primary"
      />
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        rows={8}
        placeholder="Votre message…"
        className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm outline-none focus:border-primary"
      />
      <div className="flex flex-wrap gap-3">
        <button type="button" disabled={busy} onClick={count} className="rounded-full border border-white/15 px-5 py-2.5 text-sm font-semibold disabled:opacity-50">
          Compter les destinataires
        </button>
        <button type="button" disabled={busy || !subject.trim() || !body.trim()} onClick={sendAll} className="rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground disabled:opacity-50">
          Envoyer à tous
        </button>
      </div>
      {result && <p className="text-sm text-muted-foreground">{result}</p>}
    </section>
  );
}
