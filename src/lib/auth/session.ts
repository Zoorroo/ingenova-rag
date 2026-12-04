import { createHmac, timingSafeEqual } from "node:crypto";
import { DEMO_PASSWORD } from "../demo";

export const SESSION_COOKIE = "idoc_session";
const FOURTEEN_DAYS_MS = 1000 * 60 * 60 * 24 * 14;

function secret(): string {
  return process.env.DEMO_SESSION_SECRET || "ingenova-doc-dev-session";
}

export function signSession(userId: string, now = Date.now()): string {
  const payload = Buffer.from(JSON.stringify({ userId, exp: now + FOURTEEN_DAYS_MS })).toString("base64url");
  const signature = createHmac("sha256", secret()).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

export function readSession(token: string | undefined, now = Date.now()): string | null {
  if (!token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  const expected = createHmac("sha256", secret()).update(payload).digest("base64url");
  const actualBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (actualBuffer.length !== expectedBuffer.length || !timingSafeEqual(actualBuffer, expectedBuffer)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString()) as { userId?: string; exp?: number };
    if (!data.userId || typeof data.exp !== "number" || data.exp < now) return null;
    return data.userId;
  } catch {
    return null;
  }
}

export function passwordMatches(input: string): boolean {
  const expected = Buffer.from(DEMO_PASSWORD);
  const actual = Buffer.from(input);
  if (actual.length !== expected.length) {
    timingSafeEqual(expected, expected);
    return false;
  }
  return timingSafeEqual(actual, expected);
}
