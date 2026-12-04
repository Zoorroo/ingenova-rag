import "server-only";
import { isDemoMode } from "../demo";
import { getDemoRepository, type MemoryRepository } from "./memory-repository";
import { SupabaseRepository } from "./supabase-repository";

export type AppRepository = MemoryRepository | SupabaseRepository;

export function getRepository(): AppRepository {
  if (isDemoMode()) return getDemoRepository();
  return new SupabaseRepository();
}
