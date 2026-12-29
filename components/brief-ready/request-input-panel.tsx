"use client";

import type { FormEvent, KeyboardEvent } from "react";
import { ArrowRight, Loader2, RotateCcw, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MAX_REQUEST_LENGTH, MIN_REQUEST_LENGTH } from "@/lib/schemas/brief";
import { cn } from "@/lib/utils/cn";

interface RequestInputPanelProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onClear: () => void;
  isLoading: boolean;
  validationError: string | null;
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function RequestInputPanel({
  value,
  onChange,
  onSubmit,
  onClear,
  isLoading,
  validationError,
}: RequestInputPanelProps) {
  const characterCount = value.length;
  const trimmedLength = value.trim().length;
  const wordCount = countWords(value);
  const isOverLimit = characterCount > MAX_REQUEST_LENGTH;
  const isBelowMin = trimmedLength > 0 && trimmedLength < MIN_REQUEST_LENGTH;
  const canSubmit = !isLoading && trimmedLength > 0 && !isOverLimit;

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      if (canSubmit) {
        onSubmit();
      }
    }
  }

  const textareaId = "client-request-input";
  const helperId = "client-request-helper";
  const errorId = "client-request-error";

  return (
    <section
      aria-labelledby="request-panel-heading"
      className="paper-card flex flex-col rounded-2xl p-5 sm:p-6"
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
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
          </div>
          <p id={helperId} className="text-sm leading-relaxed text-ink-secondary">
            Paste the raw email, Slack message, discovery note, or RFP excerpt
            exactly as the client wrote it.
          </p>
        </div>

        {value.length > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onClear}
            disabled={isLoading}
            aria-label="Clear client request"
            className="text-ink-muted hover:text-ink"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Clear</span>
          </Button>
        )}
      </div>

      <form onSubmit={handleFormSubmit} className="flex flex-1 flex-col gap-4">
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
            rows={14}
            placeholder={
              "Paste the client's original words here...\n\nExample areas that help produce a stronger review: project goals, desired features, target users, timeline expectations, budget hints, integrations, or constraints."
            }
            aria-describedby={
              validationError ? `${helperId} ${errorId}` : helperId
            }
            aria-invalid={Boolean(validationError) || isOverLimit}
            className={cn(
              "min-h-[280px] w-full flex-1 resize-y rounded-xl border bg-canvas/70 px-4 py-3.5 text-[15px] leading-relaxed text-ink placeholder:text-ink-muted/80 transition-colors duration-150 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:cursor-not-allowed disabled:opacity-65 lg:min-h-[380px]",
              validationError || isOverLimit
                ? "border-missing-border focus:border-missing-ink"
                : "border-border hover:border-border-strong focus:border-accent",
            )}
          />
        </div>

        {validationError && (
          <p
            id={errorId}
            role="alert"
            className="rounded-lg border border-missing-border bg-missing-bg px-3 py-2 text-xs font-medium leading-relaxed text-missing-ink"
          >
            {validationError}
          </p>
        )}

        <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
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
            <span
              aria-hidden="true"
              className="hidden text-border-strong sm:inline"
            >
              ·
            </span>
            <span className="hidden text-[11px] sm:inline">
              <kbd className="rounded border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-[10px] text-ink-secondary">
                Ctrl
              </kbd>{" "}
              +{" "}
              <kbd className="rounded border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-[10px] text-ink-secondary">
                Enter
              </kbd>
            </span>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            disabled={!canSubmit}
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
                <span>Analyse Request</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </Button>
        </div>
      </form>
    </section>
  );
}
