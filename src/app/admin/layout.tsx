import type { ReactNode } from "react";
import Link from "next/link";

export const instant = false;
import { requireAdmin } from "@/lib/auth/current-user";
import { AdminSidebar } from "@/components/admin-sidebar";

const LINKS = [
  ["Sources", "/admin/sources"],
  ["Droits", "/admin/droits"],
  ["Évaluation", "/admin/evaluation"],
  ["Journal", "/admin/journal"],
  ["Modèle", "/admin/reglages"],
] as const;

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await requireAdmin();
  return (
    <div className="flex h-dvh flex-col">
      <nav className="flex gap-3 overflow-auto border-b border-line bg-sidebar px-4 py-3 text-sm md:hidden">
        <Link href="/" className="font-semibold text-accent">
          Ingénova
        </Link>
        {LINKS.map(([label, href]) => (
          <Link key={href} href={href}>
            {label}
          </Link>
        ))}
      </nav>
      <div className="grid min-h-0 flex-1 md:grid-cols-[260px_minmax(0,1fr)]">
        <AdminSidebar user={user} />
        <main id="contenu" className="min-h-0 overflow-auto px-5 py-6 md:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
