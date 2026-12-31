"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Eye, PenLine, RotateCcw, Undo2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { formatBriefAsMarkdown } from "@/lib/formatters/brief-export";
import type {
  DeliverableItem,
  EditableProjectBrief,
} from "@/lib/schemas/brief";
import { cn } from "@/lib/utils/cn";

interface ProjectBriefEditorProps {
  brief: EditableProjectBrief;
  originalBrief: EditableProjectBrief;
  onChange: (nextBrief: EditableProjectBrief) => void;
  onReset: () => void;
  deliverables: readonly DeliverableItem[];
  checkedDeliverableIds: ReadonlySet<string>;
  briefCopyText?: string;
  briefCopyLabel?: string;
  briefCopiedLabel?: string;
  briefCopyDescription?: string;
}

interface BriefFieldConfig {
  key: keyof EditableProjectBrief;
  label: string;
  hint: string;
  rows?: number;
  multiline: boolean;
}

const BRIEF_FIELDS: readonly BriefFieldConfig[] = [
  {
    key: "projectTitle",
    label: "Project title",
    hint: "Short, clear name for this engagement.",
    multiline: false,
  },
  {
    key: "executiveSummary",
    label: "Executive summary",
    hint: "High-level synthesis grounded in the client's request.",
    rows: 3,
    multiline: true,
  },
  {
    key: "primaryObjective",
    label: "Primary objective",
    hint: "The core outcome or business goal the work should achieve.",
    rows: 3,
    multiline: true,
  },
  {
    key: "targetAudience",
    label: "Target audience",
    hint: "Who will use or benefit from the final product.",
    rows: 2,
    multiline: true,
  },
  {
    key: "timelineNotes",
    label: "Timeline & milestones",
    hint: "Confirmed deadlines or missing scheduling details.",
    rows: 2,
    multiline: true,
  },
  {
    key: "budgetNotes",
    label: "Budget notes",
    hint: "Any stated budget range, pricing model, or open gap.",
    rows: 2,
    multiline: true,
  },
  {
    key: "technicalConstraints",
    label: "Technical constraints & integrations",
    hint: "Required stack, hosting, APIs, compliance, or browser targets.",
    rows: 3,
    multiline: true,
  },
  {
    key: "outOfScope",
    label: "Out of scope",
    hint: "Explicit exclusions to prevent scope creep.",
    rows: 2,
    multiline: true,
  },
];

