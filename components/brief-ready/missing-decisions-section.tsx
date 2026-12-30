"use client";

import { useMemo } from "react";
import { Scale } from "lucide-react";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { CopyButton } from "@/components/ui/copy-button";
import { formatMissingDecisionsAsMarkdown } from "@/lib/formatters/brief-export";
import type { MissingDecision, PriorityLevel } from "@/lib/schemas/brief";

const IMPACT_META: Record<
  PriorityLevel,
  { label: string; tone: BadgeTone; order: number }
> = {
  high: { label: "High impact", tone: "missing", order: 0 },
  medium: { label: "Medium impact", tone: "unclear", order: 1 },
  low: { label: "Low impact", tone: "neutral", order: 2 },
};

interface MissingDecisionsSectionProps {
  decisions: readonly MissingDecision[];
}

export function MissingDecisionsSection({
  decisions,
}: MissingDecisionsSectionProps) {
  const sortedDecisions = useMemo(
    () =>
      [...decisions].sort(
        (a, b) => IMPACT_META[a.impact].order - IMPACT_META[b.impact].order,
      ),
    [decisions],
  );

  const copyPayload = useMemo(
    () => formatMissingDecisionsAsMarkdown(sortedDecisions),
    [sortedDecisions],
  );

  if (sortedDecisions.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border-strong bg-surface-subtle/50 px-5 py-10 text-center">
        <p className="text-sm font-medium text-ink">
          No missing decisions flagged
        </p>
        <p className="mt-1 text-xs text-ink-muted">
          Open product, scope, or technical decisions will be highlighted here.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-ink-secondary">
          Clarification suggestions ordered by impact — not confirmed project
          requirements.
        </p>
        <CopyButton
          text={copyPayload}
          label="Copy decisions"
          copiedLabel="Decisions copied"
        />
      </div>

      <div className="grid gap-3">
        {sortedDecisions.map((decision) => {
          const impact = IMPACT_META[decision.impact];

          return (
            <article
              key={decision.id}
              className="rounded-xl border border-border bg-surface p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Scale
                    className="h-3.5 w-3.5 shrink-0 text-ink-muted"
                    aria-hidden="true"
                  />
                  <span className="text-xs font-semibold uppercase tracking-[0.06em] text-ink-muted">
                    {decision.topic}
                  </span>
                </div>
                <Badge tone={impact.tone}>{impact.label}</Badge>
              </div>

              <h3 className="mt-2.5 text-[15px] font-semibold leading-snug text-ink">
                {decision.question}
              </h3>

              <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                <span className="font-medium text-ink">Why it matters:</span>{" "}
                {decision.whyItMatters}
              </p>

              {decision.optionsToConsider.length > 0 && (
                <div className="mt-3.5 border-t border-border pt-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
                    Options to discuss
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {decision.optionsToConsider.map((option) => (
                      <span
                        key={option}
                        className="rounded-md border border-border bg-canvas px-2.5 py-1 text-xs text-ink-secondary"
                      >
                        {option}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
