import { accessLabel } from "../domain/acl";
import type { Collection, CollectionStatus, DocumentRecord, Profile, Role, SourceKind, Team } from "../domain/types";

export type DocumentView = {
  id: string;
  collectionId: string;
  code: string;
  title: string;
  versionLabel: string;
  folder: string;
  mime: string;
  pageCount: number;
  status: DocumentRecord["status"];
  statusDetail: string | null;
  teams: Team[];
  roles: Role[];
  indexedAt: string | null;
  accessLabel: string;
};

export type CollectionView = {
  id: string;
  name: string;
  shortName: string;
  kind: SourceKind;
  syncLabel: string;
  folder: string;
  status: CollectionStatus;
  documents: number;
  unreadable: number;
  accessLabel: string;
  lastSync: string | null;
};

export type Stats = {
  documents: number;
  chunks: number;
  questions: number;
  lastSync: string | null;
};

export function toDocumentView(document: DocumentRecord): DocumentView {
  return {
    id: document.id,
    collectionId: document.collectionId,
    code: document.code,
    title: document.title,
    versionLabel: document.versionLabel,
    folder: document.folder,
    mime: document.mime,
    pageCount: document.pageCount,
    status: document.status,
    statusDetail: document.statusDetail,
    teams: document.teams,
    roles: document.roles,
    indexedAt: document.indexedAt,
    accessLabel: accessLabel(document),
  };
}

export function collectionStatusOf(documents: DocumentRecord[]): CollectionStatus {
  if (documents.some((document) => document.status === "indexing")) return "indexing";
  if (documents.some((document) => document.status === "unreadable" || document.status === "error")) return "warning";
  return "ready";
}

export function toCollectionView(collection: Collection, documents: DocumentRecord[]): CollectionView {
  const labels = [...new Set(documents.map((document) => accessLabel(document)))];
  const syncs = documents.map((document) => document.indexedAt).filter((value): value is string => Boolean(value));
  return {
    id: collection.id,
    name: collection.name,
    shortName: collection.shortName,
    kind: collection.kind,
    syncLabel: collection.syncLabel,
    folder: collection.folder,
    status: collectionStatusOf(documents),
    documents: documents.length,
    unreadable: documents.filter((document) => document.status === "unreadable" || document.status === "error").length,
    accessLabel: labels.length === 1 ? labels[0] : labels.length === 0 ? "Aucun document" : "Droits par document",
    lastSync: syncs.sort().at(-1) ?? null,
  };
}

export function readableCollections(profile: Profile, collections: CollectionView[], documents: DocumentView[]): CollectionView[] {
  if (profile.role === "admin") return collections.filter((collection) => collection.documents > 0);
  const visible = new Set(documents.map((document) => document.collectionId));
  return collections.filter((collection) => visible.has(collection.id));
}
