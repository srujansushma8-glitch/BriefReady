"use client";

import { CopyButton } from "@/components/ui/copy-button";
import { cn } from "@/lib/utils/cn";

interface CopyActionsProps {
  briefText: string;
  briefLabel: string;
  briefCopiedLabel: string;
  briefTitle: string;
  fullPackageText: string;
  questionsText: string;
  questionsCount: number;
  className?: string;
}

export function CopyActions({
  briefText,
  briefLabel,
  briefCopiedLabel,
  briefTitle,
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
        label={briefLabel}
        copiedLabel={briefCopiedLabel}
        title={briefTitle}
        variant="primary"
        size="sm"
      />
      <CopyButton
        text={questionsText}
        label="Copy questions"
        copiedLabel="Questions copied"
        title="Copies all client follow-up questions ordered by priority"
        variant="secondary"
        size="sm"
        disabled={questionsCount === 0}
      />
      <CopyButton
        text={fullPackageText}
        label="Copy full report"
        copiedLabel="Full report copied"
        title="Copies the brief, deliverables checklist, requirements with quotes, decisions, and questions"
        variant="ghost"
        size="sm"
      />
    </div>
  );
}
