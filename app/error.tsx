"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertCircle, Home, RefreshCw } from "lucide-react";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface ErrorBoundaryProps {
  error: unknown;
  retry: () => void;
}

function getErrorDigest(error: unknown): string | undefined {
  if (
    error instanceof Error &&
    "digest" in error &&
    typeof error.digest === "string" &&
    error.digest.length > 0
  ) {
    return error.digest;
  }
  return undefined;
}

export default function AppError({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    console.error("BriefReady route error boundary caught:", error);
  }, [error]);

  const digest = getErrorDigest(error);

  return (
    <div className="flex min-h-full flex-1 flex-col bg-canvas text-ink">
      <SiteHeader />

      <main
        id="main-content"
        className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-12 sm:px-6 sm:py-20"
      >
        <section
          role="alert"
          aria-labelledby="app-error-heading"
          className="paper-card animate-panel-enter space-y-6 rounded-2xl p-6 sm:p-8"
        >
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="missing">
              <AlertCircle className="h-3 w-3" aria-hidden="true" />
              Unexpected error
            </Badge>
            {digest && (
              <Badge tone="neutral">
                <span className="font-mono text-[11px]">Ref: {digest}</span>
              </Badge>
            )}
          </div>

          <div className="space-y-2">
            <h1
              id="app-error-heading"
              className="font-serif text-2xl font-medium leading-tight tracking-[-0.02em] text-ink sm:text-3xl"
            >
              Something interrupted your workspace
            </h1>
            <p className="text-sm leading-relaxed text-ink-secondary sm:text-[15px]">
              BriefReady ran into an unexpected error while rendering this view.
              You can retry the page safely without losing your connection to
              the reviewer.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-canvas/75 p-4 text-xs leading-relaxed text-ink-secondary">
            <p className="font-medium text-ink">What you can do</p>
            <ul className="mt-2 list-disc space-y-1 pl-4">
              <li>Select &ldquo;Try again&rdquo; to reload this view.</li>
              <li>
                If the issue repeats, return to the home workspace and paste
                your client request again.
              </li>
              {digest && (
                <li>
                  Share reference code{" "}
                  <code className="rounded bg-surface-subtle px-1 py-0.5 font-mono text-[11px] text-ink">
                    {digest}
                  </code>{" "}
                  when reporting this issue.
                </li>
              )}
            </ul>
          </div>

          <div className="flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:items-center">
            <Button
              variant="primary"
              size="md"
              onClick={() => retry()}
              className="w-full sm:w-auto"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Try again</span>
            </Button>
            <Link
              href="/"
              className="inline-flex h-9 w-full shrink-0 items-center justify-center gap-2 rounded-lg border border-border bg-surface px-3.5 text-sm font-medium text-ink shadow-[0_1px_2px_rgba(30,29,26,0.03)] transition-all duration-150 hover:border-border-strong hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas sm:w-auto"
            >
              <Home className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Return home</span>
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
