import { prisma } from '../config/prisma.js';
import {
  CAMPUS_DROPOFF_DESKS,
  ITEM_CATEGORIES,
  ITEM_SENSITIVITY_LEVELS,
} from '../constants/items.js';
import { recordAuditLog } from '../services/audit.service.js';
import { ApiError } from '../utils/ApiError.js';

export async function listLocations(_req, res, next) {
  try {
    const locations = await prisma.campusLocation.findMany({
      where: { isActive: true },
      orderBy: [{ proximityGroup: 'asc' }, { name: 'asc' }],
    });

    return res.json({
      success: true,
      locations,
      categories: ITEM_CATEGORIES,
      sensitivityLevels: ITEM_SENSITIVITY_LEVELS,
      dropoffDesks: CAMPUS_DROPOFF_DESKS,
    });
  } catch (err) {
    return next(err);
  }
}

export async function createLocation(req, res, next) {
  try {
    const existing = await prisma.campusLocation.findUnique({
      where: { code: req.body.code },
    });
    if (existing) {
      throw new ApiError(409, `Location code ${req.body.code} already exists`);
    }

    const location = await prisma.$transaction(async (tx) => {
      const created = await tx.campusLocation.create({
        data: req.body,
      });

      await recordAuditLog({
        actorId: req.user.id,
        action: 'CAMPUS_LOCATION_CREATED',
        entityType: 'campus_location',
        entityId: created.id,
        metadata: { code: created.code, name: created.name },
        ipAddress: req.ip || null,
        tx,
      });

      return created;
    });

    return res.status(201).json({
      success: true,
      location,
    });
  } catch (err) {
    return next(err);
  }
}
