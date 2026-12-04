import "server-only";
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { accessLabel, canReadDocument } from "../domain/acl";
import type {
  AuditEvent,
  ChatMessage,
  Citation,
  Conversation,
  DocumentRecord,
  EvalQuestion,
  EvalRun,
  MessageMeta,
  Profile,
  Role,
  Team,
  Collection,
} from "../domain/types";
import { appNowIso } from "../demo";
import { summarize } from "../eval/run";
import { answerFromScores, vocabularyOf } from "../rag/ask";
import { embedText } from "../rag/embed";
import { pageCountOf } from "./index-docs";
import { chunkPages, parseMarkedText } from "../rag/chunk";
import { hybridScore, hybridSearch } from "../rag/search";
import { embedTexts, resolveProvider } from "../rag/provider";
import { stableUuid } from "./ids";
import { AccessError, type IngestInput, type NewMessage, type SearchResult } from "./memory-repository";
import { createAdminClient } from "../supabase/admin";
import { createClient } from "../supabase/server";
import { toCollectionView, toDocumentView, type CollectionView, type DocumentView, type Stats } from "./views";
import { evalQuestions } from "./questions";

type Row = Record<string, unknown>;

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function parseVector(value: unknown): number[] {
  if (Array.isArray(value)) return value.map(Number);
  if (typeof value !== "string") return [];
  return value
    .replace("[", "")
    .replace("]", "")
    .split(",")
    .filter(Boolean)
    .map(Number);
}

function profileFrom(row: Row): Profile {
  return {
    id: asString(row.id),
    email: asString(row.email),
    fullName: asString(row.full_name),
    initials: asString(row.initials),
    role: asString(row.role) as Profile["role"],
    team: asString(row.team) as Profile["team"],
    title: asString(row.title),
  };
}

function documentFrom(row: Row): DocumentRecord {
  return {
    id: asString(row.id),
    collectionId: asString(row.collection_id),
    code: asString(row.code),
    title: asString(row.title),
    versionLabel: asString(row.version_label),
    folder: asString(row.folder),
    mime: asString(row.mime),
    pageCount: Number(row.page_count ?? 0),
    status: asString(row.status) as DocumentRecord["status"],
    statusDetail: row.status_detail ? asString(row.status_detail) : null,
    teams: asStringArray(row.visible_teams) as Team[],
    roles: asStringArray(row.visible_roles) as Role[],
    extractedText: "",
    indexedAt: row.indexed_at ? asString(row.indexed_at) : null,
  };
}

export class SupabaseRepository {
  private async userClient() {
    return createClient();
  }

  async getProfile(id: string): Promise<Profile | null> {
    const supabase = await this.userClient();
    const { data, error } = await supabase.from("profiles").select("*").eq("id", id).maybeSingle();
    if (error || !data) return null;
    return profileFrom(data as Row);
  }

  async getProfileByEmail(email: string): Promise<Profile | null> {
    const admin = createAdminClient();
    const { data, error } = await admin.from("profiles").select("*").eq("email", email.toLowerCase()).maybeSingle();
    if (error || !data) return null;
    return profileFrom(data as Row);
  }

  async listProfiles(): Promise<Profile[]> {
    const admin = createAdminClient();
    const { data, error } = await admin.from("profiles").select("*");
    if (error || !data) return [];
    return (data as Row[]).map(profileFrom);
  }

