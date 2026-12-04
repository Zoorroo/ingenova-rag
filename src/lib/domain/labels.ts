import type { CollectionStatus, DocumentStatus, Role, SourceKind, Team } from "./types";

const ROLES: Record<Role, string> = {
  admin: "Référent qualité",
  ingenieur: "Ingénieur",
  chef_projet: "Chef de projet",
  stagiaire: "Stagiaire",
};

const TEAMS: Record<Team, string> = {
  structure: "Structure",
  chantier: "Chantier",
  qualite: "Qualité",
  direction: "Direction",
};

const KINDS: Record<SourceKind, string> = {
  sharepoint: "SharePoint",
  folder: "Dossier réseau (PDF)",
  notion: "Notion",
  upload: "Import manuel",
};

const COLLECTION_STATUS: Record<CollectionStatus, string> = {
  ready: "À jour",
  indexing: "Indexation…",
  warning: "Pages illisibles",
  error: "Erreur",
};

const DOCUMENT_STATUS: Record<DocumentStatus, string> = {
  indexed: "Indexé",
  indexing: "Indexation…",
  unreadable: "Illisible",
  error: "Erreur",
};

export function roleLabel(role: Role): string {
  return ROLES[role];
}

export function teamLabel(team: Team): string {
  return TEAMS[team];
}

export function kindLabel(kind: SourceKind): string {
  return KINDS[kind];
}

export function collectionStatusLabel(status: CollectionStatus, unreadable: number): string {
  if (status === "warning") {
    return unreadable > 1 ? `${unreadable} pages illisibles` : "1 page illisible";
  }
  return COLLECTION_STATUS[status];
}

export function documentStatusLabel(status: DocumentStatus): string {
  return DOCUMENT_STATUS[status];
}

export function conversationBucket(iso: string, today: string): "today" | "week" | "older" {
  const day = iso.slice(0, 10);
  if (day === today) return "today";
  const startToday = Date.parse(`${today}T00:00:00Z`);
  const startDay = Date.parse(`${day}T00:00:00Z`);
  const diff = (startToday - startDay) / 86_400_000;
  if (diff > 0 && diff < 7) return "week";
  return "older";
}

export function formatClock(iso: string): string {
  return new Intl.DateTimeFormat("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Paris",
  }).format(new Date(iso));
}

export function formatSync(iso: string | null, today: string): string {
  if (!iso) return "jamais";
  const day = iso.slice(0, 10);
  const clock = formatClock(iso);
  if (day === today) return `aujourd’hui ${clock}`;
  const date = new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "long",
    timeZone: "Europe/Paris",
  }).format(new Date(iso));
  return `${date} ${clock}`;
}
