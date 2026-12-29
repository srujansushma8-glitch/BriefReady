import { z } from "zod";

export const MIN_REQUEST_LENGTH = 20;
export const MAX_REQUEST_LENGTH = 20_000;

export const requirementStatusSchema = z.enum([
  "confirmed",
  "unclear",
  "missing",
]);

export type RequirementStatus = z.infer<typeof requirementStatusSchema>;

export const priorityLevelSchema = z.enum(["high", "medium", "low"]);

export type PriorityLevel = z.infer<typeof priorityLevelSchema>;

export const requirementItemSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  category: z.string().min(1),
  status: requirementStatusSchema,
  /**
   * Verbatim excerpt from the original client request supporting this item.
   * Should be null when status is "missing" or no direct excerpt exists.
   */
  sourceQuote: z.string().nullable(),
  /**
   * Explanation of why the statement is confirmed, vague, or missing.
   */
  rationale: z.string().min(1),
});

export type RequirementItem = z.infer<typeof requirementItemSchema>;

export const deliverableItemSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  category: z.string().min(1),
  status: requirementStatusSchema,
  sourceQuote: z.string().nullable(),
});

export type DeliverableItem = z.infer<typeof deliverableItemSchema>;

export const missingDecisionSchema = z.object({
  id: z.string().min(1),
  topic: z.string().min(1),
  question: z.string().min(1),
  whyItMatters: z.string().min(1),
  impact: priorityLevelSchema,
  optionsToConsider: z.array(z.string().min(1)),
});

export type MissingDecision = z.infer<typeof missingDecisionSchema>;

export const clientQuestionSchema = z.object({
  id: z.string().min(1),
  question: z.string().min(1),
  priority: priorityLevelSchema,
  context: z.string().min(1),
  relatedTopic: z.string().min(1),
});

export type ClientQuestion = z.infer<typeof clientQuestionSchema>;

export const editableProjectBriefSchema = z.object({
  projectTitle: z.string().min(1),
  executiveSummary: z.string().min(1),
  primaryObjective: z.string().min(1),
  targetAudience: z.string(),
  timelineNotes: z.string(),
  budgetNotes: z.string(),
  technicalConstraints: z.string(),
  outOfScope: z.string(),
});

export type EditableProjectBrief = z.infer<typeof editableProjectBriefSchema>;

export const briefAnalysisSchema = z.object({
  projectBrief: editableProjectBriefSchema,
  requirements: z.array(requirementItemSchema),
  deliverables: z.array(deliverableItemSchema),
  missingDecisions: z.array(missingDecisionSchema),
  clientQuestions: z.array(clientQuestionSchema),
});

export type BriefAnalysis = z.infer<typeof briefAnalysisSchema>;

export const analyseRequestSchema = z.object({
  clientRequest: z
    .string()
    .trim()
    .min(
      MIN_REQUEST_LENGTH,
      `Please enter at least ${MIN_REQUEST_LENGTH} characters describing the client request.`,
    )
    .max(
      MAX_REQUEST_LENGTH,
      `Client request must be ${MAX_REQUEST_LENGTH.toLocaleString()} characters or fewer.`,
    ),
});

export type AnalyseRequestPayload = z.infer<typeof analyseRequestSchema>;

export const apiErrorCodeSchema = z.enum([
  "VALIDATION_ERROR",
  "BACKEND_NOT_CONNECTED",
  "INVALID_RESPONSE",
  "NETWORK_ERROR",
  "SERVER_ERROR",
]);

export type ApiErrorCode = z.infer<typeof apiErrorCodeSchema>;

export const apiErrorResponseSchema = z.object({
  error: z.string().min(1),
  code: apiErrorCodeSchema,
  details: z.string().optional(),
});

export type ApiErrorResponse = z.infer<typeof apiErrorResponseSchema>;

export interface RequirementCounts {
  confirmed: number;
  unclear: number;
  missing: number;
  total: number;
}

export function getRequirementCounts(
  requirements: readonly RequirementItem[],
): RequirementCounts {
  let confirmed = 0;
  let unclear = 0;
  let missing = 0;

  for (const item of requirements) {
    if (item.status === "confirmed") confirmed += 1;
    else if (item.status === "unclear") unclear += 1;
    else missing += 1;
  }

  return {
    confirmed,
    unclear,
    missing,
    total: requirements.length,
  };
}
