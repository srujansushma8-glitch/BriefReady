"use client";

import type { FormEvent, KeyboardEvent } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Eye,
  FileText,
  Loader2,
  PenLine,
  RotateCcw,
  Undo2,
} from "lucide-react";
import { SourceRequestViewer } from "@/components/brief-ready/source-request-viewer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MAX_REQUEST_LENGTH, MIN_REQUEST_LENGTH } from "@/lib/schemas/brief";
import { cn } from "@/lib/utils/cn";

const SAMPLE_CLIENT_REQUEST =
  "We need a mobile-responsive online clothing store website where customers can browse products, view product details, add items to cart, and place orders. Admins should be able to manage products and orders. We want a simple and clean design, and we will provide product images and descriptions. We haven't decided on payment methods yet, and maybe later we'll add ratings and reviews. Our budget is around ₹1,50,000 and we'd like to launch in about 3 months, though the timeline is flexible.";

export type RequestPanelMode = "edit" | "source";

interface RequestInputProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onClear: () => void;
  onRestoreOriginal?: () => void;
  isLoading: boolean;
  validationError: string | null;
  hasAnalysis?: boolean;
  isStale?: boolean;
  submittedRequest?: string;
  mode?: RequestPanelMode;
  onModeChange?: (mode: RequestPanelMode) => void;
  highlightedQuote?: string | null;
  onClearHighlight?: () => void;
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function RequestInput({
  value,
  onChange,
  onSubmit,
  onClear,
  onRestoreOriginal,
  isLoading,
  validationError,
  hasAnalysis = false,
  isStale = false,
  submittedRequest = "",
  mode = "edit",
  onModeChange,
  highlightedQuote = null,
  onClearHighlight,
}: RequestInputProps) {
  const characterCount = value.length;
  const trimmedLength = value.trim().length;
  const wordCount = countWords(value);
  const isOverLimit = characterCount > MAX_REQUEST_LENGTH;
  const isBelowMin = trimmedLength > 0 && trimmedLength < MIN_REQUEST_LENGTH;
  const remainingToMin = Math.max(0, MIN_REQUEST_LENGTH - trimmedLength);
  const canSubmitShortcut = !isLoading && !isOverLimit;

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      if (canSubmitShortcut) {
        onSubmit();
      }
    }
  }

  const textareaId = "client-request-input";
  const helperId = "client-request-helper";
  const errorId = "client-request-error";
  const staleId = "client-request-stale-notice";
  const showSourceMode = hasAnalysis && mode === "source";

  const describedByIds = [
    helperId,
    isStale && !showSourceMode ? staleId : null,
    validationError ? errorId : null,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <section
      id="client-request-panel"
      aria-labelledby="request-panel-heading"
      className="paper-card flex scroll-mt-24 flex-col rounded-2xl p-5 sm:p-6"
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <FileText
              className="h-4 w-4 text-ink-muted"
              aria-hidden="true"
            />
            <h2
              id="request-panel-heading"
              className="font-serif text-xl font-medium tracking-[-0.015em] text-ink"
            >
              Client request
            </h2>
            {isStale && (
              <Badge tone="unclear" className="px-2 py-0 text-[10px]">
                Modified
              </Badge>
            )}
          </div>
          <p id={helperId} className="text-sm leading-relaxed text-ink-secondary">
            {showSourceMode
              ? "Original client words preserved for verifying supporting quotes."
              : "Paste the raw email, Slack message, discovery note, or RFP excerpt exactly as written."}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {!showSourceMode && value.trim().length === 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onChange(SAMPLE_CLIENT_REQUEST)}
              disabled={isLoading}
              className="text-ink-highlight hover:text-ink"
            >
              Try a sample
            </Button>
          )}
          {(value.length > 0 || hasAnalysis) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onClear}
              disabled={isLoading}
              aria-label="Clear client request and analysis"
              className="text-ink-muted hover:text-ink"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear</span>
            </Button>
          )}
        </div>
      </div>

      {hasAnalysis && onModeChange && (
        <div
          role="group"
          aria-label="Request panel view"
          className="mb-4 inline-flex w-fit rounded-lg border border-border bg-surface-subtle p-1"
        >
          <button
            type="button"
            onClick={() => onModeChange("edit")}
            aria-pressed={mode === "edit"}
            className={cn(
              "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40",
              mode === "edit"
                ? "bg-accent/45 text-white shadow-[var(--shadow-pill-glow)] ring-1 ring-accent-border"
                : "text-ink-secondary hover:text-ink",
            )}
          >
            <PenLine className="h-3 w-3" aria-hidden="true" />
            <span>Edit & re-analyse</span>
          </button>
          <button
            type="button"
            onClick={() => onModeChange("source")}
            aria-pressed={mode === "source"}
            className={cn(
              "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40",
              mode === "source"
                ? "bg-accent/45 text-white shadow-[var(--shadow-pill-glow)] ring-1 ring-accent-border"
                : "text-ink-secondary hover:text-ink",
            )}
          >
            <Eye className="h-3 w-3" aria-hidden="true" />
            <span>Source & highlights</span>
          </button>
        </div>
      )}

      {showSourceMode ? (
        <div className="space-y-3">
          {isStale && (
            <div
              role="status"
              aria-live="polite"
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-unclear-border bg-unclear-bg/75 px-3.5 py-2.5 text-xs text-unclear-ink"
            >
              <span className="inline-flex items-center gap-1.5 font-medium">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>You have unsaved edits in the request tab.</span>
              </span>
              {onModeChange && (
                <button
                  type="button"
                  onClick={() => onModeChange("edit")}
                  className="cursor-pointer rounded font-semibold underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
                >
                  Review & re-analyse
                </button>
              )}
            </div>
          )}
          <SourceRequestViewer
            originalRequest={submittedRequest}
            highlightedQuote={highlightedQuote}
            onClearHighlight={onClearHighlight ?? (() => {})}
          />
        </div>
      ) : (
        <form onSubmit={handleFormSubmit} className="flex flex-1 flex-col gap-4" noValidate>
          <div className="relative flex flex-1 flex-col">
            <label htmlFor={textareaId} className="sr-only">
              Original client project request
            </label>
            <textarea
              id={textareaId}
              name="clientRequest"
              value={value}
              onChange={(event) => onChange(event.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isLoading}
              rows={13}
              placeholder={
                "Paste the client's original words here...\n\nHelpful details to include: goals, desired features, target users, timeline expectations, budget hints, integrations, or constraints."
              }
              aria-describedby={describedByIds}
              aria-invalid={Boolean(validationError) || isOverLimit}
              className={cn(
                "min-h-[240px] w-full flex-1 resize-y rounded-xl border bg-card px-4 py-3.5 text-[15px] leading-relaxed text-ink placeholder:text-ink-muted transition-all duration-150 focus:bg-surface-subtle focus:outline-none focus:ring-2 focus:ring-highlight/30 disabled:cursor-not-allowed disabled:opacity-65 sm:min-h-[260px] lg:min-h-[360px]",
                validationError || isOverLimit
                  ? "border-missing-border focus:border-missing-ink"
                  : isStale
                    ? "border-unclear-border focus:border-unclear-ink"
                    : "border-border hover:border-border-strong focus:border-highlight focus:shadow-[0_0_24px_-8px_var(--highlight-glow)]",
              )}
            />
          </div>

          {isStale && (
            <div
              id={staleId}
              role="status"
              aria-live="polite"
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-unclear-border bg-unclear-bg/75 px-3 py-2 text-xs leading-relaxed text-unclear-ink"
            >
              <span className="inline-flex items-start gap-2">
                <AlertTriangle
                  className="mt-0.5 h-3.5 w-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span>
                  Request modified since last analysis. Re-analyse to update
                  the results on the right.
                </span>
              </span>
              {onRestoreOriginal && (
                <button
                  type="button"
                  onClick={onRestoreOriginal}
                  className="inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 font-semibold text-unclear-ink underline underline-offset-2 hover:bg-unclear-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
                >
                  <Undo2 className="h-3 w-3" aria-hidden="true" />
                  <span>Restore analysed text</span>
                </button>
              )}
            </div>
          )}

          {validationError && (
            <p
              id={errorId}
              role="alert"
              className="rounded-lg border border-missing-border bg-missing-bg px-3 py-2 text-xs font-medium leading-relaxed text-missing-ink"
            >
              {validationError}
            </p>
          )}

          {!validationError && isBelowMin && (
            <p className="text-xs text-unclear-ink" aria-live="polite">
              Add {remainingToMin} more{" "}
              {remainingToMin === 1 ? "character" : "characters"} to meet the{" "}
              {MIN_REQUEST_LENGTH}-character minimum.
            </p>
          )}

          <p className="text-[11px] leading-relaxed text-ink-muted">
            Submitted text is sent to the Gemini API on the server to extract
            and verify requirements. It is not stored in a database — please
            remove passwords or sensitive personal details.
          </p>

          <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-1 text-xs text-ink-muted">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <span className="tabular-nums">
                  {wordCount} {wordCount === 1 ? "word" : "words"}
                </span>
                <span aria-hidden="true" className="text-border-strong">
                  ·
                </span>
                <span
                  className={cn(
                    "tabular-nums",
                    isOverLimit && "font-medium text-missing-ink",
                    isBelowMin && "text-unclear-ink",
                  )}
                >
                  {characterCount.toLocaleString()} /{" "}
                  {MAX_REQUEST_LENGTH.toLocaleString()} chars
                </span>
              </div>
              <span className="hidden text-[11px] sm:inline">
                Press{" "}
                <kbd className="rounded border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-[10px] text-ink-secondary">
                  Ctrl
                </kbd>{" "}
                +{" "}
                <kbd className="rounded border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-[10px] text-ink-secondary">
                  Enter
                </kbd>{" "}
                to analyse
              </span>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              disabled={isLoading}
              className="w-full sm:w-auto"
            >
              {isLoading ? (
                <>
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                  <span>Analysing…</span>
                </>
              ) : (
                <>
                  <span>
                    {hasAnalysis
                      ? isStale
                        ? "Re-analyse Request"
                        : "Re-analyse"
                      : "Analyse Request"}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}

export { RequestInput as RequestInputPanel };
