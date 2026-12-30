"use client";

import { useEffect, useRef, useState } from "react";
import { AnalysisResultsView } from "@/components/brief-ready/analysis-results-view";
import {
  EmptyResultsState,
  ErrorResultsState,
  LoadingResultsState,
} from "@/components/brief-ready/analysis-states";
import { RequestInputPanel } from "@/components/brief-ready/request-input-panel";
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
    abortControllerRef.current?.abort();

    const controller = new AbortController();
    abortControllerRef.current = controller;

    setWorkspaceState({ status: "loading" });

    const result = await analyseBriefRequest(
      validation.data.clientRequest,
      controller.signal,
    );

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
    setWorkspaceState({
      status: "success",
      data: result.data,
    });
  }

  function handleToggleDeliverable(id: string) {
    setCheckedDeliverableIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function handleBriefReset() {
    if (workspaceState.status === "success") {
      setEditedBrief(workspaceState.data.projectBrief);
    }
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-12 lg:gap-8">
      <div className="lg:sticky lg:top-24 lg:col-span-5">
        <RequestInputPanel
          value={clientRequest}
          onChange={handleRequestChange}
          onSubmit={handleAnalyse}
          onClear={handleClear}
          isLoading={workspaceState.status === "loading"}
          validationError={validationError}
        />
      </div>

      <div className="lg:col-span-7">
        {workspaceState.status === "idle" && <EmptyResultsState />}

        {workspaceState.status === "loading" && <LoadingResultsState />}

        {workspaceState.status === "error" && (
          <ErrorResultsState
            code={workspaceState.code}
            message={workspaceState.message}
            details={workspaceState.details}
            status={workspaceState.httpStatus}
            onRetry={handleAnalyse}
            onDismiss={() => setWorkspaceState({ status: "idle" })}
          />
        )}

        {workspaceState.status === "success" && editedBrief && (
          <AnalysisResultsView
            analysis={workspaceState.data}
            editedBrief={editedBrief}
            onBriefChange={setEditedBrief}
            onBriefReset={handleBriefReset}
            checkedDeliverableIds={checkedDeliverableIds}
            onToggleDeliverable={handleToggleDeliverable}
          />
        )}
      </div>
    </div>
  );
}
