import type { ClientQuestion, PriorityLevel } from "@/lib/schemas/brief";

/**
 * Blocking priority tiers defined in the Round 1 proposal and Round 2 spec:
 * - P1: Blocks Starting — must be answered before development can safely begin.
 * - P2: Blocks Delivery Planning — affects architecture, timeline, scope, cost, or delivery.
 * - P3: Refinement — improves the final product without blocking start.
 */
export type BlockingPriority = "P1" | "P2" | "P3";

export interface BlockingPriorityMeta {
  code: BlockingPriority;
  label: string;
  shortLabel: string;
  definition: string;
  order: number;
  tone: "missing" | "unclear" | "neutral";
}

export const BLOCKING_PRIORITY_META: Record<
  BlockingPriority,
  BlockingPriorityMeta
> = {
  P1: {
    code: "P1",
    label: "P1 · Blocks Starting",
    shortLabel: "Blocks starting",
    definition:
      "Must be answered before development can safely begin.",
    order: 0,
    tone: "missing",
  },
  P2: {
    code: "P2",
    label: "P2 · Blocks Delivery Planning",
    shortLabel: "Blocks delivery planning",
    definition:
      "Affects architecture, timeline, scope, cost, or delivery decisions.",
    order: 1,
    tone: "unclear",
  },
  P3: {
    code: "P3",
    label: "P3 · Refinement",
    shortLabel: "Refinement",
    definition:
      "Improves the final product but does not prevent development from starting.",
    order: 2,
    tone: "neutral",
  },
};

export const BLOCKING_PRIORITY_ORDER: readonly BlockingPriority[] = [
  "P1",
  "P2",
  "P3",
];

const REFINEMENT_PATTERN =
  /\b(?:visual style|look and feel|reference sites?|design examples?|mood ?board|simple and clean|clean interface|inspiration|colour palette|color palette|branding style|font|typography|aesthetic|modern|sleek|polish|animation|nice[- ]to[- ]have|loyalty|dark mode|phase\s*2|later phase|future enhancement|acceptance criteria|design preference)\b/i;

const OPTIONAL_POLICY_PATTERN =
  /\b(?:returns?|refunds?|exchanges?|cancellation polic(?:y|ies)|warranty|gift wrap(?:ping)?|promo codes?|coupons?|discounts?|referral|wishlist|reviews?|ratings?|newsletter|optional polic(?:y|ies))\b/i;

const SHIPPING_CONFIG_PATTERN =
  /\b(?:shipping (?:rates?|zones?|fees?|costs?|configuration|options?|carriers?|integrations?|rules?|providers?)|delivery zones?|delivery fees?|delivery rates?|carrier integrations?|time slots?|flat[- ]rate shipping)\b/i;

const DELIVERY_PLANNING_PATTERN =
  /\b(?:budget|cost range|price range|funding|spend|investment|deadline year|calendar year|target year|launch year|start date|kick[- ]?off date|timeline|schedule|hard deadline|fixed or flexible|required pages?|site ?map|which (?:exact )?pages?|content ownership|who will provide.*(?:content|copy|images?|photos?|descriptions?|assets?|study materials?)|asset delivery|when will.*(?:assets?|images?|descriptions?|photos?|content).*ready|copywriting|product images?|study materials?|sign[- ]?in|authentication|user roles?|permissions?|access control|separate portals?|inventory|stock(?: levels?| tracking| management)?|product variants?|sizes? and colou?rs?|sku|hosting|analytics|reporting|export format|notification channel|email or sms)\b/i;

const BLOCKS_STARTING_PATTERN =
  /\b(?:payment method|payment gateway|how should customers pay|pay online|delivery platform|which delivery platform|target mobile platform|ios,? android|android,? ios|privacy|compliance|hipaa|gdpr|dpdp|patient data|contradict|conflicting|primary objective|main goal|key problem|business type|industry|must-have features|core features|definition of done)\b/i;

/**
 * Assigns a deterministic P1 / P2 / P3 blocking priority based on actual
 * project impact rather than blindly mirroring High/Medium/Low:
 * - P1: Essential start-of-development blockers (e.g. undecided checkout payment).
 * - P2: Delivery-planning decisions (e.g. required pages, shipping configuration, auth/roles).
 * - P3: Non-blocking refinements and optional business policies (e.g. returns/refunds, style polish).
 */
