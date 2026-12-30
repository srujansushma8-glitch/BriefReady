"use client";

import { useMemo } from "react";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { CopyButton } from "@/components/ui/copy-button";
import { formatQuestionsForClient } from "@/lib/formatters/brief-export";
import type { ClientQuestion, PriorityLevel } from "@/lib/schemas/brief";

const PRIORITY_META: Record<
  PriorityLevel,
  { label: string; tone: BadgeTone; order: number }
> = {
  high: { label: "High priority", tone: "missing", order: 0 },
  medium: { label: "Medium priority", tone: "unclear", order: 1 },
  low: { label: "Low priority", tone: "neutral", order: 2 },
};

interface ClientQuestionsSectionProps {
  questions: readonly ClientQuestion[];
}

export function ClientQuestionsSection({
  questions,
}: ClientQuestionsSectionProps) {
  const sortedQuestions = useMemo(
    () =>
      [...questions].sort(
        (a, b) => PRIORITY_META[a.priority].order - PRIORITY_META[b.priority].order,
      ),
    [questions],
  );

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

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-ink-secondary">
          Prioritised and written for non-technical clients so you can send them
          directly before kickoff.
        </p>
        <CopyButton
          text={allQuestionsText}
          label="Copy all questions"
          copiedLabel="Questions copied"
        />
      </div>

      <ol className="space-y-3">
        {sortedQuestions.map((item, index) => {
          const priority = PRIORITY_META[item.priority];

          return (
            <li
              key={item.id}
              className="rounded-xl border border-border bg-surface p-4 sm:p-5"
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
                />
              </div>

              <p className="mt-3 text-[15px] font-medium leading-relaxed text-ink">
                {item.question}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                <span className="font-medium text-ink-secondary">Context:</span>{" "}
                {item.context}
              </p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
