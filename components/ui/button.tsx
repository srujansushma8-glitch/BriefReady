import type { ButtonHTMLAttributes, Ref } from "react";
import { cn } from "@/lib/utils/cn";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  ref?: Ref<HTMLButtonElement>;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-gradient-to-r from-[#6c69ff] via-[#5a66f4] to-[#4653d8] text-white border border-[#969cff]/40 hover:from-[#7d7aff] hover:via-[#6a75ff] hover:to-[#5663e6] active:translate-y-px shadow-[0_8px_24px_-10px_rgba(104,102,255,0.65),0_1px_0_rgba(255,255,255,0.18)_inset]",
  secondary:
    "bg-[#101326]/90 text-ink border border-border-strong hover:border-[#8e95ff]/45 hover:bg-[#161a33] active:translate-y-px shadow-[0_2px_10px_rgba(0,0,0,0.4)]",
  ghost:
    "bg-transparent text-ink-secondary border border-transparent hover:bg-white/[0.06] hover:text-ink",
  danger:
    "bg-missing-bg text-missing-ink border border-missing-border hover:bg-rose-500/20",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-xs gap-1.5 rounded-full",
  md: "h-9 px-4 text-sm gap-2 rounded-full",
  lg: "h-11 px-6 text-sm gap-2 rounded-full",
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex shrink-0 cursor-pointer items-center justify-center font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:pointer-events-none disabled:opacity-45",
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className,
      )}
      {...props}
    />
  );
}
