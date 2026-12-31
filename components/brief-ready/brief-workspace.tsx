"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnalysisResults } from "@/components/brief-ready/analysis-results-view";
import type { ReplyAnalysisStatus } from "@/components/brief-ready/client-reply-section";
import { ConfirmActionDialog } from "@/components/brief-ready/confirm-action-dialog";
import { EmptyState } from "@/components/brief-ready/empty-state";
import { ErrorState } from "@/components/brief-ready/error-state";
import { LoadingState } from "@/components/brief-ready/loading-state";
import {
  RequestInput,
  type RequestPanelMode,
} from "@/components/brief-ready/request-input-panel";
import { WorkflowSteps } from "@/components/brief-ready/workflow-steps";
import { analyseBriefRequest } from "@/lib/api/analyse-brief";
import { analyseClientReplyRequest } from "@/lib/api/analyse-reply";
import {
  analyseReplyRequestSchema,
  analyseRequestSchema,
  briefAnalysisSchema,
  replyAnalysisResponseSchema,
  type ApiErrorCode,
  type AppliedReplyUpdate,
  type BriefAnalysis,
  type EditableProjectBrief,
  type ReplyAnalysisResponse,
  type ReplyProposal,
  type ReplyProposalDecision,
  type RequirementStatus,
} from "@/lib/schemas/brief";
import { findMatchingQuestionIdsForProposal } from "@/lib/utils/priorities";

const WORKSPACE_STORAGE_KEY = "briefready.workspace.v1";

function isValidRequirementStatus(value: unknown): value is RequirementStatus {
  return value === "confirmed" || value === "unclear" || value === "missing";
}

interface PersistedWorkspaceSnapshot {
  clientRequest: string;
  originalRequest?: string;
  analysis?: BriefAnalysis;
  editedBrief?: EditableProjectBrief | null;
  checkedDeliverableIds?: string[];
  decisionNotes?: Record<string, string>;
  requirementStatusOverrides?: Record<string, RequirementStatus>;
  resolvedQuestionIds?: string[];
  requestPanelMode?: RequestPanelMode;
  replyText?: string;
  replyAnalysis?: ReplyAnalysisResponse | null;
  proposalDecisions?: Record<string, ReplyProposalDecision>;
  appliedReplyUpdates?: AppliedReplyUpdate[];
}

function readWorkspaceSession(): PersistedWorkspaceSnapshot | null {
  try {
    const raw = window.sessionStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return null;
    return parsed as PersistedWorkspaceSnapshot;
  } catch {
    return null;
  }
}

function writeWorkspaceSession(snapshot: PersistedWorkspaceSnapshot): void {
  try {
    window.sessionStorage.setItem(
      WORKSPACE_STORAGE_KEY,
      JSON.stringify(snapshot),
    );
  } catch {
    // Ignore storage quota or private-mode errors.
  }
}

function clearWorkspaceSession(): void {
  try {
    window.sessionStorage.removeItem(WORKSPACE_STORAGE_KEY);
  } catch {
    // Ignore storage access errors.
  }
}

type WorkspaceState =
  | { status: "idle" }
  | { status: "loading" }
  | {
      status: "error";
      code: ApiErrorCode;
      message: string;
      details?: string;
      httpStatus?: number;
    }
  | {
      status: "success";
      data: BriefAnalysis;
      originalRequest: string;
      analysisVersion: number;
    };

type PendingConfirmation =
  | { kind: "clear" }
  | { kind: "reanalyse"; submittedText: string }
  | null;

interface BriefWorkspaceProps {
  newAnalysisSignal?: number;
}

