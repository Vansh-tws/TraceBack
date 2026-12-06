import { prisma } from '../config/prisma.js';
import { ApiError } from '../utils/ApiError.js';
import { serializeItem } from '../utils/itemSerializer.js';
import { hashToken } from '../utils/tokens.js';
import { recordAuditLog } from './audit.service.js';
import { createNotification } from './notifications.service.js';

const CASE_INCLUDE = {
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
  assignedTo: {
    select: { id: true, fullName: true, email: true },
  },
  assignments: {
    orderBy: { assignedAt: 'desc' },
    include: {
      staff: { select: { id: true, fullName: true } },
    },
  },
  claims: {
    orderBy: { createdAt: 'asc' },
    include: {
      claimant: {
        select: { id: true, fullName: true, email: true, campusId: true, department: true },
      },
      lostItem: {
        select: { id: true, referenceCode: true, itemName: true, status: true },
      },
      verificationQuestions: {
        orderBy: { createdAt: 'asc' },
        include: {
          responses: { orderBy: { createdAt: 'asc' } },
        },
      },
    },
  },
  custodyRecords: {
    orderBy: { recordedAt: 'asc' },
    include: {
      recordedBy: { select: { id: true, fullName: true } },
      toUser: { select: { id: true, fullName: true } },
    },
  },
  handover: {
    select: {
      id: true,
      claimId: true,
      recipientId: true,
      authorizedById: true,
      completedById: true,
      idDocumentVerified: true,
      idDocumentType: true,
      idLast4: true,
      handoverNotes: true,
      authorizedAt: true,
      completedAt: true,
    },
  },
};

function serializeCase(recoveryCase) {
  return {
    ...recoveryCase,
    foundItem: recoveryCase.foundItem ? serializeItem(recoveryCase.foundItem) : null,
  };
}

export async function listCases({ status, assignedToId } = {}) {
  const where = {};
  if (status) where.status = status;
  if (assignedToId) where.assignedToId = assignedToId;

  const cases = await prisma.recoveryCase.findMany({
    where,
    include: CASE_INCLUDE,
    orderBy: { updatedAt: 'desc' },
    take: 100,
  });

  return cases.map(serializeCase);
}

export async function getCaseById(id) {
  const recoveryCase = await prisma.recoveryCase.findUnique({
    where: { id },
    include: CASE_INCLUDE,
  });

  if (!recoveryCase) {
    throw new ApiError(404, 'Recovery case not found');
  }

  return serializeCase(recoveryCase);
}

export async function updateCase({ id, user, data, ipAddress }) {
  const existing = await prisma.recoveryCase.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(404, 'Recovery case not found');
  }

  await prisma.$transaction(async (tx) => {
    await tx.recoveryCase.update({
      where: { id },
      data: {
        ...(data.assignedToId !== undefined ? { assignedToId: data.assignedToId } : {}),
        ...(data.internalNotes !== undefined ? { internalNotes: data.internalNotes } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
      },
    });

    if (data.assignedToId && data.assignedToId !== existing.assignedToId) {
      await tx.caseAssignment.create({
        data: {
          caseId: id,
          staffId: data.assignedToId,
          assignedById: user.id,
        },
      });
    }

    await recordAuditLog({
      actorId: user.id,
      action: 'CASE_UPDATED',
      entityType: 'recovery_case',
      entityId: id,
      metadata: { updatedFields: Object.keys(data) },
      ipAddress,
      tx,
    });
  });

  return getCaseById(id);
}

/**
 * Records a physical custody transfer or shelf relocation for a found item.
 */
export async function recordCustodyTransfer({
  foundItemId,
  user,
  storageLocation,
  toUserId,
  notes,
  ipAddress,
}) {
  const foundItem = await prisma.foundItem.findUnique({
    where: { id: foundItemId },
    include: { recoveryCase: true },
  });

  if (!foundItem) {
    throw new ApiError(404, 'Found item record not found');
  }

  const record = await prisma.$transaction(async (tx) => {
    await tx.foundItem.update({
      where: { id: foundItemId },
      data: { storageLocation },
    });

    const created = await tx.custodyRecord.create({
      data: {
        foundItemId,
        caseId: foundItem.recoveryCase?.id || null,
        fromUserId: user.id,
        toUserId: toUserId || null,
        action: 'STORAGE_TRANSFERRED',
        storageLocation,
        notes: notes || null,
        recordedById: user.id,
      },
      include: {
        recordedBy: { select: { id: true, fullName: true } },
        toUser: { select: { id: true, fullName: true } },
      },
    });

    await recordAuditLog({
      actorId: user.id,
      action: 'CUSTODY_TRANSFERRED',
      entityType: 'found_item',
      entityId: foundItemId,
      metadata: {
        referenceCode: foundItem.referenceCode,
        storageLocation,
      },
      ipAddress,
      tx,
    });

    return created;
  });

  return record;
}

