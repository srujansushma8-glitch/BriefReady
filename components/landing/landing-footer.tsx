import Link from "next/link";
import { BrandMark } from "@/components/ui/brand-mark";

export function LandingFooter() {
  return (
    <footer className="mt-auto border-t border-white/[0.08] bg-[#020308]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="space-y-4 md:col-span-5">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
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

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7">
            <div className="space-y-3">
              <h3 className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-muted">
                Product
              </h3>
              <ul className="space-y-2.5 text-sm text-ink-secondary">
                <li>
                  <Link href="/#product" className="transition-colors hover:text-white">
                    Overview
                  </Link>
                </li>
                <li>
                  <Link
                    href="/#how-it-works"
                    className="transition-colors hover:text-white"
                  >
                    How It Works
                  </Link>
                </li>
                <li>
                  <Link href="/#features" className="transition-colors hover:text-white">
                    Features
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-muted">
                Access
              </h3>
              <ul className="space-y-2.5 text-sm text-ink-secondary">
                <li>
                  <Link href="/login" className="transition-colors hover:text-white">
                    Sign In
                  </Link>
                </li>
                <li>
                  <Link
                    href="/workspace"
                    className="transition-colors hover:text-white"
                  >
                    Workspace
                  </Link>
                </li>
              </ul>
            </div>

            <div className="col-span-2 space-y-3 sm:col-span-1">
              <h3 className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-muted">
                Privacy
              </h3>
              <p className="text-xs leading-relaxed text-ink-muted">
                Requests are analysed transiently to generate your brief and are
                not persisted in a database. Avoid submitting passwords or
                sensitive personal data.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-2 border-t border-white/[0.08] pt-6 text-xs text-ink-muted sm:flex-row sm:items-center">
          <p>&copy; 2026 BriefReady. All rights reserved.</p>
          <p className="font-mono text-[11px] text-ink-muted">
            Schema-validated with Zod · Gemini API powered
          </p>
        </div>
      </div>
    </footer>
  );
}
