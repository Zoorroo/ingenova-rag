"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { conversationBucket } from "@/lib/domain/labels";
import type { Conversation, Profile } from "@/lib/domain/types";
import { signOut } from "@/server/actions";

export function ChatSidebar({
  user,
  conversations,
  today,
}: {
  user: Profile;
  conversations: Conversation[];
  today: string;
}) {
  const pathname = usePathname();
  const groups = [
    { label: "Aujourd’hui", items: conversations.filter((item) => conversationBucket(item.createdAt, today) === "today") },
    { label: "Cette semaine", items: conversations.filter((item) => conversationBucket(item.createdAt, today) === "week") },
    { label: "Plus ancien", items: conversations.filter((item) => conversationBucket(item.createdAt, today) === "older") },
  ].filter((group) => group.items.length > 0);

  return (
    <aside className="hidden h-full flex-col gap-1.5 border-r border-line bg-sidebar px-3.5 py-4 md:flex">
      <Link href="/nouveau" className="mb-3 flex items-center gap-2.5 px-1.5 text-[17px] font-semibold">
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-accent font-serif text-base text-white italic">i</span>
        Ingénova Doc
      </Link>
      <Link href="/nouveau" className="mb-2 rounded-[9px] border border-line bg-white px-3 py-2.5 font-medium" data-testid="new-question">
        + Nouvelle question
      </Link>
      <nav className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-auto" aria-label="Conversations">
        {groups.map((group) => (
          <div key={group.label}>
            <p className="mt-3 mb-1 px-2 text-[11px] tracking-[0.08em] text-muted uppercase">{group.label}</p>
            {group.items.map((conversation) => (
              <Link
                key={conversation.id}
                href={`/c/${conversation.id}`}
                className={`block truncate rounded-lg px-2.5 py-2 ${pathname === `/c/${conversation.id}` ? "border border-line bg-white" : "text-[#36403b]"}`}
              >
                {conversation.title}
              </Link>
            ))}
          </div>
        ))}
      </nav>
      {user.role === "admin" ? (
        <Link href="/admin/sources" className="rounded-lg px-2.5 py-2 text-sm text-accent" data-testid="nav-admin">
          Administration
        </Link>
      ) : null}
      <div className="mt-auto flex items-center gap-2.5 border-t border-line px-1 pt-3">
        <span className="grid h-8 w-8 place-items-center rounded-full bg-[#c9e4dc] text-xs font-semibold">{user.initials}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{user.fullName.split(" ")[0]} {user.fullName.split(" ").slice(-1)[0]?.[0]}.</p>
          <p className="truncate text-xs text-muted">{user.title}</p>
        </div>
        <form action={signOut}>
          <button type="submit" className="text-xs text-muted underline-offset-2 hover:underline">
            Sortir
          </button>
        </form>
      </div>
    </aside>
  );
}
