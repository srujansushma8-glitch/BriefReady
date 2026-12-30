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

function formatField(label: string, value: string): string {
  const trimmed = value.trim();
  return `### ${label}\n${trimmed.length > 0 ? trimmed : "_Not specified in the client request._"}`;
}

export function formatBriefAsMarkdown(
  brief: EditableProjectBrief,
  deliverables?: readonly DeliverableItem[],
  checkedDeliverableIds?: ReadonlySet<string>,
): string {
  const sections: string[] = [
    `# ${brief.projectTitle.trim() || "Untitled Project Brief"}`,
    formatField("Executive Summary", brief.executiveSummary),
    formatField("Primary Objective", brief.primaryObjective),
    formatField("Target Audience", brief.targetAudience),
    formatField("Timeline Notes", brief.timelineNotes),
    formatField("Budget Notes", brief.budgetNotes),
    formatField("Technical Constraints", brief.technicalConstraints),
    formatField("Out of Scope", brief.outOfScope),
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

export function formatDeliverablesAsMarkdown(
  deliverables: readonly DeliverableItem[],
  checkedIds: ReadonlySet<string>,
): string {
  if (deliverables.length === 0) {
    return "No deliverables listed.";
  }

  return deliverables
    .map((item) => {
      const mark = checkedIds.has(item.id) ? "x" : " ";
      return `- [${mark}] ${item.title} (${item.category} · ${item.status})\n  ${item.description}`;
    })
    .join("\n");
}

export function formatMissingDecisionsAsMarkdown(
  decisions: readonly MissingDecision[],
): string {
  if (decisions.length === 0) {
    return "No missing decisions flagged.";
  }

  const sorted = [...decisions].sort(
    (a, b) => PRIORITY_ORDER[a.impact] - PRIORITY_ORDER[b.impact],
  );

  const lines = sorted.map((item, index) => {
    const impact = item.impact.toUpperCase();
    const options =
      item.optionsToConsider.length > 0
        ? `\n   Options: ${item.optionsToConsider.join(" | ")}`
        : "";
    return `${index + 1}. [${impact}] ${item.topic}: ${item.question}\n   Why it matters: ${item.whyItMatters}${options}`;
  });

  return ["Missing decisions to clarify (not confirmed requirements):", "", ...lines].join("\n");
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

function renderRequirementGroupItems(
  items: readonly RequirementItem[],
): string {
  if (items.length === 0) {
    return "_None_";
  }

  return items
    .map((item) => {
      const quote = item.sourceQuote
        ? `\n  > "${item.sourceQuote}"`
        : "\n  > _No direct quote provided._";
      return `- **${item.title}** (${item.category}): ${item.description}${quote}`;
    })
    .join("\n");
}

export function formatConfirmedRequirements(
  requirements: readonly RequirementItem[],
): string {
  const confirmed = requirements.filter((item) => item.status === "confirmed");
  return `## Confirmed Requirements\n${renderRequirementGroupItems(confirmed)}`;
}

export function formatRequirementsSummary(
  requirements: readonly RequirementItem[],
): string {
  const confirmed = requirements.filter((item) => item.status === "confirmed");
  const unclear = requirements.filter((item) => item.status === "unclear");
  const missing = requirements.filter((item) => item.status === "missing");

  return [
    `## Confirmed Requirements\n${renderRequirementGroupItems(confirmed)}`,
    `## Unclear Requirements\n${renderRequirementGroupItems(unclear)}`,
    `## Missing Requirements\n${renderRequirementGroupItems(missing)}`,
  ].join("\n\n");
}

function formatNumberedTextSection(
  number: number,
  title: string,
  value: string,
): string {
  const trimmed = value.trim();
  return `## ${number}. ${title}\n${trimmed.length > 0 ? trimmed : "_Not specified in the client request._"}`;
}

/**
 * Formats the complete 12-section BriefReady project brief as Markdown.
 * Never fills unspecified sections with invented information.
 */
export function formatFullAnalysisAsMarkdown(
  analysis: BriefAnalysis,
  editedBrief?: EditableProjectBrief,
  checkedDeliverableIds?: ReadonlySet<string>,
): string {
  const brief = editedBrief ?? analysis.projectBrief;
  const confirmed = analysis.requirements.filter((r) => r.status === "confirmed");
  const unclear = analysis.requirements.filter((r) => r.status === "unclear");
  const checkedSet = checkedDeliverableIds ?? new Set<string>();

  const deliverablesBody =
    analysis.deliverables.length > 0
      ? formatDeliverablesAsMarkdown(analysis.deliverables, checkedSet)
      : "_No deliverables listed._";

  const sortedDecisions = [...analysis.missingDecisions].sort(
    (a, b) => PRIORITY_ORDER[a.impact] - PRIORITY_ORDER[b.impact],
  );
  const decisionsBody =
    sortedDecisions.length > 0
      ? sortedDecisions
          .map((item, idx) => {
            const options =
              item.optionsToConsider.length > 0
                ? `\n   Options: ${item.optionsToConsider.join(" | ")}`
                : "";
            return `${idx + 1}. [${item.impact.toUpperCase()}] **${item.topic}:** ${item.question}\n   Why it matters: ${item.whyItMatters}${options}`;
          })
          .join("\n")
      : "_No missing decisions flagged._";

  const sortedQuestions = [...analysis.clientQuestions].sort(
    (a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority],
  );
  const questionsBody =
    sortedQuestions.length > 0
      ? sortedQuestions
          .map(
            (item, idx) =>
              `${idx + 1}. [${item.priority.toUpperCase()}] ${item.question}\n   Context: ${item.context}`,
          )
          .join("\n")
      : "_No client questions generated._";

  return [
    `# ${brief.projectTitle.trim() || "Untitled Project Brief"}`,
    formatNumberedTextSection(1, "Executive Summary", brief.executiveSummary),
    formatNumberedTextSection(2, "Primary Objective", brief.primaryObjective),
    formatNumberedTextSection(3, "Target Audience", brief.targetAudience),
    `## 4. Confirmed Requirements\n${renderRequirementGroupItems(confirmed)}`,
    `## 5. Unclear Requirements\n${renderRequirementGroupItems(unclear)}`,
    `## 6. Missing Decisions\n${decisionsBody}`,
    formatNumberedTextSection(7, "Timeline Notes", brief.timelineNotes),
    formatNumberedTextSection(8, "Budget Notes", brief.budgetNotes),
    formatNumberedTextSection(9, "Technical Constraints", brief.technicalConstraints),
    `## 10. Proposed Deliverables\n${deliverablesBody}`,
    formatNumberedTextSection(11, "Out of Scope", brief.outOfScope),
    `## 12. Client Clarification Questions\n${questionsBody}`,
  ].join("\n\n");
}