export function BriefWorkspace({
  newAnalysisSignal = 0,
}: BriefWorkspaceProps = {}) {
  const [clientRequest, setClientRequest] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [workspaceState, setWorkspaceState] = useState<WorkspaceState>({
    status: "idle",
  });
  const [editedBrief, setEditedBrief] = useState<EditableProjectBrief | null>(
    null,
  );
  const [checkedDeliverableIds, setCheckedDeliverableIds] = useState<
    Set<string>
  >(() => new Set());
  const [decisionNotes, setDecisionNotes] = useState<Record<string, string>>(
    {},
  );
  const [requirementStatusOverrides, setRequirementStatusOverrides] = useState<
    Record<string, RequirementStatus>
  >({});
  const [resolvedQuestionIds, setResolvedQuestionIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [requestPanelMode, setRequestPanelMode] =
    useState<RequestPanelMode>("edit");
  const [highlightedQuote, setHighlightedQuote] = useState<string | null>(null);
  const [pendingConfirmation, setPendingConfirmation] =
    useState<PendingConfirmation>(null);
  const [announcement, setAnnouncement] = useState("");

  // Client-reply analysis state (Improvement 3)
  const [replyText, setReplyText] = useState("");
  const [replyStatus, setReplyStatus] = useState<ReplyAnalysisStatus>("idle");
  const [replyError, setReplyError] = useState<{
    code: ApiErrorCode;
    message: string;
    details?: string;
  } | null>(null);
  const [replyValidationError, setReplyValidationError] = useState<string | null>(
    null,
  );
  const [replyAnalysis, setReplyAnalysis] =
    useState<ReplyAnalysisResponse | null>(null);
  const [proposalDecisions, setProposalDecisions] = useState<
    Record<string, ReplyProposalDecision>
  >({});
  const [appliedReplyUpdates, setAppliedReplyUpdates] = useState<
    AppliedReplyUpdate[]
  >([]);

  const abortControllerRef = useRef<AbortController | null>(null);
  const replyAbortRef = useRef<AbortController | null>(null);
  const analysisVersionRef = useRef(0);
  const lastResetSignalRef = useRef(newAnalysisSignal);
  const hasRestoredRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const saved = readWorkspaceSession();
      hasRestoredRef.current = true;
      if (!saved) return;

      if (typeof saved.clientRequest === "string") {
        setClientRequest(saved.clientRequest);
      }
      if (
        saved.requestPanelMode === "edit" ||
        saved.requestPanelMode === "source"
      ) {
        setRequestPanelMode(saved.requestPanelMode);
      }
      if (typeof saved.replyText === "string") {
        setReplyText(saved.replyText);
      }

      if (saved.analysis && typeof saved.originalRequest === "string") {
        const validAnalysis = briefAnalysisSchema.safeParse(saved.analysis);
        if (validAnalysis.success) {
          analysisVersionRef.current += 1;
          setWorkspaceState({
            status: "success",
            data: validAnalysis.data,
            originalRequest: saved.originalRequest,
            analysisVersion: analysisVersionRef.current,
          });
          setEditedBrief(
            saved.editedBrief && typeof saved.editedBrief === "object"
              ? { ...validAnalysis.data.projectBrief, ...saved.editedBrief }
              : validAnalysis.data.projectBrief,
          );
          if (Array.isArray(saved.checkedDeliverableIds)) {
            setCheckedDeliverableIds(
              new Set(
                saved.checkedDeliverableIds.filter(
                  (id): id is string => typeof id === "string",
                ),
              ),
            );
          }
          if (saved.decisionNotes && typeof saved.decisionNotes === "object") {
            setDecisionNotes(saved.decisionNotes);
          }
          if (
            saved.requirementStatusOverrides &&
            typeof saved.requirementStatusOverrides === "object"
          ) {
            const validOverrides: Record<string, RequirementStatus> = {};
            for (const [id, status] of Object.entries(
              saved.requirementStatusOverrides,
            )) {
              if (isValidRequirementStatus(status)) {
                validOverrides[id] = status;
              }
            }
            setRequirementStatusOverrides(validOverrides);
          }
          if (Array.isArray(saved.resolvedQuestionIds)) {
            setResolvedQuestionIds(
              new Set(
                saved.resolvedQuestionIds.filter(
                  (id): id is string => typeof id === "string",
                ),
              ),
            );
          }
          if (saved.replyAnalysis) {
            const validReply = replyAnalysisResponseSchema.safeParse(
              saved.replyAnalysis,
            );
            if (validReply.success) {
              setReplyAnalysis(validReply.data);
              setReplyStatus("success");
            }
          }
          if (
            saved.proposalDecisions &&
            typeof saved.proposalDecisions === "object"
          ) {
            setProposalDecisions(saved.proposalDecisions);
          }
          if (Array.isArray(saved.appliedReplyUpdates)) {
            setAppliedReplyUpdates(saved.appliedReplyUpdates);
          }
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hasRestoredRef.current) return;
    if (workspaceState.status === "loading") return;

    if (
      workspaceState.status !== "success" &&
      clientRequest.length === 0 &&
      replyText.length === 0
    ) {
      clearWorkspaceSession();
      return;
    }

    const snapshot: PersistedWorkspaceSnapshot = {
      clientRequest,
      replyText,
      requestPanelMode,
    };

    if (workspaceState.status === "success") {
      snapshot.originalRequest = workspaceState.originalRequest;
      snapshot.analysis = workspaceState.data;
      snapshot.editedBrief = editedBrief;
      snapshot.checkedDeliverableIds = Array.from(checkedDeliverableIds);
      snapshot.decisionNotes = decisionNotes;
      snapshot.requirementStatusOverrides = requirementStatusOverrides;
      snapshot.resolvedQuestionIds = Array.from(resolvedQuestionIds);
      snapshot.replyAnalysis = replyAnalysis;
      snapshot.proposalDecisions = proposalDecisions;
      snapshot.appliedReplyUpdates = appliedReplyUpdates;
    }

    writeWorkspaceSession(snapshot);
  }, [
    clientRequest,
    workspaceState,
    editedBrief,
    checkedDeliverableIds,
    decisionNotes,
    requirementStatusOverrides,
    resolvedQuestionIds,
    requestPanelMode,
    replyText,
    replyAnalysis,
    proposalDecisions,
    appliedReplyUpdates,
  ]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      replyAbortRef.current?.abort();
    };
  }, []);

  function resetReplyState() {
    replyAbortRef.current?.abort();
    setReplyText("");
    setReplyStatus("idle");
    setReplyError(null);
    setReplyValidationError(null);
    setReplyAnalysis(null);
    setProposalDecisions({});
    setAppliedReplyUpdates([]);
  }

  useEffect(() => {
    if (newAnalysisSignal === lastResetSignalRef.current) return;
    lastResetSignalRef.current = newAnalysisSignal;
    handleClear();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newAnalysisSignal]);

  const hasAnalysis = workspaceState.status === "success";

  const isStale =
    workspaceState.status === "success" &&
    clientRequest.trim() !== workspaceState.originalRequest.trim();

  const unsavedImpactItems = useMemo(() => {
    if (workspaceState.status !== "success" || !editedBrief) {
      return [];
    }

    const items: string[] = [];
    const briefKeys = Object.keys(
      workspaceState.data.projectBrief,
    ) as Array<keyof EditableProjectBrief>;
    const editedFieldCount = briefKeys.filter(
      (key) => editedBrief[key] !== workspaceState.data.projectBrief[key],
    ).length;

    if (editedFieldCount > 0) {
      items.push(
        `${editedFieldCount} edited project brief ${editedFieldCount === 1 ? "field" : "fields"}`,
      );
    }

    const checkedCount = checkedDeliverableIds.size;
    if (checkedCount > 0) {
      items.push(
        `${checkedCount} checked ${checkedCount === 1 ? "deliverable" : "deliverables"}`,
      );
    }

    const noteCount = Object.values(decisionNotes).filter(
      (note) => note.trim().length > 0,
    ).length;
    if (noteCount > 0) {
      items.push(
        `${noteCount} decision ${noteCount === 1 ? "note" : "notes"}`,
      );
    }

    if (Object.keys(requirementStatusOverrides).length > 0) {
      const overrideCount = Object.keys(requirementStatusOverrides).length;
      items.push(
        `${overrideCount} relabelled ${overrideCount === 1 ? "requirement" : "requirements"}`,
      );
    }

    if (resolvedQuestionIds.size > 0) {
      items.push(
        `${resolvedQuestionIds.size} resolved clarification ${resolvedQuestionIds.size === 1 ? "question" : "questions"}`,
      );
    }

    if (appliedReplyUpdates.length > 0) {
      items.push(
        `${appliedReplyUpdates.length} approved client-reply ${appliedReplyUpdates.length === 1 ? "update" : "updates"}`,
      );
    }

    return items;
  }, [
    workspaceState,
    editedBrief,
    checkedDeliverableIds,
    decisionNotes,
    requirementStatusOverrides,
    resolvedQuestionIds,
    appliedReplyUpdates,
  ]);

  const hasUnsavedChanges = unsavedImpactItems.length > 0;

  function performClear() {
    abortControllerRef.current?.abort();
    clearWorkspaceSession();
    resetReplyState();
    setClientRequest("");
    setValidationError(null);
    setEditedBrief(null);
    setCheckedDeliverableIds(new Set());
    setDecisionNotes({});
    setRequirementStatusOverrides({});
    setResolvedQuestionIds(new Set());
    setHighlightedQuote(null);
    setRequestPanelMode("edit");
    setPendingConfirmation(null);
    setWorkspaceState({ status: "idle" });
    setAnnouncement("Client request and analysis cleared.");
  }

  function handleClear() {
    if (hasUnsavedChanges) {
      setPendingConfirmation({ kind: "clear" });
      return;
    }
    performClear();
  }

  function handleRequestChange(nextValue: string) {
    setClientRequest(nextValue);
    if (validationError) {
      setValidationError(null);
    }
  }

  function handleRestoreOriginalRequest() {
    if (workspaceState.status !== "success") return;
    setClientRequest(workspaceState.originalRequest);
    setValidationError(null);
    setAnnouncement("Restored the analysed client request.");
  }

  function handleCancelAnalysis() {
    abortControllerRef.current?.abort();
    setWorkspaceState({ status: "idle" });
    setAnnouncement("Analysis cancelled.");
  }

  async function executeAnalysis(submittedText: string) {
    setValidationError(null);
    setHighlightedQuote(null);
    setPendingConfirmation(null);
    resetReplyState();
    abortControllerRef.current?.abort();

    const controller = new AbortController();
    abortControllerRef.current = controller;

    setWorkspaceState({ status: "loading" });
    setAnnouncement("Analysing client request.");

    const result = await analyseBriefRequest(submittedText, controller.signal);

    if (controller.signal.aborted) {
      return;
    }

    if (!result.ok) {
      setEditedBrief(null);
      setCheckedDeliverableIds(new Set());
      setRequirementStatusOverrides({});
      setResolvedQuestionIds(new Set());
      setWorkspaceState({
        status: "error",
        code: result.code,
        message: result.message,
        details: result.details,
        httpStatus: result.status,
      });
      setAnnouncement(`Analysis failed: ${result.message}`);
      return;
    }

    analysisVersionRef.current += 1;
    setEditedBrief(result.data.projectBrief);
    setCheckedDeliverableIds(new Set());
    setDecisionNotes({});
    setRequirementStatusOverrides({});
    setResolvedQuestionIds(new Set());
    setRequestPanelMode("source");
    setWorkspaceState({
      status: "success",
      data: result.data,
      originalRequest: submittedText,
      analysisVersion: analysisVersionRef.current,
    });
    setAnnouncement(
      `Analysis complete. ${result.data.requirements.length} requirements and ${result.data.clientQuestions.length} client questions ready.`,
    );
  }

  function handleAnalyse() {
    const validation = analyseRequestSchema.safeParse({ clientRequest });

    if (!validation.success) {
      const firstIssue = validation.error.issues[0];
      setValidationError(
        firstIssue?.message ?? "Please enter a valid client project request.",
      );
      return;
    }

    const submittedText = validation.data.clientRequest;

    if (hasUnsavedChanges) {
      setPendingConfirmation({ kind: "reanalyse", submittedText });
      return;
    }

    void executeAnalysis(submittedText);
  }

  function handleConfirmPending() {
    if (!pendingConfirmation) return;
    if (pendingConfirmation.kind === "clear") {
      performClear();
      return;
    }
    void executeAnalysis(pendingConfirmation.submittedText);
  }

  function handleToggleDeliverable(id: string) {
    setCheckedDeliverableIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleSetAllDeliverables(checked: boolean) {
    if (workspaceState.status !== "success") return;
    if (!checked) {
      setCheckedDeliverableIds(new Set());
      return;
    }
    setCheckedDeliverableIds(
      new Set(workspaceState.data.deliverables.map((item) => item.id)),
    );
  }

  function handleDecisionNoteChange(id: string, note: string) {
    setDecisionNotes((prev) => ({
      ...prev,
      [id]: note,
    }));
  }

  function handleRequirementStatusChange(
    id: string,
    nextStatus: RequirementStatus,
  ) {
    if (workspaceState.status !== "success") return;
    const original = workspaceState.data.requirements.find((r) => r.id === id);
    if (!original) return;

    setRequirementStatusOverrides((prev) => {
      const next = { ...prev };
      if (nextStatus === original.status) {
        delete next[id];
        setAnnouncement(`Reset label for ${original.title} to ${original.status}.`);
      } else {
        next[id] = nextStatus;
        setAnnouncement(
          `Changed label for ${original.title} to ${nextStatus}.`,
        );
      }
      return next;
    });
  }

  function handleToggleQuestionResolved(id: string) {
    setResolvedQuestionIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
        setAnnouncement("Question reopened.");
      } else {
        next.add(id);
        setAnnouncement("Question marked as resolved.");
      }
      return next;
    });
  }

  function handleBriefReset() {
    if (workspaceState.status === "success") {
      setEditedBrief(workspaceState.data.projectBrief);
      setAnnouncement("Project brief reset to the generated draft.");
    }
  }

  function handleLocateQuote(quote: string) {
    setRequestPanelMode("source");
    setHighlightedQuote(quote);
    const panel = document.getElementById("client-request-panel");
    if (panel && window.innerWidth < 1024) {
      panel.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  // Client-reply analysis handlers
  function handleReplyTextChange(value: string) {
    setReplyText(value);
    if (replyValidationError) setReplyValidationError(null);
  }

  function handleCancelReply() {
    replyAbortRef.current?.abort();
    setReplyStatus("idle");
    setAnnouncement("Client-reply analysis cancelled.");
  }

  async function handleAnalyseReply() {
    if (workspaceState.status !== "success" || !editedBrief) return;

    const unresolvedQuestions = workspaceState.data.clientQuestions
      .filter((q) => !resolvedQuestionIds.has(q.id))
      .map((q) => q.question);

    const payload = {
      originalRequest: workspaceState.originalRequest,
      currentBrief: editedBrief,
      clientReply: replyText,
      unresolvedQuestions,
    };

    const validation = analyseReplyRequestSchema.safeParse(payload);
    if (!validation.success) {
      setReplyValidationError(
        validation.error.issues[0]?.message ??
          "Please enter a valid client reply.",
      );
      return;
    }

    setReplyValidationError(null);
    setReplyError(null);
    replyAbortRef.current?.abort();
    const controller = new AbortController();
    replyAbortRef.current = controller;

    setReplyStatus("loading");
    setAnnouncement("Analysing client reply.");

    const result = await analyseClientReplyRequest(
      validation.data,
      controller.signal,
    );

    if (controller.signal.aborted) return;

    if (!result.ok) {
      setReplyStatus("error");
      setReplyError({
        code: result.code,
        message: result.message,
        details: result.details,
      });
      setAnnouncement(`Client-reply analysis failed: ${result.message}`);
      return;
    }

    setReplyAnalysis(result.data);
    setProposalDecisions({});
    setReplyStatus("success");
    setAnnouncement(
      `Client reply analysed. ${result.data.proposals.length} proposed updates ready for your review.`,
    );
  }

  function handleApproveProposal(proposal: ReplyProposal) {
    if (!editedBrief || workspaceState.status !== "success") return;
    const previousValue = editedBrief[proposal.targetField];

    // Resolve matching open clarification questions when a confirmed,
    // non-contradictory clarification/change is explicitly approved.
    const newlyResolvedIds = findMatchingQuestionIdsForProposal(
      proposal,
      workspaceState.data.clientQuestions,
    ).filter((id) => !resolvedQuestionIds.has(id));

    if (newlyResolvedIds.length > 0) {
      setResolvedQuestionIds((prev) => {
        const next = new Set(prev);
        for (const id of newlyResolvedIds) next.add(id);
        return next;
      });
    }

    setEditedBrief({
      ...editedBrief,
      [proposal.targetField]: proposal.proposedValue,
    });
    setProposalDecisions((prev) => ({
      ...prev,
      [proposal.id]: "approved",
    }));
    setAppliedReplyUpdates((prev) => [
      ...prev.filter((u) => u.proposalId !== proposal.id),
      {
        proposalId: proposal.id,
        title: proposal.title,
        kind: proposal.kind,
        targetField: proposal.targetField,
        previousValue,
        appliedValue: proposal.proposedValue,
        status: proposal.status,
        replyQuote: proposal.replyQuote,
        originalQuote: proposal.originalQuote,
        conflictWarning: proposal.conflictWarning,
        autoResolvedQuestionIds: newlyResolvedIds,
      },
    ]);
    setAnnouncement(
      newlyResolvedIds.length > 0
        ? `Approved update for ${proposal.title} and marked ${newlyResolvedIds.length} related question(s) resolved.`
        : `Approved update for ${proposal.title}.`,
    );
  }

  function handleRejectProposal(proposalId: string) {
    setProposalDecisions((prev) => ({
      ...prev,
      [proposalId]: "rejected",
    }));
    setAppliedReplyUpdates((prev) =>
      prev.filter((u) => u.proposalId !== proposalId),
    );
    setAnnouncement("Proposed update rejected and not applied.");
  }

  function handleResetProposalDecision(proposalId: string) {
    const existingApplied = appliedReplyUpdates.find(
      (u) => u.proposalId === proposalId,
    );
    if (
      existingApplied &&
      editedBrief &&
      editedBrief[existingApplied.targetField] === existingApplied.appliedValue
    ) {
      setEditedBrief({
        ...editedBrief,
        [existingApplied.targetField]: existingApplied.previousValue,
      });
    }
    if (existingApplied?.autoResolvedQuestionIds?.length) {
      setResolvedQuestionIds((prev) => {
        const next = new Set(prev);
        for (const id of existingApplied.autoResolvedQuestionIds!) {
          next.delete(id);
        }
        return next;
      });
    }
    setAppliedReplyUpdates((prev) =>
      prev.filter((u) => u.proposalId !== proposalId),
    );
    setProposalDecisions((prev) => ({
      ...prev,
      [proposalId]: "pending",
    }));
    setAnnouncement("Proposal returned to pending review.");
  }

  return (
    <div>
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      <WorkflowSteps status={workspaceState.status} isStale={isStale} />

      <div className="grid items-start gap-6 lg:grid-cols-12 lg:gap-8">
        <div className="lg:sticky lg:top-24 lg:col-span-5">
          <RequestInput
            value={clientRequest}
            onChange={handleRequestChange}
            onSubmit={handleAnalyse}
            onClear={handleClear}
            onRestoreOriginal={
              workspaceState.status === "success"
                ? handleRestoreOriginalRequest
                : undefined
            }
            isLoading={workspaceState.status === "loading"}
            validationError={validationError}
            hasAnalysis={hasAnalysis}
            isStale={isStale}
            submittedRequest={
              workspaceState.status === "success"
                ? workspaceState.originalRequest
                : ""
            }
            mode={requestPanelMode}
            onModeChange={setRequestPanelMode}
            highlightedQuote={highlightedQuote}
            onClearHighlight={() => setHighlightedQuote(null)}
          />
        </div>

        <div className="min-w-0 lg:col-span-7">
          {workspaceState.status === "idle" && <EmptyState />}

          {workspaceState.status === "loading" && (
            <LoadingState onCancel={handleCancelAnalysis} />
          )}

          {workspaceState.status === "error" && (
            <ErrorState
              code={workspaceState.code}
              message={workspaceState.message}
              details={workspaceState.details}
              status={workspaceState.httpStatus}
              onRetry={handleAnalyse}
              onDismiss={() => setWorkspaceState({ status: "idle" })}
            />
          )}

          {workspaceState.status === "success" && editedBrief && (
            <AnalysisResults
              key={workspaceState.analysisVersion}
              analysis={workspaceState.data}
              originalRequest={workspaceState.originalRequest}
              isStale={isStale}
              onReanalyse={handleAnalyse}
              onRestoreOriginalRequest={handleRestoreOriginalRequest}
              editedBrief={editedBrief}
              onBriefChange={setEditedBrief}
              onBriefReset={handleBriefReset}
              checkedDeliverableIds={checkedDeliverableIds}
              onToggleDeliverable={handleToggleDeliverable}
              onSetAllDeliverables={handleSetAllDeliverables}
              decisionNotes={decisionNotes}
              onDecisionNoteChange={handleDecisionNoteChange}
              requirementStatusOverrides={requirementStatusOverrides}
              onRequirementStatusChange={handleRequirementStatusChange}
              resolvedQuestionIds={resolvedQuestionIds}
              onToggleQuestionResolved={handleToggleQuestionResolved}
              onLocateQuote={handleLocateQuote}
              replyText={replyText}
              onReplyTextChange={handleReplyTextChange}
              replyStatus={replyStatus}
              replyError={replyError}
              replyValidationError={replyValidationError}
              replyAnalysis={replyAnalysis}
              proposalDecisions={proposalDecisions}
              appliedReplyUpdates={appliedReplyUpdates}
              onAnalyseReply={() => void handleAnalyseReply()}
              onCancelReply={handleCancelReply}
              onApproveProposal={handleApproveProposal}
              onRejectProposal={handleRejectProposal}
              onResetProposalDecision={handleResetProposalDecision}
              onClearReply={resetReplyState}
            />
          )}
        </div>
      </div>

      <ConfirmActionDialog
        open={pendingConfirmation !== null}
        title={
          pendingConfirmation?.kind === "clear"
            ? "Clear request and discard your edits?"
            : "Re-analyse and replace your review?"
        }
        description={
          pendingConfirmation?.kind === "clear"
            ? "Clearing resets the workspace and removes the edits you made after the last analysis."
            : "Running a fresh analysis replaces the current results, brief edits, checklist progress, resolved questions, reply updates, and decision notes."
        }
        impactItems={unsavedImpactItems}
        confirmLabel={
          pendingConfirmation?.kind === "clear"
            ? "Discard & clear"
            : "Discard & re-analyse"
        }
        onConfirm={handleConfirmPending}
        onCancel={() => setPendingConfirmation(null)}
      />
    </div>
  );
}
