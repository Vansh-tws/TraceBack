import QRCode from 'qrcode';
import { prisma } from '../config/prisma.js';
import {
  computeRetentionDate,
  generateReferenceCode,
  getCategoryPolicy,
} from '../constants/items.js';
import { ROLES } from '../constants/rbac.js';
import { ApiError } from '../utils/ApiError.js';
import { validateAndSanitizeImage } from '../utils/imageSecurity.js';
import { serializeItem } from '../utils/itemSerializer.js';
import { recordAuditLog } from './audit.service.js';
import {
  runMatchingForFoundItem,
  runMatchingForLostItem,
} from './matching.service.js';
import { deleteStoredImage, storeRestrictedImage } from './storage.service.js';

const ITEM_INCLUDE = {
  location: {
    select: {
      id: true,
      code: true,
      name: true,
      building: true,
      zoneType: true,
      proximityGroup: true,
    },
  },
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
};

function normalizeTokens(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

function tokenOverlapRatio(a, b) {
  const setA = new Set(normalizeTokens(a));
  const setB = new Set(normalizeTokens(b));
  if (setA.size === 0 || setB.size === 0) return 0;

  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection += 1;
  }
  return intersection / Math.max(setA.size, setB.size);
}

/**
 * Checks recent active records in the same category for likely duplicate reports.
 */
async function findDuplicateCandidates({ model, ownerField, ownerId, category, itemName }) {
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const candidates = await prisma[model].findMany({
    where: {
      ...(ownerId ? { [ownerField]: ownerId } : {}),
      category,
      createdAt: { gte: sevenDaysAgo },
    },
    select: {
      id: true,
      referenceCode: true,
      itemName: true,
      status: true,
      createdAt: true,
    },
    orderBy: { createdAt: 'desc' },
    take: 25,
  });

  return candidates.filter((c) => tokenOverlapRatio(itemName, c.itemName) >= 0.6);
}

function isStaffOrAdmin(user) {
  return (
    user.roles.includes(ROLES.DEPARTMENT_STAFF) ||
    user.roles.includes(ROLES.SUPER_ADMIN)
  );
}

/**
 * Validates and uploads image files, returning metadata ready to insert into `item_images`.
 * Cleans up uploaded assets if a database transaction fails afterwards.
 */
async function prepareUploadedImages({ files, targetType, uploadedById }) {
  if (!files || files.length === 0) return [];

  const sanitized = files.map((file) => validateAndSanitizeImage(file.buffer));
  const storedRecords = [];

  try {
    for (const item of sanitized) {
      const stored = await storeRestrictedImage({
        buffer: item.buffer,
        extension: item.extension,
        targetType,
      });
      storedRecords.push({
        targetType,
        uploadedById,
        storageProvider: stored.storageProvider,
        assetKey: stored.assetKey,
        mimeType: item.mimeType,
        byteSize: item.byteSize,
        exifStripped: item.exifStripped,
        isRestricted: true,
      });
    }
  } catch (err) {
    await Promise.all(storedRecords.map((rec) => deleteStoredImage(rec)));
    throw err;
  }

  return storedRecords;
}

export { serializeItem };

export async function createLostItemReport({ user, data, files = [], ipAddress }) {
  if (data.locationId) {
    const loc = await prisma.campusLocation.findUnique({ where: { id: data.locationId } });
    if (!loc || !loc.isActive) {
      throw new ApiError(400, 'Selected campus location does not exist');
    }
  }

  const duplicates = await findDuplicateCandidates({
    model: 'lostItem',
    ownerField: 'reporterId',
    ownerId: user.id,
    category: data.category,
    itemName: data.itemName,
  });

  if (duplicates.length > 0 && !data.confirmDuplicate) {
    throw new ApiError(409, 'Possible duplicate lost report detected', {
      code: 'DUPLICATE_REPORT_WARNING',
      possibleDuplicates: duplicates,
    });
  }

  const policy = getCategoryPolicy(data.category);
  const sensitivityLevel = data.sensitivityLevel || policy.defaultSensitivity;
  const preparedImages = await prepareUploadedImages({
    files,
    targetType: 'LOST_ITEM',
    uploadedById: user.id,
  });

  try {
    const created = await prisma.$transaction(async (tx) => {
      const item = await tx.lostItem.create({
        data: {
          referenceCode: generateReferenceCode('LST'),
          reporterId: user.id,
          itemName: data.itemName,
          category: data.category,
          sensitivityLevel,
          description: data.description || null,
          colour: data.colour || null,
          locationId: data.locationId || null,
          locationDetail: data.locationDetail || null,
          approximateLostAt: data.approximateLostAt || null,
          distinctiveFeatures: data.distinctiveFeatures || null,
          maskedIdentifier: data.maskedIdentifier || null,
          additionalNotes: data.additionalNotes || null,
          status: 'OPEN',
          ...(preparedImages.length > 0
            ? {
                images: {
                  create: preparedImages,
                },
              }
            : {}),
        },
        include: ITEM_INCLUDE,
      });

      await recordAuditLog({
        actorId: user.id,
        action: 'LOST_ITEM_CREATED',
        entityType: 'lost_item',
        entityId: item.id,
        metadata: {
          referenceCode: item.referenceCode,
          category: item.category,
          sensitivityLevel: item.sensitivityLevel,
          imageCount: preparedImages.length,
        },
        ipAddress,
        tx,
      });

      return item;
    });

    const matches = await runMatchingForLostItem(created.id, {
      actorId: user.id,
      ipAddress,
    }).catch(() => []);

    const resultItem =
      matches.length > 0 && created.status === 'OPEN'
        ? { ...created, status: 'POTENTIAL_MATCH' }
        : created;

    return {
      ...serializeItem(resultItem),
      potentialMatchesFound: matches.length,
    };
  } catch (err) {
    await Promise.all(preparedImages.map((rec) => deleteStoredImage(rec)));
    throw err;
  }
}

