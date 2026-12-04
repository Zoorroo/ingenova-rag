import { CHUNK_OVERLAP_CHARS, CHUNK_TARGET_CHARS } from "./constants";
import { tokenize } from "./tokenize";

export type PageText = { page: number; text: string };

export type ChunkDraft = {
  page: number;
  section: string;
  content: string;
  tokenCount: number;
};

const PAGE_SPLIT = /<!--\s*page:\s*(\d+)\s*-->/g;

export function parseMarkedText(markdown: string): PageText[] {
  const parts = markdown.split(PAGE_SPLIT);
  if (parts.length === 1) {
    const text = markdown.trim();
    return text ? [{ page: 1, text }] : [];
  }
  const pages: PageText[] = [];
  if (parts[0].trim()) pages.push({ page: 1, text: parts[0].trim() });
  for (let i = 1; i < parts.length; i += 2) {
    const page = Number(parts[i]);
    const text = (parts[i + 1] ?? "").trim();
    if (text) pages.push({ page: Number.isFinite(page) ? page : pages.length + 1, text });
  }
  return pages;
}

export function pagesToMarked(pages: PageText[]): string {
  return pages.map((page) => `<!-- page: ${page.page} -->\n${page.text.trim()}`).join("\n\n");
}

export function pagesFromPlain(text: string, charsPerPage = 2500): PageText[] {
  const broken = text.split("\f").map((part) => part.trim()).filter(Boolean);
  if (broken.length > 1) {
    return broken.map((part, index) => ({ page: index + 1, text: part }));
  }
  const source = text.trim();
  if (!source) return [];
  const pages: PageText[] = [];
  for (let offset = 0; offset < source.length; offset += charsPerPage) {
    const slice = source.slice(offset, offset + charsPerPage).trim();
    if (slice) pages.push({ page: pages.length + 1, text: slice });
  }
  return pages;
}

function splitSections(text: string): { heading: string; body: string }[] {
  const sections: { heading: string; body: string[] }[] = [];
  let current = { heading: "Introduction", body: [] as string[] };
  for (const line of text.split("\n")) {
    const heading = /^#{1,3}\s+(.+)$/.exec(line);
    if (heading) {
      if (current.body.join("\n").trim()) sections.push(current);
      current = { heading: heading[1].trim(), body: [] };
    } else {
      current.body.push(line);
    }
  }
  if (current.body.join("\n").trim()) sections.push(current);
  return sections.map((section) => ({ heading: section.heading, body: section.body.join("\n").trim() }));
}

function windowText(text: string, target: number, overlap: number): string[] {
  if (text.length <= target) return [text];
  const paragraphs = text.split(/\n{2,}/);
  const chunks: string[] = [];
  let buffer = "";
  for (const paragraph of paragraphs) {
    const next = buffer ? `${buffer}\n\n${paragraph}` : paragraph;
    if (next.length > target && buffer) {
      chunks.push(buffer.trim());
      buffer = `${buffer.slice(-overlap)}\n\n${paragraph}`;
    } else if (paragraph.length > target && !buffer) {
      for (let offset = 0; offset < paragraph.length; offset += target - overlap) {
        chunks.push(paragraph.slice(offset, offset + target).trim());
      }
      buffer = "";
    } else {
      buffer = next;
    }
  }
  if (buffer.trim()) chunks.push(buffer.trim());
  return chunks.filter(Boolean);
}

export function chunkPages(pages: PageText[], target = CHUNK_TARGET_CHARS, overlap = CHUNK_OVERLAP_CHARS): ChunkDraft[] {
  const drafts: ChunkDraft[] = [];
  for (const page of pages) {
    for (const section of splitSections(page.text)) {
      for (const piece of windowText(section.body, target, overlap)) {
        const content = piece.trim();
        if (content.length < 40) continue;
        drafts.push({
          page: page.page,
          section: section.heading,
          content,
          tokenCount: tokenize(content).length,
        });
      }
    }
  }
  return drafts;
}
