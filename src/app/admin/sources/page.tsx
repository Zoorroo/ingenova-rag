import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/current-user";
import { appToday } from "@/lib/demo";
import { collectionStatusLabel, formatSync, kindLabel } from "@/lib/domain/labels";
import { getRepository } from "@/lib/data/repository";
import { UploadForm } from "@/components/upload-form";
import { reindexDocument } from "@/server/actions";

export const metadata: Metadata = { title: "Sources indexées" };

const PIPELINE = [
  ["1 · Collecte", "Connecteurs SharePoint, Notion, PDF"],
  ["2 · Découpage", "Passages avec titre et page"],
  ["3 · Index", "Vecteurs + mots-clés (Postgres pgvector)"],
  ["4 · Recherche", "Filtre de droits, puis meilleurs passages"],
  ["5 · Réponse", "Rédigée uniquement depuis les passages, sources citées"],
];

export default async function SourcesPage() {
  const user = await requireAdmin();
  const repo = getRepository();
  const [collections, documents, stats] = await Promise.all([repo.listCollections(), repo.listDocuments(user), repo.stats()]);
  const today = appToday();
  const cards = [
    ["Documents indexés", String(stats.documents)],
    ["Passages (morceaux)", stats.chunks.toLocaleString("fr-FR")],
    ["Questions de test", String(stats.questions)],
    ["Dernière synchronisation", formatSync(stats.lastSync, today)],
  ];

  return (
    <div className="pb-16">
      <h1 className="text-2xl font-semibold">Sources indexées</h1>
      <p className="mt-1 mb-5 text-muted">Ce que l’assistant a le droit de lire, et quand il l’a relu pour la dernière fois. Données de démonstration.</p>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(([label, value]) => (
          <article key={label} className="rounded-xl border border-line bg-white px-4 py-4">
            <p className="text-xs text-muted">{label}</p>
            <p className={`mt-1.5 font-semibold ${label.startsWith("Dernière") ? "text-xl" : "text-[26px]"}`}>{value}</p>
          </article>
        ))}
      </div>
      <div className="mt-4 overflow-auto rounded-xl border border-line bg-white">
        <table className="w-full min-w-[720px] border-collapse text-left">
          <thead className="bg-sidebar text-xs text-muted">
            <tr>
              {["Source", "Type", "Documents", "Visible par", "Synchro", "État"].map((head) => (
                <th key={head} className="px-3.5 py-2.5 font-medium">
                  {head}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {collections.map((collection) => (
              <tr key={collection.id} className="border-t border-line">
                <td className="px-3.5 py-3 font-semibold">{collection.name}</td>
                <td className="px-3.5 py-3">{kindLabel(collection.kind)}</td>
                <td className="px-3.5 py-3">{collection.documents}</td>
                <td className="px-3.5 py-3">{collection.accessLabel}</td>
                <td className="px-3.5 py-3">{collection.syncLabel}</td>
                <td className="px-3.5 py-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      collection.status === "ready"
                        ? "bg-accent-soft text-accent"
                        : collection.status === "indexing"
                          ? "bg-[#eef2ff] text-[#3d4fd1]"
                          : "bg-[#fff6e0] text-[#8a6200]"
                    }`}
                  >
                    {collectionStatusLabel(collection.status, collection.unreadable)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2 className="mt-6 mb-2.5 text-sm font-semibold">Comment une question devient une réponse</h2>
      <div className="flex flex-wrap items-stretch gap-2">
        {PIPELINE.map(([title, body], index) => (
          <div key={title} className="flex items-center gap-2">
            <article className="w-44 rounded-xl border border-line bg-white p-3 text-xs">
              <b className="mb-1 block text-[13px]">{title}</b>
              {body}
            </article>
            {index < PIPELINE.length - 1 ? <span className="text-muted">→</span> : null}
          </div>
        ))}
      </div>
      <h2 className="mt-6 text-sm font-semibold">Documents</h2>
      <ul className="mt-2 divide-y divide-line rounded-xl border border-line bg-white">
        {documents.map((document) => (
          <li key={document.id} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-sm">
            <span>
              <b className="font-mono text-xs">{document.code}</b> · {document.title}
              <span className="ml-2 text-xs text-muted">{document.status}</span>
            </span>
            <form action={reindexDocument}>
              <input type="hidden" name="documentId" value={document.id} />
              <button type="submit" className="text-xs text-accent">
                Réindexer
              </button>
            </form>
          </li>
        ))}
      </ul>
      <UploadForm collections={collections} />
    </div>
  );
}
