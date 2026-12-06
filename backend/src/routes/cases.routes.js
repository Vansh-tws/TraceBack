import { Router } from 'express';
import { PERMISSIONS, ROLES } from '../constants/rbac.js';
import { getCase, getCases, patchCase } from '../controllers/cases.controller.js';
import {
  authenticate,
  requirePermissions,
  requireRoles,
} from '../middleware/auth.middleware.js';
import { validateBody } from '../middleware/validate.js';
import { updateCaseSchema } from '../validators/operations.validators.js';

const router = Router();

router.use(
  authenticate,
  requireRoles(ROLES.DEPARTMENT_STAFF, ROLES.SUPER_ADMIN),
  requirePermissions(PERMISSIONS.CUSTODY_MANAGE)
);

router.get('/', getCases);
router.get('/:id', getCase);
router.patch('/:id', validateBody(updateCaseSchema), patchCase);

export default router;
