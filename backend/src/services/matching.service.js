import { prisma } from '../config/prisma.js';
import { ROLES } from '../constants/rbac.js';
import { ApiError } from '../utils/ApiError.js';
import { recordAuditLog } from './audit.service.js';
import { serializeItem } from '../utils/itemSerializer.js';
import { MIN_MATCH_SCORE, scoreLostFoundPair } from './matchingEngine.js';
import { createNotification } from './notifications.service.js';

const MATCH_INCLUDE = {
  lostItem: {
    include: {
      location: true,
      images: {
        select: {
          id: true,
          targetType: true,
          mimeType: true,
          byteSize: true,
          exifStripped: true,
          isRestricted: true,
          createdAt: true,
        },
      },
      reporter: {
        select: { id: true, fullName: true, department: true },
      },
    },
  },
  foundItem: {
    include: {
      location: true,
      images: {
        select: {
          id: true,
          targetType: true,
          mimeType: true,
          byteSize: true,
          exifStripped: true,
          isRestricted: true,
          createdAt: true,
        },
      },
      finder: {
        select: { id: true, fullName: true, department: true },
      },
    },
  },
  reviewedBy: {
    select: { id: true, fullName: true },
  },
  accessList: true,
};

const ELIGIBLE_LOST_STATUSES = ['OPEN', 'POTENTIAL_MATCH'];
const ELIGIBLE_FOUND_STATUSES = [
  'REPORTED',
  'PENDING_DEPT_RECEIPT',
  'IN_CUSTODY',
  'POTENTIAL_MATCH',
];

function isStaffOrAdmin(user) {
  return (
    user.roles.includes(ROLES.DEPARTMENT_STAFF) ||
    user.roles.includes(ROLES.SUPER_ADMIN)
  );
}

/**
 * Persists or updates a potential match, grants scoped access, updates item statuses,
 * and issues a privacy-safe notification when a new match lead is discovered.
 */
async function persistPotentialMatch({ lostItem, foundItem, result, actorId, ipAddress }) {
  const existing = await prisma.itemMatch.findUnique({
    where: {
      lostItemId_foundItemId: {
        lostItemId: lostItem.id,
        foundItemId: foundItem.id,
      },
    },
  });

  // Preserve manual review decisions if staff already dismissed or resolved this pair
  if (existing && ['DISMISSED', 'CLAIM_SUBMITTED', 'RESOLVED'].includes(existing.status)) {
    return null;
  }

  return prisma.$transaction(async (tx) => {
    const match = await tx.itemMatch.upsert({
      where: {
        lostItemId_foundItemId: {
          lostItemId: lostItem.id,
          foundItemId: foundItem.id,
        },
      },
      update: {
        score: result.score,
        confidenceBand: result.confidenceBand,
        factorBreakdown: result.factorBreakdown,
        reasons: result.reasons,
      },
      create: {
        lostItemId: lostItem.id,
        foundItemId: foundItem.id,
        score: result.score,
        confidenceBand: result.confidenceBand,
        factorBreakdown: result.factorBreakdown,
        reasons: result.reasons,
        status: 'PENDING_REVIEW',
      },
    });

    await tx.matchAccess.upsert({
      where: {
        matchId_userId: { matchId: match.id, userId: lostItem.reporterId },
      },
      update: { canViewLead: true },
      create: {
        matchId: match.id,
        userId: lostItem.reporterId,
        accessRole: 'REPORTER',
        canViewLead: true,
      },
    });

    await tx.matchAccess.upsert({
      where: {
        matchId_userId: { matchId: match.id, userId: foundItem.finderId },
      },
      update: { canViewLead: true },
      create: {
        matchId: match.id,
        userId: foundItem.finderId,
        accessRole: 'FINDER',
        canViewLead: true,
      },
    });

    if (lostItem.status === 'OPEN') {
      await tx.lostItem.update({
        where: { id: lostItem.id },
        data: { status: 'POTENTIAL_MATCH' },
      });
    }

    if (foundItem.status === 'REPORTED' || foundItem.status === 'IN_CUSTODY') {
      await tx.foundItem.update({
        where: { id: foundItem.id },
        data: { status: 'POTENTIAL_MATCH' },
      });
    }

    if (!existing) {
      await createNotification({
        userId: lostItem.reporterId,
        type: 'POTENTIAL_MATCH',
        title: `Potential match lead for ${lostItem.referenceCode}`,
        message: `A ${result.confidenceBand.toLowerCase()}-confidence lead (${result.score}%) was identified for your lost report ${lostItem.referenceCode}. Department verification is required before claim approval.`,
        entityType: 'item_match',
        entityId: match.id,
        tx,
      });

      await recordAuditLog({
        actorId,
        action: 'MATCH_GENERATED',
        entityType: 'item_match',
        entityId: match.id,
        metadata: {
          lostItemId: lostItem.id,
          foundItemId: foundItem.id,
          score: result.score,
          confidenceBand: result.confidenceBand,
        },
        ipAddress,
        tx,
      });
    }

    return match;
  });
}

