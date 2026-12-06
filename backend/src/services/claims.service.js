import crypto from 'node:crypto';
import { prisma } from '../config/prisma.js';
import { generateReferenceCode } from '../constants/items.js';
import { ROLES } from '../constants/rbac.js';
import { ApiError } from '../utils/ApiError.js';
import { hashToken } from '../utils/tokens.js';
import { recordAuditLog } from './audit.service.js';
import { createNotification } from './notifications.service.js';

const ACTIVE_CLAIM_STATUSES = [
  'SUBMITTED',
  'VERIFICATION_REQUIRED',
  'VERIFICATION_SUBMITTED',
];

function isStaffOrAdmin(user) {
  return (
    user.roles.includes(ROLES.DEPARTMENT_STAFF) ||
    user.roles.includes(ROLES.SUPER_ADMIN)
  );
}

/**
 * Ensures a RecoveryCase exists for `foundItemId` and links any prior unattached custody records.
 */
async function ensureRecoveryCaseForFoundItem({ tx, foundItemId, status, forceUpdate = false }) {
  let recoveryCase = await tx.recoveryCase.findUnique({
    where: { foundItemId },
  });

  if (!recoveryCase) {
    recoveryCase = await tx.recoveryCase.create({
      data: {
        caseNumber: generateReferenceCode('CASE'),
        foundItemId,
        status,
      },
    });
  } else if (forceUpdate || recoveryCase.status === 'OPEN') {
    recoveryCase = await tx.recoveryCase.update({
      where: { id: recoveryCase.id },
      data: { status },
    });
  }

  await tx.custodyRecord.updateMany({
    where: { foundItemId, caseId: null },
    data: { caseId: recoveryCase.id },
  });

  return recoveryCase;
}

const CLAIM_INCLUDE = {
  recoveryCase: {
    select: {
      id: true,
      caseNumber: true,
      status: true,
      assignedToId: true,
    },
  },
  match: {
    select: {
      id: true,
      score: true,
      confidenceBand: true,
      status: true,
    },
  },
  lostItem: {
    select: {
      id: true,
      referenceCode: true,
      itemName: true,
      category: true,
      status: true,
    },
  },
  foundItem: {
    select: {
      id: true,
      referenceCode: true,
      itemName: true,
      category: true,
      dropoffDesk: true,
      storageLocation: true,
      status: true,
      location: { select: { name: true } },
    },
  },
  claimant: {
    select: {
      id: true,
      fullName: true,
      email: true,
      department: true,
      campusId: true,
    },
  },
  reviewedBy: {
    select: { id: true, fullName: true },
  },
  verificationQuestions: {
    orderBy: { createdAt: 'asc' },
    include: {
      responses: {
        orderBy: { createdAt: 'asc' },
      },
    },
  },
};

export function serializeClaimForUser(claim, user, rejectedClaimCount = 0) {
  const staff = isStaffOrAdmin(user);

  const sanitizedQuestions = (claim.verificationQuestions || []).map((q) => ({
    id: q.id,
    question: q.question,
    createdAt: q.createdAt,
    ...(staff ? { expectedHint: q.expectedHint } : {}),
    responses: q.responses,
  }));

  if (staff) {
    return {
      ...claim,
      verificationQuestions: sanitizedQuestions,
      claimantRiskSignal: {
        priorRejectedClaimsCount: rejectedClaimCount,
        hasMultipleRejectedClaims: rejectedClaimCount >= 2,
      },
    };
  }

  // Claimant view: never expose private staff hints, storage shelf, or found-item private description
  return {
    id: claim.id,
    referenceCode: claim.referenceCode,
    status: claim.status,
    isMultiClaimFlagged: claim.isMultiClaimFlagged,
    claimantStatement: claim.claimantStatement,
    decisionNotes: claim.decisionNotes,
    rejectionReason: claim.rejectionReason,
    createdAt: claim.createdAt,
    updatedAt: claim.updatedAt,
    caseNumber: claim.recoveryCase?.caseNumber || null,
    caseStatus: claim.recoveryCase?.status || null,
    match: claim.match,
    lostItem: claim.lostItem,
    foundLead: {
      referenceCode: claim.foundItem.referenceCode,
      category: claim.foundItem.category,
      locationName: claim.foundItem.location?.name || null,
      dropoffDesk: claim.foundItem.dropoffDesk || null,
      status: claim.foundItem.status,
    },
    verificationQuestions: sanitizedQuestions,
  };
}

/**
 * Submits an ownership claim from an authorized match lead.
 * Enforces duplicate active claim prevention, auto-creates/links RecoveryCase,
 * and triggers Multi-Claim Hold when 2+ users claim the same found item.
 */
