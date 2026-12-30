import {
  AlertCircle,
  CheckCircle2,
  HelpCircle,
  Quote,
} from "lucide-react";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import type { RequirementItem, RequirementStatus } from "@/lib/schemas/brief";
import { cn } from "@/lib/utils/cn";

export const REQUIREMENT_STATUS_META: Record<
  RequirementStatus,
  {
    label: string;
    tone: BadgeTone;
    borderAccent: string;
    icon: typeof CheckCircle2;
  }
> = {
  confirmed: {
    label: "Confirmed",
    tone: "confirmed",
    borderAccent: "border-l-confirmed-ink/60",
    icon: CheckCircle2,
  },
  unclear: {
    label: "Unclear",
    tone: "unclear",
    borderAccent: "border-l-unclear-ink/65",
    icon: HelpCircle,
  },
  missing: {
    label: "Missing",
    tone: "missing",
    borderAccent: "border-l-missing-ink/60",
    icon: AlertCircle,
  },
};

interface RequirementCardProps {
  item: RequirementItem;
}

export function RequirementCard({ item }: RequirementCardProps) {
  const meta = REQUIREMENT_STATUS_META[item.status];
  const StatusIcon = meta.icon;

  return (
    <article className="rounded-xl border border-border bg-surface p-4 transition-colors duration-150 hover:border-border-strong sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={meta.tone}>
            <StatusIcon className="h-3 w-3" aria-hidden="true" />
            {meta.label}
          </Badge>
          <span className="text-xs font-medium text-ink-muted">
            {item.category}
          </span>
        </div>
      </div>

      <h3 className="mt-3 text-[15px] font-semibold leading-snug text-ink">
        {item.title}
      </h3>
      <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
        {item.description}
      </p>

      <div
        className={cn(
          "mt-3.5 rounded-r-lg border-l-2 bg-canvas/85 px-3.5 py-2.5",
          meta.borderAccent,
        )}
      >
        <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
          Evidence quote
        </p>
        <div className="flex items-start gap-2">
          <Quote
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-muted"
            aria-hidden="true"
          />
          {item.sourceQuote ? (
            <blockquote className="font-serif text-[14.5px] italic leading-relaxed text-ink">
              &ldquo;{item.sourceQuote}&rdquo;
            </blockquote>
          ) : (
            <p className="text-xs italic text-ink-muted">
              No supporting quote found in the original client request.
            </p>
          )}
        </div>
      </div>

      <p className="mt-3 text-xs leading-relaxed text-ink-muted">
        <span className="font-medium text-ink-secondary">Review note:</span>{" "}
        {item.rationale}
      </p>
    </article>
  );
}