export async function listMyLostItems(userId, { status, category } = {}) {
  const where = { reporterId: userId };
  if (status) where.status = status;
  if (category) where.category = category;

  const items = await prisma.lostItem.findMany({
    where,
    include: ITEM_INCLUDE,
    orderBy: { createdAt: 'desc' },
    take: 100,
  });

  return items.map(serializeItem);
}

export async function getLostItemById({ id, user }) {
  const item = await prisma.lostItem.findUnique({
    where: { id },
    include: {
      ...ITEM_INCLUDE,
      reporter: {
        select: { id: true, fullName: true, department: true },
      },
    },
  });

  if (!item) {
    throw new ApiError(404, 'Lost item report not found');
  }

  if (item.reporterId !== user.id && !isStaffOrAdmin(user)) {
    throw new ApiError(403, 'You do not have permission to access this lost report');
  }

  return serializeItem(item);
}

export async function updateMyLostItem({ id, user, data, ipAddress }) {
  const existing = await prisma.lostItem.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(404, 'Lost item report not found');
  }

  if (existing.reporterId !== user.id && !isStaffOrAdmin(user)) {
    throw new ApiError(403, 'You do not have permission to edit this lost report');
  }

  if (['RECOVERED', 'ARCHIVED'].includes(existing.status) && !isStaffOrAdmin(user)) {
    throw new ApiError(400, `Cannot modify a report with status ${existing.status}`);
  }

  const isClosing = data.status === 'CLOSED' || data.status === 'ARCHIVED';

  const updated = await prisma.$transaction(async (tx) => {
    const item = await tx.lostItem.update({
      where: { id },
      data: {
        ...(data.itemName !== undefined ? { itemName: data.itemName } : {}),
        ...(data.category !== undefined ? { category: data.category } : {}),
        ...(data.sensitivityLevel !== undefined
          ? { sensitivityLevel: data.sensitivityLevel }
          : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.colour !== undefined ? { colour: data.colour } : {}),
        ...(data.locationId !== undefined ? { locationId: data.locationId } : {}),
        ...(data.locationDetail !== undefined ? { locationDetail: data.locationDetail } : {}),
        ...(data.approximateLostAt !== undefined
          ? { approximateLostAt: data.approximateLostAt }
          : {}),
        ...(data.distinctiveFeatures !== undefined
          ? { distinctiveFeatures: data.distinctiveFeatures }
          : {}),
        ...(data.maskedIdentifier !== undefined
          ? { maskedIdentifier: data.maskedIdentifier }
          : {}),
        ...(data.additionalNotes !== undefined
          ? { additionalNotes: data.additionalNotes }
          : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.closedReason !== undefined ? { closedReason: data.closedReason } : {}),
        ...(isClosing ? { closedAt: new Date() } : {}),
      },
      include: ITEM_INCLUDE,
    });

    await recordAuditLog({
      actorId: user.id,
      action: isClosing ? 'LOST_ITEM_CLOSED' : 'LOST_ITEM_UPDATED',
      entityType: 'lost_item',
      entityId: item.id,
      metadata: { updatedFields: Object.keys(data) },
      ipAddress,
      tx,
    });

    return item;
  });

  return serializeItem(updated);
}

