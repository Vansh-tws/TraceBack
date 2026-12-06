import { z } from 'zod';

export const reviewMatchSchema = z.object({
  status: z.enum(['AUTHORIZED_LEAD', 'DISMISSED']),
  reviewNotes: z.string().trim().max(500).optional().nullable(),
});
