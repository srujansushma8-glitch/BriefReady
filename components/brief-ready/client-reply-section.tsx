"use client";

import type { FormEvent } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Loader2,
  LocateFixed,
  MessageSquareReply,
  Quote,
  RotateCcw,
  X,
} from "lucide-react";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  MAX_REPLY_LENGTH,
  type ApiErrorCode,
  type ReplyAnalysisResponse,
  type ReplyBriefField,
  type ReplyProposal,
  type ReplyProposalDecision,
  type ReplyProposalKind,
} from "@/lib/schemas/brief";
import { cn } from "@/lib/utils/cn";

const FIELD_LABELS: Record<ReplyBriefField, string> = {
  projectTitle: "Project title",
  executiveSummary: "Executive summary",
  primaryObjective: "Primary objective",
  targetAudience: "Target audience",
  timelineNotes: "Timeline & milestones",
  budgetNotes: "Budget notes",
  technicalConstraints: "Technical constraints",
  outOfScope: "Out of scope",
};

const KIND_META: Record<ReplyProposalKind, { label: string; tone: BadgeTone }> = {
  clarification: { label: "Clarification", tone: "accent" },
  change: { label: "Change", tone: "unclear" },
  new_requirement: { label: "New requirement", tone: "confirmed" },
  contradiction: { label: "Contradiction", tone: "missing" },
};

const STATUS_META: Record<
  ReplyProposal["status"],
  { label: string; tone: BadgeTone }
> = {
  confirmed: { label: "Verified quote", tone: "confirmed" },
  unclear: { label: "Needs review", tone: "unclear" },
  missing: { label: "No quote", tone: "missing" },
};

export type ReplyAnalysisStatus = "idle" | "loading" | "error" | "success";

interface ClientReplySectionProps {
  replyText: string;
  onReplyTextChange: (value: string) => void;
  status: ReplyAnalysisStatus;
  error: { code: ApiErrorCode; message: string; details?: string } | null;
  validationError: string | null;
  analysis: ReplyAnalysisResponse | null;
  proposalDecisions: Readonly<Record<string, ReplyProposalDecision>>;
  onAnalyseReply: () => void;
  onCancelReply: () => void;
  onApproveProposal: (proposal: ReplyProposal) => void;
  onRejectProposal: (proposalId: string) => void;
  onResetDecision: (proposalId: string) => void;
  onLocateOriginalQuote: (quote: string) => void;
  onClearReply: () => void;
}

