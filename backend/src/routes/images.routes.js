import { Router } from 'express';
import {
  requestImageAccess,
  streamPrivateImage,
} from '../controllers/images.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = Router();

router.get('/:id/access', authenticate, requestImageAccess);
router.get('/:id/file', streamPrivateImage);

export default router;
