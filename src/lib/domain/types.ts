export const TEAMS = ["structure", "chantier", "qualite", "direction"] as const;
export const ROLES = ["admin", "ingenieur", "chef_projet", "stagiaire"] as const;

export type Team = (typeof TEAMS)[number];
export type Role = (typeof ROLES)[number];
export type ProviderId = "demo" | "openai" | "mistral";
export type DocumentStatus = "indexed" | "indexing" | "unreadable" | "error";
export type CollectionStatus = "ready" | "indexing" | "warning" | "error";
export type SourceKind = "sharepoint" | "folder" | "notion" | "upload";

export type Profile = {
  id: string;
  email: string;
  fullName: string;
  initials: string;
  role: Role;
  team: Team;
  title: string;
};

export type Collection = {
  id: string;
  name: string;
  shortName: string;
  kind: SourceKind;
  syncLabel: string;
  folder: string;
};

export type DocumentRecord = {
  id: string;
  collectionId: string;
  code: string;
  title: string;
  versionLabel: string;
  folder: string;
  mime: string;
  pageCount: number;
  status: DocumentStatus;
  statusDetail: string | null;
  teams: Team[];
  roles: Role[];
  extractedText: string;
  indexedAt: string | null;
};

export type ChunkRecord = {
  id: string;
  documentId: string;
  page: number;
  section: string;
  content: string;
  tokenCount: number;
  embedding: number[];
};

export type Citation = {
  n: number;
  chunkId: string;
  documentId: string;
  code: string;
  title: string;
  page: number;
  pageCount: number;
  section: string;
  excerpt: string;
  folder: string;
  versionLabel: string;
  accessLabel: string;
};

export type MessageMeta = {
  retrieved: number;
  kept: number;
  refusal: boolean;
  model: string;
  provider: ProviderId;
  aclLabel: string;
};

export type ChatMessage = {
  id: string;
  conversationId: string;
  role: "user" | "assistant";
  content: string;
  citations: Citation[];
  meta: MessageMeta | null;
  feedback: "up" | "down" | null;
  createdAt: string;
};

export type Conversation = {
  id: string;
  userId: string;
  title: string;
  createdAt: string;
};

export type EvalQuestion = {
  id: string;
  question: string;
  personaId: string;
  expectedCodes: string[];
  expectRefusal: boolean;
};

export type EvalCaseResult = {
  id: string;
  question: string;
  personaName: string;
  expectedCodes: string[];
  expectRefusal: boolean;
  refused: boolean;
  citedCodes: string[];
  hit: boolean;
  score: number;
};

export type EvalRun = {
  id: string;
  ranAt: string;
  hitRate: number;
  refusalAccuracy: number;
  cases: EvalCaseResult[];
};

export type AuditEvent = {
  id: string;
  actorId: string | null;
  actorName: string;
  action: string;
  detail: string;
  createdAt: string;
};

/** Chunk plus the document fields needed to cite it. Embeddings stay on the server. */
export type HydratedChunk = {
  id: string;
  documentId: string;
  page: number;
  section: string;
  content: string;
  tokenCount: number;
  embedding: number[];
  code: string;
  title: string;
  pageCount: number;
  folder: string;
  versionLabel: string;
  accessLabel: string;
};

export type ScoredChunk = HydratedChunk & {
  vectorScore: number;
  ftsScore: number;
  hybrid: number;
};

export type RankedChunk = ScoredChunk & {
  score: number;
  coverage: number;
};
