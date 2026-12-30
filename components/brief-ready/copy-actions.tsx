"use client";

import { CopyButton } from "@/components/ui/copy-button";
import { cn } from "@/lib/utils/cn";

interface CopyActionsProps {
  briefText: string;
  fullPackageText: string;
  questionsText: string;
  questionsCount: number;
  className?: string;
}

export function CopyActions({
  briefText,
  fullPackageText,
  questionsText,
  questionsCount,
  className,
}: CopyActionsProps) {
  return (
    <div
      role="group"
      aria-label="Copy brief outputs"
      className={cn("flex flex-wrap items-center gap-2", className)}
    >
      <CopyButton
        text={briefText}
        label="Copy brief"
        copiedLabel="Brief copied"
        variant="primary"
        size="sm"
      />
      <CopyButton
        text={questionsText}
        label="Copy questions"
        copiedLabel="Questions copied"
        variant="secondary"
        size="sm"
        disabled={questionsCount === 0}
      />
      <CopyButton
        text={fullPackageText}
        label="Copy full report"
        copiedLabel="Full report copied"
        variant="ghost"
        size="sm"
      />
    </div>
  );
}
