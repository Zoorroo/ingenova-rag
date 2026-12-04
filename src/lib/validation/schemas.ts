import { z } from "zod";
import { ROLES, TEAMS } from "../domain/types";

const team = z.enum(TEAMS);
const role = z.enum(ROLES);

export const loginSchema = z.object({
  email: z.string().trim().email("Adresse e-mail invalide."),
  password: z.string().min(1, "Mot de passe requis."),
});

export const chatSchema = z.object({
  question: z.string().trim().min(3, "La question est trop courte.").max(2000, "La question est trop longue."),
  conversationId: z.string().uuid().nullable().optional(),
});

export const feedbackSchema = z.object({
  messageId: z.string().uuid(),
  vote: z.enum(["up", "down"]),
});

export const aclSchema = z.object({
  documentId: z.string().uuid(),
  teams: z.array(team).max(TEAMS.length),
  roles: z.array(role).max(ROLES.length),
});

export const uploadMetaSchema = z.object({
  title: z.string().trim().min(3, "Titre trop court.").max(180),
  code: z
    .string()
    .trim()
    .regex(/^[A-Z0-9][A-Z0-9-]{2,31}$/, "Code attendu, par exemple PRO-QUA-030."),
  collectionId: z.string().uuid(),
  teams: z.array(team).max(TEAMS.length),
  roles: z.array(role).max(ROLES.length),
});

export const syncDocumentSchema = z.object({
  code: z.string().trim().regex(/^[A-Z0-9][A-Z0-9-]{2,31}$/),
  title: z.string().trim().min(3).max(180),
  collectionId: z.string().uuid(),
  teams: z.array(team).max(TEAMS.length).default([]),
  roles: z.array(role).max(ROLES.length).default([]),
  mime: z.string().trim().min(3).max(120).default("text/markdown"),
  text: z.string().trim().min(40).max(200_000),
  versionLabel: z.string().trim().max(120).optional(),
});

export const syncBodySchema = z.object({
  documents: z.array(syncDocumentSchema).min(1).max(20),
});

export const MAX_UPLOAD_BYTES = 8_000_000;

const ALLOWED_EXTENSIONS = [".pdf", ".docx", ".md", ".txt"];

export function extensionAllowed(filename: string): boolean {
  const lower = filename.toLowerCase();
  return ALLOWED_EXTENSIONS.some((extension) => lower.endsWith(extension));
}
