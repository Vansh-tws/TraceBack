import { prisma } from '../config/prisma.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Creates a privacy-safe in-app notification.
 */
export async function createNotification({
  userId,
  type,
  title,
  message,
  entityType = null,
  entityId = null,
  tx = prisma,
}) {
  return tx.notification.create({
    data: {
      userId,
      type,
      title,
      message,
      entityType,
      entityId,
    },
  });
}

export async function listUserNotifications(userId, { unreadOnly = false, limit = 40 } = {}) {
  const where = { userId };
  if (unreadOnly) where.isRead = false;

  const [items, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: Math.min(Math.max(Number(limit) || 40, 1), 100),
    }),
    prisma.notification.count({
      where: { userId, isRead: false },
    }),
  ]);

  return { items, unreadCount };
}

export async function markNotificationRead({ id, userId }) {
  const existing = await prisma.notification.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(404, 'Notification not found');
  }
  if (existing.userId !== userId) {
    throw new ApiError(403, 'Cannot update another user notification');
  }

  return prisma.notification.update({
    where: { id },
    data: { isRead: true, readAt: existing.readAt || new Date() },
  });
}

export async function markAllNotificationsRead(userId) {
  const result = await prisma.notification.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true, readAt: new Date() },
  });
  return result.count;
}
