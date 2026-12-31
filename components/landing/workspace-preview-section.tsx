"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { AnalysisSummaryBar } from "@/components/brief-ready/analysis-summary-bar";
import { RequirementCard } from "@/components/brief-ready/requirement-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  formatBriefAsMarkdown,
  formatFullAnalysisAsMarkdown,
  formatQuestionsForClient,
} from "@/lib/formatters/brief-export";
import type { BriefAnalysis } from "@/lib/schemas/brief";
import { cn } from "@/lib/utils/cn";

const SAMPLE_REQUEST =
  "We run a local bakery and need a mobile-friendly website with online ordering for our cakes and pastries. Maybe we could add a loyalty program later if budget allows. We would love to launch by May 15.";

const SAMPLE_ANALYSIS: BriefAnalysis = {
  projectBrief: {
    projectTitle: "Local Bakery Online Ordering Website",
    executiveSummary:
      "A mobile-friendly website enabling customers to browse and order cakes and pastries online. Loyalty features and launch year remain open pending client confirmation.",
    primaryObjective:
      "Allow bakery customers to place online orders for cakes and pastries from mobile and desktop devices.",
    targetAudience: "Local bakery customers (not further specified).",
    timelineNotes: "Target launch mentions May 15 without a specified calendar year.",
    budgetNotes: "Not specified in the client request.",
    technicalConstraints: "Mobile-friendly web experience.",
    outOfScope: "Not specified in the client request.",
  },
  requirements: [
    {
      id: "sample-req-1",
      title: "Online ordering for cakes and pastries",
      description:
        "Provide an online ordering flow where customers can order the bakery's cakes and pastries.",
      category: "Ordering",
      status: "confirmed",
      sourceQuote: "online ordering for our cakes and pastries",
      rationale: "Explicitly stated verbatim in the client request.",
    },
    {
      id: "sample-req-2",
      title: "Mobile-friendly website",
      description:
        "Ensure the website works smoothly on mobile screens as well as desktop browsers.",
      category: "Platform",
      status: "confirmed",
      sourceQuote: "a mobile-friendly website",
      rationale: "Explicitly stated verbatim in the client request.",
    },
    {
      id: "sample-req-3",
      title: "Loyalty program (conditional)",
      description:
        "Customer loyalty feature mentioned tentatively for a later phase depending on budget.",
      category: "Retention",
      status: "unclear",
      sourceQuote: "Maybe we could add a loyalty program later if budget allows",
      rationale:
        "Contains hedging language ('Maybe', 'if budget allows'); cannot be treated as confirmed scope.",
    },
    {
      id: "sample-req-4",
      title: "Checkout payment method",
      description:
        "No payment gateway or accepted payment options are stated for online orders.",
      category: "Payments",
      status: "missing",
      sourceQuote: null,
      rationale:
        "Online ordering requires confirming accepted payment methods before estimation.",
    },
  ],
  deliverables: [
    {
      id: "sample-del-1",
      title: "Responsive bakery storefront",
      description: "Mobile-friendly pages showcasing cakes and pastries.",
      category: "Frontend",
      status: "confirmed",
      sourceQuote: "a mobile-friendly website",
    },
    {
      id: "sample-del-2",
      title: "Online ordering flow",
      description:
        "Order selection and checkout flow pending payment/fulfilment decisions.",
      category: "Core Flow",
      status: "unclear",
      sourceQuote: "online ordering for our cakes and pastries",
    },
  ],
  missingDecisions: [
    {
      id: "sample-dec-1",
      topic: "Payment method",
      question: "How will customers pay for online orders?",
      whyItMatters:
        "Determines checkout integration, transaction fees, and compliance requirements.",
      impact: "high",
      optionsToConsider: ["Stripe / Card", "Pay on pickup", "UPI / Wallets"],
    },
  ],
  clientQuestions: [
    {
      id: "sample-q-1",
      question:
        "Which payment methods should we support at checkout, and will orders be pickup, local delivery, or both?",
      priority: "high",
      context: "Required before estimating checkout and order management.",
      relatedTopic: "Payments & Fulfilment",
    },
    {
      id: "sample-q-2",
      question: "Which calendar year is intended for the May 15 launch target?",
      priority: "medium",
      context: "Confirms realistic milestone planning.",
      relatedTopic: "Timeline",
    },
  ],
};