/**
 * Evaluates a newly created or updated LostItem against eligible FoundItems.
 */
export async function runMatchingForLostItem(lostItemId, { actorId = null, ipAddress = null } = {}) {
  const lostItem = await prisma.lostItem.findUnique({
    where: { id: lostItemId },
    include: { location: true },
  });
  if (!lostItem || !ELIGIBLE_LOST_STATUSES.includes(lostItem.status)) {
    return [];
  }

  const foundCandidates = await prisma.foundItem.findMany({
    where: {
      status: { in: ELIGIBLE_FOUND_STATUSES },
      finderId: { not: lostItem.reporterId },
    },
    include: { location: true },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });

  const createdOrUpdated = [];
  for (const foundItem of foundCandidates) {
    const result = scoreLostFoundPair(lostItem, foundItem);
    if (result.score >= MIN_MATCH_SCORE) {
      const saved = await persistPotentialMatch({
        lostItem,
        foundItem,
        result,
        actorId,
        ipAddress,
      });
      if (saved) createdOrUpdated.push(saved);
    }
  }

  return createdOrUpdated;
}

/**
 * Evaluates a newly registered FoundItem against eligible LostItems.
 */
export async function runMatchingForFoundItem(foundItemId, { actorId = null, ipAddress = null } = {}) {
  const foundItem = await prisma.foundItem.findUnique({
    where: { id: foundItemId },
    include: { location: true },
  });
  if (!foundItem || !ELIGIBLE_FOUND_STATUSES.includes(foundItem.status)) {
    return [];
  }

  const lostCandidates = await prisma.lostItem.findMany({
    where: {
      status: { in: ELIGIBLE_LOST_STATUSES },
      reporterId: { not: foundItem.finderId },
    },
    include: { location: true },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });

  const createdOrUpdated = [];
  for (const lostItem of lostCandidates) {
    const result = scoreLostFoundPair(lostItem, foundItem);
    if (result.score >= MIN_MATCH_SCORE) {
      const saved = await persistPotentialMatch({
        lostItem,
        foundItem,
        result,
        actorId,
        ipAddress,
      });
      if (saved) createdOrUpdated.push(saved);
    }
  }

  return createdOrUpdated;
}

/**
 * Re-runs deterministic matching across all active lost & found reports (Staff/Admin).
 */
export async function recomputeAllMatches({ actorId, ipAddress }) {
  const openLost = await prisma.lostItem.findMany({
    where: { status: { in: ELIGIBLE_LOST_STATUSES } },
    select: { id: true },
    take: 200,
  });

  let processedPairs = 0;
  for (const item of openLost) {
    const res = await runMatchingForLostItem(item.id, { actorId, ipAddress });
    processedPairs += res.length;
  }

  await recordAuditLog({
    actorId,
    action: 'MATCH_RECOMPUTE_TRIGGERED',
    entityType: 'system',
    metadata: { evaluatedLostItems: openLost.length, activeMatchesCount: processedPairs },
    ipAddress,
  });

  return { evaluatedLostItems: openLost.length, activeMatchesCount: processedPairs };
}

/**
 * Serializes a match according to strict privacy-first access rules.
 * Ordinary reporters never see finder contact info, found photos, or verification clues.
 */
