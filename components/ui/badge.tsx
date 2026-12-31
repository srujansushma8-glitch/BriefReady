import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export type BadgeTone =
  | "neutral"
  | "accent"
  | "confirmed"
  | "unclear"
  | "missing";

interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-white/[0.04] text-ink-secondary border-border",
  accent: "bg-accent-soft text-ink-highlight border-accent-border",
  confirmed: "bg-confirmed-bg text-confirmed-ink border-confirmed-border",
  unclear: "bg-unclear-bg text-unclear-ink border-unclear-border",
  missing: "bg-missing-bg text-missing-ink border-missing-border",
};

export function Badge({ tone = "neutral", children, className }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium leading-4 whitespace-nowrap backdrop-blur-sm",
        TONE_CLASSES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
