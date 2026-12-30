import type {
  BriefAnalysis,
  ClientQuestion,
  DeliverableItem,
  EditableProjectBrief,
  MissingDecision,
  PriorityLevel,
  RequirementItem,
} from "@/lib/schemas/brief";

const PRIORITY_ORDER: Record<PriorityLevel, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

function formatField(
  label: string,
  value: string,
  isEdited?: boolean,
): string {
  const trimmed = value.trim();
  const suffix = isEdited ? " _(edited)_" : "";
  return `### ${label}${suffix}\n${trimmed.length > 0 ? trimmed : "_Not specified_"}`;
}

export function formatBriefAsMarkdown(
  brief: EditableProjectBrief,
  deliverables?: readonly DeliverableItem[],
  checkedDeliverableIds?: ReadonlySet<string>,
  originalBrief?: EditableProjectBrief,
): string {
  const fieldEdited = (key: keyof EditableProjectBrief) =>
    originalBrief ? brief[key] !== originalBrief[key] : false;

  const titleSuffix = fieldEdited("projectTitle") ? " (edited)" : "";
  const sections: string[] = [
    `# ${brief.projectTitle.trim() || "Untitled Project Brief"}${titleSuffix}`,
    formatField("Executive Summary", brief.executiveSummary, fieldEdited("executiveSummary")),
    formatField("Primary Objective", brief.primaryObjective, fieldEdited("primaryObjective")),
    formatField("Target Audience", brief.targetAudience, fieldEdited("targetAudience")),
    formatField("Timeline Notes", brief.timelineNotes, fieldEdited("timelineNotes")),
    formatField("Budget Notes", brief.budgetNotes, fieldEdited("budgetNotes")),
    formatField(
      "Technical Constraints",
      brief.technicalConstraints,
      fieldEdited("technicalConstraints"),
    ),
    formatField("Out of Scope", brief.outOfScope, fieldEdited("outOfScope")),
  ];

  if (deliverables && deliverables.length > 0) {
    const checklistLines = deliverables.map((item) => {
      const checked = checkedDeliverableIds?.has(item.id) ? "x" : " ";
      return `- [${checked}] **${item.title}** (${item.status}) — ${item.description}`;
    });
    sections.push(`### Deliverables Checklist\n${checklistLines.join("\n")}`);
  }

  return sections.join("\n\n");
}

export function formatSingleRequirement(item: RequirementItem): string {
  const statusLabel = item.status.toUpperCase();
  const quoteLine = item.sourceQuote
    ? `Client quote: "${item.sourceQuote}"`
    : "Client quote: None found in original request.";
  return `[${statusLabel}] ${item.title} (${item.category})\n${item.description}\n${quoteLine}\nReview note: ${item.rationale}`;
}

export function formatSingleDeliverable(
  item: DeliverableItem,
  isChecked: boolean,
): string {
  const mark = isChecked ? "x" : " ";
  const quoteLine = item.sourceQuote
    ? `\n  Client quote: "${item.sourceQuote}"`
    : "";
  return `- [${mark}] ${item.title} (${item.category} · ${item.status})\n  ${item.description}${quoteLine}`;
}

export function formatDeliverablesAsMarkdown(
  deliverables: readonly DeliverableItem[],
  checkedIds: ReadonlySet<string>,
): string {
  if (deliverables.length === 0) {
    return "No deliverables listed.";
  }

  return deliverables
    .map((item) => formatSingleDeliverable(item, checkedIds.has(item.id)))
    .join("\n");
}

export function formatSingleDecision(
  decision: MissingDecision,
  userNote?: string,
): string {
  const impactLabel = decision.impact.toUpperCase();
  const lines = [
    `[${impactLabel} IMPACT] ${decision.topic}: ${decision.question}`,
    `Why it matters: ${decision.whyItMatters}`,
  ];
  if (decision.optionsToConsider.length > 0) {
    lines.push(`Options: ${decision.optionsToConsider.join(" | ")}`);
  }
  const trimmedNote = userNote?.trim();
  if (trimmedNote) {
    lines.push(`Your note (user-added): ${trimmedNote}`);
  }
  return lines.join("\n");
}

export function formatDecisionsSummary(
  decisions: readonly MissingDecision[],
  decisionNotes?: Readonly<Record<string, string>>,
): string {
  if (decisions.length === 0) {
    return "No missing decisions flagged.";
  }

  const sorted = [...decisions].sort(
    (a, b) => PRIORITY_ORDER[a.impact] - PRIORITY_ORDER[b.impact],
  );

  return [
    "## Missing Decisions",
    "",
    ...sorted.map((decision, index) => {
      const note = decisionNotes?.[decision.id];
      return `${index + 1}. ${formatSingleDecision(decision, note)}`;
    }),
  ].join("\n\n");
}

export function formatQuestionsForClient(
  questions: readonly ClientQuestion[],
): string {
  if (questions.length === 0) {
    return "No client questions generated.";
  }

  const sorted = [...questions].sort(
    (a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority],
  );

  const lines = sorted.map((item, index) => {
    const priorityLabel = item.priority.toUpperCase();
    return `${index + 1}. [${priorityLabel}] ${item.question}\n   Context: ${item.context}`;
  });

  return ["Questions to clarify before kickoff:", "", ...lines].join("\n");
}

export function formatRequirementsSummary(
  requirements: readonly RequirementItem[],
): string {
  const groups: Record<RequirementItem["status"], RequirementItem[]> = {
    confirmed: [],
    unclear: [],
    missing: [],
  };

  for (const item of requirements) {
    groups[item.status].push(item);
  }

  const renderGroup = (
    heading: string,
    items: readonly RequirementItem[],
  ): string => {
    if (items.length === 0) {
      return `## ${heading}\n_None_`;
    }
    const body = items
      .map((item) => {
        const quote = item.sourceQuote
          ? `\n  > "${item.sourceQuote}"`
          : "\n  > _No direct quote provided._";
        return `- **${item.title}** (${item.category}): ${item.description}${quote}`;
      })
      .join("\n");
    return `## ${heading}\n${body}`;
  };

  return [
    renderGroup("Confirmed Requirements", groups.confirmed),
    renderGroup("Unclear Requirements", groups.unclear),
    renderGroup("Missing Requirements", groups.missing),
  ].join("\n\n");
}

export function formatFullAnalysisAsMarkdown(
  analysis: BriefAnalysis,
  editedBrief?: EditableProjectBrief,
  checkedDeliverableIds?: ReadonlySet<string>,
  decisionNotes?: Readonly<Record<string, string>>,
): string {
  const brief = editedBrief ?? analysis.projectBrief;
  return [
    formatBriefAsMarkdown(
      brief,
      analysis.deliverables,
      checkedDeliverableIds,
      analysis.projectBrief,
    ),
    formatRequirementsSummary(analysis.requirements),
    formatDecisionsSummary(analysis.missingDecisions, decisionNotes),
    formatQuestionsForClient(analysis.clientQuestions),
  ].join("\n\n---\n\n");
}
