import "server-only";
import type { Profile } from "./domain/types";
import { getRepository } from "./data/repository";
import { readableCollections } from "./data/views";

export async function scopeLine(user: Profile): Promise<string> {
  const repo = getRepository();
  const [collections, documents] = await Promise.all([repo.listCollections(), repo.listDocuments(user)]);
  const visible = readableCollections(user, collections, documents).filter((collection) => collection.shortName !== "Imports");
  const count = documents.filter((document) => document.status === "indexed").length;
  const names = visible.map((collection) => collection.shortName);
  const label = names.length > 0 ? names.join(" · ") : "aucune source";
  return `Sources : ${label} (${count} document${count > 1 ? "s" : ""})`;
}
