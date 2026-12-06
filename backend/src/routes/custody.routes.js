import { Router } from 'express';
import { PERMISSIONS, ROLES } from '../constants/rbac.js';
import { getFoundItemCustody, transferCustody } from '../controllers/cases.controller.js';
import {
  authenticate,
  requirePermissions,
  requireRoles,
} from '../middleware/auth.middleware.js';
import { validateBody } from '../middleware/validate.js';
import { custodyTransferSchema } from '../validators/operations.validators.js';

const router = Router();

router.use(
  authenticate,
  requireRoles(ROLES.DEPARTMENT_STAFF, ROLES.SUPER_ADMIN),
  requirePermissions(PERMISSIONS.CUSTODY_MANAGE)
);

router.get('/:foundItemId', getFoundItemCustody);
router.post('/:foundItemId/transfer', validateBody(custodyTransferSchema), transferCustody);

export default router;
