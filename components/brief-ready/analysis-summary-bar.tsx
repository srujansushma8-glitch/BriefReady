import { CopyButton } from "@/components/ui/copy-button";
import {
  getRequirementCounts,
  type RequirementItem,
} from "@/lib/schemas/brief";

interface AnalysisSummaryBarProps {
  projectTitle: string;
  requirements: readonly RequirementItem[];
  deliverablesCount: number;
  questionsCount: number;
  briefCopyText: string;
  questionsCopyText: string;
}

export function AnalysisSummaryBar({
  projectTitle,
  requirements,
  deliverablesCount,
  questionsCount,
  briefCopyText,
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

  return (
    <div className="space-y-4 border-b border-border pb-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-accent">
            Analysis ready
          </p>
          <h2 className="mt-1 font-serif text-2xl font-medium tracking-[-0.02em] text-ink">
            {projectTitle || "Untitled Project Brief"}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CopyButton
            text={briefCopyText}
            label="Copy complete brief"
            copiedLabel="Brief copied"
            variant="primary"
            size="sm"
          />
          <CopyButton
            text={questionsCopyText}
            label="Copy questions"
            copiedLabel="Questions copied"
            variant="secondary"
            size="sm"
            disabled={questionsCount === 0}
          />
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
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
    </div>
  );
}