export async function submitClaim({ user, matchId, claimantStatement, ipAddress }) {
  const match = await prisma.itemMatch.findUnique({
    where: { id: matchId },
    include: {
      lostItem: true,
      foundItem: true,
    },
  });

  if (!match) {
    throw new ApiError(404, 'Match record not found');
  }

  if (match.lostItem.reporterId !== user.id && !isStaffOrAdmin(user)) {
    throw new ApiError(403, 'You can only submit claims for your own lost-item matches');
  }

  if (match.status === 'DISMISSED') {
    throw new ApiError(400, 'Cannot submit a claim for a dismissed match');
  }

  if (['RETURNED', 'ARCHIVED_UNCLAIMED'].includes(match.foundItem.status)) {
    throw new ApiError(400, `Found item is already ${match.foundItem.status}`);
  }

  const duplicateActive = await prisma.claim.findFirst({
    where: {
      foundItemId: match.foundItemId,
      claimantId: user.id,
      status: { in: ACTIVE_CLAIM_STATUSES },
    },
  });

  if (duplicateActive) {
    throw new ApiError(409, 'You already have an active claim for this item');
  }

  const existingActiveForFoundItem = await prisma.claim.findMany({
    where: {
      foundItemId: match.foundItemId,
      status: { in: [...ACTIVE_CLAIM_STATUSES, 'APPROVED'] },
    },
    select: { id: true },
  });

  const isMultiClaim = existingActiveForFoundItem.length > 0;

  const createdId = await prisma.$transaction(async (tx) => {
    const nextCaseStatus = isMultiClaim ? 'MULTI_CLAIM_HOLD' : 'UNDER_VERIFICATION';
    const recoveryCase = await ensureRecoveryCaseForFoundItem({
      tx,
      foundItemId: match.foundItemId,
      status: nextCaseStatus,
      forceUpdate: isMultiClaim,
    });

    const claim = await tx.claim.create({
      data: {
        referenceCode: generateReferenceCode('CLM'),
        caseId: recoveryCase.id,
        matchId: match.id,
        lostItemId: match.lostItemId,
        foundItemId: match.foundItemId,
        claimantId: user.id,
        claimantStatement,
        status: 'SUBMITTED',
        isMultiClaimFlagged: isMultiClaim,
      },
    });

    if (isMultiClaim) {
      await tx.claim.updateMany({
        where: {
          foundItemId: match.foundItemId,
          status: { in: ACTIVE_CLAIM_STATUSES },
        },
        data: { isMultiClaimFlagged: true },
      });

      await recordAuditLog({
        actorId: user.id,
        action: 'MULTIPLE_CLAIMS_DETECTED',
        entityType: 'recovery_case',
        entityId: recoveryCase.id,
        metadata: {
          foundItemId: match.foundItemId,
          totalActiveClaims: existingActiveForFoundItem.length + 1,
        },
        ipAddress,
        tx,
      });
    }

    await tx.itemMatch.update({
      where: { id: match.id },
      data: { status: 'CLAIM_SUBMITTED' },
    });

    await tx.lostItem.update({
      where: { id: match.lostItemId },
      data: { status: 'CLAIM_IN_PROGRESS' },
    });

    await tx.foundItem.update({
      where: { id: match.foundItemId },
      data: { status: 'CLAIM_REVIEW' },
    });

    await recordAuditLog({
      actorId: user.id,
      action: 'CLAIM_SUBMITTED',
      entityType: 'claim',
      entityId: claim.id,
      metadata: {
        referenceCode: claim.referenceCode,
        caseNumber: recoveryCase.caseNumber,
        isMultiClaimFlagged: isMultiClaim,
      },
      ipAddress,
      tx,
    });

    return claim.id;
  });

  const hydrated = await prisma.claim.findUniqueOrThrow({
    where: { id: createdId },
    include: CLAIM_INCLUDE,
  });

  return serializeClaimForUser(hydrated, user, 0);
}

export async function listClaimsForUser(user, { status, multiClaimOnly } = {}) {
  const staff = isStaffOrAdmin(user);
  const where = {};
  if (status) where.status = status;
  if (multiClaimOnly === 'true') where.isMultiClaimFlagged = true;
  if (!staff) {
    where.claimantId = user.id;
  }

  const claims = await prisma.claim.findMany({
    where,
    include: CLAIM_INCLUDE,
    orderBy: { createdAt: 'desc' },
    take: 100,
  });

  if (!staff) {
    return claims.map((c) => serializeClaimForUser(c, user, 0));
  }

  const claimantIds = Array.from(new Set(claims.map((c) => c.claimantId)));
  const rejectedGroups =
    claimantIds.length > 0
      ? await prisma.claim.groupBy({
          by: ['claimantId'],
          where: {
            claimantId: { in: claimantIds },
            status: 'REJECTED',
          },
          _count: { _all: true },
        })
      : [];

  const rejectedCountMap = new Map(
    rejectedGroups.map((g) => [g.claimantId, g._count._all])
  );

  return claims.map((c) =>
    serializeClaimForUser(c, user, rejectedCountMap.get(c.claimantId) || 0)
  );
}

