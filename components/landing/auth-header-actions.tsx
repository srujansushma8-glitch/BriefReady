import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { getSafeSessionUser } from "@/lib/auth/session";

const PILL_PRIMARY =
  "inline-flex h-9 items-center gap-1.5 rounded-full border border-[#a5abff]/35 bg-white/[0.06] px-4 text-[13px] font-medium text-ink backdrop-blur-md transition-all hover:border-[#b5bbff]/55 hover:bg-accent/25 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60";

export async function DesktopHeaderActions() {
  const user = await getSafeSessionUser();

  if (user) {
    return (
      <Link href="/workspace" className={PILL_PRIMARY}>
        <span>Open Workspace</span>
        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-accent/80 text-white">
          <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
        </span>
      </Link>
    );
  }

  return (
    <>
      <Link
        href="/login"
        className="rounded-full px-3.5 py-1.5 text-[13px] font-medium text-ink-secondary transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
      >
        Sign In
      </Link>
      <Link href="/login" className={PILL_PRIMARY}>
        <span>Get Started</span>
        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-[#7d7aff] to-[#4f5bd5] text-white">
          <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
        </span>
      </Link>
    </>
  );
}

export function DesktopHeaderActionsFallback() {
  return (
    <>
      <Link
        href="/login"
        className="rounded-full px-3.5 py-1.5 text-[13px] font-medium text-ink-secondary transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
      >
        Sign In
      </Link>
      <Link href="/login" className={PILL_PRIMARY}>
        <span>Get Started</span>
        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-[#7d7aff] to-[#4f5bd5] text-white">
          <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
        </span>
      </Link>
    </>
  );
}

export async function MobileHeaderActions() {
  const user = await getSafeSessionUser();

  if (user) {
    return (
      <Link
        href="/workspace"
        className="glow-cta inline-flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-medium text-white"
      >
        <span>Open Workspace</span>
        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    );
  }

  return (
    <>
      <Link
        href="/login"
        className="inline-flex h-10 w-full items-center justify-center rounded-full border border-white/[0.14] bg-white/[0.04] text-sm font-medium text-ink"
      >
        Sign In
      </Link>
      <Link
        href="/login"
        className="glow-cta inline-flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-medium text-white"
      >
        <span>Get Started</span>
        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </>
  );
}

export function MobileHeaderActionsFallback() {
  return (
    <>
      <Link
        href="/login"
        className="inline-flex h-10 w-full items-center justify-center rounded-full border border-white/[0.14] bg-white/[0.04] text-sm font-medium text-ink"
      >
        Sign In
      </Link>
      <Link
        href="/login"
        className="glow-cta inline-flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-medium text-white"
      >
        <span>Get Started</span>
        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </>
  );
}
