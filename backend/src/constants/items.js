import crypto from 'node:crypto';

export const ITEM_CATEGORIES = [
  { code: 'ELECTRONICS', label: 'Electronics & Devices', defaultSensitivity: 'HIGH_VALUE', retentionDays: 90 },
  { code: 'ID_CARDS_DOCUMENTS', label: 'ID Cards & Official Documents', defaultSensitivity: 'SENSITIVE_ID', retentionDays: 90 },
  { code: 'KEYS', label: 'Keys & Access Cards', defaultSensitivity: 'URGENT', retentionDays: 60 },
  { code: 'WALLETS_BAGS', label: 'Wallets, Purses & Backpacks', defaultSensitivity: 'HIGH_VALUE', retentionDays: 90 },
  { code: 'BOOKS_NOTES', label: 'Books, Notebooks & Lab Manuals', defaultSensitivity: 'STANDARD', retentionDays: 45 },
  { code: 'ACCESSORIES_WATCHES', label: 'Watches, Glasses & Accessories', defaultSensitivity: 'HIGH_VALUE', retentionDays: 60 },
  { code: 'CLOTHING', label: 'Clothing & Outerwear', defaultSensitivity: 'STANDARD', retentionDays: 30 },
  { code: 'BOTTLES_UMBRELLAS', label: 'Water Bottles & Umbrellas', defaultSensitivity: 'STANDARD', retentionDays: 30 },
  { code: 'OTHER', label: 'Other Belongings', defaultSensitivity: 'STANDARD', retentionDays: 45 },
];

export const ITEM_CATEGORY_CODES = ITEM_CATEGORIES.map((c) => c.code);

export const ITEM_SENSITIVITY_LEVELS = [
  'STANDARD',
  'HIGH_VALUE',
  'SENSITIVE_ID',
  'URGENT',
];

export const LOST_ITEM_STATUSES = [
  'OPEN',
  'POTENTIAL_MATCH',
  'CLAIM_IN_PROGRESS',
  'RECOVERED',
  'CLOSED',
  'ARCHIVED',
];

export const FOUND_ITEM_STATUSES = [
  'REPORTED',
  'PENDING_DEPT_RECEIPT',
  'IN_CUSTODY',
  'POTENTIAL_MATCH',
  'CLAIM_REVIEW',
  'READY_FOR_HANDOVER',
  'RETURNED',
  'ARCHIVED_UNCLAIMED',
];

export const CAMPUS_DROPOFF_DESKS = [
  'Central Lost & Found Office (Admin Block)',
  'Main Security Gate Desk',
  'Central Library Circulation & Security Desk',
  'Engineering Complex Security Desk',
  'Student Center Helpdesk',
  'Hostel Warden / Reception Desk',
];

/**
 * Resolves default sensitivity and retention window for a given category.
 */
export function getCategoryPolicy(categoryCode) {
  return (
    ITEM_CATEGORIES.find((c) => c.code === categoryCode) ||
    ITEM_CATEGORIES[ITEM_CATEGORIES.length - 1]
  );
}

/**
 * Computes retention expiration date from a base date and category policy.
 */
export function computeRetentionDate(categoryCode, fromDate = new Date()) {
  const policy = getCategoryPolicy(categoryCode);
  const expires = new Date(fromDate);
  expires.setUTCDate(expires.getUTCDate() + policy.retentionDays);
  return expires;
}

/**
 * Generates an institutional tracking code (e.g., TB-FND-2026-8A3F1C).
 */
export function generateReferenceCode(prefix) {
  const year = new Date().getUTCFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `TB-${prefix}-${year}-${suffix}`;
}

/**
 * Standard seeded university locations for structured proximity matching.
 */
export const DEFAULT_CAMPUS_LOCATIONS = [
  {
    code: 'LIB-MAIN',
    name: 'Central Library',
    building: 'Library & Knowledge Center',
    zoneType: 'ACADEMIC',
    proximityGroup: 'ACADEMIC_CORE',
    aliases: ['library', 'reading hall', 'central lib', 'study room'],
  },
  {
    code: 'ENG-A',
    name: 'Engineering Block A',
    building: 'School of Engineering - Block A',
    zoneType: 'ACADEMIC',
    proximityGroup: 'ACADEMIC_CORE',
    aliases: ['eng block a', 'block a', 'cs department', 'computer labs'],
  },
  {
    code: 'ENG-B',
    name: 'Engineering Block B',
    building: 'School of Engineering - Block B',
    zoneType: 'ACADEMIC',
    proximityGroup: 'ACADEMIC_CORE',
    aliases: ['eng block b', 'block b', 'ece labs', 'mechanical wing'],
  },
  {
    code: 'SCI-CMPLX',
    name: 'Science & Research Complex',
    building: 'Natural Sciences Building',
    zoneType: 'ACADEMIC',
    proximityGroup: 'NORTH_QUAD',
    aliases: ['science block', 'chemistry lab', 'physics wing', 'research center'],
  },
  {
    code: 'AUD-MAIN',
    name: 'Main Auditorium',
    building: 'Convocation & Cultural Hall',
    zoneType: 'COMMON',
    proximityGroup: 'CENTRAL_PLAZA',
    aliases: ['auditorium', 'seminar hall', 'main hall'],
  },
  {
    code: 'CAF-MAIN',
    name: 'Main Cafeteria & Food Court',
    building: 'Student Dining Commons',
    zoneType: 'DINING',
    proximityGroup: 'CENTRAL_PLAZA',
    aliases: ['canteen', 'cafeteria', 'food court', 'mess', 'coffee shop'],
  },
  {
    code: 'STU-CTR',
    name: 'Student Activity Center',
    building: 'Student Union Building',
    zoneType: 'COMMON',
    proximityGroup: 'CENTRAL_PLAZA',
    aliases: ['student center', 'sac', 'club rooms', 'lounge'],
  },
  {
    code: 'SPT-CMPLX',
    name: 'Sports Complex & Gymnasium',
    building: 'Athletic Center',
    zoneType: 'RECREATION',
    proximityGroup: 'SPORTS_ZONE',
    aliases: ['gym', 'sports ground', 'basketball court', 'stadium', 'locker room'],
  },
  {
    code: 'HST-NORTH',
    name: 'North Campus Hostels',
    building: 'North Residence Halls',
    zoneType: 'RESIDENTIAL',
    proximityGroup: 'NORTH_QUAD',
    aliases: ['north hostel', 'boys hostel', 'hostel block 1'],
  },
  {
    code: 'HST-SOUTH',
    name: 'South Campus Hostels',
    building: 'South Residence Halls',
    zoneType: 'RESIDENTIAL',
    proximityGroup: 'SOUTH_RESIDENCE',
    aliases: ['south hostel', 'girls hostel', 'hostel block 2'],
  },
  {
    code: 'ADM-BLK',
    name: 'Administration Block',
    building: 'Central Administration & Registrar',
    zoneType: 'ADMIN',
    proximityGroup: 'CENTRAL_PLAZA',
    aliases: ['admin block', 'registrar', 'accounts office', 'lost and found office'],
  },
  {
    code: 'GATE-MAIN',
    name: 'Main Campus Gate & Security Post',
    building: 'Main Entrance Security Checkpoint',
    zoneType: 'SECURITY_DESK',
    proximityGroup: 'PERIMETER',
    aliases: ['main gate', 'security gate', 'parking lot', 'bus stop'],
  },
];
