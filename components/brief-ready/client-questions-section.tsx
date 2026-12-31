"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Circle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { formatQuestionsForClient } from "@/lib/formatters/brief-export";
import type { ClientQuestion } from "@/lib/schemas/brief";
import { cn } from "@/lib/utils/cn";
import {
  BLOCKING_PRIORITY_META,
  BLOCKING_PRIORITY_ORDER,
  getBlockingPriority,
  getQuestionPrioritySummary,
  type BlockingPriority,
} from "@/lib/utils/priorities";

export type QuestionPriorityFilter = "all" | BlockingPriority | "unresolved";

interface QuestionsPanelProps {
  questions: readonly ClientQuestion[];
  resolvedIds?: ReadonlySet<string>;
  onToggleResolved?: (id: string) => void;
  activeFilter?: QuestionPriorityFilter;
  onFilterChange?: (filter: QuestionPriorityFilter) => void;
}

export function QuestionsPanel({
  questions,
  resolvedIds,
  onToggleResolved,
  activeFilter,
  onFilterChange,
}: QuestionsPanelProps) {
  const [internalFilter, setInternalFilter] =
    useState<QuestionPriorityFilter>("all");
  const [internalResolved, setInternalResolved] = useState<ReadonlySet<string>>(
    () => new Set(),
  );

  const filter = activeFilter ?? internalFilter;
  const setFilter = onFilterChange ?? setInternalFilter;
  const resolved = resolvedIds ?? internalResolved;

  function toggleResolved(id: string) {
    if (onToggleResolved) {
      onToggleResolved(id);
      return;
    }
    setInternalResolved((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const annotatedQuestions = useMemo(
    () =>
      questions
        .map((question) => ({
          question,
          tier: getBlockingPriority(question),
        }))
        .sort((a, b) => {
          const aResolved = resolved.has(a.question.id) ? 1 : 0;
          const bResolved = resolved.has(b.question.id) ? 1 : 0;
          if (aResolved !== bResolved) return aResolved - bResolved;
          return (
            BLOCKING_PRIORITY_META[a.tier].order -
            BLOCKING_PRIORITY_META[b.tier].order
          );
        }),
    [questions, resolved],
  );

  const summary = useMemo(
    () => getQuestionPrioritySummary(questions, resolved),
    [questions, resolved],
  );

  const filteredQuestions = useMemo(() => {
    if (filter === "all") return annotatedQuestions;
    if (filter === "unresolved") {
      return annotatedQuestions.filter((item) => !resolved.has(item.question.id));
    }
    return annotatedQuestions.filter((item) => item.tier === filter);
  }, [annotatedQuestions, filter, resolved]);

  const allQuestionsText = useMemo(
    () => formatQuestionsForClient(questions, resolved),
    [questions, resolved],
  );

  if (questions.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border-strong bg-surface-subtle/50 px-5 py-10 text-center">
        <p className="text-sm font-medium text-ink">
          No client questions generated
        </p>
        <p className="mt-1 text-xs text-ink-muted">
          Prioritised clarification questions (P1 / P2 / P3) will appear here
          ready to send to the client.
        </p>
      </div>
    );
  }

  const filterOptions: Array<{
    value: QuestionPriorityFilter;
    label: string;
    count: number;
    title?: string;
  }> = [
    { value: "all", label: "All", count: summary.total },
    ...BLOCKING_PRIORITY_ORDER.map((tier) => ({
      value: tier,
      label: tier,
      count: summary.byTier[tier],
      title: `${BLOCKING_PRIORITY_META[tier].label}: ${BLOCKING_PRIORITY_META[tier].definition}`,
    })),
    {
      value: "unresolved",
      label: "Unanswered",
      count: summary.unanswered,
    },
  ];

  return (
    <div className="space-y-4">
      {/* Open-decision & blocking-priority summary */}
      <div className="grid gap-3 rounded-xl border border-border bg-canvas/70 p-4 sm:grid-cols-3">
        <div>
          <p className="text-[11px] font-medium text-ink-muted">
            Unanswered questions
          </p>
          <p className="mt-0.5 text-2xl font-semibold tabular-nums text-ink">
            {summary.unanswered}
            <span className="ml-1.5 text-xs font-normal text-ink-muted">
              of {summary.total}
            </span>
          </p>
        </div>
        <div>
          <p className="text-[11px] font-medium text-ink-muted">
            P1 blocking decisions
          </p>
          <p
            className={cn(
              "mt-0.5 text-2xl font-semibold tabular-nums",
              summary.unansweredByTier.P1 > 0
                ? "text-missing-ink"
                : "text-confirmed-ink",
            )}
          >
            {summary.unansweredByTier.P1}
            <span className="ml-1.5 text-xs font-normal text-ink-muted">
              {summary.unansweredByTier.P1 === 0
                ? "clear to start"
                : "open blockers"}
            </span>
          </p>
        </div>
        <div>
          <p className="text-[11px] font-medium text-ink-muted">Resolved</p>
          <p className="mt-0.5 text-2xl font-semibold tabular-nums text-confirmed-ink">
            {summary.resolved}
          </p>
        </div>
      </div>

      {/* Concise P1 / P2 / P3 legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-ink-muted">
        {BLOCKING_PRIORITY_ORDER.map((tier) => (
          <span key={tier} className="inline-flex items-center gap-1.5">
            <strong className="font-mono font-semibold text-ink-secondary">
              {tier}
            </strong>
            <span>{BLOCKING_PRIORITY_META[tier].shortLabel}</span>
          </span>
        ))}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label="Filter questions by blocking priority"
          className="inline-flex flex-wrap gap-1.5 rounded-lg border border-border bg-surface-subtle p-1"
        >
          {filterOptions.map((option) => {
            const active = filter === option.value;
            return (
              <button
                key={option.value}
                type="button"
                title={option.title}
                onClick={() => setFilter(option.value)}
                aria-pressed={active}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight/50",
                  active
                    ? "bg-accent/45 text-white shadow-[var(--shadow-pill-glow)] ring-1 ring-accent-border"
                    : "text-ink-secondary hover:text-ink",
                )}
              >
                <span>{option.label}</span>
                <span className="tabular-nums text-ink-muted">
                  {option.count}
                </span>
              </button>
            );
          })}
        </div>

        <CopyButton
          text={allQuestionsText}
          label="Copy all questions"
          copiedLabel="Questions copied"
        />
      </div>

      {filteredQuestions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border-strong bg-surface-subtle/50 px-5 py-8 text-center">
          <p className="text-sm font-medium text-ink">
            {filter === "unresolved"
              ? "All clarification questions are marked resolved"
              : `No ${filter} questions listed`}
          </p>
        </div>
      ) : (
        <ol className="space-y-3">
          {filteredQuestions.map(({ question: item, tier }, index) => {
            const meta = BLOCKING_PRIORITY_META[tier];
            const isResolved = resolved.has(item.id);

            return (
              <li
                key={item.id}
                className={cn(
                  "rounded-xl border p-4 transition-colors sm:p-5",
                  isResolved
                    ? "border-confirmed-border/60 bg-confirmed-bg/15 opacity-80"
                    : "border-border bg-surface hover:border-border-strong",
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-surface-subtle font-mono text-[11px] font-medium tabular-nums text-ink-secondary">
                      {index + 1}
                    </span>
                    <Badge tone={isResolved ? "confirmed" : meta.tone}>
                      {isResolved ? `${tier} · Resolved` : meta.label}
                    </Badge>
                    <span className="text-xs font-medium text-ink-muted">
                      {item.relatedTopic}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => toggleResolved(item.id)}
                      aria-pressed={isResolved}
                      aria-label={
                        isResolved
                          ? `Reopen question ${index + 1}`
                          : `Mark question ${index + 1} as resolved`
                      }
                      className={cn(
                        "h-7 px-2 text-[11px]",
                        isResolved
                          ? "text-confirmed-ink hover:text-ink"
                          : "text-ink-muted hover:text-ink",
                      )}
                    >
                      {isResolved ? (
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Circle className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{isResolved ? "Resolved" : "Mark resolved"}</span>
                    </Button>

                    <CopyButton
                      text={`[${tier} · ${meta.shortLabel}] ${item.question}`}
                      label="Copy"
                      copiedLabel="Copied"
                      variant="ghost"
                      size="sm"
                      ariaLabel={`Copy question ${index + 1}`}
                      className="h-7 px-2 text-[11px] text-ink-muted hover:text-ink"
                    />
                  </div>
                </div>

                <p className="mt-3 text-[15px] font-medium leading-relaxed text-ink">
                  {item.question}
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                  <span className="font-medium text-ink-secondary">
                    Why it matters:
                  </span>{" "}
                  {item.context}
                </p>
                {!isResolved && (
                  <p className="mt-1 text-[11px] text-ink-muted">
                    {meta.definition}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

export { QuestionsPanel as ClientQuestionsSection };
