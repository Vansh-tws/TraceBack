/**
 * Canonical application role codes matching Prisma RoleCode enum.
 */
export const ROLES = {
  STUDENT: 'STUDENT',
  FACULTY: 'FACULTY',
  SECURITY_GUARD: 'SECURITY_GUARD',
  DEPARTMENT_STAFF: 'DEPARTMENT_STAFF',
  SUPER_ADMIN: 'SUPER_ADMIN',
};

/**
 * Roles allowed during public self-registration.
 * Privileged staff/guard/admin roles must be assigned by a Super Admin.
 */
export const SELF_REGISTER_ROLES = [ROLES.STUDENT, ROLES.FACULTY];

/**
 * Granular permission codes enforced by backend authorization middleware.
 */
export const PERMISSIONS = {
  LOST_CREATE: 'lost:create',
  LOST_READ_OWN: 'lost:read:own',
  FOUND_CREATE: 'found:create',
  FOUND_READ_OWN: 'found:read:own',
  FOUND_READ_INVENTORY: 'found:read:inventory',
  MATCHES_READ_OWN: 'matches:read:own',
  MATCHES_READ_ALL: 'matches:read:all',
  CLAIMS_CREATE: 'claims:create',
  CLAIMS_VERIFY: 'claims:verify',
  CUSTODY_MANAGE: 'custody:manage',
  HANDOVER_AUTHORIZE: 'handover:authorize',
  USERS_READ: 'users:read',
  USERS_MANAGE: 'users:manage',
  AUDIT_READ: 'audit:read',
};

export const ROLE_DEFINITIONS = [
  {
    code: ROLES.STUDENT,
    name: 'Student',
    description: 'Reports lost belongings, tracks own reports, views authorized matches, and submits claims.',
    permissions: [
      PERMISSIONS.LOST_CREATE,
      PERMISSIONS.LOST_READ_OWN,
      PERMISSIONS.FOUND_CREATE,
      PERMISSIONS.FOUND_READ_OWN,
      PERMISSIONS.MATCHES_READ_OWN,
      PERMISSIONS.CLAIMS_CREATE,
    ],
  },
  {
    code: ROLES.FACULTY,
    name: 'Faculty / Staff',
    description: 'Reports lost or found belongings, tracks own reports, views authorized matches, and submits claims.',
    permissions: [
      PERMISSIONS.LOST_CREATE,
      PERMISSIONS.LOST_READ_OWN,
      PERMISSIONS.FOUND_CREATE,
      PERMISSIONS.FOUND_READ_OWN,
      PERMISSIONS.MATCHES_READ_OWN,
      PERMISSIONS.CLAIMS_CREATE,
    ],
  },
  {
    code: ROLES.SECURITY_GUARD,
    name: 'Security Guard',
    description: 'Registers found items at campus checkpoints and tracks department submission status.',
    permissions: [
      PERMISSIONS.LOST_CREATE,
      PERMISSIONS.LOST_READ_OWN,
      PERMISSIONS.FOUND_CREATE,
      PERMISSIONS.FOUND_READ_OWN,
      PERMISSIONS.MATCHES_READ_OWN,
    ],
  },
  {
    code: ROLES.DEPARTMENT_STAFF,
    name: 'Department Staff',
    description: 'Manages restricted found inventory, verifies ownership claims, manages custody, and authorizes handovers.',
    permissions: [
      PERMISSIONS.LOST_CREATE,
      PERMISSIONS.LOST_READ_OWN,
      PERMISSIONS.FOUND_CREATE,
      PERMISSIONS.FOUND_READ_OWN,
      PERMISSIONS.FOUND_READ_INVENTORY,
      PERMISSIONS.MATCHES_READ_OWN,
      PERMISSIONS.MATCHES_READ_ALL,
      PERMISSIONS.CLAIMS_CREATE,
      PERMISSIONS.CLAIMS_VERIFY,
      PERMISSIONS.CUSTODY_MANAGE,
      PERMISSIONS.HANDOVER_AUTHORIZE,
      PERMISSIONS.USERS_READ,
      PERMISSIONS.AUDIT_READ,
    ],
  },
  {
    code: ROLES.SUPER_ADMIN,
    name: 'Super Admin',
    description: 'Full institutional oversight, user and role administration, and full audit access.',
    permissions: Object.values(PERMISSIONS),
  },
];
