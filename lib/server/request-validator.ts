/**
 * Lightweight deterministic pre-screening layer (Stage 0) for BriefReady.
 *
 * Strictly rejects only objectively malformed inputs BEFORE calling Gemini:
 * - Empty or whitespace-only text.
 * - Numbers, punctuation, or symbols only (no alphabetic letters).
 * - Single isolated word/token.
 * - Pure repeated-word spam (e.g. "hello hello hello").
 * - Extreme keyboard-mash / gibberish placeholder input.
 *
 * Natural-language inputs—including unfamiliar domains, problem descriptions,
 * typos, technical discussions, code modification instructions, and borderline
 * text—are intentionally NOT rejected by fixed keyword lists here. They pass
 * to Stage 1 semantic intent classification.
 */

export const INVALID_PROJECT_REQUEST_TITLE =
  "Unable to identify a project request.";
export const INVALID_PROJECT_REQUEST_MESSAGE =
  "The text provided does not contain enough meaningful information to identify a software project or client requirement.";
export const INVALID_PROJECT_REQUEST_SUGGESTION =
  "Describe the project, its objective, or the problem you want to solve.";

export type RequestValidationReason =
  | "EMPTY_REQUEST"
  | "NUMBERS_OR_SYMBOLS_ONLY"
  | "REPEATED_WORDS"
  | "RANDOM_CHARACTERS"
  | "INSUFFICIENT_CONTENT";

export interface ValidRequestResult {
  valid: true;
  screening: "clear" | "borderline";
}

export interface InvalidRequestResult {
  valid: false;
  code: "INVALID_PROJECT_REQUEST";
  reason: RequestValidationReason;
  title: string;
  message: string;
  suggestion: string;
}

export type RequestValidationResult =
  | ValidRequestResult
  | InvalidRequestResult;

const STOPWORDS = new Set([
  "a",
  "an",
  "the",
  "and",
  "or",
  "but",
  "to",
  "for",
  "of",
  "in",
  "on",
  "at",
  "by",
  "with",
  "from",
  "as",
  "is",
  "are",
  "be",
  "am",
  "was",
  "were",
  "it",
  "its",
  "this",
  "that",
  "these",
  "those",
  "my",
  "our",
  "your",
  "their",
  "we",
  "i",
  "you",
  "me",
  "us",
]);

const KNOWN_TECH_ACRONYMS = new Set([
  "ai",
  "ml",
  "nlp",
  "llm",
  "rag",
  "api",
  "apis",
  "sdk",
  "cli",
  "crm",
  "erp",
  "cms",
  "lms",
  "pos",
  "saas",
  "paas",
  "mvp",
  "iot",
  "ui",
  "ux",
  "ios",
  "sms",
  "otp",
  "upi",
  "cod",
  "pdf",
  "csv",
  "sql",
  "sso",
  "rbac",
  "jwt",
  "kyc",
  "ehr",
  "emr",
  "hr",
  "hrm",
  "b2b",
  "b2c",
  "faq",
  "seo",
  "pwa",
  "gps",
  "nfc",
  "html",
  "css",
  "php",
  "aws",
  "gcp",
  "gst",
  "https",
  "http",
]);

const KEYBOARD_WALK_SEQUENCES = [
  "qwert",
  "werty",
  "ertyu",
  "rtyui",
  "tyuio",
  "yuiop",
  "asdfg",
  "sdfgh",
  "dfghj",
  "fghjk",
  "ghjkl",
  "zxcvb",
  "xcvbn",
  "cvbnm",
  "poiuyt",
  "lkjhgf",
  "mnbvcx",
];

const PLACEHOLDER_JUNK_PATTERN =
  /\b(?:lorem ipsum|dolor sit amet|asdf\w*|qwerty\w*|zxcv\w*)\b/i;

function buildInvalid(reason: RequestValidationReason): InvalidRequestResult {
  return {
    valid: false,
    code: "INVALID_PROJECT_REQUEST",
    reason,
    title: INVALID_PROJECT_REQUEST_TITLE,
    message: INVALID_PROJECT_REQUEST_MESSAGE,
    suggestion: INVALID_PROJECT_REQUEST_SUGGESTION,
  };
}

