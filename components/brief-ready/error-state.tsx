import {
  AlertCircle,
  PlugZap,
  RefreshCw,
  WifiOff,
  FileWarning,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { ApiErrorCode } from "@/lib/schemas/brief";

interface ErrorStateProps {
  code: ApiErrorCode;
  message: string;
  details?: string;
  status?: number;
  onRetry: () => void;
  onDismiss: () => void;
}

const ERROR_META: Record<
  ApiErrorCode,
  {
    badge: string;
    heading: string;
    tone: "unclear" | "missing";
    icon: typeof AlertCircle;
  }
> = {
  BACKEND_NOT_CONNECTED: {
    badge: "Backend not connected",
    heading: "Ready to connect analysis backend",
    tone: "unclear",
    icon: PlugZap,
  },
  VALIDATION_ERROR: {
    badge: "Input validation",
    heading: "Please review your client request",
    tone: "unclear",
    icon: AlertCircle,
  },
  INVALID_RESPONSE: {
    badge: "Schema mismatch",
    heading: "Response did not match brief schema",
    tone: "missing",
    icon: FileWarning,
  },
  NETWORK_ERROR: {
    badge: "Connection issue",
    heading: "Unable to reach the analysis service",
    tone: "missing",
    icon: WifiOff,
  },
  SERVER_ERROR: {
    badge: "Server error",
    heading: "Could not complete request analysis",
    tone: "missing",
    icon: AlertCircle,
  },
};

export function ErrorState({
  code,
  message,
  details,
  status,
  onRetry,
  onDismiss,
}: ErrorStateProps) {
  const meta = ERROR_META[code];
  const Icon = meta.icon;
  const isBackendPending = code === "BACKEND_NOT_CONNECTED";
  const isInvalidProjectRequest =
    code === "VALIDATION_ERROR" && details === "INVALID_PROJECT_REQUEST";

  return (
    <section
      role="alert"
      aria-labelledby="error-state-heading"
      className="paper-card animate-panel-enter flex flex-col justify-between rounded-2xl p-6 sm:p-8"
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={isInvalidProjectRequest ? "unclear" : meta.tone}>
            <Icon className="h-3 w-3" aria-hidden="true" />
            {isInvalidProjectRequest ? "Needs more detail" : meta.badge}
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
            {isInvalidProjectRequest
              ? "Unable to identify a project request."
              : meta.heading}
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
            <li>Your original client text is safely preserved on the left.</li>
            <li>No simulated or fabricated analysis results were displayed.</li>
            {isInvalidProjectRequest && (
              <li>
                Edit your request in the left panel and submit again when ready.
              </li>
            )}
            {isBackendPending && !details && (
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
            {code === "INVALID_RESPONSE" && (
              <li>
                Verify that the backend JSON response matches{" "}
                <code className="rounded bg-surface-subtle px-1 py-0.5 font-mono text-[11px] text-ink">
                  briefAnalysisSchema
                </code>{" "}
                in{" "}
                <code className="rounded bg-surface-subtle px-1 py-0.5 font-mono text-[11px] text-ink">
                  lib/schemas/brief.ts
                </code>
                .
              </li>
            )}
          </ul>
          {details && !isInvalidProjectRequest && (
            <p className="mt-3 border-t border-border pt-2.5 font-mono text-[11px] break-words text-ink-muted">
              {details}
            </p>
          )}
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-border pt-5">
        <Button variant="primary" size="md" onClick={onRetry}>
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {isInvalidProjectRequest ? "Re-analyse request" : "Try again"}
          </span>
        </Button>
        <Button variant="secondary" size="md" onClick={onDismiss}>
          Back to overview
        </Button>
      </div>
    </section>
  );
}