export async function getClaimByIdForUser({ id, user }) {
  const claim = await prisma.claim.findUnique({
    where: { id },
    include: CLAIM_INCLUDE,
  });

  if (!claim) {
    throw new ApiError(404, 'Claim not found');
  }

  const staff = isStaffOrAdmin(user);
  if (!staff && claim.claimantId !== user.id) {
    throw new ApiError(403, 'You are not authorized to view this claim');
  }

  const rejectedCount = staff
    ? await prisma.claim.count({
        where: { claimantId: claim.claimantId, status: 'REJECTED' },
      })
    : 0;

  return serializeClaimForUser(claim, user, rejectedCount);
}

export async function askVerificationQuestion({ claimId, user, question, expectedHint, ipAddress }) {
  const claim = await prisma.claim.findUnique({
    where: { id: claimId },
    include: { recoveryCase: true },
  });

  if (!claim) {
    throw new ApiError(404, 'Claim not found');
  }

  if (['APPROVED', 'REJECTED', 'WITHDRAWN'].includes(claim.status)) {
    throw new ApiError(400, `Cannot ask verification questions on a ${claim.status} claim`);
  }

  await prisma.$transaction(async (tx) => {
    const q = await tx.verificationQuestion.create({
      data: {
        claimId,
        askedById: user.id,
        question,
        expectedHint: expectedHint || null,
      },
    });

    await tx.claim.update({
      where: { id: claimId },
      data: { status: 'VERIFICATION_REQUIRED' },
    });

    await createNotification({
      userId: claim.claimantId,
      type: 'VERIFICATION_REQUIRED',
      title: `Verification question for claim ${claim.referenceCode}`,
      message:
        'Department staff sent a private ownership verification question. Please answer it in your Claims portal.',
      entityType: 'claim',
      entityId: claim.id,
      tx,
    });

    await recordAuditLog({
      actorId: user.id,
      action: 'VERIFICATION_QUESTION_ASKED',
      entityType: 'claim',
      entityId: claim.id,
      metadata: { questionId: q.id },
      ipAddress,
      tx,
    });
  });

  return getClaimByIdForUser({ id: claimId, user });
}

export async function submitVerificationResponse({ claimId, user, questionId, answer, ipAddress }) {
  const claim = await prisma.claim.findUnique({ where: { id: claimId } });
  if (!claim) {
    throw new ApiError(404, 'Claim not found');
  }

  if (claim.claimantId !== user.id) {
    throw new ApiError(403, 'Only the claimant can respond to verification questions');
  }

  if (['APPROVED', 'REJECTED', 'WITHDRAWN'].includes(claim.status)) {
    throw new ApiError(400, `Cannot respond to a ${claim.status} claim`);
  }

  const question = await prisma.verificationQuestion.findUnique({
    where: { id: questionId },
  });
  if (!question || question.claimId !== claimId) {
    throw new ApiError(404, 'Verification question not found for this claim');
  }

  await prisma.$transaction(async (tx) => {
    await tx.verificationResponse.create({
      data: {
        questionId,
        claimId,
        responderId: user.id,
        answer,
      },
    });

    await tx.claim.update({
      where: { id: claimId },
      data: { status: 'VERIFICATION_SUBMITTED' },
    });

    await recordAuditLog({
      actorId: user.id,
      action: 'VERIFICATION_RESPONSE_SUBMITTED',
      entityType: 'claim',
      entityId: claimId,
      metadata: { questionId },
      ipAddress,
      tx,
    });
  });

  return getClaimByIdForUser({ id: claimId, user });
}

/**
 * Approves or rejects a claim.
 * Blocks approval if competing unresolved claims exist on the same found item (Workflow C).
 * On approval, generates a 6-digit one-time handover PIN and authorizes Handover.
 */
