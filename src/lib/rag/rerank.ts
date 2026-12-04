import { MAX_OOV_RATIO, MIN_COVERAGE, SCORE_THRESHOLD } from "./constants";
import { coverageRatio, oovRatio, tokenize } from "./tokenize";
import type { ProviderId, RankedChunk, ScoredChunk } from "../domain/types";

function phraseBonus(queryTokens: string[], docTokens: string[]): number {
  if (queryTokens.length < 2) return 0;
  const docs = new Set<string>();
  for (let i = 0; i < docTokens.length - 1; i += 1) docs.add(`${docTokens[i]}_${docTokens[i + 1]}`);
  let hits = 0;
  let pairs = 0;
  for (let i = 0; i < queryTokens.length - 1; i += 1) {
    pairs += 1;
    if (docs.has(`${queryTokens[i]}_${queryTokens[i + 1]}`)) hits += 1;
  }
  return pairs === 0 ? 0 : hits / pairs;
}

export function rankChunks(query: string, candidates: ScoredChunk[]): RankedChunk[] {
  const queryTokens = tokenize(query);
  return candidates
    .map((candidate) => {
      const docTokens = tokenize(`${candidate.section}\n${candidate.content}`);
      const coverage = coverageRatio(queryTokens, docTokens);
      const phrase = phraseBonus(queryTokens, docTokens);
      const heading = coverageRatio(queryTokens, tokenize(candidate.section));
      const score = 0.4 * candidate.hybrid + 0.4 * coverage + 0.12 * phrase + 0.08 * heading;
      return { ...candidate, score, coverage };
    })
    .sort((left, right) => right.score - left.score);
}

export function outOfVocabulary(query: string, vocab: Iterable<string> | null): number {
  if (!vocab) return 0;
  return oovRatio(query, vocab instanceof Set ? vocab : new Set(vocab));
}

export function shouldAnswer(top: RankedChunk | undefined, oov: number, provider: ProviderId): boolean {
  if (!top || top.score < SCORE_THRESHOLD) return false;
  if (provider === "demo" && oov > MAX_OOV_RATIO) return false;
  if (provider === "demo" && top.coverage < MIN_COVERAGE) return false;
  return true;
}

/** Keep passages close to the best one, at most two per document, so a title match does not hide the rule. */
export function selectPassages(ranked: RankedChunk[]): RankedChunk[] {
  const top = ranked[0];
  if (!top) return [];
  const floor = Math.max(SCORE_THRESHOLD, top.score * 0.52);
  const perDocument = new Map<string, number>();
  const kept: RankedChunk[] = [];
  for (const chunk of ranked) {
    if (chunk.score < floor) continue;
    const count = perDocument.get(chunk.documentId) ?? 0;
    if (count >= 2) continue;
    perDocument.set(chunk.documentId, count + 1);
    kept.push(chunk);
    if (kept.length >= 4) break;
  }
  return kept;
}
