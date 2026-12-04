import { answerLocally, type LocalAnswer } from "../rag/ask";
import type { ChunkRecord, DocumentRecord, EvalCaseResult, EvalQuestion, EvalRun, Profile } from "../domain/types";
import { stableUuid } from "../data/ids";

export type EvalMetrics = {
  hitRate: number;
  refusalAccuracy: number;
  cases: EvalCaseResult[];
};

export function scoreCase(question: EvalQuestion, persona: Profile, answer: LocalAnswer): EvalCaseResult {
  const citedCodes = [...new Set(answer.citations.map((citation) => citation.code))];
  const hit = question.expectRefusal
    ? answer.refusal
    : question.expectedCodes.some((code) => citedCodes.includes(code));
  return {
    id: question.id,
    question: question.question,
    personaName: persona.fullName,
    expectedCodes: question.expectedCodes,
    expectRefusal: question.expectRefusal,
    refused: answer.refusal,
    citedCodes,
    hit,
    score: answer.score,
  };
}

export function summarize(cases: EvalCaseResult[]): { hitRate: number; refusalAccuracy: number } {
  const withSources = cases.filter((item) => !item.expectRefusal);
  const hits = withSources.filter((item) => item.hit).length;
  const refusalCorrect = cases.filter((item) => item.refused === item.expectRefusal).length;
  return {
    hitRate: withSources.length === 0 ? 1 : hits / withSources.length,
    refusalAccuracy: cases.length === 0 ? 1 : refusalCorrect / cases.length,
  };
}

export function evaluateCorpus(
  questions: EvalQuestion[],
  profiles: Profile[],
  documents: DocumentRecord[],
  chunks: ChunkRecord[],
  ranAt: string,
): EvalRun {
  const cases = questions.map((question) => {
    const persona = profiles.find((profile) => profile.id === question.personaId);
    if (!persona) throw new Error(`Persona manquant pour ${question.id}`);
    const answer = answerLocally(question.question, persona, documents, chunks);
    return scoreCase(question, persona, answer);
  });
  const metrics = summarize(cases);
  return {
    id: stableUuid(`ingenova-eval-run:${ranAt}:${cases.length}`),
    ranAt,
    hitRate: metrics.hitRate,
    refusalAccuracy: metrics.refusalAccuracy,
    cases,
  };
}
