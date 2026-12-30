"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, AlertCircle } from "lucide-react";
import { Button, type ButtonSize, type ButtonVariant } from "@/components/ui/button";
import { writeToClipboard } from "@/lib/utils/clipboard";

interface CopyButtonProps {
  text: string;
  label?: string;
  copiedLabel?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  ariaLabel?: string;
  title?: string;
  disabled?: boolean;
}

export function CopyButton({
  text,
  label = "Copy",
  copiedLabel = "Copied",
  variant = "secondary",
  size = "sm",
  className,
  ariaLabel,
  title,
  disabled = false,
}: CopyButtonProps) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  async function handleCopy() {
    if (!text.trim()) return;
    const ok = await writeToClipboard(text);
    setStatus(ok ? "copied" : "failed");

    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    timerRef.current = setTimeout(() => {
      setStatus("idle");
    }, 2400);
  }

  const statusAnnouncement =
    status === "copied"
      ? `${copiedLabel} to clipboard.`
      : status === "failed"
        ? "Copy failed. Please try selecting and copying manually."
        : "";

  return (
    <>
      <Button
        variant={variant}
        size={size}
        onClick={handleCopy}
        disabled={disabled || text.trim().length === 0}
        aria-label={ariaLabel}
        title={title}
        className={className}
      >
        {status === "copied" ? (
          <Check className="h-3.5 w-3.5 text-confirmed-ink" aria-hidden="true" />
        ) : status === "failed" ? (
          <AlertCircle className="h-3.5 w-3.5 text-missing-ink" aria-hidden="true" />
        ) : (
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        <span>
          {status === "copied"
            ? copiedLabel
            : status === "failed"
              ? "Copy failed"
              : label}
        </span>
      </Button>
      <span className="sr-only" role="status" aria-live="polite">
        {statusAnnouncement}
      </span>
    </>
  );
}
