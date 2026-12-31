"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnalysisResults } from "@/components/brief-ready/analysis-results-view";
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
import {
  analyseRequestSchema,
  type ApiErrorCode,
  type BriefAnalysis,
  type EditableProjectBrief,
} from "@/lib/schemas/brief";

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
  const [requestPanelMode, setRequestPanelMode] =
    useState<RequestPanelMode>("edit");
  const [highlightedQuote, setHighlightedQuote] = useState<string | null>(null);
  const [pendingConfirmation, setPendingConfirmation] =
    useState<PendingConfirmation>(null);
  const [announcement, setAnnouncement] = useState("");

  const abortControllerRef = useRef<AbortController | null>(null);
  const analysisVersionRef = useRef(0);

  const lastResetSignalRef = useRef(newAnalysisSignal);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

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

    return items;
  }, [workspaceState, editedBrief, checkedDeliverableIds, decisionNotes]);

  const hasUnsavedChanges = unsavedImpactItems.length > 0;

  function performClear() {
    abortControllerRef.current?.abort();
    setClientRequest("");
    setValidationError(null);
    setEditedBrief(null);
    setCheckedDeliverableIds(new Set());
    setDecisionNotes({});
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
              onLocateQuote={handleLocateQuote}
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
            : "Running a fresh analysis replaces the current results, brief edits, checklist progress, and decision notes."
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
