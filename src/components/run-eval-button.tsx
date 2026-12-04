"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { runEvaluation } from "@/server/actions";

export function RunEvalButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="grid justify-items-end gap-2">
      <button
        type="button"
        data-testid="run-eval"
        disabled={pending}
        className="rounded-[9px] bg-accent px-3 py-2 font-medium text-white disabled:opacity-60"
        onClick={async () => {
          setPending(true);
          setError(null);
          try {
            await runEvaluation(new FormData());
            router.refresh();
          } catch (caught) {
            setError(caught instanceof Error ? caught.message : "L'évaluation a échoué.");
          } finally {
            setPending(false);
          }
        }}
      >
        {pending ? "Évaluation…" : "Lancer l’évaluation"}
      </button>
      {error ? <p className="text-sm text-[#9a3412]">{error}</p> : null}
    </div>
  );
}
