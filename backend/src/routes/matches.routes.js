import { Router } from 'express';
import { PERMISSIONS, ROLES } from '../constants/rbac.js';
import {
  getMatch,
  getMatches,
  reviewMatchDecision,
  triggerMatchRecompute,
} from '../controllers/matches.controller.js';
import {
  authenticate,
  requirePermissions,
  requireRoles,
} from '../middleware/auth.middleware.js';
import { validateBody } from '../middleware/validate.js';
import { reviewMatchSchema } from '../validators/matching.validators.js';

const router = Router();

router.use(authenticate);

router.get('/', requirePermissions(PERMISSIONS.MATCHES_READ_OWN), getMatches);

router.post(
  '/recompute',
  requireRoles(ROLES.DEPARTMENT_STAFF, ROLES.SUPER_ADMIN),
  requirePermissions(PERMISSIONS.MATCHES_READ_ALL),
  triggerMatchRecompute
);

router.get('/:id', requirePermissions(PERMISSIONS.MATCHES_READ_OWN), getMatch);

router.patch(
  '/:id/review',
  requireRoles(ROLES.DEPARTMENT_STAFF, ROLES.SUPER_ADMIN),
  requirePermissions(PERMISSIONS.MATCHES_READ_ALL),
  validateBody(reviewMatchSchema),
  reviewMatchDecision
);

export default router;
