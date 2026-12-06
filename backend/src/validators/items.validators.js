import { z } from 'zod';
import {
  FOUND_ITEM_STATUSES,
  ITEM_CATEGORY_CODES,
  ITEM_SENSITIVITY_LEVELS,
  LOST_ITEM_STATUSES,
} from '../constants/items.js';

const maskedIdentifierSchema = z
  .string()
  .trim()
  .max(24, 'Masked identifier must be 24 characters or less')
  .refine(
    (val) => !/\d{6,}/.test(val),
    'Do not store full ID or card numbers; use masked last 4 characters (e.g. **4821).'
  )
  .optional()
  .nullable();

const optionalBooleanFromForm = z
  .union([z.boolean(), z.enum(['true', 'false'])])
  .transform((v) => v === true || v === 'true')
  .optional();

export const createLostItemSchema = z.object({
  itemName: z.string().trim().min(2, 'Item name is required').max(140),
  category: z.enum(ITEM_CATEGORY_CODES).default('OTHER'),
  sensitivityLevel: z.enum(ITEM_SENSITIVITY_LEVELS).optional(),
  description: z.string().trim().max(1500).optional().nullable(),
  colour: z.string().trim().max(60).optional().nullable(),
  locationId: z.string().uuid().optional().nullable(),
  locationDetail: z.string().trim().max(240).optional().nullable(),
  approximateLostAt: z.coerce.date().optional().nullable(),
  distinctiveFeatures: z.string().trim().max(500).optional().nullable(),
  maskedIdentifier: maskedIdentifierSchema,
  additionalNotes: z.string().trim().max(1000).optional().nullable(),
  confirmDuplicate: optionalBooleanFromForm,
});

export const updateLostItemSchema = z.object({
  itemName: z.string().trim().min(2).max(140).optional(),
  category: z.enum(ITEM_CATEGORY_CODES).optional(),
  sensitivityLevel: z.enum(ITEM_SENSITIVITY_LEVELS).optional(),
  description: z.string().trim().max(1500).optional().nullable(),
  colour: z.string().trim().max(60).optional().nullable(),
  locationId: z.string().uuid().optional().nullable(),
  locationDetail: z.string().trim().max(240).optional().nullable(),
  approximateLostAt: z.coerce.date().optional().nullable(),
  distinctiveFeatures: z.string().trim().max(500).optional().nullable(),
  maskedIdentifier: maskedIdentifierSchema,
  additionalNotes: z.string().trim().max(1000).optional().nullable(),
  status: z.enum(LOST_ITEM_STATUSES).optional(),
  closedReason: z.string().trim().max(300).optional().nullable(),
});

export const createFoundItemSchema = z.object({
  itemName: z.string().trim().min(2, 'Item name is required').max(140),
  category: z.enum(ITEM_CATEGORY_CODES).default('OTHER'),
  sensitivityLevel: z.enum(ITEM_SENSITIVITY_LEVELS).optional(),
  description: z.string().trim().max(1500).optional().nullable(),
  colour: z.string().trim().max(60).optional().nullable(),
  visibleCharacteristics: z.string().trim().max(500).optional().nullable(),
  maskedIdentifier: maskedIdentifierSchema,
  locationId: z.string().uuid().optional().nullable(),
  discoveryLocationDetail: z.string().trim().max(240).optional().nullable(),
  discoveredAt: z.coerce.date().default(() => new Date()),
  intakeMode: z.enum(['STANDARD', 'QUICK_SECURITY']).default('STANDARD'),
  dropoffDesk: z.string().trim().max(160).optional().nullable(),
  confirmDuplicate: optionalBooleanFromForm,
});

export const acknowledgeFoundItemSchema = z.object({
  storageLocation: z
    .string()
    .trim()
    .min(2, 'Storage shelf or bin location is required')
    .max(120),
});

export const updateFoundItemStatusSchema = z.object({
  status: z.enum(FOUND_ITEM_STATUSES),
  storageLocation: z.string().trim().max(120).optional().nullable(),
});

export const createLocationSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2)
    .max(24)
    .regex(/^[A-Z0-9-]+$/, 'Location code must use uppercase letters, numbers, and hyphens'),
  name: z.string().trim().min(2).max(120),
  building: z.string().trim().min(2).max(160),
  zoneType: z.string().trim().min(2).max(60),
  proximityGroup: z.string().trim().min(2).max(60),
  aliases: z.array(z.string().trim().min(1).max(60)).default([]),
});
