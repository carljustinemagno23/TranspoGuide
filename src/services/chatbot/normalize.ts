/**
 * Deterministic text normalisation and approximate phrase matching.
 *
 * The chatbot never calls an NLP service: every input is reduced to a
 * canonical token stream (lowercase, accent-free, punctuation-free) and then
 * compared against predefined phrases and aliases, with a small,
 * length-bounded edit-distance tolerance for misspellings.
 */

/** Lowercase, strip diacritics and punctuation, collapse whitespace. */
export function normalizeText(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenize(normalized: string): string[] {
  return normalized ? normalized.split(' ') : [];
}

/** Classic Levenshtein distance over short tokens. */
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  let current = new Array<number>(b.length + 1);

  for (let i = 1; i <= a.length; i += 1) {
    current[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(
        previous[j] + 1,
        current[j - 1] + 1,
        previous[j - 1] + cost
      );
    }
    const swap = previous;
    previous = current;
    current = swap;
  }

  return previous[b.length];
}

/**
 * How many typos a token of this length may contain.
 * Three-letter tokens must match exactly, which keeps "hi" from matching
 * unrelated words.
 */
export function typoTolerance(token: string): number {
  if (token.length <= 3) return 0;
  if (token.length <= 6) return 1;
  return 2;
}

export function tokensSimilar(token: string, target: string): boolean {
  if (token === target) return true;
  if (!token || !target) return false;
  if (token.length < 4 || target.length < 4) return false;
  // Different initial letters are treated as different words.
  if (token[0] !== target[0]) return false;
  const tolerance = Math.min(typoTolerance(token), typoTolerance(target));
  if (Math.abs(token.length - target.length) > tolerance) return false;
  return levenshtein(token, target) <= tolerance;
}

/**
 * Locate a predefined phrase inside a token stream.
 * Exact matches are preferred; a fuzzy window is used only when no exact
 * occurrence exists and the phrase is at least four characters long.
 */
export function findPhrase(tokens: string[], phrase: string): number {
  const wanted = tokenize(normalizeText(phrase));
  if (wanted.length === 0 || tokens.length < wanted.length) return -1;

  for (let start = 0; start <= tokens.length - wanted.length; start += 1) {
    let exact = true;
    for (let offset = 0; offset < wanted.length; offset += 1) {
      if (tokens[start + offset] !== wanted[offset]) {
        exact = false;
        break;
      }
    }
    if (exact) return start;
  }

  if (wanted.join('').length < 4) return -1;

  for (let start = 0; start <= tokens.length - wanted.length; start += 1) {
    let fuzzy = true;
    for (let offset = 0; offset < wanted.length; offset += 1) {
      if (!tokensSimilar(tokens[start + offset], wanted[offset])) {
        fuzzy = false;
        break;
      }
    }
    if (fuzzy) return start;
  }

  return -1;
}

export function containsPhrase(tokens: string[], phrase: string): boolean {
  return findPhrase(tokens, phrase) !== -1;
}

/** True when the token stream contains this single word (exact or typo). */
export function containsWord(tokens: string[], word: string): boolean {
  const wanted = normalizeText(word);
  if (!wanted) return false;
  return tokens.some((token) => token === wanted || tokensSimilar(token, wanted));
}