export function serializeMatchForUser(match, user) {
  if (isStaffOrAdmin(user)) {
    return {
      id: match.id,
      viewScope: 'STAFF',
      score: match.score,
      confidenceBand: match.confidenceBand,
      factorBreakdown: match.factorBreakdown,
      reasons: match.reasons,
      status: match.status,
      reviewNotes: match.reviewNotes,
      reviewedAt: match.reviewedAt,
      reviewedBy: match.reviewedBy,
      createdAt: match.createdAt,
      updatedAt: match.updatedAt,
      lostItem: serializeItem(match.lostItem),
      foundItem: serializeItem(match.foundItem),
    };
  }

  if (match.lostItem.reporterId === user.id) {
    return {
      id: match.id,
      viewScope: 'REPORTER_BLIND_LEAD',
      score: match.score,
      confidenceBand: match.confidenceBand,
      factorBreakdown: match.factorBreakdown,
      reasons: match.reasons,
      status: match.status,
      reviewNotes: match.reviewNotes,
      createdAt: match.createdAt,
      lostItem: {
        id: match.lostItem.id,
        referenceCode: match.lostItem.referenceCode,
        itemName: match.lostItem.itemName,
        category: match.lostItem.category,
        status: match.lostItem.status,
      },
      foundLead: {
        referenceCode: match.foundItem.referenceCode,
        category: match.foundItem.category,
        locationName: match.foundItem.location?.name || null,
        dropoffDesk: match.foundItem.dropoffDesk || null,
        discoveredAt: match.foundItem.discoveredAt,
        status: match.foundItem.status,
      },
    };
  }

  if (match.foundItem.finderId === user.id) {
    return {
      id: match.id,
      viewScope: 'FINDER_STATUS_ONLY',
      score: match.score,
      confidenceBand: match.confidenceBand,
      status: match.status,
      createdAt: match.createdAt,
      foundItem: {
        id: match.foundItem.id,
        referenceCode: match.foundItem.referenceCode,
        itemName: match.foundItem.itemName,
        category: match.foundItem.category,
        status: match.foundItem.status,
      },
      lostLead: {
        referenceCode: match.lostItem.referenceCode,
        category: match.lostItem.category,
        status: match.lostItem.status,
      },
    };
  }

  return null;
}

export async function listMatchesForUser(user, { status, minScore } = {}) {
  const staff = isStaffOrAdmin(user);
  const where = {};

  if (status) where.status = status;
  if (minScore !== undefined && minScore !== '') {
    where.score = { gte: Number(minScore) || 0 };
  }

  if (!staff) {
    where.OR = [
      { lostItem: { reporterId: user.id } },
      { foundItem: { finderId: user.id } },
    ];
    where.status = status || { not: 'DISMISSED' };
  }

  const matches = await prisma.itemMatch.findMany({
    where,
    include: MATCH_INCLUDE,
    orderBy: [{ score: 'desc' }, { createdAt: 'desc' }],
    take: 100,
  });

  return matches
    .map((m) => serializeMatchForUser(m, user))
    .filter(Boolean);
}

export async function getMatchByIdForUser({ id, user }) {
  const match = await prisma.itemMatch.findUnique({
    where: { id },
    include: MATCH_INCLUDE,
  });

  if (!match) {
    throw new ApiError(404, 'Match record not found');
  }

  const serialized = serializeMatchForUser(match, user);
  if (!serialized) {
    throw new ApiError(403, 'You are not authorized to view this match');
  }

  return serialized;
}

export async function reviewMatch({ id, user, status, reviewNotes, ipAddress }) {
  const existing = await prisma.itemMatch.findUnique({
    where: { id },
    include: {
      lostItem: true,
      foundItem: true,
    },
  });

  if (!existing) {
    throw new ApiError(404, 'Match record not found');
  }

  await prisma.$transaction(async (tx) => {
    await tx.itemMatch.update({
      where: { id },
      data: {
        status,
        reviewNotes: reviewNotes || null,
        reviewedById: user.id,
        reviewedAt: new Date(),
      },
    });

    if (status === 'AUTHORIZED_LEAD') {
      await createNotification({
        userId: existing.lostItem.reporterId,
        type: 'MATCH_AUTHORIZED',
        title: `Match lead reviewed for ${existing.lostItem.referenceCode}`,
        message: `Department staff authorized potential match lead (${existing.score}%) for ${existing.lostItem.referenceCode}. You may proceed with ownership verification.`,
        entityType: 'item_match',
        entityId: id,
        tx,
      });
    }

    await recordAuditLog({
      actorId: user.id,
      action: 'MATCH_REVIEWED',
      entityType: 'item_match',
      entityId: id,
      metadata: {
        previousStatus: existing.status,
        newStatus: status,
      },
      ipAddress,
      tx,
    });
  });

  const updated = await prisma.itemMatch.findUniqueOrThrow({
    where: { id },
    include: MATCH_INCLUDE,
  });

  return serializeMatchForUser(updated, user);
}
