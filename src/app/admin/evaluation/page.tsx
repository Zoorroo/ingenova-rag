import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/current-user";
import { getRepository } from "@/lib/data/repository";
import { RunEvalButton } from "@/components/run-eval-button";

export const metadata: Metadata = { title: "Questions de test" };

export default async function EvaluationPage() {
  const user = await requireAdmin();
  const repo = getRepository();
  const [questions, runs, profiles] = await Promise.all([repo.listEvalQuestions(user), repo.listEvalRuns(user), repo.listProfiles()]);
  const latest = runs[0];
  const names = new Map(profiles.map((profile) => [profile.id, profile.fullName]));

  return (
    <div className="pb-16">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Questions de test</h1>
          <p className="mt-1 max-w-2xl text-muted">
            Chaque question est posée avec le profil indiqué. Le rappel mesure si une source attendue est citée. L’exactitude des refus mesure si l’assistant se tait quand il le doit, y compris quand le document existe mais que le profil n’y a pas droit.
          </p>
        </div>
        <RunEvalButton />
      </div>
      {latest ? (
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <article className="rounded-xl border border-line bg-white p-4" data-testid="hit-rate">
            <p className="text-xs text-muted">Rappel des sources</p>
            <p className="mt-1 text-[26px] font-semibold">{Math.round(latest.hitRate * 100)} %</p>
          </article>
          <article className="rounded-xl border border-line bg-white p-4" data-testid="refusal-accuracy">
            <p className="text-xs text-muted">Exactitude des refus</p>
            <p className="mt-1 text-[26px] font-semibold">{Math.round(latest.refusalAccuracy * 100)} %</p>
          </article>
        </div>
      ) : (
        <p className="mt-5 text-sm text-muted">Aucune évaluation lancée pour l’instant.</p>
      )}
      <div className="mt-4 overflow-auto rounded-xl border border-line bg-white">
        <table className="w-full min-w-[760px] border-collapse text-left text-sm">
          <thead className="bg-sidebar text-xs text-muted">
            <tr>
              {["Question", "Profil", "Attendu", "Résultat"].map((head) => (
                <th key={head} className="px-3.5 py-2.5 font-medium">
                  {head}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {questions.map((question) => {
              const result = latest?.cases.find((item) => item.id === question.id);
              return (
                <tr key={question.id} className="border-t border-line align-top">
                  <td className="px-3.5 py-3">{question.question}</td>
                  <td className="px-3.5 py-3">{names.get(question.personaId) ?? question.personaId}</td>
                  <td className="px-3.5 py-3 text-xs">
                    {question.expectRefusal ? "Refus" : question.expectedCodes.join(", ")}
                  </td>
                  <td className="px-3.5 py-3">
                    {result ? (
                      <span className={result.hit ? "text-accent" : "text-[#9a3412]"}>
                        {result.hit ? "OK" : "Écart"} · {result.refused ? "refusé" : result.citedCodes.join(", ") || "sans source"}
                      </span>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
