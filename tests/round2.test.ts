import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ApiError } from "@google/genai";
import { POST as analyseReplyPost } from "@/app/api/analyse-reply/route";
import {
  formatBriefAsMarkdown,
  formatFullAnalysisAsMarkdown,
  formatQuestionsForClient,
} from "@/lib/formatters/brief-export";
import {
  MAX_REPLY_LENGTH,
  type AppliedReplyUpdate,
  type BriefAnalysis,
  type ClientQuestion,
  type EditableProjectBrief,
  type ReplyAnalysisResponse,
} from "@/lib/schemas/brief";
import {
  findQuotePosition,
  verifyAnalysisEvidence,
} from "@/lib/server/evidence-verifier";
import {
  analyseClientRequest,
  DEFAULT_FALLBACK_MODEL,
  DEFAULT_GEMINI_MODEL,
  type GeminiClientLike,
} from "@/lib/server/gemini-service";
import {
  createRateLimiter,
  getRateLimitDiagnostics,
} from "@/lib/server/rate-limiter";
import {
  analyseClientReply,
  verifyReplyProposals,
} from "@/lib/server/reply-service";
import { applyRuleBasedChecks } from "@/lib/server/rule-checks";
import {
  findMatchingQuestionIdsForProposal,
  getBlockingPriority,
  getQuestionPrioritySummary,
} from "@/lib/utils/priorities";
import { findAllQuoteMatches, findExactQuoteMatch } from "@/lib/utils/quote-match";

function makeBrief(
  overrides: Partial<EditableProjectBrief> = {},
): EditableProjectBrief {
  return {
    projectTitle: "Local Bakery Ordering Website",
    executiveSummary:
      "Mobile-friendly website with online ordering for cakes and pastries.",
    primaryObjective: "Enable customers to place online orders.",
    targetAudience: "Local bakery customers.",
    timelineNotes: "Target launch May 15 (year not specified).",
    budgetNotes: "Not specified in the client request.",
    technicalConstraints: "Mobile-friendly web experience.",
    outOfScope: "Not specified in the client request.",
    ...overrides,
  };
}

function makeBaseAnalysis(overrides: Partial<BriefAnalysis> = {}): BriefAnalysis {
  return {
    projectBrief: makeBrief(),
    requirements: [],
    deliverables: [],
    missingDecisions: [],
    clientQuestions: [],
    ...overrides,
  };
}

describe("Round 2 — Improvement 1: Click-to-highlight & quote positions", () => {
  it("computes exact start/end character offsets for single and repeated occurrences", () => {
    const source =
      "We need online ordering for cakes, and online ordering for pastries too.";
    const first = findExactQuoteMatch(source, "online ordering");
    assert.deepEqual(first, {
      quote: "online ordering",
      start: 8,
      end: 23,
    });

    const all = findAllQuoteMatches(source, "ONLINE ORDERING");
    assert.equal(all.length, 2);
    assert.deepEqual(all[0], { quote: "online ordering", start: 8, end: 23 });
    assert.deepEqual(all[1], { quote: "online ordering", start: 39, end: 54 });
    assert.equal(source.slice(all[1].start, all[1].end), "online ordering");

    const pos = findQuotePosition(source, "cakes");
    assert.deepEqual(pos, { quote: "cakes", start: 28, end: 33 });
  });

  it("returns empty results safely for unmatched quotes without fabricating highlights", () => {
    const source = "We need a mobile-friendly bakery website.";
    assert.deepEqual(findAllQuoteMatches(source, "subscription billing"), []);
    assert.equal(findQuotePosition(source, "subscription billing"), null);
  });
});

describe("Round 2 — Improvement 2: P1 / P2 / P3 blocking priority system", () => {
  it("assigns P1/P2/P3 by actual blocking impact, not blindly mirroring high/medium/low", () => {
    const questions: ClientQuestion[] = [
      {
        id: "q-pay",
        question: "Which payment method should online ordering support?",
        priority: "high",
        context: "Checkout cannot be architected without payment rules.",
        relatedTopic: "Payment & Delivery",
      },
      {
        id: "q-year",
        question: "Which calendar year is intended for the May 15 launch?",
        priority: "high", // high in schema, but planning/schedule -> P2
        context: "Needed for scheduling milestones.",
        relatedTopic: "Timeline",
      },
      {
        id: "q-budget",
        question: "What is the expected budget range?",
        priority: "medium",
        context: "Affects scope sizing.",
        relatedTopic: "Budget",
      },
      {
        id: "q-style",
        question: "Could you share 2 reference sites for the visual style?",
        priority: "medium",
        context: "Clarifies aesthetic preference.",
        relatedTopic: "Design preference",
      },
    ];

    assert.equal(getBlockingPriority(questions[0]), "P1");
    assert.equal(getBlockingPriority(questions[1]), "P2");
    assert.equal(getBlockingPriority(questions[2]), "P2");
    assert.equal(getBlockingPriority(questions[3]), "P3");

    const beforeResolve = getQuestionPrioritySummary(questions, new Set());
    assert.equal(beforeResolve.total, 4);
    assert.equal(beforeResolve.unanswered, 4);
    assert.equal(beforeResolve.unansweredByTier.P1, 1);
    assert.equal(beforeResolve.unansweredByTier.P2, 2);
    assert.equal(beforeResolve.unansweredByTier.P3, 1);

    const afterResolve = getQuestionPrioritySummary(
      questions,
      new Set(["q-pay"]),
    );
    assert.equal(afterResolve.resolved, 1);
    assert.equal(afterResolve.unanswered, 3);
    assert.equal(afterResolve.unansweredByTier.P1, 0);

    const exported = formatQuestionsForClient(questions, new Set(["q-pay"]));
    assert.match(exported, /\[P1 · Blocks starting\] \[HIGH\] \(RESOLVED\)/);
    assert.match(exported, /\[P2 · Blocks delivery planning\]/);
    assert.match(exported, /\[P3 · Refinement\]/);
  });
});

