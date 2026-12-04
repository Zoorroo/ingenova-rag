import { randomUUID } from "node:crypto";
import { accessLabel, canReadDocument } from "../domain/acl";
import type {
  AuditEvent,
  ChatMessage,
  Citation,
  Conversation,
  DocumentRecord,
  EvalRun,
  MessageMeta,
  Profile,
  Role,
  Team,
} from "../domain/types";
import { evaluateCorpus } from "../eval/run";
import { appNowIso } from "../demo";
import { hybridSearch } from "../rag/search";
import { uniqueTokens } from "../rag/tokenize";
import { buildChunks, pageCountOf } from "./index-docs";
import { COLLECTIONS, PROFILES } from "./corpus";
import { evalQuestions } from "./questions";
import { createMemoryState, type MemoryState } from "./state";
import { toCollectionView, toDocumentView, type DocumentView } from "./views";

export class AccessError extends Error {}

export type NewMessage = {
  conversationId: string;
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
  meta?: MessageMeta | null;
};

export type IngestInput = {
  code: string;
  title: string;
  collectionId: string;
  teams: Team[];
  roles: Role[];
  mime: string;
  extractedText: string;
  versionLabel?: string;
  folder?: string;
};

export type SearchResult = {
  scored: ReturnType<typeof hybridSearch>;
  vocab: string[] | null;
};

export class MemoryRepository {
  constructor(private readonly state: MemoryState) {}

  async getProfile(id: string) {
    return PROFILES.find((profile) => profile.id === id) ?? null;
  }

  async getProfileByEmail(email: string) {
    return PROFILES.find((profile) => profile.email === email.toLowerCase()) ?? null;
  }

  async listProfiles() {
    return PROFILES;
  }

  async listConversations(userId: string) {
    return this.state.conversations
      .filter((conversation) => conversation.userId === userId)
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  }

  async getConversation(id: string, userId: string) {
    return this.state.conversations.find((conversation) => conversation.id === id && conversation.userId === userId) ?? null;
  }

  async getMessages(conversationId: string, userId: string) {
    if (!this.getConversation(conversationId, userId)) return [];
    return this.state.messages
      .filter((message) => message.conversationId === conversationId)
      .sort((left, right) => left.createdAt.localeCompare(right.createdAt));
  }

  async createConversation(userId: string, title: string) {
    const conversation: Conversation = {
      id: randomUUID(),
      userId,
      title: title.slice(0, 80),
      createdAt: appNowIso(),
    };
    this.state.conversations.push(conversation);
    return conversation;
  }

  async addMessage(input: NewMessage) {
    const message: ChatMessage = {
      id: randomUUID(),
      conversationId: input.conversationId,
      role: input.role,
      content: input.content,
      citations: input.citations ?? [],
      meta: input.meta ?? null,
      feedback: null,
      createdAt: appNowIso(),
    };
    this.state.messages.push(message);
    return message;
  }

  async setFeedback(messageId: string, userId: string, vote: "up" | "down") {
    const message = this.state.messages.find((item) => item.id === messageId);
    const conversation = message ? this.state.conversations.find((item) => item.id === message.conversationId) : undefined;
    if (!message || !conversation || conversation.userId !== userId) throw new AccessError("Message introuvable.");
    message.feedback = vote;
  }

  async search(user: Profile, question: string, embedding: number[]) {
    const visibleDocs = this.state.documents.filter(
      (document) => document.status === "indexed" && canReadDocument(user, document),
    );
    const visibleIds = new Set(visibleDocs.map((document) => document.id));
    const chunks = this.state.chunks.filter((chunk) => visibleIds.has(chunk.documentId));
    const hydrated = chunks.map((chunk) => {
      const document = visibleDocs.find((item) => item.id === chunk.documentId)!;
      return {
        ...chunk,
        code: document.code,
        title: document.title,
        pageCount: document.pageCount,
        folder: document.folder,
        versionLabel: document.versionLabel,
        accessLabel: accessLabel(document),
      };
    });
    const vocab = new Set<string>();
    for (const chunk of hydrated) {
      for (const token of uniqueTokens(`${chunk.section}\n${chunk.content}`)) vocab.add(token);
    }
    return { scored: hybridSearch(question, embedding, hydrated), vocab: [...vocab] };
  }

  async listCollections() {
    return COLLECTIONS.map((collection) =>
      toCollectionView(
        collection,
        this.state.documents.filter((document) => document.collectionId === collection.id),
      ),
    );
  }

  async listDocuments(user: Profile) {
    return this.state.documents
      .filter((document) => canReadDocument(user, document) || user.role === "admin")
      .map(toDocumentView);
  }

  async stats() {
    const syncs = this.state.documents.map((document) => document.indexedAt).filter((value): value is string => Boolean(value));
    return {
      documents: this.state.documents.filter((document) => document.status === "indexed").length,
      chunks: this.state.chunks.length,
      questions: evalQuestions().length,
      lastSync: syncs.sort().at(-1) ?? null,
    };
  }

