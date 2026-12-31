import { AlertTriangle, Check } from "lucide-react";
import { cn } from "@/lib/utils/cn";

type WorkflowStatus = "idle" | "loading" | "error" | "success";

interface WorkflowStepsProps {
  status: WorkflowStatus;
  isStale?: boolean;
}

export function WorkflowSteps({ status, isStale = false }: WorkflowStepsProps) {
  const steps = [
    {
      number: "01",
      label: isStale ? "Request edited" : "Paste request",
      state:
        status === "idle" || status === "error" || isStale
          ? isStale
            ? "stale"
            : "active"
          : "complete",
    },
    {
      number: "02",
      label: isStale ? "Re-analyse needed" : "Inspect evidence",
      state:
        status === "loading"
          ? "active"
          : status === "success" && !isStale
            ? "complete"
            : isStale
              ? "stale"
              : "upcoming",
    },
    {
      number: "03",
      label: "Edit & copy brief",
      state: status === "success" && !isStale ? "active" : "upcoming",
    },
  ] as const;

  return (
    <nav aria-label="BriefReady workflow steps" className="mb-6">
      <ol className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
        {steps.map((step, index) => (
          <li key={step.number} className="flex items-center gap-2">
            <span
              className={cn(
                "inline-flex h-5 w-5 items-center justify-center rounded-full border font-mono text-[10px] font-medium tabular-nums transition-colors",
                step.state === "complete" &&
                  "border-highlight bg-accent text-white shadow-[var(--shadow-pill-glow)]",
                step.state === "active" &&
                  "border-border-highlight bg-accent-soft text-ink-highlight",
                step.state === "stale" &&
                  "border-unclear-border bg-unclear-bg text-unclear-ink",
                step.state === "upcoming" &&
                  "border-border bg-surface-subtle text-ink-muted",
              )}
              aria-hidden="true"
            >
              {step.state === "complete" ? (
                <Check className="h-3 w-3" strokeWidth={2.5} />
              ) : step.state === "stale" ? (
                <AlertTriangle className="h-3 w-3" strokeWidth={2.2} />
              ) : (
                step.number
              )}
            </span>
            <span
              className={cn(
                "font-medium",
                step.state === "active" && "text-ink",
                step.state === "stale" && "text-unclear-ink",
                step.state === "complete" && "text-ink-secondary",
                step.state === "upcoming" && "text-ink-muted",
              )}
              aria-current={
                step.state === "active" ||
                (isStale && step.number === "02")
                  ? "step"
                  : undefined
              }
            >
              {step.label}
            </span>
            {index < steps.length - 1 && (
              <span
                aria-hidden="true"
                className="hidden h-px w-6 bg-border-strong sm:inline-block"
              />
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
