import { Check } from "lucide-react";
import { cn } from "@/lib/utils/cn";

type WorkflowStatus = "idle" | "loading" | "error" | "success";

interface WorkflowStepsProps {
  status: WorkflowStatus;
}

export function WorkflowSteps({ status }: WorkflowStepsProps) {
  const steps = [
    {
      number: "01",
      label: "Paste request",
      state:
        status === "idle" || status === "error"
          ? "active"
          : "complete",
    },
    {
      number: "02",
      label: "Inspect evidence",
      state:
        status === "loading"
          ? "active"
          : status === "success"
            ? "complete"
            : "upcoming",
    },
    {
      number: "03",
      label: "Edit & copy brief",
      state: status === "success" ? "active" : "upcoming",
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
                  "border-accent bg-accent text-[#f7f5f0]",
                step.state === "active" &&
                  "border-accent bg-accent-soft text-accent",
                step.state === "upcoming" &&
                  "border-border bg-surface-subtle text-ink-muted",
              )}
              aria-hidden="true"
            >
              {step.state === "complete" ? (
                <Check className="h-3 w-3" strokeWidth={2.5} />
              ) : (
                step.number
              )}
            </span>
            <span
              className={cn(
                "font-medium",
                step.state === "active"
                  ? "text-ink"
                  : step.state === "complete"
                    ? "text-ink-secondary"
                    : "text-ink-muted",
              )}
              aria-current={step.state === "active" ? "step" : undefined}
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
