"use client";

import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { AlertTriangle, RefreshCw, Undo2 } from "lucide-react";
import { AnalysisSummaryBar } from "@/components/brief-ready/analysis-summary-bar";
import {
  QuestionsPanel,
  type QuestionPriorityFilter,
} from "@/components/brief-ready/client-questions-section";
import {
  ClientReplySection,
  type ReplyAnalysisStatus,
} from "@/components/brief-ready/client-reply-section";
import { DeliverablesChecklist } from "@/components/brief-ready/deliverables-checklist";
import {
  DecisionTracker,
  type DecisionImpactFilter,
} from "@/components/brief-ready/missing-decisions-section";
import { BriefEditor } from "@/components/brief-ready/project-brief-editor";
import {
  RequirementsSection,
  type RequirementFilterValue,
} from "@/components/brief-ready/requirements-section";
import { Button } from "@/components/ui/button";
import {
  formatBriefAsMarkdown,
  formatFullAnalysisAsMarkdown,
  formatQuestionsForClient,
} from "@/lib/formatters/brief-export";
import type {
  ApiErrorCode,
  AppliedReplyUpdate,
  BriefAnalysis,
  EditableProjectBrief,
  ReplyAnalysisResponse,
  ReplyProposal,
  ReplyProposalDecision,
  RequirementStatus,
} from "@/lib/schemas/brief";
import { cn } from "@/lib/utils/cn";
import { getQuestionPrioritySummary } from "@/lib/utils/priorities";

type ResultTabId =
  | "requirements"
  | "brief"
  | "deliverables"
  | "decisions"
  | "questions"
  | "reply";

interface AnalysisResultsProps {
  analysis: BriefAnalysis;
  originalRequest: string;
  isStale?: boolean;
  onReanalyse?: () => void;
  onRestoreOriginalRequest?: () => void;
  editedBrief: EditableProjectBrief;
  onBriefChange: (nextBrief: EditableProjectBrief) => void;
  onBriefReset: () => void;
  checkedDeliverableIds: ReadonlySet<string>;
  onToggleDeliverable: (id: string) => void;
  onSetAllDeliverables: (checked: boolean) => void;
  decisionNotes: Readonly<Record<string, string>>;
  onDecisionNoteChange: (id: string, note: string) => void;
  requirementStatusOverrides: Readonly<Record<string, RequirementStatus>>;
  onRequirementStatusChange: (id: string, nextStatus: RequirementStatus) => void;
  resolvedQuestionIds: ReadonlySet<string>;
  onToggleQuestionResolved: (id: string) => void;
  onLocateQuote: (quote: string) => void;
  // Client-reply analysis state
  replyText: string;
  onReplyTextChange: (value: string) => void;
  replyStatus: ReplyAnalysisStatus;
  replyError: { code: ApiErrorCode; message: string; details?: string } | null;
  replyValidationError: string | null;
  replyAnalysis: ReplyAnalysisResponse | null;
  proposalDecisions: Readonly<Record<string, ReplyProposalDecision>>;
  appliedReplyUpdates: readonly AppliedReplyUpdate[];
  onAnalyseReply: () => void;
  onCancelReply: () => void;
  onApproveProposal: (proposal: ReplyProposal) => void;
  onRejectProposal: (proposalId: string) => void;
  onResetProposalDecision: (proposalId: string) => void;
  onClearReply: () => void;
}

