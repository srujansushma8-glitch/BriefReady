import type { Metadata } from "next";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";

export const metadata: Metadata = {
  title: "Workspace — BriefReady",
  description:
    "Analyse client project requests, verify verbatim evidence quotes, and build editable briefs.",
};

export default function WorkspacePage() {
  return <WorkspaceShell />;
}
