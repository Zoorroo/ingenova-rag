import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/current-user";
import { appToday } from "@/lib/demo";
import { formatSync } from "@/lib/domain/labels";
import { getRepository } from "@/lib/data/repository";

export const metadata: Metadata = { title: "Journal" };

export default async function JournalPage() {
  const user = await requireAdmin();
  const events = await getRepository().listAudit(user);
  const today = appToday();
  return (
    <div className="pb-16">
      <h1 className="text-2xl font-semibold">Journal</h1>
      <p className="mt-1 mb-5 text-muted">Questions, refus, imports et changements de droits. Le contenu des passages n’est pas recopié ici.</p>
      <ul className="divide-y divide-line rounded-xl border border-line bg-white">
        {events.map((event) => (
          <li key={event.id} className="grid gap-1 px-4 py-3 sm:grid-cols-[160px_1fr]">
            <time className="text-xs text-muted">{formatSync(event.createdAt, today)}</time>
            <div>
              <p className="font-medium">
                {event.action} · {event.actorName}
              </p>
              <p className="text-sm text-muted">{event.detail}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
