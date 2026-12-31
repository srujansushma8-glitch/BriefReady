import { Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface LoadingStateProps {
  onCancel?: () => void;
}

export function LoadingState({ onCancel }: LoadingStateProps) {
  return (
    <section
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="paper-card animate-panel-enter flex flex-col gap-6 rounded-2xl p-6 sm:p-8"
    >
      <div className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-medium text-highlight">
            <Loader2
              className="h-3.5 w-3.5 animate-spin"
              aria-hidden="true"
            />
            <span>Analysing client request…</span>
          </div>
          <h2 className="font-serif text-2xl font-medium tracking-[-0.02em] text-ink">
            Extracting requirements and evidence
          </h2>
          <p className="text-sm text-ink-secondary">
            Awaiting a schema-validated response from{" "}
            <code className="rounded bg-surface-subtle px-1.5 py-0.5 font-mono text-xs text-ink-secondary">
              POST /api/analyse
            </code>
            .
          </p>
        </div>

        {onCancel && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onCancel}
            className="self-start text-ink-muted hover:text-ink"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Cancel</span>
          </Button>
        )}
      </div>

      <div className="space-y-4 animate-pulse" aria-hidden="true">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          {Array.from({ length: 5 }).map((_, index) => (
            <div
              key={index}
              className="h-16 rounded-xl border border-border bg-surface-subtle"
            />
          ))}
        </div>
        <div className="flex gap-2">
          <div className="h-8 w-28 rounded-lg bg-surface-subtle" />
          <div className="h-8 w-24 rounded-lg bg-surface-subtle" />
          <div className="h-8 w-28 rounded-lg bg-surface-subtle" />
        </div>
        <div className="space-y-3">
          <div className="h-28 rounded-xl border border-border bg-surface-subtle/80" />
          <div className="h-28 rounded-xl border border-border bg-surface-subtle/80" />
          <div className="h-24 rounded-xl border border-border bg-surface-subtle/60" />
        </div>
      </div>
    </section>
  );
}
