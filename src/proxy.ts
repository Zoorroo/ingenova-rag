import { NextResponse, type NextRequest } from "next/server";
import { readSession, SESSION_COOKIE } from "./lib/auth/session";
import { isDemoMode } from "./lib/demo";
import { updateSupabaseSession } from "./lib/supabase/middleware";

function isPublic(pathname: string): boolean {
  return pathname === "/login" || pathname === "/api/ingest/sync" || pathname.startsWith("/icon");
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (!isDemoMode()) return updateSupabaseSession(request);
  if (isPublic(pathname)) return NextResponse.next();
  const userId = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!userId) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
    }
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
