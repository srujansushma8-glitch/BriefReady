"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Compass,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  X,
} from "lucide-react";
import { UserAvatar } from "@/components/auth/user-avatar";
import { BriefWorkspace } from "@/components/brief-ready/brief-workspace";
import { Badge } from "@/components/ui/badge";
import { BrandMark } from "@/components/ui/brand-mark";
import { signOutAction } from "@/lib/auth/actions";
import type { AuthenticatedUser } from "@/lib/auth/session";
import { cn } from "@/lib/utils/cn";

interface WorkspaceShellProps {
  user: AuthenticatedUser;
}

export function WorkspaceShell({ user }: WorkspaceShellProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [newAnalysisSignal, setNewAnalysisSignal] = useState(0);

  const firstName = user.name.trim().split(/\s+/)[0] || user.name;

  function handleNewAnalysis() {
    setNewAnalysisSignal((prev) => prev + 1);
    setMobileNavOpen(false);
    const input = document.getElementById("client-request-input");
    if (input instanceof HTMLTextAreaElement) {
      input.focus();
    }
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between gap-6">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="group flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
          >
            <BrandMark className="h-8 w-8 transition-transform duration-150 group-hover:scale-[1.05]" />
            <div className="flex flex-col leading-none">
              <span className="text-[0.9rem] font-semibold uppercase tracking-[0.14em] text-white">
                BriefReady
              </span>
              <span className="mt-1 font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                Workspace
              </span>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close workspace navigation"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-ink-muted hover:bg-white/[0.06] hover:text-white lg:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleNewAnalysis}
          className="glow-cta inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-full px-4 text-sm font-medium text-white transition-all active:translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70 focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>New Analysis</span>
        </button>

        <nav aria-label="Workspace navigation" className="space-y-1">
          <p className="px-3 pb-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-muted">
            Navigation
          </p>
          <Link
            href="/workspace"
            onClick={() => setMobileNavOpen(false)}
            aria-current="page"
            className="flex items-center gap-2.5 rounded-xl border border-accent-border bg-accent-soft px-3 py-2 text-sm font-medium text-[#d4d6ff] transition-colors"
          >
            <LayoutDashboard className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>My Workspace</span>
          </Link>
          <Link
            href="/#how-it-works"
            onClick={() => setMobileNavOpen(false)}
            className="flex items-center gap-2.5 rounded-xl border border-transparent px-3 py-2 text-sm font-medium text-ink-secondary transition-colors hover:bg-white/[0.05] hover:text-white"
          >
            <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>How It Works</span>
          </Link>
        </nav>

        <div className="rounded-xl border border-dashed border-white/[0.12] bg-white/[0.02] p-3.5 text-xs leading-relaxed text-ink-muted">
          <p className="font-medium text-ink-secondary">Transient sessions</p>
          <p className="mt-1">
            BriefReady analyses each request on demand and does not store past
            briefs in a database. Copy or export your brief before starting a
            new analysis.
          </p>
        </div>
      </div>

      <div className="space-y-3 border-t border-white/[0.08] pt-4">
        <div className="flex items-center gap-2.5 px-1">
          <UserAvatar name={user.name} image={user.image} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">
              {user.name}
            </p>
            <p className="truncate text-[11px] text-ink-muted">{user.email}</p>
          </div>
        </div>

        <form action={signOutAction}>
          <button
            type="submit"
            className="flex h-9 w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-white/[0.12] bg-white/[0.03] px-3 text-xs font-medium text-ink-secondary transition-colors hover:border-white/[0.24] hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="relative flex min-h-screen bg-canvas">
      {/* Subtle ambient background glow inside workspace */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(45%_42%_at_12%_0%,rgba(90,96,240,0.14),transparent_70%),radial-gradient(40%_38%_at_90%_8%,rgba(74,126,255,0.1),transparent_72%)]"
      />

      {/* Desktop sidebar */}
      <aside className="sticky top-0 z-20 hidden h-screen w-64 shrink-0 border-r border-white/[0.07] bg-[#060813]/85 p-5 backdrop-blur-xl lg:flex lg:flex-col">
        {sidebarContent}
      </aside>

      {/* Mobile drawer overlay */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Workspace navigation drawer"
        >
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-sm"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-white/[0.1] bg-[#070916] p-5 shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main content area */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        {/* Top workspace bar */}
        <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#03040a]/78 backdrop-blur-xl">
          <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open workspace navigation"
                className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/[0.12] bg-white/[0.04] text-ink transition-colors hover:bg-white/[0.09] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 lg:hidden"
              >
                <Menu className="h-4 w-4" aria-hidden="true" />
              </button>

              <div className="min-w-0">
                <h1 className="truncate text-lg font-medium tracking-[-0.02em] text-white sm:text-xl">
                  Welcome back, {firstName}
                </h1>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-3">
              <Badge tone="confirmed" className="hidden sm:inline-flex">
                <span
                  className="h-1.5 w-1.5 rounded-full bg-confirmed-ink shadow-[0_0_6px_#6ee7b7]"
                  aria-hidden="true"
                />
                Evidence-backed
              </Badge>
              <div
                className={cn(
                  "flex items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.04] py-1 pl-1 pr-3 backdrop-blur-md",
                )}
              >
                <UserAvatar name={user.name} image={user.image} size="sm" />
                <span className="hidden max-w-[140px] truncate text-xs font-medium text-ink sm:inline">
                  {firstName}
                </span>
              </div>
            </div>
          </div>
        </header>

        {/* Main workspace canvas */}
        <main
          id="main-content"
          className="mx-auto w-full max-w-7xl flex-1 px-4 pb-16 pt-6 sm:px-6 sm:pt-8 lg:px-8"
        >
          <div className="mb-6 flex flex-col gap-1.5 sm:mb-8">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#9ea4ff]">
              Client Brief Workspace
            </p>
            <p className="max-w-2xl text-sm leading-relaxed text-ink-secondary">
              Paste a raw client request below to extract verified requirements,
              flag unclear or missing scope, refine your project brief, and copy
              prioritised follow-up questions.
            </p>
          </div>

          <BriefWorkspace newAnalysisSignal={newAnalysisSignal} />
        </main>
      </div>
    </div>
  );
}
