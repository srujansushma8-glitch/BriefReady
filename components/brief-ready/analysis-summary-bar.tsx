import { AlertTriangle } from "lucide-react";
import { CopyActions } from "@/components/brief-ready/copy-actions";
import { Badge } from "@/components/ui/badge";
import {
  getRequirementCounts,
  type RequirementItem,
} from "@/lib/schemas/brief";

interface AnalysisSummaryBarProps {
  projectTitle: string;
  isTitleEdited?: boolean;
  hasAnyBriefEdits?: boolean;
  isStale?: boolean;
  requirements: readonly RequirementItem[];
  deliverablesCount: number;
  questionsCount: number;
  openDecisionsCount?: number;
  p1BlockersCount?: number;
  approvedReplyUpdatesCount?: number;
  briefCopyText: string;
  briefCopyLabel: string;
  briefCopiedLabel: string;
  briefCopyDescription: string;
  fullPackageCopyText: string;
  questionsCopyText: string;
}

export function AnalysisSummaryBar({
  projectTitle,
  isTitleEdited = false,
  hasAnyBriefEdits = false,
  isStale = false,
  requirements,
  deliverablesCount,
  questionsCount,
  openDecisionsCount,
  p1BlockersCount,
  approvedReplyUpdatesCount = 0,
  briefCopyText,
  briefCopyLabel,
  briefCopiedLabel,
  briefCopyDescription,
  fullPackageCopyText,
  questionsCopyText,
}: AnalysisSummaryBarProps) {
  const counts = getRequirementCounts(requirements);

  const metrics = [
    {
      label: "Confirmed",
      value: counts.confirmed,
      valueClass: "text-confirmed-ink",
    },
    {
      label: "Unclear",
      value: counts.unclear,
      valueClass: "text-unclear-ink",
    },
    {
      label: "Missing",
      value: counts.missing,
      valueClass: "text-missing-ink",
    },
    {
      label: "Deliverables",
      value: deliverablesCount,
      valueClass: "text-ink",
    },
    {
      label: "Questions",
      value: questionsCount,
      valueClass: "text-ink",
    },
  ];

  const confirmedPct =
    counts.total > 0 ? (counts.confirmed / counts.total) * 100 : 0;
  const unclearPct =
    counts.total > 0 ? (counts.unclear / counts.total) * 100 : 0;
  const missingPct =
    counts.total > 0 ? (counts.missing / counts.total) * 100 : 0;

  return (
    <div className="space-y-4 border-b border-border pb-5">
      <div className="flex flex-col gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-highlight">
              {isStale ? "Previous analysis" : "Analysis ready"}
            </p>
            {isStale && (
              <Badge tone="unclear" className="px-2 py-0 text-[10px]">
                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                Outdated — re-analyse
              </Badge>
            )}
            {(isTitleEdited || hasAnyBriefEdits) && (
              <Badge tone="accent" className="px-2 py-0 text-[10px]">
                Brief edited
              </Badge>
            )}
            {approvedReplyUpdatesCount > 0 && (
              <Badge tone="confirmed" className="px-2 py-0 text-[10px]">
                {approvedReplyUpdatesCount} reply{" "}
                {approvedReplyUpdatesCount === 1 ? "update" : "updates"} approved
              </Badge>
            )}
            {typeof p1BlockersCount === "number" && (
              <Badge
                tone={p1BlockersCount > 0 ? "missing" : "confirmed"}
                className="px-2 py-0 text-[10px]"
              >
                {p1BlockersCount > 0
                  ? `${p1BlockersCount} P1 blocking`
                  : "0 P1 blockers"}
              </Badge>
            )}
            {typeof openDecisionsCount === "number" && openDecisionsCount > 0 && (
              <Badge tone="neutral" className="px-2 py-0 text-[10px]">
                {openDecisionsCount} open{" "}
                {openDecisionsCount === 1 ? "decision" : "decisions"}
              </Badge>
            )}
          </div>
          <h2 className="mt-1 font-serif text-2xl font-medium tracking-[-0.02em] text-ink">
            {projectTitle || "Untitled Project Brief"}
          </h2>
        </div>

        <CopyActions
          briefText={briefCopyText}
          briefLabel={briefCopyLabel}
          briefCopiedLabel={briefCopiedLabel}
          briefTitle={briefCopyDescription}
          fullPackageText={fullPackageCopyText}
          questionsText={questionsCopyText}
          questionsCount={questionsCount}
        />
      </div>

      <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
        {metrics.map((metric) => (
          <div
            key={metric.label}
            className="rounded-xl border border-border bg-canvas/70 px-3.5 py-2.5"
          >
            <dt className="text-[11px] font-medium text-ink-muted">
              {metric.label}
            </dt>
            <dd
              className={`mt-0.5 font-serif text-2xl font-medium leading-none tabular-nums ${metric.valueClass}`}
            >
              {metric.value}
            </dd>
          </div>
        ))}
      </dl>

      {counts.total > 0 && (
        <div className="space-y-1">
          <div
            className="flex h-1.5 w-full overflow-hidden rounded-full bg-surface-inset"
            aria-label={`Requirement breakdown: ${counts.confirmed} confirmed, ${counts.unclear} unclear, ${counts.missing} missing`}
            role="img"
          >
            {confirmedPct > 0 && (
              <div
                className="h-full bg-confirmed-ink/80 transition-all duration-300"
                style={{ width: `${confirmedPct}%` }}
              />
            )}
            {unclearPct > 0 && (
              <div
                className="h-full bg-unclear-ink/80 transition-all duration-300"
                style={{ width: `${unclearPct}%` }}
              />
            )}
            {missingPct > 0 && (
              <div
                className="h-full bg-missing-ink/80 transition-all duration-300"
                style={{ width: `${missingPct}%` }}
              />
            )}
          </div>
          <p className="text-[11px] text-ink-muted">
            {counts.confirmed} of {counts.total} requirements explicitly
            confirmed in the analysed client request.
          </p>
        </div>
      )}
    </div>
  );
}
