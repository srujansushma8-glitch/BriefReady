import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { getSafeSessionUser } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Workspace — BriefReady",
  description:
    "Analyse client project requests, verify verbatim evidence quotes, and build editable briefs.",
};

async function AuthenticatedWorkspace() {
  const user = await getSafeSessionUser();

  if (!user) {
    redirect("/login?callbackUrl=/workspace");
  }

  return <WorkspaceShell user={user} />;
}

function WorkspaceLoadingFallback() {
  return (
    <div className="flex min-h-screen bg-canvas">
      <div className="hidden w-64 shrink-0 border-r border-white/[0.07] bg-[#060813]/85 p-5 lg:block">
        <div className="animate-pulse space-y-5">
          <div className="h-9 w-36 rounded-lg bg-white/[0.06]" />
          <div className="h-10 w-full rounded-full bg-white/[0.08]" />
          <div className="space-y-2 pt-2">
            <div className="h-9 w-full rounded-xl bg-white/[0.05]" />
            <div className="h-9 w-full rounded-xl bg-white/[0.05]" />
          </div>
        </div>
      </div>
      <div className="flex-1 p-6 sm:p-8">
        <div className="mx-auto max-w-7xl animate-pulse space-y-6">
          <div className="h-8 w-64 rounded-lg bg-white/[0.06]" />
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="h-96 rounded-2xl border border-white/[0.08] bg-[#0a0c16] lg:col-span-5" />
            <div className="h-96 rounded-2xl border border-white/[0.08] bg-[#0a0c16] lg:col-span-7" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function WorkspacePage() {
  return (
    <Suspense fallback={<WorkspaceLoadingFallback />}>
      <AuthenticatedWorkspace />
    </Suspense>
  );
}
