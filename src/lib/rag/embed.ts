import { EMBEDDING_DIM } from "./constants";
import { tokenize } from "./tokenize";

/** FNV-1a, signed. Stable across processes, so tests and the seed share vectors. */
function hashToken(token: string): number {
  let hash = 2166136261;
  for (let i = 0; i < token.length; i += 1) {
    hash ^= token.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash | 0;
}

export function l2normalize(values: number[]): number[] {
  let sum = 0;
  for (const value of values) sum += value * value;
  const norm = Math.sqrt(sum);
  if (norm === 0) return values.map(() => 0);
  return values.map((value) => value / norm);
}

/**
 * Deterministic hashed bag-of-words with signed random projection.
 * Bigrams keep short phrases ("bac acier", "autorisation coulage") apart from single-word collisions.
 */
export function embedText(text: string, dim = EMBEDDING_DIM): number[] {
  const vector = new Array<number>(dim).fill(0);
  const tokens = tokenize(text);
  const counts = new Map<string, number>();
  for (const token of tokens) counts.set(token, (counts.get(token) ?? 0) + 1);
  for (const [token, count] of counts) {
    const weight = 1 + Math.log(count);
    const hash = hashToken(token);
    const index = Math.abs(hash) % dim;
    const sign = (hash & 1) === 0 ? 1 : -1;
    vector[index] += sign * weight;
  }
  for (let i = 0; i < tokens.length - 1; i += 1) {
    const hash = hashToken(`${tokens[i]}_${tokens[i + 1]}`);
    const index = Math.abs(hash) % dim;
    const sign = (hash & 1) === 0 ? 1 : -1;
    vector[index] += sign * 1.35;
  }
  return l2normalize(vector);
}

export function cosine(left: number[], right: number[]): number {
  const length = Math.min(left.length, right.length);
  let dot = 0;
  for (let i = 0; i < length; i += 1) dot += left[i] * right[i];
  return dot;
}

/** Average a longer embedding (Mistral's 1024) into the column size. */
export function projectToDim(values: number[], dim = EMBEDDING_DIM): number[] {
  if (values.length === dim) return l2normalize(values);
  if (values.length < dim) {
    const padded = values.concat(new Array<number>(dim - values.length).fill(0));
    return l2normalize(padded);
  }
  const out = new Array<number>(dim).fill(0);
  for (let i = 0; i < dim; i += 1) {
    const start = Math.floor((i * values.length) / dim);
    const end = Math.floor(((i + 1) * values.length) / dim);
    let sum = 0;
    for (let j = start; j < end; j += 1) sum += values[j];
    out[i] = sum / Math.max(1, end - start);
  }
  return l2normalize(out);
}
