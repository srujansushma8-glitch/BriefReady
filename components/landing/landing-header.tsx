"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { BrandMark } from "@/components/ui/brand-mark";

interface LandingHeaderProps {
  desktopActions: ReactNode;
  mobileActions: ReactNode;
}

const NAV_LINKS = [
  { href: "/#product", label: "Product" },
  { href: "/#how-it-works", label: "How It Works" },
  { href: "/#features", label: "Features" },
] as const;

export function LandingHeader({
  desktopActions,
  mobileActions,
}: LandingHeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-white/[0.06] bg-[#03040a]/55 backdrop-blur-xl transition-colors">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="group flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
        >
          <BrandMark className="h-7 w-7 transition-transform duration-200 group-hover:scale-[1.05]" />
          <span className="text-[0.95rem] font-semibold uppercase tracking-[0.16em] text-ink">
            BriefReady
          </span>
        </Link>

        {/* Centered floating glass pill nav matching reference video */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-1 rounded-full border border-white/[0.1] bg-white/[0.03] px-2 py-1 backdrop-blur-md md:flex"
        >
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-full px-3.5 py-1.5 text-[13px] font-medium text-ink-secondary transition-colors hover:bg-white/[0.07] hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">{desktopActions}</div>

        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-landing-menu"
          aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
          className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/[0.12] bg-white/[0.04] text-ink transition-colors hover:bg-white/[0.09] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 md:hidden"
        >
          {mobileMenuOpen ? (
            <X className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Menu className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {mobileMenuOpen && (
        <div
          id="mobile-landing-menu"
          className="animate-panel-enter border-t border-white/[0.08] bg-[#060714]/95 px-4 pb-5 pt-3 backdrop-blur-xl md:hidden"
        >
          <nav
            aria-label="Mobile navigation"
            className="flex flex-col space-y-1"
          >
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl px-3 py-2.5 text-sm font-medium text-ink-secondary transition-colors hover:bg-white/[0.06] hover:text-ink"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div
            className="mt-4 flex flex-col gap-2 border-t border-white/[0.08] pt-4"
            onClick={() => setMobileMenuOpen(false)}
          >
            {mobileActions}
          </div>
        </div>
      )}
    </header>
  );
}
