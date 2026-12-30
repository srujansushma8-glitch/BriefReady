import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  FileEdit,
  HelpCircle,
  ListChecks,
  MessageSquareQuote,
  Scale,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

const WORKFLOW_CARDS = [
  {
    icon: CheckCircle2,
    title: "Confirmed requirements",
    description:
      "Explicitly stated scope backed directly by verbatim excerpts from the client.",
    toneClass: "text-confirmed-ink bg-confirmed-bg border-confirmed-border",
  },
  {
    icon: HelpCircle,
    title: "Unclear statements",
    description:
      "Vague, ambiguous, or open-ended wording flagged with supporting quotes.",
    toneClass: "text-unclear-ink bg-unclear-bg border-unclear-border",
  },
  {
    icon: AlertCircle,
    title: "Missing details",
    description:
      "Critical delivery, technical, or commercial information absent from the text.",
    toneClass: "text-missing-ink bg-missing-bg border-missing-border",
  },
] as const;

const OUTPUT_MODULES = [
  {
    icon: FileEdit,
    label: "Editable project brief",
    note: "Refine summary, objectives, constraints, and out-of-scope notes with live preview.",
  },
  {
    icon: ListChecks,
    label: "Deliverables checklist",
    note: "Review and check off tangible outputs before committing to estimates.",
  },
  {
    icon: Scale,
    label: "Missing decisions",
    note: "Surface unresolved trade-offs ranked by impact with space for your notes.",
  },
  {
    icon: MessageSquareQuote,
    label: "Prioritised client questions",
    note: "Copy individual items or the entire follow-up list in one click.",
  },
] as const;

export function EmptyState() {
  return (
    <section
      aria-labelledby="empty-state-heading"
      className="paper-card animate-panel-enter flex flex-col justify-between rounded-2xl p-6 sm:p-8"
    >
      <div className="space-y-6">
        <div className="space-y-2 border-b border-border pb-6">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="accent">
              <ClipboardCheck className="h-3 w-3" aria-hidden="true" />
              Ready for review
            </Badge>
            <Badge tone="neutral">No analysis generated yet</Badge>
          </div>
          <h2
            id="empty-state-heading"
            className="pt-1 font-serif text-2xl font-medium tracking-[-0.02em] text-ink sm:text-[1.7rem]"
          >
            Your structured brief will appear here
          </h2>
          <p className="max-w-xl text-sm leading-relaxed text-ink-secondary">
            BriefReady never fabricates placeholder results. Once the analysis
            backend is connected, submitting a client request populates every
            evidence-backed section below.
          </p>
        </div>

        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted">
            Requirement triage
          </h3>
          <div className="grid gap-3 sm:grid-cols-3">
            {WORKFLOW_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="rounded-xl border border-border bg-canvas/60 p-4"
                >
                  <span
                    className={`mb-3 inline-flex h-7 w-7 items-center justify-center rounded-md border ${card.toneClass}`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <h4 className="text-sm font-medium text-ink">
                    {card.title}
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                    {card.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted">
            Included brief outputs
          </h3>
          <ul className="grid gap-2.5 sm:grid-cols-2">
            {OUTPUT_MODULES.map((mod) => {
              const Icon = mod.icon;
              return (
                <li
                  key={mod.label}
                  className="flex items-start gap-3 rounded-xl border border-dashed border-border-strong/80 bg-surface-subtle/50 px-3.5 py-3"
                >
                  <Icon
                    className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-sm font-medium text-ink">{mod.label}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
                      {mod.note}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <p className="mt-6 border-t border-border pt-4 text-xs leading-relaxed text-ink-muted">
        Schema contract defined in{" "}
        <code className="rounded bg-surface-subtle px-1.5 py-0.5 font-mono text-[11px] text-ink-secondary">
          lib/schemas/brief.ts
        </code>{" "}
        and wired to{" "}
        <code className="rounded bg-surface-subtle px-1.5 py-0.5 font-mono text-[11px] text-ink-secondary">
          POST /api/analyse
        </code>
        .
      </p>
    </section>
  );
}
