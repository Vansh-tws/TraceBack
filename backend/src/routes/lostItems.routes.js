import { Router } from 'express';
import { PERMISSIONS } from '../constants/rbac.js';
import {
  createLostItem,
  getLostItem,
  getMyLostItems,
  updateLostItem,
} from '../controllers/lostItems.controller.js';
import { authenticate, requirePermissions } from '../middleware/auth.middleware.js';
import { uploadItemImages } from '../middleware/upload.middleware.js';
import { validateBody } from '../middleware/validate.js';
import {
  createLostItemSchema,
  updateLostItemSchema,
} from '../validators/items.validators.js';

const router = Router();

router.use(authenticate);

router.get('/', requirePermissions(PERMISSIONS.LOST_READ_OWN), getMyLostItems);

router.post(
  '/',
  requirePermissions(PERMISSIONS.LOST_CREATE),
  uploadItemImages,
  validateBody(createLostItemSchema),
  createLostItem
);

router.get('/:id', requirePermissions(PERMISSIONS.LOST_READ_OWN), getLostItem);

router.patch(
  '/:id',
  requirePermissions(PERMISSIONS.LOST_CREATE),
  validateBody(updateLostItemSchema),
  updateLostItem
);

export default router;
