import type { ReactNode } from "react";
import Link from "next/link";

export const instant = false;
import { requireUser } from "@/lib/auth/current-user";
import { appToday } from "@/lib/demo";
import { getRepository } from "@/lib/data/repository";
import { ChatSidebar } from "@/components/chat-sidebar";

export default async function ChatLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const conversations = await getRepository().listConversations(user.id);
  return (
    <div className="flex h-dvh flex-col">
      <details className="shrink-0 border-b border-line bg-sidebar px-4 py-3 md:hidden">
        <summary className="cursor-pointer font-medium">Ingénova Doc · conversations</summary>
        <div className="mt-2 grid gap-1">
          <Link href="/nouveau" className="rounded-lg bg-white px-2 py-1.5">
            + Nouvelle question
          </Link>
          {conversations.map((conversation) => (
            <Link key={conversation.id} href={`/c/${conversation.id}`} className="truncate rounded-lg px-2 py-1.5">
              {conversation.title}
            </Link>
          ))}
          {user.role === "admin" ? (
            <Link href="/admin/sources" className="px-2 py-1.5 text-accent">
              Administration
            </Link>
          ) : null}
        </div>
      </details>
      <div className="grid min-h-0 flex-1 md:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[260px_minmax(0,1fr)_380px]">
        <ChatSidebar user={user} conversations={conversations} today={appToday()} />
        {children}
      </div>
    </div>
  );
}
