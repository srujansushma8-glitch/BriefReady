/**
 * Shared deterministic quote-matching utilities used by both the server-side
 * evidence verifier and the client-side source request highlighter.
 *
 * Core rule: never fabricate, paraphrase, or splice quotes. Matches must be
 * exact contiguous substrings of `sourceText` (allowing pure casing differences
 * only, and always returning the exact slice from `sourceText`).
 */

export interface QuoteMatch {
  quote: string;
  start: number;
  end: number;
}

/**
 * Finds the first exact verbatim match (with start/end character indices) of
 * `quote` inside `sourceText`. Leading/trailing whitespace is trimmed; internal
 * characters and punctuation must match identically.
 */
export function findExactQuoteMatch(
  sourceText: string,
  quote: string | null | undefined,
): QuoteMatch | null {
  if (!quote) return null;
  const trimmed = quote.trim();
  if (trimmed.length === 0) return null;

  const exactIdx = sourceText.indexOf(trimmed);
  if (exactIdx >= 0) {
    return {
      quote: trimmed,
      start: exactIdx,
      end: exactIdx + trimmed.length,
    };
  }

  // Pure casing differences only — always slice from original `sourceText`.
  const lowerSource = sourceText.toLowerCase();
  const lowerTrimmed = trimmed.toLowerCase();
  const ciIdx = lowerSource.indexOf(lowerTrimmed);
  if (ciIdx >= 0) {
    return {
      quote: sourceText.slice(ciIdx, ciIdx + trimmed.length),
      start: ciIdx,
      end: ciIdx + trimmed.length,
    };
  }

  return null;
}

/**
 * Finds all non-overlapping verbatim occurrences of `quote` in `sourceText`
 * (case-insensitive only when comparing, always preserving exact original slice).
 */
export function findAllQuoteMatches(
  sourceText: string,
  quote: string | null | undefined,
): QuoteMatch[] {
  if (!quote) return [];
  const trimmed = quote.trim();
  if (trimmed.length === 0) return [];

  const lowerSource = sourceText.toLowerCase();
  const lowerTrimmed = trimmed.toLowerCase();
  const matches: QuoteMatch[] = [];
  let cursor = 0;

  while (cursor <= sourceText.length - trimmed.length) {
    const foundAt = lowerSource.indexOf(lowerTrimmed, cursor);
    if (foundAt === -1) break;
    const end = foundAt + trimmed.length;
    matches.push({
      quote: sourceText.slice(foundAt, end),
      start: foundAt,
      end,
    });
    cursor = end;
  }

  return matches;
}
