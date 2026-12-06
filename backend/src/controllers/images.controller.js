import { prisma } from '../config/prisma.js';
import { ROLES } from '../constants/rbac.js';
import { recordAuditLog } from '../services/audit.service.js';
import {
  buildSignedImageAccess,
  readPrivateLocalImage,
  verifySignedImageToken,
} from '../services/storage.service.js';
import { ApiError } from '../utils/ApiError.js';

function isStaffOrAdmin(user) {
  return (
    user.roles.includes(ROLES.DEPARTMENT_STAFF) ||
    user.roles.includes(ROLES.SUPER_ADMIN)
  );
}

/**
 * Authorizes access to an item image and issues a short-lived signed delivery URL.
 * Logs every sensitive image access in `audit_logs`.
 */
export async function requestImageAccess(req, res, next) {
  try {
    const { id } = req.params;
    const image = await prisma.itemImage.findUnique({
      where: { id },
      include: {
        lostItem: { select: { id: true, reporterId: true } },
        foundItem: { select: { id: true, finderId: true } },
      },
    });

    if (!image) {
      throw new ApiError(404, 'Image not found');
    }

    const staff = isStaffOrAdmin(req.user);
    const isOwner =
      (image.lostItem && image.lostItem.reporterId === req.user.id) ||
      (image.foundItem && image.foundItem.finderId === req.user.id);

    if (!staff && !isOwner) {
      await recordAuditLog({
        actorId: req.user.id,
        action: 'IMAGE_ACCESS_DENIED',
        entityType: 'item_image',
        entityId: image.id,
        metadata: { targetType: image.targetType },
        ipAddress: req.ip || null,
      });
      throw new ApiError(403, 'You are not authorized to view this restricted image');
    }

    const access = buildSignedImageAccess(image);

    await recordAuditLog({
      actorId: req.user.id,
      action: 'IMAGE_ACCESSED',
      entityType: 'item_image',
      entityId: image.id,
      metadata: {
        targetType: image.targetType,
        deliveryMode: access.deliveryMode,
      },
      ipAddress: req.ip || null,
    });

    return res.json({
      success: true,
      imageId: image.id,
      mimeType: image.mimeType,
      ...access,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * Streams a private local image only if a valid short-lived signed token is provided.
 */
export async function streamPrivateImage(req, res, next) {
  try {
    const { id } = req.params;
    const token = String(req.query.token || '');
    if (!token) {
      throw new ApiError(401, 'Signed image token required');
    }

    let payload;
    try {
      payload = verifySignedImageToken(token, id);
    } catch {
      throw new ApiError(403, 'Invalid or expired image token');
    }

    const image = await prisma.itemImage.findUnique({ where: { id } });
    if (!image || image.storageProvider !== 'PRIVATE_LOCAL' || image.assetKey !== payload.assetKey) {
      throw new ApiError(404, 'Image asset not found');
    }

    const fileBuffer = await readPrivateLocalImage(image.assetKey);
    res.setHeader('Content-Type', image.mimeType);
    res.setHeader('Cache-Control', 'private, no-store, max-age=0');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.send(fileBuffer);
  } catch (err) {
    return next(err);
  }
}
