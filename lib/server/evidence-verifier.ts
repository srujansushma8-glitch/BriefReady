import type {
  BriefAnalysis,
  DeliverableItem,
  EditableProjectBrief,
  RequirementItem,
  RequirementStatus,
} from "@/lib/schemas/brief";
import { findExactQuoteMatch } from "@/lib/utils/quote-match";

/**
 * Deterministic evidence verification metadata.
 * Contains counts and reason codes only — never raw client text.
 */
export interface VerificationSummary {
  downgradedRequirements: number;
  downgradedDeliverables: number;
  rejectedQuotes: number;
  negationFlags: number;
  uncertaintyFlags: number;
  conditionalFlags: number;
  contradictionFlags: number;
  inferredYearFlags: number;
  inferredCurrencyFlags: number;
}

export interface VerificationResult {
  analysis: BriefAnalysis;
  summary: VerificationSummary;
}

const CLAUSE_BOUNDARY_REGEX = /[.!?;\n]/;
const YEAR_REGEX = /\b(20\d{2})\b/g;

const NEGATION_PATTERN =
  /\b(?:no|not|never|none|neither|nor|without|don't|dont|doesn't|doesnt|didn't|didnt|won't|wont|can't|cant|cannot|shouldn't|shouldnt|mustn't|mustnt|isn't|isnt|aren't|arent|wasn't|wasnt|weren't|werent|exclude|excluding|excluded|avoid|skip|drop|remove|removed|defer|deferred|postpone|postponed|instead of|rather than|out of scope|not needed|not required|no longer)\b/i;

/**
 * Benign idioms containing "without", "no", or "not" that describe valid
 * functionality, constraints, or phrasing rather than negating a requirement.
 */
const BENIGN_NEGATION_IDIOM_PATTERN =
  /\b(?:without\s+(?:leaving|reloading|refreshing|losing|missing|waiting|delay|delays|hassle|friction|errors?|downtime|manual(?:ly)?|needing to (?:call|email|visit|refresh|reload))|no\s+(?:minimum(?:\s+(?:order|spend|quantity))?|extra\s+(?:costs?|fees?|charges?)|hidden\s+(?:costs?|fees?|charges?)|delays?|downtime|manual\s+(?:entry|tracking|work)|obligation)|not\s+only)\b/gi;

const UNCERTAINTY_PATTERN =
  /\b(?:maybe|perhaps|possibly|probably|hopefully|ideally|might|potentially|tentative(?:ly)?|would be nice|would love to|nice to have|if possible|if budget allows|if time allows|if we can|if needed|not sure|unsure|uncertain|tbd|tba|to be decided|to be confirmed|to be determined|eventually|later on|sometime|somewhere around|roughly|approximately|approx\.?|kind of|sort of|thinking about|considering|exploring|we'll see|well see|up to you|whatever works|something like|or something|i think|we think|i guess|we guess|assuming|pending|possibly later|maybe later|not decided|still deciding|open to|could\s+(?:possibly|maybe|potentially|perhaps|later|add|include)|we\s+could\s+(?:add|include|also|later|maybe|possibly|consider|try))\b|\baround\s+(?:₹|\$|€|£|rs\.?\s*|inr\s*|usd\s*)?\d/i;

const BUDGET_CONTEXT_PATTERN =
  /\b(?:budget|cost|costs|price|pricing|spend|funding|estimate|inr|usd|eur|gbp|rs\.?)\b|₹|\$|€|£/i;

const BUDGET_RANGE_PATTERN =
  /(?:₹|\$|€|£|rs\.?\s*|inr\s*|usd\s*|eur\s*|gbp\s*)?\d[\d,.]*\s*[kKmMlL]?\s*(?:[-–—]|\bto\b)\s*(?:₹|\$|€|£|rs\.?\s*|inr\s*|usd\s*|eur\s*|gbp\s*)?\d[\d,.]*\s*[kKmMlL]?/i;

const CONDITIONAL_PATTERN =
  /\b(?:if possible|if needed|if required|if budget allows|if time allows|unless|depending on|subject to|provided that|in case|in the future|down the road|someday|post[- ]launch|next\s+(?:version|release|phase)|future\s+(?:phase|release|version|update|updates|enhancement|enhancements|roadmap|iteration)|phase\s*(?:2|two|ii)|later phase|version\s*2|v2\b)\b/i;

const CONTRAST_BOUNDARY_REGEX = /\b(?:but|however|although|though)\b/i;

const ROLE_TOKENS_PATTERN =
  /\b(?:admins?|administrators?|staff|faculty|teachers?|professors?|doctors?|physicians?|nurses?|riders?|drivers?|couriers?|delivery partners?|students?|patients?|customers?|buyers?|sellers?|vendors?|merchants?|managers?|operators?|employees?|owners?)\b/gi;

const CONTRADICTION_PAIRS: ReadonlyArray<{
  label: string;
  affirmative: RegExp;
  negative: RegExp;
  roleScoped?: boolean;
}> = [
  {
    label: "login / user accounts",
    affirmative:
      /\b(?:user login|customer login|student login|member login|account login|sign[- ]in|user accounts?|user dashboard|personal dashboard|saved history|saved orders?|authenticated)\b/i,
    negative:
      /\b(?:no login|without login|no sign[- ]in|without sign[- ]in|no user accounts?|without user accounts?|no accounts?|guest[- ]only|anonymous only|no authentication|without authentication)\b/i,
  },
  {
    label: "backend / dynamic data",
    affirmative:
      /\b(?:online ordering|database|admin panel|user dashboard|real[- ]time|live inventory|dynamic content|cms)\b/i,
    negative:
      /\b(?:static only|purely static|no backend|without (?:a )?backend|no database|without (?:a )?database|no server)\b/i,
  },
  {
    label: "payment / pricing model",
    affirmative:
      /\b(?:paid subscription|monthly fee|charge users|stripe|razorpay|paypal|online payment|pay online|paid plan)\b/i,
    negative:
      /\b(?:completely free|free forever|no payments?|without payments?|no monetization|no charge|free to use)\b/i,
  },
  {
    label: "mobile vs. web-only platform",
    affirmative:
      /\b(?:web portal|web app|desktop web|browser[- ]based|website)\b/i,
    negative:
      /\b(?:mobile[- ]only|no website|without (?:a )?website|app[- ]only)\b/i,
    roleScoped: true,
  },
];

const STRONG_VAGUE_DESIGN_PATTERN =
  /\b(?:modern|sleek|stunning|beautiful|eye-catching|eye catching|pop|wow|wow factor|polished|premium look|minimalist|professional|intuitive|user-friendly|user friendly|seamless|engaging|catchy|appealing|attractive|aesthetic|vibe)\b/i;

const CONTEXTUAL_VAGUE_DESIGN_PATTERN =
  /\b(?:(?:clean|fresh|nice|pretty|cool|amazing|awesome)(?:\s*(?:,|and)\s*\w+)?\s+(?:design|look|feel|layout|interface|ui|ux|theme|style|aesthetic|visuals?|branding|appearance|homepage|website|web site)|(?:design|look|feel|layout|interface|ui|ux|theme|style|aesthetic|visuals?|appearance)\s+(?:is|looks?|feels?|should be|must be|with a)?\s*(?:clean|fresh|nice|pretty|cool|amazing|awesome))\b/i;

const DESIGN_CATEGORY_OR_TITLE_PATTERN =
  /\b(?:design|visual|look|feel|style|aesthetic|ui|ux|branding|appearance|theme|layout style)\b/i;

const CONCRETE_SPEC_PATTERN =
  /\b(?:figma|brand guideline|brand guide|style guide|design system|color palette|hex|font|typography|wireframe|mockup|wcag|contrast|responsive|breakpoint|dark mode|light mode|https?:\/\/)\b/i;

const TIMELINE_CONTEXT_PATTERN =
  /\b(?:deadline|launch|due|timeline|release|deliver|delivery|go live|go-live|target date|schedule|milestone|ready by|complete by|finish by|month|quarter|q[1-4]|january|february|march|april|may|june|july|august|september|october|november|december)\b/i;

const DATE_WITHOUT_YEAR_PATTERN =
  /(?:\b\d{1,2}(?:st|nd|rd|th)?\s+(?:of\s+)?(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b|\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?\b)/i;

const EXPLICIT_YEAR_IN_TEXT_PATTERN = /\b20\d{2}\b|\b(?:this year|next year)\b/i;

/**
 * Matches requirements/deliverables asserting online payment gateway integration.
 */
const PAYMENT_GATEWAY_CLAIM_PATTERN =
  /\b(?:payment gateway|payment processor|payment integration|payment processing|online payment|accept payments? online|pay online|stripe|razorpay|paypal|square|adyen|braintree|paytm|phonepe|cashfree|instamojo|ccavenue|card checkout|credit card processing|debit card processing|upi integration|upi payment|net ?banking)\b/i;

/**
 * Matches explicit client statements requesting payment gateway / online payment.
 * Note: "online ordering" or "place orders online" intentionally does NOT match.
 */
const EXPLICIT_PAYMENT_REQUEST_PATTERN =
  /\b(?:stripe|paypal|square|razorpay|adyen|braintree|paytm|phonepe|cashfree|instamojo|ccavenue|apple pay|google pay|credit card|debit card|card payment|online payment|pay online|payment gateway|payment processor|upi|net ?banking|checkout payment|accept payments?|collect payments?|take payments?)\b/i;

/**
 * Checks whether `quote` appears as an exact, non-empty verbatim substring
 * in `originalRequest`. Leading/trailing whitespace added by the model is
 * trimmed before matching; pure casing differences return the exact original
 * slice from `originalRequest`. Ellipsis-spliced or paraphrased quotes are rejected.
 */
export function findExactQuote(
  originalRequest: string,
  quote: string | null,
): string | null {
  return findExactQuoteMatch(originalRequest, quote)?.quote ?? null;
}

/**
 * Returns the exact verbatim slice and character offsets (`start`, `end`) for
 * a verified quote inside `originalRequest`, or `null` if unmatched.
 */
export function findQuotePosition(
  originalRequest: string,
  quote: string | null,
) {
  return findExactQuoteMatch(originalRequest, quote);
}

const ELLIPSIS_PATTERN = /\.{3}|…/;
const TITLE_STOPWORDS = new Set([
  "a",
  "an",
  "the",
  "and",
  "or",
  "to",
  "for",
  "of",
  "in",
  "on",
  "with",
  "ability",
  "allow",
  "enable",
  "feature",
  "module",
  "functionality",
  "capability",
]);

const SHORT_MEANINGFUL_TOKENS = new Set([
  "sms",
  "otp",
  "api",
  "pdf",
  "csv",
  "ui",
  "ux",
  "sso",
  "2fa",
  "mfa",
  "kyc",
  "ios",
  "erp",
  "crm",
  "lms",
  "pos",
  "iot",
  "ai",
  "ml",
]);

function extractClauseCandidates(originalRequest: string): string[] {
  const candidates: string[] = [];
  const sentences = originalRequest.split(/[.!?\n]+/);

  for (const rawSentence of sentences) {
    const trimmedSentence = rawSentence.trim().replace(/^[,;:\s]+|[,;:\s]+$/g, "");
    if (trimmedSentence.length < 4) continue;

    // Include coordinated sub-clauses first (more precise evidence spans), then full sentence.
    const subClauses = trimmedSentence
      .split(/[;]|,\s+|\s+(?:and|as well as)\s+/i)
      .map((s) =>
        s
          .trim()
          .replace(/^[,;:\s]+|[,;:\s]+$/g, "")
          .replace(/^(?:and|or)\s+/i, ""),
      )
      .filter((s) => s.length >= 4);

    if (subClauses.length > 1) {
      for (const clause of subClauses) {
        if (originalRequest.includes(clause)) {
          candidates.push(clause);
        }
      }
    }

    if (originalRequest.includes(trimmedSentence)) {
      candidates.push(trimmedSentence);
    }
  }

  return candidates;
}

function stemToken(token: string): string {
  const lower = token.toLowerCase();
  if (lower.length < 5 || SHORT_MEANINGFUL_TOKENS.has(lower)) return lower;

  // Normalize "-ification(s)" / "-ifying" / "-ified" / "-ify" to a shared root
  // (e.g. "notifications" and "notify" both normalize to "notif").
  const ifyMatch = lower.match(/^(.{3,}?)(?:ifications?|ifying|ified|ify)$/);
  if (ifyMatch) {
    return `${ifyMatch[1]}if`;
  }

  let stemmed = lower.replace(
    /(?:ations?|itions?|ments?|ables?|ibles?|ings?|ized|ised|ated|ies|ers?|ors?|ed|es|s)$/i,
    (suffix) => {
      const rootLen = lower.length - suffix.length;
      return rootLen >= 4 ? "" : suffix;
    },
  );
  // Normalize silent trailing 'e' so e.g. "archive" matches "archiving", "manage" matches "managing".
  if (stemmed.length >= 5 && stemmed.endsWith("e")) {
    stemmed = stemmed.slice(0, -1);
  }
  return stemmed;
}

function clauseContainsTitleToken(lowerCandidate: string, token: string): boolean {
  // Short critical acronyms/channels (sms, email, otp, api, etc.) require exact whole-word match.
  const exactChannels = new Set(["email", "emails", "whatsapp", "push", "slack", "stripe", "razorpay", "paypal"]);
  if (SHORT_MEANINGFUL_TOKENS.has(token) || exactChannels.has(token)) {
    const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`\\b${escaped}\\b`, "i").test(lowerCandidate);
  }

  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (new RegExp(`\\b${escaped}\\b`, "i").test(lowerCandidate)) {
    return true;
  }

  // Conservative morphological match (e.g. "notification" <-> "notify", "booking" <-> "book", "ordering" <-> "order").
  const titleStem = stemToken(token);
  if (titleStem.length < 4) return false;
  const candidateWords = lowerCandidate.split(/[^a-z0-9]+/).filter((w) => w.length >= 4);
  return candidateWords.some((word) => stemToken(word) === titleStem);
}

const CURRENCY_AMOUNT_PATTERN =
  /(?:₹|\$|€|£|\brs\.?\s*|\binr\s*|\busd\s*|\beur\s*|\bgbp\s*)\s*(\d[\d,]*(?:\.\d{1,2})?)\s*([kKmM])?\b/gi;

function extractNormalizedCurrencyAmounts(text: string): string[] {
  const amounts = new Set<string>();
  const re = new RegExp(CURRENCY_AMOUNT_PATTERN.source, "gi");
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    const num = (match[1] ?? "").replace(/,/g, "");
    const suffix = (match[2] ?? "").toLowerCase();
    if (num) amounts.add(`${num}${suffix}`);
  }
  return Array.from(amounts);
}

function findInferredCurrencyAmounts(
  originalRequest: string,
  candidateText: string,
): string[] {
  const allowed = new Set(extractNormalizedCurrencyAmounts(originalRequest));
  const candidate = extractNormalizedCurrencyAmounts(candidateText);
  return candidate.filter((amt) => !allowed.has(amt));
}

function scrubInferredCurrencyAmounts(
  text: string,
  originalRequest: string,
): { text: string; flaggedCount: number } {
  const allowed = new Set(extractNormalizedCurrencyAmounts(originalRequest));
  let flaggedCount = 0;
  const placeholder =
    allowed.size === 0 ? "[budget not specified]" : "[amount not verified]";
  const re = new RegExp(CURRENCY_AMOUNT_PATTERN.source, "gi");
  const updated = text.replace(re, (match, numPart: string, suffixPart?: string) => {
    const normalized = `${(numPart ?? "").replace(/,/g, "")}${(suffixPart ?? "").toLowerCase()}`;
    if (!normalized || allowed.has(normalized)) return match;
    flaggedCount += 1;
    return placeholder;
  });
  return { text: updated, flaggedCount };
}

const DESIGN_PREFERENCE_FRAMING_PATTERN = /\bpreferences?\b/i;

function isStandaloneVagueDesign(
  category: string,
  title: string,
  quote: string,
  flags: QuoteContextFlags,
): boolean {
  if (!flags.isVagueDesignOnly) return false;
  // Explicitly framed preferences (e.g. "Design Preference: simple and clean interface")
  // stay Confirmed when backed by an exact non-negated, non-hedged verbatim quote.
  if (
    DESIGN_PREFERENCE_FRAMING_PATTERN.test(`${category} ${title}`) &&
    !flags.hasNegation &&
    !flags.hasUncertainty &&
    !flags.hasConditional
  ) {
    return false;
  }
  return (
    DESIGN_CATEGORY_OR_TITLE_PATTERN.test(`${category} ${title}`) ||
    quote.trim().split(/\s+/).length <= 3
  );
}
function extractTitleContentTokens(title: string): string[] {
  return title
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(
      (token) =>
        token.length > 0 &&
        !TITLE_STOPWORDS.has(token) &&
        (token.length >= 4 || SHORT_MEANINGFUL_TOKENS.has(token)),
    );
}

/**
 * Extracts the shortest contiguous verbatim span from a sentence that covers
 * all matched title content tokens (e.g. `"manage products and orders"` for
 * `"Manage orders"` in `"The admin should be able to manage products and orders."`),
 * while preserving exact substring validity (`originalRequest.includes(span) === true`).
 */
function findMinimalCoordinatedSpan(
  sentence: string,
  contentTokens: readonly string[],
): string | null {
  const tokenRegex = /[a-z0-9]+/gi;
  const wordPositions: Array<{ word: string; start: number; end: number }> = [];
  let m: RegExpExecArray | null;
  while ((m = tokenRegex.exec(sentence)) !== null) {
    wordPositions.push({
      word: m[0].toLowerCase(),
      start: m.index,
      end: m.index + m[0].length,
    });
  }

  const matchedStarts: number[] = [];
  const matchedEnds: number[] = [];

  for (const token of contentTokens) {
    let found = false;
    for (const wp of wordPositions) {
      if (clauseContainsTitleToken(wp.word, token)) {
        matchedStarts.push(wp.start);
        matchedEnds.push(wp.end);
        found = true;
        break;
      }
    }
    if (!found) return null;
  }

  if (matchedStarts.length === 0) return null;
  const start = Math.min(...matchedStarts);
  const end = Math.max(...matchedEnds);
  // Reject spans that cross far beyond a single coordinated verb phrase (> 80 chars).
  if (end - start > 80) return null;
  return sentence.slice(start, end);
}

/**
 * Detects whether a specific target token inside a coordinated span is locally
 * negated (e.g. `"manage products, not orders"` negates `"orders"`, not `"products"`).
 */
function hasTokenSpecificNegation(
  originalRequest: string,
  span: string,
  itemTitle: string,
): boolean {
  const spanIdx = originalRequest.indexOf(span);
  if (spanIdx < 0) return false;
  const tokens = extractTitleContentTokens(itemTitle);
  if (tokens.length === 0) return false;

  const targetToken = tokens[tokens.length - 1];
  const tokenRegex = /[a-z0-9]+/gi;
  let m: RegExpExecArray | null;
  while ((m = tokenRegex.exec(span)) !== null) {
    if (!clauseContainsTitleToken(m[0].toLowerCase(), targetToken)) continue;
    const beforeInSpan = span.slice(0, m.index);
    const localSeg = beforeInSpan.split(/[,;]/).pop() ?? "";
    if (localSeg.trim().length > 0 && hasNegationInText(localSeg)) {
      return true;
    }
  }
  return false;
}

/**
 * Safely recovers an exact verbatim phrase or sentence from `originalRequest`
 * when the model omitted `sourceQuote` (null), spliced a coordinated list
 * with an ellipsis, or dropped intervening nouns in a coordinated verb phrase
 * (e.g. `"manage orders"` from `"manage products and orders"`).
 *
 * Always returns an exact contiguous substring from `originalRequest`.
 * Never fabricates words or accepts quotes containing ungrounded tokens.
 */
function recoverVerbatimTitleQuote(
  originalRequest: string,
  itemTitle: string,
  rawQuote: string | null,
): string | null {
  const hasNonEllipsisQuote =
    rawQuote !== null &&
    rawQuote.trim().length > 0 &&
    !ELLIPSIS_PATTERN.test(rawQuote);

  // If the model provided a non-ellipsis quote that failed exact matching,
  // allow coordinated-verb recovery ONLY when every single content token of BOTH
  // the quote and the title literally exists inside the SAME single coordinated
  // sentence clause (never allowing fabricated/paraphrased words).
  if (hasNonEllipsisQuote) {
    const rawQuoteTokens = extractTitleContentTokens(rawQuote);
    const titleTokens = extractTitleContentTokens(itemTitle);
    const requiredTokens = Array.from(
      new Set([...rawQuoteTokens, ...titleTokens]),
    );
    if (
      rawQuoteTokens.length === 0 ||
      rawQuoteTokens.length > 4 ||
      requiredTokens.length < 2
    ) {
      return null;
    }

    const sentences = originalRequest.split(/[.!?\n]+/);
    for (const rawSentence of sentences) {
      const sentence = rawSentence.trim();
      if (!sentence || !originalRequest.includes(sentence)) continue;
      // Must be a genuine coordination sentence (contains "and"/"or"/",").
      if (!/\b(?:and|or)\b|,/i.test(sentence)) continue;
      const lowerSentence = sentence.toLowerCase();
      const allQuoteTokensInSentence = rawQuoteTokens.every((t) =>
        clauseContainsTitleToken(lowerSentence, t),
      );
      if (!allQuoteTokensInSentence) continue;
      const span = findMinimalCoordinatedSpan(sentence, rawQuoteTokens);
      if (span && originalRequest.includes(span)) {
        return span;
      }
    }
    return null;
  }

  // 1. If the model spliced with an ellipsis, try exact verbatim match on the last non-empty segment first.
  if (rawQuote && ELLIPSIS_PATTERN.test(rawQuote)) {
    const segments = rawQuote
      .split(ELLIPSIS_PATTERN)
      .map((s) => s.trim().replace(/^[,;:\s]+|[,;:\s.]+$/g, ""))
      .filter((s) => s.length >= 4);
    for (let i = segments.length - 1; i >= 0; i -= 1) {
      const segMatch = findExactQuote(originalRequest, segments[i]);
      if (segMatch) {
        const titleWords = extractTitleContentTokens(itemTitle);
        if (
          titleWords.length === 0 ||
          titleWords.some((w) => segMatch.toLowerCase().includes(w))
        ) {
          return segMatch;
        }
      }
    }
  }

  const cleanedTitle = itemTitle
    .trim()
    .replace(/^(?:ability to|allow (?:users|customers|students|patients) to|users can|customers can|students can)\s+/i, "")
    .replace(/\s+(?:feature|module|functionality|capability)$/i, "")
    .trim();

  // 2. Exact consecutive 2+ word title match inside originalRequest.
  const words = cleanedTitle.split(/\s+/).filter((w) => w.length > 0);
  if (words.length >= 2) {
    const exactPhraseMatch = findExactQuote(originalRequest, cleanedTitle);
    if (exactPhraseMatch) {
      return exactPhraseMatch;
    }
  }

  // 3. Strict whole-word clause/sentence containment: EVERY meaningful title token
  //    must literally appear in the same verbatim clause or sentence.
  const contentTokens = extractTitleContentTokens(cleanedTitle);
  if (contentTokens.length === 0) return null;

  // Reject single short generic tokens to avoid over-broad matching.
  if (
    contentTokens.length === 1 &&
    !SHORT_MEANINGFUL_TOKENS.has(contentTokens[0]) &&
    contentTokens[0].length < 8
  ) {
    return null;
  }

  const candidates = extractClauseCandidates(originalRequest);
  for (const candidate of candidates) {
    const lowerCandidate = candidate.toLowerCase();
    const allTokensPresent = contentTokens.every((token) =>
      clauseContainsTitleToken(lowerCandidate, token),
    );
    if (allTokensPresent) {
      // Prefer the minimal exact coordinated span when available (e.g.
      // "manage products and orders" rather than the full sentence).
      if (contentTokens.length >= 2 && /\b(?:and|or)\b|,/i.test(candidate)) {
        const minimal = findMinimalCoordinatedSpan(candidate, contentTokens);
        if (minimal && originalRequest.includes(minimal)) {
          return minimal;
        }
      }
      return candidate;
    }
  }

  return null;
}

const AUDIENCE_ROLE_GROUPS: ReadonlyArray<{
  label: string;
  claimPattern: RegExp;
  explicitPattern: RegExp;
  /** Feature-modifier usage (e.g. "admin dashboard", "staff portal") that implies a role rather than stating it as target audience. */
  modifierOnlyPattern: RegExp;
}> = [
  {
    label: "administrators",
    claimPattern: /\b(?:administrators?|admins?)\b/i,
    explicitPattern: /\b(?:administrators?|admins?)\b/gi,
    modifierOnlyPattern:
      /^(?:dashboard|panel|portal|interface|view|page|console|area|section|controls?|tools?|settings?|screen)$/i,
  },
  {
    label: "staff",
    claimPattern: /\bstaff\b/i,
    explicitPattern: /\bstaff\b/gi,
    modifierOnlyPattern:
      /^(?:dashboard|panel|portal|interface|view|page|console|area|section)$/i,
  },
  {
    label: "faculty",
    claimPattern: /\b(?:faculty|teachers?|professors?|instructors?)\b/i,
    explicitPattern: /\b(?:faculty|teachers?|professors?|instructors?)\b/gi,
    modifierOnlyPattern: /^(?:dashboard|panel|portal|interface|view|page)$/i,
  },
  {
    label: "moderators",
    claimPattern: /\bmoderators?\b/i,
    explicitPattern: /\bmoderators?\b/gi,
    modifierOnlyPattern: /^(?:dashboard|panel|portal|view|queue|tools?)$/i,
  },
  {
    label: "operators",
    claimPattern: /\boperators?\b/i,
    explicitPattern: /\boperators?\b/gi,
    modifierOnlyPattern: /^(?:dashboard|panel|portal|view|console)$/i,
  },
  {
    label: "parents",
    claimPattern: /\bparents?\b/i,
    explicitPattern: /\bparents?\b/gi,
    modifierOnlyPattern: /^(?:portal|dashboard|view)$/i,
  },
  {
    label: "alumni",
    claimPattern: /\balumni\b/i,
    explicitPattern: /\balumni\b/gi,
    modifierOnlyPattern: /^(?:portal|directory|page)$/i,
  },
  {
    label: "delivery partners",
    claimPattern: /\b(?:delivery partners?|riders?|couriers?|drivers?)\b/i,
    explicitPattern: /\b(?:delivery partners?|riders?|couriers?|drivers?)\b/gi,
    modifierOnlyPattern: /^(?:app|portal|dashboard|view)$/i,
  },
];

function isRoleExplicitlyStatedAsAudience(
  originalRequest: string,
  explicitPattern: RegExp,
  modifierOnlyPattern: RegExp,
): boolean {
  const re = new RegExp(explicitPattern.source, "gi");
  let match: RegExpExecArray | null;
  while ((match = re.exec(originalRequest)) !== null) {
    const after = originalRequest.slice(match.index + match[0].length, match.index + match[0].length + 24);
    const nextWord = after.match(/^\s+([a-zA-Z]+)/)?.[1] ?? "";
    if (!nextWord || !modifierOnlyPattern.test(nextWord)) {
      return true;
    }
  }
  return false;
}

const EXPLICIT_CUSTOMER_AUDIENCE_GROUPS: ReadonlyArray<{
  label: string;
  pattern: RegExp;
}> = [
  { label: "customers", pattern: /\bcustomers?\b/i },
  { label: "students", pattern: /\bstudents?\b/i },
  { label: "patients", pattern: /\bpatients?\b/i },
  { label: "doctors", pattern: /\b(?:doctors?|physicians?)\b/i },
  { label: "employees", pattern: /\bemployees?\b/i },
  { label: "members", pattern: /\bmembers?\b/i },
  { label: "shoppers", pattern: /\bshoppers?\b/i },
  { label: "buyers", pattern: /\bbuyers?\b/i },
  { label: "sellers", pattern: /\bsellers?\b/i },
  { label: "vendors", pattern: /\bvendors?\b/i },
  { label: "clients", pattern: /\bclients?\b/i },
  { label: "users", pattern: /\busers?\b/i },
  { label: "visitors", pattern: /\bvisitors?\b/i },
];

/**
 * Separates explicitly stated target audiences from inferred operational roles
 * (e.g. when the model writes "Customers and administrators" solely because an
 * "admin dashboard" was requested).
 */
export function verifyTargetAudience(
  targetAudience: string,
  originalRequest: string,
): string {
  const trimmed = targetAudience.trim();
  if (!trimmed || /^not specified/i.test(trimmed)) return targetAudience;

  const inferredRoles: string[] = [];
  for (const role of AUDIENCE_ROLE_GROUPS) {
    if (!role.claimPattern.test(trimmed)) continue;
    const isExplicit = isRoleExplicitlyStatedAsAudience(
      originalRequest,
      role.explicitPattern,
      role.modifierOnlyPattern,
    );
    if (!isExplicit) {
      inferredRoles.push(role.label);
    }
  }

  if (inferredRoles.length === 0) return targetAudience;

  const explicitFound: string[] = [];
  for (const group of EXPLICIT_CUSTOMER_AUDIENCE_GROUPS) {
    if (group.pattern.test(trimmed) && group.pattern.test(originalRequest)) {
      explicitFound.push(group.label);
    }
  }
  for (const role of AUDIENCE_ROLE_GROUPS) {
    if (
      role.claimPattern.test(trimmed) &&
      !inferredRoles.includes(role.label)
    ) {
      explicitFound.push(role.label);
    }
  }

  const formatList = (items: string[]): string => {
    const cap = items.map((s) => s[0].toUpperCase() + s.slice(1));
    if (cap.length === 1) return cap[0];
    if (cap.length === 2) return `${cap[0]} and ${cap[1]}`;
    return `${cap.slice(0, -1).join(", ")}, and ${cap[cap.length - 1]}`;
  };

  const inferredNote = `Inferred operational role${inferredRoles.length === 1 ? "" : "s"} not explicitly stated as target audience: ${inferredRoles.join(", ")}.`;
  if (explicitFound.length > 0) {
    return `${formatList(explicitFound)} (explicitly stated). ${inferredNote}`;
  }
  return `Not explicitly specified in the client request. ${inferredNote}`;
}

/**
 * Finds all starting indices of `needle` inside `haystack`.
 */
function findAllOccurrences(haystack: string, needle: string): number[] {
  const indices: number[] = [];
  let fromIndex = 0;
  while (fromIndex <= haystack.length - needle.length) {
    const idx = haystack.indexOf(needle, fromIndex);
    if (idx === -1) break;
    indices.push(idx);
    fromIndex = idx + Math.max(1, needle.length);
  }
  return indices;
}

/**
 * Extracts the surrounding clause (bounded by sentence punctuation)
 * around a specific match index in `originalRequest`.
 */
function extractLocalWindow(
  originalRequest: string,
  matchStart: number,
  matchLength: number,
  maxBefore = 60,
  maxAfter = 45,
): { before: string; after: string } {
  const rawBefore = originalRequest.slice(
    Math.max(0, matchStart - maxBefore),
    matchStart,
  );
  // Keep only text after the nearest clause boundary so previous sentences do not bleed in.
  let lastBoundary = -1;
  for (let i = rawBefore.length - 1; i >= 0; i--) {
    if (CLAUSE_BOUNDARY_REGEX.test(rawBefore[i])) {
      lastBoundary = i;
      break;
    }
  }
  const before = lastBoundary >= 0 ? rawBefore.slice(lastBoundary + 1) : rawBefore;

  const rawAfter = originalRequest.slice(
    matchStart + matchLength,
    Math.min(originalRequest.length, matchStart + matchLength + maxAfter),
  );
  const nextBoundary = rawAfter.search(CLAUSE_BOUNDARY_REGEX);
  const after = nextBoundary >= 0 ? rawAfter.slice(0, nextBoundary) : rawAfter;

  return { before, after };
}

function hasNegationInText(text: string): boolean {
  const scrubbed = text.replace(BENIGN_NEGATION_IDIOM_PATTERN, " ");
  return NEGATION_PATTERN.test(scrubbed);
}

/**
 * Finds a subjective visual-design term only when it genuinely refers to
 * visual appearance or UX (avoiding false positives on domain words such as
 * "fresh cakes" or "clean water monitoring").
 */
export function findVagueDesignMatch(text: string): string | null {
  const strong = text.match(STRONG_VAGUE_DESIGN_PATTERN);
  if (strong) return strong[0];
  const contextual = text.match(CONTEXTUAL_VAGUE_DESIGN_PATTERN);
  if (contextual) return contextual[0];
  return null;
}

function getLocalClauseBefore(before: string): string {
  const contrastSplit = before.split(CONTRAST_BOUNDARY_REGEX);
  return contrastSplit[contrastSplit.length - 1] ?? before;
}

/**
 * Returns true if `originalRequest` contains at least one non-negated mention
 * of an explicit payment request or payment gateway. Contrast clauses such as
 * "We do not want PayPal, but we want Razorpay" properly evaluate each mention.
 */
export function hasAffirmativePaymentRequest(
  originalRequest: string,
): boolean {
  const globalPattern = new RegExp(
    EXPLICIT_PAYMENT_REQUEST_PATTERN.source,
    "gi",
  );
  let match: RegExpExecArray | null;
  while ((match = globalPattern.exec(originalRequest)) !== null) {
    const { before } = extractLocalWindow(
      originalRequest,
      match.index,
      match[0].length,
      60,
      0,
    );
    const localBefore = getLocalClauseBefore(before);
    if (!hasNegationInText(localBefore + match[0])) {
      return true;
    }
  }
  return false;
}

function isApproximateBudgetRange(text: string): boolean {
  return BUDGET_CONTEXT_PATTERN.test(text) && BUDGET_RANGE_PATTERN.test(text);
}

function extractNormalizedRoles(text: string): Set<string> {
  const roles = new Set<string>();
  const matches = text.toLowerCase().match(ROLE_TOKENS_PATTERN) ?? [];
  for (const raw of matches) {
    const singular = raw.replace(/s$/, "");
    if (singular === "administrator") roles.add("admin");
    else if (singular === "delivery partner" || singular === "courier") {
      roles.add("driver");
    } else if (singular === "rider") roles.add("driver");
    else if (singular === "physician") roles.add("doctor");
    else if (singular === "professor" || singular === "faculty") {
      roles.add("teacher");
    } else if (singular === "buyer") roles.add("customer");
    else if (singular === "merchant") roles.add("vendor");
    else roles.add(singular);
  }
  return roles;
}

function areDisjointRoleScopes(textA: string, textB: string): boolean {
  const rolesA = extractNormalizedRoles(textA);
  const rolesB = extractNormalizedRoles(textB);
  if (rolesA.size === 0 || rolesB.size === 0) return false;
  for (const role of rolesA) {
    if (rolesB.has(role)) return false;
  }
  return true;
}

export interface QuoteContextFlags {
  hasNegation: boolean;
  hasUncertainty: boolean;
  hasConditional: boolean;
  isVagueDesignOnly: boolean;
}

/**
 * Evaluates negation, uncertainty, conditional, and vague-design signals in
 * the quote and its immediate local clause. If a quote appears multiple times,
 * a flag is raised only if ALL occurrences carry that signal (so a later
 * positive confirmation isn't falsely rejected by an earlier mention).
 */
export function inspectQuoteContext(
  originalRequest: string,
  verifiedQuote: string,
): QuoteContextFlags {
  const occurrences = findAllOccurrences(originalRequest, verifiedQuote);

  // Check quote itself first.
  const quoteHasNegation = hasNegationInText(verifiedQuote);
  const quoteHasUncertainty = UNCERTAINTY_PATTERN.test(verifiedQuote);
  const quoteHasConditional = CONDITIONAL_PATTERN.test(verifiedQuote);

  let hasNegation = quoteHasNegation;
  let hasUncertainty = quoteHasUncertainty;
  let hasConditional = quoteHasConditional;

  if (!hasNegation && occurrences.length > 0) {
    hasNegation = occurrences.every((idx) => {
      const { before } = extractLocalWindow(
        originalRequest,
        idx,
        verifiedQuote.length,
        55,
        0,
      );
      const localBefore = getLocalClauseBefore(before);
      return (
        hasNegationInText(localBefore) ||
        hasNegationInText(localBefore + verifiedQuote)
      );
    });
  }

  const HEDGE_BOUNDARY_AFTER_REGEX =
    /\b(?:but|however|although|though)\b|\b(?:and|or)\s+(?:maybe|perhaps|possibly|might|probably|ideally|we\s+could|could\s+later|if\s+possible|if\s+budget\s+allows)\b/i;

  if (!hasUncertainty && occurrences.length > 0) {
    hasUncertainty = occurrences.every((idx) => {
      const { before, after } = extractLocalWindow(
        originalRequest,
        idx,
        verifiedQuote.length,
        55,
        45,
      );
      const localBefore = getLocalClauseBefore(before);
      const contrastAfterIdx = after.search(HEDGE_BOUNDARY_AFTER_REGEX);
      const localAfter =
        contrastAfterIdx >= 0 ? after.slice(0, contrastAfterIdx) : after;
      return UNCERTAINTY_PATTERN.test(localBefore + verifiedQuote + localAfter);
    });
  }

  if (!hasConditional && occurrences.length > 0) {
    hasConditional = occurrences.every((idx) => {
      const { before, after } = extractLocalWindow(
        originalRequest,
        idx,
        verifiedQuote.length,
        55,
        45,
      );
      const localBefore = getLocalClauseBefore(before);
      const contrastAfterIdx = after.search(HEDGE_BOUNDARY_AFTER_REGEX);
      const localAfter =
        contrastAfterIdx >= 0 ? after.slice(0, contrastAfterIdx) : after;
      return CONDITIONAL_PATTERN.test(localBefore + verifiedQuote + localAfter);
    });
  }

  const isVagueDesignOnly =
    findVagueDesignMatch(verifiedQuote) !== null &&
    !CONCRETE_SPEC_PATTERN.test(verifiedQuote);

  return {
    hasNegation,
    hasUncertainty,
    hasConditional,
    isVagueDesignOnly,
  };
}

/**
 * Sentence- and subject-aware wrapper around `inspectQuoteContext` for cases
 * where a verified quote spans multiple sentences (for example:
 * `"pay online using UPI and debit or credit cards. Cash on delivery is not required."`).
 *
 * Negation/uncertainty in an unrelated sentence does NOT downgrade a positive
 * proposition whose own matching sentence is clean, affirmative, and unambiguous.
 * Single-sentence quotes always run the strict `inspectQuoteContext` check unchanged.
 */
export function inspectSentenceScopedContext(
  sourceText: string,
  verifiedQuote: string,
  subjectText: string,
): QuoteContextFlags {
  const sentences = verifiedQuote
    .split(/[.!?;\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 4);

  const INTRA_SENTENCE_CONTRAST_SPLIT =
    /(?:,\s*|\s+—\s+|\s+-\s+)(?=(?:not|no|without|rather than|instead of|but not|and not)\b)|\s+(?=(?:rather than|instead of)\b)/i;

  const segments =
    sentences.length >= 2
      ? sentences
      : verifiedQuote
          .split(INTRA_SENTENCE_CONTRAST_SPLIT)
          .map((s) => s.trim().replace(/^[,;:\s]+|[,;:\s]+$/g, ""))
          .filter((s) => s.length >= 4);

  if (segments.length < 2) {
    return inspectQuoteContext(sourceText, verifiedQuote);
  }

  const subjectTokens = extractTitleContentTokens(subjectText).filter(
    (t) =>
      t !== "notes" &&
      t !== "summary" &&
      t !== "executive" &&
      t !== "constraints" &&
      t !== "technical" &&
      t !== "scope" &&
      t !== "target" &&
      t !== "audience" &&
      t !== "update" &&
      t !== "confirm" &&
      t !== "confirmation",
  );

  if (subjectTokens.length === 0) {
    return inspectQuoteContext(sourceText, verifiedQuote);
  }

  const scored = segments
    .map((sentence) => {
      const lower = sentence.toLowerCase();
      let score = 0;
      for (const token of subjectTokens) {
        if (clauseContainsTitleToken(lower, token)) score += 1;
      }
      return { sentence, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  if (scored.length === 0) {
    return inspectQuoteContext(sourceText, verifiedQuote);
  }

  const topScore = scored[0].score;
  const relevantSentences = scored
    .filter((entry) => entry.score === topScore)
    .map((entry) => entry.sentence);

  let hasNegation = false;
  let hasUncertainty = false;
  let hasConditional = false;
  let isVagueDesignOnly = true;

  for (const relSentence of relevantSentences) {
    const flags =
      sentences.length >= 2
        ? inspectQuoteContext(sourceText, relSentence)
        : {
            hasNegation: hasNegationInText(relSentence),
            hasUncertainty: UNCERTAINTY_PATTERN.test(relSentence),
            hasConditional: CONDITIONAL_PATTERN.test(relSentence),
            isVagueDesignOnly:
              findVagueDesignMatch(relSentence) !== null &&
              !CONCRETE_SPEC_PATTERN.test(relSentence),
          };
    hasNegation = hasNegation || flags.hasNegation;
    hasUncertainty = hasUncertainty || flags.hasUncertainty;
    hasConditional = hasConditional || flags.hasConditional;
    isVagueDesignOnly = isVagueDesignOnly && flags.isVagueDesignOnly;
  }

  return {
    hasNegation,
    hasUncertainty,
    hasConditional,
    isVagueDesignOnly,
  };
}

/**
 * Extracts all 4-digit years (2000–2099) found in `text`.
 */
export function extractYears(text: string): string[] {
  const matches = text.match(YEAR_REGEX);
  return matches ? Array.from(new Set(matches)) : [];
}

/**
 * Returns any 4-digit years asserted in `candidateText` that do NOT exist
 * anywhere in `originalRequest`.
 */
export function findInferredYears(
  originalRequest: string,
  candidateText: string,
): string[] {
  const allowedYears = new Set(extractYears(originalRequest));
  const candidateYears = extractYears(candidateText);
  return candidateYears.filter((year) => !allowedYears.has(year));
}

function appendNote(existing: string, note: string): string {
  const trimmed = existing.trim();
  if (trimmed.includes(note)) return trimmed;
  return trimmed.length > 0 ? `${trimmed} ${note}` : note;
}

function scrubInferredYears(text: string, inferredYears: string[]): string {
  let updated = text;
  for (const year of inferredYears) {
    const escaped = year.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    updated = updated.replace(
      new RegExp(`\\b${escaped}\\b`, "g"),
      "[year not specified]",
    );
  }
  return updated;
}

const TITLE_VALUE_GROUNDING_PATTERNS: ReadonlyArray<{
  titlePattern: RegExp;
  quotePattern: RegExp;
}> = [
  {
    titlePattern: /\b(?:budget|cost|price|pricing|spend|funding)\b/i,
    quotePattern: /₹|\$|€|£|\b(?:inr|usd|eur|gbp|rs\.?|budget|cost|free)\b|\d/i,
  },
  {
    titlePattern: /\b(?:timeline|deadline|duration|launch|schedule)\b/i,
    quotePattern:
      /\b(?:days?|weeks?|months?|years?|quarter|q[1-4]|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|flexible|asap|immediately|20\d{2})\b|\d/i,
  },
  {
    titlePattern: /\b(?:target audience|audience|user groups?)\b/i,
    quotePattern:
      /\b(?:customers?|users?|students?|patients?|doctors?|faculty|staff|employees?|admins?|administrators?|clients?|members?|buyers?|sellers?|vendors?|providers?|public|team)\b/i,
  },
  {
    titlePattern: /\b(?:client[- ]provided|provide .* assets?|asset responsibility)\b/i,
    quotePattern:
      /\b(?:provide|supply|have|share|send|images?|photos?|descriptions?|content|copy|assets?|logos?|branding)\b/i,
  },
  {
    titlePattern: /\bproject type\b/i,
    quotePattern:
      /\b(?:application|app|platform|software|system|website|web site|portal|store|marketplace|site)\b/i,
  },
];

const DELIVERY_PLATFORM_TITLE_PATTERN = /\bdelivery platform\b/i;
const EXPLICIT_DELIVERY_PLATFORM_QUOTE_PATTERN =
  /\b(?:delivery platform|target platform|platform|ios|android|desktop|mobile app|cross[- ]platform|native app|web app(?:lication)?|web[- ]based|pwa|browser[- ]based)\b/i;

/**
 * Checks whether a confirmed requirement's `title` is actually supported by
 * its verified `sourceQuote` (blocking meta/inferred labels such as
 * `"Delivery Platform"` backed only by `"I need a website"`).
 * Conservative by design: returns `true` if any meaningful title token matches
 * the quote (exact or conservative stem) or satisfies a domain-value pattern.
 */
function doesQuoteSupportRequirementTitle(
  title: string,
  quote: string,
): boolean {
  const lowerQuote = quote.toLowerCase();

  // Explicit guard: "Delivery Platform" must name an explicit platform/app/channel,
  // not merely a generic "website" request.
  if (DELIVERY_PLATFORM_TITLE_PATTERN.test(title)) {
    return EXPLICIT_DELIVERY_PLATFORM_QUOTE_PATTERN.test(lowerQuote);
  }

  for (const rule of TITLE_VALUE_GROUNDING_PATTERNS) {
    if (rule.titlePattern.test(title) && rule.quotePattern.test(lowerQuote)) {
      return true;
    }
  }

  const tokens = extractTitleContentTokens(title);
  if (tokens.length === 0) return true;

  return tokens.some((token) => clauseContainsTitleToken(lowerQuote, token));
}

function verifyRequirementItem(
  item: RequirementItem,
  originalRequest: string,
  summary: VerificationSummary,
): RequirementItem {
  // Missing items must never carry a fabricated quote.
  if (item.status === "missing") {
    const exactQuote = findExactQuote(originalRequest, item.sourceQuote);
    if (item.sourceQuote !== null && exactQuote === null) {
      summary.rejectedQuotes += 1;
    }
    const inferredYears = findInferredYears(
      originalRequest,
      `${item.title} ${item.description} ${item.rationale}`,
    );
    if (inferredYears.length > 0) {
      summary.inferredYearFlags += inferredYears.length;
      return {
        ...item,
        sourceQuote: null,
        title: scrubInferredYears(item.title, inferredYears),
        description: scrubInferredYears(item.description, inferredYears),
        rationale: appendNote(
          scrubInferredYears(item.rationale, inferredYears),
          "Verification note: Removed inferred deadline year not present in the original client request.",
        ),
      };
    }
    return {
      ...item,
      sourceQuote: null,
    };
  }

  // Validate exact verbatim quote for both "confirmed" and "unclear" items.
  let exactQuote = findExactQuote(originalRequest, item.sourceQuote);
  const reasons: string[] = [];
  let nextStatus: RequirementStatus = item.status;
  let nextTitle = item.title;
  let nextDescription = item.description;
  let nextRationale = item.rationale;
  let recoveredConfirmed = false;

  if (item.sourceQuote !== null && exactQuote === null) {
    summary.rejectedQuotes += 1;
  }

  // Recover exact verbatim quote for coordinated-list items where the model dropped
  // the quote (null) or spliced it with an ellipsis—ONLY when the title phrase
  // literally exists verbatim in `originalRequest` and passes all safety checks.
  if (exactQuote === null && (item.status === "confirmed" || item.status === "unclear")) {
    const recovered = recoverVerbatimTitleQuote(
      originalRequest,
      item.title,
      item.sourceQuote,
    );
    if (recovered) {
      const recoveredFlags = inspectQuoteContext(originalRequest, recovered);
      const recoveredTokenNegated = hasTokenSpecificNegation(
        originalRequest,
        recovered,
        item.title,
      );
      const isApproxBudget = isApproximateBudgetRange(
        `${item.category} ${item.title} ${item.description} ${recovered}`,
      );
      const isTimelineNoYear =
        TIMELINE_CONTEXT_PATTERN.test(`${item.category} ${item.title}`) &&
        DATE_WITHOUT_YEAR_PATTERN.test(recovered) &&
        !EXPLICIT_YEAR_IN_TEXT_PATTERN.test(originalRequest);
      const isDesignUnclear = isStandaloneVagueDesign(
        item.category,
        item.title,
        recovered,
        recoveredFlags,
      );

      exactQuote = recovered;
      if (
        !recoveredFlags.hasNegation &&
        !recoveredTokenNegated &&
        !recoveredFlags.hasUncertainty &&
        !recoveredFlags.hasConditional &&
        !isApproxBudget &&
        !isTimelineNoYear &&
        !isDesignUnclear &&
        item.status === "unclear"
      ) {
        nextStatus = "confirmed";
        recoveredConfirmed = true;
        reasons.push(
          "Verified as Confirmed: exact supporting quote found verbatim in the original client request.",
        );
      }
    }
  }

  if (item.status === "confirmed" || recoveredConfirmed) {
    if (exactQuote === null) {
      nextStatus = "unclear";
      reasons.push(
        "Downgraded from Confirmed to Unclear: no exact verbatim supporting quote was found in the original request.",
      );
    } else {
      const flags = inspectQuoteContext(originalRequest, exactQuote);
      const tokenNegated = hasTokenSpecificNegation(
        originalRequest,
        exactQuote,
        item.title,
      );

      if (flags.hasNegation || tokenNegated) {
        nextStatus = "unclear";
        summary.negationFlags += 1;
        reasons.push(
          "Downgraded from Confirmed to Unclear: negation wording appears in or directly beside the supporting quote.",
        );
      }

      if (flags.hasUncertainty) {
        nextStatus = "unclear";
        summary.uncertaintyFlags += 1;
        reasons.push(
          "Downgraded from Confirmed to Unclear: uncertain or hedging language appears in or around the supporting quote.",
        );
      }

      if (flags.hasConditional) {
        nextStatus = "unclear";
        summary.conditionalFlags += 1;
        reasons.push(
          "Downgraded from Confirmed to Unclear: conditional or deferred-phase wording appears in or around the supporting quote.",
        );
      }

      if (
        isApproximateBudgetRange(
          `${item.category} ${item.title} ${item.description} ${exactQuote}`,
        )
      ) {
        nextStatus = "unclear";
        summary.uncertaintyFlags += 1;
        reasons.push(
          "Downgraded from Confirmed to Unclear: budget is stated as an approximate range rather than an exact single-value commitment.",
        );
      }

      if (
        isStandaloneVagueDesign(item.category, item.title, exactQuote, flags)
      ) {
        nextStatus = "unclear";
        reasons.push(
          "Downgraded from Confirmed to Unclear: subjective design terms require concrete references or acceptance criteria.",
        );
      } else if (
        flags.isVagueDesignOnly &&
        DESIGN_PREFERENCE_FRAMING_PATTERN.test(`${item.category} ${item.title}`)
      ) {
        reasons.push(
          "Confirmed as an explicitly stated preference; concrete visual references remain helpful to refine acceptance criteria.",
        );
      }
    }
  }

  // Guard: "online ordering" alone confirms order submission, NOT payment gateway integration.
  // Also verifies that at least one payment mention in the request is non-negated.
  const isPaymentGatewayClaim = PAYMENT_GATEWAY_CLAIM_PATTERN.test(
    `${item.title} ${item.description}`,
  );
  if (
    isPaymentGatewayClaim &&
    !hasAffirmativePaymentRequest(originalRequest)
  ) {
    if (nextStatus === "confirmed") {
      nextStatus = "missing";
      reasons.push(
        "Downgraded from Confirmed to Missing: online ordering confirms order submission only, not payment gateway integration.",
      );
    }
    const inferredYears = findInferredYears(
      originalRequest,
      `${item.category} ${item.title} ${item.description} ${item.rationale}`,
    );
    if (inferredYears.length > 0) {
      summary.inferredYearFlags += inferredYears.length;
      nextTitle = scrubInferredYears(nextTitle, inferredYears);
      nextDescription = scrubInferredYears(nextDescription, inferredYears);
      nextRationale = scrubInferredYears(nextRationale, inferredYears);
      reasons.push(
        "Removed inferred year not provided in the original client request.",
      );
    }
    if (item.status === "confirmed") {
      summary.downgradedRequirements += 1;
    }
    for (const reason of reasons) {
      nextRationale = appendNote(nextRationale, `Verification note: ${reason}`);
    }
    return {
      ...item,
      status: nextStatus,
      title: nextTitle,
      description: nextDescription,
      sourceQuote: null,
      rationale: nextRationale,
    };
  }

  // Guard against inferred calendar years or unstated deadline years in timeline requirements.
  const combinedText = `${item.category} ${item.title} ${item.description} ${item.rationale}`;
  if (TIMELINE_CONTEXT_PATTERN.test(combinedText)) {
    const inferredYears = findInferredYears(originalRequest, combinedText);
    if (inferredYears.length > 0) {
      summary.inferredYearFlags += inferredYears.length;
      nextTitle = scrubInferredYears(nextTitle, inferredYears);
      nextDescription = scrubInferredYears(nextDescription, inferredYears);
      nextRationale = scrubInferredYears(nextRationale, inferredYears);
      if (nextStatus === "confirmed") {
        nextStatus = "unclear";
      }
      reasons.push(
        "Removed inferred year not provided in the original client request.",
      );
    } else if (
      nextStatus === "confirmed" &&
      exactQuote !== null &&
      TIMELINE_CONTEXT_PATTERN.test(`${item.category} ${item.title}`) &&
      DATE_WITHOUT_YEAR_PATTERN.test(exactQuote) &&
      !EXPLICIT_YEAR_IN_TEXT_PATTERN.test(originalRequest)
    ) {
      nextStatus = "unclear";
      reasons.push(
        "Downgraded from Confirmed to Unclear: deadline specifies a date without a calendar year.",
      );
    } else if (
      nextStatus === "confirmed" &&
      exactQuote !== null &&
      TIMELINE_CONTEXT_PATTERN.test(`${item.category} ${item.title}`) &&
      /\b(?:flexible|no hard deadline|no fixed deadline|open[- ]ended)\b/i.test(
        exactQuote,
      )
    ) {
      nextStatus = "unclear";
      summary.uncertaintyFlags += 1;
      reasons.push(
        "Downgraded from Confirmed to Unclear: timeline is explicitly stated as flexible rather than a firm commitment.",
      );
    }
  }

  // Guard against fabricated currency amounts in budget requirements.
  if (
    nextStatus === "confirmed" &&
    /\bbudget\b/i.test(`${item.category} ${item.title}`)
  ) {
    const inferredAmounts = findInferredCurrencyAmounts(
      originalRequest,
      `${item.title} ${item.description}`,
    );
    if (inferredAmounts.length > 0) {
      summary.inferredCurrencyFlags += inferredAmounts.length;
      nextStatus = "unclear";
      exactQuote = null;
      reasons.push(
        "Downgraded from Confirmed to Unclear: budget figure does not appear in the original client request.",
      );
    }
  }

  // Guard: a Confirmed requirement's title must be supported by its quote
  // (e.g. blocks "Delivery Platform" backed only by "I need a website").
  // Runs after stricter payment-gateway and fabricated-budget guards so their
  // Missing / null-quote downgrades take precedence.
  if (
    nextStatus === "confirmed" &&
    exactQuote !== null &&
    !doesQuoteSupportRequirementTitle(item.title, exactQuote)
  ) {
    nextStatus = "unclear";
    reasons.push(
      "Downgraded from Confirmed to Unclear: the supporting quote does not explicitly name the feature stated in the requirement title.",
    );
  }

  if (item.status === "confirmed" && nextStatus !== "confirmed") {
    summary.downgradedRequirements += 1;
  }

  for (const reason of reasons) {
    nextRationale = appendNote(nextRationale, `Verification note: ${reason}`);
  }

  return {
    ...item,
    status: nextStatus,
    title: nextTitle,
    description: nextDescription,
    sourceQuote: exactQuote,
    rationale: nextRationale,
  };
}

function verifyDeliverableItem(
  item: DeliverableItem,
  originalRequest: string,
  summary: VerificationSummary,
): DeliverableItem {
  if (item.status === "missing") {
    if (item.sourceQuote !== null && findExactQuote(originalRequest, item.sourceQuote) === null) {
      summary.rejectedQuotes += 1;
    }
    return {
      ...item,
      sourceQuote: null,
    };
  }

  let exactQuote = findExactQuote(originalRequest, item.sourceQuote);
  if (item.sourceQuote !== null && exactQuote === null) {
    summary.rejectedQuotes += 1;
  }

  let nextStatus: RequirementStatus = item.status;
  let nextTitle = item.title;
  let nextDescription = item.description;
  let recoveredConfirmed = false;

  // Consistent verbatim quote recovery for deliverables mirroring requirements.
  if (
    exactQuote === null &&
    (item.status === "confirmed" || item.status === "unclear")
  ) {
    const recovered = recoverVerbatimTitleQuote(
      originalRequest,
      item.title,
      item.sourceQuote,
    );
    if (recovered) {
      const recoveredFlags = inspectQuoteContext(originalRequest, recovered);
      const isDesignUnclear = isStandaloneVagueDesign(
        item.category,
        item.title,
        recovered,
        recoveredFlags,
      );
      exactQuote = recovered;
      if (
        !recoveredFlags.hasNegation &&
        !recoveredFlags.hasUncertainty &&
        !recoveredFlags.hasConditional &&
        !isDesignUnclear &&
        item.status === "unclear"
      ) {
        nextStatus = "confirmed";
        recoveredConfirmed = true;
      }
    }
  }

  if (item.status === "confirmed" || recoveredConfirmed) {
    if (exactQuote === null) {
      nextStatus = "unclear";
    } else {
      const flags = inspectQuoteContext(originalRequest, exactQuote);
      if (flags.hasNegation) {
        nextStatus = "unclear";
        summary.negationFlags += 1;
      }
      if (flags.hasUncertainty) {
        nextStatus = "unclear";
        summary.uncertaintyFlags += 1;
      }
      if (flags.hasConditional) {
        nextStatus = "unclear";
        summary.conditionalFlags += 1;
      }
      if (
        isStandaloneVagueDesign(item.category, item.title, exactQuote, flags)
      ) {
        nextStatus = "unclear";
      }
    }
  }

  // Guard: do not confirm payment gateway deliverables unless explicitly requested (non-negated).
  const isPaymentGatewayDeliverable = PAYMENT_GATEWAY_CLAIM_PATTERN.test(
    `${item.title} ${item.description}`,
  );
  let nextQuote = exactQuote;
  if (
    isPaymentGatewayDeliverable &&
    !hasAffirmativePaymentRequest(originalRequest)
  ) {
    if (nextStatus === "confirmed") {
      nextStatus = "missing";
    }
    nextQuote = null;
  }

  const inferredYears = findInferredYears(
    originalRequest,
    `${nextTitle} ${nextDescription}`,
  );
  if (inferredYears.length > 0) {
    summary.inferredYearFlags += inferredYears.length;
    nextTitle = scrubInferredYears(nextTitle, inferredYears);
    nextDescription = scrubInferredYears(nextDescription, inferredYears);
    if (nextStatus === "confirmed") {
      nextStatus = "unclear";
    }
  }

  if (item.status === "confirmed" && nextStatus !== "confirmed") {
    summary.downgradedDeliverables += 1;
  }

  return {
    ...item,
    title: nextTitle,
    status: nextStatus,
    description: nextDescription,
    sourceQuote: nextQuote,
  };
}

function scrubFieldInferredYears(
  value: string,
  originalRequest: string,
  summary: VerificationSummary,
): string {
  const inferred = findInferredYears(originalRequest, value);
  if (inferred.length === 0) return value;
  summary.inferredYearFlags += inferred.length;
  return scrubInferredYears(value, inferred);
}

function verifyProjectBriefYears(
  brief: EditableProjectBrief,
  originalRequest: string,
  summary: VerificationSummary,
): EditableProjectBrief {
  const hadInferredTimelineYear =
    findInferredYears(originalRequest, brief.timelineNotes).length > 0;
  const timelineScrubbed = scrubFieldInferredYears(
    brief.timelineNotes,
    originalRequest,
    summary,
  );
  const timelineNotes = hadInferredTimelineYear
    ? appendNote(
        timelineScrubbed,
        "No calendar year was provided in the original request.",
      )
    : timelineScrubbed;

  return {
    projectTitle: scrubFieldInferredYears(
      brief.projectTitle,
      originalRequest,
      summary,
    ),
    executiveSummary: scrubFieldInferredYears(
      brief.executiveSummary,
      originalRequest,
      summary,
    ),
    primaryObjective: scrubFieldInferredYears(
      brief.primaryObjective,
      originalRequest,
      summary,
    ),
    targetAudience: scrubFieldInferredYears(
      brief.targetAudience,
      originalRequest,
      summary,
    ),
    timelineNotes,
    budgetNotes: scrubFieldInferredYears(
      brief.budgetNotes,
      originalRequest,
      summary,
    ),
    technicalConstraints: scrubFieldInferredYears(
      brief.technicalConstraints,
      originalRequest,
      summary,
    ),
    outOfScope: scrubFieldInferredYears(
      brief.outOfScope,
      originalRequest,
      summary,
    ),
  };
}

/**
 * Deterministically verifies every quote, status, negation/uncertainty context,
 * and year assertion against the exact, unmodified `originalRequest`.
 *
 * Core invariant:
 *   No requirement or deliverable may remain `confirmed` unless its supporting
 *   `sourceQuote` is a non-empty verbatim substring of `originalRequest` and
 *   passes negation, uncertainty, and inferred-year checks.
 */
function flagContradictions(
  requirements: RequirementItem[],
  deliverables: DeliverableItem[],
  summary: VerificationSummary,
): { requirements: RequirementItem[]; deliverables: DeliverableItem[] } {
  const nextReqs = [...requirements];
  const downgradedQuotes = new Set<string>();
  const conflictPairsTriggered: Array<{
    pair: (typeof CONTRADICTION_PAIRS)[number];
    texts: string[];
  }> = [];

  for (const pair of CONTRADICTION_PAIRS) {
    const affirmativeIndices: number[] = [];
    const negativeIndices: number[] = [];
    const selfConflictIndices: number[] = [];

    for (let i = 0; i < nextReqs.length; i += 1) {
      const req = nextReqs[i];
      if (req.status === "missing") continue;
      const text = `${req.title} ${req.description} ${req.sourceQuote ?? ""}`;
      const isNegative = pair.negative.test(text);
      // Strip the matched negative phrase before testing affirmative so e.g.
      // "no sign-in" does not falsely self-conflict with "sign-in", while
      // "no sign-in, include a personal dashboard with saved history" DOES.
      const textWithoutNegatedPhrase = isNegative
        ? text.replace(new RegExp(pair.negative.source, "gi"), " ")
        : text;
      const isAffirmative = pair.affirmative.test(textWithoutNegatedPhrase);

      if (isNegative && isAffirmative) {
        if (pair.roleScoped && areDisjointRoleScopes(textWithoutNegatedPhrase, text)) {
          continue;
        }
        selfConflictIndices.push(i);
      } else if (isNegative) {
        negativeIndices.push(i);
      } else if (isAffirmative) {
        affirmativeIndices.push(i);
      }
    }

    const conflictIndices = new Set<number>(selfConflictIndices);

    if (affirmativeIndices.length > 0 && negativeIndices.length > 0) {
      if (pair.roleScoped) {
        // Only flag role-scoped platform pairs when at least one affirmative/negative
        // pair shares a role or lacks explicit disjoint role scopes.
        for (const aIdx of affirmativeIndices) {
          const aText = `${nextReqs[aIdx].title} ${nextReqs[aIdx].description} ${nextReqs[aIdx].sourceQuote ?? ""}`;
          for (const nIdx of negativeIndices) {
            const nText = `${nextReqs[nIdx].title} ${nextReqs[nIdx].description} ${nextReqs[nIdx].sourceQuote ?? ""}`;
            if (!areDisjointRoleScopes(aText, nText)) {
              conflictIndices.add(aIdx);
              conflictIndices.add(nIdx);
            }
          }
        }
      } else {
        for (const idx of affirmativeIndices) conflictIndices.add(idx);
        for (const idx of negativeIndices) conflictIndices.add(idx);
      }
    }

    if (conflictIndices.size > 0) {
      const pairTexts: string[] = [];

      for (const idx of conflictIndices) {
        const req = nextReqs[idx];
        const reqText = `${req.title} ${req.description} ${req.sourceQuote ?? ""}`;
        pairTexts.push(reqText);
        const note = `Verification note: Downgraded due to conflicting requirements regarding ${pair.label}. Clarify which statement applies before kickoff.`;

        if (req.status === "confirmed") {
          summary.downgradedRequirements += 1;
          summary.contradictionFlags += 1;
          if (req.sourceQuote) {
            downgradedQuotes.add(req.sourceQuote);
          }
          nextReqs[idx] = {
            ...req,
            status: "unclear",
            rationale: appendNote(req.rationale, note),
          };
        } else if (!req.rationale.includes(note)) {
          summary.contradictionFlags += 1;
          if (req.sourceQuote) {
            downgradedQuotes.add(req.sourceQuote);
          }
          nextReqs[idx] = {
            ...req,
            rationale: appendNote(req.rationale, note),
          };
        }
      }

      conflictPairsTriggered.push({ pair, texts: pairTexts });
    }
  }

  // Also downgrade any confirmed deliverable linked to a contradicted/downgraded requirement
  // via exact quote, overlapping quote substring, or matching conflicting pair topic.
  for (const req of nextReqs) {
    if (req.status !== "confirmed" && req.sourceQuote) {
      downgradedQuotes.add(req.sourceQuote);
    }
  }

  const downgradedQuoteList = Array.from(downgradedQuotes).filter(
    (q) => q.length >= 6,
  );

  const nextDeliverables = deliverables.map((del) => {
    if (del.status !== "confirmed") return del;

    const delQuote = del.sourceQuote;
    const delText = `${del.title} ${del.description} ${delQuote ?? ""}`;

    const matchesExactOrOverlappingQuote =
      delQuote !== null &&
      (downgradedQuotes.has(delQuote) ||
        (delQuote.length >= 6 &&
          downgradedQuoteList.some(
            (q) => q.includes(delQuote) || delQuote.includes(q),
          )));

    const matchesConflictingPair = conflictPairsTriggered.some(
      ({ pair, texts }) => {
        const isNeg = pair.negative.test(delText);
        const scrubbed = isNeg
          ? delText.replace(new RegExp(pair.negative.source, "gi"), " ")
          : delText;
        const isAff = pair.affirmative.test(scrubbed);
        if (!isNeg && !isAff) return false;
        if (!pair.roleScoped) return true;
        return texts.some((reqText) => !areDisjointRoleScopes(delText, reqText));
      },
    );

    if (matchesExactOrOverlappingQuote || matchesConflictingPair) {
      summary.downgradedDeliverables += 1;
      return {
        ...del,
        status: "unclear" as RequirementStatus,
      };
    }
    return del;
  });

  return { requirements: nextReqs, deliverables: nextDeliverables };
}

export function verifyAnalysisEvidence(
  analysis: BriefAnalysis,
  originalRequest: string,
): VerificationResult {
  const summary: VerificationSummary = {
    downgradedRequirements: 0,
    downgradedDeliverables: 0,
    rejectedQuotes: 0,
    negationFlags: 0,
    uncertaintyFlags: 0,
    conditionalFlags: 0,
    contradictionFlags: 0,
    inferredYearFlags: 0,
    inferredCurrencyFlags: 0,
  };

  const verifiedRequirements = analysis.requirements.map((item) =>
    verifyRequirementItem(item, originalRequest, summary),
  );

  const verifiedDeliverables = analysis.deliverables.map((item) =>
    verifyDeliverableItem(item, originalRequest, summary),
  );

  const { requirements, deliverables } = flagContradictions(
    verifiedRequirements,
    verifiedDeliverables,
    summary,
  );

  const rawBrief = verifyProjectBriefYears(
    analysis.projectBrief,
    originalRequest,
    summary,
  );

  // Cross-section guard: strip fabricated currency amounts from executiveSummary
  // and budgetNotes when the client request contains no matching currency figure.
  const scrubbedSummary = scrubInferredCurrencyAmounts(
    rawBrief.executiveSummary,
    originalRequest,
  );
  if (scrubbedSummary.flaggedCount > 0) {
    summary.inferredCurrencyFlags += scrubbedSummary.flaggedCount;
  }

  let verifiedBudgetNotes = rawBrief.budgetNotes;
  const inferredBudgetAmounts = findInferredCurrencyAmounts(
    originalRequest,
    verifiedBudgetNotes,
  );
  if (inferredBudgetAmounts.length > 0) {
    summary.inferredCurrencyFlags += inferredBudgetAmounts.length;
    verifiedBudgetNotes =
      extractNormalizedCurrencyAmounts(originalRequest).length === 0
        ? "Not specified in the client request."
        : appendNote(
            verifiedBudgetNotes,
            "Verification note: verify exact budget figure against the original client request.",
          );
  }

  const projectBrief: EditableProjectBrief = {
    ...rawBrief,
    executiveSummary: scrubbedSummary.text,
    budgetNotes: verifiedBudgetNotes,
    targetAudience: verifyTargetAudience(
      rawBrief.targetAudience,
      originalRequest,
    ),
  };

  const missingDecisions = analysis.missingDecisions.map((decision) => ({
    ...decision,
    topic: scrubFieldInferredYears(decision.topic, originalRequest, summary),
    question: scrubFieldInferredYears(
      decision.question,
      originalRequest,
      summary,
    ),
    whyItMatters: scrubFieldInferredYears(
      decision.whyItMatters,
      originalRequest,
      summary,
    ),
    optionsToConsider: decision.optionsToConsider.map((option) =>
      scrubFieldInferredYears(option, originalRequest, summary),
    ),
  }));

  const clientQuestions = analysis.clientQuestions.map((question) => ({
    ...question,
    question: scrubFieldInferredYears(
      question.question,
      originalRequest,
      summary,
    ),
    context: scrubFieldInferredYears(
      question.context,
      originalRequest,
      summary,
    ),
  }));

  return {
    analysis: {
      ...analysis,
      projectBrief,
      requirements,
      deliverables,
      missingDecisions,
      clientQuestions,
    },
    summary,
  };
}
