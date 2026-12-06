import { Router } from 'express';
import { getMyProfile, updateMyProfile } from '../controllers/users.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { validateBody } from '../middleware/validate.js';
import { updateProfileSchema } from '../validators/auth.validators.js';

const router = Router();

router.use(authenticate);

router.get('/me', getMyProfile);
router.patch('/me', validateBody(updateProfileSchema), updateMyProfile);

export default router;
