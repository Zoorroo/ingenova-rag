import "server-only";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Profile } from "../domain/types";
import { isDemoMode } from "../demo";
import { getRepository } from "../data/repository";
import { createClient } from "../supabase/server";
import { readSession, SESSION_COOKIE } from "./session";

export async function getOptionalUser(): Promise<Profile | null> {
  await io();
  if (isDemoMode()) {
    const token = (await cookies()).get(SESSION_COOKIE)?.value;
    const id = readSession(token);
    if (!id) return null;
    return (await getRepository()).getProfile(id);
  }
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  return (await getRepository()).getProfile(data.claims.sub);
}

export async function requireUser(): Promise<Profile> {
  const user = await getOptionalUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireAdmin(): Promise<Profile> {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/");
  return user;
}
