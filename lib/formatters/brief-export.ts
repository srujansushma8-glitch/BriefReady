import type {
  AppliedReplyUpdate,
  BriefAnalysis,
  ClientQuestion,
  DeliverableItem,
  EditableProjectBrief,
  MissingDecision,
  PriorityLevel,
  RequirementItem,
} from "@/lib/schemas/brief";
import {
  BLOCKING_PRIORITY_META,
  getBlockingPriority,
} from "@/lib/utils/priorities";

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
  return `### ${label}${suffix}\n${trimmed.length > 0 ? trimmed : "_Not specified in the client request._"}`;
}

export function formatBriefAsMarkdown(
  brief: EditableProjectBrief,
  deliverables?: readonly DeliverableItem[],
  checkedDeliverableIds?: ReadonlySet<string>,
  originalBrief?: EditableProjectBrief,
  approvedReplyUpdates?: readonly AppliedReplyUpdate[],
): string {
  const fieldEdited = (key: keyof EditableProjectBrief) =>
    originalBrief ? brief[key] !== originalBrief[key] : false;

  const titleSuffix = fieldEdited("projectTitle") ? " (edited)" : "";
  const sections: string[] = [
    `# ${brief.projectTitle.trim() || "Untitled Project Brief"}${titleSuffix}`,
    formatField(
      "Executive Summary",
      brief.executiveSummary,
      fieldEdited("executiveSummary"),
    ),
    formatField(
      "Primary Objective",
      brief.primaryObjective,
      fieldEdited("primaryObjective"),
    ),
    formatField(
      "Target Audience",
      brief.targetAudience,
      fieldEdited("targetAudience"),
    ),
    formatField(
      "Timeline Notes",
      brief.timelineNotes,
      fieldEdited("timelineNotes"),
    ),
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

  if (approvedReplyUpdates && approvedReplyUpdates.length > 0) {
    sections.push(formatApprovedReplyUpdatesSection(approvedReplyUpdates));
  }

  return sections.join("\n\n");
}

function formatApprovedReplyUpdatesSection(
  updates: readonly AppliedReplyUpdate[],
): string {
  const lines = updates.map((u, idx) => {
    const replyQuote = u.replyQuote
      ? `\n  Reply evidence: "${u.replyQuote}"`
      : "\n  Reply evidence: _None verified._";
    const originalQuote = u.originalQuote
      ? `\n  Original request evidence: "${u.originalQuote}"`
      : "";
    const conflict = u.conflictWarning
      ? `\n  Conflict note: ${u.conflictWarning}`
      : "";
    return `${idx + 1}. **${u.title}** (${u.kind} · field: \`${u.targetField}\` · status: ${u.status} · approved by user)${originalQuote}${replyQuote}${conflict}`;
  });
  return `### Approved Client-Reply Updates\n${lines.join("\n")}`;
}

export function formatSingleRequirement(
  item: RequirementItem,
  originalStatus?: RequirementItem["status"],
): string {
  const statusLabel = item.status.toUpperCase();
  const editedSuffix =
    originalStatus && originalStatus !== item.status
      ? ` (edited by you — originally ${originalStatus.toUpperCase()})`
      : "";
  const quoteLine = item.sourceQuote
    ? `Client quote: "${item.sourceQuote}"`
    : "Client quote: None found in original request.";
  return `[${statusLabel}]${editedSuffix} ${item.title} (${item.category})\n${item.description}\n${quoteLine}\nReview note: ${item.rationale}`;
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

export function formatMissingDecisionsAsMarkdown(
  decisions: readonly MissingDecision[],
  decisionNotes?: Readonly<Record<string, string>>,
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
    const trimmedNote = decisionNotes?.[item.id]?.trim();
    const noteLine = trimmedNote
      ? `\n   Your note (user-added): ${trimmedNote}`
      : "";
    return `${index + 1}. [${impact}] ${item.topic}: ${item.question}\n   Why it matters: ${item.whyItMatters}${options}${noteLine}`;
  });

  return [
    "Missing decisions to clarify (not confirmed requirements):",
    "",
    ...lines,
  ].join("\n");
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
    "_Clarification suggestions ordered by impact — not confirmed requirements._",
    ...sorted.map((decision, index) => {
      const note = decisionNotes?.[decision.id];
      return `${index + 1}. ${formatSingleDecision(decision, note)}`;
    }),
  ].join("\n\n");
}

