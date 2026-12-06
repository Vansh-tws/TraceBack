import { Router } from 'express';
import {
  getAuditLogs,
  listRoles,
  listUsers,
  updateUserRoles,
  updateUserStatus,
} from '../controllers/admin.controller.js';
import { PERMISSIONS, ROLES } from '../constants/rbac.js';
import {
  authenticate,
  requirePermissions,
  requireRoles,
} from '../middleware/auth.middleware.js';
import { validateBody } from '../middleware/validate.js';
import {
  updateUserRolesSchema,
  updateUserStatusSchema,
} from '../validators/auth.validators.js';

const router = Router();

router.use(authenticate);

router.get(
  '/users',
  requireRoles(ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_STAFF),
  requirePermissions(PERMISSIONS.USERS_READ),
  listUsers
);

router.get('/roles', requireRoles(ROLES.SUPER_ADMIN), listRoles);

router.patch(
  '/users/:id/roles',
  requireRoles(ROLES.SUPER_ADMIN),
  requirePermissions(PERMISSIONS.USERS_MANAGE),
  validateBody(updateUserRolesSchema),
  updateUserRoles
);

router.patch(
  '/users/:id/status',
  requireRoles(ROLES.SUPER_ADMIN),
  requirePermissions(PERMISSIONS.USERS_MANAGE),
  validateBody(updateUserStatusSchema),
  updateUserStatus
);

router.get(
  '/audit-logs',
  requireRoles(ROLES.SUPER_ADMIN),
  requirePermissions(PERMISSIONS.AUDIT_READ),
  getAuditLogs
);

export default router;
