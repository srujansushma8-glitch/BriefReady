"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Compass,
  LayoutDashboard,
  Menu,
  Plus,
  ShieldCheck,
  X,
} from "lucide-react";
import { BriefWorkspace } from "@/components/brief-ready/brief-workspace";
import { Badge } from "@/components/ui/badge";
import { BrandMark } from "@/components/ui/brand-mark";

export function WorkspaceShell() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [newAnalysisSignal, setNewAnalysisSignal] = useState(0);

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
            className="group flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight/60"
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
          className="glow-cta inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-full px-4 text-sm font-medium text-white transition-all active:translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight/70 focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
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
            className="flex items-center gap-2.5 rounded-xl border border-accent-border bg-accent-soft px-3 py-2 text-sm font-medium text-ink-highlight transition-colors"
          >
            <LayoutDashboard className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Workspace</span>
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

        <div className="rounded-xl border border-dashed border-border-strong bg-white/[0.02] p-3.5 text-xs leading-relaxed text-ink-muted">
          <p className="font-medium text-ink-secondary">Saved in this tab</p>
          <p className="mt-1">
            Your request, analysis, and edits are kept in this browser tab&apos;s
            session storage so refreshes won&apos;t lose your work. Click New
            Analysis to clear it, or copy/export before closing the tab.
          </p>
        </div>
      </div>

      <div className="border-t border-border pt-4 text-xs leading-relaxed text-ink-muted">
        <div className="flex items-start gap-2">
          <ShieldCheck
            className="mt-0.5 h-4 w-4 shrink-0 text-highlight"
            aria-hidden="true"
          />
          <p>
            No login required. Analysis runs on the server so API keys stay
            private.
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="relative flex min-h-screen bg-canvas">
      {/* One soft purple light beam from the top-left */}
      <div
        aria-hidden="true"
        className="spotlight-beam pointer-events-none fixed -left-[12%] -top-[20%] h-[70vh] w-[55vw] opacity-70"
      />

      {/* Desktop sidebar */}
      <aside className="sticky top-0 z-20 hidden h-screen w-64 shrink-0 border-r border-border bg-surface-subtle/90 p-5 backdrop-blur-xl lg:flex lg:flex-col">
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
            className="fixed inset-0 bg-surface-overlay backdrop-blur-sm"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-border-strong bg-surface p-5 shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main content area */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        {/* Top workspace bar */}
        <header className="sticky top-0 z-30 border-b border-border bg-surface-header backdrop-blur-xl">
          <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open workspace navigation"
                className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/[0.12] bg-white/[0.04] text-ink transition-colors hover:bg-white/[0.09] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight/60 lg:hidden"
              >
                <Menu className="h-4 w-4" aria-hidden="true" />
              </button>

              <div className="min-w-0">
                <h1 className="truncate text-lg font-medium tracking-[-0.02em] text-white sm:text-xl">
                  BriefReady Workspace
                </h1>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-3">
              <Badge tone="confirmed" className="hidden sm:inline-flex">
                <span
                  className="h-1.5 w-1.5 rounded-full bg-confirmed-ink shadow-[0_0_6px_var(--confirmed-ink)]"
                  aria-hidden="true"
                />
                Evidence-backed
              </Badge>
              <span className="hidden text-xs text-ink-muted md:inline">
                No login required
              </span>
            </div>
          </div>
        </header>

        {/* Main workspace canvas */}
        <main
          id="main-content"
          className="mx-auto w-full max-w-7xl flex-1 px-4 pb-16 pt-6 sm:px-6 sm:pt-8 lg:px-8"
        >
          <div className="mb-6 flex flex-col gap-1.5 sm:mb-8">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-highlight">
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
