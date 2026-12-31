import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

const PILL_PRIMARY =
  "inline-flex h-9 items-center gap-1.5 rounded-full border border-border-highlight bg-white/[0.04] px-4 text-[13px] font-medium text-ink backdrop-blur-md transition-all hover:bg-accent/40 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight/60";

export function DesktopHeaderActions() {
  return (
    <Link href="/workspace" className={PILL_PRIMARY}>
      <span>Get Started</span>
      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-highlight to-accent text-white">
        <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
      </span>
    </Link>
  );
}

export function DesktopHeaderActionsFallback() {
  return <DesktopHeaderActions />;
}

export function MobileHeaderActions() {
  return (
    <Link
      href="/workspace"
      className="glow-cta inline-flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-medium text-white"
    >
      <span>Get Started</span>
      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
    </Link>
  );
}

export function MobileHeaderActionsFallback() {
  return <MobileHeaderActions />;
}
