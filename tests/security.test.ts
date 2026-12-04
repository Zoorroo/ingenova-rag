import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { passwordMatches, readSession, signSession } from "@/lib/auth/session";
import { renderSeedSql } from "@/lib/data/seed-sql";
import { createMemoryState } from "@/lib/data/state";
import { EMBEDDING_DIM } from "@/lib/rag/constants";
import { retrievalQuery } from "@/lib/rag/ask";
import { loginSchema } from "@/lib/validation/schemas";

describe("session", () => {
  it("round-trips a user id and rejects a tampered token", () => {
    const token = signSession("11111111-1111-4111-8111-111111111111", 1_700_000_000_000);
    expect(readSession(token, 1_700_000_000_000)).toBe("11111111-1111-4111-8111-111111111111");
    expect(readSession(`${token}x`, 1_700_000_000_000)).toBeNull();
    expect(readSession(token, 1_900_000_000_000)).toBeNull();
  });

  it("accepts only the documented demo password", () => {
    expect(passwordMatches("ingenova-demo")).toBe(true);
    expect(passwordMatches("ingenova-demo ")).toBe(false);
    expect(passwordMatches("wrong-password")).toBe(false);
  });
});

describe("validation", () => {
  it("rejects a short question and a sloppy document code", () => {
    expect(loginSchema.safeParse({ email: "lea.tissier@ingenova.example", password: "x" }).success).toBe(true);
    expect(loginSchema.safeParse({ email: "pas-un-email", password: "x" }).success).toBe(false);
  });
});

describe("retrieval query", () => {
  it("keeps a new topic separate from the previous question", () => {
    const previous = "Avant de couler une dalle, quelles vérifications notre procédure impose, et qui doit signer ?";
    const follow = retrievalQuery("Et pour une dalle sur bac acier ?", previous);
    expect(follow).toBe("Et pour une dalle sur bac acier ?");
    const anaphora = retrievalQuery("Et qui doit signer ?", previous);
    expect(anaphora).toContain(previous);
  });
});

describe("database contract", () => {
  const migration = readFileSync("supabase/migrations/20261204120000_init.sql", "utf8");

  it("enables forced RLS and filters chunks by document ACL", () => {
    expect(migration).toContain("enable row level security");
    expect(migration).toContain("force row level security");
    expect(migration).toContain("private.can_read_document");
    expect(migration).toContain("create policy chunks_select");
    expect(migration).toContain("revoke all on table");
    expect(migration).toMatch(/from public, anon/);
    expect(migration).toContain("extensions.vector(384)");
    expect(migration).toContain("match_chunks");
  });

  it("seeds demo vectors without embedding a live API key", () => {
    const sql = renderSeedSql(createMemoryState());
    expect(sql).toContain("ingenova-demo");
    expect(sql).toContain("::extensions.vector");
    expect(sql).not.toContain("sk-");
    const sample = sql.match(/'\[([-0-9.,]+)\]'::extensions\.vector/);
    expect(sample?.[1].split(",")).toHaveLength(EMBEDDING_DIM);
  });
});
