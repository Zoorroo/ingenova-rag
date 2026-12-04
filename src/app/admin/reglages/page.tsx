import type { Metadata } from "next";
import { EMBEDDING_DIM, MAX_OOV_RATIO, MIN_COVERAGE, SCORE_THRESHOLD } from "@/lib/rag/constants";
import { hostingLabel, providerModel, resolveProvider } from "@/lib/rag/provider";

export const metadata: Metadata = { title: "Réglages du modèle" };

export default function SettingsPage() {
  const provider = resolveProvider();
  const rows = [
    ["Fournisseur", `${provider} · ${hostingLabel(provider)}`],
    ["Modèle de réponse", providerModel(provider)],
    ["Dimension des vecteurs", String(EMBEDDING_DIM)],
    ["Seuil de similarité", SCORE_THRESHOLD.toFixed(2)],
    ["Couverture minimale (démo)", MIN_COVERAGE.toFixed(2)],
    ["Mots inconnus max (démo)", MAX_OOV_RATIO.toFixed(2)],
  ];
  return (
    <div className="pb-16">
      <h1 className="text-2xl font-semibold">Réglages du modèle</h1>
      <p className="mt-1 mb-5 max-w-2xl text-muted">
        En démonstration, les vecteurs sont un sac de mots haché, déterministe, et la réponse est extraite des passages. Pour un modèle hébergé, réglez <span className="font-mono">DEMO_MODE=false</span> et <span className="font-mono">LLM_PROVIDER=mistral</span> (Union européenne) ou <span className="font-mono">openai</span>. Les clés ne sont pas saisies ici.
      </p>
      <dl className="max-w-xl divide-y divide-line rounded-xl border border-line bg-white">
        {rows.map(([label, value]) => (
          <div key={label} className="grid grid-cols-[1fr_auto] gap-3 px-4 py-3 text-sm">
            <dt className="text-muted">{label}</dt>
            <dd className="font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 max-w-xl text-sm text-muted">
        Après un changement de fournisseur d’embeddings, réindexez les documents : la colonne pgvector fait {EMBEDDING_DIM} dimensions. OpenAI est demandé à cette taille ; Mistral (1024) est moyenné pour y entrer.
      </p>
    </div>
  );
}