type ShowcaseRowId =
  | "request"
  | "requirements"
  | "deliverables"
  | "decisions"
  | "questions";

const SHOWCASE_ROWS: ReadonlyArray<{
  id: ShowcaseRowId;
  num: string;
  label: string;
  meta: string;
}> = [
  {
    id: "requirements",
    num: "01",
    label: "Requirements & Quotes",
    meta: "Confirmed · Unclear · Missing",
  },
  {
    id: "request",
    num: "02",
    label: "Original Client Request",
    meta: "Read-only evidence highlights",
  },
  {
    id: "deliverables",
    num: "03",
    label: "Deliverables Checklist",
    meta: "Unchecked until verified",
  },
  {
    id: "decisions",
    num: "04",
    label: "Missing Decisions",
    meta: "Ranked by delivery impact",
  },
  {
    id: "questions",
    num: "05",
    label: "Client Questions",
    meta: "Ready to copy before kickoff",
  },
];

export function WorkspacePreviewSection() {
  const [activeRow, setActiveRow] = useState<ShowcaseRowId>("requirements");

  const briefCopyText = formatBriefAsMarkdown(
    SAMPLE_ANALYSIS.projectBrief,
    SAMPLE_ANALYSIS.deliverables,
    new Set(),
    SAMPLE_ANALYSIS.projectBrief,
  );
  const fullPackageCopyText = formatFullAnalysisAsMarkdown(
    SAMPLE_ANALYSIS,
    SAMPLE_ANALYSIS.projectBrief,
    new Set(),
    {},
  );
  const questionsCopyText = formatQuestionsForClient(
    SAMPLE_ANALYSIS.clientQuestions,
  );

  return (
    <div className="grid items-start gap-8 lg:grid-cols-12 lg:gap-10">
      {/* Left numbered hairline directory matching reference Case Studies */}
      <div className="lg:col-span-5">
        <div
          role="tablist"
          aria-label="BriefReady showcase views"
          className="divide-y divide-white/[0.1] border-y border-white/[0.1]"
        >
          {SHOWCASE_ROWS.map((row) => {
            const active = activeRow === row.id;
            return (
              <button
                key={row.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveRow(row.id)}
                className={cn(
                  "group flex w-full cursor-pointer items-center justify-between gap-4 px-2 py-5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60",
                  active
                    ? "bg-gradient-to-r from-accent/15 to-transparent text-white"
                    : "text-ink-secondary hover:bg-white/[0.03] hover:text-ink",
                )}
              >
                <div className="flex items-baseline gap-4">
                  <span
                    className={cn(
                      "font-mono text-xs tabular-nums",
                      active ? "text-[#9ea4ff]" : "text-ink-muted",
                    )}
                  >
                    {row.num}
                  </span>
                  <div>
                    <p className="text-base font-medium tracking-[-0.01em] sm:text-lg">
                      {row.label}
                    </p>
                    <p className="mt-0.5 text-[11px] uppercase tracking-[0.06em] text-ink-muted">
                      {row.meta}
                    </p>
                  </div>
                </div>
                <ArrowUpRight
                  className={cn(
                    "h-4 w-4 shrink-0 transition-transform duration-200",
                    active
                      ? "translate-x-0.5 -translate-y-0.5 text-[#a6abff]"
                      : "text-ink-muted group-hover:translate-x-0.5 group-hover:-translate-y-0.5",
                  )}
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-ink-muted">
            Interactive sample — real UI components
          </p>
          <Link href="/workspace">
            <Button variant="primary" size="sm">
              <span>Launch Workspace</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </Link>
        </div>
      </div>

      {/* Right floating dark translucent workspace preview */}
      <div className="lg:col-span-7">
        <div className="glass-panel overflow-hidden rounded-[24px] p-4 sm:p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3.5">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-rose-400/70" aria-hidden="true" />
              <span className="h-2 w-2 rounded-full bg-amber-300/70" aria-hidden="true" />
              <span className="h-2 w-2 rounded-full bg-emerald-400/70" aria-hidden="true" />
              <span className="ml-2 font-mono text-[11px] text-ink-muted">
                briefready / workspace
              </span>
            </div>
            <Badge tone="neutral">Sample preview</Badge>
          </div>

          <div className="space-y-5">
            <AnalysisSummaryBar
              projectTitle={SAMPLE_ANALYSIS.projectBrief.projectTitle}
              requirements={SAMPLE_ANALYSIS.requirements}
              deliverablesCount={SAMPLE_ANALYSIS.deliverables.length}
              questionsCount={SAMPLE_ANALYSIS.clientQuestions.length}
              briefCopyText={briefCopyText}
              briefCopyLabel="Copy brief & checklist"
              briefCopiedLabel="Brief & checklist copied"
              briefCopyDescription="Copies the sample project brief and deliverables checklist as Markdown"
              fullPackageCopyText={fullPackageCopyText}
              questionsCopyText={questionsCopyText}
            />

            {activeRow === "requirements" && (
              <div className="animate-panel-enter grid gap-3 sm:grid-cols-2">
                {SAMPLE_ANALYSIS.requirements.map((item) => (
                  <RequirementCard
                    key={item.id}
                    item={item}
                    originalRequest={SAMPLE_REQUEST}
                  />
                ))}
              </div>
            )}

            {activeRow === "request" && (
              <div className="animate-panel-enter space-y-3 rounded-2xl border border-white/[0.1] bg-[#060712] p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-ink-muted">
                    Read-only client submission
                  </span>
                  <Badge tone="accent">2 exact matches</Badge>
                </div>
                <p className="text-[15px] leading-relaxed text-ink">
                  We run a local bakery and need{" "}
                  <mark className="quote-highlight">
                    a mobile-friendly website
                  </mark>{" "}
                  with{" "}
                  <mark className="quote-highlight">
                    online ordering for our cakes and pastries
                  </mark>
                  . Maybe we could add a loyalty program later if budget allows.
                  We would love to launch by May 15.
                </p>
              </div>
            )}

            {activeRow === "deliverables" && (
              <div className="animate-panel-enter space-y-2.5">
                {SAMPLE_ANALYSIS.deliverables.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-white/[0.1] bg-[#060712] p-4"
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className="mt-1 h-4 w-4 shrink-0 rounded border border-border-strong"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="text-sm font-semibold text-ink">
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-xs text-ink-secondary">
                          {item.description}
                        </p>
                      </div>
                    </div>
                    <Badge
                      tone={item.status === "confirmed" ? "confirmed" : "unclear"}
                    >
                      {item.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}

            {activeRow === "decisions" && (
              <div className="animate-panel-enter space-y-3">
                {SAMPLE_ANALYSIS.missingDecisions.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-white/[0.1] bg-[#060712] p-5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">
                        {item.topic}
                      </span>
                      <Badge tone="missing">High impact</Badge>
                    </div>
                    <p className="mt-2 text-[15px] font-semibold text-ink">
                      {item.question}
                    </p>
                    <p className="mt-1 text-xs text-ink-secondary">
                      {item.whyItMatters}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {item.optionsToConsider.map((opt) => (
                        <span
                          key={opt}
                          className="rounded-full border border-white/[0.1] bg-white/[0.04] px-2.5 py-0.5 text-[11px] text-ink-secondary"
                        >
                          {opt}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {activeRow === "questions" && (
              <ol className="animate-panel-enter space-y-3">
                {SAMPLE_ANALYSIS.clientQuestions.map((item, idx) => (
                  <li
                    key={item.id}
                    className="rounded-xl border border-white/[0.1] bg-[#060712] p-4"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-white/[0.08] font-mono text-[10px] text-ink">
                        {idx + 1}
                      </span>
                      <Badge
                        tone={item.priority === "high" ? "missing" : "unclear"}
                      >
                        {item.priority === "high"
                          ? "High priority"
                          : "Medium priority"}
                      </Badge>
                      <span className="text-xs text-ink-muted">
                        {item.relatedTopic}
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-medium text-ink">
                      {item.question}
                    </p>
                    <p className="mt-1 text-xs text-ink-secondary">
                      {item.context}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