  async listConversations(userId: string): Promise<Conversation[]> {
    const supabase = await this.userClient();
    const { data, error } = await supabase
      .from("conversations")
      .select("id, user_id, title, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (error || !data) return [];
    return (data as Row[]).map((row) => ({
      id: asString(row.id),
      userId: asString(row.user_id),
      title: asString(row.title),
      createdAt: asString(row.created_at),
    }));
  }

  async getConversation(id: string, userId: string): Promise<Conversation | null> {
    const conversations = await this.listConversations(userId);
    return conversations.find((conversation) => conversation.id === id) ?? null;
  }

  async getMessages(conversationId: string, userId: string): Promise<ChatMessage[]> {
    if (!(await this.getConversation(conversationId, userId))) return [];
    const supabase = await this.userClient();
    const { data, error } = await supabase
      .from("messages")
      .select("id, conversation_id, role, content, citations, meta, feedback, created_at")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true });
    if (error || !data) return [];
    return (data as Row[]).map((row) => ({
      id: asString(row.id),
      conversationId: asString(row.conversation_id),
      role: asString(row.role) as ChatMessage["role"],
      content: asString(row.content),
      citations: (Array.isArray(row.citations) ? row.citations : []) as Citation[],
      meta: (row.meta as MessageMeta | null) ?? null,
      feedback: row.feedback === "up" || row.feedback === "down" ? row.feedback : null,
      createdAt: asString(row.created_at),
    }));
  }

  async createConversation(userId: string, title: string): Promise<Conversation> {
    const supabase = await this.userClient();
    const conversation: Conversation = {
      id: randomUUID(),
      userId,
      title: title.slice(0, 80),
      createdAt: appNowIso(),
    };
    const { error } = await supabase.from("conversations").insert({
      id: conversation.id,
      user_id: conversation.userId,
      title: conversation.title,
      created_at: conversation.createdAt,
    });
    if (error) throw new Error("Impossible de créer la conversation.");
    return conversation;
  }

  async addMessage(input: NewMessage): Promise<ChatMessage> {
    const supabase = await this.userClient();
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
    const { error } = await supabase.from("messages").insert({
      id: message.id,
      conversation_id: message.conversationId,
      role: message.role,
      content: message.content,
      citations: message.citations,
      meta: message.meta,
      created_at: message.createdAt,
    });
    if (error) throw new Error("Impossible d'enregistrer le message.");
    return message;
  }

  async setFeedback(messageId: string, userId: string, vote: "up" | "down"): Promise<void> {
    const supabase = await this.userClient();
    const { data } = await supabase.from("messages").select("id, conversation_id").eq("id", messageId).maybeSingle();
    if (!data) throw new AccessError("Message introuvable.");
    const conversation = await this.getConversation(asString((data as Row).conversation_id), userId);
    if (!conversation) throw new AccessError("Message introuvable.");
    const { error } = await supabase.from("messages").update({ feedback: vote }).eq("id", messageId);
    if (error) throw new Error("Impossible d'enregistrer l'avis.");
  }

  async search(user: Profile, question: string, embedding: number[]): Promise<SearchResult> {
    const supabase = await this.userClient();
    const { data, error } = await supabase.rpc("match_chunks", {
      query_embedding: `[${embedding.join(",")}]`,
      query_text: question,
      match_count: 24,
    });
    if (error) throw new Error("La recherche a échoué.");
    const scored = ((data ?? []) as Row[]).map((row) => {
      const teams = asStringArray(row.visible_teams) as Team[];
      const roles = asStringArray(row.visible_roles) as Role[];
      const vectorScore = Number(row.vector_score ?? 0);
      const ftsScore = Number(row.fts_score ?? 0);
      return {
        id: asString(row.id),
        documentId: asString(row.document_id),
        page: Number(row.page),
        section: asString(row.section),
        content: asString(row.content),
        tokenCount: 0,
        embedding: [],
        code: asString(row.code),
        title: asString(row.title),
        pageCount: Number(row.page_count ?? 0),
        folder: asString(row.folder),
        versionLabel: asString(row.version_label),
        accessLabel: accessLabel({ teams, roles }),
        vectorScore,
        ftsScore,
        hybrid: hybridScore(vectorScore, ftsScore),
      };
    });
    void user;
    return { scored, vocab: null };
  }

  async listCollections(): Promise<CollectionView[]> {
    const admin = createAdminClient();
    const [{ data: collections }, { data: documents }] = await Promise.all([
      admin.from("collections").select("*"),
      admin.from("documents").select("*"),
    ]);
    const docs = ((documents ?? []) as Row[]).map(documentFrom);
    return ((collections ?? []) as Row[]).map((row) => {
      const collection: Collection = {
        id: asString(row.id),
        name: asString(row.name),
        shortName: asString(row.short_name),
        kind: asString(row.kind) as Collection["kind"],
        syncLabel: asString(row.sync_label),
        folder: asString(row.folder),
      };
      return toCollectionView(
        collection,
        docs.filter((document) => document.collectionId === collection.id),
      );
    });
  }

  async listDocuments(user: Profile): Promise<DocumentView[]> {
    const supabase = await this.userClient();
    const { data, error } = await supabase.from("documents").select("*").order("code");
    if (error || !data) return [];
    return (data as Row[])
      .map(documentFrom)
      .filter((document) => canReadDocument(user, document))
      .map(toDocumentView);
  }

  async stats(): Promise<Stats> {
    const admin = createAdminClient();
    const [{ data: documents }, { count }] = await Promise.all([
      admin.from("documents").select("status, indexed_at"),
      admin.from("chunks").select("id", { count: "exact", head: true }),
    ]);
    const rows = (documents ?? []) as Row[];
    const syncs = rows.map((row) => (row.indexed_at ? asString(row.indexed_at) : null)).filter((value): value is string => Boolean(value));
    return {
      documents: rows.filter((row) => row.status === "indexed").length,
      chunks: count ?? 0,
      questions: evalQuestions().length,
      lastSync: syncs.sort().at(-1) ?? null,
    };
  }

  async ingest(actor: Profile, input: IngestInput): Promise<DocumentView> {
    if (actor.role !== "admin") throw new AccessError("Réservé au référent qualité.");
    return this.upsert(input);
  }

  async reindex(actor: Profile, documentId: string): Promise<DocumentView> {
    if (actor.role !== "admin") throw new AccessError("Réservé au référent qualité.");
    const admin = createAdminClient();
    const { data: body } = await admin.from("document_bodies").select("extracted_text").eq("document_id", documentId).maybeSingle();
    const text = body ? asString((body as Row).extracted_text) : "";
    const { data: existing } = await admin.from("documents").select("*").eq("id", documentId).maybeSingle();
    if (!existing) throw new AccessError("Document introuvable.");
    const document = documentFrom(existing as Row);
    document.extractedText = text;
    if (!text.trim()) {
      await admin.from("chunks").delete().eq("document_id", documentId);
      await admin.from("documents").update({ status: "unreadable", indexed_at: null }).eq("id", documentId);
      document.status = "unreadable";
      return toDocumentView(document);
    }
    document.status = "indexed";
    document.pageCount = pageCountOf(text, document.pageCount);
    document.indexedAt = appNowIso();
    await this.replaceChunks(admin, document);
    return toDocumentView(document);
  }

  async updateAcl(actor: Profile, documentId: string, acl: { teams: Team[]; roles: Role[] }): Promise<DocumentView> {
    if (actor.role !== "admin") throw new AccessError("Réservé au référent qualité.");
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("documents")
      .update({ visible_teams: acl.teams, visible_roles: acl.roles })
      .eq("id", documentId)
      .select("*")
      .maybeSingle();
    if (error || !data) throw new AccessError("Document introuvable.");
    return toDocumentView(documentFrom(data as Row));
  }

  async listEvalQuestions(actor: Profile): Promise<EvalQuestion[]> {
    if (actor.role !== "admin") throw new AccessError("Réservé au référent qualité.");
    const supabase = await this.userClient();
    const { data, error } = await supabase.from("eval_questions").select("*");
    if (error || !data) return evalQuestions();
    return (data as Row[]).map((row) => ({
      id: asString(row.id),
      question: asString(row.question),
      personaId: asString(row.persona_id),
      expectedCodes: asStringArray(row.expected_codes),
      expectRefusal: Boolean(row.expect_refusal),
    }));
  }

  async listEvalRuns(actor: Profile): Promise<EvalRun[]> {
    if (actor.role !== "admin") throw new AccessError("Réservé au référent qualité.");
    const supabase = await this.userClient();
    const { data } = await supabase.from("eval_runs").select("*").order("ran_at", { ascending: false }).limit(8);
    return ((data ?? []) as Row[]).map((row) => ({
      id: asString(row.id),
      ranAt: asString(row.ran_at),
      hitRate: Number(row.hit_rate),
      refusalAccuracy: Number(row.refusal_accuracy),
      cases: (Array.isArray(row.cases) ? row.cases : []) as EvalRun["cases"],
    }));
  }

  async saveEvalRun(actor: Profile, run: EvalRun): Promise<void> {
    if (actor.role !== "admin") throw new AccessError("Réservé au référent qualité.");
    const supabase = await this.userClient();
    const { error } = await supabase.from("eval_runs").insert({
      id: run.id,
      ran_at: run.ranAt,
      hit_rate: run.hitRate,
      refusal_accuracy: run.refusalAccuracy,
      cases: run.cases,
    });
    if (error) throw new Error("Impossible d'enregistrer l'évaluation.");
  }

  async listAudit(actor: Profile): Promise<AuditEvent[]> {
    if (actor.role !== "admin") throw new AccessError("Réservé au référent qualité.");
    const supabase = await this.userClient();
    const { data } = await supabase.from("audit_events").select("*").order("created_at", { ascending: false }).limit(80);
    return ((data ?? []) as Row[]).map((row) => ({
      id: asString(row.id),
      actorId: row.actor_id ? asString(row.actor_id) : null,
      actorName: asString(row.actor_name),
      action: asString(row.action),
      detail: asString(row.detail),
      createdAt: asString(row.created_at),
    }));
  }

  async addAudit(event: Omit<AuditEvent, "id" | "createdAt"> & { createdAt?: string }): Promise<void> {
    const admin = createAdminClient();
    await admin.from("audit_events").insert({
      id: randomUUID(),
      actor_id: event.actorId,
      actor_name: event.actorName,
      action: event.action,
      detail: event.detail,
      created_at: event.createdAt ?? appNowIso(),
    });
  }

  async evaluate(actor: Profile): Promise<EvalRun> {
    if (actor.role !== "admin") throw new AccessError("Réservé au référent qualité.");
    const admin = createAdminClient();
    const [{ data: documents }, { data: chunks }, profiles] = await Promise.all([
      admin.from("documents").select("*"),
      admin.from("chunks").select("id, document_id, page, section, content, token_count, embedding"),
      this.listProfiles(),
    ]);
    const docs = ((documents ?? []) as Row[]).map(documentFrom);
    const indexed = ((chunks ?? []) as Row[]).map((row) => ({
      id: asString(row.id),
      documentId: asString(row.document_id),
      page: Number(row.page),
      section: asString(row.section),
      content: asString(row.content),
      tokenCount: Number(row.token_count ?? 0),
      embedding: parseVector(row.embedding),
    }));
    const questions = await this.listEvalQuestions(actor);
    const provider = resolveProvider();
    const cases = [];
    for (const question of questions) {
      const persona = profiles.find((profile) => profile.id === question.personaId);
      if (!persona) continue;
      const readableDocs = docs.filter((document) => document.status === "indexed" && canReadDocument(persona, document));
      const readableIds = new Set(readableDocs.map((document) => document.id));
      const visible = indexed
        .filter((chunk) => readableIds.has(chunk.documentId))
        .map((chunk) => {
          const document = readableDocs.find((item) => item.id === chunk.documentId)!;
          return { ...chunk, code: document.code, title: document.title, pageCount: document.pageCount, folder: document.folder, versionLabel: document.versionLabel, accessLabel: accessLabel(document) };
        });
      const [embedding] = provider === "demo" ? [embedText(question.question)] : await embedTexts([question.question], provider);
      const scored = hybridSearch(question.question, embedding, visible);
      const answer = answerFromScores(question.question, persona, scored, vocabularyOf(visible), provider === "demo" ? "demo" : provider).answer;
      cases.push({
        id: question.id,
        question: question.question,
        personaName: persona.fullName,
        expectedCodes: question.expectedCodes,
        expectRefusal: question.expectRefusal,
        refused: answer.refusal,
        citedCodes: [...new Set(answer.citations.map((citation) => citation.code))],
        hit: question.expectRefusal ? answer.refusal : question.expectedCodes.some((code) => answer.citations.some((citation) => citation.code === code)),
        score: answer.score,
      });
    }
    const metrics = summarize(cases);
    const run: EvalRun = {
      id: stableUuid(`eval-run:${appNowIso()}:${cases.length}:${Math.random()}`),
      ranAt: appNowIso(),
      hitRate: metrics.hitRate,
      refusalAccuracy: metrics.refusalAccuracy,
      cases,
    };
    await this.saveEvalRun(actor, run);
    return run;
  }

  private async upsert(input: IngestInput): Promise<DocumentView> {
    const admin = createAdminClient();
    const { data: existing } = await admin.from("documents").select("*").eq("code", input.code).maybeSingle();
    const { data: collection } = await admin.from("collections").select("folder").eq("id", input.collectionId).maybeSingle();
    if (!collection) throw new AccessError("Collection inconnue.");
    const now = appNowIso();
    const id = existing ? asString((existing as Row).id) : randomUUID();
    const document: DocumentRecord = {
      id,
      collectionId: input.collectionId,
      code: input.code,
      title: input.title,
      versionLabel: input.versionLabel ?? "Import manuel",
      folder: input.folder ?? asString((collection as Row).folder),
      mime: input.mime,
      pageCount: pageCountOf(input.extractedText, 1),
      status: "indexed",
      statusDetail: null,
      teams: input.teams,
      roles: input.roles,
      extractedText: input.extractedText,
      indexedAt: now,
    };
    const row = {
      id: document.id,
      collection_id: document.collectionId,
      code: document.code,
      title: document.title,
      version_label: document.versionLabel,
      folder: document.folder,
      mime: document.mime,
      page_count: document.pageCount,
      status: document.status,
      status_detail: null,
      visible_teams: document.teams,
      visible_roles: document.roles,
      indexed_at: now,
    };
    const { error } = await admin.from("documents").upsert(row);
    if (error) throw new Error("Impossible d'enregistrer le document.");
    await admin.from("document_bodies").upsert({ document_id: document.id, extracted_text: input.extractedText });
    await this.replaceChunks(admin, document);
    return toDocumentView(document);
  }

  private async replaceChunks(admin: SupabaseClient, document: DocumentRecord): Promise<void> {
    await admin.from("chunks").delete().eq("document_id", document.id);
    const drafts = document.extractedText.trim() ? chunkPages(parseMarkedText(document.extractedText)) : [];
    if (drafts.length === 0) return;
    const vectors = await embedTexts(drafts.map((draft) => draft.content));
    const rows = drafts.map((draft, index) => ({
      id: stableUuid(`ingenova-chunk:${document.code}:${index}:${document.indexedAt ?? ""}`),
      document_id: document.id,
      page: draft.page,
      section: draft.section,
      content: draft.content,
      token_count: draft.tokenCount,
      embedding: `[${vectors[index].join(",")}]`,
    }));
    const { error } = await admin.from("chunks").insert(rows);
    if (error) throw new Error("Impossible d'indexer les passages.");
    await admin
      .from("documents")
      .update({ status: "indexed", page_count: document.pageCount, indexed_at: document.indexedAt, status_detail: null })
      .eq("id", document.id);
  }
}
