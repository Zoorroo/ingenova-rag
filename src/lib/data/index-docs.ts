import type { ChunkRecord, DocumentRecord } from "../domain/types";
import { chunkPages, parseMarkedText } from "../rag/chunk";
import { embedText } from "../rag/embed";
import { stableUuid } from "./ids";

export const NIGHTLY_INDEXED_AT = "2026-12-04T05:00:00.000Z";

export function documentIdFor(code: string): string {
  return stableUuid(`ingenova-doc:${code}`);
}

export function buildChunks(document: Pick<DocumentRecord, "id" | "code" | "extractedText" | "status">): ChunkRecord[] {
  if (document.status !== "indexed" || !document.extractedText.trim()) return [];
  const drafts = chunkPages(parseMarkedText(document.extractedText));
  return drafts.map((draft, index) => ({
    id: stableUuid(`ingenova-chunk:${document.code}:${index}`),
    documentId: document.id,
    page: draft.page,
    section: draft.section,
    content: draft.content,
    tokenCount: draft.tokenCount,
    embedding: embedText(draft.content),
  }));
}

export function pageCountOf(extractedText: string, fallback: number): number {
  const pages = parseMarkedText(extractedText);
  return pages.length > 0 ? pages.length : fallback;
}
