import { Router } from 'express';
import { PERMISSIONS, ROLES } from '../constants/rbac.js';
import {
  acknowledgeFoundItem,
  changeFoundItemStatus,
  createFoundItem,
  getFoundInventory,
  getFoundItem,
  getFoundItemTag,
  getMyFoundItems,
} from '../controllers/foundItems.controller.js';
import {
  authenticate,
  requirePermissions,
  requireRoles,
} from '../middleware/auth.middleware.js';
import { uploadItemImages } from '../middleware/upload.middleware.js';
import { validateBody } from '../middleware/validate.js';
import {
  acknowledgeFoundItemSchema,
  createFoundItemSchema,
  updateFoundItemStatusSchema,
} from '../validators/items.validators.js';

const router = Router();

router.use(authenticate);

// Finder's / Security Guard's own submissions only
router.get('/', requirePermissions(PERMISSIONS.FOUND_READ_OWN), getMyFoundItems);

// Restricted full inventory (Department Staff & Super Admin ONLY)
router.get(
  '/inventory',
  requireRoles(ROLES.DEPARTMENT_STAFF, ROLES.SUPER_ADMIN),
  requirePermissions(PERMISSIONS.FOUND_READ_INVENTORY),
  getFoundInventory
);

router.post(
  '/',
  requirePermissions(PERMISSIONS.FOUND_CREATE),
  uploadItemImages,
  validateBody(createFoundItemSchema),
  createFoundItem
);

router.get('/:id', requirePermissions(PERMISSIONS.FOUND_READ_OWN), getFoundItem);
router.get('/:id/tag', requirePermissions(PERMISSIONS.FOUND_READ_OWN), getFoundItemTag);

router.post(
  '/:id/acknowledge',
  requireRoles(ROLES.DEPARTMENT_STAFF, ROLES.SUPER_ADMIN),
  requirePermissions(PERMISSIONS.CUSTODY_MANAGE),
  validateBody(acknowledgeFoundItemSchema),
  acknowledgeFoundItem
);

router.patch(
  '/:id/status',
  requireRoles(ROLES.DEPARTMENT_STAFF, ROLES.SUPER_ADMIN),
  requirePermissions(PERMISSIONS.CUSTODY_MANAGE),
  validateBody(updateFoundItemStatusSchema),
  changeFoundItemStatus
);

export default router;
