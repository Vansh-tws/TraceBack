import { Router } from 'express';
import { ROLES } from '../constants/rbac.js';
import { createLocation, listLocations } from '../controllers/locations.controller.js';
import { authenticate, requireRoles } from '../middleware/auth.middleware.js';
import { validateBody } from '../middleware/validate.js';
import { createLocationSchema } from '../validators/items.validators.js';

const router = Router();

router.use(authenticate);

router.get('/', listLocations);
router.post(
  '/',
  requireRoles(ROLES.SUPER_ADMIN),
  validateBody(createLocationSchema),
  createLocation
);

export default router;
