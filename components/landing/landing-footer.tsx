import Link from "next/link";
import { BrandMark } from "@/components/ui/brand-mark";

export function LandingFooter() {
  return (
    <footer className="relative z-30 isolate w-full border-t border-border bg-canvas">
      <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-12 lg:gap-12">
          <div className="space-y-4 sm:col-span-2 lg:col-span-4">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight/60"
            >
              <BrandMark className="h-7 w-7" />
              <span className="text-sm font-semibold uppercase tracking-[0.16em] text-ink">
                BriefReady
              </span>
            </Link>
            <p className="max-w-sm text-sm leading-relaxed text-ink-secondary">
              Evidence-backed requirement clarification for teams who want clear
              scope before kickoff.
            </p>
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-muted">
              Verified Evidence · Zero Guesswork
            </p>
          </div>

          <div className="space-y-3 lg:col-span-2">
            <h3 className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-muted">
              Product
            </h3>
            <ul className="space-y-2.5 text-sm text-ink-secondary">
              <li>
                <Link
                  href="/#product"
                  className="transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight/60"
                >
                  Overview
                </Link>
              </li>
              <li>
                <Link
                  href="/#how-it-works"
                  className="transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight/60"
                >
                  How It Works
                </Link>
              </li>
              <li>
                <Link
                  href="/#features"
                  className="transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight/60"
                >
                  Features
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3 lg:col-span-2">
            <h3 className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-muted">
              Access
            </h3>
            <ul className="space-y-2.5 text-sm text-ink-secondary">
              <li>
                <Link
                  href="/workspace"
                  className="transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight/60"
                >
                  Open Workspace
                </Link>
              </li>
              <li>
                <Link
                  href="/#cta"
                  className="transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight/60"
                >
                  Get Started
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3 sm:col-span-2 lg:col-span-4">
            <h3 className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-muted">
              Privacy
            </h3>
            <p className="max-w-sm text-sm leading-relaxed text-ink-muted">
              Requests are analysed transiently to generate your brief and are
              not persisted in a database. Avoid submitting passwords or
              sensitive personal data.
            </p>
          </div>
        </div>

        <div className="mt-14 flex flex-col items-start justify-between gap-3 border-t border-border pt-6 text-xs text-ink-muted sm:flex-row sm:items-center">
          <p>&copy; 2026 BriefReady. All rights reserved.</p>
          <p className="font-mono text-[11px] text-ink-muted">
            Schema-validated with Zod · Gemini API powered
          </p>
        </div>
      </div>
    </footer>
  );
}
