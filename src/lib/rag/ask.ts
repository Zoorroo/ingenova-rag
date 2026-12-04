import { accessLabel, aclLabelFor, canReadDocument } from "../domain/acl";
import type { DocumentRecord, HydratedChunk, Profile, ProviderId, RankedChunk, ScoredChunk } from "../domain/types";
import { composeExtractive, refusalText, settleRemoteAnswer, type ComposedAnswer } from "./compose";
import { embedText } from "./embed";
import { outOfVocabulary, rankChunks, selectPassages, shouldAnswer } from "./rerank";
import { hybridSearch } from "./search";
import { uniqueTokens } from "./tokenize";

/** Expand a short follow-up ("et qui signe ?") with the previous question, but keep a new topic intact. */
export function retrievalQuery(question: string, previousUserQuestion: string | null): string {
  if (!previousUserQuestion) return question;
  const current = uniqueTokens(question);
  const previous = new Set(uniqueTokens(previousUserQuestion));
  if (current.length === 0) return `${previousUserQuestion}\n${question}`;
  const novel = current.filter((token) => !previous.has(token));
  if (novel.length <= 1 && current.length <= 8) return `${previousUserQuestion}\n${question}`;
  return question;
}

export type LocalAnswer = ComposedAnswer & {
  retrieved: number;
  kept: number;
  score: number;
  model: string;
  provider: ProviderId;
  aclLabel: string;
};

type Readable = {
  teams: DocumentRecord["teams"];
  roles: DocumentRecord["roles"];
  code: string;
  title: string;
  pageCount: number;
  folder: string;
  versionLabel: string;
  id: string;
};

export function vocabularyOf(chunks: { content: string; section: string }[]): Set<string> {
  const vocab = new Set<string>();
  for (const chunk of chunks) {
    for (const token of uniqueTokens(`${chunk.section}\n${chunk.content}`)) vocab.add(token);
  }
  return vocab;
}

export function answerFromScores(
  question: string,
  profile: Profile,
  scored: ScoredChunk[],
  vocab: Iterable<string> | null,
  provider: ProviderId = "demo",
): { passages: RankedChunk[]; oov: number; allow: boolean; answer: LocalAnswer } {
  const ranked = rankChunks(question, scored);
  const oov = outOfVocabulary(question, vocab);
  const allow = shouldAnswer(ranked[0], oov, provider);
  const passages = allow ? selectPassages(ranked) : [];
  const composed = allow ? composeExtractive(question, passages) : { refusal: true, text: refusalText(question), citations: [] };
  const answer: LocalAnswer = {
    ...composed,
    retrieved: scored.length,
    kept: composed.citations.length,
    score: ranked[0]?.score ?? 0,
    model: "Extractif local",
    provider,
    aclLabel: aclLabelFor(profile),
  };
  return { passages, oov, allow: allow && !composed.refusal, answer };
}

export function hydrate(
  profile: Profile,
  documents: Readable[],
  chunks: {
    id: string;
    documentId: string;
    page: number;
    section: string;
    content: string;
    tokenCount: number;
    embedding: number[];
  }[],
): HydratedChunk[] {
  const docs = new Map(documents.filter((doc) => canReadDocument(profile, doc)).map((doc) => [doc.id, doc]));
  const hydrated: HydratedChunk[] = [];
  for (const chunk of chunks) {
    const doc = docs.get(chunk.documentId);
    if (!doc) continue;
    hydrated.push({
      ...chunk,
      code: doc.code,
      title: doc.title,
      pageCount: doc.pageCount,
      folder: doc.folder,
      versionLabel: doc.versionLabel,
      accessLabel: accessLabel(doc),
    });
  }
  return hydrated;
}

export function answerLocally(
  question: string,
  profile: Profile,
  documents: Readable[],
  chunks: {
    id: string;
    documentId: string;
    page: number;
    section: string;
    content: string;
    tokenCount: number;
    embedding: number[];
  }[],
): LocalAnswer {
  const visible = hydrate(profile, documents, chunks);
  const vocab = vocabularyOf(visible);
  const scored = hybridSearch(question, embedText(question), visible);
  return answerFromScores(question, profile, scored, vocab, "demo").answer;
}

export function finishRemote(
  question: string,
  profile: Profile,
  text: string,
  passages: RankedChunk[],
  retrieved: number,
  provider: Exclude<ProviderId, "demo">,
  model: string,
): LocalAnswer {
  const composed = settleRemoteAnswer(question, text, passages);
  return {
    ...composed,
    retrieved,
    kept: composed.citations.length,
    score: passages[0]?.score ?? 0,
    model,
    provider,
    aclLabel: aclLabelFor(profile),
  };
}