export async function createFoundItemReport({ user, data, files = [], ipAddress }) {
  if (data.locationId) {
    const loc = await prisma.campusLocation.findUnique({ where: { id: data.locationId } });
    if (!loc || !loc.isActive) {
      throw new ApiError(400, 'Selected campus location does not exist');
    }
  }

  const duplicates = await findDuplicateCandidates({
    model: 'foundItem',
    ownerField: 'finderId',
    ownerId: null, // check recent found items campus-wide in category
    category: data.category,
    itemName: data.itemName,
  });

  if (duplicates.length > 0 && !data.confirmDuplicate) {
    throw new ApiError(409, 'Possible duplicate found-item record detected', {
      code: 'DUPLICATE_REPORT_WARNING',
      possibleDuplicates: duplicates,
    });
  }

  const policy = getCategoryPolicy(data.category);
  const sensitivityLevel = data.sensitivityLevel || policy.defaultSensitivity;
  const retentionExpiresAt = computeRetentionDate(data.category, data.discoveredAt);

  // Staff registering directly put item straight into IN_CUSTODY if dropoff not pending;
  // Security guards / finders enter PENDING_DEPT_RECEIPT awaiting department acknowledgement.
  const initialStatus = isStaffOrAdmin(user) ? 'IN_CUSTODY' : 'PENDING_DEPT_RECEIPT';

  const preparedImages = await prepareUploadedImages({
    files,
    targetType: 'FOUND_ITEM',
    uploadedById: user.id,
  });

  try {
    const created = await prisma.$transaction(async (tx) => {
      const item = await tx.foundItem.create({
        data: {
          referenceCode: generateReferenceCode('FND'),
          finderId: user.id,
          itemName: data.itemName,
          category: data.category,
          sensitivityLevel,
          description: data.description || null,
          colour: data.colour || null,
          visibleCharacteristics: data.visibleCharacteristics || null,
          maskedIdentifier: data.maskedIdentifier || null,
          locationId: data.locationId || null,
          discoveryLocationDetail: data.discoveryLocationDetail || null,
          discoveredAt: data.discoveredAt,
          intakeMode: data.intakeMode || 'STANDARD',
          dropoffDesk: data.dropoffDesk || null,
          retentionExpiresAt,
          status: initialStatus,
          ...(initialStatus === 'IN_CUSTODY'
            ? {
                acknowledgedById: user.id,
                acknowledgedAt: new Date(),
              }
            : {}),
          ...(preparedImages.length > 0
            ? {
                images: {
                  create: preparedImages,
                },
              }
            : {}),
        },
        include: ITEM_INCLUDE,
      });

      await tx.custodyRecord.create({
        data: {
          foundItemId: item.id,
          action: initialStatus === 'IN_CUSTODY' ? 'DEPT_ACKNOWLEDGED' : 'REGISTERED',
          notes: data.dropoffDesk ? `Logged at ${data.dropoffDesk}` : 'Found item registered',
          recordedById: user.id,
        },
      });

      await recordAuditLog({
        actorId: user.id,
        action: 'FOUND_ITEM_REGISTERED',
        entityType: 'found_item',
        entityId: item.id,
        metadata: {
          referenceCode: item.referenceCode,
          category: item.category,
          sensitivityLevel: item.sensitivityLevel,
          intakeMode: item.intakeMode,
          status: item.status,
          imageCount: preparedImages.length,
        },
        ipAddress,
        tx,
      });

      return item;
    });

    const matches = await runMatchingForFoundItem(created.id, {
      actorId: user.id,
      ipAddress,
    }).catch(() => []);

    const resultItem =
      matches.length > 0 &&
      (created.status === 'REPORTED' || created.status === 'IN_CUSTODY')
        ? { ...created, status: 'POTENTIAL_MATCH' }
        : created;

    return {
      ...serializeItem(resultItem),
      potentialMatchesFound: matches.length,
    };
  } catch (err) {
    await Promise.all(preparedImages.map((rec) => deleteStoredImage(rec)));
    throw err;
  }
}

export async function listMyFoundSubmissions(userId) {
  const items = await prisma.foundItem.findMany({
    where: { finderId: userId },
    include: ITEM_INCLUDE,
    orderBy: { createdAt: 'desc' },
    take: 100,
  });

  return items.map(serializeItem);
}

/**
 * Restricted inventory query for Department Staff and Super Admin ONLY.
 */