export function formatQuestionsForClient(
  questions: readonly ClientQuestion[],
  resolvedIds?: ReadonlySet<string>,
): string {
  if (questions.length === 0) {
    return "No client questions generated.";
  }

  const annotated = questions
    .map((item) => ({
      item,
      tier: getBlockingPriority(item),
    }))
    .sort((a, b) => {
      const tierDiff =
        BLOCKING_PRIORITY_META[a.tier].order -
        BLOCKING_PRIORITY_META[b.tier].order;
      if (tierDiff !== 0) return tierDiff;
      return PRIORITY_ORDER[a.item.priority] - PRIORITY_ORDER[b.item.priority];
    });

  const lines = annotated.map(({ item, tier }, index) => {
    const meta = BLOCKING_PRIORITY_META[tier];
    const resolvedSuffix = resolvedIds?.has(item.id) ? " (RESOLVED)" : "";
    return `${index + 1}. [${tier} · ${meta.shortLabel}] [${item.priority.toUpperCase()}]${resolvedSuffix} ${item.question}\n   Context: ${item.context}`;
  });

  return ["Questions to clarify before kickoff:", "", ...lines].join("\n");
}

function renderRequirementGroupItems(
  items: readonly RequirementItem[],
  originalStatusById?: Readonly<Record<string, RequirementItem["status"]>>,
): string {
  if (items.length === 0) {
    return "_None_";
  }

  return items
    .map((item) => {
      const originalStatus = originalStatusById?.[item.id];
      const editedNote =
        originalStatus && originalStatus !== item.status
          ? ` _(edited by you — originally ${originalStatus})_`
          : "";
      const quote = item.sourceQuote
        ? `\n  > "${item.sourceQuote}"`
        : "\n  > _No direct quote provided._";
      return `- **${item.title}** (${item.category})${editedNote}: ${item.description}${quote}`;
    })
    .join("\n");
}

export function formatConfirmedRequirements(
  requirements: readonly RequirementItem[],
  originalStatusById?: Readonly<Record<string, RequirementItem["status"]>>,
): string {
  const confirmed = requirements.filter((item) => item.status === "confirmed");
  return `## Confirmed Requirements\n${renderRequirementGroupItems(confirmed, originalStatusById)}`;
}

export function formatRequirementsSummary(
  requirements: readonly RequirementItem[],
  originalStatusById?: Readonly<Record<string, RequirementItem["status"]>>,
): string {
  const confirmed = requirements.filter((item) => item.status === "confirmed");
  const unclear = requirements.filter((item) => item.status === "unclear");
  const missing = requirements.filter((item) => item.status === "missing");

  return [
    `## Confirmed Requirements\n${renderRequirementGroupItems(confirmed, originalStatusById)}`,
    `## Unclear Requirements\n${renderRequirementGroupItems(unclear, originalStatusById)}`,
    `## Missing Requirements\n${renderRequirementGroupItems(missing, originalStatusById)}`,
  ].join("\n\n");
}

function formatNumberedTextSection(
  number: number,
  title: string,
  value: string,
  isEdited?: boolean,
): string {
  const trimmed = value.trim();
  const suffix = isEdited ? " _(edited)_" : "";
  return `## ${number}. ${title}${suffix}\n${trimmed.length > 0 ? trimmed : "_Not specified in the client request._"}`;
}

/**
 * Formats the complete 12-section BriefReady project brief as Markdown.
 * Never fills unspecified sections with invented information.
 */
