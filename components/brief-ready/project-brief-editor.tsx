"use client";

import { useMemo } from "react";
import { RotateCcw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { formatBriefAsMarkdown } from "@/lib/formatters/brief-export";
import type {
  DeliverableItem,
  EditableProjectBrief,
} from "@/lib/schemas/brief";

interface ProjectBriefEditorProps {
  brief: EditableProjectBrief;
  originalBrief: EditableProjectBrief;
  onChange: (nextBrief: EditableProjectBrief) => void;
  onReset: () => void;
  deliverables: readonly DeliverableItem[];
  checkedDeliverableIds: ReadonlySet<string>;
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

export function ProjectBriefEditor({
  brief,
  originalBrief,
  onChange,
  onReset,
  deliverables,
  checkedDeliverableIds,
}: ProjectBriefEditorProps) {
  const hasEdits = useMemo(() => {
    return BRIEF_FIELDS.some(
      (field) => brief[field.key] !== originalBrief[field.key],
    );
  }, [brief, originalBrief]);

  const markdown = useMemo(
    () => formatBriefAsMarkdown(brief, deliverables, checkedDeliverableIds),
    [brief, deliverables, checkedDeliverableIds],
  );

  function updateField(key: keyof EditableProjectBrief, value: string) {
    onChange({
      ...brief,
      [key]: value,
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-xs text-ink-secondary">
            Every field is editable before sharing or copying.
          </p>
          {hasEdits && <Badge tone="accent">Edited</Badge>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasEdits && (
            <Button variant="ghost" size="sm" onClick={onReset}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset edits</span>
            </Button>
          )}
          <CopyButton
            text={markdown}
            label="Copy brief"
            copiedLabel="Brief copied"
          />
        </div>
      </div>

      <div className="grid gap-4 rounded-xl border border-border bg-canvas/55 p-4 sm:p-5">
        {BRIEF_FIELDS.map((field) => {
          const inputId = `brief-field-${field.key}`;
          const hintId = `${inputId}-hint`;
          return (
            <div key={field.key} className="space-y-1.5">
              <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between">
                <label
                  htmlFor={inputId}
                  className="text-xs font-semibold uppercase tracking-[0.06em] text-ink-secondary"
                >
                  {field.label}
                </label>
                <span id={hintId} className="text-[11px] text-ink-muted">
                  {field.hint}
                </span>
              </div>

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
            </div>
          );
        })}
      </div>
    </div>
  );
}
