import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import { PERMISSIONS, ROLES } from '../constants/rbac.js';
import {
  createClaim,
  createVerificationQuestion,
  createVerificationResponse,
  decideOnClaim,
  getClaim,
  getClaims,
} from '../controllers/claims.controller.js';
import {
  authenticate,
  requirePermissions,
  requireRoles,
} from '../middleware/auth.middleware.js';
import { validateBody } from '../middleware/validate.js';
import {
  claimDecisionSchema,
  createQuestionSchema,
  submitClaimSchema,
  submitResponseSchema,
} from '../validators/operations.validators.js';

const claimRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.NODE_ENV === 'test' ? 100 : 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many claim submissions. Please wait before submitting another claim.',
  },
});

const router = Router();

router.use(authenticate);

router.get('/', getClaims);

router.post(
  '/',
  claimRateLimiter,
  requirePermissions(PERMISSIONS.CLAIMS_CREATE),
  validateBody(submitClaimSchema),
  createClaim
);

router.get('/:id', getClaim);

router.post(
  '/:id/questions',
  requireRoles(ROLES.DEPARTMENT_STAFF, ROLES.SUPER_ADMIN),
  requirePermissions(PERMISSIONS.CLAIMS_VERIFY),
  validateBody(createQuestionSchema),
  createVerificationQuestion
);

router.post(
  '/:id/responses',
  requirePermissions(PERMISSIONS.CLAIMS_CREATE),
  validateBody(submitResponseSchema),
  createVerificationResponse
);

router.patch(
  '/:id/decision',
  requireRoles(ROLES.DEPARTMENT_STAFF, ROLES.SUPER_ADMIN),
  requirePermissions(PERMISSIONS.CLAIMS_VERIFY),
  validateBody(claimDecisionSchema),
  decideOnClaim
);

export default router;
