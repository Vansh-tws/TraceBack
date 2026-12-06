import { prisma } from '../config/prisma.js';

/**
 * Records an immutable security or operational audit event.
 * Accepts an optional Prisma transaction client (`tx`) for atomic writes.
 *
 * @param {object} params
 * @param {string|null} [params.actorId]
 * @param {string} params.action
 * @param {string} params.entityType
 * @param {string|null} [params.entityId]
 * @param {object|null} [params.metadata]
 * @param {string|null} [params.ipAddress]
 * @param {import('@prisma/client').Prisma.TransactionClient} [params.tx]
 */
export async function recordAuditLog({
  actorId = null,
  action,
  entityType,
  entityId = null,
  metadata = null,
  ipAddress = null,
  tx = prisma,
}) {
  return tx.auditLog.create({
    data: {
      actorId,
      action,
      entityType,
      entityId,
      metadata: metadata ?? undefined,
      ipAddress,
    },
  });
}

/**
 * Returns paginated audit log entries ordered newest first.
 */
export async function listAuditLogs({ page = 1, limit = 25, action, entityType }) {
  const safeLimit = Math.min(Math.max(Number(limit) || 25, 1), 100);
  const safePage = Math.max(Number(page) || 1, 1);
  const skip = (safePage - 1) * safeLimit;

  const where = {};
  if (action) where.action = action;
  if (entityType) where.entityType = entityType;

  const [items, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      skip,
      take: safeLimit,
      orderBy: { createdAt: 'desc' },
      include: {
        actor: {
          select: {
            id: true,
            email: true,
            fullName: true,
          },
        },
      },
    }),
    prisma.auditLog.count({ where }),
  ]);

  return {
    items,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
}
