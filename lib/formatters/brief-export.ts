import type {
  BriefAnalysis,
  ClientQuestion,
  DeliverableItem,
  EditableProjectBrief,
  RequirementItem,
} from "@/lib/schemas/brief";

const PRIORITY_ORDER: Record<ClientQuestion["priority"], number> = {
  high: 0,
  medium: 1,
  low: 2,
};

function formatField(label: string, value: string): string {
  const trimmed = value.trim();
  return `### ${label}\n${trimmed.length > 0 ? trimmed : "_Not specified_"}`;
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
): string {
  const brief = editedBrief ?? analysis.projectBrief;
  return [
    formatBriefAsMarkdown(brief, analysis.deliverables, checkedDeliverableIds),
    formatRequirementsSummary(analysis.requirements),
    formatQuestionsForClient(analysis.clientQuestions),
  ].join("\n\n---\n\n");
}
