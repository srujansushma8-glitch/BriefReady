"use client";

import { AlertCircle, CheckCircle2, HelpCircle, RotateCcw } from "lucide-react";
import { EvidenceQuote } from "@/components/brief-ready/evidence-quote";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { CopyButton } from "@/components/ui/copy-button";
import { formatSingleRequirement } from "@/lib/formatters/brief-export";
import type { RequirementItem, RequirementStatus } from "@/lib/schemas/brief";

const STATUS_OPTIONS: readonly RequirementStatus[] = [
  "confirmed",
  "unclear",
  "missing",
];

export const REQUIREMENT_STATUS_META: Record<
  RequirementStatus,
  {
    label: string;
    groupTitle: string;
    groupHint: string;
    tone: BadgeTone;
    borderAccent: string;
    icon: typeof CheckCircle2;
  }
> = {
  confirmed: {
    label: "Confirmed",
    groupTitle: "Confirmed requirements",
    groupHint: "Explicitly stated in the client's request.",
    tone: "confirmed",
    borderAccent: "border-l-confirmed-ink/60",
    icon: CheckCircle2,
  },
  unclear: {
    label: "Unclear",
    groupTitle: "Unclear requirements",
    groupHint: "Ambiguous or open-ended wording requiring clarification.",
    tone: "unclear",
    borderAccent: "border-l-unclear-ink/65",
    icon: HelpCircle,
  },
  missing: {
    label: "Missing",
    groupTitle: "Missing requirements",
    groupHint: "Important details absent from the client's request.",
    tone: "missing",
    borderAccent: "border-l-missing-ink/60",
    icon: AlertCircle,
  },
};

interface RequirementCardProps {
  item: RequirementItem;
  originalStatus?: RequirementStatus;
  onStatusChange?: (id: string, nextStatus: RequirementStatus) => void;
  originalRequest?: string;
  onLocateQuote?: (quote: string) => void;
}

export function RequirementCard({
  item,
  originalStatus,
  onStatusChange,
  originalRequest,
  onLocateQuote,
}: RequirementCardProps) {
  const meta = REQUIREMENT_STATUS_META[item.status];
  const StatusIcon = meta.icon;
  const isEdited =
    originalStatus !== undefined && originalStatus !== item.status;

  return (
    <article className="rounded-xl border border-border bg-surface p-4 transition-colors duration-150 hover:border-border-strong sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={meta.tone}>
            <StatusIcon className="h-3 w-3" aria-hidden="true" />
            {meta.label}
          </Badge>
          {isEdited && (
            <Badge tone="accent" className="px-2 py-0 text-[10px]">
              Edited by you
            </Badge>
          )}
          <span className="text-xs font-medium text-ink-muted">
            {item.category}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {onStatusChange && (
            <>
              <label
                htmlFor={`req-status-${item.id}`}
                className="sr-only"
              >
                Change classification for {item.title}
              </label>
              <select
                id={`req-status-${item.id}`}
                value={item.status}
                onChange={(event) =>
                  onStatusChange(
                    item.id,
                    event.target.value as RequirementStatus,
                  )
                }
                aria-label={`Classification label for ${item.title}`}
                className="h-7 cursor-pointer rounded-md border border-border bg-surface-subtle px-2 text-[11px] font-medium text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-highlight/40"
              >
                {STATUS_OPTIONS.map((status) => (
                  <option key={status} value={status}>
                    {REQUIREMENT_STATUS_META[status].label}
                  </option>
                ))}
              </select>
            </>
          )}

          {isEdited && onStatusChange && originalStatus && (
            <button
              type="button"
              onClick={() => onStatusChange(item.id, originalStatus)}
              aria-label={`Reset label for ${item.title} to ${REQUIREMENT_STATUS_META[originalStatus].label}`}
              className="inline-flex h-7 cursor-pointer items-center gap-1 rounded px-2 text-[11px] font-medium text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight/40"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}

          <CopyButton
            text={formatSingleRequirement(item, originalStatus)}
            label="Copy"
            copiedLabel="Copied"
            variant="ghost"
            size="sm"
            ariaLabel={`Copy requirement: ${item.title}`}
            className="h-7 px-2 text-[11px] text-ink-muted hover:text-ink"
          />
        </div>
      </div>

      {isEdited && originalStatus && (
        <p className="mt-1.5 text-[11px] text-ink-muted">
          Originally classified as{" "}
          <span className="font-medium text-ink-secondary">
            {REQUIREMENT_STATUS_META[originalStatus].label}
          </span>
          . Original client quote is preserved below.
        </p>
      )}

      <h3 className="mt-2.5 text-[15px] font-semibold leading-snug text-ink">
        {item.title}
      </h3>
      <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
        {item.description}
      </p>

      <EvidenceQuote
        quote={item.sourceQuote}
        tone={item.status}
        originalRequest={originalRequest}
        onLocate={onLocateQuote}
        className="mt-3.5"
      />

      <p className="mt-3 text-xs leading-relaxed text-ink-muted">
        <span className="font-medium text-ink-secondary">Review note:</span>{" "}
        {item.rationale}
      </p>
    </article>
  );
}
