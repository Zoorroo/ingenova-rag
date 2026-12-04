"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ROLES, TEAMS } from "@/lib/domain/types";
import type { CollectionView } from "@/lib/data/views";
import { roleLabel, teamLabel } from "@/lib/domain/labels";

export function UploadForm({ collections }: { collections: CollectionView[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  return (
    <form
      className="mt-4 grid gap-3 rounded-xl border border-line bg-white p-4"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setError(null);
        setDone(null);
        const response = await fetch("/api/documents", { method: "POST", body: new FormData(event.currentTarget) });
        const payload = (await response.json().catch(() => null)) as { error?: string; document?: { code: string } } | null;
        setPending(false);
        if (!response.ok) {
          setError(payload?.error ?? "Import impossible.");
          return;
        }
        setDone(payload?.document?.code ?? "Document indexé");
        event.currentTarget.reset();
        router.refresh();
      }}
    >
      <h2 className="font-semibold">Importer un document</h2>
      <p className="text-sm text-muted">PDF, Word (.docx) ou Markdown. Le texte est découpé avec le numéro de page, puis indexé.</p>
      <div className="grid gap-3 md:grid-cols-2">
        <label className="grid gap-1 text-xs font-medium text-muted">
          Titre
          <input name="title" required minLength={3} className="rounded-lg border border-line px-3 py-2 text-sm font-normal text-ink" />
        </label>
        <label className="grid gap-1 text-xs font-medium text-muted">
          Code
          <input name="code" required placeholder="PRO-QUA-030" className="rounded-lg border border-line px-3 py-2 font-mono text-sm font-normal text-ink" />
        </label>
        <label className="grid gap-1 text-xs font-medium text-muted">
          Collection
          <select name="collectionId" className="rounded-lg border border-line px-3 py-2 text-sm font-normal text-ink" defaultValue={collections[0]?.id}>
            {collections.map((collection) => (
              <option key={collection.id} value={collection.id}>
                {collection.name}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-xs font-medium text-muted">
          Fichier
          <input name="file" type="file" required accept=".pdf,.docx,.md,.txt,application/pdf,text/markdown,text/plain" data-testid="upload-file" className="text-sm font-normal" />
        </label>
      </div>
      <fieldset className="flex flex-wrap gap-3 text-sm">
        <legend className="mb-1 text-xs font-medium text-muted">Équipes autorisées (aucune = toutes)</legend>
        {TEAMS.map((team) => (
          <label key={team} className="flex items-center gap-1.5">
            <input type="checkbox" name="teams" value={team} />
            {teamLabel(team)}
          </label>
        ))}
      </fieldset>
      <fieldset className="flex flex-wrap gap-3 text-sm">
        <legend className="mb-1 text-xs font-medium text-muted">Rôles autorisés (aucun = tous)</legend>
        {ROLES.filter((role) => role !== "admin").map((role) => (
          <label key={role} className="flex items-center gap-1.5">
            <input type="checkbox" name="roles" value={role} />
            {roleLabel(role)}
          </label>
        ))}
      </fieldset>
      {error ? <p className="text-sm text-[#9a3412]">{error}</p> : null}
      {done ? <p className="text-sm text-accent">{done} est indexé.</p> : null}
      <button type="submit" disabled={pending} data-testid="upload-submit" className="w-fit rounded-[9px] bg-accent px-3 py-2 font-medium text-white disabled:opacity-60">
        {pending ? "Indexation…" : "Indexer"}
      </button>
    </form>
  );
}
