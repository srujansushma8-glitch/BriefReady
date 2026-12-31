"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, Check, Copy, LocateFixed, Quote } from "lucide-react";
import type { RequirementStatus } from "@/lib/schemas/brief";
import { writeToClipboard } from "@/lib/utils/clipboard";
import { cn } from "@/lib/utils/cn";
import { findExactQuoteMatch } from "@/lib/utils/quote-match";

type EvidenceTone = RequirementStatus | "neutral";

const RAIL_CLASSES: Record<EvidenceTone, string> = {
  confirmed: "border-l-confirmed-ink/70 bg-confirmed-bg/35",
  unclear: "border-l-unclear-ink/75 bg-unclear-bg/40",
  missing: "border-l-missing-ink/65 bg-missing-bg/30",
  neutral: "border-l-border-strong bg-canvas/85",
};

interface EvidenceQuoteProps {
  quote: string | null;
  tone?: EvidenceTone;
  originalRequest?: string;
  onLocate?: (quote: string) => void;
  compact?: boolean;
  className?: string;
}

export function quoteExistsInRequest(
  quote: string | null,
  originalRequest?: string,
): boolean {
  if (!quote || !originalRequest) return false;
  return findExactQuoteMatch(originalRequest, quote) !== null;
}

export function EvidenceQuote({
  quote,
  tone = "neutral",
  originalRequest,
  onLocate,
  compact = false,
  className,
}: EvidenceQuoteProps) {
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">(
    "idle",
  );
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const hasExactMatch = quoteExistsInRequest(quote, originalRequest);

  async function handleCopyQuote() {
    if (!quote) return;
    const ok = await writeToClipboard(`"${quote}"`);
    setCopyStatus(ok ? "copied" : "failed");

    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopyStatus("idle"), 2000);
  }

  return (
    <div
      className={cn(
        "rounded-r-lg border-l-2",
        RAIL_CLASSES[tone],
        compact ? "px-3 py-2" : "px-3.5 py-2.5",
        className,
      )}
    >
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex flex-wrap items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.07em] text-ink-muted">
          <Quote className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Client evidence</span>
          {quote && originalRequest && (
            <span
              className={cn(
                "rounded px-1.5 py-px font-sans text-[10px] font-medium normal-case tracking-normal",
                hasExactMatch
                  ? "bg-confirmed-bg text-confirmed-ink"
                  : "bg-unclear-bg text-unclear-ink",
              )}
            >
              {hasExactMatch ? "Exact match" : "Check wording"}
            </span>
          )}
        </span>

        {quote && (
          <div className="flex items-center gap-1">
            {onLocate && hasExactMatch && (
              <button
                type="button"
                onClick={() => onLocate(quote)}
                aria-label={`Locate quote in source: ${quote.slice(0, 60)}${quote.length > 60 ? "…" : ""}`}
                className="inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-ink-highlight transition-colors hover:bg-accent-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight/50"
                title="Jump to and highlight this exact quote in the original client request"
              >
                <LocateFixed className="h-3 w-3" aria-hidden="true" />
                <span>Locate in source</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleCopyQuote}
              aria-label={`Copy client quote: ${quote.slice(0, 60)}${quote.length > 60 ? "…" : ""}`}
              className="inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-ink-muted transition-colors hover:bg-surface hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
            >
              {copyStatus === "copied" ? (
                <>
                  <Check
                    className="h-3 w-3 text-confirmed-ink"
                    aria-hidden="true"
                  />
                  <span className="text-confirmed-ink">Copied</span>
                </>
              ) : copyStatus === "failed" ? (
                <>
                  <AlertCircle
                    className="h-3 w-3 text-missing-ink"
                    aria-hidden="true"
                  />
                  <span className="text-missing-ink">Failed</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" aria-hidden="true" />
                  <span>Copy</span>
                </>
              )}
            </button>
            <span className="sr-only" role="status" aria-live="polite">
              {copyStatus === "copied"
                ? "Client quote copied to clipboard."
                : copyStatus === "failed"
                  ? "Failed to copy client quote."
                  : ""}
            </span>
          </div>
        )}
      </div>

      {quote ? (
        <blockquote
          className={cn(
            "font-serif italic leading-relaxed text-ink",
            compact ? "text-[13.5px]" : "text-[14.5px]",
          )}
        >
          &ldquo;{quote}&rdquo;
        </blockquote>
      ) : (
        <p className="text-xs italic text-ink-muted">
          No supporting quote found in the original client request.
        </p>
      )}
    </div>
  );
}
