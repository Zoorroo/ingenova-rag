const STOPWORDS = new Set([
  "a",
  "au",
  "aux",
  "avant",
  "avec",
  "ce",
  "ces",
  "cet",
  "cette",
  "dans",
  "de",
  "des",
  "du",
  "elle",
  "en",
  "et",
  "eux",
  "il",
  "ils",
  "je",
  "la",
  "le",
  "les",
  "leur",
  "leurs",
  "lui",
  "ma",
  "mais",
  "me",
  "mes",
  "mon",
  "ne",
  "nos",
  "notre",
  "nous",
  "on",
  "ou",
  "par",
  "pas",
  "pour",
  "qu",
  "que",
  "qui",
  "quoi",
  "sa",
  "se",
  "ses",
  "son",
  "sur",
  "ta",
  "te",
  "tes",
  "ton",
  "tous",
  "tout",
  "toute",
  "toutes",
  "tu",
  "un",
  "une",
  "vos",
  "votre",
  "vous",
  "y",
  "est",
  "sont",
  "etre",
  "fait",
  "faire",
  "plus",
  "moins",
  "comme",
  "entre",
  "sans",
  "sous",
  "chez",
  "donc",
  "car",
  "ni",
  "si",
  "ou",
  "où",
  "d",
  "l",
  "n",
  "s",
  "c",
  "j",
  "m",
  "t",
  "quel",
  "quelle",
  "quelles",
  "quels",
  "comment",
  "quand",
  "pourquoi",
  "doit",
  "doivent",
  "peut",
  "peuvent",
  "etre",
  "ete",
  "etes",
  "sommes",
  "avez",
  "ont",
  "avoir",
  "ete",
  "cela",
  "ca",
  "dont",
  "ainsi",
  "alors",
  "apres",
  "aussi",
  "autre",
  "autres",
  "bien",
  "encore",
  "ici",
  "lors",
  "meme",
  "non",
  "oui",
  "peu",
  "tres",
  "vers",
  "via",
  "ete",
]);

/** One French suffix, and only when the stem stays informative. */
const SUFFIXES = [
  "issements",
  "issement",
  "atures",
  "ature",
  "ations",
  "ation",
  "ements",
  "ement",
  "euses",
  "euse",
  "eurs",
  "eur",
  "ages",
  "age",
  "ees",
  "ee",
  "es",
  "er",
  "e",
  "s",
];

export function fold(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae");
}

export function stem(word: string): string {
  const folded = fold(word);
  if (folded.length <= 4) return folded;
  for (const suffix of SUFFIXES) {
    if (folded.endsWith(suffix) && folded.length - suffix.length >= 4) {
      return folded.slice(0, -suffix.length);
    }
  }
  return folded;
}

export function tokenize(text: string): string[] {
  const folded = fold(text).replace(/['’]/g, " ");
  const words = folded.match(/[\p{L}\p{N}]+/gu) ?? [];
  const tokens: string[] = [];
  for (const word of words) {
    if (word.length < 2) continue;
    if (STOPWORDS.has(word)) continue;
    const stemmed = stem(word);
    if (stemmed.length < 2 || STOPWORDS.has(stemmed)) continue;
    tokens.push(stemmed);
  }
  return tokens;
}

export function uniqueTokens(text: string): string[] {
  return [...new Set(tokenize(text))];
}

export function coverageRatio(queryTokens: string[], docTokens: string[]): number {
  if (queryTokens.length === 0) return 0;
  const docs = new Set(docTokens);
  let hit = 0;
  for (const token of new Set(queryTokens)) {
    if (docs.has(token)) hit += 1;
  }
  return hit / new Set(queryTokens).size;
}

export function oovRatio(query: string, vocab: Set<string>): number {
  const tokens = uniqueTokens(query);
  if (tokens.length === 0) return 1;
  const missing = tokens.filter((token) => !vocab.has(token)).length;
  return missing / tokens.length;
}
