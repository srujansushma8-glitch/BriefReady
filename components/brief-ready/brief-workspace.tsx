"use client";

import { useEffect, useRef, useState } from "react";
import { AnalysisResults } from "@/components/brief-ready/analysis-results-view";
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
    };

export function BriefWorkspace() {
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

  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  function handleRequestChange(nextValue: string) {
    setClientRequest(nextValue);
    if (validationError) {
      setValidationError(null);
    }
  }

  function handleClear() {
    abortControllerRef.current?.abort();
    setClientRequest("");
    setValidationError(null);
    setEditedBrief(null);
    setCheckedDeliverableIds(new Set());
    setDecisionNotes({});
    setHighlightedQuote(null);
    setRequestPanelMode("edit");
    setWorkspaceState({ status: "idle" });
  }

  function handleCancelAnalysis() {
    abortControllerRef.current?.abort();
    setWorkspaceState({ status: "idle" });
  }

  async function handleAnalyse() {
    const validation = analyseRequestSchema.safeParse({ clientRequest });

    if (!validation.success) {
      const firstIssue = validation.error.issues[0];
      setValidationError(
        firstIssue?.message ?? "Please enter a valid client project request.",
      );
      return;
    }

    setValidationError(null);
    setHighlightedQuote(null);
    abortControllerRef.current?.abort();

    const controller = new AbortController();
    abortControllerRef.current = controller;

    const submittedText = validation.data.clientRequest;
    setWorkspaceState({ status: "loading" });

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
      return;
    }

    setEditedBrief(result.data.projectBrief);
    setCheckedDeliverableIds(new Set());
    setDecisionNotes({});
    setRequestPanelMode("source");
    setWorkspaceState({
      status: "success",
      data: result.data,
      originalRequest: submittedText,
    });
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

  const hasAnalysis = workspaceState.status === "success";

  return (
    <div>
      <WorkflowSteps status={workspaceState.status} />

      <div className="grid items-start gap-6 lg:grid-cols-12 lg:gap-8">
        <div className="lg:sticky lg:top-24 lg:col-span-5">
          <RequestInput
            value={clientRequest}
            onChange={handleRequestChange}
            onSubmit={handleAnalyse}
            onClear={handleClear}
            isLoading={workspaceState.status === "loading"}
            validationError={validationError}
            hasAnalysis={hasAnalysis}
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
              analysis={workspaceState.data}
              originalRequest={workspaceState.originalRequest}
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
    </div>
  );
}
