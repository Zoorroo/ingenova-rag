/** Matryoshka size stored in pgvector. OpenAI is requested at this size; Mistral is averaged down. */
export const EMBEDDING_DIM = 384;

export const CHUNK_TARGET_CHARS = 1400;
export const CHUNK_OVERLAP_CHARS = 180;
export const RETRIEVAL_K = 24;

/** Rerank score below this, and the assistant refuses instead of answering. */
export const SCORE_THRESHOLD = 0.27;

/** Demo lexical gate: share of query stems missing from the readable corpus. */
export const MAX_OOV_RATIO = 0.45;

/** Demo lexical gate: the best passage must cover at least this share of query stems. */
export const MIN_COVERAGE = 0.2;

export const HYBRID_VECTOR_WEIGHT = 0.65;
export const HYBRID_FTS_WEIGHT = 0.35;
