"use client";

import { useMemo, useState } from "react";
import { MessageSquarePlus, Scale } from "lucide-react";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import {
  formatDecisionsSummary,
  formatSingleDecision,
} from "@/lib/formatters/brief-export";
import type { MissingDecision, PriorityLevel } from "@/lib/schemas/brief";
import { cn } from "@/lib/utils/cn";

const IMPACT_META: Record<
  PriorityLevel,
  { label: string; tone: BadgeTone; order: number }
> = {
  high: { label: "High impact", tone: "missing", order: 0 },
  medium: { label: "Medium impact", tone: "unclear", order: 1 },
  low: { label: "Low impact", tone: "neutral", order: 2 },
};

export type DecisionImpactFilter = "all" | PriorityLevel;

interface DecisionTrackerProps {
  decisions: readonly MissingDecision[];
  decisionNotes: Readonly<Record<string, string>>;
  onNoteChange: (id: string, note: string) => void;
  activeFilter?: DecisionImpactFilter;
  onFilterChange?: (filter: DecisionImpactFilter) => void;
}

export function DecisionTracker({
  decisions,
  decisionNotes,
  onNoteChange,
  activeFilter,
  onFilterChange,
}: DecisionTrackerProps) {
  const [internalFilter, setInternalFilter] =
    useState<DecisionImpactFilter>("all");
  const filter = activeFilter ?? internalFilter;
  const setFilter = onFilterChange ?? setInternalFilter;
  const [openNoteIds, setOpenNoteIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );

  const sortedDecisions = useMemo(
    () =>
      [...decisions].sort(
        (a, b) => IMPACT_META[a.impact].order - IMPACT_META[b.impact].order,
      ),
    [decisions],
  );

  const counts = useMemo(() => {
    const result = { all: decisions.length, high: 0, medium: 0, low: 0 };
    for (const item of decisions) {
      result[item.impact] += 1;
    }
    return result;
  }, [decisions]);

  const filteredDecisions = useMemo(() => {
    if (filter === "all") return sortedDecisions;
    return sortedDecisions.filter((item) => item.impact === filter);
  }, [filter, sortedDecisions]);

  const copyAllPayload = useMemo(
    () => formatDecisionsSummary(sortedDecisions, decisionNotes),
    [sortedDecisions, decisionNotes],
  );

  function toggleNoteEditor(id: string) {
    setOpenNoteIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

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

  const filterOptions: Array<{
    value: DecisionImpactFilter;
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
        Clarification suggestions ordered by impact — not confirmed project
        requirements.
      </p>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label="Filter missing decisions by impact"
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
          text={copyAllPayload}
          label="Copy decisions"
          copiedLabel="Decisions copied"
        />
      </div>

      {filteredDecisions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border-strong bg-surface-subtle/50 px-5 py-8 text-center">
          <p className="text-sm font-medium text-ink">
            No {filter}-impact decisions flagged
          </p>
        </div>
      ) : (
        <div className="grid gap-3">
          {filteredDecisions.map((decision) => {
            const impact = IMPACT_META[decision.impact];
            const userNote = decisionNotes[decision.id] ?? "";
            const hasNote = userNote.trim().length > 0;
            const isNoteOpen = openNoteIds.has(decision.id) || hasNote;
            const noteId = `decision-note-${decision.id}`;

            return (
              <article
                key={decision.id}
                className="rounded-xl border border-border bg-surface p-4 transition-colors hover:border-border-strong sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Scale
                      className="h-3.5 w-3.5 shrink-0 text-ink-muted"
                      aria-hidden="true"
                    />
                    <span className="text-xs font-semibold uppercase tracking-[0.06em] text-ink-muted">
                      {decision.topic}
                    </span>
                    <Badge tone={impact.tone}>{impact.label}</Badge>
                  </div>

                  <CopyButton
                    text={formatSingleDecision(decision, userNote)}
                    label="Copy"
                    copiedLabel="Copied"
                    variant="ghost"
                    size="sm"
                    ariaLabel={`Copy decision: ${decision.topic}`}
                    className="h-7 px-2 text-[11px] text-ink-muted hover:text-ink"
                  />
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

                <div className="mt-3.5 border-t border-border pt-3">
                  {!isNoteOpen ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => toggleNoteEditor(decision.id)}
                      className="h-7 px-2 text-xs text-ink-muted hover:text-ink"
                    >
                      <MessageSquarePlus
                        className="h-3.5 w-3.5"
                        aria-hidden="true"
                      />
                      <span>Add your decision note</span>
                    </Button>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label
                          htmlFor={noteId}
                          className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-secondary"
                        >
                          <span>Your decision note</span>
                          <Badge
                            tone="accent"
                            className="px-1.5 py-0 text-[10px] font-medium normal-case tracking-normal"
                          >
                            User-added
                          </Badge>
                        </label>
                        {!hasNote && (
                          <button
                            type="button"
                            onClick={() => toggleNoteEditor(decision.id)}
                            aria-label={`Close note editor for ${decision.topic}`}
                            className="cursor-pointer rounded px-1 py-0.5 text-[11px] text-ink-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
                          >
                            Close
                          </button>
                        )}
                      </div>
                      <textarea
                        id={noteId}
                        rows={2}
                        value={userNote}
                        onChange={(event) =>
                          onNoteChange(decision.id, event.target.value)
                        }
                        placeholder="Record your team's preference or note for the client (not from the original request)..."
                        className="w-full resize-y rounded-lg border border-border bg-canvas/70 px-3 py-2 text-xs leading-relaxed text-ink placeholder:text-ink-muted focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20"
                      />
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export { DecisionTracker as MissingDecisionsSection };
