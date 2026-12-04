import type { EvalQuestion } from "../domain/types";
import { IDS, stableUuid } from "./ids";

const QUESTIONS: Omit<EvalQuestion, "id">[] = [
  {
    question: "Avant de couler une dalle, quelles vérifications notre procédure impose, et qui doit signer ?",
    personaId: IDS.lea,
    expectedCodes: ["PRO-QUA-014", "FOR-CHA-022"],
    expectRefusal: false,
  },
  {
    question: "Et pour une dalle sur bac acier ?",
    personaId: IDS.lea,
    expectedCodes: [],
    expectRefusal: true,
  },
  {
    question: "Et pour une dalle sur bac acier ?",
    personaId: IDS.marc,
    expectedCodes: ["CR-2026-03-12"],
    expectRefusal: false,
  },
  {
    question: "Qui valide un plan d'exécution ?",
    personaId: IDS.lea,
    expectedCodes: ["PRO-EXE-008"],
    expectRefusal: false,
  },
  {
    question: "Où archive-t-on la fiche d'autorisation de coulage ?",
    personaId: IDS.lea,
    expectedCodes: ["PRO-DOC-003"],
    expectRefusal: false,
  },
  {
    question: "Que doit contenir une note de calcul de structure ?",
    personaId: IDS.lea,
    expectedCodes: ["MOD-STR-007"],
    expectRefusal: false,
  },
  {
    question: "Que doit contenir une note de calcul de structure ?",
    personaId: IDS.marc,
    expectedCodes: [],
    expectRefusal: true,
  },
  {
    question: "Comment se déroule une visite de chantier ?",
    personaId: IDS.noah,
    expectedCodes: ["WIKI-VIS-001"],
    expectRefusal: false,
  },
  {
    question: "Avant de couler une dalle, quelles vérifications sont obligatoires ?",
    personaId: IDS.noah,
    expectedCodes: [],
    expectRefusal: true,
  },
  {
    question: "Quel est le prix du café à la machine ?",
    personaId: IDS.lea,
    expectedCodes: [],
    expectRefusal: true,
  },
];

export function evalQuestions(): EvalQuestion[] {
  return QUESTIONS.map((question) => ({
    ...question,
    id: stableUuid(`ingenova-eval:${question.personaId}:${question.question}`),
  }));
}
