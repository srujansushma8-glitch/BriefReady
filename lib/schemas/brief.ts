import { z } from "zod";

export const MIN_REQUEST_LENGTH = 5;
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

/* -------------------------------------------------------------------------- */
/* Client-Reply Analysis Schemas (Round 2 · Improvement 3)                    */
/* Additive only — existing POST /api/analyse contract stays unchanged.       */
/* -------------------------------------------------------------------------- */

export const MAX_REPLY_LENGTH = 15_000;

export const replyProposalKindSchema = z.enum([
  "clarification",
  "change",
  "new_requirement",
  "contradiction",
]);

export type ReplyProposalKind = z.infer<typeof replyProposalKindSchema>;

export const replyBriefFieldSchema = z.enum([
  "projectTitle",
  "executiveSummary",
  "primaryObjective",
  "targetAudience",
  "timelineNotes",
  "budgetNotes",
  "technicalConstraints",
  "outOfScope",
]);

export type ReplyBriefField = z.infer<typeof replyBriefFieldSchema>;

export const replyProposalDecisionSchema = z.enum([
  "pending",
  "approved",
  "rejected",
]);

export type ReplyProposalDecision = z.infer<typeof replyProposalDecisionSchema>;

export const replyProposalSchema = z.object({
  id: z.string().min(1),
  kind: replyProposalKindSchema,
  title: z.string().min(1),
  targetField: replyBriefFieldSchema,
  currentValue: z.string(),
  proposedValue: z.string().min(1),
  /**
   * Verified status derived from reply evidence checks.
   * No proposal may remain "confirmed" without an exact verified `replyQuote`.
   */
  status: requirementStatusSchema,
  /** Verbatim quote from the client reply (null if rejected/absent). */
  replyQuote: z.string().nullable(),
  /** Character offset inside `clientReply` computed server-side by code. */
  replyQuoteStart: z.number().int().nonnegative().nullable().optional(),
  replyQuoteEnd: z.number().int().nonnegative().nullable().optional(),
  /** Optional verbatim quote from the original request (clearly separated). */
  originalQuote: z.string().nullable(),
  rationale: z.string().min(1),
  /** Populated when the client reply conflicts with the original request or brief. */
  conflictWarning: z.string().nullable(),
});

export type ReplyProposal = z.infer<typeof replyProposalSchema>;

export const analyseReplyRequestSchema = z.object({
  originalRequest: z
    .string()
    .trim()
    .min(
      MIN_REQUEST_LENGTH,
      `Original request must be at least ${MIN_REQUEST_LENGTH} characters.`,
    )
    .max(
      MAX_REQUEST_LENGTH,
      `Original request must be ${MAX_REQUEST_LENGTH.toLocaleString()} characters or fewer.`,
    ),
  currentBrief: editableProjectBriefSchema,
  clientReply: z
    .string()
    .trim()
    .min(
      MIN_REQUEST_LENGTH,
      `Please enter at least ${MIN_REQUEST_LENGTH} characters from the client reply.`,
    )
    .max(
      MAX_REPLY_LENGTH,
      `Client reply must be ${MAX_REPLY_LENGTH.toLocaleString()} characters or fewer.`,
    ),
  unresolvedQuestions: z.array(z.string().min(1)).max(50).optional(),
});

export type AnalyseReplyRequestPayload = z.infer<
  typeof analyseReplyRequestSchema
>;

export const replyAnalysisResponseSchema = z.object({
  summary: z.string().min(1),
  proposals: z.array(replyProposalSchema),
  remainingOpenQuestions: z.array(z.string().min(1)),
  contradictionCount: z.number().int().nonnegative(),
});

export type ReplyAnalysisResponse = z.infer<typeof replyAnalysisResponseSchema>;

export interface AppliedReplyUpdate {
  proposalId: string;
  title: string;
  kind: ReplyProposalKind;
  targetField: ReplyBriefField;
  previousValue: string;
  appliedValue: string;
  status: RequirementStatus;
  replyQuote: string | null;
  originalQuote: string | null;
  conflictWarning: string | null;
  autoResolvedQuestionIds?: string[];
}
