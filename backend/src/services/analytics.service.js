import { prisma } from '../config/prisma.js';
import { ROLES } from '../constants/rbac.js';

/**
 * Returns role-scoped, privacy-safe dashboard analytics for the authenticated user.
 */
export async function getDashboardAnalytics(user) {
  const isSuperAdmin = user.roles.includes(ROLES.SUPER_ADMIN);
  const isDeptStaff = user.roles.includes(ROLES.DEPARTMENT_STAFF);
  const isSecurityGuard = user.roles.includes(ROLES.SECURITY_GUARD);

  if (isSuperAdmin || isDeptStaff) {
    const sevenDaysAhead = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const [
      totalFound,
      pendingDeptReceipt,
      inCustody,
      unmatchedFound,
      readyForHandover,
      returnedCount,
      expiringRetentionCount,
      pendingMatches,
      pendingClaims,
      multiClaimHolds,
      closedCases,
      foundByCategory,
      lostByCategory,
      resolvedHandovers,
    ] = await Promise.all([
      prisma.foundItem.count(),
      prisma.foundItem.count({ where: { status: 'PENDING_DEPT_RECEIPT' } }),
      prisma.foundItem.count({ where: { status: 'IN_CUSTODY' } }),
      prisma.foundItem.count({
        where: {
          status: { in: ['REPORTED', 'PENDING_DEPT_RECEIPT', 'IN_CUSTODY'] },
          matches: { none: {} },
        },
      }),
      prisma.foundItem.count({ where: { status: 'READY_FOR_HANDOVER' } }),
      prisma.foundItem.count({ where: { status: 'RETURNED' } }),
      prisma.foundItem.count({
        where: {
          retentionExpiresAt: { lte: sevenDaysAhead },
          status: { notIn: ['RETURNED', 'ARCHIVED_UNCLAIMED'] },
        },
      }),
      prisma.itemMatch.count({ where: { status: 'PENDING_REVIEW' } }),
      prisma.claim.count({
        where: {
          status: { in: ['SUBMITTED', 'VERIFICATION_REQUIRED', 'VERIFICATION_SUBMITTED'] },
        },
      }),
      prisma.recoveryCase.count({ where: { status: 'MULTI_CLAIM_HOLD' } }),
      prisma.recoveryCase.count({ where: { status: 'CLOSED_RETURNED' } }),
      prisma.foundItem.groupBy({
        by: ['category'],
        _count: { _all: true },
      }),
      prisma.lostItem.groupBy({
        by: ['category'],
        _count: { _all: true },
      }),
      prisma.handover.findMany({
        where: { completedAt: { not: null } },
        select: {
          completedAt: true,
          foundItem: { select: { discoveredAt: true } },
        },
        take: 100,
      }),
    ]);

    const categoryMap = new Map();
    for (const row of foundByCategory) {
      categoryMap.set(row.category, {
        category: row.category,
        found: row._count._all,
        lost: 0,
      });
    }
    for (const row of lostByCategory) {
      const existing = categoryMap.get(row.category) || {
        category: row.category,
        found: 0,
        lost: 0,
      };
      existing.lost = row._count._all;
      categoryMap.set(row.category, existing);
    }

    let avgRecoveryHours = null;
    if (resolvedHandovers.length > 0) {
      const totalHours = resolvedHandovers.reduce((sum, h) => {
        const diffMs =
          new Date(h.completedAt).getTime() - new Date(h.foundItem.discoveredAt).getTime();
        return sum + Math.max(0, diffMs / (1000 * 60 * 60));
      }, 0);
      avgRecoveryHours = Math.round((totalHours / resolvedHandovers.length) * 10) / 10;
    }

    const recoveryRatePercent =
      totalFound > 0 ? Math.round((returnedCount / totalFound) * 1000) / 10 : 0;

    const basePayload = {
      scope: isSuperAdmin ? 'SUPER_ADMIN' : 'DEPARTMENT_STAFF',
      summary: {
        totalFound,
        pendingDeptReceipt,
        inCustody,
        unmatchedFound,
        pendingMatches,
        pendingClaims,
        multiClaimHolds,
        readyForHandover,
        returnedCount,
        closedCases,
        expiringRetentionCount,
        recoveryRatePercent,
        avgRecoveryHours,
      },
      categoryBreakdown: Array.from(categoryMap.values()),
    };

    if (!isSuperAdmin) {
      return basePayload;
    }

    const [totalUsers, activeUsers, totalLost, roleCounts, recentAuditCount] =
      await Promise.all([
        prisma.user.count(),
        prisma.user.count({ where: { isActive: true } }),
        prisma.lostItem.count(),
        prisma.userRole.groupBy({
          by: ['roleId'],
          _count: { _all: true },
        }),
        prisma.auditLog.count({
          where: { createdAt: { gte: sevenDaysAgo } },
        }),
      ]);

    const roles = await prisma.role.findMany({ select: { id: true, code: true, name: true } });
    const roleLookup = new Map(roles.map((r) => [r.id, r]));

    return {
      ...basePayload,
      adminOverview: {
        totalUsers,
        activeUsers,
        totalLost,
        recentAuditCount,
        roleDistribution: roleCounts.map((rc) => ({
          role: roleLookup.get(rc.roleId)?.code || 'UNKNOWN',
          label: roleLookup.get(rc.roleId)?.name || 'Unknown',
          count: rc._count._all,
        })),
      },
    };
  }

  if (isSecurityGuard) {
    const [
      totalFoundRegistered,
      awaitingDeptAcknowledgement,
      inCustodyCount,
      returnedCount,
      recentSubmissions,
    ] = await Promise.all([
      prisma.foundItem.count({ where: { finderId: user.id } }),
      prisma.foundItem.count({
        where: { finderId: user.id, status: 'PENDING_DEPT_RECEIPT' },
      }),
      prisma.foundItem.count({
        where: {
          finderId: user.id,
          status: { in: ['IN_CUSTODY', 'POTENTIAL_MATCH', 'CLAIM_REVIEW', 'READY_FOR_HANDOVER'] },
        },
      }),
      prisma.foundItem.count({
        where: { finderId: user.id, status: 'RETURNED' },
      }),
      prisma.foundItem.findMany({
        where: { finderId: user.id },
        select: {
          id: true,
          referenceCode: true,
          itemName: true,
          status: true,
          dropoffDesk: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
    ]);

    return {
      scope: 'SECURITY_GUARD',
      summary: {
        totalFoundRegistered,
        awaitingDeptAcknowledgement,
        inCustodyCount,
        returnedCount,
      },
      recentSubmissions,
    };
  }

  // Student / Faculty: strictly scoped to own reports, matches, and claims
  const [totalLostReports, activeReports, potentialMatches, pendingClaims, resolvedReports] =
    await Promise.all([
      prisma.lostItem.count({ where: { reporterId: user.id } }),
      prisma.lostItem.count({
        where: {
          reporterId: user.id,
          status: { in: ['OPEN', 'POTENTIAL_MATCH', 'CLAIM_IN_PROGRESS'] },
        },
      }),
      prisma.itemMatch.count({
        where: {
          lostItem: { reporterId: user.id },
          status: { not: 'DISMISSED' },
        },
      }),
      prisma.claim.count({
        where: {
          claimantId: user.id,
          status: { in: ['SUBMITTED', 'VERIFICATION_REQUIRED', 'VERIFICATION_SUBMITTED'] },
        },
      }),
      prisma.lostItem.count({
        where: { reporterId: user.id, status: { in: ['RECOVERED', 'CLOSED'] } },
      }),
    ]);

  return {
    scope: 'REPORTER',
    summary: {
      totalLostReports,
      activeReports,
      potentialMatches,
      pendingClaims,
      resolvedReports,
    },
  };
}