export async function decideClaim({
  claimId,
  user,
  status,
  decisionNotes,
  rejectionReason,
  ipAddress,
}) {
  const claim = await prisma.claim.findUnique({
    where: { id: claimId },
    include: {
      foundItem: true,
      recoveryCase: true,
    },
  });

  if (!claim) {
    throw new ApiError(404, 'Claim not found');
  }

  if (['APPROVED', 'REJECTED', 'WITHDRAWN'].includes(claim.status)) {
    throw new ApiError(400, `Claim is already ${claim.status}`);
  }

  if (status === 'APPROVED') {
    const competingClaims = await prisma.claim.count({
      where: {
        foundItemId: claim.foundItemId,
        id: { not: claim.id },
        status: { in: [...ACTIVE_CLAIM_STATUSES, 'APPROVED'] },
      },
    });

    if (competingClaims > 0) {
      throw new ApiError(
        409,
        'Multiple competing claims exist for this item. Reject competing claims with documented reasons before approving handover.'
      );
    }

    const handoverPin = String(crypto.randomInt(100000, 1000000));
    const handoverPinHash = hashToken(handoverPin);

    await prisma.$transaction(async (tx) => {
      const recoveryCase = await ensureRecoveryCaseForFoundItem({
        tx,
        foundItemId: claim.foundItemId,
        status: 'APPROVED_FOR_HANDOVER',
        forceUpdate: true,
      });

      await tx.claim.update({
        where: { id: claim.id },
        data: {
          status: 'APPROVED',
          caseId: recoveryCase.id,
          reviewedById: user.id,
          reviewedAt: new Date(),
          decisionNotes: decisionNotes || null,
        },
      });

      await tx.foundItem.update({
        where: { id: claim.foundItemId },
        data: { status: 'READY_FOR_HANDOVER' },
      });

      await tx.handover.create({
        data: {
          caseId: recoveryCase.id,
          claimId: claim.id,
          foundItemId: claim.foundItemId,
          recipientId: claim.claimantId,
          authorizedById: user.id,
          handoverPinHash,
        },
      });

      await tx.custodyRecord.create({
        data: {
          foundItemId: claim.foundItemId,
          caseId: recoveryCase.id,
          action: 'HANDOVER_AUTHORIZED',
          storageLocation: claim.foundItem.storageLocation,
          notes: `Claim ${claim.referenceCode} approved for handover`,
          recordedById: user.id,
        },
      });

      await createNotification({
        userId: claim.claimantId,
        type: 'CLAIM_APPROVED',
        title: `Claim ${claim.referenceCode} approved for handover`,
        message: `Your ownership claim ${claim.referenceCode} has been verified. Present your campus ID and one-time Handover PIN ${handoverPin} at ${claim.foundItem.dropoffDesk || 'the Lost & Found Office'}.`,
        entityType: 'claim',
        entityId: claim.id,
        tx,
      });

      await recordAuditLog({
        actorId: user.id,
        action: 'CLAIM_APPROVED',
        entityType: 'claim',
        entityId: claim.id,
        metadata: {
          referenceCode: claim.referenceCode,
          caseId: recoveryCase.id,
        },
        ipAddress,
        tx,
      });
    });

    const updated = await getClaimByIdForUser({ id: claim.id, user });
    return {
      claim: updated,
      handoverPin,
    };
  }

  // REJECTED decision
  await prisma.$transaction(async (tx) => {
    await tx.claim.update({
      where: { id: claim.id },
      data: {
        status: 'REJECTED',
        reviewedById: user.id,
        reviewedAt: new Date(),
        decisionNotes: decisionNotes || null,
        rejectionReason: rejectionReason || null,
      },
    });

    if (claim.caseId) {
      const remainingActive = await tx.claim.count({
        where: {
          foundItemId: claim.foundItemId,
          id: { not: claim.id },
          status: { in: ACTIVE_CLAIM_STATUSES },
        },
      });

      if (remainingActive === 1) {
        await tx.recoveryCase.update({
          where: { id: claim.caseId },
          data: { status: 'UNDER_VERIFICATION' },
        });
      } else if (remainingActive === 0) {
        await tx.recoveryCase.update({
          where: { id: claim.caseId },
          data: { status: 'OPEN' },
        });
      }
    }

    await createNotification({
      userId: claim.claimantId,
      type: 'CLAIM_REJECTED',
      title: `Claim ${claim.referenceCode} update`,
      message: `Your claim ${claim.referenceCode} was not approved. Reason: ${rejectionReason}.`,
      entityType: 'claim',
      entityId: claim.id,
      tx,
    });

    await recordAuditLog({
      actorId: user.id,
      action: 'CLAIM_REJECTED',
      entityType: 'claim',
      entityId: claim.id,
      metadata: {
        referenceCode: claim.referenceCode,
        rejectionReason,
      },
      ipAddress,
      tx,
    });
  });

  const updated = await getClaimByIdForUser({ id: claim.id, user });
  return { claim: updated };
}