function isLikelyGibberishToken(token: string): boolean {
  const lower = token.toLowerCase();
  if (lower.length <= 2) return false;
  if (KNOWN_TECH_ACRONYMS.has(lower)) return false;

  // Repeated single character (e.g. "aaaaa", "zzzzz").
  if (/(.)\1{3,}/.test(lower)) return true;

  // Exact common keyboard-mash tokens or 5+ character keyboard-row walks.
  if (lower === "asdf" || lower === "qwerty" || lower === "zxcv" || lower === "xyz") {
    return true;
  }
  for (const seq of KEYBOARD_WALK_SEQUENCES) {
    if (lower.includes(seq)) {
      return true;
    }
  }

  // ASCII alphabetic tokens of length >= 5 with no vowels at all.
  if (/^[a-z]+$/.test(lower) && lower.length >= 5) {
    const vowelCount = (lower.match(/[aeiouy]/g) ?? []).length;
    if (vowelCount === 0) return true;

    const vowelRatio = vowelCount / lower.length;
    const maxConsonantRun = Math.max(
      0,
      ...(lower.match(/[bcdfghjklmnpqrstvwxz]+/g) ?? []).map((m) => m.length),
    );
    if (maxConsonantRun >= 5 && vowelRatio < 0.25) {
      return true;
    }
  }

  return false;
}

function hasExcessiveRepetition(alphaTokens: readonly string[]): boolean {
  if (alphaTokens.length < 2) return false;

  const totalCounts = new Map<string, number>();
  for (const token of alphaTokens) {
    totalCounts.set(token, (totalCounts.get(token) ?? 0) + 1);
  }

  // All words identical (e.g. "hello hello hello", "test test").
  if (totalCounts.size === 1) return true;

  // Meaningful non-stopword repetition (e.g. "the test and test").
  const meaningful = alphaTokens.filter((t) => !STOPWORDS.has(t));
  if (meaningful.length >= 2) {
    const meaningfulCounts = new Map<string, number>();
    for (const token of meaningful) {
      meaningfulCounts.set(token, (meaningfulCounts.get(token) ?? 0) + 1);
    }
    if (meaningfulCounts.size === 1) return true;
  }

  // Extreme single-word spam in longer text (>= 5 words, one word >= 70%).
  if (alphaTokens.length >= 5) {
    let maxCount = 0;
    for (const count of totalCounts.values()) {
      if (count > maxCount) maxCount = count;
    }
    if (maxCount / alphaTokens.length >= 0.7) {
      return true;
    }
  }

  return false;
}

/**
 * Stage 0 lightweight deterministic screening.
 * Rejects only obviously empty, numeric/symbol-only, single-word, pure-spam,
 * or heavily garbled keyboard-mash inputs. Everything else advances to Stage 1
 * semantic intent classification.
 */
export function validateProjectRequest(
  rawInput: string,
): RequestValidationResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return buildInvalid("EMPTY_REQUEST");
  }

  const normalizedLower = trimmed.toLowerCase();
  const alphaTokens = (normalizedLower.match(/[\p{L}]+/gu) ?? []).filter(
    (t) => t.length > 0,
  );

  // Numbers, symbols, punctuation, or emojis only (no alphabetic letters).
  if (alphaTokens.length === 0) {
    return buildInvalid("NUMBERS_OR_SYMBOLS_ONLY");
  }

  // A single isolated word cannot express a project request.
  if (alphaTokens.length < 2) {
    return buildInvalid("INSUFFICIENT_CONTENT");
  }

  // Pure repeated-word spam.
  if (hasExcessiveRepetition(alphaTokens)) {
    return buildInvalid("REPEATED_WORDS");
  }

  const nonStopwordTokens = alphaTokens.filter((t) => !STOPWORDS.has(t));
  const gibberishCount = nonStopwordTokens.filter(isLikelyGibberishToken).length;
  const gibberishRatio =
    nonStopwordTokens.length > 0
      ? gibberishCount / nonStopwordTokens.length
      : 0;

  // Strongly garbled / keyboard-mash input (e.g. "asdfghjkl qwerty 12345 banana xyz").
  if (
    gibberishRatio >= 0.5 ||
    (PLACEHOLDER_JUNK_PATTERN.test(normalizedLower) && nonStopwordTokens.length <= 6 && gibberishCount >= 2)
  ) {
    return buildInvalid("RANDOM_CHARACTERS");
  }

  // Very short or mildly noisy inputs are marked "borderline" so Stage 1 inspects them closely.
  const screening: "clear" | "borderline" =
    nonStopwordTokens.length <= 3 || gibberishCount > 0 ? "borderline" : "clear";

  return { valid: true, screening };
}
