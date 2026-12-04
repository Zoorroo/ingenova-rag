import { answerLocally } from "../rag/ask";
import type { AuditEvent, ChatMessage, ChunkRecord, Conversation, DocumentRecord, EvalRun } from "../domain/types";
import { COLLECTIONS, PROFILES, SOURCE_DOCUMENTS } from "./corpus";
import { buildChunks, documentIdFor, NIGHTLY_INDEXED_AT, pageCountOf } from "./index-docs";
import { IDS, stableUuid } from "./ids";

export type MemoryState = {
  documents: DocumentRecord[];
  chunks: ChunkRecord[];
  conversations: Conversation[];
  messages: ChatMessage[];
  evalRuns: EvalRun[];
  audit: AuditEvent[];
};

function seedDocuments(): DocumentRecord[] {
  return SOURCE_DOCUMENTS.map((source) => {
    const id = documentIdFor(source.code);
    return {
      id,
      collectionId: source.collectionId,
      code: source.code,
      title: source.title,
      versionLabel: source.versionLabel,
      folder: source.folder,
      mime: source.mime,
      pageCount: pageCountOf(source.text, source.status === "unreadable" ? 0 : 1),
      status: source.status,
      statusDetail: source.statusDetail,
      teams: source.teams,
      roles: source.roles,
      extractedText: source.text,
      indexedAt: source.status === "indexed" ? NIGHTLY_INDEXED_AT : null,
    };
  });
}

export function createMemoryState(): MemoryState {
  const documents = seedDocuments();
  const chunks = documents.flatMap((document) => buildChunks(document));
  const lea = PROFILES.find((profile) => profile.id === IDS.lea);
  if (!lea) throw new Error("Profil Léa manquant.");

  const coulageId = stableUuid("ingenova-conv:lea:coulage");
  const planId = stableUuid("ingenova-conv:lea:plan");
  const coulageQuestion = "Avant de couler une dalle, quelles vérifications notre procédure impose, et qui doit signer ?";
  const bacQuestion = "Et pour une dalle sur bac acier ?";
  const planQuestion = "Qui valide un plan d’exécution ?";
  const coulage = answerLocally(coulageQuestion, lea, documents, chunks);
  const bac = answerLocally(bacQuestion, lea, documents, chunks);
  const plan = answerLocally(planQuestion, lea, documents, chunks);

  const conversations: Conversation[] = [
    { id: coulageId, userId: IDS.lea, title: "Contrôle avant coulage de dalle", createdAt: "2026-12-04T08:10:00.000Z" },
    { id: planId, userId: IDS.lea, title: "Qui valide un plan d’exécution ?", createdAt: "2026-12-02T14:05:00.000Z" },
  ];

  const messages: ChatMessage[] = [
    message(coulageId, "user", coulageQuestion, null, "2026-12-04T08:10:00.000Z"),
    message(coulageId, "assistant", coulage.text, coulage, "2026-12-04T08:10:04.000Z"),
    message(coulageId, "user", bacQuestion, null, "2026-12-04T08:12:00.000Z"),
    message(coulageId, "assistant", bac.text, bac, "2026-12-04T08:12:03.000Z"),
    message(planId, "user", planQuestion, null, "2026-12-02T14:05:00.000Z"),
    message(planId, "assistant", plan.text, plan, "2026-12-02T14:05:04.000Z"),
  ];

  const audit: AuditEvent[] = [
    {
      id: stableUuid("ingenova-audit:sync"),
      actorId: null,
      actorName: "Synchronisation",
      action: "Indexation nocturne",
      detail: "Qualité, formulaires, modèles et wiki relus à 06:00.",
      createdAt: NIGHTLY_INDEXED_AT,
    },
    {
      id: stableUuid("ingenova-audit:wiki"),
      actorId: IDS.camille,
      actorName: "Camille Bernard",
      action: "Pages illisibles",
      detail: "Wiki : 2 pages Notion sans texte (toggle vide, page protégée).",
      createdAt: "2026-12-04T05:06:00.000Z",
    },
    {
      id: stableUuid("ingenova-audit:cr"),
      actorId: null,
      actorName: "Synchronisation",
      action: "Indexation en cours",
      detail: "Compte rendu de la semaine 48 en cours d'extraction.",
      createdAt: "2026-12-04T09:00:00.000Z",
    },
  ];

  return { documents, chunks, conversations, messages, evalRuns: [], audit };
}

function message(
  conversationId: string,
  role: "user" | "assistant",
  content: string,
  answer: ReturnType<typeof answerLocally> | null,
  createdAt: string,
): ChatMessage {
  return {
    id: stableUuid(`ingenova-msg:${conversationId}:${createdAt}:${role}`),
    conversationId,
    role,
    content,
    citations: answer?.citations ?? [],
    meta: answer
      ? {
          retrieved: answer.retrieved,
          kept: answer.kept,
          refusal: answer.refusal,
          model: answer.model,
          provider: answer.provider,
          aclLabel: answer.aclLabel,
        }
      : null,
    feedback: null,
    createdAt,
  };
}

export function collectionCatalog() {
  return COLLECTIONS;
}

export { PROFILES };
