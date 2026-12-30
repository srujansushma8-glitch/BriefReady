"use client";

import { useMemo } from "react";
import { EvidenceQuote } from "@/components/brief-ready/evidence-quote";
import { REQUIREMENT_STATUS_META } from "@/components/brief-ready/requirement-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import {
  formatDeliverablesAsMarkdown,
  formatSingleDeliverable,
} from "@/lib/formatters/brief-export";
import type { DeliverableItem } from "@/lib/schemas/brief";
import { cn } from "@/lib/utils/cn";

interface DeliverablesChecklistProps {
  deliverables: readonly DeliverableItem[];
  checkedIds: ReadonlySet<string>;
  onToggle: (id: string) => void;
  onSetAll?: (checked: boolean) => void;
  originalRequest?: string;
  onLocateQuote?: (quote: string) => void;
}

export function DeliverablesChecklist({
  deliverables,
  checkedIds,
  onToggle,
  onSetAll,
  originalRequest,
  onLocateQuote,
}: DeliverablesChecklistProps) {
  const checkedCount = useMemo(() => {
    let count = 0;
    for (const item of deliverables) {
      if (checkedIds.has(item.id)) count += 1;
    }
    return count;
  }, [deliverables, checkedIds]);

  const copyPayload = useMemo(
    () => formatDeliverablesAsMarkdown(deliverables, checkedIds),
    [deliverables, checkedIds],
  );

  const progressPercent =
    deliverables.length > 0
      ? Math.round((checkedCount / deliverables.length) * 100)
      : 0;

  const allChecked =
    deliverables.length > 0 && checkedCount === deliverables.length;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-medium tabular-nums text-ink-secondary">
            {checkedCount} of {deliverables.length} completed
          </span>
          <div
            className="h-1.5 w-28 overflow-hidden rounded-full bg-surface-inset"
            role="progressbar"
            aria-valuenow={progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Deliverables completion progress"
          >
            <div
              className="h-full rounded-full bg-accent transition-all duration-200"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          {onSetAll && deliverables.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onSetAll(!allChecked)}
              className="h-7 px-2 text-[11px] text-ink-muted hover:text-ink"
            >
              {allChecked ? "Clear all" : "Check all"}
            </Button>
          )}
        </div>

        <CopyButton
          text={copyPayload}
          label="Copy checklist"
          copiedLabel="Checklist copied"
          disabled={deliverables.length === 0}
        />
      </div>

      {deliverables.length > 0 && (
        <p className="text-xs text-ink-muted">
          All proposed deliverables start unchecked. Check items manually as
          you complete them.
        </p>
      )}

      {deliverables.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border-strong bg-surface-subtle/50 px-5 py-10 text-center">
          <p className="text-sm font-medium text-ink">No deliverables listed</p>
          <p className="mt-1 text-xs text-ink-muted">
            Tangible deliverables returned by the analysis will appear here as
            an interactive checklist.
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {deliverables.map((item) => {
            const isChecked = checkedIds.has(item.id);
            const meta = REQUIREMENT_STATUS_META[item.status];
            const checkboxId = `deliverable-${item.id}`;

            return (
              <li
                key={item.id}
                className={cn(
                  "rounded-xl border p-4 transition-colors duration-150",
                  isChecked
                    ? "border-confirmed-border bg-confirmed-bg/35"
                    : "border-border bg-surface hover:border-border-strong",
                )}
              >
                <div className="flex items-start gap-3">
                  <input
                    id={checkboxId}
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => onToggle(item.id)}
                    className="mt-1 h-4 w-4 shrink-0 cursor-pointer rounded border-border-strong accent-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:ring-offset-2"
                  />
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <label
                          htmlFor={checkboxId}
                          className={cn(
                            "cursor-pointer text-sm font-semibold leading-snug text-ink",
                            isChecked && "line-through decoration-ink-muted/60",
                          )}
                        >
                          {item.title}
                        </label>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge tone={meta.tone}>{meta.label}</Badge>
                          <span className="text-[11px] font-medium text-ink-muted">
                            {item.category}
                          </span>
                          {isChecked && (
                            <Badge
                              tone="accent"
                              className="px-2 py-0 text-[10px]"
                            >
                              Checked by you
                            </Badge>
                          )}
                        </div>
                      </div>

                      <CopyButton
                        text={formatSingleDeliverable(item, isChecked)}
                        label="Copy"
                        copiedLabel="Copied"
                        variant="ghost"
                        size="sm"
                        ariaLabel={`Copy deliverable: ${item.title}`}
                        className="h-7 px-2 text-[11px] text-ink-muted hover:text-ink"
                      />
                    </div>

                    <p className="text-sm leading-relaxed text-ink-secondary">
                      {item.description}
                    </p>

                    {item.sourceQuote && (
                      <EvidenceQuote
                        quote={item.sourceQuote}
                        tone={item.status}
                        originalRequest={originalRequest}
                        onLocate={onLocateQuote}
                        compact
                      />
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
