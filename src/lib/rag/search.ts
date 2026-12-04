import { HYBRID_FTS_WEIGHT, HYBRID_VECTOR_WEIGHT, RETRIEVAL_K } from "./constants";
import { cosine } from "./embed";
import { tokenize } from "./tokenize";
import type { HydratedChunk, ScoredChunk } from "../domain/types";

export function hybridScore(vectorScore: number, ftsScore: number): number {
  return HYBRID_VECTOR_WEIGHT * vectorScore + HYBRID_FTS_WEIGHT * ftsScore;
}

function bm25(queryTokens: string[], docs: { id: string; tokens: string[] }[]): Map<string, number> {
  const k1 = 1.2;
  const b = 0.75;
  const total = docs.length;
  const df = new Map<string, number>();
  let lengthSum = 0;
  for (const doc of docs) {
    lengthSum += doc.tokens.length;
    for (const token of new Set(doc.tokens)) df.set(token, (df.get(token) ?? 0) + 1);
  }
  const avg = lengthSum / Math.max(1, total);
  const query = [...new Set(queryTokens)];
  const scores = new Map<string, number>();
  for (const doc of docs) {
    const tf = new Map<string, number>();
    for (const token of doc.tokens) tf.set(token, (tf.get(token) ?? 0) + 1);
    let score = 0;
    for (const term of query) {
      const freq = tf.get(term) ?? 0;
      if (!freq) continue;
      const docsWith = df.get(term) ?? 0;
      const idf = Math.log(1 + (total - docsWith + 0.5) / (docsWith + 0.5));
      const denom = freq + k1 * (1 - b + b * (doc.tokens.length / Math.max(1, avg)));
      score += idf * ((freq * (k1 + 1)) / denom);
    }
    scores.set(doc.id, score);
  }
  return scores;
}

export function hybridSearch(query: string, queryEmbedding: number[], chunks: HydratedChunk[], limit = RETRIEVAL_K): ScoredChunk[] {
  if (chunks.length === 0) return [];
  const prepared = chunks.map((chunk) => ({
    chunk,
    tokens: tokenize(`${chunk.section}\n${chunk.content}`),
  }));
  const lexical = bm25(tokenize(query), prepared.map((item) => ({ id: item.chunk.id, tokens: item.tokens })));
  let maxLexical = 0;
  for (const score of lexical.values()) maxLexical = Math.max(maxLexical, score);
  const scored = prepared.map(({ chunk }) => {
    const vectorScore = Math.max(0, cosine(queryEmbedding, chunk.embedding));
    const ftsScore = maxLexical > 0 ? (lexical.get(chunk.id) ?? 0) / maxLexical : 0;
    return { ...chunk, vectorScore, ftsScore, hybrid: hybridScore(vectorScore, ftsScore) };
  });
  scored.sort((left, right) => right.hybrid - left.hybrid);
  return scored.slice(0, limit);
}