export function BriefEditor({
  brief,
  originalBrief,
  onChange,
  onReset,
  deliverables,
  checkedDeliverableIds,
  briefCopyText,
  briefCopyLabel,
  briefCopiedLabel,
  briefCopyDescription,
}: ProjectBriefEditorProps) {
  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const [expandedOriginals, setExpandedOriginals] = useState<
    ReadonlySet<keyof EditableProjectBrief>
  >(() => new Set());
  const [resetSnapshot, setResetSnapshot] =
    useState<EditableProjectBrief | null>(null);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    };
  }, []);

  const editedCount = useMemo(
    () =>
      BRIEF_FIELDS.filter(
        (field) => brief[field.key] !== originalBrief[field.key],
      ).length,
    [brief, originalBrief],
  );

  const hasEdits = editedCount > 0;

  const fallbackMarkdown = useMemo(
    () =>
      formatBriefAsMarkdown(
        brief,
        deliverables,
        checkedDeliverableIds,
        originalBrief,
      ),
    [brief, deliverables, checkedDeliverableIds, originalBrief],
  );

  const includesDeliverables = deliverables.length > 0;
  const copyText = briefCopyText ?? fallbackMarkdown;
  const copyLabel =
    briefCopyLabel ??
    (includesDeliverables ? "Copy brief & checklist" : "Copy brief");
  const copiedLabel =
    briefCopiedLabel ??
    (includesDeliverables ? "Brief & checklist copied" : "Brief copied");
  const copyDescription =
    briefCopyDescription ??
    (includesDeliverables
      ? "Copies the edited project brief and deliverables checklist as Markdown"
      : "Copies the edited project brief as Markdown");

  function updateField(key: keyof EditableProjectBrief, value: string) {
    if (resetSnapshot) {
      setResetSnapshot(null);
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    }
    onChange({
      ...brief,
      [key]: value,
    });
  }

  function revertField(key: keyof EditableProjectBrief) {
    onChange({
      ...brief,
      [key]: originalBrief[key],
    });
    setExpandedOriginals((prev) => {
      const next = new Set(prev);
      next.delete(key);
      return next;
    });
  }

  function handleResetAll() {
    setResetSnapshot(brief);
    setExpandedOriginals(new Set());
    onReset();
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    undoTimerRef.current = setTimeout(() => {
      setResetSnapshot(null);
    }, 8000);
  }

  function handleUndoReset() {
    if (!resetSnapshot) return;
    onChange(resetSnapshot);
    setResetSnapshot(null);
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
  }

  function toggleOriginal(key: keyof EditableProjectBrief) {
    setExpandedOriginals((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Brief view mode"
            className="inline-flex rounded-lg border border-border bg-surface-subtle p-1"
          >
            <button
              type="button"
              onClick={() => setMode("edit")}
              aria-pressed={mode === "edit"}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40",
                mode === "edit"
                  ? "bg-accent/25 text-white shadow-[0_0_12px_-2px_rgba(110,107,255,0.45)] ring-1 ring-accent-border"
                  : "text-ink-secondary hover:text-ink",
              )}
            >
              <PenLine className="h-3 w-3" aria-hidden="true" />
              <span>Edit fields</span>
            </button>
            <button
              type="button"
              onClick={() => setMode("preview")}
              aria-pressed={mode === "preview"}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40",
                mode === "preview"
                  ? "bg-accent/25 text-white shadow-[0_0_12px_-2px_rgba(110,107,255,0.45)] ring-1 ring-accent-border"
                  : "text-ink-secondary hover:text-ink",
              )}
            >
              <Eye className="h-3 w-3" aria-hidden="true" />
              <span>Preview</span>
            </button>
          </div>

          {hasEdits ? (
            <Badge tone="accent">
              {editedCount} {editedCount === 1 ? "field" : "fields"} user-edited
            </Badge>
          ) : (
            <span className="text-xs text-ink-muted">
              Showing generated draft
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasEdits && (
            <Button variant="ghost" size="sm" onClick={handleResetAll}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset all edits</span>
            </Button>
          )}
          <CopyButton
            text={copyText}
            label={copyLabel}
            copiedLabel={copiedLabel}
            title={copyDescription}
            variant="primary"
            size="sm"
          />
        </div>
      </div>

      {resetSnapshot && (
        <div
          role="status"
          aria-live="polite"
          className="animate-panel-enter flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent-border bg-accent-soft px-4 py-2.5 text-xs text-ink"
        >
          <span>
            Brief edits reset to the generated draft.
          </span>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleUndoReset}
            className="h-7 px-2.5 text-xs"
          >
            <Undo2 className="h-3 w-3" aria-hidden="true" />
            <span>Undo reset</span>
          </Button>
        </div>
      )}

      {mode === "edit" ? (
        <div className="grid gap-4 rounded-xl border border-border bg-canvas/55 p-4 sm:p-5">
          {BRIEF_FIELDS.map((field) => {
            const inputId = `brief-field-${field.key}`;
            const hintId = `${inputId}-hint`;
            const isEdited = brief[field.key] !== originalBrief[field.key];
            const showOriginal = isEdited && expandedOriginals.has(field.key);

            return (
              <div
                key={field.key}
                className={cn(
                  "space-y-1.5 rounded-lg transition-colors",
                  isEdited && "border-l-2 border-accent pl-3",
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <label
                      htmlFor={inputId}
                      className="text-xs font-semibold uppercase tracking-[0.06em] text-ink-secondary"
                    >
                      {field.label}
                    </label>
                    {isEdited && (
                      <Badge
                        tone="accent"
                        className="px-2 py-0 text-[10px] leading-4"
                      >
                        User-edited
                      </Badge>
                    )}
                  </div>

                  {isEdited && (
                    <div className="flex items-center gap-2 text-[11px]">
                      <button
                        type="button"
                        onClick={() => toggleOriginal(field.key)}
                        aria-expanded={showOriginal}
                        aria-label={`${showOriginal ? "Hide" : "Compare"} original ${field.label}`}
                        className="cursor-pointer rounded px-1 py-0.5 font-medium text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
                      >
                        {showOriginal ? "Hide original" : "Compare original"}
                      </button>
                      <button
                        type="button"
                        onClick={() => revertField(field.key)}
                        aria-label={`Revert ${field.label} to original draft`}
                        className="cursor-pointer rounded px-1 py-0.5 font-medium text-ink-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
                      >
                        Revert
                      </button>
                    </div>
                  )}
                </div>

                <p id={hintId} className="text-[11px] text-ink-muted">
                  {field.hint}
                </p>

                {field.multiline ? (
                  <textarea
                    id={inputId}
                    aria-describedby={hintId}
                    rows={field.rows ?? 3}
                    value={brief[field.key]}
                    onChange={(event) =>
                      updateField(field.key, event.target.value)
                    }
                    className="w-full resize-y rounded-lg border border-border bg-surface px-3.5 py-2.5 text-sm leading-relaxed text-ink transition-colors placeholder:text-ink-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                  />
                ) : (
                  <input
                    id={inputId}
                    type="text"
                    aria-describedby={hintId}
                    value={brief[field.key]}
                    onChange={(event) =>
                      updateField(field.key, event.target.value)
                    }
                    className="w-full rounded-lg border border-border bg-surface px-3.5 py-2.5 font-serif text-lg font-medium text-ink transition-colors placeholder:text-ink-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                  />
                )}

                {showOriginal && (
                  <div className="rounded-lg border border-border bg-surface-subtle/70 px-3 py-2 text-xs leading-relaxed text-ink-secondary">
                    <span className="font-semibold text-ink">
                      Original generated draft:
                    </span>{" "}
                    {originalBrief[field.key].trim() || (
                      <em className="text-ink-muted">Empty</em>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <article className="space-y-5 rounded-xl border border-border bg-surface p-5 sm:p-6">
          <div className="border-b border-border pb-4">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
                {includesDeliverables
                  ? "Brief & checklist preview"
                  : "Project brief preview"}
              </p>
              {hasEdits && <Badge tone="accent">Includes user edits</Badge>}
            </div>
            <h3 className="mt-1 font-serif text-2xl font-medium tracking-[-0.02em] text-ink">
              {brief.projectTitle.trim() || "Untitled Project Brief"}
            </h3>
          </div>

          <dl className="space-y-4">
            {BRIEF_FIELDS.slice(1).map((field) => {
              const isEdited = brief[field.key] !== originalBrief[field.key];
              const value = brief[field.key].trim();

              return (
                <div key={field.key} className="space-y-1">
                  <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.06em] text-ink-muted">
                    <span>{field.label}</span>
                    {isEdited && (
                      <span className="rounded bg-accent-soft px-1.5 py-0.5 text-[10px] font-medium normal-case tracking-normal text-accent">
                        User-edited
                      </span>
                    )}
                  </dt>
                  <dd className="text-sm leading-relaxed whitespace-pre-wrap text-ink">
                    {value || (
                      <span className="italic text-ink-muted">
                        Not specified
                      </span>
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>

          {includesDeliverables && (
            <div className="border-t border-border pt-4">
              <h4 className="text-xs font-semibold uppercase tracking-[0.06em] text-ink-muted">
                Deliverables checklist included in copy
              </h4>
              <ul className="mt-2 space-y-1.5 text-sm text-ink-secondary">
                {deliverables.map((item) => {
                  const checked = checkedDeliverableIds.has(item.id);
                  return (
                    <li key={item.id} className="flex items-start gap-2">
                      <span
                        className="mt-0.5 font-mono text-xs text-ink-muted"
                        aria-hidden="true"
                      >
                        [{checked ? "x" : " "}]
                      </span>
                      <span>
                        <strong className="font-medium text-ink">
                          {item.title}
                        </strong>{" "}
                        <span className="text-xs text-ink-muted">
                          ({item.status})
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </article>
      )}
    </div>
  );
}

export { BriefEditor as ProjectBriefEditor };
