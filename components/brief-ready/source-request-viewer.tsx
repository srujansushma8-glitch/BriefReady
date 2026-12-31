"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronDown, ChevronUp, FileText, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";
import { findAllQuoteMatches, type QuoteMatch } from "@/lib/utils/quote-match";

interface SourceRequestViewerProps {
  originalRequest: string;
  highlightedQuote: string | null;
  onClearHighlight: () => void;
}

function buildHighlightedNodes(
  source: string,
  matches: readonly QuoteMatch[],
  activeIndex: number,
): ReactNode[] {
  if (matches.length === 0) {
    return [source];
  }

  const nodes: ReactNode[] = [];
  let cursor = 0;

  matches.forEach((match, idx) => {
    if (match.start > cursor) {
      nodes.push(source.slice(cursor, match.start));
    }
    const isActive = idx === activeIndex;
    nodes.push(
      <mark
        key={`match-${match.start}-${idx}`}
        data-highlight-index={idx}
        data-active={isActive ? "true" : "false"}
        aria-current={isActive ? "true" : undefined}
        className={cn(
          "rounded px-0.5 transition-colors",
          isActive
            ? "quote-highlight ring-1 ring-highlight/70"
            : "bg-highlight/15 text-ink",
        )}
      >
        {source.slice(match.start, match.end)}
      </mark>,
    );
    cursor = match.end;
  });

  if (cursor < source.length) {
    nodes.push(source.slice(cursor));
  }

  return nodes;
}

export function SourceRequestViewer({
  originalRequest,
  highlightedQuote,
  onClearHighlight,
}: SourceRequestViewerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [matchCursor, setMatchCursor] = useState<{
    quote: string | null;
    index: number;
  }>({ quote: null, index: 0 });

  const matches = useMemo(
    () => findAllQuoteMatches(originalRequest, highlightedQuote),
    [originalRequest, highlightedQuote],
  );

  const matchCount = matches.length;
  const activeIndex =
    matchCursor.quote === highlightedQuote && matchCount > 0
      ? Math.min(matchCursor.index, matchCount - 1)
      : 0;

  const nodes = useMemo(
    () => buildHighlightedNodes(originalRequest, matches, activeIndex),
    [originalRequest, matches, activeIndex],
  );

  useEffect(() => {
    if (!highlightedQuote || matchCount === 0 || !containerRef.current) return;
    const activeMark = containerRef.current.querySelector(
      `mark[data-highlight-index="${activeIndex}"]`,
    );
    if (activeMark instanceof HTMLElement) {
      activeMark.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [highlightedQuote, matchCount, activeIndex]);

  function stepMatch(delta: number) {
    if (matchCount <= 1) return;
    const nextIdx = (activeIndex + delta + matchCount) % matchCount;
    setMatchCursor({ quote: highlightedQuote, index: nextIdx });
  }

  const highlightAnnouncement = highlightedQuote
    ? matchCount > 0
      ? `Showing match ${activeIndex + 1} of ${matchCount} in the original client request.`
      : "No exact match found for that quote in the original client request."
    : "";

  return (
    <div
      role="region"
      aria-label="Original analysed client request"
      className="space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <FileText className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
          <span className="text-xs font-medium text-ink-secondary">
            Analysed client text
          </span>
          <Badge tone="neutral">Read-only evidence</Badge>
        </div>

        {highlightedQuote && (
          <div className="flex flex-wrap items-center gap-1.5">
            {matchCount > 1 && (
              <div
                className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-subtle px-2 py-0.5 text-[11px] text-ink-secondary"
                aria-label="Navigate quote occurrences"
              >
                <span className="tabular-nums">
                  {activeIndex + 1} / {matchCount}
                </span>
                <button
                  type="button"
                  onClick={() => stepMatch(-1)}
                  aria-label="Previous occurrence"
                  className="cursor-pointer rounded p-0.5 text-ink-muted hover:bg-white/[0.08] hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight/50"
                >
                  <ChevronUp className="h-3 w-3" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => stepMatch(1)}
                  aria-label="Next occurrence"
                  className="cursor-pointer rounded p-0.5 text-ink-muted hover:bg-white/[0.08] hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight/50"
                >
                  <ChevronDown className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            )}

            <Button
              variant="ghost"
              size="sm"
              onClick={onClearHighlight}
              aria-label="Return to normal source view"
              className="h-7 px-2 text-xs text-ink-muted hover:text-ink"
            >
              <X className="h-3 w-3" aria-hidden="true" />
              <span>Clear highlight</span>
            </Button>
          </div>
        )}
      </div>

      <p className="sr-only" role="status" aria-live="polite">
        {highlightAnnouncement}
      </p>

      {highlightedQuote && matchCount === 0 && (
        <p
          role="status"
          className="rounded-lg border border-unclear-border bg-unclear-bg px-3 py-2 text-xs text-unclear-ink"
        >
          No exact verbatim match found for that quote in the original client
          request. No text was fabricated or highlighted.
        </p>
      )}

      <div
        ref={containerRef}
        tabIndex={0}
        aria-label="Submitted client request text"
        className="max-h-[460px] overflow-y-auto rounded-xl border border-border bg-canvas/75 px-4 py-3.5 text-[14.5px] leading-relaxed whitespace-pre-wrap text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight/40"
      >
        {nodes}
      </div>

      <p className="text-[11px] leading-relaxed text-ink-muted">
        Original client wording is preserved exactly and kept separate from any
        edits or approved client-reply updates.
      </p>
    </div>
  );
}
