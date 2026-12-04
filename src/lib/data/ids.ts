import { createHash } from "node:crypto";

export const IDS = {
  lea: "11111111-1111-4111-8111-111111111111",
  marc: "22222222-2222-4222-8222-222222222222",
  camille: "33333333-3333-4333-8333-333333333333",
  noah: "44444444-4444-4444-8444-444444444444",
  colQualite: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
  colChantier: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2",
  colModeles: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3",
  colCr: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4",
  colWiki: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa5",
  colImports: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa6",
} as const;

export function stableUuid(seed: string): string {
  const hex = createHash("sha256").update(seed).digest("hex").slice(0, 32).split("");
  hex[12] = "4";
  hex[16] = "8";
  const value = hex.join("");
  return `${value.slice(0, 8)}-${value.slice(8, 12)}-${value.slice(12, 16)}-${value.slice(16, 20)}-${value.slice(20)}`;
}
