import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  FileEdit,
  HelpCircle,
  ListChecks,
  MessageSquareQuote,
  PlugZap,
  RefreshCw,
  Scale,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { ApiErrorCode } from "@/lib/schemas/brief";

export function EmptyResultsState() {
  const workflowCards = [
    {
      icon: CheckCircle2,
      title: "Confirmed requirements",
      description:
        "Explicitly backed statements linked directly to the client's original quote.",
      toneClass: "text-confirmed-ink bg-confirmed-bg border-confirmed-border",
    },
    {
      icon: HelpCircle,
      title: "Unclear statements",
      description:
        "Vague, conflicting, or open-ended wording flagged with supporting excerpts.",
      toneClass: "text-unclear-ink bg-unclear-bg border-unclear-border",
    },
    {
      icon: AlertCircle,
      title: "Missing details",
      description:
        "Critical scope, technical, or delivery information absent from the request.",
      toneClass: "text-missing-ink bg-missing-bg border-missing-border",
    },
  ];

  const outputModules = [
    {
      icon: FileEdit,
      label: "Editable project brief",
      note: "Refine summary, objectives, constraints, and scope.",
    },
    {
      icon: ListChecks,
      label: "Deliverables checklist",
      note: "Track tangible outputs before committing to estimates.",
    },
    {
      icon: Scale,
      label: "Missing decisions",
      note: "Surface unresolved trade-offs with impact levels.",
    },
    {
      icon: MessageSquareQuote,
      label: "Prioritised client questions",
      note: "Copy high-signal follow-up questions in one click.",
    },
  ];

  return (
    <section
      aria-labelledby="empty-state-heading"
      className="paper-card flex flex-col justify-between rounded-2xl p-6 sm:p-8"
    >
      <div className="space-y-6">
        <div className="space-y-2 border-b border-border pb-6">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="accent">
              <ClipboardCheck className="h-3 w-3" aria-hidden="true" />
              Ready for review
            </Badge>
            <Badge tone="neutral">No analysis generated yet</Badge>
          </div>
          <h2
            id="empty-state-heading"
            className="pt-1 font-serif text-2xl font-medium tracking-[-0.02em] text-ink sm:text-[1.7rem]"
          >
            Your structured brief will appear here
          </h2>
          <p className="max-w-xl text-sm leading-relaxed text-ink-secondary">
            BriefReady never fabricates placeholder results. Paste a client
            request and submit it to extract evidence-backed requirements, open
            decisions, proposed deliverables, and prioritised questions.
          </p>
        </div>

        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted">
            Requirement triage
          </h3>
          <div className="grid gap-3 sm:grid-cols-3">
            {workflowCards.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="rounded-xl border border-border bg-canvas/60 p-4"
                >
                  <span
                    className={`mb-3 inline-flex h-7 w-7 items-center justify-center rounded-md border ${card.toneClass}`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <h4 className="text-sm font-medium text-ink">
                    {card.title}
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                    {card.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted">
            Included brief outputs
          </h3>
          <ul className="grid gap-2.5 sm:grid-cols-2">
            {outputModules.map((mod) => {
              const Icon = mod.icon;
              return (
                <li
                  key={mod.label}
                  className="flex items-start gap-3 rounded-xl border border-dashed border-border-strong/80 bg-surface-subtle/50 px-3.5 py-3"
                >
                  <Icon
                    className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-sm font-medium text-ink">{mod.label}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
                      {mod.note}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <p className="mt-6 border-t border-border pt-4 text-xs leading-relaxed text-ink-muted">
        Every confirmed requirement is verified verbatim against the client&apos;s
        original words before results are displayed.
      </p>
    </section>
  );
}

export function LoadingResultsState() {
  return (
    <section
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="paper-card flex flex-col gap-6 rounded-2xl p-6 sm:p-8"
    >
      <div className="space-y-2 border-b border-border pb-5">
        <div className="flex items-center gap-2 text-xs font-medium text-accent">
          <span
            className="h-2 w-2 animate-pulse rounded-full bg-accent"
            aria-hidden="true"
          />
          Analysing client request…
        </div>
        <h2 className="font-serif text-2xl font-medium tracking-[-0.02em] text-ink">
          Extracting and verifying requirements
        </h2>
        <p className="text-sm text-ink-secondary">
          Separating confirmed statements from unclear or missing details and
          verifying every supporting quote verbatim.
        </p>
      </div>

      <div className="space-y-4 animate-pulse" aria-hidden="true">
        <div className="grid grid-cols-3 gap-3">
          <div className="h-16 rounded-xl bg-surface-subtle" />
          <div className="h-16 rounded-xl bg-surface-subtle" />
          <div className="h-16 rounded-xl bg-surface-subtle" />
        </div>
        <div className="h-9 w-72 rounded-lg bg-surface-subtle" />
        <div className="space-y-3">
          <div className="h-24 rounded-xl bg-surface-subtle" />
          <div className="h-24 rounded-xl bg-surface-subtle" />
          <div className="h-20 rounded-xl bg-surface-subtle" />
        </div>
      </div>
    </section>
  );
}

interface ErrorResultsStateProps {
  code: ApiErrorCode;
  message: string;
  details?: string;
  status?: number;
  onRetry: () => void;
  onDismiss: () => void;
}

export function ErrorResultsState({
  code,
  message,
  details,
  status,
  onRetry,
  onDismiss,
}: ErrorResultsStateProps) {
  const isBackendPending = code === "BACKEND_NOT_CONNECTED";
  const isInvalidProjectRequest =
    code === "VALIDATION_ERROR" && details === "INVALID_PROJECT_REQUEST";

  return (
    <section
      role="alert"
      aria-labelledby="error-state-heading"
      className="paper-card flex flex-col justify-between rounded-2xl p-6 sm:p-8"
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            tone={
              isBackendPending || isInvalidProjectRequest ? "unclear" : "missing"
            }
          >
            {isBackendPending ? (
              <PlugZap className="h-3 w-3" aria-hidden="true" />
            ) : (
              <AlertCircle className="h-3 w-3" aria-hidden="true" />
            )}
            {isBackendPending
              ? "Backend not connected"
              : isInvalidProjectRequest
                ? "Needs more detail"
                : "Analysis error"}
          </Badge>
          {typeof status === "number" && !isInvalidProjectRequest && (
            <Badge tone="neutral">
              <span className="font-mono text-[11px]">HTTP {status}</span>
            </Badge>
          )}
        </div>

        <div className="space-y-2">
          <h2
            id="error-state-heading"
            className="font-serif text-2xl font-medium tracking-[-0.02em] text-ink"
          >
            {isBackendPending
              ? "Ready to connect Gemini backend"
              : isInvalidProjectRequest
                ? "Unable to identify a project request."
                : "Could not complete request analysis"}
          </h2>
          <p className="max-w-xl text-sm leading-relaxed text-ink-secondary">
            {message}
          </p>
          {isInvalidProjectRequest && (
            <p className="max-w-xl text-sm font-medium leading-relaxed text-ink">
              Suggestion: Describe the project, its objective, or the problem
              you want to solve.
            </p>
          )}
        </div>

        <div className="rounded-xl border border-border bg-canvas/80 p-4 text-xs leading-relaxed text-ink-secondary">
          <p className="font-medium text-ink">What happened</p>
          <ul className="mt-2 list-disc space-y-1 pl-4">
            <li>Your original client text is safely preserved in the editor.</li>
            <li>
              No simulated or fabricated brief results were displayed.
            </li>
            {isInvalidProjectRequest && (
              <li>
                Edit your request in the left panel and submit again when ready.
              </li>
            )}
            {isBackendPending && (
              <li>
                Add a valid{" "}
                <code className="rounded bg-surface-subtle px-1 py-0.5 font-mono text-[11px] text-ink">
                  GEMINI_API_KEY
                </code>{" "}
                in{" "}
                <code className="rounded bg-surface-subtle px-1 py-0.5 font-mono text-[11px] text-ink">
                  .env.local
                </code>{" "}
                and restart the server to enable live analysis.
              </li>
            )}
          </ul>
          {details && !isInvalidProjectRequest && (
            <p className="mt-3 border-t border-border pt-2.5 font-mono text-[11px] text-ink-muted">
              {details}
            </p>
          )}
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-border pt-5">
        <Button variant="primary" size="md" onClick={onRetry}>
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isInvalidProjectRequest ? "Re-analyse request" : "Try again"}</span>
        </Button>
        <Button variant="secondary" size="md" onClick={onDismiss}>
          Back to overview
        </Button>
      </div>
    </section>
  );
}
