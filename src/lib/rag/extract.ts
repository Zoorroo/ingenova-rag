import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";
import { pagesFromPlain, pagesToMarked, parseMarkedText, type PageText } from "./chunk";

const MAX_BYTES = 8_000_000;

export class ExtractError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ExtractError";
  }
}

export function assertUploadSize(byteLength: number): void {
  if (byteLength <= 0) throw new ExtractError("Le fichier est vide.");
  if (byteLength > MAX_BYTES) throw new ExtractError("Le fichier dépasse 8 Mo.");
}

export async function extractUpload(filename: string, mime: string, bytes: Uint8Array): Promise<PageText[]> {
  assertUploadSize(bytes.byteLength);
  const name = filename.toLowerCase();
  if (mime === "application/pdf" || name.endsWith(".pdf")) {
    const pdf = await getDocumentProxy(bytes);
    const extracted = await extractText(pdf, { mergePages: false });
    const pages = extracted.text
      .map((text, index) => ({ page: index + 1, text: text.trim() }))
      .filter((page) => page.text.length > 0);
    if (pages.length === 0) throw new ExtractError("Aucun texte lisible dans ce PDF.");
    return pages;
  }
  if (
    mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    name.endsWith(".docx")
  ) {
    const result = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
    const pages = pagesFromPlain(result.value);
    if (pages.length === 0) throw new ExtractError("Aucun texte lisible dans ce document Word.");
    return pages;
  }
  if (mime === "text/markdown" || mime === "text/plain" || name.endsWith(".md") || name.endsWith(".txt")) {
    const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
    const marked = parseMarkedText(text);
    if (marked.length === 0) throw new ExtractError("Le fichier texte est vide.");
    return marked;
  }
  throw new ExtractError("Format accepté : PDF, Word (.docx) ou Markdown.");
}

export function markedFromPages(pages: PageText[]): string {
  return pagesToMarked(pages);
}
