import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { BriefAnalysis, RequirementItem } from "@/lib/schemas/brief";
import {
  extractYears,
  findExactQuote,
  findInferredYears,
  findVagueDesignMatch,
  hasAffirmativePaymentRequest,
  inspectQuoteContext,
  verifyAnalysisEvidence,
  verifyTargetAudience,
} from "@/lib/server/evidence-verifier";

function makeAnalysis(
  overrides: Partial<BriefAnalysis> = {},
): BriefAnalysis {
  return {
    projectBrief: {
      projectTitle: "Test Project",
      executiveSummary: "Summary of the project request.",
      primaryObjective: "Deliver the requested scope.",
      targetAudience: "Not specified in the client request.",
      timelineNotes: "Not specified in the client request.",
      budgetNotes: "Not specified in the client request.",
      technicalConstraints: "Not specified in the client request.",
      outOfScope: "Not specified in the client request.",
    },
    requirements: [],
    deliverables: [],
    missingDecisions: [],
    clientQuestions: [],
    ...overrides,
  };
}

function makeRequirement(
  overrides: Partial<RequirementItem> = {},
): RequirementItem {
  return {
    id: "req-1",
    title: "Online ordering",
    description: "Customers can submit orders online.",
    category: "Core Functionality",
    status: "confirmed",
    sourceQuote: "online ordering",
    rationale: "Explicitly stated by client.",
    ...overrides,
  };
}