export async function getCustodyTimeline(foundItemId) {
  const records = await prisma.custodyRecord.findMany({
    where: { foundItemId },
    orderBy: { recordedAt: 'asc' },
    include: {
      recordedBy: { select: { id: true, fullName: true } },
      fromUser: { select: { id: true, fullName: true } },
      toUser: { select: { id: true, fullName: true } },
    },
  });

  return records;
}

/**
 * Completes the physical handover after verifying the claimant's one-time PIN and campus ID.
 */
export async function completeHandover({
  caseId,
  user,
  handoverPin,
  idDocumentVerified,
  idDocumentType,
  idLast4,
  handoverNotes,
  ipAddress,
}) {
  const recoveryCase = await prisma.recoveryCase.findUnique({
    where: { id: caseId },
    include: {
      foundItem: true,
      handover: {
        include: {
          claim: true,
        },
      },
    },
  });

  if (!recoveryCase) {
    throw new ApiError(404, 'Recovery case not found');
  }

  if (!recoveryCase.handover) {
    throw new ApiError(400, 'No authorized handover exists for this case yet');
  }

  if (recoveryCase.handover.completedAt) {
    throw new ApiError(400, 'Handover has already been completed');
  }

  const submittedHash = hashToken(handoverPin);
  const storedBuf = Buffer.from(recoveryCase.handover.handoverPinHash, 'utf8');
  const submittedBuf = Buffer.from(submittedHash, 'utf8');
  if (
    storedBuf.length !== submittedBuf.length ||
    !Buffer.from(storedBuf).equals(submittedBuf)
  ) {
    await recordAuditLog({
      actorId: user.id,
      action: 'HANDOVER_PIN_MISMATCH',
      entityType: 'handover',
      entityId: recoveryCase.handover.id,
      ipAddress,
    });
    throw new ApiError(403, 'Invalid one-time handover PIN');
  }

  await prisma.$transaction(async (tx) => {
    const now = new Date();

    await tx.handover.update({
      where: { id: recoveryCase.handover.id },
      data: {
        completedById: user.id,
        idDocumentVerified,
        idDocumentType,
        idLast4: idLast4 || null,
        handoverNotes: handoverNotes || null,
        completedAt: now,
      },
    });

    await tx.recoveryCase.update({
      where: { id: caseId },
      data: {
        status: 'CLOSED_RETURNED',
        resolutionSummary: `Returned to verified owner (${idDocumentType}${idLast4 ? ` ${idLast4}` : ''})`,
        resolvedAt: now,
      },
    });

    await tx.foundItem.update({
      where: { id: recoveryCase.foundItemId },
      data: { status: 'RETURNED' },
    });

    if (recoveryCase.handover.claim?.lostItemId) {
      await tx.lostItem.update({
        where: { id: recoveryCase.handover.claim.lostItemId },
        data: { status: 'RECOVERED', closedAt: now },
      });
    }

    if (recoveryCase.handover.claim?.matchId) {
      await tx.itemMatch.update({
        where: { id: recoveryCase.handover.claim.matchId },
        data: { status: 'RESOLVED' },
      });
    }

    await tx.custodyRecord.create({
      data: {
        foundItemId: recoveryCase.foundItemId,
        caseId,
        fromUserId: user.id,
        toUserId: recoveryCase.handover.recipientId,
        action: 'RETURNED',
        storageLocation: recoveryCase.foundItem.storageLocation,
        notes: `Handover completed (${idDocumentType})`,
        recordedById: user.id,
      },
    });

    await createNotification({
      userId: recoveryCase.handover.recipientId,
      type: 'HANDOVER_COMPLETED',
      title: `Item returned (${recoveryCase.caseNumber})`,
      message: `Your item handover for case ${recoveryCase.caseNumber} has been completed and recorded.`,
      entityType: 'recovery_case',
      entityId: caseId,
      tx,
    });

    if (recoveryCase.foundItem.finderId !== recoveryCase.handover.recipientId) {
      await createNotification({
        userId: recoveryCase.foundItem.finderId,
        type: 'HANDOVER_COMPLETED',
        title: `Found submission ${recoveryCase.foundItem.referenceCode} returned`,
        message: `Thank you! The item you reported (${recoveryCase.foundItem.referenceCode}) has been verified and returned to its owner.`,
        entityType: 'found_item',
        entityId: recoveryCase.foundItemId,
        tx,
      });
    }

    await recordAuditLog({
      actorId: user.id,
      action: 'HANDOVER_COMPLETED',
      entityType: 'handover',
      entityId: recoveryCase.handover.id,
      metadata: {
        caseNumber: recoveryCase.caseNumber,
        foundItemRef: recoveryCase.foundItem.referenceCode,
        idDocumentType,
      },
      ipAddress,
      tx,
    });
  });

  return getCaseById(caseId);
}