export function AnalysisResults({
  analysis,
  originalRequest,
  isStale = false,
  onReanalyse,
  onRestoreOriginalRequest,
  editedBrief,
  onBriefChange,
  onBriefReset,
  checkedDeliverableIds,
  onToggleDeliverable,
  onSetAllDeliverables,
  decisionNotes,
  onDecisionNoteChange,
  requirementStatusOverrides,
  onRequirementStatusChange,
  resolvedQuestionIds,
  onToggleQuestionResolved,
  onLocateQuote,
  replyText,
  onReplyTextChange,
  replyStatus,
  replyError,
  replyValidationError,
  replyAnalysis,
  proposalDecisions,
  appliedReplyUpdates,
  onAnalyseReply,
  onCancelReply,
  onApproveProposal,
  onRejectProposal,
  onResetProposalDecision,
  onClearReply,
}: AnalysisResultsProps) {
  const [activeTab, setActiveTab] = useState<ResultTabId>("requirements");
  const [requirementFilter, setRequirementFilter] =
    useState<RequirementFilterValue>("all");
  const [decisionFilter, setDecisionFilter] =
    useState<DecisionImpactFilter>("all");
  const [questionFilter, setQuestionFilter] =
    useState<QuestionPriorityFilter>("all");

  const tabRefs = useRef<Partial<Record<ResultTabId, HTMLButtonElement | null>>>(
    {},
  );

  const originalStatusById = useMemo(() => {
    const map: Record<string, RequirementStatus> = {};
    for (const item of analysis.requirements) {
      map[item.id] = item.status;
    }
    return map;
  }, [analysis.requirements]);

  const effectiveRequirements = useMemo(
    () =>
      analysis.requirements.map((item) => {
        const override = requirementStatusOverrides[item.id];
        return override && override !== item.status
          ? { ...item, status: override }
          : item;
      }),
    [analysis.requirements, requirementStatusOverrides],
  );

  const effectiveAnalysis = useMemo(
    () =>
      effectiveRequirements === analysis.requirements
        ? analysis
        : { ...analysis, requirements: effectiveRequirements },
    [analysis, effectiveRequirements],
  );

  const pendingProposalsCount = useMemo(() => {
    if (!replyAnalysis) return 0;
    return replyAnalysis.proposals.filter(
      (p) => (proposalDecisions[p.id] ?? "pending") === "pending",
    ).length;
  }, [replyAnalysis, proposalDecisions]);

  const questionSummary = useMemo(
    () => getQuestionPrioritySummary(analysis.clientQuestions, resolvedQuestionIds),
    [analysis.clientQuestions, resolvedQuestionIds],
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
      count: questionSummary.unanswered,
    },
    {
      id: "reply",
      label: "Client reply",
      count:
        pendingProposalsCount > 0
          ? pendingProposalsCount
          : appliedReplyUpdates.length > 0
            ? appliedReplyUpdates.length
            : undefined,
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

  const includesDeliverables = analysis.deliverables.length > 0;
  const briefCopyLabel = includesDeliverables
    ? "Copy brief & checklist"
    : "Copy brief";
  const briefCopiedLabel = includesDeliverables
    ? "Brief & checklist copied"
    : "Brief copied";
  const briefCopyDescription = includesDeliverables
    ? "Copies the edited project brief, deliverables checklist, and approved client-reply updates as Markdown"
    : "Copies the edited project brief and approved client-reply updates as Markdown";

  const briefCopyText = useMemo(
    () =>
      formatBriefAsMarkdown(
        editedBrief,
        analysis.deliverables,
        checkedDeliverableIds,
        analysis.projectBrief,
        appliedReplyUpdates,
      ),
    [
      editedBrief,
      analysis.deliverables,
      checkedDeliverableIds,
      analysis.projectBrief,
      appliedReplyUpdates,
    ],
  );

  const fullPackageCopyText = useMemo(
    () =>
      formatFullAnalysisAsMarkdown(
        effectiveAnalysis,
        editedBrief,
        checkedDeliverableIds,
        decisionNotes,
        resolvedQuestionIds,
        appliedReplyUpdates,
        originalStatusById,
      ),
    [
      effectiveAnalysis,
      editedBrief,
      checkedDeliverableIds,
      decisionNotes,
      resolvedQuestionIds,
      appliedReplyUpdates,
      originalStatusById,
    ],
  );

  const questionsCopyText = useMemo(
    () =>
      formatQuestionsForClient(analysis.clientQuestions, resolvedQuestionIds),
    [analysis.clientQuestions, resolvedQuestionIds],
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
      {isStale && (
        <div
          role="alert"
          aria-live="polite"
          className="animate-panel-enter flex flex-col gap-3 rounded-xl border border-unclear-border bg-unclear-bg/85 p-4 text-sm text-unclear-ink sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <div className="space-y-0.5">
              <p className="font-semibold text-ink">
                Client request changed — re-analysis required
              </p>
              <p className="text-xs leading-relaxed text-ink-secondary">
                These results reflect your previously analysed request, not the
                updated text in the editor.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
            {onRestoreOriginalRequest && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onRestoreOriginalRequest}
                className="text-unclear-ink hover:bg-unclear-bg hover:text-ink"
              >
                <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Restore</span>
              </Button>
            )}
            {onReanalyse && (
              <Button variant="primary" size="sm" onClick={onReanalyse}>
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Re-analyse now</span>
              </Button>
            )}
          </div>
        </div>
      )}

      <AnalysisSummaryBar
        projectTitle={editedBrief.projectTitle}
        isTitleEdited={isTitleEdited}
        hasAnyBriefEdits={hasAnyBriefEdits}
        isStale={isStale}
        requirements={effectiveRequirements}
        deliverablesCount={analysis.deliverables.length}
        questionsCount={analysis.clientQuestions.length}
        openDecisionsCount={analysis.missingDecisions.length}
        p1BlockersCount={questionSummary.unansweredByTier.P1}
        approvedReplyUpdatesCount={appliedReplyUpdates.length}
        briefCopyText={briefCopyText}
        briefCopyLabel={briefCopyLabel}
        briefCopiedLabel={briefCopiedLabel}
        briefCopyDescription={briefCopyDescription}
        fullPackageCopyText={fullPackageCopyText}
        questionsCopyText={questionsCopyText}
      />

      <p className="text-xs leading-relaxed text-ink-secondary">
        Next: 1. Check the evidence → 2. Ask the P1 questions → 3. Paste the
        client&apos;s reply
      </p>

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
                "relative inline-flex shrink-0 cursor-pointer items-center gap-1.5 px-3 pb-3 pt-1 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight/50 focus-visible:ring-inset",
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
                      ? "bg-accent-soft text-ink-highlight"
                      : "bg-surface-subtle text-ink-muted",
                  )}
                >
                  {tab.count}
                </span>
              )}
              {isActive && (
                <span
                  className="absolute inset-x-1 bottom-0 h-0.5 rounded-full bg-highlight"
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
            requirements={effectiveRequirements}
            originalStatusById={originalStatusById}
            onStatusChange={onRequirementStatusChange}
            activeFilter={requirementFilter}
            onFilterChange={setRequirementFilter}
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
            briefCopyText={briefCopyText}
            briefCopyLabel={briefCopyLabel}
            briefCopiedLabel={briefCopiedLabel}
            briefCopyDescription={briefCopyDescription}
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
            activeFilter={decisionFilter}
            onFilterChange={setDecisionFilter}
          />
        )}
        {activeTab === "questions" && (
          <QuestionsPanel
            questions={analysis.clientQuestions}
            resolvedIds={resolvedQuestionIds}
            onToggleResolved={onToggleQuestionResolved}
            activeFilter={questionFilter}
            onFilterChange={setQuestionFilter}
          />
        )}
        {activeTab === "reply" && (
          <ClientReplySection
            replyText={replyText}
            onReplyTextChange={onReplyTextChange}
            status={replyStatus}
            error={replyError}
            validationError={replyValidationError}
            analysis={replyAnalysis}
            proposalDecisions={proposalDecisions}
            onAnalyseReply={onAnalyseReply}
            onCancelReply={onCancelReply}
            onApproveProposal={onApproveProposal}
            onRejectProposal={onRejectProposal}
            onResetDecision={onResetProposalDecision}
            onLocateOriginalQuote={onLocateQuote}
            onClearReply={onClearReply}
          />
        )}
      </div>
    </section>
  );
}

export { AnalysisResults as AnalysisResultsView };
