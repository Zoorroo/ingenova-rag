import { timingSafeEqual } from "node:crypto";
import { PROFILES } from "@/lib/data/corpus";
import { getRepository } from "@/lib/data/repository";
import { IDS } from "@/lib/data/ids";
import { syncBodySchema } from "@/lib/validation/schemas";

function secretMatches(header: string | null): boolean {
  const expected = process.env.INGEST_WEBHOOK_SECRET;
  if (!expected || !header) return false;
  const left = Buffer.from(header);
  const right = Buffer.from(expected);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export async function POST(request: Request) {
  if (!secretMatches(request.headers.get("x-ingest-secret"))) {
    return Response.json({ error: "Secret d'ingestion refusé." }, { status: 401 });
  }
  const parsed = syncBodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Charge utile invalide." }, { status: 400 });
  }
  const admin = PROFILES.find((profile) => profile.id === IDS.camille);
  if (!admin) return Response.json({ error: "Compte d'administration introuvable." }, { status: 500 });
  const repo = getRepository();
  const codes: string[] = [];
  for (const document of parsed.data.documents) {
    const saved = await repo.ingest(admin, {
      code: document.code,
      title: document.title,
      collectionId: document.collectionId,
      teams: document.teams,
      roles: document.roles,
      mime: document.mime,
      extractedText: document.text.includes("<!-- page:") ? document.text : `<!-- page: 1 -->\n${document.text}`,
      versionLabel: document.versionLabel ?? "Synchronisation",
    });
    codes.push(saved.code);
  }
  await repo.addAudit({
    actorId: admin.id,
    actorName: "Synchronisation",
    action: "Import webhook",
    detail: codes.join(", "),
  });
  return Response.json({ indexed: codes });
}
