import Link from "next/link";
import { BrandMark } from "@/components/ui/brand-mark";
import { Badge } from "@/components/ui/badge";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-canvas">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="group flex items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
        >
          <BrandMark className="transition-transform duration-150 group-hover:scale-[1.03]" />
          <div className="flex flex-col leading-none">
            <span className="font-serif text-[1.2rem] font-medium tracking-[-0.02em] text-ink">
              BriefReady
            </span>
            <span className="mt-0.5 text-[11px] font-medium tracking-[0.01em] text-ink-muted">
              Client brief reviewer
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-3">
          <Badge tone="neutral" className="hidden sm:inline-flex">
            <span
              className="h-1.5 w-1.5 rounded-full bg-confirmed-ink/80"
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
  );
}