export function formatFullAnalysisAsMarkdown(
  analysis: BriefAnalysis,
  editedBrief?: EditableProjectBrief,
  checkedDeliverableIds?: ReadonlySet<string>,
  decisionNotes?: Readonly<Record<string, string>>,
  resolvedQuestionIds?: ReadonlySet<string>,
  approvedReplyUpdates?: readonly AppliedReplyUpdate[],
  originalStatusById?: Readonly<Record<string, RequirementItem["status"]>>,
): string {
  const brief = editedBrief ?? analysis.projectBrief;
  const fieldEdited = (key: keyof EditableProjectBrief) =>
    editedBrief ? editedBrief[key] !== analysis.projectBrief[key] : false;

  const confirmed = analysis.requirements.filter((r) => r.status === "confirmed");
  const unclear = analysis.requirements.filter((r) => r.status === "unclear");
  const missing = analysis.requirements.filter((r) => r.status === "missing");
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
            const trimmedNote = decisionNotes?.[item.id]?.trim();
            const noteLine = trimmedNote
              ? `\n   Your note (user-added): ${trimmedNote}`
              : "";
            return `${idx + 1}. [${item.impact.toUpperCase()}] **${item.topic}:** ${item.question}\n   Why it matters: ${item.whyItMatters}${options}${noteLine}`;
          })
          .join("\n")
      : "_No missing decisions flagged._";

  const sortedQuestions = [...analysis.clientQuestions]
    .map((item) => ({ item, tier: getBlockingPriority(item) }))
    .sort((a, b) => {
      const tierDiff =
        BLOCKING_PRIORITY_META[a.tier].order -
        BLOCKING_PRIORITY_META[b.tier].order;
      if (tierDiff !== 0) return tierDiff;
      return PRIORITY_ORDER[a.item.priority] - PRIORITY_ORDER[b.item.priority];
    });
  const questionsBody =
    sortedQuestions.length > 0
      ? sortedQuestions
          .map(({ item, tier }, idx) => {
            const resolvedTag = resolvedQuestionIds?.has(item.id)
              ? " (RESOLVED)"
              : "";
            return `${idx + 1}. [${tier} · ${BLOCKING_PRIORITY_META[tier].shortLabel}] [${item.priority.toUpperCase()}]${resolvedTag} ${item.question}\n   Context: ${item.context}`;
          })
          .join("\n")
      : "_No client questions generated._";

  const titleSuffix = fieldEdited("projectTitle") ? " (edited)" : "";

  const reportSections = [
    `# ${brief.projectTitle.trim() || "Untitled Project Brief"}${titleSuffix}`,
    formatNumberedTextSection(
      1,
      "Executive Summary",
      brief.executiveSummary,
      fieldEdited("executiveSummary"),
    ),
    formatNumberedTextSection(
      2,
      "Primary Objective",
      brief.primaryObjective,
      fieldEdited("primaryObjective"),
    ),
    formatNumberedTextSection(
      3,
      "Target Audience",
      brief.targetAudience,
      fieldEdited("targetAudience"),
    ),
    `## 4. Confirmed Requirements\n${renderRequirementGroupItems(confirmed, originalStatusById)}`,
    `## 5. Unclear Requirements\n${renderRequirementGroupItems(unclear, originalStatusById)}`,
    `## Missing Requirements\n${renderRequirementGroupItems(missing, originalStatusById)}`,
    `## 6. Missing Decisions\n${decisionsBody}`,
    formatNumberedTextSection(
      7,
      "Timeline Notes",
      brief.timelineNotes,
      fieldEdited("timelineNotes"),
    ),
    formatNumberedTextSection(
      8,
      "Budget Notes",
      brief.budgetNotes,
      fieldEdited("budgetNotes"),
    ),
    formatNumberedTextSection(
      9,
      "Technical Constraints",
      brief.technicalConstraints,
      fieldEdited("technicalConstraints"),
    ),
    `## 10. Proposed Deliverables\n${deliverablesBody}`,
    formatNumberedTextSection(
      11,
      "Out of Scope",
      brief.outOfScope,
      fieldEdited("outOfScope"),
    ),
    `## 12. Client Clarification Questions\n${questionsBody}`,
  ];

  if (approvedReplyUpdates && approvedReplyUpdates.length > 0) {
    reportSections.push(
      `## 13. Approved Client-Reply Updates\n${formatApprovedReplyUpdatesSection(approvedReplyUpdates).replace(/^### Approved Client-Reply Updates\n/, "")}`,
    );
  }

  return reportSections.join("\n\n");
}