  async ingest(actor: Profile, input: IngestInput) {
    this.assertAdmin(actor);
    return this.upsertDocument(input);
  }

  async reindex(actor: Profile, documentId: string) {
    this.assertAdmin(actor);
    const document = this.requireDocument(documentId);
    if (!document.extractedText.trim()) {
      document.status = "unreadable";
      document.statusDetail = document.statusDetail ?? "Aucun texte à indexer.";
      document.indexedAt = null;
      this.state.chunks = this.state.chunks.filter((chunk) => chunk.documentId !== document.id);
      return toDocumentView(document);
    }
    document.status = "indexed";
    document.statusDetail = null;
    document.pageCount = pageCountOf(document.extractedText, document.pageCount);
    document.indexedAt = appNowIso();
    this.state.chunks = this.state.chunks.filter((chunk) => chunk.documentId !== document.id);
    this.state.chunks.push(...buildChunks(document));
    return toDocumentView(document);
  }

  async updateAcl(actor: Profile, documentId: string, acl: { teams: Team[]; roles: Role[] }) {
    this.assertAdmin(actor);
    const document = this.requireDocument(documentId);
    document.teams = acl.teams;
    document.roles = acl.roles;
    return toDocumentView(document);
  }

  async listEvalQuestions(actor: Profile) {
    this.assertAdmin(actor);
    return evalQuestions();
  }

  async listEvalRuns(actor: Profile) {
    this.assertAdmin(actor);
    return [...this.state.evalRuns].sort((left, right) => right.ranAt.localeCompare(left.ranAt));
  }

  async saveEvalRun(actor: Profile, run: EvalRun) {
    this.assertAdmin(actor);
    this.state.evalRuns.push(run);
  }

  async listAudit(actor: Profile) {
    this.assertAdmin(actor);
    return [...this.state.audit].sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  }

  async evaluate(actor: Profile) {
    this.assertAdmin(actor);
    const run = evaluateCorpus(evalQuestions(), PROFILES, this.state.documents, this.state.chunks, appNowIso());
    this.state.evalRuns.push(run);
    return run;
  }

  async addAudit(event: Omit<AuditEvent, "id" | "createdAt"> & { createdAt?: string }) {
    this.state.audit.push({
      id: randomUUID(),
      createdAt: event.createdAt ?? appNowIso(),
      actorId: event.actorId,
      actorName: event.actorName,
      action: event.action,
      detail: event.detail,
    });
  }

  private upsertDocument(input: IngestInput): DocumentView {
    const collection = COLLECTIONS.find((item) => item.id === input.collectionId);
    if (!collection) throw new AccessError("Collection inconnue.");
    const existing = this.state.documents.find((document) => document.code === input.code);
    const document: DocumentRecord = existing ?? {
      id: randomUUID(),
      collectionId: input.collectionId,
      code: input.code,
      title: input.title,
      versionLabel: input.versionLabel ?? "Import manuel",
      folder: input.folder ?? collection.folder,
      mime: input.mime,
      pageCount: 1,
      status: "indexed",
      statusDetail: null,
      teams: input.teams,
      roles: input.roles,
      extractedText: input.extractedText,
      indexedAt: appNowIso(),
    };
    document.collectionId = input.collectionId;
    document.title = input.title;
    document.mime = input.mime;
    document.teams = input.teams;
    document.roles = input.roles;
    document.extractedText = input.extractedText;
    document.versionLabel = input.versionLabel ?? document.versionLabel;
    document.folder = input.folder ?? collection.folder;
    document.status = "indexed";
    document.statusDetail = null;
    document.pageCount = pageCountOf(input.extractedText, 1);
    document.indexedAt = appNowIso();
    if (!existing) this.state.documents.push(document);
    this.state.chunks = this.state.chunks.filter((chunk) => chunk.documentId !== document.id);
    this.state.chunks.push(...buildChunks(document));
    return toDocumentView(document);
  }

  private requireDocument(id: string): DocumentRecord {
    const document = this.state.documents.find((item) => item.id === id);
    if (!document) throw new AccessError("Document introuvable.");
    return document;
  }

  private assertAdmin(profile: Profile): void {
    if (profile.role !== "admin") throw new AccessError("Réservé au référent qualité.");
  }
}

const GLOBAL_KEY = "__ingenova_doc_repository__";

export function getDemoRepository(): MemoryRepository {
  const globalState = globalThis as unknown as Record<string, MemoryRepository | undefined>;
  if (!globalState[GLOBAL_KEY]) {
    globalState[GLOBAL_KEY] = new MemoryRepository(createMemoryState());
  }
  return globalState[GLOBAL_KEY];
}

export function resetDemoRepository(): MemoryRepository {
  const repository = new MemoryRepository(createMemoryState());
  (globalThis as unknown as Record<string, MemoryRepository>)[GLOBAL_KEY] = repository;
  return repository;
}
