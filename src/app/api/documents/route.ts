import { getOptionalUser } from "@/lib/auth/current-user";
import { getRepository } from "@/lib/data/repository";
import { AccessError } from "@/lib/data/memory-repository";
import { extractUpload, markedFromPages } from "@/lib/rag/extract";
import { extensionAllowed, uploadMetaSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const user = await getOptionalUser();
  if (!user) return Response.json({ error: "Non authentifié." }, { status: 401 });
  if (user.role !== "admin") return Response.json({ error: "Réservé au référent qualité." }, { status: 403 });

  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return Response.json({ error: "Fichier manquant." }, { status: 400 });
  if (!extensionAllowed(file.name)) return Response.json({ error: "Format accepté : PDF, Word (.docx) ou Markdown." }, { status: 400 });

  const teams = form.getAll("teams").map(String);
  const roles = form.getAll("roles").map(String);
  const parsed = uploadMetaSchema.safeParse({
    title: form.get("title"),
    code: form.get("code"),
    collectionId: form.get("collectionId"),
    teams,
    roles,
  });
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Métadonnées invalides." }, { status: 400 });
  }

  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const pages = await extractUpload(file.name, file.type || "application/octet-stream", bytes);
    const repo = getRepository();
    const document = await repo.ingest(user, {
      ...parsed.data,
      mime: file.type || "application/octet-stream",
      extractedText: markedFromPages(pages),
      versionLabel: "Import manuel",
    });
    await repo.addAudit({
      actorId: user.id,
      actorName: user.fullName,
      action: "Import",
      detail: `${document.code} — ${document.title}`,
    });
    return Response.json({ document });
  } catch (error) {
    if (error instanceof AccessError) return Response.json({ error: error.message }, { status: 403 });
    const message = error instanceof Error ? error.message : "Import impossible.";
    return Response.json({ error: message }, { status: 400 });
  }
}
