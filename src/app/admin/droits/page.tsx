import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/current-user";
import { ROLES, TEAMS } from "@/lib/domain/types";
import { roleLabel, teamLabel } from "@/lib/domain/labels";
import { getRepository } from "@/lib/data/repository";
import { updateDocumentAcl } from "@/server/actions";

export const metadata: Metadata = { title: "Droits d’accès" };

export default async function RightsPage() {
  const user = await requireAdmin();
  const documents = await getRepository().listDocuments(user);
  return (
    <div className="pb-16">
      <h1 className="text-2xl font-semibold">Droits d’accès</h1>
      <p className="mt-1 mb-5 max-w-2xl text-muted">
        Un document est lisible si l’équipe et le rôle de la personne y figurent. Une liste vide signifie « tout le monde » sur cet axe. Le référent qualité lit toujours tout. Le filtre est appliqué dans la recherche, pas seulement à l’écran.
      </p>
      <div className="grid gap-3">
        {documents.map((document) => (
          <form key={document.id} action={updateDocumentAcl} className="rounded-xl border border-line bg-white p-4">
            <input type="hidden" name="documentId" value={document.id} />
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-semibold">
                <span className="font-mono text-xs">{document.code}</span> · {document.title}
              </h2>
              <span className="text-xs text-muted">{document.accessLabel}</span>
            </div>
            <div className="mt-3 flex flex-wrap gap-4 text-sm">
              <fieldset className="flex flex-wrap gap-3">
                <legend className="mb-1 text-xs text-muted">Équipes</legend>
                {TEAMS.map((team) => (
                  <label key={team} className="flex items-center gap-1.5">
                    <input type="checkbox" name="teams" value={team} defaultChecked={document.teams.includes(team)} />
                    {teamLabel(team)}
                  </label>
                ))}
              </fieldset>
              <fieldset className="flex flex-wrap gap-3">
                <legend className="mb-1 text-xs text-muted">Rôles</legend>
                {ROLES.filter((role) => role !== "admin").map((role) => (
                  <label key={role} className="flex items-center gap-1.5">
                    <input type="checkbox" name="roles" value={role} defaultChecked={document.roles.includes(role)} />
                    {roleLabel(role)}
                  </label>
                ))}
              </fieldset>
            </div>
            <button type="submit" className="mt-3 text-sm text-accent">
              Enregistrer
            </button>
          </form>
        ))}
      </div>
    </div>
  );
}