export function ClientReplySection({
  replyText,
  onReplyTextChange,
  status,
  error,
  validationError,
  analysis,
  proposalDecisions,
  onAnalyseReply,
  onCancelReply,
  onApproveProposal,
  onRejectProposal,
  onResetDecision,
  onLocateOriginalQuote,
  onClearReply,
}: ClientReplySectionProps) {
  const isLoading = status === "loading";
  const isOverLimit = replyText.length > MAX_REPLY_LENGTH;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onAnalyseReply();
  }

  const counts = analysis
    ? analysis.proposals.reduce(
        (acc, p) => {
          const d = proposalDecisions[p.id] ?? "pending";
          acc[d] += 1;
          return acc;
        },
        { pending: 0, approved: 0, rejected: 0 },
      )
    : null;

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MessageSquareReply
              className="h-4 w-4 text-highlight"
              aria-hidden="true"
            />
            <h3 className="text-sm font-semibold text-ink">
              Client-reply analysis (approval required)
            </h3>
          </div>
          {(replyText.length > 0 || analysis) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onClearReply}
              disabled={isLoading}
              className="h-7 px-2 text-xs text-ink-muted hover:text-ink"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Clear reply</span>
            </Button>
          )}
        </div>
        <p className="text-xs leading-relaxed text-ink-secondary">
          Paste the client&apos;s follow-up message below. BriefReady verifies
          every reply quote verbatim and proposes separate brief updates —
          nothing changes in your project brief until you click Approve.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3" noValidate>
        <label htmlFor="client-reply-input" className="sr-only">
          Client reply message
        </label>
        <textarea
          id="client-reply-input"
          rows={5}
          value={replyText}
          onChange={(event) => onReplyTextChange(event.target.value)}
          disabled={isLoading}
          placeholder="Paste the client's reply here (e.g. payment method confirmation, delivery vs. pickup, deadline year, or scope changes)..."
          aria-describedby={
            validationError ? "client-reply-validation-error" : undefined
          }
          aria-invalid={Boolean(validationError) || isOverLimit}
          className={cn(
            "w-full resize-y rounded-xl border bg-card px-4 py-3 text-sm leading-relaxed text-ink placeholder:text-ink-muted transition-colors focus:bg-surface-subtle focus:outline-none focus:ring-2 focus:ring-highlight/30 disabled:cursor-not-allowed disabled:opacity-65",
            validationError || isOverLimit
              ? "border-missing-border focus:border-missing-ink"
              : "border-border hover:border-border-strong focus:border-highlight",
          )}
        />

        {validationError && (
          <p
            id="client-reply-validation-error"
            role="alert"
            className="rounded-lg border border-missing-border bg-missing-bg px-3 py-2 text-xs font-medium text-missing-ink"
          >
            {validationError}
          </p>
        )}

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[11px] leading-relaxed text-ink-muted">
            <span className="tabular-nums">
              {replyText.length.toLocaleString()} /{" "}
              {MAX_REPLY_LENGTH.toLocaleString()} chars
            </span>{" "}
            · Reply text goes to the Gemini API on the server and is never
            stored. Remove secrets or sensitive personal data.
          </p>

          <div className="flex items-center gap-2">
            {isLoading && (
              <Button variant="ghost" size="sm" onClick={onCancelReply}>
                Cancel
              </Button>
            )}
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={isLoading || isOverLimit}
            >
              {isLoading ? (
                <>
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                  <span>Analysing reply…</span>
                </>
              ) : (
                <>
                  <span>Analyse client reply</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </>
              )}
            </Button>
          </div>
        </div>
      </form>

      {status === "error" && error && (
        <div
          role="alert"
          className="space-y-2.5 rounded-xl border border-missing-border bg-missing-bg/70 p-4 text-xs leading-relaxed text-missing-ink"
        >
          <p className="font-semibold text-ink">
            Could not analyse the client reply
          </p>
          <p className="text-ink-secondary">{error.message}</p>
          <p className="text-ink-muted">
            Your pasted client reply and existing brief are preserved safely.
          </p>
          <Button variant="secondary" size="sm" onClick={onAnalyseReply}>
            Try again
          </Button>
        </div>
      )}

      {analysis && (
        <div className="space-y-4 border-t border-border pt-5">
          <div className="flex flex-col gap-3 rounded-xl border border-border bg-canvas/70 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-highlight">
                Reply analysis summary
              </p>
              <p className="text-sm leading-relaxed text-ink">
                {analysis.summary}
              </p>
            </div>
            {counts && (
              <div className="flex shrink-0 flex-wrap gap-1.5">
                <Badge tone="neutral">{counts.pending} pending</Badge>
                <Badge tone="confirmed">{counts.approved} approved</Badge>
                <Badge tone="missing">{counts.rejected} rejected</Badge>
              </div>
            )}
          </div>

          {analysis.contradictionCount > 0 && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-missing-border bg-missing-bg/60 p-3.5 text-xs leading-relaxed text-missing-ink"
            >
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <p>
                <strong>
                  {analysis.contradictionCount}{" "}
                  {analysis.contradictionCount === 1
                    ? "contradiction detected"
                    : "contradictions detected"}
                </strong>{" "}
                between this reply and the original request or brief. Review
                both quotes carefully before approving.
              </p>
            </div>
          )}

          {analysis.proposals.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border-strong bg-surface-subtle/50 px-5 py-8 text-center">
              <p className="text-sm font-medium text-ink">
                No brief updates proposed
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                The reply did not provide clear updates for any brief field.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {analysis.proposals.map((proposal) => {
                const decision = proposalDecisions[proposal.id] ?? "pending";
                const kindMeta = KIND_META[proposal.kind];
                const statusMeta = STATUS_META[proposal.status];

                return (
                  <li
                    key={proposal.id}
                    className={cn(
                      "rounded-xl border p-4 transition-colors sm:p-5",
                      decision === "approved" &&
                        "border-confirmed-border bg-confirmed-bg/15",
                      decision === "rejected" &&
                        "border-border bg-surface-subtle/60 opacity-75",
                      decision === "pending" &&
                        (proposal.kind === "contradiction"
                          ? "border-missing-border/70 bg-surface"
                          : "border-border bg-surface hover:border-border-strong"),
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={kindMeta.tone}>{kindMeta.label}</Badge>
                        <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                        <span className="rounded-md border border-border bg-canvas px-2 py-0.5 font-mono text-[10.5px] text-ink-secondary">
                          {FIELD_LABELS[proposal.targetField]}
                        </span>
                      </div>

                      {decision !== "pending" && (
                        <Badge
                          tone={decision === "approved" ? "confirmed" : "missing"}
                        >
                          {decision === "approved"
                            ? "Approved · Applied to brief"
                            : "Rejected · Not applied"}
                        </Badge>
                      )}
                    </div>

                    <h4 className="mt-2.5 text-[15px] font-semibold text-ink">
                      {proposal.title}
                    </h4>

                    {proposal.conflictWarning && (
                      <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-missing-border bg-missing-bg/50 px-3 py-2 text-xs text-missing-ink">
                        <AlertTriangle
                          className="mt-0.5 h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{proposal.conflictWarning}</span>
                      </div>
                    )}

                    {/* Before / Proposed comparison */}
                    <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                      <div className="rounded-lg border border-border bg-canvas/70 p-3">
                        <p className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
                          Current brief value
                        </p>
                        <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-ink-secondary">
                          {proposal.currentValue.trim() || (
                            <em className="text-ink-muted">Empty</em>
                          )}
                        </p>
                      </div>
                      <div className="rounded-lg border border-accent-border bg-accent-soft/45 p-3">
                        <p className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ink-highlight">
                          Proposed update
                        </p>
                        <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-ink">
                          {proposal.proposedValue}
                        </p>
                      </div>
                    </div>

                    {/* Distinct evidence quotes: Reply vs Original Request */}
                    <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                      <div
                        className={cn(
                          "rounded-r-lg border-l-2 px-3 py-2",
                          proposal.replyQuote
                            ? "border-l-highlight bg-accent-soft/35"
                            : "border-l-missing-ink/70 bg-missing-bg/30",
                        )}
                      >
                        <p className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.07em] text-ink-highlight">
                          <Quote className="h-3 w-3" aria-hidden="true" />
                          <span>Client reply evidence</span>
                        </p>
                        {proposal.replyQuote ? (
                          <blockquote className="mt-1 text-xs italic leading-relaxed text-ink">
                            &ldquo;{proposal.replyQuote}&rdquo;
                          </blockquote>
                        ) : (
                          <p className="mt-1 text-[11px] italic text-missing-ink">
                            No exact verbatim quote verified in the client reply.
                          </p>
                        )}
                      </div>

                      <div className="rounded-r-lg border-l-2 border-l-border-strong bg-canvas/80 px-3 py-2">
                        <div className="flex items-center justify-between gap-2">
                          <p className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.07em] text-ink-muted">
                            <Quote className="h-3 w-3" aria-hidden="true" />
                            <span>Original request evidence</span>
                          </p>
                          {proposal.originalQuote && (
                            <button
                              type="button"
                              onClick={() =>
                                onLocateOriginalQuote(proposal.originalQuote!)
                              }
                              aria-label={`Locate original quote in source for ${proposal.title}`}
                              className="inline-flex cursor-pointer items-center gap-1 rounded px-1 py-0.5 text-[10.5px] font-medium text-ink-highlight hover:bg-accent-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight/50"
                            >
                              <LocateFixed
                                className="h-2.5 w-2.5"
                                aria-hidden="true"
                              />
                              <span>Locate in source</span>
                            </button>
                          )}
                        </div>
                        {proposal.originalQuote ? (
                          <blockquote className="mt-1 text-xs italic leading-relaxed text-ink-secondary">
                            &ldquo;{proposal.originalQuote}&rdquo;
                          </blockquote>
                        ) : (
                          <p className="mt-1 text-[11px] italic text-ink-muted">
                            No prior quote referenced (new or previously missing detail).
                          </p>
                        )}
                      </div>
                    </div>

                    <p className="mt-2.5 text-xs leading-relaxed text-ink-muted">
                      <span className="font-medium text-ink-secondary">
                        Review note:
                      </span>{" "}
                      {proposal.rationale}
                    </p>

                    <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-border pt-3">
                      {decision === "pending" ? (
                        <>
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => onApproveProposal(proposal)}
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Approve update</span>
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => onRejectProposal(proposal.id)}
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Reject</span>
                          </Button>
                        </>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onResetDecision(proposal.id)}
                          className="text-ink-muted hover:text-ink"
                        >
                          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {decision === "approved"
                              ? "Undo approval"
                              : "Move back to pending"}
                          </span>
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {analysis.remainingOpenQuestions.length > 0 && (
            <div className="rounded-xl border border-border bg-canvas/60 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
                Still open after this reply
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-relaxed text-ink-secondary">
                {analysis.remainingOpenQuestions.map((q, idx) => (
                  <li key={`${idx}-${q.slice(0, 32)}`}>{q}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
