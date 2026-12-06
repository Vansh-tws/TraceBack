import { Router } from 'express';
import { getAnalyticsDashboard } from '../controllers/analytics.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = Router();

router.use(authenticate);

router.get('/dashboard', getAnalyticsDashboard);

export default router;
