import { prisma } from '../config/prisma.js';
import { ROLES } from '../constants/rbac.js';
import { listAuditLogs, recordAuditLog } from '../services/audit.service.js';
import { ApiError } from '../utils/ApiError.js';
import { serializeUser, USER_AUTH_INCLUDE } from '../utils/userSerializer.js';

/**
 * Lists users for authorized staff/admin views.
 * Department Staff receive a limited summary; Super Admins receive full account records.
 */
export async function listUsers(req, res, next) {
  try {
    const search = String(req.query.search || '').trim();
    const roleFilter = String(req.query.role || '').trim();
    const isSuperAdmin = req.user.roles.includes(ROLES.SUPER_ADMIN);

    const where = {};
    if (search) {
      where.OR = [
        { email: { contains: search, mode: 'insensitive' } },
        { fullName: { contains: search, mode: 'insensitive' } },
        { campusId: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (roleFilter) {
      where.userRoles = {
        some: {
          role: { code: roleFilter },
        },
      };
    }

    const users = await prisma.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: USER_AUTH_INCLUDE,
    });

    const data = users.map((u) => {
      const serialized = serializeUser(u);
      if (!isSuperAdmin) {
        return {
          id: serialized.id,
          fullName: serialized.fullName,
          department: serialized.department,
          roles: serialized.roles,
          isActive: serialized.isActive,
        };
      }
      return serialized;
    });

    return res.json({
      success: true,
      users: data,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * Lists all configured roles and their permission codes.
 */
export async function listRoles(_req, res, next) {
  try {
    const roles = await prisma.role.findMany({
      orderBy: { code: 'asc' },
      include: {
        rolePermissions: {
          include: {
            permission: true,
          },
        },
      },
    });

    return res.json({
      success: true,
      roles: roles.map((role) => ({
        id: role.id,
        code: role.code,
        name: role.name,
        description: role.description,
        permissions: role.rolePermissions.map((rp) => rp.permission.code).sort(),
      })),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * Replaces a user's assigned roles (Super Admin only).
 */
export async function updateUserRoles(req, res, next) {
  try {
    const { id } = req.params;
    const { roles } = req.body;
    const uniqueRoleCodes = Array.from(new Set(roles));

    if (id === req.user.id && !uniqueRoleCodes.includes(ROLES.SUPER_ADMIN)) {
      throw new ApiError(400, 'You cannot remove your own Super Admin role');
    }

    const targetUser = await prisma.user.findUnique({
      where: { id },
      include: USER_AUTH_INCLUDE,
    });

    if (!targetUser) {
      throw new ApiError(404, 'User not found');
    }

    const roleRecords = await prisma.role.findMany({
      where: { code: { in: uniqueRoleCodes } },
    });

    if (roleRecords.length !== uniqueRoleCodes.length) {
      throw new ApiError(400, 'One or more requested roles do not exist');
    }

    const previousRoles = targetUser.userRoles.map((ur) => ur.role.code);

    const updated = await prisma.$transaction(async (tx) => {
      await tx.userRole.deleteMany({ where: { userId: id } });
      await tx.userRole.createMany({
        data: roleRecords.map((role) => ({
          userId: id,
          roleId: role.id,
        })),
      });

      const refreshed = await tx.user.findUniqueOrThrow({
        where: { id },
        include: USER_AUTH_INCLUDE,
      });

      await recordAuditLog({
        actorId: req.user.id,
        action: 'ADMIN_USER_ROLES_UPDATED',
        entityType: 'user',
        entityId: id,
        metadata: {
          previousRoles,
          newRoles: uniqueRoleCodes,
        },
        ipAddress: req.ip || null,
        tx,
      });

      return refreshed;
    });

    return res.json({
      success: true,
      user: serializeUser(updated),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * Activates or deactivates a user account and revokes active sessions upon deactivation.
 */
export async function updateUserStatus(req, res, next) {
  try {
    const { id } = req.params;
    const { isActive } = req.body;

    if (id === req.user.id && !isActive) {
      throw new ApiError(400, 'You cannot deactivate your own account');
    }

    const targetUser = await prisma.user.findUnique({
      where: { id },
      include: USER_AUTH_INCLUDE,
    });

    if (!targetUser) {
      throw new ApiError(404, 'User not found');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id },
        data: { isActive },
        include: USER_AUTH_INCLUDE,
      });

      if (!isActive) {
        await tx.refreshToken.updateMany({
          where: { userId: id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }

      await recordAuditLog({
        actorId: req.user.id,
        action: isActive ? 'ADMIN_USER_ACTIVATED' : 'ADMIN_USER_DEACTIVATED',
        entityType: 'user',
        entityId: id,
        metadata: { previousStatus: targetUser.isActive, newStatus: isActive },
        ipAddress: req.ip || null,
        tx,
      });

      return user;
    });

    return res.json({
      success: true,
      user: serializeUser(updated),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * Returns paginated audit logs for administrative oversight.
 */
export async function getAuditLogs(req, res, next) {
  try {
    const result = await listAuditLogs({
      page: req.query.page,
      limit: req.query.limit,
      action: req.query.action,
      entityType: req.query.entityType,
    });

    return res.json({
      success: true,
      ...result,
    });
  } catch (err) {
    return next(err);
  }
}
