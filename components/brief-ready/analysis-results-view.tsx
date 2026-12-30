"use client";

import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { AnalysisSummaryBar } from "@/components/brief-ready/analysis-summary-bar";
import { QuestionsPanel } from "@/components/brief-ready/client-questions-section";
import { DeliverablesChecklist } from "@/components/brief-ready/deliverables-checklist";
import { DecisionTracker } from "@/components/brief-ready/missing-decisions-section";
import { BriefEditor } from "@/components/brief-ready/project-brief-editor";
import { RequirementsSection } from "@/components/brief-ready/requirements-section";
import {
  formatBriefAsMarkdown,
  formatFullAnalysisAsMarkdown,
  formatQuestionsForClient,
} from "@/lib/formatters/brief-export";
import type {
  BriefAnalysis,
  EditableProjectBrief,
} from "@/lib/schemas/brief";
import { cn } from "@/lib/utils/cn";

type ResultTabId =
  | "requirements"
  | "brief"
  | "deliverables"
  | "decisions"
  | "questions";

interface AnalysisResultsProps {
  analysis: BriefAnalysis;
  originalRequest: string;
  editedBrief: EditableProjectBrief;
  onBriefChange: (nextBrief: EditableProjectBrief) => void;
  onBriefReset: () => void;
  checkedDeliverableIds: ReadonlySet<string>;
  onToggleDeliverable: (id: string) => void;
  onSetAllDeliverables: (checked: boolean) => void;
  decisionNotes: Readonly<Record<string, string>>;
  onDecisionNoteChange: (id: string, note: string) => void;
  onLocateQuote: (quote: string) => void;
}

export function AnalysisResults({
  analysis,
  originalRequest,
  editedBrief,
  onBriefChange,
  onBriefReset,
  checkedDeliverableIds,
  onToggleDeliverable,
  onSetAllDeliverables,
  decisionNotes,
  onDecisionNoteChange,
  onLocateQuote,
}: AnalysisResultsProps) {
  const [activeTab, setActiveTab] = useState<ResultTabId>("requirements");
  const tabRefs = useRef<Partial<Record<ResultTabId, HTMLButtonElement | null>>>(
    {},
  );

  const tabs: Array<{ id: ResultTabId; label: string; count?: number }> = [
    {
      id: "requirements",
      label: "Requirements",
      count: analysis.requirements.length,
    },
    { id: "brief", label: "Project brief" },
    {
      id: "deliverables",
      label: "Deliverables",
      count: analysis.deliverables.length,
    },
    {
      id: "decisions",
      label: "Missing decisions",
      count: analysis.missingDecisions.length,
    },
    {
      id: "questions",
      label: "Client questions",
      count: analysis.clientQuestions.length,
    },
  ];

  const isTitleEdited =
    editedBrief.projectTitle !== analysis.projectBrief.projectTitle;

  const hasAnyBriefEdits = useMemo(() => {
    const keys = Object.keys(
      analysis.projectBrief,
    ) as Array<keyof EditableProjectBrief>;
    return keys.some((key) => editedBrief[key] !== analysis.projectBrief[key]);
  }, [editedBrief, analysis.projectBrief]);

  const briefCopyText = useMemo(
    () =>
      formatBriefAsMarkdown(
        editedBrief,
        analysis.deliverables,
        checkedDeliverableIds,
        analysis.projectBrief,
      ),
    [editedBrief, analysis.deliverables, checkedDeliverableIds, analysis.projectBrief],
  );

  const fullPackageCopyText = useMemo(
    () =>
      formatFullAnalysisAsMarkdown(
        analysis,
        editedBrief,
        checkedDeliverableIds,
        decisionNotes,
      ),
    [analysis, editedBrief, checkedDeliverableIds, decisionNotes],
  );

  const questionsCopyText = useMemo(
    () => formatQuestionsForClient(analysis.clientQuestions),
    [analysis.clientQuestions],
  );

  function handleTabKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    let targetIndex: number | null = null;
    if (event.key === "ArrowRight") targetIndex = (index + 1) % tabs.length;
    else if (event.key === "ArrowLeft")
      targetIndex = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") targetIndex = 0;
    else if (event.key === "End") targetIndex = tabs.length - 1;

    if (targetIndex === null) return;
    event.preventDefault();
    const targetTab = tabs[targetIndex];
    setActiveTab(targetTab.id);
    tabRefs.current[targetTab.id]?.focus();
  }

  return (
    <section
      aria-label="Brief analysis results"
      className="paper-card animate-panel-enter flex flex-col gap-5 rounded-2xl p-5 sm:p-6"
    >
      <AnalysisSummaryBar
        projectTitle={editedBrief.projectTitle}
        isTitleEdited={isTitleEdited}
        hasAnyBriefEdits={hasAnyBriefEdits}
        requirements={analysis.requirements}
        deliverablesCount={analysis.deliverables.length}
        questionsCount={analysis.clientQuestions.length}
        briefCopyText={briefCopyText}
        fullPackageCopyText={fullPackageCopyText}
        questionsCopyText={questionsCopyText}
      />

      <div
        role="tablist"
        aria-label="Brief sections"
        className="-mx-1 flex gap-1 overflow-x-auto border-b border-border px-1"
      >
        {tabs.map((tab, index) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              id={`tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-controls={`panel-${tab.id}`}
              tabIndex={isActive ? 0 : -1}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
              className={cn(
                "relative inline-flex shrink-0 cursor-pointer items-center gap-1.5 px-3 pb-3 pt-1 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:ring-inset",
                isActive
                  ? "text-ink"
                  : "text-ink-muted hover:text-ink-secondary",
              )}
            >
              <span>{tab.label}</span>
              {typeof tab.count === "number" && (
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[11px] leading-none tabular-nums",
                    isActive
                      ? "bg-accent-soft text-accent"
                      : "bg-surface-subtle text-ink-muted",
                  )}
                >
                  {tab.count}
                </span>
              )}
              {isActive && (
                <span
                  className="absolute inset-x-1 bottom-0 h-0.5 rounded-full bg-accent"
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </div>

      <div
        id={`panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`tab-${activeTab}`}
        className="focus:outline-none"
      >
        {activeTab === "requirements" && (
          <RequirementsSection
            requirements={analysis.requirements}
            originalRequest={originalRequest}
            onLocateQuote={onLocateQuote}
          />
        )}
        {activeTab === "brief" && (
          <BriefEditor
            brief={editedBrief}
            originalBrief={analysis.projectBrief}
            onChange={onBriefChange}
            onReset={onBriefReset}
            deliverables={analysis.deliverables}
            checkedDeliverableIds={checkedDeliverableIds}
          />
        )}
        {activeTab === "deliverables" && (
          <DeliverablesChecklist
            deliverables={analysis.deliverables}
            checkedIds={checkedDeliverableIds}
            onToggle={onToggleDeliverable}
            onSetAll={onSetAllDeliverables}
            originalRequest={originalRequest}
            onLocateQuote={onLocateQuote}
          />
        )}
        {activeTab === "decisions" && (
          <DecisionTracker
            decisions={analysis.missingDecisions}
            decisionNotes={decisionNotes}
            onNoteChange={onDecisionNoteChange}
          />
        )}
        {activeTab === "questions" && (
          <QuestionsPanel questions={analysis.clientQuestions} />
        )}
      </div>
    </section>
  );
}

export { AnalysisResults as AnalysisResultsView };
