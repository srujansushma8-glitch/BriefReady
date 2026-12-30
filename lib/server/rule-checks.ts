import type {
  BriefAnalysis,
  ClientQuestion,
  DeliverableItem,
  MissingDecision,
  PriorityLevel,
  RequirementItem,
} from "@/lib/schemas/brief";
import {
  findExactQuote,
  findVagueDesignMatch,
} from "@/lib/server/evidence-verifier";

const PRIORITY_ORDER: Record<PriorityLevel, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

const ONLINE_ORDERING_PATTERN =
  /\b(?:online ordering|order online|take orders|place orders|accept orders|add to cart|shopping cart|checkout|e-?commerce|sell online|buy online|storefront|pay online)\b/i;

const PAYMENT_METHOD_PATTERN =
  /\b(?:stripe|paypal|square|razorpay|adyen|braintree|apple pay|google pay|credit card|debit card|card payment|cash on delivery|cod|bank transfer|wire transfer|invoice|payment gateway|payment processor|payment method|payment option|upi|ach|sepa|pay at pickup|pay in store|pay on delivery)\b/i;

const FULFILMENT_PATTERN =
  /\b(?:delivery|deliver|pickup|pick up|pick-up|curbside|dine-in|dine in|takeaway|takeout|take-out|collection|shipping|ship|fulfillment|fulfilment|local delivery|in-store pickup|digital download|downloadable)\b/i;

const WEBSITE_PATTERN =
  /\b(?:website|web site|landing page|marketing site|company site|portfolio site|portfolio|web app|new site|redesign (?:our|the|my) site|build (?:us|me) a site|e-?commerce site|storefront)\b/i;

const REQUIRED_PAGES_PATTERN =
  /\b(?:sitemap|site map|home ?page|about page|about us|contact page|pricing page|faq page|blog page|product pages?|menu page|gallery page|checkout page|login page|dashboard|terms of service|privacy policy|\d+\s+pages|pages?\s+(?:include|needed|required|such as|are|:)|following pages)\b/i;

const CONTENT_OWNERSHIP_PATTERN =
  /\b(?:we will provide|we'll provide|i will provide|i'll provide|client will provide|client provides|copywriter|copywriting|we have (?:the )?(?:content|copy|photos|images|assets)|content is ready|assets are ready|brand guidelines|we'?ll supply|you(?:'ll| will) write|our team (?:will write|provides|handles)|who writes|existing copy|existing content)\b/i;

const DEADLINE_WITHOUT_YEAR_PATTERN =
  /\b(?:(?:by|before|due|until|target(?:ing)?|launch(?:ing)?|ready|live|go[- ]live|finish(?:ing)?|complet(?:e|ing)|end of|mid[- ]|early|late)\s+(?:(?:the\s+)?(?:\d{1,2}(?:st|nd|rd|th)?\s+(?:of\s+)?)?(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|q[1-4]|spring|summer|autumn|fall|winter)(?:\s+\d{1,2}(?:st|nd|rd|th)?)?))\b/i;

const EXPLICIT_YEAR_PATTERN = /\b20\d{2}\b|\b(?:this year|next year)\b/i;

const DESIGN_REFERENCE_PATTERN =
  /\b(?:figma|brand guideline|brand guide|style guide|design system|wireframe|mockup|https?:\/\/|reference site|example site|inspiration link)\b/i;

const MULTI_ROLE_PORTAL_PATTERN =
  /\b(?:management system|college management|school management|hospital management|clinic management|erp|crm|saas|portal|admin(?:istrator)? panel|dashboard|students?|faculty|teachers?|professors?|patients?|doctors?|physicians?|nurses?|employees?|staff|vendors?|drivers?|appointments?|attendance|exam(?:ination)? results?|grades?|study materials?|medical records?|health records?)\b/i;

const AUTH_ROLES_MENTIONED_PATTERN =
  /\b(?:login|log in|sign[- ]in|sign[- ]up|oauth|sso|password|role[- ]based|rbac|permissions?|access control|two[- ]factor|2fa|mfa|no login|without login|public access|no authentication|guest[- ]only)\b/i;

const MOBILE_APP_PATTERN =
  /\b(?:mobile app(?:lication)?|ios app|android app|smartphone app|phone app|native app|food delivery app(?:lication)?|appointment app(?:lication)?)\b/i;

const MOBILE_PLATFORM_SPECIFIED_PATTERN =
  /\b(?:ios|android|react native|flutter|swift|kotlin|cross[- ]platform|both platforms|web and mobile|pwa|progressive web app)\b/i;

const HEALTHCARE_DATA_PATTERN =
  /\b(?:healthcare|medical records?|health records?|patient data|patient information|electronic health|ehr|emr|diagnosis|prescriptions?|telemedicine|clinic|hospital|patients?)\b/i;

const PRIVACY_COMPLIANCE_MENTIONED_PATTERN =
  /\b(?:hipaa|gdpr|dpdp|privacy|compliance|compliant|encryption|encrypted|audit log|data protection|regulatory)\b/i;

const BUDGET_PATTERN =
  /\b(?:budget|cost|price|pricing|spend|funding|inr|usd|eur|gbp|rs\.?)\b|(?:₹|\$|€|£)\s*\d/i;

