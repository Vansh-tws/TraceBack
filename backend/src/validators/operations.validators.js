import { z } from 'zod';

export const submitClaimSchema = z.object({
  matchId: z.string().uuid('Valid matchId is required'),
  claimantStatement: z
    .string()
    .trim()
    .min(10, 'Please provide a brief ownership statement (at least 10 characters)')
    .max(1500),
});

export const createQuestionSchema = z.object({
  question: z.string().trim().min(5, 'Question is too short').max(500),
  expectedHint: z.string().trim().max(300).optional().nullable(),
});

export const submitResponseSchema = z.object({
  questionId: z.string().uuid('Valid questionId is required'),
  answer: z.string().trim().min(1, 'Answer is required').max(1000),
});

export const claimDecisionSchema = z
  .object({
    status: z.enum(['APPROVED', 'REJECTED']),
    decisionNotes: z.string().trim().max(600).optional().nullable(),
    rejectionReason: z.string().trim().max(500).optional().nullable(),
  })
  .refine(
    (data) => data.status !== 'REJECTED' || (data.rejectionReason && data.rejectionReason.length >= 3),
    {
      message: 'A rejection reason is required when rejecting a claim',
      path: ['rejectionReason'],
    }
  );

export const updateCaseSchema = z.object({
  assignedToId: z.string().uuid().optional().nullable(),
  internalNotes: z.string().trim().max(2000).optional().nullable(),
  status: z
    .enum([
      'OPEN',
      'UNDER_VERIFICATION',
      'MULTI_CLAIM_HOLD',
      'APPROVED_FOR_HANDOVER',
      'CLOSED_RETURNED',
      'CLOSED_REJECTED',
    ])
    .optional(),
});

export const custodyTransferSchema = z.object({
  storageLocation: z.string().trim().min(2, 'Storage location is required').max(120),
  toUserId: z.string().uuid().optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const completeHandoverSchema = z.object({
  handoverPin: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Handover PIN must be a 6-digit code'),
  idDocumentVerified: z.literal(true, {
    errorMap: () => ({ message: 'Claimant campus/government ID must be verified before handover' }),
  }),
  idDocumentType: z.string().trim().min(2, 'ID document type is required').max(80),
  idLast4: z
    .string()
    .trim()
    .max(10)
    .refine((v) => !v || /^[A-Za-z0-9*]{2,10}$/.test(v), 'Provide only masked/last-4 ID characters')
    .optional()
    .nullable(),
  handoverNotes: z.string().trim().max(500).optional().nullable(),
});