describe("Round 2 — Improvement 3: Client-reply verification, approval & contradictions", () => {
  const originalRequest =
    "We need a bakery website with online ordering by May 15. No online payment needed.";
  const currentBrief = makeBrief({
    outOfScope: "Online payment integration excluded.",
  });

  it("verifies clarifying reply quotes with exact character offsets and keeps originalQuote separate", () => {
    const reply = "Orders will be pickup only, and we want to launch by May 15 2027.";
    const raw: ReplyAnalysisResponse = {
      summary: "Client clarified fulfilment and launch year.",
      proposals: [
        {
          id: "prop-1",
          kind: "clarification",
          title: "Confirm launch year",
          targetField: "timelineNotes",
          currentValue: "outdated value overwritten by verifier",
          proposedValue: "Target launch May 15 2027.",
          status: "confirmed",
          replyQuote: "launch by May 15 2027",
          originalQuote: "by May 15",
          rationale: "Reply specifies the calendar year.",
          conflictWarning: null,
        },
      ],
      remainingOpenQuestions: ["Who supplies menu photos?"],
      contradictionCount: 0,
    };

    const verified = verifyReplyProposals(
      raw,
      originalRequest,
      reply,
      currentBrief,
    );
    const p = verified.proposals[0];
    assert.equal(p.status, "confirmed");
    assert.equal(p.currentValue, currentBrief.timelineNotes);
    assert.equal(p.replyQuote, "launch by May 15 2027");
    assert.equal(
      reply.slice(p.replyQuoteStart!, p.replyQuoteEnd!),
      "launch by May 15 2027",
    );
    assert.equal(p.originalQuote, "by May 15");
    assert.equal(verified.contradictionCount, 0);
  });

  it("flags reply contradictions, scrubs inferred years, and downgrades unmatched or hedged reply quotes", () => {
    const reply =
      "Actually add Stripe online payments for checkout. Maybe add a blog later.";
    const raw: ReplyAnalysisResponse = {
      summary: "Client changed payment requirements and floated a blog.",
      proposals: [
        {
          id: "prop-conflict",
          kind: "contradiction",
          title: "Online payment contradiction",
          targetField: "outOfScope",
          currentValue: currentBrief.outOfScope,
          proposedValue: "Remove payment exclusion and integrate Stripe by 2028.",
          status: "confirmed",
          replyQuote: "add Stripe online payments",
          originalQuote: "No online payment needed",
          rationale: "Directly conflicts with original request.",
          conflictWarning: null,
        },
        {
          id: "prop-hedge",
          kind: "new_requirement",
          title: "Optional blog",
          targetField: "executiveSummary",
          currentValue: currentBrief.executiveSummary,
          proposedValue: "Includes a blog.",
          status: "confirmed",
          replyQuote: "add a blog later",
          originalQuote: null,
          rationale: "Model missed 'Maybe'.",
          conflictWarning: null,
        },
        {
          id: "prop-fake",
          kind: "change",
          title: "Invented mobile app",
          targetField: "technicalConstraints",
          currentValue: currentBrief.technicalConstraints,
          proposedValue: "Native iOS app.",
          status: "confirmed",
          replyQuote: "build us a native iOS app",
          originalQuote: "build us a native iOS app",
          rationale: "Fabricated quote.",
          conflictWarning: null,
        },
      ],
      remainingOpenQuestions: [],
      contradictionCount: 0,
    };

    const verified = verifyReplyProposals(
      raw,
      originalRequest,
      reply,
      currentBrief,
    );
    assert.equal(verified.contradictionCount, 1);
    assert.equal(verified.proposals[0].status, "unclear");
    assert.ok(verified.proposals[0].conflictWarning);
    assert.ok(!verified.proposals[0].proposedValue.includes("2028"));
    assert.equal(verified.proposals[1].status, "unclear");
    assert.equal(verified.proposals[2].status, "unclear");
    assert.equal(verified.proposals[2].replyQuote, null);
    assert.equal(verified.proposals[2].originalQuote, null);
  });

  it("handles empty, trivial, malformed JSON, timeout, and oversized reply inputs cleanly", async () => {
    const emptyRes = await analyseClientReply(
      { originalRequest, currentBrief, clientReply: "   " },
      { apiKey: "k" },
    );
    assert.equal(emptyRes.ok, false);
    if (!emptyRes.ok) assert.equal(emptyRes.httpStatus, 400);

    const trivialRes = await analyseClientReply(
      { originalRequest, currentBrief, clientReply: "Thanks!" },
      { apiKey: "k" },
    );
    assert.equal(trivialRes.ok, false);
    if (!trivialRes.ok) assert.equal(trivialRes.httpStatus, 422);

    const oversizedRes = await analyseClientReply(
      {
        originalRequest,
        currentBrief,
        clientReply: "a".repeat(MAX_REPLY_LENGTH + 5),
      },
      { apiKey: "k" },
    );
    assert.equal(oversizedRes.ok, false);
    if (!oversizedRes.ok) assert.equal(oversizedRes.httpStatus, 400);

    const malformedClient: GeminiClientLike = {
      models: { generateContent: async () => ({ text: "{not json" }) },
    };
    const badJsonRes = await analyseClientReply(
      {
        originalRequest,
        currentBrief,
        clientReply: "We want delivery across the city.",
      },
      { apiKey: "k", client: malformedClient, retryBaseDelayMs: 0 },
    );
    assert.equal(badJsonRes.ok, false);
    if (!badJsonRes.ok) {
      assert.equal(badJsonRes.httpStatus, 502);
      assert.equal(badJsonRes.code, "INVALID_RESPONSE");
    }

    const timeoutClient: GeminiClientLike = {
      models: {
        async generateContent() {
          throw new ApiError({ status: 504, message: "Gateway timeout" });
        },
      },
    };
    const timeoutRes = await analyseClientReply(
      {
        originalRequest,
        currentBrief,
        clientReply: "We want pickup only from our main branch.",
      },
      { apiKey: "k", client: timeoutClient, retryBaseDelayMs: 0 },
    );
    assert.equal(timeoutRes.ok, false);
    if (!timeoutRes.ok) assert.equal(timeoutRes.code, "SERVER_ERROR");

    const badContentType = await analyseReplyPost(
      new Request("http://localhost/api/analyse-reply", {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: "hi",
      }),
    );
    assert.equal(badContentType.status, 415);
  });

  it("includes approved client-reply updates (and never rejected ones) in copied exports", () => {
    const updatedBrief = makeBrief({
      timelineNotes: "Target launch May 15 2027.",
    });
    const approved: AppliedReplyUpdate[] = [
      {
        proposalId: "prop-1",
        title: "Confirm launch year",
        kind: "clarification",
        targetField: "timelineNotes",
        previousValue: currentBrief.timelineNotes,
        appliedValue: updatedBrief.timelineNotes,
        status: "confirmed",
        replyQuote: "launch by May 15 2027",
        originalQuote: "by May 15",
        conflictWarning: null,
      },
    ];

    const briefMd = formatBriefAsMarkdown(
      updatedBrief,
      [],
      new Set(),
      currentBrief,
      approved,
    );
    assert.match(briefMd, /### Approved Client-Reply Updates/);
    assert.match(briefMd, /Original request evidence: "by May 15"/);
    assert.match(briefMd, /Reply evidence: "launch by May 15 2027"/);

    const fullMd = formatFullAnalysisAsMarkdown(
      makeBaseAnalysis({ projectBrief: currentBrief }),
      updatedBrief,
      new Set(),
      {},
      new Set(),
      approved,
    );
    assert.match(fullMd, /## 13\. Approved Client-Reply Updates/);
    assert.match(fullMd, /_\(edited\)_/);
  });
});

describe("Round 2 — Core workflow safeguards across all scenarios", () => {
  it("flags missing budget, vague request, contradictory items, and uncertain 'maybe'/'possibly' phrasing", () => {
    const vagueRequest =
      "We need a modern bakery website with online ordering and maybe loyalty later, possibly by May 15.";
    const base = makeBaseAnalysis({
      requirements: [
        {
          id: "r1",
          title: "Online ordering",
          description: "Order cakes online.",
          category: "Core",
          status: "confirmed",
          sourceQuote: "online ordering",
          rationale: "Explicit.",
        },
        {
          id: "r2",
          title: "Loyalty program",
          description: "Loyalty rewards.",
          category: "Retention",
          status: "confirmed",
          sourceQuote: "loyalty later",
          rationale: "Missed maybe.",
        },
        {
          id: "r3",
          title: "Modern design",
          description: "Modern look.",
          category: "Design",
          status: "confirmed",
          sourceQuote: "modern",
          rationale: "Vague.",
        },
        {
          id: "r4",
          title: "Launch date",
          description: "Launch May 15 2026.",
          category: "Timeline",
          status: "confirmed",
          sourceQuote: "by May 15",
          rationale: "Missed possibly and inferred year.",
        },
      ],
    });

    const verified = verifyAnalysisEvidence(base, vagueRequest);
    assert.equal(verified.analysis.requirements[0].status, "confirmed");
    assert.equal(verified.analysis.requirements[1].status, "unclear");
    assert.equal(verified.analysis.requirements[2].status, "unclear");
    assert.equal(verified.analysis.requirements[3].status, "unclear");
    assert.ok(!verified.analysis.requirements[3].description.includes("2026"));

    const ruled = applyRuleBasedChecks(verified.analysis, vagueRequest);
    assert.ok(
      ruled.missingDecisions.some((d) => /budget/i.test(d.topic)),
      "Expected missing budget decision",
    );
    assert.ok(
      ruled.missingDecisions.some((d) => /payment/i.test(d.topic)),
      "Expected missing payment decision for online ordering",
    );
  });

  it("keeps firm 'should allow' requirements confirmed while downgrading hedged 'should ideally'", () => {
    const request =
      "The website should allow customers to place orders. It should ideally support gift wrapping.";
    const base = makeBaseAnalysis({
      requirements: [
        {
          id: "r1",
          title: "Place orders",
          description: "Customers place orders.",
          category: "Ordering",
          status: "confirmed",
          sourceQuote: "should allow customers to place orders",
          rationale: "Standard requirement phrasing.",
        },
        {
          id: "r2",
          title: "Gift wrapping",
          description: "Optional gift wrapping.",
          category: "Extras",
          status: "confirmed",
          sourceQuote: "support gift wrapping",
          rationale: "Missed 'ideally'.",
        },
      ],
    });

    const verified = verifyAnalysisEvidence(base, request);
    assert.equal(verified.analysis.requirements[0].status, "confirmed");
    assert.equal(verified.analysis.requirements[1].status, "unclear");
  });
});

describe("Round 2 Regression — Bug 1: Coordinated verb-phrase quote recovery", () => {
  it("recovers exact contiguous evidence for 'manage products and orders' without fabricating substrings", () => {
    const request = "The admin should be able to manage products and orders.";
    const base = makeBaseAnalysis({
      requirements: [
        {
          id: "r-prod",
          title: "Manage products",
          description: "Admin can manage products.",
          category: "Admin",
          status: "confirmed",
          sourceQuote: "manage products",
          rationale: "Direct contiguous substring.",
        },
        {
          id: "r-ord-null",
          title: "Manage orders",
          description: "Admin can manage orders.",
          category: "Admin",
          status: "unclear",
          sourceQuote: null,
          rationale: "Model dropped quote.",
        },
        {
          id: "r-ord-noncontig",
          title: "Manage orders",
          description: "Admin can manage orders.",
          category: "Admin",
          status: "confirmed",
          sourceQuote: "manage orders",
          rationale: "Model omitted intervening nouns.",
        },
      ],
    });

    const verified = verifyAnalysisEvidence(base, request);
    const [prod, ordNull, ordNonContig] = verified.analysis.requirements;

    assert.equal(prod.status, "confirmed");
    assert.equal(prod.sourceQuote, "manage products");
    assert.ok(request.includes(prod.sourceQuote!));

    assert.equal(ordNull.status, "confirmed");
    assert.equal(ordNull.sourceQuote, "manage products and orders");
    assert.ok(request.includes(ordNull.sourceQuote!));

    assert.equal(ordNonContig.status, "confirmed");
    assert.equal(ordNonContig.sourceQuote, "manage products and orders");
    assert.ok(request.includes(ordNonContig.sourceQuote!));
  });

  it("extracts exact individual substrings for 'browse products and view product details'", () => {
    const request = "Customers can browse products and view product details.";
    const base = makeBaseAnalysis({
      requirements: [
        {
          id: "r1",
          title: "Browse products",
          description: "Browse catalog.",
          category: "Catalog",
          status: "unclear",
          sourceQuote: null,
          rationale: "Dropped quote.",
        },
        {
          id: "r2",
          title: "View product details",
          description: "View product page.",
          category: "Catalog",
          status: "unclear",
          sourceQuote: "browse products ... view product details",
          rationale: "Ellipsis-spliced quote.",
        },
      ],
    });

    const verified = verifyAnalysisEvidence(base, request);
    assert.equal(verified.analysis.requirements[0].status, "confirmed");
    assert.equal(verified.analysis.requirements[0].sourceQuote, "browse products");
    assert.equal(verified.analysis.requirements[1].status, "confirmed");
    assert.equal(
      verified.analysis.requirements[1].sourceQuote,
      "view product details",
    );
  });

  it("supports multiple independent requirements in one sentence while blocking unsupported ones", () => {
    const request =
      "Users can search products, filter by category and track orders.";
    const base = makeBaseAnalysis({
      requirements: [
        {
          id: "r1",
          title: "Search products",
          description: "Search catalog.",
          category: "Catalog",
          status: "unclear",
          sourceQuote: null,
          rationale: "Omitted quote.",
        },
        {
          id: "r2",
          title: "Track orders",
          description: "Track order status.",
          category: "Orders",
          status: "unclear",
          sourceQuote: null,
          rationale: "Omitted quote.",
        },
        {
          id: "r3",
          title: "Export invoices",
          description: "Download PDF invoices.",
          category: "Billing",
          status: "confirmed",
          sourceQuote: "export PDF invoices",
          rationale: "Unsupported claim.",
        },
      ],
    });

    const verified = verifyAnalysisEvidence(base, request);
    assert.equal(verified.analysis.requirements[0].status, "confirmed");
    assert.equal(verified.analysis.requirements[0].sourceQuote, "search products");
    assert.equal(verified.analysis.requirements[1].status, "confirmed");
    assert.equal(verified.analysis.requirements[1].sourceQuote, "track orders");
    assert.equal(verified.analysis.requirements[2].status, "unclear");
    assert.equal(verified.analysis.requirements[2].sourceQuote, null);
  });

  it("respects token-specific negation and uncertainty inside coordinated clauses", () => {
    const negatedReq = "The admin can manage products, not orders.";
    const negResult = verifyAnalysisEvidence(
      makeBaseAnalysis({
        requirements: [
          {
            id: "r1",
            title: "Manage products",
            description: "Manage products.",
            category: "Admin",
            status: "confirmed",
            sourceQuote: "manage products",
            rationale: "Affirmative.",
          },
          {
            id: "r2",
            title: "Manage orders",
            description: "Manage orders.",
            category: "Admin",
            status: "confirmed",
            sourceQuote: "manage orders",
            rationale: "Negated in source.",
          },
        ],
      }),
      negatedReq,
    );
    assert.equal(negResult.analysis.requirements[0].status, "confirmed");
    assert.equal(negResult.analysis.requirements[1].status, "unclear");

    const hedgedReq =
      "The admin might manage products and orders if budget allows.";
    const hedgeResult = verifyAnalysisEvidence(
      makeBaseAnalysis({
        requirements: [
          {
            id: "r1",
            title: "Manage orders",
            description: "Manage orders.",
            category: "Admin",
            status: "unclear",
            sourceQuote: null,
            rationale: "Hedged.",
          },
        ],
      }),
      hedgedReq,
    );
    assert.equal(hedgeResult.analysis.requirements[0].status, "unclear");
  });
});

describe("Round 2 Regression — Bug 2: Sentence-scoped reply negation & resolution", () => {
  const originalRequest =
    "We need a bakery website with online ordering by May 15.";
  const currentBrief = makeBrief({
    technicalConstraints: "Mobile-friendly web experience.",
    outOfScope: "Not specified in the client request.",
  });

  it("keeps positive UPI and card payment proposals Confirmed when COD is negated in a separate sentence", () => {
    const reply =
      "We have decided that customers must be able to pay online using UPI and debit or credit cards. Cash on delivery is not required.";
    const raw: ReplyAnalysisResponse = {
      summary: "Confirmed online payments via UPI and cards; COD not required.",
      proposals: [
        {
          id: "p-upi",
          kind: "clarification",
          title: "Online payments using UPI",
          targetField: "technicalConstraints",
          currentValue: currentBrief.technicalConstraints,
          proposedValue:
            "Mobile-friendly web experience. Online payments supported via UPI and debit/credit cards.",
          status: "confirmed",
          // Deliberately include both sentences to verify sentence-scoped check!
          replyQuote:
            "customers must be able to pay online using UPI and debit or credit cards. Cash on delivery is not required.",
          originalQuote: "online ordering",
          rationale: "Client confirmed UPI online payment.",
          conflictWarning: null,
        },
        {
          id: "p-cards",
          kind: "clarification",
          title: "Debit and credit card payments",
          targetField: "technicalConstraints",
          currentValue: currentBrief.technicalConstraints,
          proposedValue:
            "Support debit and credit card payments at checkout.",
          status: "confirmed",
          replyQuote: "pay online using UPI and debit or credit cards",
          originalQuote: "online ordering",
          rationale: "Client confirmed card payments.",
          conflictWarning: null,
        },
        {
          id: "p-cod",
          kind: "clarification",
          title: "Cash on delivery not required",
          targetField: "outOfScope",
          currentValue: currentBrief.outOfScope,
          proposedValue: "Cash on delivery is explicitly not required.",
          status: "unclear",
          replyQuote: "Cash on delivery is not required",
          originalQuote: null,
          rationale: "Client explicitly excluded cash on delivery.",
          conflictWarning: null,
        },
      ],
      remainingOpenQuestions: [],
      contradictionCount: 0,
    };

    const verified = verifyReplyProposals(
      raw,
      originalRequest,
      reply,
      currentBrief,
    );
    assert.equal(verified.proposals[0].status, "confirmed");
    assert.equal(verified.proposals[1].status, "confirmed");
    assert.equal(verified.proposals[2].replyQuote, "Cash on delivery is not required");
    assert.equal(
      reply.slice(
        verified.proposals[2].replyQuoteStart!,
        verified.proposals[2].replyQuoteEnd!,
      ),
      "Cash on delivery is not required",
    );

    const openQuestions: ClientQuestion[] = [
      {
        id: "q-pay",
        question: "Which payment methods should online ordering support?",
        priority: "high",
        context: "Checkout needs payment rules.",
        relatedTopic: "Payment & Delivery",
      },
      {
        id: "q-photos",
        question: "Who will provide bakery photos?",
        priority: "medium",
        context: "Assets.",
        relatedTopic: "Content",
      },
    ];
    // Approving UPI payment resolves q-pay, NOT q-photos.
    assert.deepEqual(
      findMatchingQuestionIdsForProposal(verified.proposals[0], openQuestions),
      ["q-pay"],
    );
    // Unclear/excluded COD proposal does not auto-resolve unrelated questions.
    assert.deepEqual(
      findMatchingQuestionIdsForProposal(verified.proposals[2], openQuestions),
      [],
    );
  });

  it("still downgrades explicitly negated or genuinely uncertain payment replies to Unclear", () => {
    const negatedReply =
      "We do not want online payment using UPI or cards. Email invoicing is fine.";
    const negRes = verifyReplyProposals(
      {
        summary: "No online payment.",
        proposals: [
          {
            id: "p1",
            kind: "change",
            title: "Online payments using UPI",
            targetField: "technicalConstraints",
            currentValue: "",
            proposedValue: "Support UPI.",
            status: "confirmed",
            replyQuote:
              "We do not want online payment using UPI or cards. Email invoicing is fine.",
            originalQuote: null,
            rationale: "Negated.",
            conflictWarning: null,
          },
        ],
        remainingOpenQuestions: [],
        contradictionCount: 0,
      },
      originalRequest,
      negatedReply,
      currentBrief,
    );
    assert.equal(negRes.proposals[0].status, "unclear");

    const uncertainReply =
      "Maybe we could add UPI and card payments later if budget allows.";
    const uncRes = verifyReplyProposals(
      {
        summary: "Uncertain payments.",
        proposals: [
          {
            id: "p2",
            kind: "clarification",
            title: "Online payment via UPI",
            targetField: "technicalConstraints",
            currentValue: "",
            proposedValue: "Support UPI.",
            status: "confirmed",
            replyQuote: "add UPI and card payments later if budget allows",
            originalQuote: null,
            rationale: "Hedged.",
            conflictWarning: null,
          },
        ],
        remainingOpenQuestions: [],
        contradictionCount: 0,
      },
      originalRequest,
      uncertainReply,
      currentBrief,
    );
    assert.equal(uncRes.proposals[0].status, "unclear");
  });

  it("handles multiple requirements with different negation scopes and flags contradictions + fabricated quotes", () => {
    const reply =
      "Customers must pay online using Razorpay. Do not add Apple Pay or cryptocurrency.";
    const multi = verifyReplyProposals(
      {
        summary: "Razorpay confirmed; Apple Pay excluded.",
        proposals: [
          {
            id: "p-razorpay",
            kind: "clarification",
            title: "Razorpay online payment",
            targetField: "technicalConstraints",
            currentValue: "",
            proposedValue: "Use Razorpay for online payments.",
            status: "confirmed",
            replyQuote:
              "Customers must pay online using Razorpay. Do not add Apple Pay or cryptocurrency.",
            originalQuote: "online ordering",
            rationale: "Affirmative.",
            conflictWarning: null,
          },
          {
            id: "p-apple",
            kind: "contradiction",
            title: "Apple Pay payment conflict",
            targetField: "outOfScope",
            currentValue: "",
            proposedValue: "Apple Pay excluded.",
            status: "confirmed",
            replyQuote: "Do not add Apple Pay",
            originalQuote: null,
            rationale: "Contradiction test.",
            conflictWarning: null,
          },
          {
            id: "p-fake",
            kind: "new_requirement",
            title: "Crypto checkout",
            targetField: "technicalConstraints",
            currentValue: "",
            proposedValue: "Support Bitcoin.",
            status: "confirmed",
            replyQuote: "accept Bitcoin payments instantly",
            originalQuote: null,
            rationale: "Fabricated.",
            conflictWarning: null,
          },
        ],
        remainingOpenQuestions: [],
        contradictionCount: 0,
      },
      originalRequest,
      reply,
      currentBrief,
    );

    assert.equal(multi.proposals[0].status, "confirmed");
    assert.equal(multi.proposals[1].status, "unclear");
    assert.ok(multi.proposals[1].conflictWarning);
    assert.equal(multi.contradictionCount, 1);
    assert.equal(multi.proposals[2].status, "unclear");
    assert.equal(multi.proposals[2].replyQuote, null);
  });
});

describe("Round 2 Quality & Consistency — Online Clothing Store pass", () => {
  const request =
    "We need an online clothing store website where customers can browse products, place orders, and admins can manage products and orders. We will provide product images and descriptions.";

  it("ensures every confirmed buildable requirement (including omitted admin order management) has a deliverable", () => {
    const analysis = makeBaseAnalysis({
      requirements: [
        {
          id: "req-browse",
          title: "Browse products",
          description: "Customers can browse clothing products.",
          category: "Core Functionality",
          status: "confirmed",
          sourceQuote: "browse products",
          rationale: "Explicitly stated.",
        },
        {
          id: "req-prod",
          title: "Admin product management",
          description: "Admins can manage products.",
          category: "Admin",
          status: "confirmed",
          sourceQuote: "manage products",
          rationale: "Explicitly stated.",
        },
        {
          id: "req-ord",
          title: "Admin order management",
          description: "Admins can manage orders.",
          category: "Admin",
          status: "confirmed",
          sourceQuote: "manage products and orders",
          rationale: "Explicitly stated in coordinated verb phrase.",
        },
        {
          id: "req-assets",
          title: "Product images and descriptions provider",
          description: "Not specified who will provide assets.",
          category: "Content & Assets",
          status: "missing",
          sourceQuote: null,
          rationale: "Model mistakenly marked missing.",
        },
      ],
      deliverables: [
        {
          id: "del-browse",
          title: "Browse products",
          description: "Catalog browsing view.",
          category: "Core Functionality",
          status: "confirmed",
          sourceQuote: "browse products",
        },
        {
          id: "del-prod",
          title: "Admin product management",
          description: "Product management panel.",
          category: "Admin",
          status: "confirmed",
          sourceQuote: "manage products",
        },
        // Intentionally omit "Admin order management" deliverable!
      ],
      missingDecisions: [
        {
          id: "dec-who",
          topic: "Content ownership",
          question: "Who will provide product images and descriptions?",
          whyItMatters: "Planning.",
          impact: "medium",
          optionsToConsider: ["Client", "Agency"],
        },
      ],
      clientQuestions: [
        {
          id: "q-who",
          question: "Who will provide the product images and descriptions?",
          priority: "medium",
          context: "Model missed client commitment.",
          relatedTopic: "Content & Assets",
        },
      ],
    });

    const verified = verifyAnalysisEvidence(analysis, request);
    const result = applyRuleBasedChecks(verified.analysis, request);

    // 1. Admin order management MUST appear as a confirmed deliverable with exact quote.
    const delTitles = result.deliverables.map((d) => d.title.toLowerCase());
    assert.ok(delTitles.some((t) => t.includes("admin product management")));
    assert.ok(delTitles.some((t) => t.includes("admin order management")));
    assert.ok(delTitles.some((t) => t.includes("browse products")));
    const orderDel = result.deliverables.find((d) =>
      d.title.toLowerCase().includes("admin order management"),
    );
    assert.equal(orderDel?.status, "confirmed");
    assert.equal(orderDel?.sourceQuote, "manage products and orders");
    // Content-integration deliverable MUST be included and explicitly separate
    // client-provided assets from photography/copywriting creation.
    const integrationDel = result.deliverables.find((d) =>
      /integrate client[- ]provided/i.test(d.title),
    );
    assert.ok(integrationDel, "Expected content-integration deliverable");
    assert.equal(integrationDel.category, "Content Integration");
    assert.equal(
      integrationDel.sourceQuote,
      "We will provide product images and descriptions",
    );
    assert.match(integrationDel.description, /photography.*not included/i);
    assert.equal(
      result.deliverables.some((d) => /^client[- ]provided assets$/i.test(d.title)),
      false,
    );

    // 2. Client-provided assets recorded as Confirmed with exact quote; conflicting "who will provide" removed.
    const assetReq = result.requirements.find(
      (r) => r.status === "confirmed" && /client[- ]provided assets/i.test(r.title),
    );
    assert.ok(assetReq, "Expected confirmed client-provided assets requirement");
    assert.equal(
      assetReq.sourceQuote,
      "We will provide product images and descriptions",
    );
    assert.equal(
      result.requirements.some(
        (r) => r.status === "missing" && /images|descriptions|content/i.test(r.title),
      ),
      false,
    );
    assert.equal(
      result.missingDecisions.some((d) => /who will provide/i.test(d.question)),
      false,
    );
    assert.equal(
      result.clientQuestions.some((q) => /who will provide/i.test(q.question)),
      false,
    );

    // 3. Unspecified asset delivery timing raises ONLY a P2 "when will ... be ready" question.
    const timingQ = result.clientQuestions.find((q) =>
      /when will.*(?:images|descriptions|assets)/i.test(q.question),
    );
    assert.ok(timingQ, "Expected asset delivery timing question");
    assert.equal(getBlockingPriority(timingQ), "P2");

    // 4. Unspecified authentication/roles: decision only (not missing req), neutral wording, P2 priority.
    assert.equal(
      result.requirements.some(
        (r) =>
          r.status === "missing" &&
          /user authentication, roles, and permissions/i.test(r.title),
      ),
      false,
    );
    const authDec = result.missingDecisions.find((d) =>
      /auth|role|permission/i.test(d.topic),
    );
    assert.ok(authDec, "Expected neutral auth/role decision");
    assert.ok(
      !/google|sso|email\/password/i.test(authDec.optionsToConsider.join(" ")),
      "Must not assume Google login, email/password, or SSO",
    );
    const authQ = result.clientQuestions.find((q) =>
      /sign[- ]in|authentication|roles?/i.test(q.question),
    );
    assert.ok(authQ, "Expected auth clarification question");
    assert.equal(getBlockingPriority(authQ), "P2");

    // 5. Payment methods initially undecided → raised as P1 blocker.
    const payQ = result.clientQuestions.find((q) =>
      /payment method/i.test(q.question),
    );
    assert.ok(payQ, "Expected undecided payment-method question");
    assert.equal(getBlockingPriority(payQ), "P1");
  });

  it("does not ask about asset timing when delivery readiness is already stated", () => {
    const withTiming =
      "We need an online clothing store website where customers can browse products and place orders. We will provide product images and descriptions before kickoff.";
    const result = applyRuleBasedChecks(makeBaseAnalysis(), withTiming);
    assert.equal(
      result.clientQuestions.some((q) =>
        /when will.*(?:images|descriptions|assets)/i.test(q.question),
      ),
      false,
    );
    assert.equal(
      result.clientQuestions.some((q) => /who will provide/i.test(q.question)),
      false,
    );
  });

  it("includes both customers & administrators in targetAudience, records mobile responsiveness in technicalConstraints, and calibrates shipping to P2", () => {
    const fullClothingReq =
      "We need a mobile-responsive online clothing store website where customers can browse products, place orders, and admins can manage products and orders. We will provide product images and descriptions.";
    const base = makeBaseAnalysis({
      projectBrief: {
        ...makeBrief(),
        targetAudience: "Customers.",
        technicalConstraints: "Not specified in the client request.",
      },
      requirements: [
        {
          id: "r-mob",
          title: "Mobile responsiveness",
          description: "Site must be mobile-responsive.",
          category: "Technical",
          status: "confirmed",
          sourceQuote: "mobile-responsive",
          rationale: "Explicitly stated.",
        },
        {
          id: "r-prod",
          title: "Admin product management",
          description: "Admins manage products.",
          category: "Admin",
          status: "confirmed",
          sourceQuote: "manage products",
          rationale: "Explicitly stated.",
        },
        {
          id: "r-ord",
          title: "Admin order management",
          description: "Admins manage orders.",
          category: "Admin",
          status: "confirmed",
          sourceQuote: "manage products and orders",
          rationale: "Explicitly stated.",
        },
      ],
    });

    const verified = verifyAnalysisEvidence(base, fullClothingReq);
    const result = applyRuleBasedChecks(verified.analysis, fullClothingReq);

    // 1. Both customers and administrators included in targetAudience.
    assert.match(result.projectBrief.targetAudience, /customers/i);
    assert.match(result.projectBrief.targetAudience, /administrators/i);

    // 2. Mobile responsiveness recorded with exact quote — never "Not specified".
    assert.ok(
      !/^not specified/i.test(result.projectBrief.technicalConstraints),
      "technicalConstraints must not say Not specified",
    );
    assert.ok(
      result.projectBrief.technicalConstraints.includes("mobile-responsive"),
      "technicalConstraints must preserve exact supporting quote",
    );

    // 3. Shipping configuration is clearly optional and calibrated to P2.
    const shipQ = result.clientQuestions.find((q) =>
      /delivery, pickup|shipping/i.test(q.question),
    );
    assert.ok(shipQ, "Expected fulfilment/shipping clarification question");
    assert.equal(getBlockingPriority(shipQ), "P2");
    assert.match(shipQ.context, /unspecified decision|optional decisions/i);

    // 4. Deliverable completeness preserved for both admin product & order management.
    assert.ok(
      result.deliverables.some((d) =>
        /admin order management/i.test(d.title),
      ),
    );
    assert.ok(
      result.deliverables.some((d) =>
        /admin product management/i.test(d.title),
      ),
    );
  });

  it("categorises payment (P1), required pages & shipping (P2), and returns/refunds policy (P3) without duplicate questions", () => {
    const questions: ClientQuestion[] = [
      {
        id: "q-payment",
        question: "Which payment methods should checkout support?",
        priority: "high",
        context: "Online ordering was requested without specifying payment.",
        relatedTopic: "Payment method",
      },
      {
        id: "q-pages",
        question: "Which exact pages are required for the initial launch?",
        priority: "high",
        context: "Required pages drive layout planning.",
        relatedTopic: "Required pages",
      },
      {
        id: "q-shipping",
        question:
          "Should orders support delivery, pickup, or both? (Note any shipping rates, zones, or carrier integrations if needed.)",
        priority: "high",
        context: "Unspecified fulfilment decision.",
        relatedTopic: "Shipping configuration",
      },
      {
        id: "q-returns",
        question: "Do you need a returns and refunds policy page or workflow?",
        priority: "high",
        context: "Optional e-commerce business policy.",
        relatedTopic: "Returns & refunds",
      },
    ];

    assert.equal(getBlockingPriority(questions[0]), "P1");
    assert.equal(getBlockingPriority(questions[1]), "P2");
    assert.equal(getBlockingPriority(questions[2]), "P2");
    assert.equal(getBlockingPriority(questions[3]), "P3");

    // Verify no duplicate payment or content-ownership questions after rule checks.
    const clothingReq =
      "We need an online clothing store website where customers can browse products and place orders. We will provide product images and descriptions.";
    const checked = applyRuleBasedChecks(makeBaseAnalysis(), clothingReq);
    const paymentQs = checked.clientQuestions.filter((q) =>
      /payment method/i.test(q.question),
    );
    assert.equal(paymentQs.length, 1);
    assert.equal(
      checked.clientQuestions.some((q) => /who will provide/i.test(q.question)),
      false,
    );
  });
});

describe("Final Comprehensive Audit — Clothing Store & Startup Service Provider Platform", () => {
  it("handles Startup Service Provider Platform: preference, future feature, mobile exclusion, tentative budget, flexible timeline, and irrelevant question pruning", () => {
    const startupReq =
      "We need a mobile-responsive web platform for our startup service providers where customers can discover service providers, book services, and admins can manage listings. We want a simple and clean interface. We don't need a mobile application right now. We might add ratings and reviews in the future. Our tentative budget is around ₹2,00,000 and the timeline is flexible.";

    const base = makeBaseAnalysis({
      projectBrief: {
        ...makeBrief(),
        targetAudience: "Customers.",
        technicalConstraints: "Not specified in the client request.",
        outOfScope: "Not specified in the client request.",
      },
      requirements: [
        {
          id: "r-discover",
          title: "Discover service providers",
          description: "Customers can discover service providers.",
          category: "Core Functionality",
          status: "confirmed",
          sourceQuote: "discover service providers",
          rationale: "Explicitly stated.",
        },
        {
          id: "r-book",
          title: "Book services",
          description: "Customers can book services.",
          category: "Core Functionality",
          status: "confirmed",
          sourceQuote: "book services",
          rationale: "Explicitly stated.",
        },
        {
          id: "r-listings",
          title: "Admin listing management",
          description: "Admins manage listings.",
          category: "Admin",
          status: "confirmed",
          sourceQuote: "admins can manage listings",
          rationale: "Explicitly stated.",
        },
        {
          id: "r-pref",
          title: "Simple and clean interface preference",
          description: "Client prefers a simple and clean interface.",
          category: "Design Preference",
          status: "confirmed",
          sourceQuote: "simple and clean interface",
          rationale: "Explicitly stated preference.",
        },
        {
          id: "r-future",
          title: "Ratings and reviews",
          description: "Add ratings and reviews.",
          category: "Features",
          status: "confirmed",
          sourceQuote: "add ratings and reviews in the future",
          rationale: "Model wrongly marked future idea confirmed.",
        },
        {
          id: "r-budget",
          title: "Project budget",
          description: "Tentative budget around ₹2,00,000.",
          category: "Budget",
          status: "confirmed",
          sourceQuote: "tentative budget is around ₹2,00,000",
          rationale: "Model wrongly marked tentative budget confirmed.",
        },
        {
          id: "r-timeline",
          title: "Project timeline",
          description: "Flexible timeline.",
          category: "Timeline",
          status: "confirmed",
          sourceQuote: "timeline is flexible",
          rationale: "Model wrongly marked flexible timeline confirmed.",
        },
      ],
      clientQuestions: [
        {
          id: "q-mob-bad",
          question: "Should the mobile app launch on iOS, Android, or both?",
          priority: "high",
          context: "Model ignored mobile exclusion.",
          relatedTopic: "Target Platforms",
        },
        {
          id: "q-dev-bad",
          question: "Should we use React or Vue and PostgreSQL or MongoDB?",
          priority: "medium",
          context: "Developer implementation detail.",
          relatedTopic: "Tech Stack",
        },
        {
          id: "q-biz-bad",
          question:
            "What type of business or industry is this for, and what products or services do you offer?",
          priority: "high",
          context: "Already stated in request.",
          relatedTopic: "Context",
        },
        {
          id: "q-pref-ref",
          question: "Could you share 2-3 design examples for the simple and clean interface?",
          priority: "medium",
          context: "Refines visual direction.",
          relatedTopic: "Design Preference",
        },
      ],
    });

    const verified = verifyAnalysisEvidence(base, startupReq);
    const result = applyRuleBasedChecks(verified.analysis, startupReq);

    // 1. Confirmed features + explicit design preference stay confirmed.
    const byId = (id: string) => result.requirements.find((r) => r.id === id);
    assert.equal(byId("r-discover")?.status, "confirmed");
    assert.equal(byId("r-book")?.status, "confirmed");
    assert.equal(byId("r-listings")?.status, "confirmed");
    assert.equal(byId("r-pref")?.status, "confirmed");
    // No duplicate contradicting unclear design item created for the same phrase.
    assert.equal(
      result.requirements.some(
        (r) =>
          r.title === "Subjective visual design direction" &&
          r.status === "unclear",
      ),
      false,
    );

    // 2. Future possibility, tentative budget, and flexible timeline stay unclear.
    assert.equal(byId("r-future")?.status, "unclear");
    assert.equal(byId("r-budget")?.status, "unclear");
    assert.equal(byId("r-timeline")?.status, "unclear");

    // 3. Mobile exclusion preserved in Out of Scope; no iOS/Android decision or question.
    assert.match(result.projectBrief.outOfScope, /mobile application/i);
    assert.equal(
      result.missingDecisions.some((d) => /mobile platform|ios|android/i.test(`${d.topic} ${d.question}`)),
      false,
    );
    assert.equal(
      result.clientQuestions.some((q) => /ios|android|mobile app/i.test(q.question)),
      false,
    );

    // 4. Developer implementation & generic business-type questions pruned.
    assert.equal(
      result.clientQuestions.some((q) => /react or vue|postgresql or mongodb/i.test(q.question)),
      false,
    );
    assert.equal(
      result.clientQuestions.some((q) => /what type of business or industry/i.test(q.question)),
      false,
    );

    // 5. Refinement question calibrated to P3.
    const prefQ = result.clientQuestions.find((q) => /design examples/i.test(q.question));
    assert.ok(prefQ);
    assert.equal(getBlockingPriority(prefQ), "P3");

    // 6. All explicit user groups appear in Target Audience, mobile-responsive in Technical Constraints.
    assert.match(result.projectBrief.targetAudience, /customers/i);
    assert.match(result.projectBrief.targetAudience, /service providers/i);
    assert.match(result.projectBrief.targetAudience, /administrators/i);
    assert.ok(result.projectBrief.technicalConstraints.includes("mobile-responsive"));

    // 7. Confirmed buildable requirements each have a deliverable.
    assert.ok(result.deliverables.some((d) => /discover service providers/i.test(d.title)));
    assert.ok(result.deliverables.some((d) => /book services/i.test(d.title)));
    assert.ok(result.deliverables.some((d) => /admin listing management/i.test(d.title)));
  });

  it("handles Online Clothing Store undecided payment wording, inventory P2 calibration, and client assets without false positives", () => {
    const req =
      "We need a mobile-responsive online clothing store website where customers can browse products and place orders, and admins can manage products and orders. Payment method is not decided yet. We will provide product images and descriptions.";
    const base = makeBaseAnalysis({
      requirements: [
        {
          id: "r-prod",
          title: "Admin product management",
          description: "Manage product content and catalog.",
          category: "Admin",
          status: "confirmed",
          sourceQuote: "manage products",
          rationale: "Explicit.",
        },
        {
          id: "r-ord",
          title: "Admin order management",
          description: "Manage customer orders.",
          category: "Admin",
          status: "confirmed",
          sourceQuote: "manage products and orders",
          rationale: "Explicit.",
        },
      ],
      clientQuestions: [
        {
          id: "q-inv",
          question: "Do you need inventory tracking and stock levels for clothing items?",
          priority: "high",
          context: "Helps plan product catalog schema.",
          relatedTopic: "Inventory management",
        },
      ],
    });

    const verified = verifyAnalysisEvidence(base, req);
    const result = applyRuleBasedChecks(verified.analysis, req);

    // Explicitly undecided payment still triggers Rule 1 (P1).
    const payQ = result.clientQuestions.find((q) => /payment method/i.test(q.question));
    assert.ok(payQ, "Expected payment clarification question when payment is explicitly undecided");
    assert.equal(getBlockingPriority(payQ), "P1");

    // Inventory question is calibrated to P2, not P1.
    const invQ = result.clientQuestions.find((q) => /inventory tracking/i.test(q.question));
    assert.ok(invQ);
    assert.equal(getBlockingPriority(invQ), "P2");

    // Client-provided assets recorded as Client Responsibility + Content Integration deliverable.
    assert.ok(
      result.requirements.some(
        (r) =>
          r.status === "confirmed" &&
          r.category === "Client Responsibility" &&
          r.sourceQuote === "We will provide product images and descriptions",
      ),
    );
    assert.ok(
      result.deliverables.some(
        (d) =>
          d.category === "Content Integration" &&
          /photography.*not included/i.test(d.description),
      ),
    );
    assert.ok(result.deliverables.some((d) => /admin product management/i.test(d.title)));
    assert.ok(result.deliverables.some((d) => /admin order management/i.test(d.title)));
  });

  it("scopes intra-sentence negation contrast in client replies without downgrading positive payment proposals", () => {
    const originalRequest =
      "We need an online clothing store website where customers can place orders online.";
    const clientReply = "Customers must pay online using UPI, not cash on delivery.";
    const currentBrief = makeBrief();

    const verified = verifyReplyProposals(
      {
        summary: "Client selected UPI online payment and excluded cash on delivery.",
        proposals: [
          {
            id: "p-upi",
            kind: "clarification",
            title: "UPI online payment",
            targetField: "technicalConstraints",
            currentValue: currentBrief.technicalConstraints,
            proposedValue: "Support UPI online payment.",
            status: "confirmed",
            replyQuote: clientReply,
            replyQuoteStart: null,
            replyQuoteEnd: null,
            originalQuote: null,
            rationale: "Positive UPI payment decision.",
            conflictWarning: null,
          },
          {
            id: "p-cod",
            kind: "clarification",
            title: "Cash on delivery",
            targetField: "outOfScope",
            currentValue: currentBrief.outOfScope,
            proposedValue: "Cash on delivery is not required.",
            status: "confirmed",
            replyQuote: clientReply,
            replyQuoteStart: null,
            replyQuoteEnd: null,
            originalQuote: null,
            rationale: "Explicitly excluded COD.",
            conflictWarning: null,
          },
        ],
        remainingOpenQuestions: [],
        contradictionCount: 0,
      },
      originalRequest,
      clientReply,
      currentBrief,
    );

    const upi = verified.proposals.find((p) => p.id === "p-upi");
    const cod = verified.proposals.find((p) => p.id === "p-cod");
    assert.equal(upi?.status, "confirmed");
    assert.equal(cod?.status, "unclear");
  });
});

describe("Missing Requirements export & minimal one-line website request", () => {
  it("includes Missing Requirements with 'edited by you' notes in full Markdown report so relabelled items never disappear", () => {
    const analysis = makeBaseAnalysis({
      requirements: [
        {
          id: "req-1",
          title: "Website",
          description: "Build a website.",
          category: "Scope",
          status: "confirmed",
          sourceQuote: "I need a website",
          rationale: "Explicitly stated.",
        },
        {
          id: "req-2",
          title: "Contact form",
          description: "Include a contact form.",
          category: "Core Functionality",
          status: "missing",
          sourceQuote: "contact form",
          rationale: "Relabelled by user.",
        },
      ],
    });

    const md = formatFullAnalysisAsMarkdown(
      analysis,
      analysis.projectBrief,
      new Set(),
      {},
      new Set(),
      [],
      { "req-2": "confirmed" },
    );

    assert.match(md, /## Missing Requirements/);
    assert.match(md, /Contact form/);
    assert.match(md, /edited by you — originally confirmed/i);
  });

  it("keeps only the website itself Confirmed for one-line 'I need a website' with no duplicate deliverable", () => {
    const request = "I need a website";
    const base = makeBaseAnalysis({
      requirements: [
        {
          id: "req-web",
          title: "Website Development",
          description: "Build a website.",
          category: "General",
          status: "confirmed",
          sourceQuote: "I need a website",
          rationale: "Explicitly stated.",
        },
      ],
      deliverables: [
        {
          id: "del-web",
          title: "Website",
          description: "Website build.",
          category: "Development",
          status: "confirmed",
          sourceQuote: "I need a website",
        },
      ],
    });

    const verified = verifyAnalysisEvidence(base, request);
    const result = applyRuleBasedChecks(verified.analysis, request);

    const confirmed = result.requirements.filter((r) => r.status === "confirmed");
    assert.equal(confirmed.length, 1);
    assert.match(confirmed[0].title, /website/i);
    assert.equal(confirmed[0].sourceQuote, "I need a website");
    assert.ok(result.requirements.some((r) => r.status === "missing" && /budget/i.test(r.title)));
    assert.ok(result.requirements.some((r) => r.status === "missing" && /timeline/i.test(r.title)));
    assert.ok(result.requirements.some((r) => r.status === "missing" && /pages/i.test(r.title)));
    assert.equal(result.deliverables.length, 1);
  });

  it("downgrades 'Delivery Platform' when its quote is only 'I need a website' or 'website'", () => {
    const request = "I need a website";
    const verified = verifyAnalysisEvidence(
      makeBaseAnalysis({
        requirements: [
          {
            id: "req-web",
            title: "Website",
            description: "Build a website.",
            category: "Scope",
            status: "confirmed",
            sourceQuote: "I need a website",
            rationale: "Explicitly stated.",
          },
          {
            id: "req-dp",
            title: "Delivery Platform",
            description: "Web delivery platform.",
            category: "Scope",
            status: "confirmed",
            sourceQuote: "website",
            rationale: "Inferred from website.",
          },
        ],
      }),
      request,
    );

    const web = verified.analysis.requirements.find((r) => r.id === "req-web");
    const dp = verified.analysis.requirements.find((r) => r.id === "req-dp");
    assert.equal(web?.status, "confirmed");
    assert.equal(dp?.status, "unclear");
    assert.equal(verified.summary.downgradedRequirements, 1);
  });
});

describe("Hacker Town final reliability — Gemini 429 fast-fallback, reply diagnostics & Redis health", () => {
  it("skips redundant Stage 2 primary retries after Stage 1 hits primary 429 rate limiting", async () => {
    const calls: string[] = [];
    const client: GeminiClientLike = {
      models: {
        generateContent: async (params) => {
          calls.push(params.model);
          if (params.model === DEFAULT_GEMINI_MODEL) {
            throw new ApiError({ message: "429 RESOURCE_EXHAUSTED", status: 429 });
          }
          // Fallback intent classification
          if (calls.length === 2) {
            return {
              text: JSON.stringify({
                intent: "project_request",
                confidence: "high",
                proceedToAnalysis: true,
                reason: "Clear project request.",
              }),
            };
          }
          // Fallback Stage 2 brief analysis
          return {
            text: JSON.stringify(
              makeBaseAnalysis({
                requirements: [
                  {
                    id: "r1",
                    title: "Bakery website",
                    description: "Build a bakery website.",
                    category: "Scope",
                    status: "confirmed",
                    sourceQuote: "bakery website",
                    rationale: "Explicit.",
                  },
                ],
              }),
            ),
          };
        },
      },
    };

    const res = await analyseClientRequest("We need a bakery website with contact form.", {
      apiKey: "test-key",
      client,
      retryBaseDelayMs: 0,
      logger: () => {},
    });

    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.usedFallback, true);
    assert.equal(res.modelUsed, DEFAULT_FALLBACK_MODEL);
    // 1 primary intent (429) -> 1 fallback intent (200) -> 1 fallback analysis (200) = 3 calls (not 5!).
    assert.deepEqual(calls, [
      DEFAULT_GEMINI_MODEL,
      DEFAULT_FALLBACK_MODEL,
      DEFAULT_FALLBACK_MODEL,
    ]);
  });

  it("jumps directly from primary 429 to fallback in analyseClientReply and maps 503 overload cleanly", async () => {
    const calls: string[] = [];
    const okClient: GeminiClientLike = {
      models: {
        generateContent: async (params) => {
          calls.push(params.model);
          if (params.model === DEFAULT_GEMINI_MODEL) {
            throw new ApiError({ message: "Rate limit 429", status: 429 });
          }
          return {
            text: JSON.stringify({
              summary: "UPI confirmed.",
              proposals: [],
              remainingOpenQuestions: [],
              contradictionCount: 0,
            }),
          };
        },
      },
    };

    const okRes = await analyseClientReply(
      {
        originalRequest: "We need an online clothing store website.",
        currentBrief: makeBrief(),
        clientReply: "Customers will pay online via UPI.",
      },
      { apiKey: "test-key", client: okClient, retryBaseDelayMs: 0 },
    );
    assert.equal(okRes.ok, true);
    if (okRes.ok) {
      assert.equal(okRes.usedFallback, true);
      assert.equal(okRes.modelUsed, DEFAULT_FALLBACK_MODEL);
    }
    assert.deepEqual(calls, [DEFAULT_GEMINI_MODEL, DEFAULT_FALLBACK_MODEL]);

    const overloadedClient: GeminiClientLike = {
      models: {
        generateContent: async () => {
          throw new ApiError({ message: "Service unavailable", status: 503 });
        },
      },
    };
    const errRes = await analyseClientReply(
      {
        originalRequest: "We need an online clothing store website.",
        currentBrief: makeBrief(),
        clientReply: "Customers will pay online via UPI.",
      },
      { apiKey: "test-key", client: overloadedClient, retryBaseDelayMs: 0 },
    );
    assert.equal(errRes.ok, false);
    if (!errRes.ok) {
      assert.equal(errRes.httpStatus, 503);
      assert.equal(errRes.details, "UPSTREAM_MODEL_OVERLOADED");
    }
  });

  it("reports safe non-secret Redis diagnostics and falls back to in-memory on network failure", async () => {
    const prevUrl = process.env.UPSTASH_REDIS_REST_URL;
    const prevToken = process.env.UPSTASH_REDIS_REST_TOKEN;

    try {
      delete process.env.UPSTASH_REDIS_REST_URL;
      delete process.env.UPSTASH_REDIS_REST_TOKEN;
      assert.deepEqual(getRateLimitDiagnostics(), {
        redisConfigured: false,
        rateLimitMode: "in-memory",
      });

      process.env.UPSTASH_REDIS_REST_URL = "https://example.upstash.io";
      process.env.UPSTASH_REDIS_REST_TOKEN = "secret-token";
      assert.deepEqual(getRateLimitDiagnostics(), {
        redisConfigured: true,
        rateLimitMode: "upstash-redis",
      });
    } finally {
      if (prevUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
      else process.env.UPSTASH_REDIS_REST_URL = prevUrl;
      if (prevToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
      else process.env.UPSTASH_REDIS_REST_TOKEN = prevToken;
    }

    const limiter = createRateLimiter({
      maxRequests: 1,
      windowMs: 60_000,
      maxConcurrent: 2,
      upstashUrl: "https://example.upstash.io",
      upstashToken: "secret-token",
      fetchImpl: async () => {
        throw new Error("Simulated Redis network outage");
      },
    });
    const r1 = await limiter.acquire("198.51.100.55");
    const r2 = await limiter.acquire("198.51.100.55");
    assert.equal(r1.allowed, true);
    assert.equal(r2.allowed, false);
    if (!r2.allowed) assert.equal(r2.httpStatus, 429);
    if (r1.allowed) r1.release();
  });
});
