"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Profile } from "@/lib/domain/types";
import { signOut } from "@/server/actions";

const LINKS = [
  { href: "/admin/sources", label: "Sources indexées" },
  { href: "/admin/droits", label: "Droits d’accès" },
  { href: "/admin/evaluation", label: "Questions de test" },
  { href: "/admin/journal", label: "Journal" },
  { href: "/admin/reglages", label: "Réglages du modèle" },
];

export function AdminSidebar({ user }: { user: Profile }) {
  const pathname = usePathname();
  return (
    <aside className="hidden h-full flex-col gap-1.5 border-r border-line bg-sidebar px-3.5 py-4 md:flex">
      <Link href="/" className="mb-3 flex items-center gap-2.5 px-1.5 text-[17px] font-semibold">
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-accent font-serif text-base text-white italic">i</span>
        Ingénova Doc
      </Link>
      <p className="mt-2 px-2 text-[11px] tracking-[0.08em] text-muted uppercase">Administration</p>
      <nav className="flex flex-col gap-0.5" aria-label="Administration">
        {LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className={`rounded-lg px-2.5 py-2 ${pathname === link.href ? "border border-line bg-white" : ""}`}
          >
            {link.label}
          </Link>
        ))}
      </nav>
      <Link href="/" className="mt-3 px-2.5 text-sm text-accent">
        Retour à l’assistant
      </Link>
      <div className="mt-auto flex items-center gap-2.5 border-t border-line px-1 pt-3">
        <span className="grid h-8 w-8 place-items-center rounded-full bg-[#c9e4dc] text-xs font-semibold">{user.initials}</span>
        <div className="min-w-0">
          <p className="truncate font-medium">{user.fullName}</p>
          <p className="truncate text-xs text-muted">{user.title}</p>
        </div>
        <form action={signOut}>
          <button type="submit" className="text-xs text-muted">
            Sortir
          </button>
        </form>
      </div>
    </aside>
  );
}