export function getBlockingPriority(
  question: Pick<ClientQuestion, "question" | "context" | "relatedTopic" | "priority">,
): BlockingPriority {
  const topicAndQuestion = `${question.relatedTopic} ${question.question}`;
  const combined = `${topicAndQuestion} ${question.context}`;

  // Optional business policies (returns/refunds/etc.) and visual refinements are P3
  // unless they explicitly describe a start-of-development blocker.
  if (
    question.priority === "low" ||
    ((REFINEMENT_PATTERN.test(topicAndQuestion) ||
      OPTIONAL_POLICY_PATTERN.test(topicAndQuestion)) &&
      !BLOCKS_STARTING_PATTERN.test(question.question))
  ) {
    return "P3";
  }

  // Shipping/delivery configuration (zones, rates, carriers) is normally P2
  // unless the question explicitly marks it as blocking checkout start.
  if (
    SHIPPING_CONFIG_PATTERN.test(combined) &&
    !/\bblocks? (?:checkout|starting)\b/i.test(combined)
  ) {
    return "P2";
  }

  // Genuine start-of-development blockers.
  if (BLOCKS_STARTING_PATTERN.test(combined)) {
    return "P1";
  }

  // Scope, schedule, budget, pages, and content ownership affect planning,
  // even if the upstream extractor tagged them "high" priority.
  if (DELIVERY_PLANNING_PATTERN.test(combined)) {
    return "P2";
  }

  const fallback: Record<PriorityLevel, BlockingPriority> = {
    high: "P1",
    medium: "P2",
    low: "P3",
  };
  return fallback[question.priority];
}

export interface QuestionPrioritySummary {
  total: number;
  resolved: number;
  unanswered: number;
  byTier: Record<BlockingPriority, number>;
  unansweredByTier: Record<BlockingPriority, number>;
}

export function getQuestionPrioritySummary(
  questions: readonly ClientQuestion[],
  resolvedIds: ReadonlySet<string> = new Set(),
): QuestionPrioritySummary {
  const byTier: Record<BlockingPriority, number> = { P1: 0, P2: 0, P3: 0 };
  const unansweredByTier: Record<BlockingPriority, number> = {
    P1: 0,
    P2: 0,
    P3: 0,
  };
  let resolved = 0;

  for (const q of questions) {
    const tier = getBlockingPriority(q);
    byTier[tier] += 1;
    if (resolvedIds.has(q.id)) {
      resolved += 1;
    } else {
      unansweredByTier[tier] += 1;
    }
  }

  return {
    total: questions.length,
    resolved,
    unanswered: questions.length - resolved,
    byTier,
    unansweredByTier,
  };
}

const PROPOSAL_TOPIC_MATCHERS: ReadonlyArray<RegExp> = [
  /\b(?:payment|pay online|upi|razorpay|stripe|paypal|credit card|debit card|cash on delivery|cod)\b/i,
  /\b(?:delivery|pickup|pick[- ]up|shipping|fulfil(?:l)?ment)\b/i,
  /\b(?:deadline year|calendar year|launch year|target launch|start date|kick[- ]?off)\b/i,
  /\b(?:budget|cost|price|pricing|funding)\b/i,
  /\b(?:ios|android|mobile platform|delivery platform|web or mobile)\b/i,
  /\b(?:login|authentication|sign[- ]in|roles?|permissions?|access control)\b/i,
  /\b(?:hipaa|gdpr|dpdp|privacy|compliance)\b/i,
];

/**
 * Finds open clarification question IDs answered by an approved, verified,
 * non-contradictory client-reply proposal (e.g. approving UPI/card payment
 * method resolves the open payment-method question). Never resolves questions
 * for pending, rejected, unclear, or contradictory proposals.
 */
export function findMatchingQuestionIdsForProposal(
  proposal: {
    kind: string;
    status: string;
    title: string;
    proposedValue: string;
    replyQuote: string | null;
  },
  questions: readonly ClientQuestion[],
): string[] {
  if (
    proposal.kind === "contradiction" ||
    proposal.status !== "confirmed" ||
    !proposal.replyQuote
  ) {
    return [];
  }

  const proposalText = `${proposal.title} ${proposal.proposedValue} ${proposal.replyQuote}`;
  const matchedBuckets = PROPOSAL_TOPIC_MATCHERS.filter((rx) =>
    rx.test(proposalText),
  );
  if (matchedBuckets.length === 0) return [];

  return questions
    .filter((q) => {
      const qText = `${q.relatedTopic} ${q.question}`;
      return matchedBuckets.some((rx) => rx.test(qText));
    })
    .map((q) => q.id);
}
