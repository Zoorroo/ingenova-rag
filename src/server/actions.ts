"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { passwordMatches, SESSION_COOKIE, signSession } from "../lib/auth/session";
import { requireAdmin, requireUser } from "../lib/auth/current-user";
import { getRepository } from "../lib/data/repository";
import { AccessError } from "../lib/data/memory-repository";
import { isDemoMode } from "../lib/demo";
import { aclSchema, loginSchema } from "../lib/validation/schemas";
import { createClient } from "../lib/supabase/server";

export async function signIn(_state: { error?: string } | undefined, formData: FormData): Promise<{ error?: string }> {
  const parsed = loginSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Identifiants invalides." };
  if (isDemoMode()) {
    if (!passwordMatches(parsed.data.password)) return { error: "Mot de passe incorrect." };
    const profile = await getRepository().getProfileByEmail(parsed.data.email.toLowerCase());
    if (!profile) return { error: "Compte de démonstration inconnu." };
    const jar = await cookies();
    jar.set(SESSION_COOKIE, signSession(profile.id), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 14,
    });
    redirect("/");
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email.toLowerCase(),
    password: parsed.data.password,
  });
  if (error) return { error: "Identifiants refusés." };
  redirect("/");
}

export async function signOut(): Promise<void> {
  if (!isDemoMode()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  redirect("/login");
}

export async function setFeedback(messageId: string, vote: "up" | "down"): Promise<void> {
  const user = await requireUser();
  await getRepository().setFeedback(messageId, user.id, vote);
}

export async function transmitQuestion(question: string): Promise<void> {
  const user = await requireUser();
  await getRepository().addAudit({
    actorId: user.id,
    actorName: user.fullName,
    action: "Transmission qualité",
    detail: question.slice(0, 180),
  });
}

export async function updateDocumentAcl(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  const parsed = aclSchema.safeParse({
    documentId: formData.get("documentId"),
    teams: formData.getAll("teams").map(String),
    roles: formData.getAll("roles").map(String),
  });
  if (!parsed.success) return;
  const repo = getRepository();
  const document = await repo.updateAcl(user, parsed.data.documentId, parsed.data);
  await repo.addAudit({
    actorId: user.id,
    actorName: user.fullName,
    action: "Droits modifiés",
    detail: `${document.code} — ${document.accessLabel}`,
  });
}

export async function reindexDocument(formData: FormData): Promise<void> {
  const documentId = String(formData.get("documentId") ?? "");
  if (!documentId) return;
  const user = await requireAdmin();
  const repo = getRepository();
  try {
    const document = await repo.reindex(user, documentId);
    await repo.addAudit({
      actorId: user.id,
      actorName: user.fullName,
      action: "Réindexation",
      detail: `${document.code} — ${document.status}`,
    });
  } catch (error) {
    if (error instanceof AccessError) return;
    throw error;
  }
}

export async function runEvaluation(formData: FormData): Promise<void> {
  void formData;
  const user = await requireAdmin();
  const repo = getRepository();
  const run = await repo.evaluate(user);
  await repo.addAudit({
    actorId: user.id,
    actorName: user.fullName,
    action: "Évaluation",
    detail: `Rappel ${Math.round(run.hitRate * 100)} % · refus ${Math.round(run.refusalAccuracy * 100)} %`,
  });
  revalidatePath("/admin/evaluation");
  revalidatePath("/admin/journal");
}
