import { describe, expect, it } from "vitest";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { chunkPages } from "@/lib/rag/chunk";
import { extractUpload } from "@/lib/rag/extract";

describe("extraction", () => {
  it("reads markdown page markers", async () => {
    const bytes = new TextEncoder().encode("<!-- page: 2 -->\n## Contrôle\n\nLe ferraillage est contrôlé avant le coulage de la dalle, avec des photos datées.");
    const pages = await extractUpload("procedure.md", "text/markdown", bytes);
    expect(pages[0]?.page).toBe(2);
    expect(chunkPages(pages)[0]?.content).toContain("ferraillage");
  });

  it("reads text from a PDF page", async () => {
    const pdf = await PDFDocument.create();
    const page = pdf.addPage();
    const font = await pdf.embedFont(StandardFonts.Helvetica);
    page.drawText("Le ferraillage est controle avant le coulage.", { x: 50, y: 700, size: 12, font });
    const bytes = new Uint8Array(await pdf.save());
    const pages = await extractUpload("note.pdf", "application/pdf", bytes);
    expect(pages.length).toBeGreaterThan(0);
    expect(pages.map((item) => item.text).join(" ").toLowerCase()).toContain("ferraillage");
  });
});
