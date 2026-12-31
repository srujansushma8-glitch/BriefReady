"use client";

import { useMemo, useState } from "react";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { CopyButton } from "@/components/ui/copy-button";
import { formatQuestionsForClient } from "@/lib/formatters/brief-export";
import type { ClientQuestion, PriorityLevel } from "@/lib/schemas/brief";
import { cn } from "@/lib/utils/cn";

const PRIORITY_META: Record<
  PriorityLevel,
  { label: string; tone: BadgeTone; order: number }
> = {
  high: { label: "High priority", tone: "missing", order: 0 },
  medium: { label: "Medium priority", tone: "unclear", order: 1 },
  low: { label: "Low priority", tone: "neutral", order: 2 },
};

export type QuestionPriorityFilter = "all" | PriorityLevel;

interface QuestionsPanelProps {
  questions: readonly ClientQuestion[];
  activeFilter?: QuestionPriorityFilter;
  onFilterChange?: (filter: QuestionPriorityFilter) => void;
}

export function QuestionsPanel({
  questions,
  activeFilter,
  onFilterChange,
}: QuestionsPanelProps) {
  const [internalFilter, setInternalFilter] =
    useState<QuestionPriorityFilter>("all");
  const filter = activeFilter ?? internalFilter;
  const setFilter = onFilterChange ?? setInternalFilter;

  const sortedQuestions = useMemo(
    () =>
      [...questions].sort(
        (a, b) =>
          PRIORITY_META[a.priority].order - PRIORITY_META[b.priority].order,
      ),
    [questions],
  );

  const counts = useMemo(() => {
    const result = { all: questions.length, high: 0, medium: 0, low: 0 };
    for (const item of questions) {
      result[item.priority] += 1;
    }
    return result;
  }, [questions]);

  const filteredQuestions = useMemo(() => {
    if (filter === "all") return sortedQuestions;
    return sortedQuestions.filter((item) => item.priority === filter);
  }, [filter, sortedQuestions]);

  const allQuestionsText = useMemo(
    () => formatQuestionsForClient(sortedQuestions),
    [sortedQuestions],
  );

  if (sortedQuestions.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border-strong bg-surface-subtle/50 px-5 py-10 text-center">
        <p className="text-sm font-medium text-ink">
          No client questions generated
        </p>
        <p className="mt-1 text-xs text-ink-muted">
          Prioritised clarification questions will appear here ready to send to
          the client.
        </p>
      </div>
    );
  }

  const filterOptions: Array<{
    value: QuestionPriorityFilter;
    label: string;
    count: number;
  }> = [
    { value: "all", label: "All", count: counts.all },
    { value: "high", label: "High", count: counts.high },
    { value: "medium", label: "Medium", count: counts.medium },
    { value: "low", label: "Low", count: counts.low },
  ];

  return (
    <div className="space-y-4">
      <p className="text-xs text-ink-secondary">
        Prioritised and written for non-technical clients so you can send them
        directly before kickoff.
      </p>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label="Filter questions by priority"
          className="inline-flex flex-wrap gap-1.5 rounded-lg border border-border bg-surface-subtle p-1"
        >
          {filterOptions.map((option) => {
            const active = filter === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setFilter(option.value)}
                aria-pressed={active}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40",
                  active
                    ? "bg-accent/25 text-white shadow-[0_0_12px_-2px_rgba(110,107,255,0.45)] ring-1 ring-accent-border"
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
            No {filter}-priority questions listed
          </p>
        </div>
      ) : (
        <ol className="space-y-3">
          {filteredQuestions.map((item, index) => {
            const priority = PRIORITY_META[item.priority];

            return (
              <li
                key={item.id}
                className="rounded-xl border border-border bg-surface p-4 transition-colors hover:border-border-strong sm:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-surface-subtle font-mono text-[11px] font-medium tabular-nums text-ink-secondary">
                      {index + 1}
                    </span>
                    <Badge tone={priority.tone}>{priority.label}</Badge>
                    <span className="text-xs font-medium text-ink-muted">
                      {item.relatedTopic}
                    </span>
                  </div>

                  <CopyButton
                    text={item.question}
                    label="Copy"
                    copiedLabel="Copied"
                    variant="ghost"
                    size="sm"
                    ariaLabel={`Copy question ${index + 1}`}
                    className="h-7 px-2 text-[11px] text-ink-muted hover:text-ink"
                  />
                </div>

                <p className="mt-3 text-[15px] font-medium leading-relaxed text-ink">
                  {item.question}
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                  <span className="font-medium text-ink-secondary">
                    Context:
                  </span>{" "}
                  {item.context}
                </p>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

export { QuestionsPanel as ClientQuestionsSection };
