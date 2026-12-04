import { stem, tokenize } from "./tokenize";

export function highlightParts(text: string, query: string): { text: string; hit: boolean }[] {
  const stems = new Set(tokenize(query));
  if (stems.size === 0) return [{ text, hit: false }];
  const parts: { text: string; hit: boolean }[] = [];
  const pattern = /[\p{L}\p{N}]+/gu;
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > last) parts.push({ text: text.slice(last, index), hit: false });
    const word = match[0];
    parts.push({ text: word, hit: stems.has(stem(word)) });
    last = index + word.length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), hit: false });
  return parts;
}
