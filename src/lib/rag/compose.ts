import { coverageRatio, tokenize } from "./tokenize";
import type { Citation, RankedChunk } from "../domain/types";

export type ComposedAnswer = {
  refusal: boolean;
  text: string;
  citations: Citation[];
};

const NORMATIVE = /contr[oô]l|v[ée]rif|valid|sign|archiv|obligatoire|visa|approuv|comporte|conduit|diffus/i;

function sentencesOf(text: string): string[] {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat
    .split(/(?<=[.!?;])\s+(?=[A-ZÀ-ÖØ-Ý0-9«"])/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length >= 40);
}

function sentenceScore(sentence: string, queryTokens: string[]): number {
  const coverage = coverageRatio(queryTokens, tokenize(sentence));
  const normative = NORMATIVE.test(sentence) ? 0.55 : 0;
  const concrete = /ferraillage|réservations|validation écrite|archivée dans|rubrique «|directeur technique|eurocodes|bac acier|mardi matin/i.test(sentence) ? 0.28 : 0;
  const vague = /cette procédure décrit|le présent document|compte rendu de chantier du/i.test(sentence) ? 0.45 : 0;
  return coverage * 0.4 + normative + concrete - vague;
}

export function refusalText(question: string): string {
  const topic = question
    .replace(/^et pour\s+/i, "")
    .replace(/[?？.]+$/g, "")
    .trim();
  if (topic.length >= 12 && topic.length <= 90) {
    return `Je n’ai pas trouvé de règle spécifique à « ${topic} » dans les documents auxquels vous avez accès. Je ne vais pas l’inventer : voulez-vous que je transmette la question au référent qualité ?`;
  }
  return "Je n’ai pas trouvé de règle répondant à cette question dans les documents auxquels vous avez accès. Je ne vais pas l’inventer : voulez-vous que je transmette la question au référent qualité ?";
}

function looksLikeRefusal(text: string): boolean {
  return /je ne sais pas|je n[’']ai pas trouv|pas dans les (documents|passages)|aucune (information|procédure|regle|règle)|ne couvre pas|hors des documents/i.test(text);
}

export function composeExtractive(question: string, passages: RankedChunk[]): ComposedAnswer {
  const queryTokens = tokenize(question);
  const picked: { text: string; chunk: RankedChunk }[] = [];
  for (const chunk of passages) {
    const rankedSentences = sentencesOf(chunk.content)
      .map((sentence) => ({ sentence, score: sentenceScore(sentence, queryTokens) }))
      .sort((left, right) => right.score - left.score);
    const chosen = rankedSentences.filter((item) => item.score >= 0.34).slice(0, 2);
    const fallback = chosen.length > 0 ? chosen : rankedSentences.slice(0, 1);
    for (const item of fallback) {
      if (picked.some((existing) => existing.text === item.sentence)) continue;
      picked.push({ text: item.sentence, chunk });
      if (picked.length >= 5) break;
    }
    if (picked.length >= 5) break;
  }

  const usedChunks: RankedChunk[] = [];
  for (const item of picked) {
    if (!usedChunks.some((chunk) => chunk.id === item.chunk.id)) usedChunks.push(item.chunk);
  }
  const citations = usedChunks.map((chunk, index) => toCitation(chunk, index + 1));
  const numberOf = new Map(usedChunks.map((chunk, index) => [chunk.id, index + 1]));

  if (picked.length === 0) {
    return { refusal: true, text: refusalText(question), citations: [] };
  }

  const intro = introFor(question, passages);
  const lines = picked.map((item, index) => `${index + 1}. ${item.text} [${numberOf.get(item.chunk.id)}]`);
  return {
    refusal: false,
    text: `${intro}\n\n${lines.join("\n")}`,
    citations,
  };
}

function introFor(question: string, passages: RankedChunk[]): string {
  const query = tokenize(question).join(" ");
  const aboutPour = /coul|dall/.test(query) && passages.some((passage) => passage.code.startsWith("PRO-QUA"));
  if (aboutPour) return "D’après la procédure qualité interne, les éléments suivants sont exigés :";
  return "D’après les documents internes auxquels vous avez accès :";
}

export function toCitation(chunk: RankedChunk, n: number): Citation {
  return {
    n,
    chunkId: chunk.id,
    documentId: chunk.documentId,
    code: chunk.code,
    title: chunk.title,
    page: chunk.page,
    pageCount: chunk.pageCount,
    section: chunk.section,
    excerpt: chunk.content,
    folder: chunk.folder,
    versionLabel: chunk.versionLabel,
    accessLabel: chunk.accessLabel,
  };
}

export function citationsFromPassages(passages: RankedChunk[]): Citation[] {
  return passages.map((passage, index) => toCitation(passage, index + 1));
}

/** Ground a remote completion: if it admits ignorance, drop the citations. */
export function settleRemoteAnswer(question: string, text: string, passages: RankedChunk[]): ComposedAnswer {
  const cleaned = text.trim();
  if (!cleaned || looksLikeRefusal(cleaned)) {
    return { refusal: true, text: refusalText(question), citations: [] };
  }
  return { refusal: false, text: cleaned, citations: citationsFromPassages(passages) };
}
