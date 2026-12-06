import { prisma } from '../config/prisma.js';
import { recordAuditLog } from '../services/audit.service.js';
import { ApiError } from '../utils/ApiError.js';
import { serializeUser, USER_AUTH_INCLUDE } from '../utils/userSerializer.js';

/**
 * Returns the authenticated user's profile, roles, and permissions.
 */
export async function getMyProfile(req, res) {
  return res.json({
    success: true,
    user: req.user,
  });
}

/**
 * Allows an authenticated user to update safe self-profile fields only.
 */
export async function updateMyProfile(req, res, next) {
  try {
    const { fullName, department, campusId } = req.body;

    if (campusId) {
      const existingCampusId = await prisma.user.findUnique({ where: { campusId } });
      if (existingCampusId && existingCampusId.id !== req.user.id) {
        throw new ApiError(409, 'Campus ID is already associated with another account');
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: req.user.id },
        data: {
          ...(fullName !== undefined ? { fullName } : {}),
          ...(department !== undefined ? { department } : {}),
          ...(campusId !== undefined ? { campusId } : {}),
        },
        include: USER_AUTH_INCLUDE,
      });

      await recordAuditLog({
        actorId: req.user.id,
        action: 'USER_PROFILE_UPDATED',
        entityType: 'user',
        entityId: req.user.id,
        metadata: {
          updatedFields: Object.keys(req.body),
        },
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