const ANY_TIMELINE_PATTERN =
  /\b(?:deadline|launch|due|timeline|release|go[- ]live|target date|ready by|complete by|finish by|by\s+\d|before\s+\d|weeks?|months?|days?|quarter|q[1-4]|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b|\b(?:by|before|due|until|in|during|for|launch(?:ing)?|target(?:ing)?|end of|mid[- ]|early|late|next)\s+may\b|\bmay\s+\d{1,2}(?:st|nd|rd|th)?\b|\b\d{1,2}(?:st|nd|rd|th)?\s+(?:of\s+)?may\b/i;

const AUTH_ROLES_DECISION_PATTERN =
  /\b(?:authentication|login|sign[- ]in|user roles?|roles? (?:and|&) permissions?|permissions?|access control|who (?:can|will) (?:access|upload|publish|manage|edit)|faculty|admin(?:istrator)? roles?)\b/i;

const PLATFORM_DECISION_PATTERN =
  /\b(?:target platforms?|mobile platforms?|ios|android|cross[- ]platform|native|react native|flutter|device support)\b/i;

const PRIVACY_DECISION_PATTERN =
  /\b(?:privacy|compliance|hipaa|gdpr|dpdp|data protection|patient data|security standard|regulatory)\b/i;

const BUDGET_DECISION_PATTERN =
  /\b(?:budget|cost range|price range|funding|spend|investment)\b/i;

const TIMELINE_DECISION_PATTERN =
  /\b(?:timeline|target (?:launch )?date|deadline|schedule|launch window|when (?:do you|would you) (?:need|want))\b/i;

const GENERIC_APPLICATION_PATTERN = /\b(?:application|app|software|system|platform)\b/i;
const SPECIFIC_PROJECT_TYPE_PATTERN =
  /\b(?:web(?:site| app|site| application| portal)?|mobile app(?:lication)?|ios|android|desktop|cli|api|chatbot|saas|e-?commerce|storefront|portfolio|management system|erp|crm|lms|iot|browser extension|plugin)\b/i;

const GENERIC_BUSINESS_TYPE_PATTERN =
  /\b(?:for|of)\s+(?:my|our|a|the)\s+(?:business|company|shop|store|startup|agency|firm)\b(?!\s+(?:portfolio|bakery|clothing|dental|clinic|hospital|college|school|restaurant|salon|gym|hotel|accounting))/i;

const SPECIFIC_BUSINESS_DOMAIN_PATTERN =
  /\b(?:bakery|clothing|fashion|apparel|restaurant|cafe|food|dental|clinic|hospital|healthcare|medical|college|school|university|education|accounting|legal|real estate|salon|gym|fitness|hotel|travel|logistics|pharmacy|grocery|jewellery|jewelry|electronics|furniture|auto|car|portfolio)\b/i;

const EXPLICIT_AUDIENCE_PATTERN =
  /\b(?:customers?|users?|students?|patients?|doctors?|physicians?|nurses?|faculty|teachers?|professors?|staff|employees?|admins?|administrators?|members?|clients?|shoppers?|buyers?|sellers?|vendors?|drivers?|guests?|visitors?|parents?|teams?|managers?|public|subscribers?)\b/i;

const EXPLICIT_OBJECTIVE_PATTERN =
  /\b(?:to (?:manage|sell|track|book|order|view|download|upload|allow|enable|help|automate|streamline|showcase|display|collect|accept|monitor|schedule|connect|share|provide|simplify|reduce|increase|improve)|where\s+(?:users?|customers?|students?|patients?|doctors?|faculty|staff|employees?|members?|clients?|people|visitors?|buyers?|sellers?|vendors?|teams?|admins?)\s+(?:can|will|may|are able to)\b|so that\b|in order to\b|that (?:lets?|allows?|enables?|helps?|tracks?|manages?|books?|sells?))\b/i;

const EXPLICIT_FEATURE_PATTERN =
  /\b(?:online ordering|order online|place orders?|view (?:our )?products?|browse|search|filter|shopping cart|cart|checkout|login|sign[- ]in|sign[- ]up|register|booking|book (?:visits?|appointments?|tables?|slots?)|appointments?|attendance|exam(?:ination)? results?|grades?|study materials?|download|upload|contact form|past projects?|portfolio|payments?|pay online|stripe|razorpay|paypal|upi|delivery|pickup|tracking|track|notifications?|alerts?|reminders?|dashboard|reports?|reporting|analytics|inventory|chatbot|ai|automation|schedules?|manage schedules?|blog|gallery|reviews?|ratings?|admin panel|roles?|permissions?)\b/i;

const EXPLICIT_DURATION_PATTERN =
  /\b(?:within|in|over)\s+(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|a|an|half\s+a|couple\s+of|several)\s+(?:days?|weeks?|months?|years?)\b/i;

const EXPLICIT_START_DATE_PATTERN =
  /\b(?:start(?:s|ing)?|begin(?:s|ning)?|kick[- ]?off)\s+(?:on|from|date|by|next|this|in|at|immediately|asap)?\s*(?:\d|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|monday|tuesday|wednesday|thursday|friday|saturday|sunday|today|tomorrow|next|20\d{2}|immediately|asap)\b|\b(?:start(?:s|ing)?|begin(?:s|ning)?|kick[- ]?off)\s+(?:on|from|in)\s+may\b|\b(?:start(?:s|ing)?|begin(?:s|ning)?|kick[- ]?off)\s+may\s+\d{1,2}\b/i;

const TIMELINE_START_DECISION_PATTERN =
  /\b(?:start(?:ing)? date|when (?:does|should|will) (?:the )?(?:.*?)timeline (?:begin|start)|kick[- ]?off date|project start|calendar (?:deadline|completion date)|start date and (?:calendar )?deadline)\b/i;

const EDUCATION_DOMAIN_PATTERN =
  /\b(?:college|university|school|institute|institution|academic|campus|students?|attendance|exam(?:ination)? results?|study materials?|coursework|syllabus|curriculum|faculty|semester)\b/i;

const SEPARATE_PORTALS_MENTIONED_PATTERN =
  /\b(?:faculty portal|admin(?:istrator)? portal|staff portal|teacher portal|separate portals?)\b/i;

const DESIGN_ITEM_PATTERN =
  /\b(?:design|visual|look|feel|style|aesthetic|ui|ux|branding|appearance|theme|layout style|modern)\b/i;

const PAYMENT_DECISION_PATTERN =
  /\b(?:payment methods?|payment gateways?|payment processors?|payment providers?|payment options?|payment processing|online payments?|how (?:will |should )?customers pay|pay online|cash on delivery|pay at pickup|upi|razorpay|stripe|paypal)\b/i;

const FULFILMENT_DECISION_PATTERN =
  /\b(?:(?<!(?:notification|message|alert|reminder|email|sms|push|content|video|audio|media)\s)delivery(?!\s+(?:channels?|platforms?|mechanisms?))|pickup|pick[- ]up|fulfil(?:l)?ment|shipping|ship|carrier|courier|dispatch|collection|takeaway|takeout)\b/i;

const VARIANTS_DECISION_PATTERN =
  /\b(?:product variants?|variants?|sizes?|colou?rs?|sizing|sku|options? per product)\b/i;

const INVENTORY_DECISION_PATTERN =
  /\b(?:inventory|stock(?: levels?| tracking| management)?|out[- ]of[- ]stock|availability)\b/i;

const BRANDING_DECISION_PATTERN =
  /\b(?:branding|brand guidelines?|brand identity|visual identity|logos?|(?:brand|theme|primary)\s+colou?rs?|style guide)\b/i;

const DELIVERY_PLATFORM_DECISION_PATTERN =
  /\b(?:delivery platform|which (?:delivery )?platform|web,\s*mobile|mobile,\s*desktop|web app,\s*mobile app|project type.*platform|platform.*web|web or mobile)\b/i;

const REQUIRED_PAGES_DECISION_PATTERN =
  /\b(?:required (?:(?:website|student portal|portal) )?pages?|website pages?|portal pages?|site ?map|pages? (?:and views|to include|needed|required|list|for launch)|which (?:exact )?pages?|key views)\b/i;

const CONTENT_OWNERSHIP_DECISION_PATTERN =
  /\b(?:content ownership|asset ownership|product images?|product photos?|product descriptions?|copywriting|who (?:will )?(?:provide|supply|supplies|writes?|owns?|creates?).*(?:content|copy|images?|photos?|descriptions?|assets?)|content (?:and|&) assets?|copy (?:and|&) images?|images? (?:and|&) descriptions?)\b/i;

const DEADLINE_YEAR_DECISION_PATTERN =
  /\b(?:deadline year|target year|calendar year|launch year|missing year|which (?:exact date and )?(?:calendar )?year|what year|confirm (?:the )?(?:exact )?(?:target )?(?:date and )?year|year (?:for|of).*(?:deadline|launch|target|date))\b/i;

const PRODUCTS_MENTION_PATTERN = /\b(?:products?|menu|catalog|catalogue|items?)\b/i;

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasSemanticOverlap(
  items: readonly string[],
  keywords: readonly string[],
  minMatches = 2,
): boolean {
  return items.some((entry) => {
    const normalized = normalizeText(entry);
    let matches = 0;
    for (const kw of keywords) {
      if (normalized.includes(kw)) matches += 1;
    }
    return matches >= Math.min(minMatches, keywords.length);
  });
}

const QUESTION_GENERAL_TIMELINE_PATTERN =
  /\b(?:target launch|when would you like to launch|what is the deadline|target timeline|project timeline|expected completion date|completion date)\b/i;

type TopicBucket =
  | "payment"
  | "fulfilment"
  | "variants"
  | "inventory"
  | "branding"
  | "pages"
  | "content"
  | "deadline-year"
  | "timeline-start"
  | "auth-roles"
  | "platforms"
  | "delivery-platform"
  | "privacy"
  | "budget"
  | "timeline-general";

const CORE_BUCKET_RULES: ReadonlyArray<readonly [TopicBucket, RegExp]> = [
  ["payment", PAYMENT_DECISION_PATTERN],
  ["delivery-platform", DELIVERY_PLATFORM_DECISION_PATTERN],
  ["fulfilment", FULFILMENT_DECISION_PATTERN],
  ["branding", BRANDING_DECISION_PATTERN],
  ["variants", VARIANTS_DECISION_PATTERN],
  ["inventory", INVENTORY_DECISION_PATTERN],
  ["pages", REQUIRED_PAGES_DECISION_PATTERN],
  ["content", CONTENT_OWNERSHIP_DECISION_PATTERN],
  ["deadline-year", DEADLINE_YEAR_DECISION_PATTERN],
  ["timeline-start", TIMELINE_START_DECISION_PATTERN],
  ["auth-roles", AUTH_ROLES_DECISION_PATTERN],
  ["platforms", PLATFORM_DECISION_PATTERN],
  ["privacy", PRIVACY_DECISION_PATTERN],
];

function matchBucketRules(
  text: string,
  options: { includeBudget: boolean; timelineMode: "none" | "decision" | "question" },
): TopicBucket | null {
  for (const [bucket, pattern] of CORE_BUCKET_RULES) {
    if (pattern.test(text)) return bucket;
  }
  if (options.includeBudget && BUDGET_DECISION_PATTERN.test(text)) {
    return "budget";
  }
  if (
    options.timelineMode === "decision" &&
    TIMELINE_DECISION_PATTERN.test(text)
  ) {
    return "timeline-general";
  }
  if (
    options.timelineMode === "question" &&
    QUESTION_GENERAL_TIMELINE_PATTERN.test(text)
  ) {
    return "timeline-general";
  }
  return null;
}

/**
 * Single canonical bucket classifier shared by missing decisions and client
 * questions. Evaluates `primaryText` (topic / relatedTopic) before combining
 * with `secondaryText` (question body) so passing mentions don't misclassify.
 */
function classifyTopicBucket(
  primaryText: string,
  secondaryText: string,
  options: { includeBudget: boolean; timelineMode: "none" | "decision" | "question" },
): TopicBucket | null {
  const fromPrimary = matchBucketRules(primaryText, options);
  if (fromPrimary) return fromPrimary;
  if (options.timelineMode === "question" && /^timeline$/i.test(primaryText.trim())) {
    return "timeline-general";
  }
  if (!secondaryText.trim()) return null;
  return matchBucketRules(`${primaryText} ${secondaryText}`, options);
}

function getDecisionBucket(decision: MissingDecision): TopicBucket | null {
  return classifyTopicBucket(decision.topic, decision.question, {
    includeBudget: true,
    timelineMode: "none",
  });
}

function pickBetterDecision(
  existing: MissingDecision,
  candidate: MissingDecision,
): MissingDecision {
  const impactDiff =
    PRIORITY_ORDER[candidate.impact] - PRIORITY_ORDER[existing.impact];
  if (impactDiff < 0) return candidate;
  if (impactDiff > 0) return existing;

  if (candidate.optionsToConsider.length > existing.optionsToConsider.length) {
    return candidate;
  }
  if (candidate.optionsToConsider.length < existing.optionsToConsider.length) {
    return existing;
  }

  return candidate.whyItMatters.length > existing.whyItMatters.length
    ? candidate
    : existing;
}

function deduplicateMissingDecisions(
  decisions: readonly MissingDecision[],
): MissingDecision[] {
  const deduped: MissingDecision[] = [];
  const indexByKey = new Map<string, number>();

  for (const decision of decisions) {
    const topicKey = normalizeText(decision.topic);
    const questionKey = normalizeText(decision.question);
    if (!topicKey || !questionKey) continue;

    const bucketKey = getDecisionBucket(decision);
    const keys = [
      bucketKey,
      `topic:${topicKey}`,
      `question:${questionKey}`,
    ].filter((k): k is string => k !== null);

    let existingIndex: number | undefined;
    for (const key of keys) {
      const found = indexByKey.get(key);
      if (found !== undefined) {
        existingIndex = found;
        break;
      }
    }

    if (existingIndex === undefined) {
      const nextIndex = deduped.length;
      deduped.push(decision);
      for (const key of keys) {
        indexByKey.set(key, nextIndex);
      }
    } else {
      const chosen = pickBetterDecision(deduped[existingIndex], decision);
      deduped[existingIndex] = chosen;
      for (const key of keys) {
        indexByKey.set(key, existingIndex);
      }
    }
  }

  return deduped.sort(
    (a, b) => PRIORITY_ORDER[a.impact] - PRIORITY_ORDER[b.impact],
  );
}

function uniqueId(prefix: string, existingIds: Set<string>): string {
  let n = 1;
  while (existingIds.has(`${prefix}-${n}`)) {
    n += 1;
  }
  const id = `${prefix}-${n}`;
  existingIds.add(id);
  return id;
}

const REQUIREMENT_STATUS_RANK: Record<RequirementItem["status"], number> = {
  confirmed: 0,
  unclear: 1,
  missing: 2,
};

function pickBetterRequirement(
  existing: RequirementItem,
  candidate: RequirementItem,
): RequirementItem {
  const rankDiff =
    REQUIREMENT_STATUS_RANK[candidate.status] -
    REQUIREMENT_STATUS_RANK[existing.status];
  if (rankDiff < 0) return candidate;
  if (rankDiff > 0) return existing;

  const existingHasQuote = existing.sourceQuote !== null;
  const candidateHasQuote = candidate.sourceQuote !== null;
  if (candidateHasQuote && !existingHasQuote) return candidate;
  if (existingHasQuote && !candidateHasQuote) return existing;

  return candidate.description.length > existing.description.length
    ? candidate
    : existing;
}

/**
 * Deduplicates genuinely duplicated requirements (same normalized title, or
 * identical category + status + description) without collapsing distinct
 * features that happen to share a category or broad topic.
 */
function deduplicateRequirements(
  requirements: readonly RequirementItem[],
): RequirementItem[] {
  const deduped: RequirementItem[] = [];
  const indexByTitle = new Map<string, number>();
  const indexByExactBody = new Map<string, number>();

  for (const item of requirements) {
    const titleKey = normalizeText(item.title);
    const bodyKey = `${normalizeText(item.category)}|${item.status}|${normalizeText(item.description)}`;
    if (!titleKey) continue;

    const existingIdx =
      indexByTitle.get(titleKey) ?? indexByExactBody.get(bodyKey);

    if (existingIdx === undefined) {
      const nextIdx = deduped.length;
      deduped.push(item);
      indexByTitle.set(titleKey, nextIdx);
      indexByExactBody.set(bodyKey, nextIdx);
    } else {
      deduped[existingIdx] = pickBetterRequirement(deduped[existingIdx], item);
    }
  }

  return deduped;
}

function getQuestionSemanticBucket(question: ClientQuestion): TopicBucket | null {
  // For questions, the question body is more specific than broad/compound
  // relatedTopic labels like "Payment & Delivery".
  const fromQuestion = matchBucketRules(question.question, {
    includeBudget: true,
    timelineMode: "question",
  });
  if (fromQuestion) return fromQuestion;
  return classifyTopicBucket(question.relatedTopic, question.question, {
    includeBudget: true,
    timelineMode: "question",
  });
}

function decisionBucketToQuestionBucket(decision: MissingDecision): TopicBucket | null {
  return classifyTopicBucket(decision.topic, decision.question, {
    includeBudget: true,
    timelineMode: "decision",
  });
}

const QUESTION_STOPWORDS = new Set([
  "the", "and", "for", "that", "this", "with", "from", "will", "should",
  "would", "could", "what", "which", "when", "where", "how", "who", "are",
  "need", "needs", "needed", "there", "have", "your", "our", "you", "they",
  "into", "about", "been", "does", "also", "any", "all",
]);

function extractTopicWords(text: string): Set<string> {
  return new Set(
    normalizeText(text)
      .split(" ")
      .filter((w) => w.length >= 4 && !QUESTION_STOPWORDS.has(w)),
  );
}

/**
 * Ensures every important (high or medium impact) missing decision has a
 * corresponding client clarification question, aligns the matching question's
 * priority with the decision impact, and avoids duplicating existing ones.
 */
function ensureQuestionsForMissingDecisions(
  decisions: readonly MissingDecision[],
  questions: readonly ClientQuestion[],
  qIds: Set<string>,
): ClientQuestion[] {
  const nextQuestions = [...questions];

  for (const decision of decisions) {
    if (decision.impact !== "high" && decision.impact !== "medium") continue;

    const targetBucket = decisionBucketToQuestionBucket(decision);
    const decisionQuestionNorm = normalizeText(decision.question);
    const decisionTopicWords = extractTopicWords(decision.topic);

    const matchedIdx = nextQuestions.findIndex((q) => {
      const qBucket = getQuestionSemanticBucket(q);
      if (targetBucket && qBucket) {
        return qBucket === targetBucket;
      }
      if (normalizeText(q.question) === decisionQuestionNorm) {
        return true;
      }
      if (decisionTopicWords.size > 0) {
        const qWords = extractTopicWords(`${q.relatedTopic} ${q.question}`);
        let overlap = 0;
        for (const word of decisionTopicWords) {
          if (qWords.has(word)) overlap += 1;
        }
        if (overlap >= Math.min(2, decisionTopicWords.size)) {
          return true;
        }
      }
      return false;
    });

    if (matchedIdx !== -1) {
      const existing = nextQuestions[matchedIdx];
      if (PRIORITY_ORDER[decision.impact] < PRIORITY_ORDER[existing.priority]) {
        nextQuestions[matchedIdx] = {
          ...existing,
          priority: decision.impact,
        };
      }
      continue;
    }

    const formattedQuestion = decision.question.trim().endsWith("?")
      ? decision.question.trim()
      : `${decision.question.trim()}?`;
    nextQuestions.push({
      id: uniqueId("rule-q", qIds),
      question: formattedQuestion,
      priority: decision.impact,
      context: decision.whyItMatters,
      relatedTopic: decision.topic,
    });
  }

  return nextQuestions;
}

function pickBetterQuestion(
  existing: ClientQuestion,
  candidate: ClientQuestion,
): ClientQuestion {
  const priorityDiff =
    PRIORITY_ORDER[candidate.priority] - PRIORITY_ORDER[existing.priority];
  if (priorityDiff < 0) return candidate;
  if (priorityDiff > 0) return existing;
  return candidate.context.length > existing.context.length
    ? candidate
    : existing;
}

function deduplicateDeliverables(
  deliverables: readonly DeliverableItem[],
): DeliverableItem[] {
  const deduped: DeliverableItem[] = [];
  const indexByTitle = new Map<string, number>();

  for (const item of deliverables) {
    const titleKey = normalizeText(item.title);
    if (!titleKey) continue;

    const existingIdx = indexByTitle.get(titleKey);
    if (existingIdx === undefined) {
      indexByTitle.set(titleKey, deduped.length);
      deduped.push(item);
      continue;
    }

    const existing = deduped[existingIdx];
    const rankDiff =
      REQUIREMENT_STATUS_RANK[item.status] -
      REQUIREMENT_STATUS_RANK[existing.status];
    if (
      rankDiff < 0 ||
      (rankDiff === 0 && item.sourceQuote !== null && existing.sourceQuote === null) ||
      (rankDiff === 0 &&
        (item.sourceQuote !== null) === (existing.sourceQuote !== null) &&
        item.description.length > existing.description.length)
    ) {
      deduped[existingIdx] = item;
    }
  }

  return deduped;
}

/**
 * Drops objectively already-answered generic questions/decisions (e.g. asking
 * "Which mobile platform?" when both iOS and Android are explicitly stated),
 * while never removing useful follow-up questions.
 */
const SPECIFIC_PAYMENT_METHOD_PATTERN =
  /\b(?:stripe|paypal|square|razorpay|adyen|braintree|apple pay|google pay|credit card|debit card|card payment|cash on delivery|cod|bank transfer|wire transfer|upi|ach|sepa|pay at pickup|pay in store|pay on delivery)\b/gi;

const PAYMENT_FOLLOW_UP_PATTERN =
  /\b(?:refunds?|fees?|commissions?|settlements?|payouts?|chargebacks?|reconcil\w*|tax(?:es)?|gst|vat|receipts?|disputes?|currenc\w*|subscriptions?|recurring|split|escrow|installments?|emi|compliance|pci)\b/i;

const PAYMENT_SELECTION_QUESTION_PATTERN =
  /\b(?:which|what|how)\b.*\b(?:pay|payment\s+method|payment\s+option|payment\s+provider|payment\s+gateway|payment\s+processor)\b/i;

const PAYMENT_LOCAL_NEGATION_PATTERN =
  /\b(?:no|not|don't|do not|cannot|can't|won't|will not|without|never|neither|exclude|avoid|skip|disable|remove)\b/i;

const PAYMENT_LOCAL_HEDGE_PATTERN =
  /\b(?:maybe|perhaps|possibly|might|unsure|not sure|tbd|to be decided|if possible|optionally|either|prefer(?:ably)?|ideally|probably|eventually|later|phase\s*2)\b/i;

function hasUnambiguousSinglePaymentMethod(originalRequest: string): boolean {
  const re = new RegExp(SPECIFIC_PAYMENT_METHOD_PATTERN.source, "gi");
  const matches = Array.from(originalRequest.matchAll(re));
  const uniqueMethods = new Set(matches.map((m) => normalizeText(m[0])));
  if (uniqueMethods.size !== 1 || matches.length === 0) return false;
  if (/\b(?:multiple|various)\s+payment\b/i.test(originalRequest)) return false;

  const first = matches[0];
  const start = first.index ?? 0;
  const end = start + first[0].length;
  const leftBoundary = Math.max(
    originalRequest.lastIndexOf(".", start),
    originalRequest.lastIndexOf("!", start),
    originalRequest.lastIndexOf("?", start),
    originalRequest.lastIndexOf(";", start),
    originalRequest.lastIndexOf(",", start),
    originalRequest.lastIndexOf("\n", start),
  );
  const clauseStart = leftBoundary === -1 ? 0 : leftBoundary + 1;
  const afterRest = originalRequest.slice(end);
  const rightOffset = afterRest.search(/[.!?;,\n]/);
  const clauseEnd = rightOffset === -1 ? originalRequest.length : end + rightOffset;
  let clause = originalRequest.slice(clauseStart, clauseEnd);

  // Respect contrast conjunctions inside the same sentence.
  const contrastParts = clause.split(/\b(?:but|however|although|though)\b/i);
  if (contrastParts.length > 1) {
    const targetMethod = Array.from(uniqueMethods)[0];
    clause =
      contrastParts.find((part) => normalizeText(part).includes(targetMethod)) ??
      clause;
  }

  if (PAYMENT_LOCAL_NEGATION_PATTERN.test(clause)) return false;
  if (PAYMENT_LOCAL_HEDGE_PATTERN.test(clause)) return false;
  if (/\bor\b/i.test(clause)) return false;
  return true;
}

/**
 * Drops objectively already-answered generic questions/decisions (e.g. asking
 * "Which mobile platform?" when both iOS and Android are explicitly stated, or
 * asking which payment method to use when one unambiguous non-negated method
 * is stated), while never removing useful follow-up questions.
 */
function pruneAlreadyAnsweredDecisions(
  decisions: readonly MissingDecision[],
  originalRequest: string,
): MissingDecision[] {
  const explicitBothMobile =
    /\b(?:both\s+(?:ios\s+and\s+android|android\s+and\s+ios)|ios\s+and\s+android|android\s+and\s+ios)\b/i.test(
      originalRequest,
    );
  const unambiguousPayment = hasUnambiguousSinglePaymentMethod(originalRequest);

  return decisions.filter((decision) => {
    const bucket = getDecisionBucket(decision);
    if (explicitBothMobile && bucket === "platforms") {
      return false;
    }
    if (unambiguousPayment && bucket === "payment") {
      const combined = `${decision.topic} ${decision.question}`;
      const isGenericSelection =
        PAYMENT_SELECTION_QUESTION_PATTERN.test(decision.question) ||
        /^payment\s*(?:method|option|provider|gateway)?s?$/i.test(
          decision.topic.trim(),
        );
      if (isGenericSelection && !PAYMENT_FOLLOW_UP_PATTERN.test(combined)) {
        return false;
      }
    }
    return true;
  });
}

function deduplicateQuestions(
  questions: readonly ClientQuestion[],
): ClientQuestion[] {
  const deduped: ClientQuestion[] = [];
  const indexByKey = new Map<string, number>();

  for (const question of questions) {
    const exactKey = normalizeText(question.question);
    if (!exactKey) continue;

    const rawBucket = getQuestionSemanticBucket(question);
    const bucketKey = rawBucket ? `q:${rawBucket}` : null;
    const existingIdx =
      indexByKey.get(`exact:${exactKey}`) ??
      (bucketKey ? indexByKey.get(bucketKey) : undefined);

    if (existingIdx === undefined) {
      const nextIdx = deduped.length;
      deduped.push(question);
      indexByKey.set(`exact:${exactKey}`, nextIdx);
      if (bucketKey) indexByKey.set(bucketKey, nextIdx);
    } else {
      deduped[existingIdx] = pickBetterQuestion(deduped[existingIdx], question);
      indexByKey.set(`exact:${exactKey}`, existingIdx);
      if (bucketKey) indexByKey.set(bucketKey, existingIdx);
    }
  }

  return deduped.sort(
    (a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority],
  );
}

/**
 * Rule-based checks complementing Gemini extraction.
 * Adds relevant missing requirements, decisions, and prioritised client
 * questions without duplicating items already produced by Gemini.
 */
export function applyRuleBasedChecks(
  analysis: BriefAnalysis,
  originalRequest: string,
): BriefAnalysis {
  const requirements: RequirementItem[] = [...analysis.requirements];
  const missingDecisions: MissingDecision[] = [...analysis.missingDecisions];
  const clientQuestions: ClientQuestion[] = [...analysis.clientQuestions];
  let timelineNotes = analysis.projectBrief.timelineNotes;

  const reqIds = new Set(requirements.map((r) => r.id));
  const decIds = new Set(missingDecisions.map((d) => d.id));
  const qIds = new Set(clientQuestions.map((q) => q.id));

  const reqTexts = () =>
    requirements.map((r) => `${r.category} ${r.title} ${r.description}`);
  const qTexts = () =>
    clientQuestions.map((q) => `${q.relatedTopic} ${q.question}`);

  const hasDecisionBucket = (bucket: TopicBucket) =>
    missingDecisions.some((d) => getDecisionBucket(d) === bucket);

  const hasOnlineOrdering = ONLINE_ORDERING_PATTERN.test(originalRequest);
  const hasWebsite = WEBSITE_PATTERN.test(originalRequest);
  const isEducationDomain = EDUCATION_DOMAIN_PATTERN.test(originalRequest);
  const isProductContext =
    !isEducationDomain || hasOnlineOrdering;

  // Rule 1: Online ordering mentioned → check payment method.
  if (hasOnlineOrdering && !PAYMENT_METHOD_PATTERN.test(originalRequest)) {
    if (!hasSemanticOverlap(reqTexts(), ["payment"], 1)) {
      requirements.push({
        id: uniqueId("rule-req", reqIds),
        title: "Payment method and checkout flow",
        description:
          "Online ordering is requested, but no payment method or processor (or pay-later option) is specified.",
        category: "Payments & Checkout",
        status: "missing",
        sourceQuote: null,
        rationale:
          "Online ordering requires confirming whether customers pay online, which provider to integrate, or whether payment happens at pickup/delivery.",
      });
    }

    if (!hasDecisionBucket("payment")) {
      missingDecisions.push({
        id: uniqueId("rule-dec", decIds),
        topic: "Payment method",
        question:
          "How should customers pay for online orders, and is an online payment gateway needed?",
        whyItMatters:
          "Online ordering confirms order submission, not online payment processing. Deciding on payment method determines whether gateway integration, fees, compliance, and refund handling are in scope.",
        impact: "high",
        optionsToConsider: [
          "Pay at pickup / cash on delivery",
          "Online payment gateway (e.g. UPI, card, Razorpay, Stripe)",
          "Manual payment / bank transfer after order confirmation",
        ],
      });
    }

    if (!qTexts().some((t) => PAYMENT_DECISION_PATTERN.test(t))) {
      clientQuestions.push({
        id: uniqueId("rule-q", qIds),
        question:
          "Which payment methods should online ordering support (e.g. card gateway, pay at pickup, or cash on delivery)?",
        priority: "high",
        context:
          "Online ordering was mentioned without specifying how or when customers pay.",
        relatedTopic: "Payment & Delivery",
      });
    }
  }

  // Rule 2: Online ordering mentioned → check delivery vs. pickup.
  if (hasOnlineOrdering && !FULFILMENT_PATTERN.test(originalRequest)) {
    const fulfilmentKeywords = ["delivery", "pickup", "fulfil", "shipping"];

    if (!hasSemanticOverlap(reqTexts(), fulfilmentKeywords, 1)) {
      requirements.push({
        id: uniqueId("rule-req", reqIds),
        title: "Order fulfilment (delivery vs. pickup)",
        description:
          "Online ordering is requested, but it is not stated whether orders are fulfilled via delivery, pickup, shipping, or digital delivery.",
        category: "Payments & Checkout",
        status: "missing",
        sourceQuote: null,
        rationale:
          "Fulfilment rules determine checkout address fields, delivery zones or fees, scheduling slots, and order status notifications.",
      });
    }

    if (!hasDecisionBucket("fulfilment")) {
      missingDecisions.push({
        id: uniqueId("rule-dec", decIds),
        topic: "Delivery vs. pickup",
        question:
          "Will online orders support delivery, in-store pickup, shipping, or a combination?",
        whyItMatters:
          "This directly shapes checkout complexity, shipping/delivery fee calculation, address validation, and operational notifications.",
        impact: "high",
        optionsToConsider: [
          "Pickup only",
          "Local delivery only (with defined zones/fees)",
          "Both pickup and delivery",
          "Carrier shipping",
        ],
      });
    }

    if (!qTexts().some((t) => FULFILMENT_DECISION_PATTERN.test(t))) {
      clientQuestions.push({
        id: uniqueId("rule-q", qIds),
        question:
          "Should online orders support delivery, pickup, or both—and are there specific delivery zones, fees, or time slots?",
        priority: "high",
        context:
          "Online ordering was mentioned without clarifying how orders reach customers.",
        relatedTopic: "Payment & Delivery",
      });
    }
  }

  // Rule 3: Website requested → check required pages & content ownership.
  if (hasWebsite) {
    if (!REQUIRED_PAGES_PATTERN.test(originalRequest)) {
      if (!hasSemanticOverlap(reqTexts(), ["pages", "sitemap"], 1)) {
        requirements.push({
          id: uniqueId("rule-req", reqIds),
          title: "Required pages and site structure",
          description:
            "A website is requested, but the specific pages, sections, or sitemap are not defined.",
          category: "Scope",
          status: "missing",
          sourceQuote: null,
          rationale:
            "Clarifying the page list early keeps design, development, and testing scope aligned without assuming unrequested pages.",
        });
      }

      if (!hasDecisionBucket("pages")) {
        missingDecisions.push({
          id: uniqueId("rule-dec", decIds),
          topic:
            isEducationDomain && !hasOnlineOrdering
              ? "Required student portal pages"
              : "Required pages",
          question:
            isEducationDomain && !hasOnlineOrdering
              ? "Which student portal pages and views are required for the initial launch?"
              : "Which exact pages or key views need to be included in the initial launch?",
          whyItMatters:
            "Page count and structure drive layout design effort, navigation architecture, and launch readiness scope.",
          impact: "high",
          optionsToConsider:
            isEducationDomain && !hasOnlineOrdering
              ? [
                  "Core student portal views only (covering stated modules)",
                  "Additional institutional pages (e.g. Home, About, Contact, Notices)",
                  "Phased launch with secondary pages later",
                ]
              : [
                  "Single-page landing site",
                  "Core multi-page site (list exact pages)",
                  "Phased launch with secondary pages later",
                ],
        });
      }

      if (!qTexts().some((t) => REQUIRED_PAGES_DECISION_PATTERN.test(t))) {
        clientQuestions.push({
          id: uniqueId("rule-q", qIds),
          question:
            isEducationDomain && !hasOnlineOrdering
              ? "Which student portal pages and views are required for launch beyond the features already mentioned?"
              : hasOnlineOrdering || PRODUCTS_MENTION_PATTERN.test(originalRequest)
                ? "Which specific pages or views are required for launch (for example Home, About, Contact, or product pages)?"
                : "Which specific pages or views are required for launch (for example Home, About, Contact, or key workflow views)?",
          priority: "high",
          context:
            "A website was requested without listing the required pages or sitemap.",
          relatedTopic: "Scope",
        });
      }
    }

    if (!CONTENT_OWNERSHIP_PATTERN.test(originalRequest)) {
      const mentionsProducts =
        isProductContext && PRODUCTS_MENTION_PATTERN.test(originalRequest);
      const useAcademicTerms = isEducationDomain && !hasOnlineOrdering;

      if (!hasSemanticOverlap(reqTexts(), ["content", "ownership"], 2) &&
          !hasSemanticOverlap(reqTexts(), ["copywriting"], 1) &&
          !hasSemanticOverlap(reqTexts(), ["content", "assets"], 2) &&
          !hasSemanticOverlap(reqTexts(), ["images", "descriptions"], 2) &&
          !hasSemanticOverlap(reqTexts(), ["educational", "content"], 2)) {
        requirements.push({
          id: uniqueId("rule-req", reqIds),
          title: useAcademicTerms
            ? "Educational content, study materials, and branding provider"
            : mentionsProducts
              ? "Product images, descriptions, and content provider"
              : "Content and asset ownership",
          description: useAcademicTerms
            ? "It is not specified who will supply study materials, academic documents, institutional branding, and educational content."
            : mentionsProducts
              ? "It is not specified who will provide product images, descriptions, copy, and branding assets."
              : "It is not specified who will supply website copy, photography, logos, and other launch assets.",
          category: "Content & Assets",
          status: "missing",
          sourceQuote: null,
          rationale: useAcademicTerms
            ? "Clarifying who prepares and uploads study materials, academic documents, and institutional branding keeps content readiness on schedule."
            : mentionsProducts
              ? "Unassigned copy, product photography, and description ownership is a frequent source of launch delays and scope ambiguity."
              : "Unassigned copy, media, and brand asset ownership is a frequent source of launch delays and scope ambiguity.",
        });
      }

      if (!hasDecisionBucket("content")) {
        missingDecisions.push({
          id: uniqueId("rule-dec", decIds),
          topic: useAcademicTerms
            ? "Study materials and educational content provider"
            : mentionsProducts
              ? "Product images and descriptions provider"
              : "Content ownership",
          question: useAcademicTerms
            ? "Who will provide and maintain the study materials, academic documents, institutional branding, and educational content?"
            : mentionsProducts
              ? "Who will provide the product images, descriptions, written copy, and brand assets?"
              : "Who will provide and approve the written copy, images, and brand assets?",
          whyItMatters: useAcademicTerms
            ? "Launch readiness and portal workflows depend on who supplies, reviews, and updates academic documents and educational content."
            : mentionsProducts
              ? "Timeline estimates and project scope change significantly if photography, product copywriting, or media sourcing is included."
              : "Timeline estimates and project scope change significantly if copywriting, photography, or media sourcing is included.",
          impact: "medium",
          optionsToConsider: useAcademicTerms
            ? [
                "Institution supplies academic documents, study materials, and branding",
                "Faculty or staff upload study materials directly through the portal",
                "Initial launch uses sample academic documents pending final content",
              ]
            : mentionsProducts
              ? [
                  "Client supplies final product images and descriptions",
                  "Developer builds with placeholders pending client assets",
                  "Separate copywriting/photography engagement",
                ]
              : [
                  "Client supplies final copy, media, and brand assets",
                  "Developer builds with placeholders pending client assets",
                  "Separate content/design sourcing engagement",
                ],
        });
      }

      if (!qTexts().some((t) => CONTENT_OWNERSHIP_DECISION_PATTERN.test(t))) {
        clientQuestions.push({
          id: uniqueId("rule-q", qIds),
          question: useAcademicTerms
            ? "Who will provide and manage the study materials, academic documents, institutional branding, and educational content?"
            : mentionsProducts
              ? "Who will provide the product images, descriptions, and brand assets, and when will they be ready?"
              : "Who will provide the written copy, photography, and brand assets, and when will they be ready?",
          priority: "medium",
          context: useAcademicTerms
            ? "Ownership of academic documents and educational content is not stated and directly affects launch readiness."
            : "Content and asset ownership is not stated in the request and directly affects launch scheduling.",
          relatedTopic: "Content & Assets",
        });
      }
    }
  }

  // Rule 4: Deadline mentioned without a year → flag as unclear, never infer year.
  const deadlineMatch = originalRequest.match(DEADLINE_WITHOUT_YEAR_PATTERN);
  if (deadlineMatch && !EXPLICIT_YEAR_PATTERN.test(deadlineMatch[0])) {
    const exactPhrase = findExactQuote(originalRequest, deadlineMatch[0]);
    const hasYearAnywhereInRequest = EXPLICIT_YEAR_PATTERN.test(originalRequest);

    if (exactPhrase && !hasYearAnywhereInRequest) {
      if (!hasSemanticOverlap(reqTexts(), ["deadline", "year"], 2) &&
          !hasSemanticOverlap(reqTexts(), ["year", "missing"], 2) &&
          !hasSemanticOverlap(reqTexts(), ["timeline", "year"], 2)) {
        requirements.push({
          id: uniqueId("rule-req", reqIds),
          title: "Target deadline year not specified",
          description:
            "A target date or period is mentioned without specifying the calendar year.",
          category: "Timeline",
          status: "unclear",
          sourceQuote: exactPhrase,
          rationale:
            "The client did not state a year for this deadline; BriefReady does not infer or assume a calendar year.",
        });
      }

      if (!hasDecisionBucket("deadline-year")) {
        missingDecisions.push({
          id: uniqueId("rule-dec", decIds),
          topic: "Deadline year",
          question: `Which exact date and calendar year does "${exactPhrase}" refer to?`,
          whyItMatters:
            "Without a confirmed year and date, kickoff scheduling, milestones, and feasibility cannot be assessed reliably.",
          impact: "high",
          optionsToConsider: [
            "Confirm exact calendar date including year",
            "Confirm whether the date is a hard launch or flexible target",
          ],
        });
      }

      if (!qTexts().some((t) => DEADLINE_YEAR_DECISION_PATTERN.test(t))) {
        clientQuestions.push({
          id: uniqueId("rule-q", qIds),
          question: `Can you confirm the exact target date and year for "${exactPhrase}", and whether it is a hard deadline?`,
          priority: "high",
          context:
            "A deadline expression was provided without a calendar year; no year was assumed.",
          relatedTopic: "Timeline",
        });
      }

      const yearNote =
        "Deadline year was not specified in the original client request and must be confirmed.";
      if (!timelineNotes.toLowerCase().includes("year")) {
        timelineNotes = timelineNotes.trim()
          ? `${timelineNotes.trim()} ${yearNote}`
          : yearNote;
      }
    }
  }

  // Rule 4b: Explicit project duration stated without a start date or calendar deadline.
  // Note: the stated duration itself stays Confirmed; only the missing start date / calendar deadline is flagged.
  const durationMatch = originalRequest.match(EXPLICIT_DURATION_PATTERN);
  if (
    durationMatch &&
    !EXPLICIT_START_DATE_PATTERN.test(originalRequest) &&
    !EXPLICIT_YEAR_PATTERN.test(originalRequest)
  ) {
    const exactDuration = findExactQuote(originalRequest, durationMatch[0]);
    if (exactDuration) {
      if (!hasDecisionBucket("timeline-start")) {
        missingDecisions.push({
          id: uniqueId("rule-dec", decIds),
          topic: "Project start date and calendar deadline",
          question: `When does the "${exactDuration}" timeline begin, and what is the resulting calendar deadline?`,
          whyItMatters:
            "The duration itself is confirmed, but milestones, resource planning, and the final completion date cannot be scheduled without a confirmed start date.",
          impact: "high",
          optionsToConsider: [
            "Confirm the exact kickoff/start date",
            "Confirm whether the calendar deadline is fixed or flexible",
          ],
        });
      }

      if (!qTexts().some((t) => TIMELINE_START_DECISION_PATTERN.test(t))) {
        clientQuestions.push({
          id: uniqueId("rule-q", qIds),
          question: `When does the "${exactDuration}" project timeline begin, and is there a fixed calendar completion date?`,
          priority: "high",
          context:
            "The duration is explicitly stated, but no starting date or calendar deadline was provided.",
          relatedTopic: "Timeline",
        });
      }

      const startDateNote =
        "Project start date and resulting calendar deadline were not specified and must be confirmed.";
      if (
        !timelineNotes.toLowerCase().includes("start date") &&
        !timelineNotes.toLowerCase().includes("starting date")
      ) {
        timelineNotes = timelineNotes.trim()
          ? `${timelineNotes.trim()} ${startDateNote}`
          : startDateNote;
      }
    }
  }

  // Rule 5: Vague design words without concrete references → flag as unclear.
  const vagueMatchText = findVagueDesignMatch(originalRequest);
  if (vagueMatchText && !DESIGN_REFERENCE_PATTERN.test(originalRequest)) {
    const exactDesignPhrase = findExactQuote(originalRequest, vagueMatchText);
    if (exactDesignPhrase) {
      const hasUnclearVagueWithQuote = requirements.some(
        (r) =>
          r.status === "unclear" &&
          r.sourceQuote !== null &&
          findVagueDesignMatch(r.sourceQuote) !== null,
      );

      if (!hasUnclearVagueWithQuote) {
        const unquotedUnclearDesignIdx = requirements.findIndex(
          (r) =>
            r.status === "unclear" &&
            r.sourceQuote === null &&
            DESIGN_ITEM_PATTERN.test(`${r.category} ${r.title}`),
        );

        if (unquotedUnclearDesignIdx >= 0) {
          requirements[unquotedUnclearDesignIdx] = {
            ...requirements[unquotedUnclearDesignIdx],
            sourceQuote: exactDesignPhrase,
          };
        } else {
          requirements.push({
            id: uniqueId("rule-req", reqIds),
            title: "Subjective visual design direction",
            description:
              "Design expectations rely on subjective terms without concrete visual references, brand guidelines, or measurable acceptance criteria.",
            category: "Design",
            status: "unclear",
            sourceQuote: exactDesignPhrase,
            rationale:
              "Terms like this mean different things to different stakeholders and should be grounded in examples or brand guidelines before design begins.",
          });
        }
      }
    }

    if (!hasSemanticOverlap(qTexts(), ["design", "reference"], 1) &&
        !hasSemanticOverlap(qTexts(), ["brand", "guideline"], 1) &&
        !hasSemanticOverlap(qTexts(), ["visual", "example"], 1)) {
      clientQuestions.push({
        id: uniqueId("rule-q", qIds),
        question:
          "Could you share 2–3 reference sites or any existing brand guidelines to clarify what the desired look and feel means to you?",
        priority: "medium",
        context:
          "Subjective design words were used without concrete visual references or acceptance criteria.",
        relatedTopic: "Acceptance Criteria",
      });
    }
  }

  // Rule 6: Multi-role / portal / management / SaaS / healthcare → check authentication & role permissions.
  if (
    MULTI_ROLE_PORTAL_PATTERN.test(originalRequest) &&
    !AUTH_ROLES_MENTIONED_PATTERN.test(originalRequest)
  ) {
    if (!hasSemanticOverlap(reqTexts(), ["authentication"], 1) &&
        !hasSemanticOverlap(reqTexts(), ["permissions"], 1) &&
        !hasSemanticOverlap(reqTexts(), ["roles"], 1)) {
      requirements.push({
        id: uniqueId("rule-req", reqIds),
        title: "User authentication, roles, and permissions",
        description:
          "The request describes role-specific features or private user data without specifying how users sign in or who can view, upload, publish, or manage data.",
        category: "Authentication & Permissions",
        status: "missing",
        sourceQuote: null,
        rationale:
          "Access rules define security boundaries, admin workflows, and which dashboards or actions each user type sees.",
      });
    }

    if (!hasDecisionBucket("auth-roles")) {
      missingDecisions.push({
        id: uniqueId("rule-dec", decIds),
        topic: "User authentication and role permissions",
        question:
          "How should users sign in, and which roles can view, upload, edit, or publish records?",
        whyItMatters:
          "Role boundaries and sign-in methods directly affect security, data privacy, and the number of dashboards or workflows required.",
        impact: "high",
        optionsToConsider: [
          "Email/password login with role-based access",
          "Single sign-on (SSO / institutional email / Google)",
          "Separate admin/staff permissions for publishing and uploads",
        ],
      });
    }

    if (!qTexts().some((t) => AUTH_ROLES_DECISION_PATTERN.test(t))) {
      const askSeparatePortals =
        isEducationDomain && !SEPARATE_PORTALS_MENTIONED_PATTERN.test(originalRequest);
      clientQuestions.push({
        id: uniqueId("rule-q", qIds),
        question: askSeparatePortals
          ? "Do faculty and administrators need separate portals to manage and publish records, and how should users sign in?"
          : "Which user roles will use the system (for example, end users, staff, or administrators), how should they sign in, and who can create, edit, or publish data?",
        priority: "high",
        context: askSeparatePortals
          ? "Clarifying whether faculty and administrators need separate portals shapes security boundaries, dashboards, and total build scope."
          : "Access control and sign-in rules determine security, data ownership, and workflow scope.",
        relatedTopic: "Authentication & Permissions",
      });
    }
  }

  // Rule 7: Mobile app requested without target platforms → flag iOS/Android choice.
  if (
    MOBILE_APP_PATTERN.test(originalRequest) &&
    !MOBILE_PLATFORM_SPECIFIED_PATTERN.test(originalRequest)
  ) {
    if (!hasDecisionBucket("platforms")) {
      missingDecisions.push({
        id: uniqueId("rule-dec", decIds),
        topic: "Target mobile platforms",
        question:
          "Should the mobile app launch on iOS, Android, or both platforms?",
        whyItMatters:
          "Platform choice determines development approach, app store review timelines, testing effort, and launch cost.",
        impact: "high",
        optionsToConsider: [
          "Android only",
          "iOS only",
          "Both iOS and Android (cross-platform or native)",
        ],
      });
    }

    if (!qTexts().some((t) => PLATFORM_DECISION_PATTERN.test(t))) {
      clientQuestions.push({
        id: uniqueId("rule-q", qIds),
        question:
          "Should the mobile app support Android, iOS, or both at launch?",
        priority: "high",
        context:
          "No target mobile platform was stated; this directly affects schedule and budget.",
        relatedTopic: "Target Platforms",
      });
    }
  }

  // Rule 8: Healthcare / patient data without privacy/compliance requirements → flag jurisdiction-neutral compliance.
  if (
    HEALTHCARE_DATA_PATTERN.test(originalRequest) &&
    !PRIVACY_COMPLIANCE_MENTIONED_PATTERN.test(originalRequest)
  ) {
    if (!hasDecisionBucket("privacy")) {
      missingDecisions.push({
        id: uniqueId("rule-dec", decIds),
        topic: "Applicable privacy and healthcare compliance",
        question:
          "Which jurisdictional privacy, data protection, and healthcare regulatory requirements apply to patient and appointment data?",
        whyItMatters:
          "Applicable laws and policies vary by region and directly affect encryption, access logs, consent, hosting region, and data retention.",
        impact: "high",
        optionsToConsider: [
          "Specify applicable local or regional healthcare/privacy laws",
          "Define patient consent, retention, and audit-logging rules",
          "Clarify whether sensitive clinical records are stored",
        ],
      });
    }

    if (!qTexts().some((t) => PRIVACY_DECISION_PATTERN.test(t))) {
      clientQuestions.push({
        id: uniqueId("rule-q", qIds),
        question:
          "Which privacy, data protection, or healthcare compliance rules apply in your region/jurisdiction (for example, consent, access logs, and data retention)?",
        priority: "high",
        context:
          "Medical and appointment workflows handle sensitive personal data; requirements depend on applicable local regulations rather than assuming a single standard.",
        relatedTopic: "Privacy & Compliance",
      });
    }
  }

  // Rule 9: Missing budget or missing timeline (kept concise, never invented).
  if (!BUDGET_PATTERN.test(originalRequest)) {
    if (!hasSemanticOverlap(reqTexts(), ["budget"], 1)) {
      requirements.push({
        id: uniqueId("rule-req", reqIds),
        title: "Budget",
        description: "No budget or cost range was specified in the request.",
        category: "Budget",
        status: "missing",
        sourceQuote: null,
        rationale:
          "Knowing the expected budget range helps right-size scope and phasing without inventing cost commitments.",
      });
    }

    if (!missingDecisions.some((d) => BUDGET_DECISION_PATTERN.test(`${d.topic} ${d.question}`))) {
      missingDecisions.push({
        id: uniqueId("rule-dec", decIds),
        topic: "Budget range",
        question: "What is the expected budget range for this project?",
        whyItMatters:
          "A realistic budget range helps right-size features, architecture, and launch phases without over- or under-scoping.",
        impact: "medium",
        optionsToConsider: [
          "Share an approximate budget range",
          "Prioritise must-have features for phase one vs. later",
        ],
      });
    }

    if (!qTexts().some((t) => BUDGET_DECISION_PATTERN.test(t))) {
      clientQuestions.push({
        id: uniqueId("rule-q", qIds),
        question:
          "Do you have a target budget range in mind so we can recommend the right scope for launch?",
        priority: "medium",
        context:
          "No budget was mentioned in the request; confirming it early prevents mismatched scope proposals.",
        relatedTopic: "Budget",
      });
    }
  }

  if (!ANY_TIMELINE_PATTERN.test(originalRequest)) {
    if (!hasSemanticOverlap(reqTexts(), ["timeline"], 1) &&
        !hasSemanticOverlap(reqTexts(), ["deadline"], 1)) {
      requirements.push({
        id: uniqueId("rule-req", reqIds),
        title: "Timeline",
        description: "No target deadline, launch date, or duration was specified.",
        category: "Timeline",
        status: "missing",
        sourceQuote: null,
        rationale:
          "No timeline was provided in the request; BriefReady does not invent deadlines or calendar years.",
      });
    }

    if (!missingDecisions.some((d) => TIMELINE_DECISION_PATTERN.test(`${d.topic} ${d.question}`))) {
      missingDecisions.push({
        id: uniqueId("rule-dec", decIds),
        topic: "Target launch timeline",
        question: "What is the target launch date (including calendar year) or timeline?",
        whyItMatters:
          "A clear schedule establishes milestones, staffing needs, and whether features should ship in phases.",
        impact: "medium",
        optionsToConsider: [
          "Confirm a target launch date with year",
          "Confirm whether the timeline is fixed or flexible",
        ],
      });
    }

    if (!qTexts().some((t) => TIMELINE_DECISION_PATTERN.test(t))) {
      clientQuestions.push({
        id: uniqueId("rule-q", qIds),
        question:
          "When would you like to launch (including the year), and is that date fixed or flexible?",
        priority: "medium",
        context:
          "No timeline or deadline was stated in the request.",
        relatedTopic: "Timeline",
      });
    }
  }

  // Rule 10: General project type (application/platform/software) is Confirmed with exact quote;
  // delivery platform (web/mobile/desktop) is Missing unless explicitly specified.
  const genericAppMatch = originalRequest.match(GENERIC_APPLICATION_PATTERN);
  if (genericAppMatch && !SPECIFIC_PROJECT_TYPE_PATTERN.test(originalRequest)) {
    const exactTypeQuote = findExactQuote(originalRequest, genericAppMatch[0]);
    if (exactTypeQuote) {
      const existingTypeIdx = requirements.findIndex((r) =>
        /\bproject type\b/i.test(r.title),
      );
      if (existingTypeIdx >= 0) {
        if (requirements[existingTypeIdx].status === "unclear") {
          requirements[existingTypeIdx] = {
            ...requirements[existingTypeIdx],
            status: "confirmed",
            sourceQuote: exactTypeQuote,
            rationale:
              "The general project type is explicitly stated by the client; only the delivery platform remains unspecified.",
          };
        }
      } else {
        requirements.push({
          id: uniqueId("rule-req", reqIds),
          title: "Project type",
          description: `A general software project type ("${exactTypeQuote}") is requested.`,
          category: "Scope",
          status: "confirmed",
          sourceQuote: exactTypeQuote,
          rationale:
            "The general project type is explicitly stated by the client; the delivery platform (web, mobile, desktop) is tracked separately as missing.",
        });
      }
    }

    if (!hasSemanticOverlap(reqTexts(), ["delivery", "platform"], 2)) {
      requirements.push({
        id: uniqueId("rule-req", reqIds),
        title: "Delivery platform",
        description:
          "The target delivery platform (web, mobile, desktop, or a combination) is not specified.",
        category: "Scope",
        status: "missing",
        sourceQuote: null,
        rationale:
          "The general project type is confirmed, but the delivery platform must be decided before architecture and effort estimation.",
      });
    }

    if (!hasDecisionBucket("delivery-platform")) {
      missingDecisions.push({
        id: uniqueId("rule-dec", decIds),
        topic: "Delivery platform",
        question:
          "Which delivery platform should this launch on (web, mobile, desktop, or a combination)?",
        whyItMatters:
          "Delivery platform choice directly drives architecture, UI design, testing effort, and launch timeline.",
        impact: "high",
        optionsToConsider: [
          "Web application",
          "Mobile application (iOS/Android)",
          "Desktop application",
          "Cross-platform combination",
        ],
      });
    }

    if (!qTexts().some((t) => DELIVERY_PLATFORM_DECISION_PATTERN.test(t))) {
      clientQuestions.push({
        id: uniqueId("rule-q", qIds),
        question:
          "Which delivery platform should this launch on (for example, web, mobile, desktop, or a combination)?",
        priority: "high",
        context:
          "The general project type is confirmed, but the delivery platform shapes architecture, timeline, and budget.",
        relatedTopic: "Scope",
      });
    }
  }

  if (
    GENERIC_BUSINESS_TYPE_PATTERN.test(originalRequest) &&
    !SPECIFIC_BUSINESS_DOMAIN_PATTERN.test(originalRequest)
  ) {
    if (!hasSemanticOverlap(reqTexts(), ["business", "type"], 2)) {
      requirements.push({
        id: uniqueId("rule-req", reqIds),
        title: "Business type",
        description:
          "A business/shop website is requested, but the specific industry or type of business is not provided.",
        category: "Context",
        status: "missing",
        sourceQuote: null,
        rationale:
          "Knowing what the business sells or does determines the site structure, content, and required workflows.",
      });
    }

    if (!qTexts().some((t) => /\bbusiness type|industry|what does your (?:business|shop|company)\b/i.test(t))) {
      clientQuestions.push({
        id: uniqueId("rule-q", qIds),
        question:
          "What type of business or industry is this for, and what products or services do you offer?",
        priority: "high",
        context:
          "Understanding the business helps shape the right layout, pages, and features.",
        relatedTopic: "Context",
      });
    }
  }

  if (!EXPLICIT_OBJECTIVE_PATTERN.test(originalRequest)) {
    if (!hasSemanticOverlap(reqTexts(), ["objective"], 1)) {
      requirements.push({
        id: uniqueId("rule-req", reqIds),
        title: "Project objective",
        description:
          "The core problem to solve or primary business objective is not stated.",
        category: "Scope",
        status: "missing",
        sourceQuote: null,
        rationale:
          "Clarifying the goal ensures proposed features directly support the outcome you need.",
      });
    }

    if (!qTexts().some((t) => /\bobjective|primary goal|problem.*solve|achieve\b/i.test(t))) {
      clientQuestions.push({
        id: uniqueId("rule-q", qIds),
        question:
          "What is the main goal of this project or the key problem you want it to solve?",
        priority: "high",
        context:
          "A clear objective keeps the scope focused on what matters most.",
        relatedTopic: "Scope",
      });
    }
  }

  if (!EXPLICIT_AUDIENCE_PATTERN.test(originalRequest)) {
    if (!hasSemanticOverlap(reqTexts(), ["target", "audience"], 2) &&
        !hasSemanticOverlap(reqTexts(), ["audience"], 1)) {
      requirements.push({
        id: uniqueId("rule-req", reqIds),
        title: "Target audience",
        description:
          "The intended users or target audience are not specified in the request.",
        category: "Context",
        status: "missing",
        sourceQuote: null,
        rationale:
          "User needs and workflows vary significantly depending on who will use the product.",
      });
    }

    if (!qTexts().some((t) => /\btarget audience|who will use|intended users\b/i.test(t))) {
      clientQuestions.push({
        id: uniqueId("rule-q", qIds),
        question:
          "Who are the primary users or target audience for this project?",
        priority: "high",
        context:
          "Defining the audience helps tailor the user experience and access flows.",
        relatedTopic: "Context",
      });
    }
  }

  if (!EXPLICIT_FEATURE_PATTERN.test(originalRequest)) {
    if (!hasSemanticOverlap(reqTexts(), ["features"], 1) &&
        !hasSemanticOverlap(reqTexts(), ["functionality"], 1)) {
      requirements.push({
        id: uniqueId("rule-req", reqIds),
        title: hasWebsite ? "Website features" : "Core features",
        description:
          "No specific features, user actions, or workflows were listed in the request.",
        category: "Core Functionality",
        status: "missing",
        sourceQuote: null,
        rationale:
          "Listing must-have features is essential before estimating scope, effort, and timeline.",
      });
    }

    if (!qTexts().some((t) => /\bkey features|core features|must-have features|main features\b/i.test(t))) {
      clientQuestions.push({
        id: uniqueId("rule-q", qIds),
        question:
          "What are the must-have features or actions users should be able to perform in the first version?",
        priority: "high",
        context:
          "Core features define development scope, estimates, and launch readiness.",
        relatedTopic: "Core Functionality",
      });
    }
  }

  const finalDecisions = pruneAlreadyAnsweredDecisions(
    deduplicateMissingDecisions(missingDecisions),
    originalRequest,
  );
  const synchronizedQuestions = ensureQuestionsForMissingDecisions(
    finalDecisions,
    clientQuestions,
    qIds,
  );

  return {
    ...analysis,
    projectBrief: {
      ...analysis.projectBrief,
      timelineNotes,
    },
    requirements: deduplicateRequirements(requirements),
    deliverables: deduplicateDeliverables(analysis.deliverables),
    missingDecisions: finalDecisions,
    clientQuestions: deduplicateQuestions(synchronizedQuestions),
  };
}
