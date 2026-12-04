import { describe, expect, it } from "vitest";
import { canReadDocument } from "@/lib/domain/acl";
import { PROFILES } from "@/lib/data/corpus";
import { createMemoryState } from "@/lib/data/state";
import { evaluateCorpus } from "@/lib/eval/run";
import { evalQuestions } from "@/lib/data/questions";
import { chunkPages, parseMarkedText } from "@/lib/rag/chunk";
import { cosine, embedText } from "@/lib/rag/embed";
import { EMBEDDING_DIM } from "@/lib/rag/constants";
import { answerLocally } from "@/lib/rag/ask";
import { stem, tokenize } from "@/lib/rag/tokenize";
import { IDS } from "@/lib/data/ids";

const state = createMemoryState();
const lea = PROFILES.find((profile) => profile.id === IDS.lea)!;
const marc = PROFILES.find((profile) => profile.id === IDS.marc)!;
const noah = PROFILES.find((profile) => profile.id === IDS.noah)!;
const camille = PROFILES.find((profile) => profile.id === IDS.camille)!;

describe("tokenize and embed", () => {
  it("stems coulage and signature families", () => {
    expect(stem("coulage")).toBe(stem("couler"));
    expect(stem("signée")).toBe(stem("signer"));
    expect(stem("signature")).toBe(stem("signer"));
    expect(stem("acier")).toBe("acier");
  });

  it("drops stopwords and folds accents", () => {
    expect(tokenize("Quelles vérifications avant le coulage ?")).toEqual(
      expect.arrayContaining([stem("vérifications"), stem("coulage")]),
    );
    expect(tokenize("les de la")).toEqual([]);
  });

  it("is deterministic, normalized and separates unrelated text", () => {
    const left = embedText("ferraillage contrôlé avant coulage de la dalle");
    const same = embedText("ferraillage contrôlé avant coulage de la dalle");
    const other = embedText("visite de chantier hebdomadaire du mardi matin");
    expect(left).toHaveLength(EMBEDDING_DIM);
    expect(left).toEqual(same);
    const norm = Math.sqrt(left.reduce((sum, value) => sum + value * value, 0));
    expect(norm).toBeCloseTo(1, 5);
    expect(cosine(left, same)).toBeGreaterThan(cosine(left, other));
  });
});

describe("chunking", () => {
  it("keeps page markers and section titles", () => {
    const pages = parseMarkedText("<!-- page: 3 -->\n## 4.2 Contrôles\n\nLe ferraillage est contrôlé au regard du plan d'exécution à l'indice en vigueur.");
    const chunks = chunkPages(pages);
    expect(pages[0]?.page).toBe(3);
    expect(chunks[0]?.page).toBe(3);
    expect(chunks[0]?.section).toBe("4.2 Contrôles");
    expect(chunks[0]?.content).toContain("ferraillage");
  });
});

describe("answers respect the corpus and the ACL", () => {
  it("cites the pour procedure and the signature form for Léa", () => {
    const answer = answerLocally(
      "Avant de couler une dalle, quelles vérifications notre procédure impose, et qui doit signer ?",
      lea,
      state.documents,
      state.chunks,
    );
    expect(answer.refusal).toBe(false);
    const codes = answer.citations.map((citation) => citation.code);
    expect(codes).toContain("PRO-QUA-014");
    expect(codes).toContain("FOR-CHA-022");
    expect(answer.text).toMatch(/ferraillage/i);
    expect(answer.text).toMatch(/signature|validation écrite/i);
    expect(answer.citations.some((citation) => citation.code === "PRO-QUA-014" && citation.page === 3)).toBe(true);
  });

  it("refuses bac acier for an engineer and does not leak the site minutes", () => {
    const answer = answerLocally("Et pour une dalle sur bac acier ?", lea, state.documents, state.chunks);
    expect(answer.refusal).toBe(true);
    expect(answer.citations).toEqual([]);
    expect(answer.text.toLowerCase()).not.toContain("dérogation");
    expect(answer.text).not.toContain("4 800");
    expect(answer.text).not.toContain("R+2");
  });

  it("answers bac acier for the project manager from the minutes only", () => {
    const answer = answerLocally("Et pour une dalle sur bac acier ?", marc, state.documents, state.chunks);
    expect(answer.refusal).toBe(false);
    expect(answer.citations.map((citation) => citation.code)).toContain("CR-2026-03-12");
    expect(answer.text.toLowerCase()).toContain("bac acier");
  });

  it("hides calculation notes from the project manager and procedures from the intern", () => {
    const note = state.documents.find((document) => document.code === "MOD-STR-007")!;
    const procedure = state.documents.find((document) => document.code === "PRO-QUA-014")!;
    expect(canReadDocument(marc, note)).toBe(false);
    expect(canReadDocument(noah, procedure)).toBe(false);
    expect(canReadDocument(camille, note)).toBe(true);

    const marcAnswer = answerLocally("Que doit contenir une note de calcul de structure ?", marc, state.documents, state.chunks);
    expect(marcAnswer.refusal).toBe(true);
    expect(marcAnswer.text.toLowerCase()).not.toContain("eurocode");

    const noahAnswer = answerLocally(
      "Avant de couler une dalle, quelles vérifications sont obligatoires ?",
      noah,
      state.documents,
      state.chunks,
    );
    expect(noahAnswer.refusal).toBe(true);
    expect(noahAnswer.text.toLowerCase()).not.toContain("ferraillage");
  });

  it("answers the execution-plan, archive, note and site-visit questions", () => {
    const plan = answerLocally("Qui valide un plan d'exécution ?", lea, state.documents, state.chunks);
    expect(plan.citations.map((citation) => citation.code)).toContain("PRO-EXE-008");
    const archive = answerLocally("Où archive-t-on la fiche d'autorisation de coulage ?", lea, state.documents, state.chunks);
    expect(archive.citations.map((citation) => citation.code)).toContain("PRO-DOC-003");
    const note = answerLocally("Que doit contenir une note de calcul de structure ?", lea, state.documents, state.chunks);
    expect(note.citations.map((citation) => citation.code)).toContain("MOD-STR-007");
    const visit = answerLocally("Comment se déroule une visite de chantier ?", noah, state.documents, state.chunks);
    expect(visit.refusal).toBe(false);
    expect(visit.citations.map((citation) => citation.code)).toContain("WIKI-VIS-001");
  });

  it("refuses a question the corpus does not contain", () => {
    const answer = answerLocally("Quel est le prix du café à la machine ?", lea, state.documents, state.chunks);
    expect(answer.refusal).toBe(true);
  });
});

describe("evaluation set", () => {
  it("scores hit rate and refusal accuracy on the seed questions", () => {
    const report = evaluateCorpus(evalQuestions(), PROFILES, state.documents, state.chunks, "2026-12-04T10:00:00.000Z");
    const misses = report.cases.filter((item) => !item.hit);
    expect(misses, JSON.stringify(misses, null, 2)).toEqual([]);
    expect(report.hitRate).toBe(1);
    expect(report.refusalAccuracy).toBe(1);
  });
});