describe("Quote verifier (Round 1 core invariants)", () => {
  it("matches exact verbatim substring and trims outer whitespace only", () => {
    const request = "We need a website for my bakery with online ordering.";
    assert.equal(
      findExactQuote(request, "  website for my bakery  "),
      "website for my bakery",
    );
    assert.equal(
      findExactQuote(request, "website for my bakery"),
      "website for my bakery",
    );
  });

  it("handles pure casing differences by returning the exact original slice", () => {
    const request = "I need a Mobile-Friendly Website with Online Ordering.";
    assert.equal(
      findExactQuote(request, "mobile-friendly website with online ordering"),
      "Mobile-Friendly Website with Online Ordering",
    );
  });

  it("rejects fabricated, paraphrased, punctuation-altered, and mid-string-edited quotes", () => {
    const request =
      "I need a modern website for my bakery with online ordering by 15 January.";
    assert.equal(findExactQuote(request, null), null);
    assert.equal(findExactQuote(request, ""), null);
    assert.equal(findExactQuote(request, "   "), null);
    assert.equal(findExactQuote(request, "e-commerce bakery store"), null);
    assert.equal(findExactQuote(request, "online ordering, by 15 January"), null);
    assert.equal(findExactQuote(request, "bakery ... online ordering"), null);
    assert.equal(findExactQuote(request, "online ordering by 16 January"), null);
  });

  it("enforces no quote = no Confirmed for requirements and deliverables", () => {
    const request = "Build a bakery website with online ordering.";
    const analysis = makeAnalysis({
      requirements: [
        makeRequirement({ id: "req-1", title: "Loyalty program", sourceQuote: null }),
        makeRequirement({
          id: "req-2",
          title: "Gift cards",
          sourceQuote: "digital gift cards",
        }),
      ],
      deliverables: [
        {
          id: "del-1",
          title: "Gift card checkout",
          description: "Sell gift cards.",
          category: "Payments",
          status: "confirmed",
          sourceQuote: "digital gift cards",
        },
      ],
    });

    const result = verifyAnalysisEvidence(analysis, request);
    assert.equal(result.analysis.requirements[0].status, "unclear");
    assert.equal(result.analysis.requirements[0].sourceQuote, null);
    assert.equal(result.analysis.requirements[1].status, "unclear");
    assert.equal(result.analysis.requirements[1].sourceQuote, null);
    assert.equal(result.analysis.deliverables[0].status, "unclear");
    assert.equal(result.analysis.deliverables[0].sourceQuote, null);
    assert.equal(result.summary.downgradedRequirements, 2);
    assert.equal(result.summary.downgradedDeliverables, 1);
    assert.equal(result.summary.rejectedQuotes, 2);
  });

  it("forces sourceQuote to null on missing items even when the AI includes a quote", () => {
    const request = "I need a bakery website with online ordering.";
    const analysis = makeAnalysis({
      requirements: [
        makeRequirement({
          id: "req-1",
          status: "missing",
          title: "Payment method",
          sourceQuote: "online ordering",
        }),
        makeRequirement({
          id: "req-2",
          status: "missing",
          title: "Shipping carriers",
          sourceQuote: "invented quote",
        }),
      ],
    });

    const result = verifyAnalysisEvidence(analysis, request);
    assert.equal(result.analysis.requirements[0].sourceQuote, null);
    assert.equal(result.analysis.requirements[1].sourceQuote, null);
    assert.equal(result.summary.rejectedQuotes, 1);
  });

  it("downgrades negated requirements cut from negative sentences", () => {
    const cases: Array<{ request: string; quote: string; title: string }> = [
      {
        request: "We don't want online ordering in the first version.",
        quote: "online ordering",
        title: "Online ordering",
      },
      {
        request: "No online payment needed for this bakery site.",
        quote: "online payment",
        title: "Online payment",
      },
      {
        request: "Please build a catalog without checkout or cart.",
        quote: "checkout",
        title: "Checkout",
      },
      {
        request: "Never send SMS alerts to customers.",
        quote: "send SMS alerts",
        title: "SMS alerts",
      },
    ];

    for (const c of cases) {
      const analysis = makeAnalysis({
        requirements: [
          makeRequirement({ title: c.title, sourceQuote: c.quote }),
        ],
      });
      const result = verifyAnalysisEvidence(analysis, c.request);
      assert.equal(
        result.analysis.requirements[0].status,
        "unclear",
        `Expected "${c.quote}" in "${c.request}" to downgrade`,
      );
      assert.ok(result.summary.negationFlags >= 1);
    }
  });

  it("preserves Confirmed status for benign negation idioms", () => {
    const request =
      "Customers can filter products without reloading the page and see no hidden fees at pickup.";
    const analysis = makeAnalysis({
      requirements: [
        makeRequirement({
          id: "req-1",
          title: "Instant product filtering",
          sourceQuote: "filter products without reloading the page",
        }),
        makeRequirement({
          id: "req-2",
          title: "Transparent pickup pricing",
          sourceQuote: "no hidden fees at pickup",
        }),
      ],
    });

    const result = verifyAnalysisEvidence(analysis, request);
    assert.equal(result.analysis.requirements[0].status, "confirmed");
    assert.equal(result.analysis.requirements[1].status, "confirmed");
    assert.equal(result.summary.negationFlags, 0);
  });

  it("downgrades 'maybe', hedging, and conditional clauses from Confirmed to Unclear", () => {
    const hedges = [
      { request: "Maybe add online ordering later.", quote: "online ordering" },
      { request: "We might need online ordering if budget allows.", quote: "online ordering" },
      { request: "Online ordering would be nice to have.", quote: "Online ordering" },
      { request: "We could add online ordering in phase 2.", quote: "online ordering" },
      { request: "Perhaps include online ordering eventually.", quote: "online ordering" },
    ];

    for (const h of hedges) {
      const result = verifyAnalysisEvidence(
        makeAnalysis({
          requirements: [makeRequirement({ sourceQuote: h.quote })],
        }),
        h.request,
      );
      assert.equal(
        result.analysis.requirements[0].status,
        "unclear",
        `Expected "${h.request}" to downgrade`,
      );
      assert.ok(
        result.summary.uncertaintyFlags + result.summary.conditionalFlags >= 1,
      );
    }
  });

  it("keeps Confirmed when a repeated quote is hedged once and confirmed later", () => {
    const request =
      "We were unsure about online ordering earlier. Now we definitely need online ordering for cakes.";
    const flags = inspectQuoteContext(request, "online ordering");
    assert.equal(flags.hasUncertainty, false);
    assert.equal(flags.hasNegation, false);
  });

  it("flags vague visual words without catching unrelated domain words", () => {
    assert.equal(findVagueDesignMatch("I need a modern website"), "modern");
    assert.equal(findVagueDesignMatch("A clean design for our clinic"), "clean design");
    assert.equal(findVagueDesignMatch("Selling fresh cakes daily"), null);
    // Current Round 1 gap characterization: "simple" and "ASAP" are not yet flagged here.
    assert.equal(findVagueDesignMatch("A simple dashboard delivered ASAP"), null);
  });

  it("does not leak uncertainty across comma + 'but' contrast boundaries", () => {
    const request =
      "Maybe loyalty later, but we definitely need online ordering.";
    const flags = inspectQuoteContext(request, "online ordering");
    assert.equal(flags.hasUncertainty, false);
    assert.equal(flags.hasNegation, false);
  });

  it("blocks payment gateway claims when only online ordering is requested, and handles payment contrast", () => {
    const orderingOnly = "I need a bakery website with online ordering.";
    assert.equal(hasAffirmativePaymentRequest(orderingOnly), false);
    assert.equal(
      hasAffirmativePaymentRequest("We do not want PayPal, we want no online payment."),
      false,
    );
    assert.equal(
      hasAffirmativePaymentRequest("We do not want PayPal, but we want Razorpay."),
      true,
    );

    const result = verifyAnalysisEvidence(
      makeAnalysis({
        requirements: [
          makeRequirement({
            title: "Stripe payment gateway integration",
            description: "Process card payments using Stripe.",
            category: "Payments",
            sourceQuote: "online ordering",
          }),
        ],
      }),
      orderingOnly,
    );
    assert.equal(result.analysis.requirements[0].status, "missing");
    assert.equal(result.analysis.requirements[0].sourceQuote, null);
  });

  it("detects and scrubs inferred deadline years across all output sections", () => {
    const request = "Need a bakery website by 15 January.";
    assert.deepEqual(extractYears(request), []);
    assert.deepEqual(findInferredYears(request, "Launch on 15 January 2027"), [
      "2027",
    ]);

    const result = verifyAnalysisEvidence(
      makeAnalysis({
        projectBrief: {
          projectTitle: "Bakery Launch 2027",
          executiveSummary: "Launch by 15 January 2027.",
          primaryObjective: "Launch online ordering.",
          targetAudience: "Not specified in the client request.",
          timelineNotes: "Target 15 January 2027.",
          budgetNotes: "Not specified in the client request.",
          technicalConstraints: "Not specified in the client request.",
          outOfScope: "Not specified in the client request.",
        },
        requirements: [
          makeRequirement({
            title: "Launch deadline",
            category: "Timeline",
            description: "Launch by 15 January 2027.",
            sourceQuote: "by 15 January",
          }),
        ],
        missingDecisions: [
          {
            id: "dec-1",
            topic: "Launch date 2027",
            question: "Is 15 January 2027 fixed?",
            whyItMatters: "Planning.",
            impact: "high",
            optionsToConsider: ["Confirm 2027 date"],
          },
        ],
        clientQuestions: [
          {
            id: "q-1",
            question: "Confirm 15 January 2027?",
            priority: "high",
            context: "Timeline for 2027.",
            relatedTopic: "Timeline",
          },
        ],
      }),
      request,
    );

    assert.equal(result.analysis.requirements[0].status, "unclear");
    assert.ok(!result.analysis.projectBrief.projectTitle.includes("2027"));
    assert.ok(!result.analysis.projectBrief.timelineNotes.includes("2027"));
    assert.ok(!result.analysis.missingDecisions[0].question.includes("2027"));
    assert.ok(!result.analysis.clientQuestions[0].question.includes("2027"));
    assert.ok(result.summary.inferredYearFlags >= 1);
  });

  it("separates inferred operational roles from explicitly stated audiences", () => {
    const request = "Build a store where customers can browse items and an admin dashboard.";
    const verified = verifyTargetAudience(
      "Customers and administrators",
      request,
    );
    assert.match(verified, /Customers \(explicitly stated\)/i);
    assert.match(verified, /Inferred operational role.*administrators/i);
  });
});
