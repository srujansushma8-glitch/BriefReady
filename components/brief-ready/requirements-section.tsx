"use client";

import { useMemo, useState } from "react";
import {
  REQUIREMENT_STATUS_META,
  RequirementCard,
} from "@/components/brief-ready/requirement-card";
import { CopyButton } from "@/components/ui/copy-button";
import {
  formatConfirmedRequirements,
  formatRequirementsSummary,
} from "@/lib/formatters/brief-export";
import {
  getRequirementCounts,
  type RequirementItem,
  type RequirementStatus,
} from "@/lib/schemas/brief";
import { cn } from "@/lib/utils/cn";

export type RequirementFilterValue = "all" | RequirementStatus;

const GROUP_ORDER: readonly RequirementStatus[] = [
  "confirmed",
  "unclear",
  "missing",
];

interface RequirementsSectionProps {
  requirements: readonly RequirementItem[];
  originalStatusById?: Readonly<Record<string, RequirementStatus>>;
  onStatusChange?: (id: string, nextStatus: RequirementStatus) => void;
  activeFilter?: RequirementFilterValue;
  onFilterChange?: (filter: RequirementFilterValue) => void;
  originalRequest?: string;
  onLocateQuote?: (quote: string) => void;
}

export function RequirementsSection({
  requirements,
  originalStatusById,
  onStatusChange,
  activeFilter,
  onFilterChange,
  originalRequest,
  onLocateQuote,
}: RequirementsSectionProps) {
  const [internalFilter, setInternalFilter] =
    useState<RequirementFilterValue>("all");
  const filter = activeFilter ?? internalFilter;
  const setFilter = onFilterChange ?? setInternalFilter;

  const counts = useMemo(
    () => getRequirementCounts(requirements),
    [requirements],
  );

  const grouped = useMemo(() => {
    const map: Record<RequirementStatus, RequirementItem[]> = {
      confirmed: [],
      unclear: [],
      missing: [],
    };
    for (const item of requirements) {
      map[item.status].push(item);
    }
    return map;
  }, [requirements]);

  const filters: Array<{
    value: RequirementFilterValue;
    label: string;
    count: number;
  }> = [
    { value: "all", label: "All", count: counts.total },
    { value: "confirmed", label: "Confirmed", count: counts.confirmed },
    { value: "unclear", label: "Unclear", count: counts.unclear },
    { value: "missing", label: "Missing", count: counts.missing },
  ];

  const confirmedCopyPayload = useMemo(
    () => formatConfirmedRequirements(requirements, originalStatusById),
    [requirements, originalStatusById],
  );

  const copyPayload = useMemo(
    () => formatRequirementsSummary(requirements, originalStatusById),
    [requirements, originalStatusById],
  );

  const visibleGroups =
    filter === "all"
      ? GROUP_ORDER.filter((status) => grouped[status].length > 0)
      : [filter];

  const hasVisibleItems =
    filter === "all" ? requirements.length > 0 : grouped[filter].length > 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label="Filter requirements by status"
          className="inline-flex flex-wrap gap-1.5 rounded-lg border border-border bg-surface-subtle p-1"
        >
          {filters.map((option) => {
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

        <div className="flex flex-wrap items-center gap-2">
          {counts.confirmed > 0 && (
            <CopyButton
              text={confirmedCopyPayload}
              label="Copy confirmed"
              copiedLabel="Confirmed copied"
              variant="secondary"
            />
          )}
          <CopyButton
            text={copyPayload}
            label="Copy all"
            copiedLabel="All copied"
            disabled={requirements.length === 0}
          />
        </div>
      </div>

      {!hasVisibleItems ? (
        <div className="rounded-xl border border-dashed border-border-strong bg-surface-subtle/50 px-5 py-10 text-center">
          <p className="text-sm font-medium text-ink">
            No {filter === "all" ? "" : `${filter} `}requirements returned
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            {filter === "all"
              ? "The analysis response did not include any requirement items."
              : "Try selecting a different status filter to review other items."}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {visibleGroups.map((status) => {
            const meta = REQUIREMENT_STATUS_META[status];
            const items = grouped[status];
            const StatusIcon = meta.icon;
            const headingId = `req-group-${status}`;

            return (
              <section
                key={status}
                aria-labelledby={headingId}
                className="space-y-3"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-2">
                  <div className="flex items-center gap-2">
                    <StatusIcon
                      className={cn(
                        "h-4 w-4",
                        status === "confirmed" && "text-confirmed-ink",
                        status === "unclear" && "text-unclear-ink",
                        status === "missing" && "text-missing-ink",
                      )}
                      aria-hidden="true"
                    />
                    <h3
                      id={headingId}
                      className="text-sm font-semibold tracking-[-0.01em] text-ink"
                    >
                      {meta.groupTitle}
                    </h3>
                    <span className="rounded-full bg-surface-subtle px-2 py-0.5 font-mono text-[11px] tabular-nums text-ink-secondary">
                      {items.length}
                    </span>
                  </div>
                  <p className="text-xs text-ink-muted">{meta.groupHint}</p>
                </div>

                <div className="grid gap-3">
                  {items.map((item) => (
                    <RequirementCard
                      key={item.id}
                      item={item}
                      originalStatus={originalStatusById?.[item.id]}
                      onStatusChange={onStatusChange}
                      originalRequest={originalRequest}
                      onLocateQuote={onLocateQuote}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
