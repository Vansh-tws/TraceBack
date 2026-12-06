import { Router } from 'express';
import swaggerUi from 'swagger-ui-express';
import { openApiSpec } from '../config/openapi.js';
import adminRoutes from './admin.routes.js';
import analyticsRoutes from './analytics.routes.js';
import authRoutes from './auth.routes.js';
import casesRoutes from './cases.routes.js';
import claimsRoutes from './claims.routes.js';
import custodyRoutes from './custody.routes.js';
import foundItemsRoutes from './foundItems.routes.js';
import handoversRoutes from './handovers.routes.js';
import healthRoutes from './health.routes.js';
import imagesRoutes from './images.routes.js';
import locationsRoutes from './locations.routes.js';
import lostItemsRoutes from './lostItems.routes.js';
import matchesRoutes from './matches.routes.js';
import notificationsRoutes from './notifications.routes.js';
import usersRoutes from './users.routes.js';

const router = Router();

router.get('/openapi.json', (_req, res) => res.json(openApiSpec));
router.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/users', usersRoutes);
router.use('/admin', adminRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/locations', locationsRoutes);
router.use('/lost-items', lostItemsRoutes);
router.use('/found-items', foundItemsRoutes);
router.use('/images', imagesRoutes);
router.use('/matches', matchesRoutes);
router.use('/notifications', notificationsRoutes);
router.use('/claims', claimsRoutes);
router.use('/cases', casesRoutes);
router.use('/custody', custodyRoutes);
router.use('/handovers', handoversRoutes);

export default router;
