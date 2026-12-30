"use client";

import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { FileText, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface SourceRequestViewerProps {
  originalRequest: string;
  highlightedQuote: string | null;
  onClearHighlight: () => void;
}

function splitWithHighlights(
  source: string,
  quote: string | null,
): { nodes: ReactNode[]; matchCount: number } {
  const trimmed = quote?.trim();
  if (!trimmed) {
    return { nodes: [source], matchCount: 0 };
  }

  const lowerSource = source.toLowerCase();
  const lowerQuote = trimmed.toLowerCase();
  const nodes: ReactNode[] = [];

  let cursor = 0;
  let matchIndex = 0;

  while (cursor < source.length) {
    const foundAt = lowerSource.indexOf(lowerQuote, cursor);
    if (foundAt === -1) {
      nodes.push(source.slice(cursor));
      break;
    }

    if (foundAt > cursor) {
      nodes.push(source.slice(cursor, foundAt));
    }

    const matchedText = source.slice(foundAt, foundAt + trimmed.length);
    nodes.push(
      <mark
        key={`match-${matchIndex}`}
        data-highlight-index={matchIndex}
        className="quote-highlight"
      >
        {matchedText}
      </mark>,
    );

    matchIndex += 1;
    cursor = foundAt + trimmed.length;
  }

  return { nodes, matchCount: matchIndex };
}

export function SourceRequestViewer({
  originalRequest,
  highlightedQuote,
  onClearHighlight,
}: SourceRequestViewerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  const { nodes, matchCount } = useMemo(
    () => splitWithHighlights(originalRequest, highlightedQuote),
    [originalRequest, highlightedQuote],
  );

  useEffect(() => {
    if (!highlightedQuote || !containerRef.current) return;
    const firstMark = containerRef.current.querySelector(
      'mark[data-highlight-index="0"]',
    );
    if (firstMark instanceof HTMLElement) {
      firstMark.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [highlightedQuote]);

  const highlightAnnouncement = highlightedQuote
    ? matchCount > 0
      ? `Highlighted ${matchCount} matching ${matchCount === 1 ? "passage" : "passages"} in the original client request.`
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
          <Button
            variant="ghost"
            size="sm"
            onClick={onClearHighlight}
            aria-label={`Clear highlight${matchCount > 0 ? ` (${matchCount} matches)` : ""}`}
            className="h-7 px-2 text-xs text-ink-muted hover:text-ink"
          >
            <X className="h-3 w-3" aria-hidden="true" />
            <span>
              Clear highlight{matchCount > 0 ? ` (${matchCount})` : ""}
            </span>
          </Button>
        )}
      </div>

      <p className="sr-only" role="status" aria-live="polite">
        {highlightAnnouncement}
      </p>

      {highlightedQuote && matchCount === 0 && (
        <p className="rounded-lg border border-unclear-border bg-unclear-bg px-3 py-2 text-xs text-unclear-ink">
          No exact substring match found for that quote in the submitted text.
        </p>
      )}

      <div
        ref={containerRef}
        tabIndex={0}
        aria-label="Submitted client request text"
        className="max-h-[460px] overflow-y-auto rounded-xl border border-border bg-canvas/75 px-4 py-3.5 text-[14.5px] leading-relaxed whitespace-pre-wrap text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/35"
      >
        {nodes}
      </div>

      <p className="text-[11px] leading-relaxed text-ink-muted">
        Original client wording is kept separate from any edits you make in the
        project brief.
      </p>
    </div>
  );
}
