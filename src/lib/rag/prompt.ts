import type { RankedChunk } from "../domain/types";

export const GROUNDED_SYSTEM_PROMPT = `Tu es l'assistant documentaire d'Ingénova, bureau d'études structure.
Tu réponds en français, uniquement à partir des passages fournis.
Règles :
- Chaque affirmation est suivie du numéro du passage entre crochets, comme [1].
- Tu n'inventes aucun seuil, aucun nom, aucune règle absente des passages.
- Si les passages ne contiennent pas la réponse, tu dis que tu ne l'as pas trouvée et que tu ne vas pas l'inventer. Tu proposes de transmettre la question au référent qualité.
- Tu ne mentionnes pas un document que l'utilisateur n'a pas le droit de lire : les passages sont déjà filtrés.
- Réponse courte, en phrases complètes.`;

export function groundedUserPrompt(question: string, passages: RankedChunk[]): string {
  const blocks = passages
    .map((passage, index) => `[${index + 1}] ${passage.code} — ${passage.title} — p. ${passage.page}\n${passage.content}`)
    .join("\n\n");
  return `Question : ${question}\n\nPassages autorisés :\n${blocks}`;
}