export async function listRestrictedFoundInventory({
  search,
  category,
  status,
  sensitivityLevel,
  expiringSoon,
} = {}) {
  const where = {};
  if (category) where.category = category;
  if (status) where.status = status;
  if (sensitivityLevel) where.sensitivityLevel = sensitivityLevel;
  if (expiringSoon === 'true') {
    const sevenDaysAhead = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    where.retentionExpiresAt = { lte: sevenDaysAhead };
    where.status = { notIn: ['RETURNED', 'ARCHIVED_UNCLAIMED'] };
  }
  if (search) {
    where.OR = [
      { referenceCode: { contains: search, mode: 'insensitive' } },
      { itemName: { contains: search, mode: 'insensitive' } },
      { description: { contains: search, mode: 'insensitive' } },
      { colour: { contains: search, mode: 'insensitive' } },
      { storageLocation: { contains: search, mode: 'insensitive' } },
    ];
  }

  const items = await prisma.foundItem.findMany({
    where,
    include: {
      ...ITEM_INCLUDE,
      finder: {
        select: { id: true, fullName: true, department: true },
      },
      acknowledgedBy: {
        select: { id: true, fullName: true },
      },
    },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });

  return items.map(serializeItem);
}

export async function getFoundItemById({ id, user }) {
  const item = await prisma.foundItem.findUnique({
    where: { id },
    include: {
      ...ITEM_INCLUDE,
      finder: {
        select: { id: true, fullName: true, department: true },
      },
      acknowledgedBy: {
        select: { id: true, fullName: true },
      },
    },
  });

  if (!item) {
    throw new ApiError(404, 'Found item record not found');
  }

  const staff = isStaffOrAdmin(user);
  if (item.finderId !== user.id && !staff) {
    throw new ApiError(403, 'Found-item inventory records are restricted');
  }

  // Non-staff finders do not see internal custody notes from other staff if not needed;
  // staff receive full record.
  return serializeItem(item);
}

export async function acknowledgeFoundItemReceipt({
  id,
  user,
  storageLocation,
  ipAddress,
}) {
  const existing = await prisma.foundItem.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(404, 'Found item record not found');
  }

  const updated = await prisma.$transaction(async (tx) => {
    const item = await tx.foundItem.update({
      where: { id },
      data: {
        status: 'IN_CUSTODY',
        storageLocation,
        acknowledgedById: user.id,
        acknowledgedAt: new Date(),
      },
      include: ITEM_INCLUDE,
    });

    await tx.custodyRecord.create({
      data: {
        foundItemId: item.id,
        fromUserId: existing.finderId,
        toUserId: user.id,
        action: 'DEPT_ACKNOWLEDGED',
        storageLocation,
        notes: 'Physical receipt acknowledged by department staff',
        recordedById: user.id,
      },
    });

    await recordAuditLog({
      actorId: user.id,
      action: 'FOUND_ITEM_DEPT_ACKNOWLEDGED',
      entityType: 'found_item',
      entityId: item.id,
      metadata: {
        referenceCode: item.referenceCode,
        storageLocation,
      },
      ipAddress,
      tx,
    });

    return item;
  });

  return serializeItem(updated);
}

export async function updateFoundItemStatus({ id, user, status, storageLocation, ipAddress }) {
  const existing = await prisma.foundItem.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(404, 'Found item record not found');
  }

  const updated = await prisma.$transaction(async (tx) => {
    const item = await tx.foundItem.update({
      where: { id },
      data: {
        status,
        ...(storageLocation !== undefined ? { storageLocation } : {}),
      },
      include: ITEM_INCLUDE,
    });

    await recordAuditLog({
      actorId: user.id,
      action: 'FOUND_ITEM_STATUS_UPDATED',
      entityType: 'found_item',
      entityId: item.id,
      metadata: {
        previousStatus: existing.status,
        newStatus: status,
      },
      ipAddress,
      tx,
    });

    return item;
  });

  return serializeItem(updated);
}

export async function generateFoundItemCustodyTag({ id, user }) {
  const item = await getFoundItemById({ id, user });
  const qrPayload = JSON.stringify({
    app: 'TraceBack',
    ref: item.referenceCode,
    id: item.id,
  });
  const qrDataUrl = await QRCode.toDataURL(qrPayload, {
    width: 220,
    margin: 1,
  });

  return {
    referenceCode: item.referenceCode,
    itemName: item.itemName,
    category: item.category,
    sensitivityLevel: item.sensitivityLevel,
    dropoffDesk: item.dropoffDesk,
    storageLocation: item.storageLocation,
    discoveredAt: item.discoveredAt,
    retentionExpiresAt: item.retentionExpiresAt,
    qrDataUrl,
  };
}
